"""Account-owned shopping rounds. Writes run in Application's transaction.

One cumulative receipt preserves legacy purchase/day uniqueness. Round receipts
retain the individual confirmations for history and safe retry.
"""
from copy import deepcopy
import json
import time
import uuid

from backend import cycle_finance
from backend.cycle_needs import compute_needs,with_purchase_life_policy
from backend.quantities import (canonical, convert_quantity, mirror, parse_quantity,
                                set_lot, ResourceLimit, Cancelled)
from backend.suggestion_jobs import SuggestionError, canonical_hash
from backend.user_location import normalize_uuid
from backend.retail_units import (metadata_json, stock_quantity, sale_quantity,
                                  validate_retail_quantity)

ACTIONS = {'start_shopping_trip', 'record_shopping_round', 'pause_shopping_trip', 'resume_shopping_trip'}


def initialize(db):
    db.execute('''CREATE TABLE IF NOT EXISTS shopping_trips (
        id TEXT PRIMARY KEY, account_id TEXT NOT NULL,
        plan_id TEXT NOT NULL REFERENCES plans(id), cycle_start INTEGER NOT NULL,
        cycle_end INTEGER NOT NULL, allowance INTEGER NOT NULL CHECK(allowance>=0),
        status TEXT NOT NULL CHECK(status IN ('open','paused','complete')),
        purchase_id TEXT REFERENCES purchases(id), basket_version INTEGER NOT NULL,
        initial_estimated INTEGER NOT NULL, lines_json TEXT NOT NULL,
        route_json TEXT NOT NULL, unavailable_json TEXT NOT NULL DEFAULT '[]',
        created_at INTEGER NOT NULL, UNIQUE(plan_id,cycle_start))''')
    db.execute('''CREATE TABLE IF NOT EXISTS shopping_rounds (
        id TEXT PRIMARY KEY, trip_id TEXT NOT NULL REFERENCES shopping_trips(id),
        account_id TEXT NOT NULL, operation_id TEXT NOT NULL, request_hash TEXT NOT NULL,
        actual INTEGER NOT NULL CHECK(actual>=0), day INTEGER NOT NULL,
        lines_json TEXT NOT NULL, unavailable_json TEXT NOT NULL, created_at INTEGER NOT NULL,
        UNIQUE(account_id,operation_id))''')
    if 'initial_lines_json' not in {row[1] for row in db.execute('PRAGMA table_info(shopping_trips)')}:
        db.execute('ALTER TABLE shopping_trips ADD COLUMN initial_lines_json TEXT NULL')
    columns = {row[1] for row in db.execute('PRAGMA table_info(purchase_store_lines)')}
    for name, declaration in (
            ('actual_qty_exact', 'TEXT NULL'),
            ('actual_store_id_snapshot', 'TEXT NULL'),
            ('actual_store_name_snapshot', 'TEXT NULL'),
            ('actual_line_total', "INTEGER NULL CHECK(actual_line_total IS NULL OR (typeof(actual_line_total)='integer' AND actual_line_total>=0))")):
        if name not in columns:
            db.execute('ALTER TABLE purchase_store_lines ADD COLUMN '+name+' '+declaration)


def load_state(db, state, account):
    if not state['hasPlan']:
        return
    # Pending shopping survives day changes within the same three-day cycle.
    start, _ = cycle_finance.bounds(state)
    row = db.execute('''SELECT * FROM shopping_trips WHERE account_id=?
        AND plan_id=? AND cycle_start=?''', (account, state['planId'], start)).fetchone()
    partial = {r[0] for r in db.execute('''SELECT purchase_id FROM shopping_trips
        WHERE account_id=? AND plan_id=? AND status!='complete' AND purchase_id IS NOT NULL''',
        (account, state['planId']))}
    for log in state['logs']:
        if log['id'] in partial:
            log['partial'] = True
    if row:
        trip = dict(row)
        trip['lines'] = json.loads(trip.pop('lines_json'))
        initial = trip.pop('initial_lines_json')
        if initial is None:
            # Old trips keep their original accepted lines in cycle_store_lines.
            from backend.cycle_suggestions import read_lines
            trip['initialLines'] = read_lines(db,trip['plan_id'],trip['cycle_start'])
        else:
            trip['initialLines'] = json.loads(initial)
        trip['route'] = json.loads(trip.pop('route_json'))
        trip['unavailable'] = json.loads(trip.pop('unavailable_json'))
        trip['rounds'] = [dict(id=r['id'], actual=r['actual'], day=r['day'],
            lines=json.loads(r['lines_json']), unavailable=json.loads(r['unavailable_json']))
            for r in db.execute('SELECT * FROM shopping_rounds WHERE trip_id=? ORDER BY rowid', (trip['id'],))]
        state['shoppingTrip'] = trip


def needs_for(state, catalog):
    trip = state['shoppingTrip']
    snapshot=dict(state=state, catalog=catalog, cycleStart=trip['cycle_start'],
        cycleEnd=trip['cycle_end'], purchaseDay=state['day'])
    policy=state.get('cycleRecords',{}).get(str(trip['cycle_start']),{}).get('policy_version','')
    return compute_needs(with_purchase_life_policy(snapshot,policy))


def ingredient_budgets(trip):
    """One initial budget per ingredient, shared by every line and round.

    Old rounds predate itemized actual prices; their planned line price is the
    only available reference and remains a fallback, not invented actual data.
    """
    initial = {}
    for line in trip['initialLines']:
        key = str(line['ingredientId'])
        initial[key] = initial.get(key, 0) + line['lineTotal']
    remaining = {key: total*110//100 for key,total in initial.items()}
    for round_ in trip['rounds']:
        for line in round_['lines']:
            key = str(line['ingredientId'])
            if key in remaining:
                remaining[key] -= line.get('actualLineTotal', line['lineTotal'])
    return initial, remaining


def derive(state, catalog):
    trip = state.get('shoppingTrip')
    if not trip:
        return
    spent = sum(r['actual'] for r in trip['rounds'])
    needs = needs_for(state, catalog) if trip['status'] != 'complete' else {'rows': [], 'D': {}, 'errors': []}
    trip.update(spent=spent, remaining=trip['allowance']-spent,
        available=max(0, min(trip['allowance']-spent, state['summary']['remaining'])),
        needs=needs['rows'], missing=needs['D'], errors=needs['errors'])
    initial, remaining = ingredient_budgets(trip)
    trip.update(initialIngredientBudgets=initial, remainingIngredientBudgets=remaining)
    for line in trip['lines']:
        key = str(line['ingredientId'])
        info = catalog['ingredients'][key]
        planned = stock_quantity(line,info)
        minimum = min(planned, parse_quantity(needs['D'].get(key,'0'),internal=True))
        line.update(minimumActualQtyExact=canonical(sale_quantity(line,info,minimum)),
            originalLineTotal=initial.get(key), maximumActualLineTotal=remaining.get(key))
    if trip['status']!='complete':
        state['finance']['nextTripAllowance']=trip['available']
    view = state['cycleFinance']
    view.update(tracking=True, purchased=trip['status']=='complete',
        available=trip['available'], receiptId=trip['purchase_id'])
    # A tracking receipt is only complete once the needed quantities were bought.
    state['checkedOut'] = trip['status']=='complete'


def require_trip(state, payload):
    trip = state.get('shoppingTrip')
    if not trip or payload.get('tripId') != trip['id']:
        raise SuggestionError('Chuyến đi chợ đã thay đổi. Hãy tải lại.', 'SHOPPING_STALE', 409)
    if not state['hasPlan'] or state.get('completed'):
        raise ValueError('Kế hoạch đã kết thúc; không ghi thêm vào chuyến đi cũ.')
    return trip


def replay(db, account, version, action, payload):
    if action != 'record_shopping_round':
        return False
    operation = normalize_uuid(payload.get('operationId'))
    row = db.execute('SELECT request_hash FROM shopping_rounds WHERE account_id=? AND operation_id=?',
        (account, operation)).fetchone()
    if not row:
        return False
    if row[0] != canonical_hash(dict(version=version, payload=payload)):
        raise SuggestionError('Mã xác nhận đã dùng cho nội dung khác. Hãy tải lại.', 'SHOPPING_REPLAY_CONFLICT', 409)
    return True


def actual_lines(state, catalog, by_id, bought, details):
    """Validate itemized actual purchases before any write or inventory change."""
    if not isinstance(details,dict) or set(details)!=set(bought):
        raise ValueError('Phải gửi lượng, cửa hàng và giá thực mua cho đúng các dòng đã tick.')
    stores = {str(store['id']):store for store in catalog['stores']}
    trip = state['shoppingTrip']
    _, limits = ingredient_budgets(trip)
    deficits = needs_for(state,catalog)['D']
    planned, quantities, prices = {}, {}, {}
    result = []
    for ident in bought:
        source = by_id[ident]
        value = details[ident]
        if not isinstance(value,dict) or set(value)!={'quantityExact','storeId','actualLineTotal'}:
            raise ValueError('Thông tin thực mua của nguyên liệu không hợp lệ.')
        if not isinstance(value['quantityExact'],str):
            raise ValueError('Lượng thực mua phải là số dương, có thể nhập số thập phân hoặc phân số.')
        quantity = parse_quantity(value['quantityExact'],positive=True)
        validate_retail_quantity(source,quantity)
        if quantity>1000000:
            raise ValueError('Lượng thực mua vượt giới hạn 1.000.000 đơn vị trên một dòng.')
        store_id = value['storeId']
        if not isinstance(store_id,str) or store_id not in stores:
            raise ValueError('Hãy chọn cửa hàng thực mua trong danh mục hiện có.')
        price = value['actualLineTotal']
        if type(price) is not int or not 0<=price<=100000000:
            raise ValueError('Tiền mua từng nguyên liệu phải là số nguyên từ 0 đến 100.000.000đ.')
        key = str(source['ingredientId'])
        if key not in limits:
            raise ValueError('Chưa có dự chi ban đầu cho nguyên liệu này. Hãy rà soát lại giỏ mua.')
        unit = catalog['ingredients'][key]['unit']
        planned[key] = planned.get(key,0)+stock_quantity(source,catalog['ingredients'][key])
        quantities[key] = quantities.get(key,0)+stock_quantity(source,catalog['ingredients'][key],quantity)
        prices[key] = prices.get(key,0)+price
        line = deepcopy(source)
        for field in ('minimumActualQtyExact','originalLineTotal','maximumActualLineTotal'):
            line.pop(field,None)
        line.update(actualQtyExact=canonical(quantity),actualStoreId=store_id,
            actualStoreName=stores[store_id]['name'],actualLineTotal=price)
        result.append(line)
    for key in planned:
        name = catalog['ingredients'][key]['name']
        minimum = min(parse_quantity(deficits.get(key,'0'),internal=True),planned[key])
        if quantities[key]<minimum:
            raise ValueError(name+': tổng lượng thực mua chưa đủ phần cần mua của các dòng đã tick.')
        if prices[key]>limits[key]:
            raise ValueError(name+': tổng giá thực mua vượt dự chi ban đầu cộng tối đa 10% cho nguyên liệu này.')
    return result


def command(app, db, account, state, catalog, action, payload):
    if action == 'start_shopping_trip':
        if set(payload) != {'basketVersion'}:
            raise ValueError('Yêu cầu bắt đầu chuyến đi không hợp lệ.')
        if state.get('shoppingTrip'):
            raise SuggestionError('Đợt này đã có tiến độ đi chợ. Hãy tải lại.', 'SHOPPING_STALE', 409)
        from backend.cycle_suggestions import current_witness, allowance
        view = state['cycleFinance']
        if (view.get('purchased') or not view.get('confirmed')
                or type(payload['basketVersion']) is not int or payload['basketVersion'] != view.get('basketVersion')):
            raise ValueError('Hãy xác nhận giỏ mua hiện tại trước khi bắt đầu đi chợ.')
        witness = current_witness(app, state, catalog)
        start, end = cycle_finance.bounds(state)
        complete = not witness['lines']
        db.execute('''INSERT INTO shopping_trips
            (id,account_id,plan_id,cycle_start,cycle_end,allowance,status,purchase_id,
             basket_version,initial_estimated,lines_json,route_json,created_at,initial_lines_json)
            VALUES(?,?,?,?,?,?,?,NULL,?,?,?,?,?,?)''',
            (uuid.uuid4().hex, account, state['planId'], start, end, allowance(state),
             'complete' if complete else 'open', view['basketVersion'], witness['estimated'],
             json.dumps(witness['lines'], ensure_ascii=False), json.dumps(witness.get('route', [])), int(app._now()),
             json.dumps(witness['lines'], ensure_ascii=False)))
        return
    trip = require_trip(state, payload)
    if action in ('pause_shopping_trip', 'resume_shopping_trip'):
        if set(payload) != {'tripId'} or trip['status']=='complete':
            raise ValueError('Không thể thay đổi trạng thái chuyến đi này.')
        db.execute('UPDATE shopping_trips SET status=? WHERE id=? AND account_id=?',
            ('paused' if action=='pause_shopping_trip' else 'open', trip['id'], account))
        return
    required = {'tripId','operationId','boughtLineIds','actual'}
    if not required<=set(payload) or set(payload)-required-{'purchaseDetails'} or trip['status']!='open':
        raise ValueError('Hãy tiếp tục chuyến đi trước khi xác nhận mua.')
    bought = payload['boughtLineIds']
    by_id = {line['lineId']: line for line in trip['lines']}
    if (not by_id or not isinstance(bought, list) or any(not isinstance(i,str) for i in bought)
            or len(set(bought))!=len(bought) or set(bought)-set(by_id)):
        raise ValueError('Danh sách nguyên liệu xác nhận không hợp lệ hoặc đã được ghi nhận.')
    actual = payload['actual']
    if type(actual) is not int or not 0<=actual<=100000000:
        raise ValueError('Nhập thực chi là số nguyên từ 0 đến 100.000.000đ.')
    if actual and not bought:
        raise ValueError('Hãy tick nguyên liệu đã mua trước khi nhập khoản chi.')
    operation = normalize_uuid(payload['operationId'])
    lines = (actual_lines(state,catalog,by_id,bought,payload['purchaseDetails'])
        if 'purchaseDetails' in payload else [deepcopy(by_id[i]) for i in bought])
    if 'purchaseDetails' in payload and actual!=sum(line['actualLineTotal'] for line in lines):
        raise ValueError('Tổng thực chi của lượt phải bằng tổng tiền các nguyên liệu đã tick.')
    unavailable = sorted({tuple(pair) for pair in trip['unavailable']} |
        {(line['storeId'], line['ingredientId']) for ident,line in by_id.items() if ident not in bought} |
        {(line['storeId'], line['ingredientId']) for line in lines
            if line.get('actualStoreId',line['storeId'])!=line['storeId']})
    round_id = uuid.uuid4().hex
    db.execute('''INSERT INTO shopping_rounds
        (id,trip_id,account_id,operation_id,request_hash,actual,day,lines_json,unavailable_json,created_at)
        VALUES(?,?,?,?,?,?,?,?,?,?)''', (round_id, trip['id'], account, operation,
        canonical_hash(dict(version=state['version'], payload=payload)), actual, state['day'],
        json.dumps(lines, ensure_ascii=False), json.dumps(unavailable), int(app._now())))
    items = {}
    for line in lines:
        key = str(line['ingredientId'])
        info = catalog['ingredients'][key]
        amount = stock_quantity(line,info,line.get('actualQtyExact',line['boughtQtyExact']))
        items[key] = items.get(key, 0) + amount
    for key, amount in items.items():
        state['fridge'].append(set_lot(dict(id=uuid.uuid4().hex, key=key,
            expiry=state['day']+catalog['ingredients'][key]['life']-1,
            origin=f"purchase-daily:{state['planId']}:{state['day']}" if state.get('hasFridge') is False else 'purchase'), amount))
    purchase_id = trip['purchase_id']
    if not purchase_id and lines:
        purchase_id = uuid.uuid4().hex
        dishes = [dish for day in range(trip['cycle_start'],trip['cycle_end']+1) for dish in app.menu(state,catalog,day)]
        log = dict(id=purchase_id, day=state['day'], coverageEnd=trip['cycle_end'],
            planned=trip['initial_estimated'], actual=0, partial=True,
            names=[d['name'] for d in dishes], dishIds=[d['id'] for d in dishes], items={}, itemsExact={})
        db.execute('''INSERT INTO purchases
            (id,plan_id,day,planned,actual,names_json,dish_ids_json,coverage_end,recorded_at)
            VALUES(?,?,?,?,0,?,?,?,?)''', (purchase_id,state['planId'],log['day'],log['planned'],
            json.dumps(log['names'],ensure_ascii=False),json.dumps(log['dishIds']),trip['cycle_end'],int(app._now())))
        state['logs'].append(log)
    if purchase_id:
        log = next(l for l in state['logs'] if l['id']==purchase_id)
        log['actual'] += actual
        for key,amount in items.items():
            total = parse_quantity(log['itemsExact'].get(key,'0'),internal=True)+amount
            log['items'][key] = mirror(total)
            log['itemsExact'][key] = canonical(total)
            db.execute('''INSERT INTO purchase_items(purchase_id,ingredient_id,quantity,quantity_exact)
                VALUES(?,?,?,?) ON CONFLICT(purchase_id,ingredient_id) DO UPDATE SET
                quantity=excluded.quantity,quantity_exact=excluded.quantity_exact''',
                (purchase_id,int(key),mirror(total),canonical(total)))
        db.execute('UPDATE purchases SET actual=? WHERE id=?', (log['actual'],purchase_id))
        for line in lines:
            db.execute('''INSERT INTO purchase_store_lines
                (purchase_id,line_id,ingredient_id,store_id_snapshot,store_name_snapshot,
                 ingredient_name_snapshot,package_qty_exact,unit,pack_count,unit_price,line_total,bought_qty_exact,basket_version,
                 actual_qty_exact,actual_store_id_snapshot,actual_store_name_snapshot,actual_line_total,sale_metadata_json)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)''', (purchase_id,round_id+':'+line['lineId'],line['ingredientId'],
                line['storeId'],line['storeName'],line['ingredientName'],line['packageQtyExact'],line['unit'],
                line['packCount'],line['unitPrice'],line['lineTotal'],line['boughtQtyExact'],trip['basket_version'],
                line.get('actualQtyExact'),line.get('actualStoreId'),line.get('actualStoreName'),line.get('actualLineTotal'),metadata_json(line)))
    complete = not needs_for(state,catalog)['D']
    if complete and purchase_id:
        next(l for l in state['logs'] if l['id']==purchase_id).pop('partial', None)
        db.execute("UPDATE plan_cycles SET status='purchased',purchase_day=? WHERE plan_id=? AND cycle_start=?",
            (state['day'],state['planId'],trip['cycle_start']))
    db.execute('''UPDATE shopping_trips SET status=?,purchase_id=?,lines_json='[]',route_json='[]',
        unavailable_json=? WHERE id=? AND account_id=?''',
        ('complete' if complete else 'open',purchase_id,json.dumps(unavailable),trip['id'],account))


def find_stores(app, account, session, payload):
    """Solve outside the write lock; publish only against the same owner/version.

    The supplied location is a session-owned geocoding preview. It is never
    saved as the residence or copied into the tracked application database.
    """
    if not isinstance(payload,dict) or set(payload)!={'tripId','version','location'}:
        raise ValueError('Yêu cầu tìm cửa hàng không hợp lệ.')
    with app.connect() as db:
        state = app._read(db,account)
        if type(payload['version']) is not int or payload['version']!=state['version']:
            raise SuggestionError('Tiến độ đã đổi. Hãy tải lại.', 'SHOPPING_STALE',409)
        trip = require_trip(state,payload)
        if trip['status']!='open' or trip['lines']:
            raise ValueError('Hãy xác nhận kết quả giỏ hiện tại trước khi tìm tiếp.')
        if trip['remaining']<0 or state['summary']['remaining']<0:
            raise ValueError('Đã vượt hạn mức; hãy dừng mua thêm và xem lại ngân sách.')
        choice = app.locations.resolve(db,account,session,payload['location'])
        if choice['intent']!='replace':
            raise ValueError('Hãy nhập và xác nhận vị trí đang đứng.')
        catalog = app.catalog(db)
        blocked = {tuple(pair) for pair in trip['unavailable']}
        filtered = deepcopy(catalog)
        for store in filtered['stores']:
            store['items'] = [item for item in store['items'] if (store['id'],item['ingredient_id']) not in blocked]
        needs = needs_for(state,catalog)
        snapshot = dict(state=state,catalog=filtered,location=choice['candidate'],budget=trip['available'],
            cycleStart=trip['cycle_start'],cycleEnd=trip['cycle_end'],purchaseDay=state['day'])
        if needs['errors']:
            return dict(state=state,result=dict(status='insufficient_data',reason='NEEDS_DATA',errors=needs['errors']))
    from backend.store_solver import solve_basket, SolverControl
    deadline = time.monotonic()+5
    try:
        result = solve_basket(snapshot,needs,control=SolverControl(cancel=lambda:time.monotonic()>deadline))
    except (ResourceLimit,Cancelled):
        result = dict(status='incomplete',reason='SEARCH_LIMIT',exhausted=False)
    with app.connect() as db:
        db.execute('BEGIN IMMEDIATE')
        fresh = app._read(db,account)
        if fresh['version']!=state['version'] or fresh['planId']!=state['planId']:
            raise SuggestionError('Tiến độ đã đổi trong lúc tìm. Hãy tải lại.', 'SHOPPING_STALE',409)
        # Revalidate the chosen preview's live deadline without changing home.
        app.locations.resolve(db,account,session,payload['location'])
        if result['status']=='feasible':
            # A newly exposed need (for example after removing fridge stock)
            # gets a first frozen reference. Existing ingredient budgets never
            # grow to the price of a later route or a larger new package.
            initial = deepcopy(trip['initialLines'])
            known_ingredients = {line['ingredientId'] for line in initial}
            initial.extend(deepcopy(line) for line in result['lines'] if line['ingredientId'] not in known_ingredients)
            db.execute('UPDATE shopping_trips SET lines_json=?,route_json=?,initial_lines_json=? WHERE id=? AND account_id=?',
                (json.dumps(result['lines'],ensure_ascii=False),json.dumps(result.get('route',[])),
                 json.dumps(initial,ensure_ascii=False),trip['id'],account))
            if not result['lines']:
                db.execute("UPDATE shopping_trips SET status='complete' WHERE id=? AND account_id=?",(trip['id'],account))
                db.execute("UPDATE plan_cycles SET status='purchased',purchase_day=? WHERE plan_id=? AND cycle_start=?",
                    (fresh['day'],fresh['planId'],trip['cycle_start']))
            db.execute('UPDATE account_settings SET version=version+1 WHERE account_id=?',(account,))
        return dict(state=app._snapshot(db,account),result=result)


def history_rounds(db, account, purchase):
    trip = db.execute('SELECT * FROM shopping_trips WHERE account_id=? AND purchase_id=?',
        (account,purchase['id'])).fetchone()
    if not trip:
        return [purchase]
    rounds = []
    for row in db.execute('SELECT * FROM shopping_rounds WHERE trip_id=? ORDER BY rowid',(trip['id'],)):
        lines = json.loads(row['lines_json'])
        if not lines and not row['actual']:
            continue
        receipt = dict(purchase,id=row['id'],day=row['day'],actual=row['actual'],
            plannedPurchaseCost=sum(line['lineTotal'] for line in lines),
            storeLines=lines,partial=trip['status']!='complete')
        if 'items' in purchase:
            items = []
            for item in purchase['items']:
                quantity = sum((stock_quantity(line,item,line.get('actualQtyExact',line['boughtQtyExact'])) for line in lines
                    if line['ingredientId']==item['ingredientId']), 0)
                if quantity:
                    items.append(dict(item,quantity=mirror(quantity),quantityExact=canonical(quantity)))
            receipt['items'] = items
        rounds.append(receipt)
    return rounds

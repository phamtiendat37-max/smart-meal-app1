"""Store-backed cycle proposals and additive business persistence.

Pure search runs in a child. This adapter owns only bounded verification and
account-scoped writes made by Application's existing transaction.
"""
from copy import deepcopy
import json
import uuid
from backend.quantities import canonical, parse_quantity, read_lot, lot_pair, set_lot,convert_quantity,mirror
from backend.suggestion_jobs import SuggestionError,canonical_hash
from backend.plan_setup import prepare_setup,validate_day_menu
from backend import cycle_finance
from backend.user_location import LocationError
from backend.cycle_needs import REPLACEMENT_LIFE_POLICY,with_purchase_life_policy
from backend.portions import PORTION_POLICY, LEGACY_PORTION_POLICY, portion_level, portion_policy
from backend.retail_units import metadata_json, read_metadata, stock_quantity
from backend.next_cycle import next_cycle, projected_state, require_target

POLICY='store-exact-v1'
POLICY_VERSION=POLICY+';kien-1;tri-1;whole-trip-1;retail-1;cycle-ahead-1'


def initialize(db):
    for table in ('inventory_lots','purchase_items'):
        if 'quantity_exact' not in {r[1] for r in db.execute('PRAGMA table_info('+table+')')}:
            db.execute('ALTER TABLE '+table+' ADD COLUMN quantity_exact TEXT NULL')
    statements=[
        '''CREATE TABLE IF NOT EXISTS plan_cycles (
            plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
            cycle_start INTEGER NOT NULL CHECK(typeof(cycle_start)='integer' AND cycle_start>=1),
            cycle_end INTEGER NOT NULL CHECK(typeof(cycle_end)='integer' AND cycle_end>=cycle_start AND cycle_end<=cycle_start+2),
            status TEXT NOT NULL CHECK(status IN ('pending','needs_suggestion','ready','needs_recheck','purchased')),
            basket_version INTEGER NOT NULL DEFAULT 0 CHECK(typeof(basket_version)='integer' AND basket_version>=0),
            proposal_id TEXT NULL,purchase_day INTEGER NULL,verified_at INTEGER NULL,
            estimated INTEGER NULL CHECK(estimated IS NULL OR (typeof(estimated)='integer' AND estimated>=0)),
            policy_version TEXT NOT NULL,PRIMARY KEY(plan_id,cycle_start))''',
        '''CREATE TABLE IF NOT EXISTS cycle_store_lines (
            plan_id TEXT NOT NULL,cycle_start INTEGER NOT NULL,line_id TEXT NOT NULL,
            ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),store_id_snapshot TEXT NOT NULL,
            store_name_snapshot TEXT NOT NULL,ingredient_name_snapshot TEXT NOT NULL,
            package_qty_exact TEXT NOT NULL,unit TEXT NOT NULL,
            pack_count INTEGER NOT NULL CHECK(typeof(pack_count)='integer' AND pack_count>0),
            unit_price INTEGER NOT NULL CHECK(typeof(unit_price)='integer' AND unit_price>=0),
            line_total INTEGER NOT NULL CHECK(typeof(line_total)='integer' AND line_total=pack_count*unit_price),
            bought_qty_exact TEXT NOT NULL,basket_version INTEGER NOT NULL CHECK(basket_version>=0),
            PRIMARY KEY(plan_id,cycle_start,line_id),
            FOREIGN KEY(plan_id,cycle_start) REFERENCES plan_cycles(plan_id,cycle_start) ON DELETE CASCADE)''',
        '''CREATE TABLE IF NOT EXISTS purchase_store_lines (
            purchase_id TEXT NOT NULL REFERENCES purchases(id),line_id TEXT NOT NULL,
            ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),store_id_snapshot TEXT NOT NULL,
            store_name_snapshot TEXT NOT NULL,ingredient_name_snapshot TEXT NOT NULL,
            package_qty_exact TEXT NOT NULL,unit TEXT NOT NULL,
            pack_count INTEGER NOT NULL CHECK(typeof(pack_count)='integer' AND pack_count>0),
            unit_price INTEGER NOT NULL CHECK(typeof(unit_price)='integer' AND unit_price>=0),
            line_total INTEGER NOT NULL CHECK(typeof(line_total)='integer' AND line_total=pack_count*unit_price),
            bought_qty_exact TEXT NOT NULL,basket_version INTEGER NOT NULL CHECK(basket_version>=0),
            PRIMARY KEY(purchase_id,line_id))''']
    for statement in statements:db.execute(statement)
    columns={r[1] for r in db.execute('PRAGMA table_info(plan_cycles)')}
    if 'provisional' not in columns:
        db.execute('ALTER TABLE plan_cycles ADD COLUMN provisional INTEGER NOT NULL DEFAULT 0 CHECK(provisional IN (0,1))')
    if 'preview_budget' not in columns:
        db.execute('ALTER TABLE plan_cycles ADD COLUMN preview_budget INTEGER NULL CHECK(preview_budget IS NULL OR preview_budget>=0)')
    for table in ('cycle_store_lines', 'purchase_store_lines'):
        if 'sale_metadata_json' not in {r[1] for r in db.execute('PRAGMA table_info('+table+')')}:
            db.execute("ALTER TABLE "+table+" ADD COLUMN sale_metadata_json TEXT NOT NULL DEFAULT '{}'")


BUSINESS_FIELDS=('hasPlan','planId','budget','days','day','meals','nutrition','preferences',
    'excluded','allergies','favorites','fridge','logs','dailyMenus','confirmedDays','consumedDays','hasFridge',
    'nutritionLevel','allergyNotes','dislikedKeys','dislikedDishNames','setupProfile',
    'dayMealCounts','suggestionPolicy','shoppingPolicy','completed','hasVehicle',
    'portionPolicy','portionLevelsByDay','portionPoliciesByDay')


def business_state(state):
    return {k:deepcopy(state[k]) for k in BUSINESS_FIELDS if k in state}


def allowance(state):
    start,end=cycle_finance.bounds(state)
    remaining=state['budget']-sum(l['actual'] for l in state['logs'])
    before=state['budget']-sum(l['actual'] for l in state['logs'] if l['day']<start)
    interval=cycle_finance.cycle_interval(state)
    budget=before*min(interval,state['days']-start+1)//(state['days']-start+1)
    spent=sum(l['actual'] for l in state['logs'] if start<=l['day']<=end)
    return max(0,min(remaining,budget-spent))


def validate_request(body):
    pending=[(body,0)];nodes=0
    while pending:
        value,depth=pending.pop();nodes+=1
        if depth>24 or nodes>10000:
            raise SuggestionError('Dữ liệu yêu cầu lồng quá sâu hoặc quá lớn.','REQUEST_INVALID',400)
        if isinstance(value,dict):pending.extend((v,depth+1) for v in value.values())
        elif isinstance(value,list):pending.extend((v,depth+1) for v in value)
    allowed={'clientRequestId','version','intent','planId','draft','location','fixedMenus',
             'sourceBasketVersion','candidateOfferPacks','candidateOfferQuantities','dishReplacement','targetCycleStart'}
    if not isinstance(body,dict) or set(body)-allowed or type(body.get('version')) is not int or body['version']<0:
        raise SuggestionError('Dữ liệu yêu cầu không hợp lệ.','REQUEST_INVALID',400)
    if body.get('intent') not in ('setup-new','setup-edit','cycle-auto','cycle-fixed'):
        raise SuggestionError('Ý định đề xuất không hợp lệ.','REQUEST_INVALID',400)
    if 'targetCycleStart' in body and (body['intent'] not in ('cycle-auto','cycle-fixed') or
            type(body['targetCycleStart']) is not int or body['targetCycleStart']<1 or
            {'sourceBasketVersion','candidateOfferPacks','candidateOfferQuantities'}&set(body)):
        raise SuggestionError('Đợt dự kiến không hợp lệ.','REQUEST_INVALID',400)
    if 'dishReplacement' in body and (body['dishReplacement'] is not True or
            body['intent']=='cycle-auto' or not isinstance(body.get('fixedMenus'),dict) or
            {'sourceBasketVersion','candidateOfferPacks'}&set(body)):
        raise SuggestionError('Chỉ áp dụng quy tắc đổi món cho thực đơn đang chỉnh.','REQUEST_INVALID',400)
    if body['intent'].startswith('setup-'):
        if not isinstance(body.get('draft'),dict) or {'sourceBasketVersion','candidateOfferPacks'}&set(body):
            raise SuggestionError('Nháp thiết lập không hợp lệ.','REQUEST_INVALID',400)
        fields={'budget','days','meals','nutritionLevel','preferences','allergies','allergyNotes',
                'dislikedKeys','dislikedDishNames','favorites','fridge','hasVehicle','hasFridge'}
        if set(body['draft'])-fields:raise SuggestionError('Nháp có trường không được hỗ trợ.','REQUEST_INVALID',400)
    elif 'draft' in body or (body['intent']=='cycle-auto' and {'fixedMenus','sourceBasketVersion','candidateOfferPacks'}&set(body)):
        raise SuggestionError('Dữ liệu chu kỳ không hợp lệ.','REQUEST_INVALID',400)
    if ('candidateOfferPacks' in body)!=('sourceBasketVersion' in body):
        raise SuggestionError('Thiếu phiên bản giỏ hoặc số gói cần kiểm.','REQUEST_INVALID',400)
    if 'candidateOfferQuantities' in body and 'candidateOfferPacks' not in body:
        raise SuggestionError('Lượng mua lẻ phải kèm giỏ nguồn cần kiểm.','REQUEST_INVALID',400)


def line_from_row(row):
    line = dict(lineId=row['line_id'],ingredientId=row['ingredient_id'],storeId=row['store_id_snapshot'],
        storeName=row['store_name_snapshot'],ingredientName=row['ingredient_name_snapshot'],
        packageQtyExact=row['package_qty_exact'],unit=row['unit'],packCount=row['pack_count'],
        unitPrice=row['unit_price'],lineTotal=row['line_total'],boughtQtyExact=row['bought_qty_exact'])
    if 'sale_metadata_json' in row.keys():
        line.update(read_metadata(row['sale_metadata_json']))
    for column, field in (('actual_qty_exact','actualQtyExact'),
            ('actual_store_id_snapshot','actualStoreId'),('actual_store_name_snapshot','actualStoreName'),
            ('actual_line_total','actualLineTotal')):
        if column in row.keys() and row[column] is not None:
            line[field] = row[column]
    return line


def read_lines(db,plan_id,start):
    return [line_from_row(r) for r in db.execute('SELECT * FROM cycle_store_lines WHERE plan_id=? AND cycle_start=? ORDER BY rowid',(plan_id,start))]


def snapshot_metadata(app,db,account,session,body,*,current=None):
    state=current or app._read(db,account)
    if body['version']!=state['version']:
        raise SuggestionError('Dữ liệu đã thay đổi. Hãy tải lại rồi rà soát.','STATE_CONFLICT',409)
    catalog=app.catalog(db);intent=body['intent'];original=business_state(state)
    is_preview='targetCycleStart' in body
    if state.get('shoppingTrip') and not is_preview and (intent.startswith('cycle-') or intent=='setup-edit'):
        raise SuggestionError('Đợt này đã bắt đầu đi chợ. Hãy tiếp tục phần còn thiếu.', 'SHOPPING_LOCKED',409)
    if intent!='setup-new' and (not state['hasPlan'] or state['completed'] or body.get('planId')!=state['planId']):
        raise SuggestionError('Không tìm thấy kế hoạch đang hoạt động.','SUGGESTION_NOT_FOUND',404)
    choice=app.locations.resolve(db,account,session,body.get('location'))
    if intent.startswith('cycle-') and choice['intent']!='reuse':
        raise SuggestionError('Hãy cập nhật nơi ở qua thiết lập trước.','REQUEST_INVALID',400)
    geometry=choice.get('candidate') or app.locations.read(db,account)
    location={k:geometry[k] for k in ('latitude','longitude','expiresAt','countryCode') if k in geometry}
    if intent.startswith('setup-'):
        params=dict(body['draft'],mode='new' if intent=='setup-new' else 'edit')
        state=prepare_setup(app,state,params,catalog)
        if intent=='setup-new':state['planId']=None
        if state.get('hasFridge') is not False:
            for index,lot in enumerate(state['fridge']):
                supplied=params.get('fridge',[])[index]
                if not any(l['id']==supplied.get('id') for l in original.get('fridge',[])):
                    lot['id']=uuid.uuid5(uuid.NAMESPACE_URL,account+':'+str(index)+':'+lot['key']+':'+lot['qtyExact']).hex
        state['suggestionPolicy']='kien'
    actual_day=state['day']
    reserved_cash=0
    if is_preview:
        target=require_target(state,body['targetCycleStart'])
        state,reserved_cash=projected_state(state,catalog,target['start'])
    start,end=cycle_finance.bounds(state)
    fixed=body.get('fixedMenus')
    source_lines=[]
    proof_scope='cycle_menu_search'
    ignore_purchase_life=body.get('dishReplacement') is True
    if intent=='cycle-fixed' and not is_preview:
        saved=state.get('cycleRecords',{}).get(str(start),{})
        if saved.get('provisional'):
            ignore_purchase_life=ignore_purchase_life or 'purchaseLifePolicy' in with_purchase_life_policy({},saved['policy_version'])
    if intent=='cycle-fixed' or (intent.startswith('setup-') and fixed is not None):
        proof_scope='fixed_menu_basket_search'
        if 'candidateOfferPacks' in body:
            proof_scope='candidate_pack_vector'
            row=db.execute('SELECT * FROM plan_cycles WHERE plan_id=? AND cycle_start=?',(state['planId'],start)).fetchone()
            if row is None or type(body['sourceBasketVersion']) is not int or row['basket_version']!=body['sourceBasketVersion']:
                raise SuggestionError('Giỏ mua đã thay đổi.','SUGGESTION_STALE',409)
            source_lines=read_lines(db,state['planId'],start)
            ignore_purchase_life='purchaseLifePolicy' in with_purchase_life_policy({},row['policy_version'])
            counts=body['candidateOfferPacks']
            if not isinstance(counts,dict) or set(counts)!={l['lineId'] for l in source_lines} or any(type(n) is not int or not 0<=n<=1000000 for n in counts.values()):
                raise SuggestionError('Phải gửi đúng số gói cho mọi dòng của giỏ nguồn.','CANDIDATE_PACKS_INVALID')
            quantities=body.get('candidateOfferQuantities',{})
            weighted={l['lineId'] for l in source_lines if l.get('saleMode')=='weight'}
            if not isinstance(quantities,dict) or set(quantities)!=weighted:
                raise SuggestionError('Phải gửi lượng gram cho đúng các dòng bán cân.','CANDIDATE_PACKS_INVALID')
            for ident,quantity in quantities.items():
                if not isinstance(quantity,str) or parse_quantity(quantity)>1000000 or counts[ident] not in (0,1) or bool(parse_quantity(quantity))!=bool(counts[ident]):
                    raise SuggestionError('Lượng cân hoặc số dòng mua không hợp lệ.','CANDIDATE_PACKS_INVALID')
            fixed=deepcopy(state['dailyMenus'])
        elif not isinstance(fixed,dict):raise SuggestionError('Thiếu thực đơn cần kiểm.','REQUEST_INVALID',400)
    if fixed is not None:
        paid={d for log in state['logs'] for d in range(log['day'],log.get('coverageEnd',log['day'])+1)}|set(state['consumedDays'])|set(range(start,state['day']))
        for day,menus in fixed.items():
            if not isinstance(day,str) or not day.isdigit() or int(day)<start or int(day)>end:
                if proof_scope=='candidate_pack_vector':continue
                raise SuggestionError('Chỉ kiểm thực đơn trong chu kỳ hiện tại.','REQUEST_INVALID',400)
            validate_day_menu(app,catalog,state,menus)
            if int(day) in paid and menus!=state['dailyMenus'].get(day):
                raise SuggestionError('Ngày đã mua hoặc dùng không được đổi món.','PLAN_LOCKED',409)
    snapshot=dict(state=business_state(state),catalog=catalog,location=location,cycleStart=start,cycleEnd=end,
        purchaseDay=state['day'],budget=allowance(state),proofScope=proof_scope,
        allowedDishIds=[d['id'] for d in catalog['dishes'] if app.allowed(d,state,catalog)])
    if is_preview:
        snapshot.update(provisional=True,actualDay=actual_day,reservedCash=reserved_cash)
    policy_version=POLICY_VERSION
    if state.get('portionPolicy') in (PORTION_POLICY, LEGACY_PORTION_POLICY):
        policy_version+=';'+state['portionPolicy']
    if ignore_purchase_life:
        snapshot['purchaseLifePolicy']=REPLACEMENT_LIFE_POLICY
        policy_version+=';'+REPLACEMENT_LIFE_POLICY
    conditions=[str(state['meals'])+' bữa/ngày',state['nutrition'],
        'Có tủ lạnh' if state.get('hasFridge',True) else 'Không có tủ lạnh',
        'Có phương tiện cá nhân' if state.get('hasVehicle',True) else 'Đi bộ (không có phương tiện)',
        'Mua cùng ngày '+str(state['day'])+('' if ignore_purchase_life else '; kiểm hạn dùng theo ngày nấu')]
    if is_preview:
        conditions.insert(0,'Dự kiến cho đợt tiếp theo; kiểm tra lại tồn kho, giá và ngân sách khi tới đợt.')
    conditions.extend(state.get('preferences',[]))
    if state.get('allergies'):
        conditions.append('Tránh nguyên liệu: '+', '.join(catalog['ingredients'][str(k)]['name'] for k in state['allergies']))
    if state.get('favorites') and proof_scope=='cycle_menu_search':
        conditions.append('Món thích ở bữa đầu chu kỳ khi đủ điều kiện')
    snapshot.update(policyVersion=policy_version,conditions=conditions)
    if fixed is not None:snapshot['fixedMenus']=deepcopy(fixed)
    if source_lines:
        snapshot['sourceLines']=source_lines
    if 'candidateOfferPacks' in body:
        snapshot.update(sourceLines=source_lines,candidateOfferPacks=body['candidateOfferPacks'],sourceBasketVersion=body['sourceBasketVersion'])
        snapshot['candidateOfferQuantities']=body.get('candidateOfferQuantities',{})
        snapshot['verificationPolicy']='auto' if row['policy_version'].endswith('/cycle_menu_search') else 'manual'
    identity=deepcopy(snapshot)
    # Proof freshness is checked separately against both original deadlines.
    # A new confirmation at the same geometry does not change the meal problem
    # or extend the old job's expiry.
    identity['location'].pop('expiresAt',None)
    fingerprint=canonical_hash(dict(snapshot=identity,source=original))
    snapshot['evaluatedAt']=int(app._now())
    resident=(app._suggestion_limits or {}).get('residentStates',250000)
    if type(resident) is not int or resident<1:
        raise SuggestionError('Giới hạn bộ tìm trên máy chủ không hợp lệ.','SUGGESTION_CONFIGURATION',503)
    snapshot['limits']={'residentStates':min(250000,resident)}
    request=deepcopy(body)
    request.pop('clientRequestId',None);request.pop('version',None)
    request['location']={k:v for k,v in request['location'].items() if k!='previewToken'}
    proof_expiry=None
    if choice['intent']=='replace':
        proof_expiry=db.execute('SELECT expires_at FROM residence.geocoding_previews WHERE token_hash=?',(choice['token_hash'],)).fetchone()[0]
    return dict(snapshot=snapshot,draft=dict(request=request),inputFingerprint=fingerprint,semanticHash=fingerprint,
        sourceVersion=state.get('version',current['version'] if current else 0),sourcePlanId=original.get('planId') if intent!='setup-new' else None,
        intent=intent,proofScope=proof_scope,cycleStart=start,cycleEnd=end,purchaseDay=state['day'],
        sourceLocationExpiresAt=location['expiresAt'],locationProofExpiresAt=proof_expiry)


def load_state(db,state):
    if not state['hasPlan']:return
    records={str(r['cycle_start']):dict(r) for r in db.execute('SELECT * FROM plan_cycles WHERE plan_id=? ORDER BY cycle_start',(state['planId'],))}
    if not records and state.get('shoppingPolicy')!=POLICY:return
    state['cycleRecords']=records
    for start,row in records.items():
        row['lines']=read_lines(db,state['planId'],int(start))


def is_store_cycle(state):
    start,_=cycle_finance.bounds(state)
    return state.get('shoppingPolicy')==POLICY or str(start) in state.get('cycleRecords',{})


def current_witness(app,state,catalog):
    from backend.store_solver import verify_basket
    start,end=cycle_finance.bounds(state)
    row=state.get('cycleRecords',{}).get(str(start))
    if row is None or row.get('provisional') or row['status'] not in ('ready','purchased'):
        raise SuggestionError('Hãy xác minh lại giỏ của đợt hiện tại.','SUGGESTION_STALE',409)
    if state.get('location',{}).get('status')!='verified':
        raise SuggestionError('Hãy xác định lại nơi ở trước khi dùng giỏ mua.','SUGGESTION_STALE',409)
    snapshot=dict(state=business_state(state),catalog=catalog,location=state['location'],
        cycleStart=start,cycleEnd=end,purchaseDay=state['day'],budget=allowance(state),
        proofScope='candidate_pack_vector',verificationPolicy='auto' if row['policy_version'].endswith('/cycle_menu_search') else 'manual',
        allowedDishIds=[d['id'] for d in catalog['dishes'] if app.allowed(d,state,catalog)])
    snapshot=with_purchase_life_policy(snapshot,row['policy_version'])
    result=verify_basket(snapshot,state['dailyMenus'],row['lines'],strict=True)
    if result['status']!='feasible' or result['estimated']!=row['estimated']:
        raise SuggestionError('Giỏ mua cần kiểm tra và chấp nhận lại theo dữ liệu hiện tại.','SUGGESTION_STALE',409)
    return result


def derive(app,state,catalog):
    if not state.get('cycleRecords') and state.get('shoppingPolicy')!=POLICY:return False
    state['finance']=cycle_finance.finance_summary(state)
    from backend.cycle_needs import compute_needs
    records=state.get('cycleRecords',{});current,end=cycle_finance.bounds(state)
    state['nextCycle']=next_cycle(state)
    cycles=[]
    interval=cycle_finance.cycle_interval(state)
    for start in range(1,state['days']+1,interval):
        row=records.get(str(start));status=row['status'] if row else ('pending' if state.get('shoppingPolicy')==POLICY else 'legacy_unverified')
        provisional=bool(row and row.get('provisional'))
        if provisional:status='needs_recheck' if start<=current else 'provisional'
        elif start==current and status=='pending':status='needs_suggestion'
        cycles.append(dict(start=start,end=min(start+interval-1,state['days']),status=status,
            provisional=provisional,needsReview=provisional,
            estimated=row['estimated'] if row and status in ('ready','purchased','provisional') else None,
            available=allowance(state) if start==current else row.get('preview_budget') if row else None,
            basketVersion=row['basket_version'] if row else 0,
            lines=deepcopy(row.get('lines',[])) if row else []))
    state['cycles']=cycles
    if not is_store_cycle(state):return False
    current_view=next(c for c in cycles if c['start']==current)
    if state.get('shoppingTrip'):
        trip=state['shoppingTrip']
        state['cycleFinance']=dict(mode='store-exact',start=current,end=end,status=trip['status'],
            rows=[],lines=trip['lines'],estimated=sum(l['lineTotal'] for l in trip['lines']),
            basketVersion=trip['basket_version'],errors=[],confirmed=True)
        from backend.shopping_tracking import derive as derive_tracking
        derive_tracking(state,catalog)
        state['shopping']=trip['needs']
        state['summary']['estimated']=state['cycleFinance']['estimated']
        state['warnings']=[]
        return True
    receipt=next((l for l in state['logs'] if cycle_finance.covers(l,state['day'])),None)
    status='purchased' if receipt else current_view['status']
    if state.get('completed'):
        state['cycleFinance']=dict(mode='store-exact',start=current,end=end,status='completed',completed=True,
            rows=[],lines=current_view['lines'],estimated=None,available=0,purchased=bool(receipt),
            basketVersion=current_view['basketVersion'],errors=[],confirmed=False)
        state['shopping']=[];state['summary']['estimated']=None;state['warnings']=[]
        return True
    snapshot=dict(state=state,catalog=catalog,cycleStart=current,cycleEnd=end,purchaseDay=state['day'])
    snapshot=with_purchase_life_policy(snapshot,records.get(str(current),{}).get('policy_version',''))
    needs=compute_needs(snapshot)
    errors=[] if status=='purchased' else [e['code'] for e in needs['errors']]
    if status=='ready':
        try:current_witness(app,state,catalog)
        except ValueError:
            status='needs_recheck'
            current_view.update(status=status,estimated=None)
    if status not in ('ready','purchased'):errors.insert(0,'Hãy đề xuất hoặc kiểm tra lại thực đơn và giỏ mua của đợt hiện tại.')
    state['cycleFinance']=dict(mode='store-exact',start=current,end=end,purchaseDay=state['day'],status=status,
        rows=needs['rows'],lines=current_view['lines'],estimated=current_view['estimated'],available=allowance(state),
        basketVersion=current_view['basketVersion'],errors=errors,purchased=bool(receipt),
        receiptId=receipt['id'] if receipt else None,
        confirmed=all(d in state['confirmedDays'] for d in range(state['day'],end+1)),
        provisional=current_view.get('provisional',False),needsReview=current_view.get('needsReview',False))
    if status=='ready':
        verified=current_witness(app,state,catalog)
        state['cycleFinance'].update(stores=verified.get('stores',[]),route=verified.get('route',[]))
    state['shopping']=needs['rows']
    state['summary']['estimated']=current_view['estimated']
    state['warnings']=errors
    if receipt:state['checkedOut']=True
    return True


def _write_lines(db,plan_id,start,lines,version):
    db.execute('DELETE FROM cycle_store_lines WHERE plan_id=? AND cycle_start=?',(plan_id,start))
    for line in lines:
        pack=parse_quantity(line['packageQtyExact'],positive=True,internal=True)
        count=line['packCount'];price=line['unitPrice']
        if type(count) is not int or count<=0 or type(price) is not int or price<0 or line['lineTotal']!=count*price:
            raise SuggestionError('Giỏ mua không hợp lệ.','SUGGESTION_CONFLICT',409)
        bought=canonical(pack*count)
        if bought!=line['boughtQtyExact']:raise SuggestionError('Lượng gói không khớp.','SUGGESTION_CONFLICT',409)
        db.execute('''INSERT INTO cycle_store_lines
            (plan_id,cycle_start,line_id,ingredient_id,store_id_snapshot,store_name_snapshot,ingredient_name_snapshot,
             package_qty_exact,unit,pack_count,unit_price,line_total,bought_qty_exact,basket_version,sale_metadata_json)
             VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',
            (plan_id,start,line['lineId'],line['ingredientId'],line['storeId'],line['storeName'],line['ingredientName'],
             canonical(pack),line['unit'],count,price,line['lineTotal'],bought,version,metadata_json(line)))


def _apply_preview(app,db,account,state,job,meta,witness,payload,digest):
    """Append only the target menus/basket; earlier facts and rowids stay intact."""
    start,end=meta['cycleStart'],meta['cycleEnd']
    paid={day for log in state['logs'] for day in range(log['day'],log.get('coverageEnd',log['day'])+1)}
    if any(day in paid or day in state['consumedDays'] for day in range(start,end+1)):
        raise SuggestionError('Đợt này đã mua hoặc đã dùng, không thể ghi phương án dự kiến.','PLAN_LOCKED',409)
    if set(witness['dailyMenus'])!={str(day) for day in range(start,end+1)}:
        raise SuggestionError('Phương án không thuộc đúng đợt dự kiến.','SUGGESTION_CONFLICT',409)
    old=db.execute('SELECT basket_version FROM plan_cycles WHERE plan_id=? AND cycle_start=?',(state['planId'],start)).fetchone()
    version=(old['basket_version'] if old else 0)+1
    db.execute('''INSERT INTO plan_cycles(plan_id,cycle_start,cycle_end,status,basket_version,proposal_id,
        purchase_day,verified_at,estimated,policy_version,provisional,preview_budget)
        VALUES(?,?,?,'ready',?,?,?,?,?,?,1,?) ON CONFLICT(plan_id,cycle_start) DO UPDATE SET
        cycle_end=excluded.cycle_end,status='ready',basket_version=excluded.basket_version,
        proposal_id=excluded.proposal_id,purchase_day=excluded.purchase_day,verified_at=excluded.verified_at,
        estimated=excluded.estimated,policy_version=excluded.policy_version,provisional=1,preview_budget=excluded.preview_budget''',
        (state['planId'],start,end,version,job['jobId'],start,int(app._now()),witness['estimated'],
         witness.get('policyVersion',POLICY_VERSION)+'/'+job['proofScope'],meta['snapshot']['budget']))
    _write_lines(db,state['planId'],start,witness['lines'],version)
    db.execute('DELETE FROM plan_meals WHERE plan_id=? AND day>=? AND day<=?',(state['planId'],start,end))
    db.executemany('INSERT INTO plan_meals(plan_id,day,slot,dish_id,position) VALUES(?,?,?,?,?)',
        [(state['planId'],int(day),slot,ident,position)
         for day,meals in witness['dailyMenus'].items() for slot,ids in enumerate(meals) for position,ident in enumerate(ids)])
    if state.get('portionPolicy') in (PORTION_POLICY,LEGACY_PORTION_POLICY):
        row=db.execute('SELECT setup_json FROM plans WHERE id=? AND account_id=?',(state['planId'],account)).fetchone()
        setup=json.loads(row['setup_json'])
        levels=setup.setdefault('portionLevelsByDay',{})
        policies=setup.setdefault('portionPoliciesByDay',{})
        for day in witness['dailyMenus']:
            levels[day]=portion_level(meta['snapshot']['state'],int(day))
            policies[day]=portion_policy(meta['snapshot']['state'],int(day))
        db.execute('UPDATE plans SET setup_json=? WHERE id=? AND account_id=?',
            (json.dumps(setup,ensure_ascii=False),state['planId'],account))
    db.execute('UPDATE account_settings SET version=version+1 WHERE account_id=?',(account,))
    app.suggestion_store.mark_applied(db,account,job['jobId'],job['revision'],state['planId'],state['version']+1,payload['operationId'])
    receipt=app.locations.record_operation(db,account,payload['operationId'],digest,state['planId'],state['version']+1)
    fault=getattr(app,'suggestion_fault',None)
    if fault:fault('before_commit')
    live=app.locations._now()
    if job['expiresAt']<=live:
        raise SuggestionError('Đề xuất đã hết hạn trước khi lưu.','SUGGESTION_EXPIRED',410)
    if meta['sourceLocationExpiresAt']<=live:
        raise LocationError('Tọa độ nơi ở đã hết hạn trước khi lưu.','LOCATION_EXPIRED')
    return {'state':app._snapshot(db,account),'receipt':receipt,'replayed':False}


def _invalidate_incompatible_previews(app,db,before,after,catalog,current_end):
    """A setup edit may change future cycle shape, but never paid menus."""
    changed_interval=cycle_finance.cycle_interval(before)!=cycle_finance.cycle_interval(after)
    interval=cycle_finance.cycle_interval(after)
    dishes={dish['id']:dish for dish in catalog['dishes']}
    cleared=set()
    for row in before.get('cycleRecords',{}).values():
        first=row['cycle_start']
        if not row.get('provisional') or first<=current_end or first>after['days']:
            continue
        last=min(first+interval-1,after['days'])
        compatible=not changed_interval
        for day in range(first,last+1):
            meals=after['dailyMenus'].get(str(day),[])
            if (len(meals)!=after['meals'] or any(not meal for meal in meals) or
                    any(ident not in dishes or not app.allowed(dishes[ident],after,catalog)
                        for meal in meals for ident in meal)):
                compatible=False
        if compatible:
            continue
        # Mode changes rebuild pending cycle rows below; otherwise explicitly
        # discard the obsolete proof and basket for this preview only.
        if not changed_interval:
            db.execute('DELETE FROM cycle_store_lines WHERE plan_id=? AND cycle_start=?',(after['planId'],first))
            db.execute("""UPDATE plan_cycles SET status='pending',basket_version=basket_version+1,
                proposal_id=NULL,purchase_day=NULL,verified_at=NULL,estimated=NULL,
                provisional=0,preview_budget=NULL WHERE plan_id=? AND cycle_start=? AND provisional=1""",
                (after['planId'],first))
        cleared.update(range(first,min(after['days'],max(last,row['cycle_end']))+1))
    for day in cleared:
        for field in ('dailyMenus','dayMealCounts','portionLevelsByDay','portionPoliciesByDay'):
            after.get(field,{}).pop(str(day),None)
    after['confirmedDays']=[day for day in after['confirmedDays'] if day not in cleared]


def apply(app,db,account,state,session,payload,action,digest):
    from backend.store_solver import verify_basket
    allowed={'operationId','mode','planIntent','planId','proposalId','proposalRevision','location'}
    if set(payload)-allowed:raise SuggestionError('Chỉ gửi tham chiếu đề xuất đã xem.','REQUEST_INVALID',400)
    job=app.suggestion_store.get_for_apply(db,account,payload.get('proposalId'),payload.get('proposalRevision'))
    intent=job['intent']
    if action=='setup_plan':
        mode=payload.get('mode')
        if intent!=('setup-new' if mode=='new' else 'setup-edit') or payload.get('planIntent')!='apply':
            raise SuggestionError('Đề xuất không thuộc thao tác lưu này.','SUGGESTION_CONFLICT',409)
    elif intent not in ('cycle-auto','cycle-fixed'):
        raise SuggestionError('Đề xuất không thuộc chu kỳ này.','SUGGESTION_CONFLICT',409)
    if intent!='setup-new' and payload.get('planId')!=state['planId']:
        raise SuggestionError('Kế hoạch đã thay đổi.','SUGGESTION_STALE',409)
    request=deepcopy(job['draft']['request'])
    request.update(version=state['version'],location=payload.get('location'))
    meta=snapshot_metadata(app,db,account,session,request,current=state)
    if meta['inputFingerprint']!=job['inputFingerprint']:
        raise SuggestionError('Dữ liệu đã đổi. Hãy kiểm tra và xem lại đề xuất.','SUGGESTION_STALE',409)
    witness=job['result'];verified=verify_basket(meta['snapshot'],witness['dailyMenus'],witness['lines'])
    if verified['status']!='feasible' or verified['estimated']!=witness['estimated']:
        raise SuggestionError('Phương án không còn hợp lệ. Hãy kiểm tra lại.','SUGGESTION_STALE',409)
    if meta['snapshot'].get('provisional'):
        return _apply_preview(app,db,account,state,job,meta,witness,payload,digest)
    draft=deepcopy(meta['snapshot']['state'])
    draft.update({k:v for k,v in state.items() if k not in BUSINESS_FIELDS})
    draft['dailyMenus'].update(deepcopy(witness['dailyMenus']))
    if draft.get('portionPolicy') in (PORTION_POLICY, LEGACY_PORTION_POLICY):
        levels = draft.setdefault('portionLevelsByDay', {})
        policies = draft.setdefault('portionPoliciesByDay', {})
        for day in witness['dailyMenus']:
            levels[day] = portion_level(meta['snapshot']['state'], int(day))
            policies[day] = portion_policy(meta['snapshot']['state'], int(day))
    new=intent=='setup-new'
    if new:
        draft['shoppingPolicy']=POLICY
        draft['planId']=uuid.uuid4().hex
        db.execute('UPDATE plans SET active=0 WHERE account_id=? AND active=1',(account,))
        db.execute('''INSERT INTO plans(id,account_id,active,budget,days,day,meals,nutrition,
            preferences_json,excluded_json,confirmed_days_json,created_at,allergies_json)
            VALUES(?,?,1,?,?,?,?,?,?,?,?,?,?)''',
            (draft['planId'],account,draft['budget'],draft['days'],draft['day'],draft['meals'],draft['nutrition'],
             json.dumps(draft['preferences']),json.dumps(draft['excluded']),'[]',int(app._now()),json.dumps(draft['allergies'])))
    else:
        cycle_finance.preserve_paid_menus(state,draft,app,meta['snapshot']['catalog'])
    start,end=meta['cycleStart'],meta['cycleEnd']
    paid={d for log in draft['logs'] for d in range(log['day'],log.get('coverageEnd',log['day'])+1)}
    if any(d in paid or d in draft['consumedDays'] for d in range(draft['day'],end+1)):
        raise SuggestionError('Không thay thực đơn hoặc giỏ của ngày đã mua/dùng.','PLAN_LOCKED',409)
    if intent=='setup-edit':
        _invalidate_incompatible_previews(app,db,state,draft,meta['snapshot']['catalog'],end)
    if draft.get('shoppingPolicy')==POLICY:
        if not new and state.get('hasFridge',True)!=draft.get('hasFridge',True):
            db.execute("DELETE FROM plan_cycles WHERE plan_id=? AND status!='purchased'",(draft['planId'],))
        interval=cycle_finance.cycle_interval(draft)
        for first in range(1,draft['days']+1,interval):
            db.execute('''INSERT OR IGNORE INTO plan_cycles(plan_id,cycle_start,cycle_end,status,basket_version,policy_version)
                VALUES(?,?,?,'pending',0,?)''',(draft['planId'],first,min(first+interval-1,draft['days']),POLICY))
        db.execute("DELETE FROM plan_cycles WHERE plan_id=? AND cycle_start>? AND status!='purchased'",(draft['planId'],draft['days']))
        db.execute("UPDATE plan_cycles SET cycle_end=MIN(cycle_start+?,?) WHERE plan_id=? AND status!='purchased'",(interval-1,draft['days'],draft['planId']))
    old=db.execute('SELECT basket_version,policy_version FROM plan_cycles WHERE plan_id=? AND cycle_start=?',(draft['planId'],start)).fetchone()
    version=(old['basket_version'] if old else 0)+1
    policy=(old['policy_version'] if old and job['proofScope']=='candidate_pack_vector' else witness.get('policyVersion',POLICY_VERSION)+'/'+job['proofScope'])
    db.execute('''INSERT INTO plan_cycles(plan_id,cycle_start,cycle_end,status,basket_version,proposal_id,purchase_day,verified_at,estimated,policy_version)
        VALUES(?,?,?,'ready',?,?,?,?,?,?) ON CONFLICT(plan_id,cycle_start) DO UPDATE SET
        cycle_end=excluded.cycle_end,status='ready',basket_version=excluded.basket_version,proposal_id=excluded.proposal_id,
        purchase_day=excluded.purchase_day,verified_at=excluded.verified_at,estimated=excluded.estimated,policy_version=excluded.policy_version,
        provisional=0,preview_budget=NULL''',
        (draft['planId'],start,end,version,job['jobId'],draft['day'],int(app._now()),witness['estimated'],policy))
    _write_lines(db,draft['planId'],start,witness['lines'],version)
    draft['confirmedDays']=[d for d in draft['confirmedDays'] if d<draft['day'] or d>end]
    app._write(db,account,draft)
    choice=app.locations.resolve(db,account,session,payload.get('location'))
    app.locations.save(db,account,choice)
    app.suggestion_store.mark_applied(db,account,job['jobId'],job['revision'],draft['planId'],state['version']+1,payload['operationId'])
    receipt=app.locations.record_operation(db,account,payload['operationId'],digest,draft['planId'],state['version']+1)
    fault=getattr(app,'suggestion_fault',None)
    if fault:fault('before_commit')
    live=app.locations._now()
    if job['expiresAt']<=live:
        raise SuggestionError('Đề xuất đã hết hạn trước khi lưu.','SUGGESTION_EXPIRED',410)
    if meta['sourceLocationExpiresAt']<=live:
        raise LocationError('Tọa độ nơi ở đã hết hạn trước khi lưu.','LOCATION_EXPIRED')
    if meta['locationProofExpiresAt'] is not None and meta['locationProofExpiresAt']<=live:
        raise LocationError('Xác nhận nơi ở đã hết hạn trước khi lưu.','PREVIEW_EXPIRED')
    return {'state':app._snapshot(db,account),'receipt':receipt,'replayed':False}


def command(app,db,state,catalog,action,payload):
    if not state['hasPlan'] or state.get('completed'):
        raise ValueError('Không có kế hoạch đang hoạt động.')
    if any(cycle_finance.covers(log,state['day']) for log in state['logs']):
        raise SuggestionError('Đợt này đã ghi mua, không ghi lặp.','ALREADY_PURCHASED',409)
    expected={'basketVersion'} if action=='confirm_cycle' else {'basketVersion','actual','offerPacks'}
    if set(payload)!=expected:
        raise SuggestionError('Dữ liệu xác nhận giỏ không hợp lệ.','REQUEST_INVALID',400)
    view=state['cycleFinance']
    if type(payload['basketVersion']) is not int or payload['basketVersion']!=view['basketVersion']:
        raise SuggestionError('Phiên bản giỏ mua đã thay đổi.','SUGGESTION_STALE',409)
    witness=current_witness(app,state,catalog)
    if action=='confirm_cycle':
        state['confirmedDays']=sorted(set(state['confirmedDays'])|set(range(state['day'],view['end']+1)))
        return
    if not view['confirmed']:raise ValueError('Hãy xác nhận thực đơn '+('hôm nay' if view['start']==view['end'] else 'cả đợt')+' trước khi ghi mua.')
    counts=payload['offerPacks'];lines=witness['lines']
    if not isinstance(counts,dict) or set(counts)!={l['lineId'] for l in lines} or any(type(counts[l['lineId']]) is not int or counts[l['lineId']]!=l['packCount'] for l in lines):
        raise SuggestionError('Số gói cần được kiểm tra và chấp nhận lại trước khi mua.','CANDIDATE_PACKS_INVALID')
    actual=payload['actual']
    if type(actual) is not int or not 0<=actual<=state['summary']['remaining']:
        raise ValueError('Thực chi phải là số nguyên từ 0 đến ngân sách còn lại.')
    items={}
    for line in lines:
        key=str(line['ingredientId']);info=catalog['ingredients'][key]
        quantity=stock_quantity(line,info)
        items[key]=items.get(key,0)+quantity
    for key,quantity in items.items():
        if quantity:
            state['fridge'].append(set_lot(dict(id=uuid.uuid4().hex,key=key,
                expiry=state['day']+catalog['ingredients'][key]['life']-1,
                origin=f"purchase-daily:{state['planId']}:{state['day']}" if state.get('hasFridge') is False else 'purchase'),quantity))
    dishes=[dish for day in range(state['day'],view['end']+1) for dish in app.menu(state,catalog,day)]
    ident=uuid.uuid4().hex
    log=dict(id=ident,day=state['day'],coverageEnd=view['end'],planned=witness['estimated'],
        actual=actual,names=[d['name'] for d in dishes],dishIds=[d['id'] for d in dishes],
        items={k:mirror(v) for k,v in items.items()},itemsExact={k:canonical(v) for k,v in items.items()})
    db.execute('''INSERT INTO purchases(id,plan_id,day,planned,actual,names_json,dish_ids_json,coverage_end,recorded_at)
        VALUES(?,?,?,?,?,?,?,?,?)''',(ident,state['planId'],state['day'],log['planned'],actual,
        json.dumps(log['names'],ensure_ascii=False),json.dumps(log['dishIds']),view['end'],int(app._now())))
    for line in lines:
        db.execute('''INSERT INTO purchase_store_lines(purchase_id,line_id,ingredient_id,store_id_snapshot,
            store_name_snapshot,ingredient_name_snapshot,package_qty_exact,unit,pack_count,unit_price,line_total,bought_qty_exact,basket_version,sale_metadata_json)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',(ident,line['lineId'],line['ingredientId'],line['storeId'],line['storeName'],
            line['ingredientName'],line['packageQtyExact'],line['unit'],line['packCount'],line['unitPrice'],line['lineTotal'],
            line['boughtQtyExact'],view['basketVersion'],metadata_json(line)))
    state['logs'].append(log)
    db.execute("UPDATE plan_cycles SET status='purchased',purchase_day=?,verified_at=? WHERE plan_id=? AND cycle_start=?",
               (state['day'],int(app._now()),state['planId'],view['start']))

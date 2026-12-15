"""Pure, exact package cover and linear verification of a requested basket."""
from copy import deepcopy
from contextlib import contextmanager
from fractions import Fraction
from itertools import permutations
from math import asin, ceil, cos, gcd, isfinite, radians, sin, sqrt

from backend.quantities import (Cancelled, QuantityError, ResourceLimit, canonical,
    checked, convert_quantity, parse_quantity)
from backend.cycle_needs import compute_needs
from backend.cost_config import (
    BETA_EFFORT,
    CIRCUITY_FACTOR,
    C_FUEL,
    D_COMFORT,
    MAX_HOME_RADIUS_VEHICLE,
    MAX_LEG_WALK,
    MAX_TOTAL_WALK,
    OVERSIZED_FRESH_STRICT,
    VOT_PER_HOUR,
    V_VEHICLE,
    V_WALK,
    fridge_lambda,
    no_fridge_waste_weight,
    is_oversized_fresh_offer,
)

# Backwards-compatible alias for callers referencing the previous constant name.
MAX_LEG_VEHICLE = MAX_HOME_RADIUS_VEHICLE


def road_distance(first, second):
    """Khoảng cách di chuyển ước tính (km) = 1.25 * Haversine(first, second)."""
    return CIRCUITY_FACTOR * distance(first, second)


def travel_cost(straight_km, has_vehicle=True):
    """Tính chi phí di chuyển quy đổi (VNĐ) theo phương tiện từ khoảng cách đường chim bay."""
    d = CIRCUITY_FACTOR * straight_km
    if has_vehicle:
        return d * (C_FUEL + VOT_PER_HOUR / V_VEHICLE)
    effort = BETA_EFFORT * (max(0.0, d - D_COMFORT) ** 2)
    return d * (VOT_PER_HOUR / V_WALK) + effort


def _has_vehicle(snapshot):
    state = snapshot.get('state') if isinstance(snapshot, dict) else None
    if isinstance(state, dict) and 'hasVehicle' in state:
        return bool(state['hasVehicle'])
    if isinstance(snapshot, dict) and 'hasVehicle' in snapshot:
        return bool(snapshot['hasVehicle'])
    return True


def _has_fridge(snapshot):
    state = snapshot.get('state') if isinstance(snapshot, dict) else None
    if isinstance(state, dict) and 'hasFridge' in state:
        return bool(state['hasFridge'])
    if isinstance(snapshot, dict) and 'hasFridge' in snapshot:
        return bool(snapshot['hasFridge'])
    return True


def _within_hard_limit(leg_road_km, total_road_km, has_vehicle, home_road_km=None):
    """Kiểm tra giới hạn quãng đường cứng (đã nhân hệ số 1.25, chỉ tính đường đi)."""
    if has_vehicle:
        radius_km = leg_road_km if home_road_km is None else home_road_km
        return radius_km <= MAX_HOME_RADIUS_VEHICLE
    return leg_road_km <= MAX_LEG_WALK and total_road_km <= MAX_TOTAL_WALK


def _filter_oversized_offers(offers, all_ingredient_offers, q_need, has_fridge):
    """Lọc bỏ gói tươi sống quá lớn (q_pack / q_need > 2.5).

    Trả về (eligible_offers, blocked_by_oversized).
    """
    if not offers:
        return [], False
    kept = [
        o for o in offers
        if not is_oversized_fresh_offer(
            o['ingredientId'], o.get('foodGroup', 'other'), q_need, o['pack'], has_fridge,
            preservation=o.get('preservationGroup')
        )
    ]
    if kept:
        return kept, False
    if OVERSIZED_FRESH_STRICT:
        return [], True
    has_any_valid = any(
        not is_oversized_fresh_offer(
            o['ingredientId'], o.get('foodGroup', 'other'), q_need, o['pack'], has_fridge,
            preservation=o.get('preservationGroup')
        )
        for o in all_ingredient_offers
    )
    if has_any_valid:
        return [], True
    return list(offers), False


class SolverControl:
    def __init__(self, cancel=None, emit=None, state_limit=250000):
        self.cancel = cancel or (lambda: False)
        self.emit = emit or (lambda progress: None)
        self.state_limit = state_limit
        self.progress = {'menuLeaves': 0, 'prunedSubtrees': 0, 'packStates': 0}
        self.cover_cache = {}
        self.profile_cache = {}
        self.route_cache = {}
        self.route_tables = {}
        self.route_table_states = 0
        self.economic_cache = {}
        self.active_states = 0

    def check(self, resident=0):
        if self.cancel():
            raise Cancelled()
        if (resident + self.active_states + len(self.cover_cache) + len(self.profile_cache) +
                len(self.route_cache) + self.route_table_states + len(self.economic_cache)) > self.state_limit:
            raise ResourceLimit('Bộ tìm đã chạm giới hạn bộ nhớ; chưa chứng minh không khả thi.')

    @contextmanager
    def reserve(self, states):
        self.active_states += states
        try:
            self.check()
            yield
        finally:
            self.active_states -= states

    def bump(self, field, amount=1):
        self.progress[field] += amount
        self.check()
        if field == 'menuLeaves' or (field == 'packStates' and self.progress['packStates'] % 100 == 0):
            self.emit(dict(self.progress))


def minimum_cover(demand, offers, control=None):
    """Sparse residual DAG, exact quantities; no array indexed by demand."""
    control = control or SolverControl()
    demand = parse_quantity(demand, internal=True)
    normalized = []
    for index, offer in enumerate(offers):
        pack = parse_quantity(offer.get('pack', offer.get('package_qty')), positive=True, internal=True)
        price = offer.get('price')
        if type(price) is not int or price < 0:
            raise QuantityError('Giá gói phải là số nguyên không âm.')
        normalized.append((str(offer.get('id', offer.get('lineId', index))), pack, price))
    normalized.sort(key=lambda row: row[0])
    if not demand:
        return {'cost': 0, 'counts': {}, 'boughtExact': '0'}
    if not normalized:
        return None
    cache_key = (canonical(demand), tuple((i, canonical(p), c) for i, p, c in normalized))
    if cache_key in control.cover_cache:
        return deepcopy(control.cover_cache[cache_key])
    scale = 1
    for _, pack, _ in normalized:
        scale = scale * pack.denominator // gcd(scale, pack.denominator)
        checked(Fraction(scale), internal=True)
    step = 0
    for _, pack, _ in normalized:
        step = gcd(step, int(pack * scale))
    units = [int(pack * scale) // step for _, pack, _ in normalized]
    required = ceil(checked(demand * scale / step, internal=True))
    zero = (0,) * len(normalized)
    memo = {0: (0, 0, zero)}
    stack = [(required, False)]
    while stack:
        control.check(len(memo) + len(stack))
        remaining, expanded = stack.pop()
        if remaining in memo:
            continue
        if not expanded:
            stack.append((remaining, True))
            for unit in units:
                child = max(0, remaining - unit)
                if child not in memo:
                    stack.append((child, False))
            continue
        best = None
        for index, (_, _, price) in enumerate(normalized):
            cost, count, vector = memo[max(0, remaining - units[index])]
            candidate = list(vector)
            candidate[index] += 1
            candidate = tuple(candidate)
            rank = (cost + price, count + 1, tuple(-n for n in candidate))
            if best is None or rank < best[0]:
                best = (rank, (cost + price, count + 1, candidate))
        memo[remaining] = best[1]
        control.bump('packStates')
    cost, _, vector = memo[required]
    # The secondary count objective excludes redundant zero-price packages.
    bought = sum((n * pack for n, (_, pack, _) in zip(vector, normalized)), Fraction(0))
    result = {'cost': cost, 'counts': {ident: n for (ident, _, _), n in zip(normalized, vector) if n},
              'boughtExact': canonical(bought)}
    control.cover_cache[cache_key] = result
    control.check()
    return deepcopy(result)


def _economic_cover(demand, offers, control, *, prefer_less_bought):
    """Cover using economic types, sharing work across equivalent branches.

    Shop identity does not affect additional packages after the exact-mask base
    pack has activated each required shop. Higher-priced packages of the same
    size cannot improve cash, surplus, or package count in this residual cover.
    """
    demand = parse_quantity(demand, internal=True)
    if not demand:
        return dict(cost=0, bought=Fraction(0), packCount=0, parts=())
    cheapest = {}
    for offer in offers:
        pack, price = offer['pack'], offer['price']
        cheapest[pack] = min(price, cheapest.get(pack, price))
    rows = tuple(sorted(cheapest.items()))
    if not rows:
        return None
    key = (canonical(demand), bool(prefer_less_bought),
           tuple((canonical(pack), price) for pack, price in rows))
    if key in control.economic_cache:
        return control.economic_cache[key]
    scale = 1
    for pack, _ in rows:
        scale = scale * pack.denominator // gcd(scale, pack.denominator)
        checked(Fraction(scale), internal=True)
    step = 0
    for pack, _ in rows:
        step = gcd(step, int(pack * scale))
    units = [int(pack * scale) // step for pack, _ in rows]
    required = ceil(checked(demand * scale / step, internal=True))
    memo = {0: (0, Fraction(0), 0, (0,) * len(rows))}
    stack = [(required, False)]
    while stack:
        control.check(len(memo) + len(stack))
        remaining, expanded = stack.pop()
        if remaining in memo:
            continue
        if not expanded:
            stack.append((remaining, True))
            for unit in units:
                child = max(0, remaining-unit)
                if child not in memo:
                    stack.append((child, False))
            continue
        best = None
        for index, (pack, price) in enumerate(rows):
            cost, bought, count, vector = memo[max(0, remaining-units[index])]
            candidate = list(vector)
            candidate[index] += 1
            candidate = tuple(candidate)
            value = (cost+price, checked(bought+pack, internal=True), count+1, candidate)
            rank = (value[0], value[1] if prefer_less_bought else Fraction(0),
                    value[2], tuple(-n for n in candidate))
            if best is None or rank < best[0]:
                best = (rank, value)
        memo[remaining] = best[1]
        control.bump('packStates')
    cost, bought, count, vector = memo[required]
    result = dict(cost=cost, bought=bought, packCount=count,
                  parts=tuple((pack, price, n) for (pack, price), n in zip(rows, vector) if n))
    control.economic_cache[key] = result
    control.check()
    return result


def _economic_counts(cover, offers, base=None):
    counts = dict(base or {})
    representatives = {}
    for offer in offers:
        pair = (offer['pack'], offer['price'])
        ident = offer['id']
        if pair not in representatives or ident < representatives[pair]:
            representatives[pair] = ident
    for pack, price, count in cover['parts']:
        ident = representatives[(pack, price)]
        counts[ident] = counts.get(ident, 0) + count
    return counts


def _retail_cover(demand, offers, control, *, forced=False, prefer_less_bought=True):
    """Exact mixed cover for fixed packages and 50g + 1g counter sales.

    A used counter starts with its minimum. Additional weighed quantity can be
    assigned to one cheapest counter: all counters for an ingredient have the
    same minimum/step/basis and their minimum is an integer price basis. Ceiling
    payment therefore cannot improve by splitting an increment. Enumerating the
    residual package DAG and the weighed terminal covers every cash optimum.
    """
    demand = parse_quantity(demand, internal=True)
    if not offers:
        return None if demand else dict(cost=0, boughtExact='0', packCount=0, counts={})
    weights = [offer for offer in offers if offer.get('saleMode') == 'weight']
    packages = [offer for offer in offers if offer.get('saleMode') != 'weight']
    if not weights:
        if forced:
            bought = sum((offer['pack'] for offer in offers), Fraction(0))
            extra = _economic_cover(max(Fraction(0), demand-bought), offers, control,
                                    prefer_less_bought=prefer_less_bought)
            return dict(cost=sum(offer['price'] for offer in offers)+extra['cost'],
                boughtExact=canonical(bought+extra['bought']),
                packCount=len(offers)+extra['packCount'],
                counts=_economic_counts(extra, offers, {offer['id']:1 for offer in offers}))
        extra = _economic_cover(demand, offers, control, prefer_less_bought=prefer_less_bought)
        return dict(cost=extra['cost'], boughtExact=canonical(extra['bought']),
                    packCount=extra['packCount'], counts=_economic_counts(extra, offers))
    geometry = {(offer['minQty'], offer['stepQty'], offer['soldPack'], offer['stockUnitSize']) for offer in weights}
    if len(geometry) != 1:
        raise ResourceLimit('Chưa hỗ trợ trộn các bước cân khác nhau cho cùng nguyên liệu.')
    minimum, step, basis, stock_size = next(iter(geometry))
    if (minimum/basis).denominator != 1:
        raise ResourceLimit('Mức cân tối thiểu chưa trùng bội số của cơ sở tính giá.')
    base_counts = {offer['id']:(minimum if offer.get('saleMode')=='weight' else 1)
                   for offer in offers} if forced else {}
    base_bought = sum(((minimum/stock_size if offer.get('saleMode')=='weight' else offer['pack'])
                       for offer in offers), Fraction(0)) if forced else Fraction(0)
    base_cash = sum((ceil(minimum*offer['price']/basis) if offer.get('saleMode')=='weight'
                     else offer['price']) for offer in offers) if forced else 0
    residual = max(Fraction(0), demand-base_bought)
    # Equivalent branches share only economic work; store IDs are materialized
    # afterwards so a change of address/identity never reuses a stale witness.
    cheapest = {}
    for offer in packages:
        cheapest[offer['pack']] = min(offer['price'], cheapest.get(offer['pack'], offer['price']))
    rows = tuple(sorted(cheapest.items()))
    price = min(offer['price'] for offer in weights)
    weight_offer = min((offer for offer in weights if offer['price']==price), key=lambda offer:offer['id'])
    cache_key = ('retail',canonical(residual),bool(forced),bool(prefer_less_bought),
        canonical(minimum),canonical(step),canonical(basis),canonical(stock_size),price,
        tuple((canonical(pack),cost) for pack,cost in rows))
    if cache_key in control.economic_cache:
        extra = control.economic_cache[cache_key]
    else:
        # Each memo state is a residual after removing a whole package. The
        # gram step does not create a per-gram array or recursive Python calls.
        zero_vector = (0,)*len(rows)
        memo = {Fraction(0):(0,Fraction(0),0,zero_vector,Fraction(0))}
        stack = [(residual,False)]
        while stack:
            control.check(len(memo)+len(stack))
            remaining, expanded = stack.pop()
            if remaining in memo:
                continue
            if not expanded:
                stack.append((remaining,True))
                for pack,_ in rows:
                    child = max(Fraction(0),remaining-pack)
                    if child not in memo:
                        stack.append((child,False))
                continue
            sold = ceil(remaining*stock_size/step)*step
            if not forced:
                sold = max(minimum,sold)
            best = (ceil(sold*price/basis),sold/stock_size,int(not forced),zero_vector,sold)
            best_rank = (best[0],best[1] if prefer_less_bought else Fraction(0),best[2],
                         tuple(-n for n in best[3]),best[4])
            for index,(pack,cost) in enumerate(rows):
                old = memo[max(Fraction(0),remaining-pack)]
                vector = list(old[3]); vector[index] += 1
                candidate = (old[0]+cost,checked(old[1]+pack,internal=True),old[2]+1,tuple(vector),old[4])
                rank = (candidate[0],candidate[1] if prefer_less_bought else Fraction(0),candidate[2],
                        tuple(-n for n in candidate[3]),candidate[4])
                if rank < best_rank:
                    best,best_rank = candidate,rank
            memo[remaining] = best
            control.bump('packStates')
        extra = memo[residual]
        control.economic_cache[cache_key] = extra
        control.check()
    counts = dict(base_counts)
    for (pack,cost),amount in zip(rows,extra[3]):
        if amount:
            ident = min(offer['id'] for offer in packages if offer['pack']==pack and offer['price']==cost)
            counts[ident] = counts.get(ident,0)+amount
    if extra[4]:
        ident = weight_offer['id']
        counts[ident] = counts.get(ident,Fraction(0))+extra[4]
    return dict(cost=base_cash+extra[0],boughtExact=canonical(base_bought+extra[1]),
                packCount=(len(offers) if forced else 0)+extra[2],counts=counts)


def _cover_profile(demand, offers, store_mask, store_bits, control, *, prefer_less_bought):
    """Exact used-shop cover: one base package/shop plus an economic residual.

    The catalog has exactly one package offer per (shop, ingredient). Every
    exact-mask solution therefore contains this base vector. Removing the base
    leaves an ordinary unbounded residual cover; this equivalence has no pack
    count cutoff and preserves redundant/zero-price walking bridge purchases.
    """
    demand = parse_quantity(demand, positive=True, internal=True)
    selected = sorted((offer for offer in offers if store_bits[offer['storeId']] & store_mask),
                      key=lambda offer: offer['id'])
    key = (canonical(demand), store_mask, bool(prefer_less_bought),
           tuple((offer['id'], canonical(offer['pack']), offer['price'],
                  store_bits[offer['storeId']]) for offer in selected))
    if key in control.profile_cache:
        return control.profile_cache[key]
    if not selected:
        return None
    if len({offer['storeId'] for offer in selected}) != len(selected):
        raise QuantityError('Multiple package offers for one shop and ingredient are not supported.')
    bought = sum((offer['pack'] for offer in selected), Fraction(0))
    cost = sum(offer['price'] for offer in selected)
    extra = _economic_cover(max(Fraction(0), demand-bought), selected, control,
                            prefer_less_bought=prefer_less_bought)
    counts = _economic_counts(extra, selected, {offer['id']: 1 for offer in selected})
    result = dict(cost=cost+extra['cost'], boughtExact=canonical(bought+extra['bought']),
                  packCount=len(selected)+extra['packCount'], storeMask=store_mask, counts=counts)
    control.profile_cache[key] = result
    control.check()
    return result


def _point(value):
    try:
        latitude, longitude = value['latitude'], value['longitude']
        if isinstance(latitude, bool) or isinstance(longitude, bool):
            return None
        latitude, longitude = float(latitude), float(longitude)
        if isfinite(latitude) and isfinite(longitude) and -90 <= latitude <= 90 and -180 <= longitude <= 180:
            return (latitude, longitude)
    except (KeyError, TypeError, ValueError, OverflowError):
        pass
    return None


def distance(first, second):
    lat1, lon1 = map(radians, first)
    lat2, lon2 = map(radians, second)
    hav = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
    return 6371.0088 * 2 * asin(sqrt(min(1.0, max(0.0, hav))))


def _offers(snapshot):
    ingredients = snapshot['catalog']['ingredients']
    known, unknown, offered = {}, {}, set()
    stores = snapshot['catalog'].get('stores', [])
    if isinstance(stores, dict):
        stores = list(stores.values())
    for store in stores:
        store_id = str(store['id'])
        for row in store.get('items', []):
            if row.get('available', True) is False or row.get('available') == 0:
                continue
            key = str(row.get('ingredient_id', row.get('ingredientId')))
            offered.add(key)
            if key not in ingredients:
                continue
            missing = []
            try:
                original_pack = parse_quantity(row.get('packageQtyExact', row.get('package_qty')), positive=True, internal=True)
                unit = row.get('unit')
                mode = row.get('saleMode',row.get('sale_mode','package'))
                if mode not in ('package','weight','piece'):
                    raise QuantityError('Quy cách bán không hợp lệ.')
                stock_size = parse_quantity(row.get('stockUnitSizeExact',row.get('stock_unit_size',1)),positive=True,internal=True)
                minimum = parse_quantity(row.get('minQtyExact',row.get('min_qty',0)),internal=True)
                step = parse_quantity(row.get('stepQtyExact',row.get('step_qty',0)),internal=True)
                if mode == 'weight':
                    if unit != 'g' or not minimum or not step:
                        raise QuantityError('Quy cách cân không hợp lệ.')
                    if (unit != ingredients[key]['unit'] and
                            'stockUnitSizeExact' not in row and 'stock_unit_size' not in row):
                        raise QuantityError('Thiếu khối lượng quy đổi từ hàng bán cân sang đơn vị kho.')
                    pack = original_pack/stock_size
                else:
                    pack = convert_quantity(original_pack, unit, ingredients[key]['unit'])
                    if stock_size != 1:
                        raise QuantityError('Quy đổi đơn vị đếm không hợp lệ.')
            except ResourceLimit:
                raise
            except QuantityError:
                missing.append('package_qty/unit')
                original_pack = pack = None
            price = row.get('price', row.get('unitPrice'))
            if type(price) is not int or price < 0:
                missing.append('price')
            point = _point(store)
            if point is None:
                missing.append('latitude/longitude')
            if missing:
                entry = {'storeId': store_id, 'ingredientId': int(key), 'fields': missing,
                         'saleMode':row.get('saleMode',row.get('sale_mode','package'))}
                if type(price) is int and price >= 0:
                    entry['knownPrice'] = price
                if pack is not None:
                    entry['knownPackExact'] = canonical(pack)
                unknown.setdefault(key, []).append(entry)
                continue
            line_id = store_id + ':' + key
            known.setdefault(key, []).append({'id': line_id, 'lineId': line_id,
                'ingredientId': int(key), 'ingredientName': ingredients[key]['name'],
                'foodGroup': ingredients[key].get('foodGroup', 'other'),
                'preservationGroup': ingredients[key].get('preservationGroup'),
                'storeId': store_id, 'storeName': store.get('name', store_id),
                'pack': pack, 'packageQtyExact': canonical(original_pack), 'unit': unit,
                'price': price, 'unitPrice': price, 'point': point,
                'saleMode':mode,'soldPack':original_pack,'stockUnitSize':stock_size,
                'minQty':minimum,'stepQty':step})
    return known, unknown, offered


def _line(offer, count):
    if count > 9007199254740991:
        raise ResourceLimit('Số gói vượt giới hạn biểu diễn an toàn của giao diện.')
    if offer.get('saleMode') == 'weight':
        sold = parse_quantity(count,positive=True,internal=True)
        price = ceil(sold*offer['price']/offer['soldPack'])
        return {'lineId':offer['lineId'],'ingredientId':offer['ingredientId'],
            'ingredientName':offer['ingredientName'],'storeId':offer['storeId'],
            'storeName':offer['storeName'],'packageQtyExact':canonical(sold),
            'unit':offer['unit'],'packCount':1,'unitPrice':price,
            'boughtQtyExact':canonical(sold),'lineTotal':price,
            'saleMode':'weight','priceBaseQtyExact':canonical(offer['soldPack']),
            'priceBase':offer['price'],'minQtyExact':canonical(offer['minQty']),
            'stepQtyExact':canonical(offer['stepQty']),
            'stockUnitSizeExact':canonical(offer['stockUnitSize'])}
    line = {'lineId': offer['lineId'], 'ingredientId': offer['ingredientId'],
        'ingredientName': offer['ingredientName'], 'storeId': offer['storeId'],
        'storeName': offer['storeName'], 'packageQtyExact': offer['packageQtyExact'],
        'unit': offer['unit'], 'packCount': count, 'unitPrice': offer['price'],
        'boughtQtyExact': canonical(parse_quantity(offer['packageQtyExact'], internal=True) * count),
        'lineTotal': count * offer['price']}
    if offer.get('saleMode') == 'piece':
        line.update(saleMode='piece',priceBaseQtyExact=offer['packageQtyExact'],priceBase=offer['price'],
            minQtyExact=canonical(offer['minQty']),stepQtyExact=canonical(offer['stepQty']),stockUnitSizeExact='1')
    return line


def _route_key(point, store_points, has_vehicle):
    return (point, bool(has_vehicle), tuple(sorted(store_points.items())),
            CIRCUITY_FACTOR, C_FUEL, VOT_PER_HOUR, V_VEHICLE, V_WALK,
            D_COMFORT, BETA_EFFORT, MAX_HOME_RADIUS_VEHICLE, MAX_LEG_WALK, MAX_TOTAL_WALK)


def _travel_amount(value):
    # Ignore sub-micro-VND floating noise, consistently in bounds and final rank.
    return Fraction(str(round(value, 6)))


def _prime_routes(store_points, home, has_vehicle, control):
    """All-mask Held--Karp routes, retaining walking cost/distance Pareto labels.

    Vehicle limits are radii, so one shortest-cost label per (mask,last) suffices.
    Walking has both a total-distance resource and nonlinear leg effort: a
    cheaper prefix may have consumed more distance, hence both labels are kept.
    """
    point = _point(home)
    if point is None:
        raise QuantityError('A geocoded origin is required to order shops.')
    ids = sorted(store_points)
    if len(ids) > 16:
        raise ResourceLimit('Quá nhiều địa điểm mua độc lập để hoàn tất tìm tuyến chính xác.')
    family_key = _route_key(point, store_points, has_vehicle)
    if family_key in control.route_tables:
        return control.route_tables[family_key]
    n = len(ids)
    size = 1 << n
    control.check(size)
    roads = [[road_distance(store_points[a], store_points[b]) for b in ids] for a in ids]
    costs = [[travel_cost(distance(store_points[a], store_points[b]), has_vehicle) for b in ids] for a in ids]
    home_roads = [road_distance(point, store_points[ident]) for ident in ids]
    home_costs = [travel_cost(distance(point, store_points[ident]), has_vehicle) for ident in ids]
    labels = {}
    live_labels = 0
    for index, ident in enumerate(ids):
        if _within_hard_limit(home_roads[index], home_roads[index], has_vehicle, home_roads[index]):
            labels[(1 << index, index)] = [(home_costs[index], home_roads[index], (ident,))]
            live_labels += 1
    table = [None] * size
    table[0] = ((), 0.0, 0.0)
    for mask in range(1, size):
        control.check(live_labels + size + n*n*2)
        best = None
        for last in range(n):
            for label in labels.get((mask, last), ()):
                if best is None or label < best:
                    best = label
                cost, road, path = label
                for nxt in range(n):
                    if mask & (1 << nxt):
                        continue
                    control.check(live_labels + size)
                    next_road = road + roads[last][nxt]
                    if not _within_hard_limit(roads[last][nxt], next_road, has_vehicle, home_roads[nxt]):
                        continue
                    candidate = (cost+costs[last][nxt], next_road, path+(ids[nxt],))
                    state = (mask | (1 << nxt), nxt)
                    previous = labels.get(state, [])
                    if has_vehicle:
                        if not previous or candidate < previous[0]:
                            labels[state] = [candidate]
                            live_labels += int(not previous)
                    else:
                        keep = []
                        dominated = False
                        for offset, old in enumerate(previous):
                            if offset % 64 == 0:
                                control.check(live_labels + size)
                            if old[0] <= candidate[0] and old[1] <= candidate[1] and (
                                    old[:2] != candidate[:2] or old[2] <= candidate[2]):
                                dominated = True
                                break
                            if candidate[0] <= old[0] and candidate[1] <= old[1] and (
                                    candidate[:2] != old[:2] or candidate[2] < old[2]):
                                continue
                            keep.append(old)
                        if not dominated:
                            keep.append(candidate)
                            labels[state] = keep
                            live_labels += len(keep)-len(previous)
        if best is not None:
            table[mask] = (best[2], best[0], best[1])
        subset = {ident: store_points[ident] for index, ident in enumerate(ids) if mask & (1 << index)}
        control.route_cache[_route_key(point, subset, has_vehicle)] = table[mask]
    result = tuple(table)
    control.route_tables[family_key] = result
    control.route_table_states += len(result)
    control.check()
    return result


def _route(lines, normalized, home, deficits, has_vehicle=True, *, control=None):
    if not lines:
        return [], []
    control = control or SolverControl()
    control.check()
    point = _point(home)
    if point is None:
        raise QuantityError('A geocoded origin is required to order shops.')
    by_store = {}
    for line in lines:
        by_store.setdefault(line['storeId'], []).append(line)
    store_points = {ident: normalized[rows[0]['lineId']]['point'] for ident, rows in by_store.items()}
    same_point = {}
    for ident in sorted(store_points):
        same_point.setdefault(store_points[ident],[]).append(ident)
    physical = {idents[0]:position for position,idents in same_point.items()}
    key = _route_key(point, physical, has_vehicle)
    if key not in control.route_cache:
        _prime_routes(physical, home, has_vehicle, control)
    cached = control.route_cache[key]
    # An invalid deterministic route is returned for the existing verifier's
    # hard-limit guard; no missing route is misrepresented as a valid witness.
    physical_order = cached[0] if cached is not None else tuple(sorted(physical))
    order = tuple(ident for physical_id in physical_order for ident in same_point[physical[physical_id]])
    stores, route = [], []
    current = point
    for ident in order:
        target = store_points[ident]
        segment = distance(current, target)
        segment_road = CIRCUITY_FACTOR*segment
        stores.append(dict(storeId=ident, storeName=by_store[ident][0]['storeName'],
                           distanceKm=segment, estimatedRoadKm=segment_road,
                           latitude=target[0], longitude=target[1]))
        route.append(dict(fromStoreId=stores[-2]['storeId'] if len(stores)>1 else None,
                          toStoreId=ident, distanceKm=segment, estimatedRoadKm=segment_road,
                          method='straight-line'))
        current = target
    return stores, route


def _route_valid(stores, home, has_vehicle):
    point = _point(home)
    if point is None:
        return False
    total = 0.0
    for store in stores:
        total += store['estimatedRoadKm']
        if not _within_hard_limit(store['estimatedRoadKm'], total, has_vehicle,
                                  road_distance(point, (store['latitude'], store['longitude']))):
            return False
    return True


def _result(snapshot, status, reason=None, **kwargs):
    return dict(status=status, reason=reason, exhausted=status == 'infeasible',
                proofScope=snapshot.get('proofScope', 'fixed_menu_basket_search'), **kwargs)


def _optimistic_offer_cash(deficits, known, unknown, control):
    """Cash-only bound, relaxing geometry, freshness, and missing offer fields."""
    bound = 0
    missing = []
    for key, demand in deficits.items():
        control.check()
        incomplete = unknown.get(key, [])
        missing.extend(incomplete)
        if any('knownPrice' not in item or 'knownPackExact' not in item for item in incomplete):
            continue  # An unknown price or pack may cover this ingredient for zero.
        offers = list(known.get(key, [])) + [dict(id=item['storeId']+':'+key,
            pack=item['knownPackExact'], price=item['knownPrice'],
            saleMode=item.get('saleMode','package')) for item in incomplete]
        if any(offer.get('saleMode')=='weight' for offer in offers):
            # An incomplete offer can only lower the proof bound. Its price per
            # canonical unit is safe even when its minimum/step is unknown.
            if incomplete:
                bound += parse_quantity(demand,internal=True)*min(Fraction(offer['price'])/parse_quantity(offer['pack'],internal=True) for offer in offers)
                continue
            cover = _retail_cover(demand,offers,control)
        else:
            cover = minimum_cover(demand, offers, control)
        if cover is not None:
            bound += cover['cost']
    return bound, missing


def _superset_max(values, bits):
    result = list(values)
    for bit in range(bits):
        flag = 1 << bit
        for mask in range(len(result)):
            if not mask & flag:
                value = result[mask | flag]
                if value is not None and (result[mask] is None or value > result[mask]):
                    result[mask] = value
    return result


def _trip_rank(value, mask, route_info):
    cash, splits, waste, packages, counts = value
    return (Fraction(cash)+_travel_amount(route_info[1]), mask.bit_count(), splits,
            waste, packages, tuple(sorted(counts.items())))


def _select_retail_trip(snapshot, deficits, eligible, store_ids, normalized, control):
    """Sparse exact search over physical buying points and mixed-sale covers.

    Separate stalls at the same market share a zero-distance physical stop;
    they retain separate IDs, prices and shop-count ties. Route tables are over
    physical points, never over all 21 logical shops. Only route/food-bound
    competitive masks get the exact used-shop profile DP. No shop or quantity
    is truncated to obtain a result.
    """
    store_bits = {ident:1<<index for index,ident in enumerate(store_ids)}
    positions = {}
    for offers in eligible.values():
        for offer in offers:
            positions.setdefault(offer['point'],set()).add(offer['storeId'])
    points = {min(ids):position for position,ids in positions.items()}
    physical_ids = sorted(points)
    point_bits = {position:1<<index for index,ident in enumerate(physical_ids) for position in (points[ident],)}
    offer_point = {offer['id']:point_bits[offer['point']] for offers in eligible.values() for offer in offers}
    vehicle,fridge = _has_vehicle(snapshot),_has_fridge(snapshot)
    routes = _prime_routes(points,snapshot['location'],vehicle,control)
    weight_fn = fridge_lambda if fridge else no_fridge_waste_weight
    ingredients = []
    for key in sorted(deficits,key=lambda value:(not value.isdigit(),int(value) if value.isdigit() else value)):
        info = snapshot['catalog']['ingredients'][key]
        weight = parse_quantity(str(weight_fn(int(key),info.get('foodGroup','other'),
            preservation=info.get('preservationGroup'))),internal=True)
        ingredients.append((key,deficits[key],weight,eligible[key]))

    def cover(demand,offers,weight,forced=False):
        return _retail_cover(demand,offers,control,forced=forced,prefer_less_bought=bool(weight))

    def masks(counts):
        stores = physical = 0
        for ident in counts:
            stores |= store_bits[normalized[ident]['storeId']]
            physical |= offer_point[ident]
        return stores,physical

    def rank(value,stores,physical):
        return (Fraction(value[0])+_travel_amount(routes[physical][1]),stores.bit_count(),
                value[1],value[2],value[3],tuple(sorted(value[4].items())))

    minimum = [cover(demand,offers,weight)['cost'] for _,demand,weight,offers in ingredients]
    global_cash = sum(minimum)
    best = None
    candidates = []
    any_valid_route = False
    ordered = sorted((mask for mask in range(1,len(routes)) if routes[mask] is not None),
        key=lambda mask:(_travel_amount(routes[mask][1])+global_cash,mask.bit_count(),mask))
    with control.reserve(len(ordered)):
        for mask in ordered:
            control.check()
            coarse = Fraction(global_cash)+_travel_amount(routes[mask][1])
            if best is not None and (coarse>best[0][0] or
                    (coarse==best[0][0] and mask.bit_count()>best[0][1])):
                continue
            total = [0,0,Fraction(0),0,{}]
            lowers = []
            valid = True
            for index,(_,demand,weight,offers) in enumerate(ingredients):
                selected = [offer for offer in offers if offer_point[offer['id']] & mask]
                result = cover(demand,selected,weight)
                if result is None:
                    valid = False
                    break
                total[0] += result['cost']
                lowers.append(result['cost'])
                used = {normalized[ident]['storeId'] for ident in result['counts']}
                total[1] += int(len(used)>1)
                bought = parse_quantity(result['boughtExact'],internal=True)
                total[2] += weight*max(Fraction(0),bought-demand)/demand
                total[3] += result['packCount']
                total[4].update(result['counts'])
                # Every unprocessed ingredient has its global relaxed bound.
                if best is not None and Fraction(total[0]+sum(minimum[index+1:]))+_travel_amount(routes[mask][1])>best[0][0]:
                    valid = False
                    break
            if not valid:
                continue
            any_valid_route = True
            if total[0] > snapshot['budget']:
                continue
            candidates.append((mask,tuple(lowers)))
            used_stores,used_points = masks(total[4])
            if routes[used_points] is not None:
                current_rank = rank(total,used_stores,used_points)
                if best is None or current_rank < best[0]:
                    best = (current_rank,tuple(total),used_stores)

        for mask,lowers in candidates:
            control.check(len(candidates))
            lower = sum(lowers)+_travel_amount(routes[mask][1])
            if best is not None and (lower>best[0][0] or
                    (lower==best[0][0] and mask.bit_count()>best[0][1])):
                continue
            cap = min(Fraction(snapshot['budget']),best[0][0]-_travel_amount(routes[mask][1])
                      if best is not None else Fraction(snapshot['budget']))
            suffix = [0]*(len(ingredients)+1)
            for index in range(len(ingredients)-1,-1,-1):
                suffix[index] = suffix[index+1]+lowers[index]
            dp = {(0,0):(0,0,Fraction(0),0,{})}
            for index,(_,demand,weight,offers) in enumerate(ingredients):
                available = [offer for offer in offers if offer_point[offer['id']] & mask]
                profile_cap = cap-(sum(lowers)-lowers[index])
                profiles = []
                # Enumerate only affordable base activations. Each selected
                # shop must sell at least its minimum, including walking bridges.
                def profile_sets(offset,selected,base_cash):
                    control.check(len(profiles)+len(dp))
                    if base_cash > profile_cap:
                        return
                    if offset == len(available):
                        if not selected:
                            return
                        key = ('retail-profile',canonical(demand),bool(weight),tuple(offer['id'] for offer in selected),
                            tuple((offer['price'],canonical(offer['pack']),offer.get('saleMode'),
                                   canonical(offer.get('minQty',0)),canonical(offer.get('stepQty',0)),
                                   canonical(offer.get('stockUnitSize',1))) for offer in selected))
                        if key not in control.profile_cache:
                            control.profile_cache[key] = cover(demand,selected,weight,True)
                        result = control.profile_cache[key]
                        if result['cost'] <= profile_cap:
                            stores,physical = masks(result['counts'])
                            bought = parse_quantity(result['boughtExact'],internal=True)
                            waste = checked(weight*max(Fraction(0),bought-demand)/demand,internal=True)
                            profiles.append((stores,physical,result,waste))
                        return
                    profile_sets(offset+1,selected,base_cash)
                    offer = available[offset]
                    activation = ceil(offer['minQty']*offer['price']/offer['soldPack']) if offer.get('saleMode')=='weight' else offer['price']
                    profile_sets(offset+1,selected+[offer],base_cash+activation)
                profile_sets(0,[],0)
                next_dp = {}
                for (used,physical),current in dp.items():
                    for shops,places,profile,waste in profiles:
                        control.check(len(dp)+len(next_dp)+len(profiles)+len(candidates))
                        union = used|shops,physical|places
                        cash = current[0]+profile['cost']
                        if cash+suffix[index+1]>cap:
                            continue
                        prefix = (cash,current[1]+int(shops.bit_count()>1),
                                  checked(current[2]+waste,internal=True),current[3]+profile['packCount'])
                        previous = next_dp.get(union)
                        if previous is not None and prefix>previous[:4]:
                            continue
                        counts = dict(current[4]); counts.update(profile['counts'])
                        value = prefix+(counts,)
                        if previous is None or prefix<previous[:4] or tuple(sorted(counts.items()))<tuple(sorted(previous[4].items())):
                            next_dp[union] = value
                dp = next_dp
                if not dp:
                    break
            for (used,physical),value in dp.items():
                if physical!=mask or value[0]>snapshot['budget']:
                    continue
                current_rank = rank(value,used,physical)
                if best is None or current_rank < best[0]:
                    best = (current_rank,value,used)
    return best,any_valid_route


def _select_trip(snapshot, deficits, eligible, store_ids, normalized, control):
    """Route/economic lower bounds prune masks before exact profile union DP."""
    n = len(store_ids)
    if n > 10:
        raise ResourceLimit('Exact trip optimization supports at most ten eligible shops.')
    size = 1 << n
    bits = {ident: 1 << index for index, ident in enumerate(store_ids)}
    points = {offer['storeId']: offer['point'] for values in eligible.values() for offer in values}
    vehicle, fridge = _has_vehicle(snapshot), _has_fridge(snapshot)
    routes = _prime_routes(points, snapshot['location'], vehicle, control)
    ingredients = []
    for key in sorted(deficits, key=lambda value:(not value.isdigit(), int(value) if value.isdigit() else value)):
        offers = eligible[key]
        if len({offer['storeId'] for offer in offers}) != len(offers):
            raise QuantityError('Multiple package offers for one shop and ingredient are not supported.')
        info = snapshot['catalog']['ingredients'][key]
        weight_fn = fridge_lambda if fridge else no_fridge_waste_weight
        weight = parse_quantity(str(weight_fn(int(key), info.get('foodGroup', 'other'),
            preservation=info.get('preservationGroup'))), internal=True)
        ingredients.append((key, deficits[key], weight, offers))
    count = len(ingredients)
    # These grids are numeric references, not a table indexed by quantity.
    with control.reserve(size*(count*3+4)):
        covers = [[None]*size for _ in ingredients]
        minimum = []
        for index, (_, demand, weight, offers) in enumerate(ingredients):
            cover = _economic_cover(demand, offers, control, prefer_less_bought=bool(weight))
            covers[index][-1] = cover
            minimum.append(cover['cost'])
        global_cash = sum(minimum)
        best = None
        candidates = []
        any_valid_route = False
        ordered_masks = sorted((mask for mask in range(1,size) if routes[mask] is not None),
            key=lambda mask:(_travel_amount(routes[mask][1])+global_cash, mask.bit_count(), mask))
        for mask in ordered_masks:
            control.check()
            coarse = Fraction(global_cash)+_travel_amount(routes[mask][1])
            if best is not None and (coarse > best[0][0] or
                    (coarse == best[0][0] and mask.bit_count() > best[0][1])):
                continue
            value = [0, 0, Fraction(0), 0, {}]
            valid = True
            for index, (_, demand, weight, offers) in enumerate(ingredients):
                available = [offer for offer in offers if bits[offer['storeId']] & mask]
                cover = _economic_cover(demand, available, control, prefer_less_bought=bool(weight))
                covers[index][mask] = cover
                if cover is None:
                    valid = False
                    break
                counts = _economic_counts(cover, available)
                used = {normalized[ident]['storeId'] for ident in counts}
                value[0] += cover['cost']
                value[1] += int(len(used)>1)
                value[2] += weight*max(Fraction(0),cover['bought']-demand)/demand
                value[3] += cover['packCount']
                value[4].update(counts)
            if not valid:
                continue
            any_valid_route = True
            if value[0] > snapshot['budget']:
                continue
            candidates.append((mask, value[0]))
            used_mask = 0
            for ident in value[4]:
                used_mask |= bits[normalized[ident]['storeId']]
            route_info = routes[used_mask]
            if route_info is not None:
                rank = _trip_rank(value, used_mask, route_info)
                if best is None or rank < best[0]:
                    best = (rank, tuple(value), used_mask)
        filtered = []
        for mask, cash_bound in candidates:
            bound = Fraction(cash_bound)+_travel_amount(routes[mask][1])
            if best is None or bound < best[0][0] or (bound == best[0][0] and mask.bit_count() <= best[0][1]):
                filtered.append((mask, cash_bound))
        candidates = filtered
        if not candidates:
            return best, any_valid_route
        # For a final exact mask F, route(F) is constant. Suffix cash bounds
        # limit each partial union; the superset transform computes all such
        # extension bounds in O(n*2**n), not by a four-to-the-n cross product.
        caps = {}
        for mask, _ in candidates:
            caps[mask] = min(Fraction(snapshot['budget']),
                best[0][0]-_travel_amount(routes[mask][1]) if best is not None else Fraction(snapshot['budget']))
        suffix = {mask:[0]*(count+1) for mask,_ in candidates}
        for mask,_ in candidates:
            for index in range(count-1,-1,-1):
                suffix[mask][index] = suffix[mask][index+1]+covers[index][mask]['cost']
        prefix_caps = []
        for index in range(count+1):
            values = [None]*size
            for mask,_ in candidates:
                bound = caps[mask]-suffix[mask][index]
                values[mask] = bound.numerator//bound.denominator
            prefix_caps.append(_superset_max(values,n))
        dp = {0:(0,0,Fraction(0),0,{})}
        for index, (_, demand, weight, offers) in enumerate(ingredients):
            values = [None]*size
            for mask,total in candidates:
                bound = caps[mask]-(total-covers[index][mask]['cost'])
                values[mask] = bound.numerator//bound.denominator
            profile_caps = _superset_max(values,n)
            available_mask = 0
            for offer in offers:
                available_mask |= bits[offer['storeId']]
            profiles = []
            subset = available_mask
            while subset:
                control.check(len(dp)+len(profiles))
                cap = profile_caps[subset]
                if cap is not None:
                    base_cash = sum(offer['price'] for offer in offers if bits[offer['storeId']] & subset)
                    if base_cash <= cap:
                        profile = _cover_profile(demand,offers,subset,bits,control,prefer_less_bought=bool(weight))
                        if profile is not None and profile['cost'] <= cap:
                            bought = parse_quantity(profile['boughtExact'],internal=True)
                            waste = checked(weight*max(Fraction(0),bought-demand)/demand,internal=True)
                            profiles.append((profile,waste))
                subset = (subset-1) & available_mask
            next_dp = {}
            for used,current in dp.items():
                for profile,waste in profiles:
                    control.check(len(dp)+len(next_dp)+len(profiles))
                    union = used|profile['storeMask']
                    cap = prefix_caps[index+1][union]
                    cash = current[0]+profile['cost']
                    if cap is None or cash > cap:
                        continue
                    prefix = (cash,current[1]+int(profile['storeMask'].bit_count()>1),
                              checked(current[2]+waste,internal=True),current[3]+profile['packCount'])
                    previous = next_dp.get(union)
                    if previous is not None and prefix > previous[:4]:
                        continue
                    counts = dict(current[4])
                    counts.update(profile['counts'])
                    value = prefix+(counts,)
                    if previous is None or prefix < previous[:4] or tuple(sorted(counts.items())) < tuple(sorted(previous[4].items())):
                        next_dp[union] = value
            dp = next_dp
        for mask,value in dp.items():
            control.check(len(dp))
            if routes[mask] is None or value[0] > snapshot['budget']:
                continue
            rank = _trip_rank(value,mask,routes[mask])
            if best is None or rank < best[0]:
                best = (rank,value,mask)
        return best, any_valid_route


def solve_basket(snapshot, needs=None, *, control=None, exact_only=False):
    """Optimize a complete trip over package stores and loose-sale counters.

    Hard conditions retain the cash budget, quantities, fresh-pack limits, and
    walking/vehicle geometry. The lexicographic objective is food cash + travel,
    shop count, split-ingredient count, normalized preservation-weighted surplus,
    then package count. ``exact_only`` remains accepted for existing callers;
    both paths now use this same complete-trip objective.
    """
    control = control or SolverControl()
    control.check()
    needs = needs or compute_needs(snapshot)
    deficits = {str(key): parse_quantity(q, internal=True) for key, q in needs['D'].items()
                if parse_quantity(q, internal=True)}
    if not deficits:
        return _result(snapshot, 'feasible', lines=[], estimated=0, stores=[], route=[], needs=needs['rows'])
    home = _point(snapshot.get('location'))
    if home is None:
        return _result(snapshot, 'insufficient_data', 'LOCATION_DATA', missingData=[{'fields': ['location']}])
    known, unknown, offered = _offers(snapshot)
    absent = [key for key in deficits if key not in offered]
    if absent:
        return _result(snapshot, 'infeasible', 'NO_KNOWN_SUPPLY', missingIngredients=list(map(int, absent)))
    budget = snapshot['budget']
    cash_bound, missing = _optimistic_offer_cash(deficits, known, unknown, control)
    if cash_bound > budget:
        return _result(snapshot, 'infeasible', 'BUDGET')
    has_vehicle = _has_vehicle(snapshot)
    has_fridge = _has_fridge(snapshot)
    radius = MAX_HOME_RADIUS_VEHICLE if has_vehicle else MAX_TOTAL_WALK
    eligible = {}
    distance_blocked = oversized_blocked = False
    for key, demand in deficits.items():
        control.check()
        all_offers = known.get(key, [])
        # For walking, use only the total radius here. A shop farther than one
        # leg may still be reached through another buying stop; route feasibility
        # is not monotone with respect to removing shops from a mask.
        nearby = [offer for offer in all_offers if road_distance(home, offer['point']) <= radius]
        if all_offers and not nearby:
            distance_blocked = True
        eligible[key], blocked = _filter_oversized_offers(nearby, nearby, demand, has_fridge)
        oversized_blocked |= bool(nearby and not eligible[key] and blocked)
    if any(not values for values in eligible.values()):
        if missing:
            return _result(snapshot, 'insufficient_data', 'OFFER_DATA', missingData=missing)
        reason = 'DISTANCE_LIMIT' if distance_blocked else 'OVERSIZED_FRESH_PACK' if oversized_blocked else 'NO_KNOWN_SUPPLY'
        return _result(snapshot, 'infeasible', reason)
    store_ids = sorted({offer['storeId'] for values in eligible.values() for offer in values})
    normalized = {offer['id']: offer for values in known.values() for offer in values}
    mixed = len(store_ids)>10 or any(offer.get('saleMode')=='weight' for offers in eligible.values() for offer in offers)
    selector = _select_retail_trip if mixed else _select_trip
    best, any_valid_route = selector(snapshot,deficits,eligible,store_ids,normalized,control)
    if best is not None:
        _, value, mask = best
        cash, _, _, _, counts = value
        lines = [_line(normalized[ident],amount) for ident,amount in sorted(counts.items())]
        stores, route = _route(lines,normalized,snapshot['location'],deficits,
                               has_vehicle=has_vehicle,control=control)
        order = {store['storeId']:index for index,store in enumerate(stores)}
        lines.sort(key=lambda line:(order[line['storeId']],line['ingredientId'],line['lineId']))
        return _result(snapshot,'feasible',lines=lines,estimated=cash,
                       stores=stores,route=route,needs=needs['rows'])
    if missing:
        return _result(snapshot, 'insufficient_data', 'OFFER_DATA', missingData=missing)
    return _result(snapshot, 'infeasible', 'BUDGET' if any_valid_route else 'DISTANCE_LIMIT')


def verify_basket(snapshot, menus, lines, *, strict=True, quantities=None):
    """Check the requested vector linearly; never optimize its package counts."""
    local = dict(snapshot, proofScope='candidate_pack_vector')
    if not _valid_menu(snapshot, menus):
        return _result(local, 'infeasible', 'CANDIDATE_CONSTRAINTS')
    needs = compute_needs(snapshot, menus=menus)
    if needs['errors']:
        if any(e['code'] == 'PORTION_DATA' for e in needs['errors']):
            return _result(local, 'insufficient_data', 'PORTION_DATA', errors=needs['errors'])
        if any(e['code'] == 'PORTION_UNATTAINABLE' for e in needs['errors']):
            return _result(local, 'infeasible', 'PORTION_UNATTAINABLE', errors=needs['errors'])
        reason = 'CANDIDATE_SHELF_LIFE' if any(e['code'] == 'SHELF_LIFE' for e in needs['errors']) else 'CANDIDATE_CONSTRAINTS'
        return _result(local, 'infeasible', reason, errors=needs['errors'])
    known, unknown, _ = _offers(snapshot)
    normalized = {offer['id']: offer for values in known.values() for offer in values}
    selected, bought, missing_data, seen = [], {}, [], set()
    known_total = 0
    for source in lines:
        count = source.get('packCount')
        if type(count) is not int or count < 0:
            raise QuantityError('Số gói phải là số nguyên không âm.')
        ident = source.get('lineId')
        if ident in seen:
            raise QuantityError('Dòng gói mua bị lặp.')
        seen.add(ident)
        if not count:
            continue
        key = str(source['ingredientId'])
        offer_id = str(source['storeId']) + ':' + key
        offer = normalized.get(offer_id)
        if offer is None:
            current_unknown = [item for item in unknown.get(key, []) if item['storeId'] == str(source['storeId'])]
            missing_data.extend(current_unknown)
            if current_unknown and 'knownPrice' in current_unknown[0]:
                known_total += current_unknown[0]['knownPrice'] * count
            if not current_unknown:
                return _result(local, 'infeasible', 'CANDIDATE_CONSTRAINTS')
            continue
        if source.get('saleMode','package') != offer.get('saleMode','package'):
            return _result(local,'incomplete','BASKET_STALE')
        if offer.get('saleMode') == 'weight':
            if count != 1:
                return _result(local,'infeasible','CANDIDATE_CONSTRAINTS')
            sold = parse_quantity((quantities or {}).get(ident,source.get('boughtQtyExact',source.get('packageQtyExact'))),internal=True)
            if not sold:
                continue
            if sold<offer['minQty'] or ((sold-offer['minQty'])/offer['stepQty']).denominator!=1:
                return _result(local,'infeasible','CANDIDATE_CONSTRAINTS')
            expected = _line(offer,sold)
            if strict:
                if (source.get('unit')!=offer['unit'] or source.get('priceBase')!=offer['price'] or
                        any(parse_quantity(source.get(field),internal=True)!=parse_quantity(expected[field],internal=True)
                            for field in ('priceBaseQtyExact','minQtyExact','stepQtyExact','stockUnitSizeExact'))):
                    return _result(local,'incomplete','BASKET_STALE')
                if ident not in (quantities or {}) and (source.get('unitPrice')!=expected['unitPrice'] or
                        source.get('lineTotal')!=expected['lineTotal'] or
                        parse_quantity(source.get('packageQtyExact'),internal=True)!=sold):
                    return _result(local,'incomplete','BASKET_STALE')
            line = expected
            canonical_bought = sold/offer['stockUnitSize']
        else:
            if strict and (source.get('unitPrice') != offer['price'] or source.get('unit') != offer['unit'] or
                           parse_quantity(source.get('packageQtyExact'), internal=True) != parse_quantity(offer['packageQtyExact'], internal=True)):
                return _result(local, 'incomplete', 'BASKET_STALE')
            if offer.get('saleMode')=='piece' and strict and (
                    source.get('priceBase')!=offer['price'] or
                    any(parse_quantity(source.get(field),internal=True)!=expected for field,expected in (
                        ('priceBaseQtyExact',offer['soldPack']),('minQtyExact',offer['minQty']),
                        ('stepQtyExact',offer['stepQty']),('stockUnitSizeExact',Fraction(1))))):
                return _result(local,'incomplete','BASKET_STALE')
            line = _line(offer,count)
            canonical_bought = offer['pack']*count
        # The stable source line ID belongs to the accepted basket version.
        line['lineId'] = ident
        normalized[ident] = offer
        selected.append(line)
        known_total += line['lineTotal']
        bought[key] = checked(bought.get(key, Fraction(0)) + canonical_bought, internal=True)
    estimated = sum(line['lineTotal'] for line in selected)
    if known_total > snapshot['budget']:
        return _result(local, 'infeasible', 'CANDIDATE_OVER_BUDGET')
    for key, q in needs['D'].items():
        if bought.get(key, 0) < parse_quantity(q, internal=True):
            if any(str(item['ingredientId']) == key for item in missing_data):
                continue
            return _result(local, 'infeasible', 'CANDIDATE_INSUFFICIENT_QUANTITY')
    if missing_data:
        return _result(local, 'insufficient_data', 'OFFER_DATA', missingData=missing_data)
    if selected and _point(snapshot.get('location')) is None:
        return _result(local, 'insufficient_data', 'LOCATION_DATA')
    stores, route = _route(selected, normalized, snapshot.get('location'), needs['D'], has_vehicle=_has_vehicle(snapshot))
    if not _route_valid(stores, snapshot.get('location'), _has_vehicle(snapshot)):
        return _result(local, 'infeasible', 'DISTANCE_LIMIT')
    return _result(local, 'feasible', dailyMenus=deepcopy(menus), lines=selected, estimated=estimated,
        stores=stores, route=route, needs=needs['rows'], needsByDay=needs['needsByDay'],
        allocatedLots=needs['allocatedLots'], missingByDay=needs['missingByDay'],
        portionedMenus=needs['portionedMenus'])


def _valid_menu(snapshot, menus):
    from backend.meal_suggest import main_groups, rotation_groups, specific_main_policy
    from backend.recipe_preferences import tailored
    from backend.dietary import vegetarian_status, ingredient_food_groups
    state, catalog = snapshot['state'], snapshot['catalog']
    lookup = {dish['id']: dish for dish in catalog['dishes']}
    allowed = set(snapshot.get('allowedDishIds', lookup))
    auto = snapshot.get('verificationPolicy', 'auto' if snapshot.get('proofScope') == 'cycle_menu_search' else 'manual') == 'auto'
    specific = specific_main_policy(catalog)
    paid = {day for log in state.get('logs', []) for day in range(log['day'], log.get('coverageEnd', log['day']) + 1)}
    locked = paid | set(state.get('consumedDays', []))
    union = set()
    for day in range(snapshot['cycleStart'], snapshot['cycleEnd'] + 1):
        rows = menus.get(str(day))
        if not isinstance(rows, list) or not rows:
            return False
        if day >= snapshot['purchaseDay'] and day not in locked and len(rows) != state['meals']:
            return False
        if day in locked and rows != state.get('dailyMenus', {}).get(str(day)):
            return False
        if any(not isinstance(meal, list) or not 1 <= len(meal) <= 10 for meal in rows):
            return False
        ids = [ident for meal in rows for ident in meal]
        historical = day < snapshot['purchaseDay'] or day in state.get('consumedDays', [])
        if any(type(ident) is not int or ident not in lookup or (not historical and ident not in allowed) for ident in ids):
            return False
        effective = [lookup[ident] if historical else tailored(lookup[ident], state, catalog) for ident in ids]
        if not historical and any(not dish['available'] for dish in effective):
            return False
        if not historical and 'Ăn chay' in state.get('preferences', []) and any(
                not vegetarian_status(lookup[ident], catalog)['allowed'] for ident in ids):
            return False
        if not historical:
            blocked = {'Không trứng': {'egg'}, 'Không hải sản': {'shrimp', 'fish', 'seafood'},
                'Không thịt bò': {'beef'}, 'Không thịt heo': {'pork'}, 'Không thịt gà': {'chicken'}}
            actual = set().union(*(ingredient_food_groups(catalog['ingredients'][str(key)])
                for dish in effective for key in dish['needs']))
            if any(actual & blocked.get(pref, set()) for pref in state.get('preferences', [])):
                return False
        if auto or (specific and not historical and day not in locked):
            if len(ids) != len(set(ids)) or any(len(meal) != 1 for meal in rows):
                return False
            groups = [main_groups(dish, catalog) for dish in effective]
            common = set.intersection(*groups)
            current = set.union(*(rotation_groups(dish, catalog) for dish in effective))
            if not common or (auto and current & union):
                return False
            if auto:
                union |= current
    if auto and snapshot['purchaseDay'] == snapshot['cycleStart'] and snapshot['cycleStart'] not in locked:
        groups = {ident: main_groups(tailored(lookup[ident], state, catalog), catalog) for ident in allowed if ident in lookup}
        rotations = {ident: rotation_groups(tailored(lookup[ident], state, catalog), catalog) for ident in groups}
        blocked = set()
        for day in locked:
            if snapshot['cycleStart'] < day <= snapshot['cycleEnd']:
                for meal in menus[str(day)]:
                    for ident in meal:
                        blocked |= rotations[ident]
        pool = [ident for ident in groups if not rotations[ident] & blocked]
        favorites = {ident for ident in state.get('favorites', []) if ident in pool and any(
            sum(group in groups[other] for other in pool) >= state['meals'] for group in groups[ident])}
        if favorites and menus[str(snapshot['cycleStart'])][0][0] not in favorites:
            return False
    return True


def optimistic_lower_bound(snapshot, menus):
    """Relax all expiry/reservation and package rounding for safe pruning."""
    known, unknown, _ = _offers(snapshot)
    # compute_needs is not used: prefix menus may still have empty slots.
    lookup = {dish['id']: dish for dish in snapshot['catalog']['dishes']}
    from backend.recipe_preferences import tailored
    from backend.quantities import read_lot
    totals = {}
    for day, rows in menus.items():
        if int(day) < snapshot['purchaseDay'] or int(day) in snapshot['state'].get('consumedDays', []):
            continue
        for meal in rows:
            for ident in meal:
                effective = tailored(lookup[ident], snapshot['state'], snapshot['catalog'])
                for key, q in effective['needs'].items():
                    q = effective.get('needsExact', {}).get(str(key), q)
                    totals[key] = checked(totals.get(key, Fraction(0)) + parse_quantity(q, internal=True), internal=True)
    bound = Fraction(0)
    for key, q in totals.items():
        missing_offers = unknown.get(key, [])
        if any('knownPrice' not in item or 'knownPackExact' not in item for item in missing_offers):
            continue
        offers = list(known.get(key, [])) + [dict(price=item['knownPrice'], pack=parse_quantity(item['knownPackExact'], internal=True)) for item in missing_offers]
        if not offers:
            continue  # Zero remains a safe optimistic bound for missing data.
        stock = sum((read_lot(lot) for lot in snapshot['state'].get('fridge', []) if str(lot['key']) == key), Fraction(0))
        missing = max(Fraction(0), q - stock)
        bound = checked(bound + missing * min(Fraction(offer['price']) / offer['pack'] for offer in offers), internal=True)
    return bound

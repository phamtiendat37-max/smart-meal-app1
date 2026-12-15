"""Exact, price-independent ingredient demand and dated stock allocation."""
from copy import deepcopy
from fractions import Fraction

from backend.quantities import (QuantityError, canonical, checked, mirror,
                                parse_quantity, read_lot)
from backend.recipe_preferences import meal_views
from backend.inventory_policy import usable_lots


REPLACEMENT_LIFE_POLICY = 'replacement-no-life-1'


def with_purchase_life_policy(snapshot, policy_version):
    """Restore the accepted menu's policy without changing stock expiry."""
    if REPLACEMENT_LIFE_POLICY in policy_version.split('/', 1)[0].split(';'):
        return dict(snapshot, purchaseLifePolicy=REPLACEMENT_LIFE_POLICY)
    return snapshot


def compute_needs(snapshot, catalog=None, *, menus=None, purchase_day=None,
                  cycle_start=None, cycle_end=None):
    """Return JSON-safe quantities; paid stock is reserved before joint needs.

    The first argument may be the frozen search snapshot or a legacy state
    followed by its catalogue. No mutation, money calculation or package
    rounding occurs here.
    """
    ignore_purchase_life = ('state' in snapshot and
                            snapshot.get('purchaseLifePolicy') == REPLACEMENT_LIFE_POLICY)
    if 'state' in snapshot:
        state = snapshot['state']
        catalog = catalog or snapshot['catalog']
        purchase_day = purchase_day if purchase_day is not None else snapshot.get('purchaseDay', state['day'])
        interval=1 if state.get('hasFridge') is False else 3
        cycle_start = cycle_start if cycle_start is not None else snapshot.get('cycleStart', (purchase_day - 1) // interval * interval + 1)
        cycle_end = cycle_end if cycle_end is not None else snapshot.get('cycleEnd', min(cycle_start + interval - 1, state['days']))
        menus = menus if menus is not None else snapshot.get('fixedMenus')
    else:
        state = snapshot
        purchase_day = purchase_day if purchase_day is not None else state['day']
        interval=1 if state.get('hasFridge') is False else 3
        cycle_start = cycle_start if cycle_start is not None else (purchase_day - 1) // interval * interval + 1
        cycle_end = cycle_end if cycle_end is not None else min(cycle_start + interval - 1, state['days'])
    all_menus = deepcopy(state.get('dailyMenus', {}))
    if menus is not None:
        all_menus.update({str(day): value for day, value in menus.items()})
    consumed = set(state.get('consumedDays', []))
    paid = {day for log in state.get('logs', []) if not log.get('partial') for day in
            range(log['day'], log.get('coverageEnd', log['day']) + 1)}
    dishes = {dish['id']: dish for dish in catalog['dishes']}
    unpaid_needs, paid_needs, errors, portioned = {}, {}, [], {}
    for day in range(max(cycle_start, purchase_day), cycle_end + 1):
        if day in consumed:
            continue
        target = paid_needs if day in paid else unpaid_needs
        target.setdefault(day, {})
        portioned[str(day)] = []
        for slot, meal in enumerate(all_menus.get(str(day), [])):
            for ident in meal:
                if ident not in dishes:
                    errors.append({'code': 'UNKNOWN_DISH', 'day': day, 'dishId': ident})
            views = meal_views(meal, state, catalog, day)
            portioned[str(day)].append(views)
            for dish in views:
                ident = dish['id']
                if not dish.get('available', True):
                    errors.append({'code': 'DISH_CONSTRAINTS', 'day': day, 'dishId': ident})
                portion = dish.get('portion', {})
                if portion.get('level', 0) > 0 and portion.get('status', 'ok') != 'ok':
                    code = 'PORTION_DATA' if portion['status'] == 'unknown_mass' else 'PORTION_UNATTAINABLE'
                    errors.append({'code': code, 'day': day, 'slot': slot,
                                   'dishId': ident, 'message': portion.get('note', '')})
                for key, amount in dish['needs'].items():
                    key = str(key)
                    amount = dish.get('needsExact', {}).get(key, amount)
                    q = parse_quantity(amount, internal=True)
                    if q:
                        target[day][key] = checked(target[day].get(key, Fraction(0)) + q, internal=True)
    lots = []
    for position, source in enumerate(usable_lots(state,purchase_day)):
        expiry = source.get('expiry')
        if type(expiry) is not int:
            raise QuantityError('Inventory expiry must be an integer plan day.')
        if expiry < purchase_day:
            continue
        q = read_lot(source)
        if q:
            lots.append({'id': source.get('id', str(position)),
                         'key': str(source.get('key', source.get('ingredientId'))),
                         'remaining': q, 'expiry': expiry})
    lots.sort(key=lambda lot: (lot['expiry'], str(lot['id'])))
    allocations = []

    def allocate(demands, reserved):
        missing = {}
        for day in sorted(demands, reverse=True):
            missing[day] = {}
            for key in sorted(demands[day], key=lambda k: (not k.isdigit(), int(k) if k.isdigit() else k)):
                left = demands[day][key]
                for lot in lots:
                    if lot['key'] != key or lot['expiry'] < day or not left:
                        continue
                    used = min(left, lot['remaining'])
                    if not used:
                        continue
                    lot['remaining'] -= used
                    left -= used
                    allocations.append({'lotId': lot['id'], 'ingredientId': int(key),
                        'day': day, 'quantityExact': canonical(used), 'reserved': reserved})
                missing[day][key] = left
                if reserved and left:
                    errors.append({'code': 'PAID_STOCK_MISSING', 'day': day,
                                   'ingredientId': int(key), 'quantityExact': canonical(left)})
        return missing

    allocate(paid_needs, True)
    missing = allocate(unpaid_needs, False)
    totals, deficits = {}, {}
    for day, requirements in unpaid_needs.items():
        for key, q in requirements.items():
            totals[key] = checked(totals.get(key, Fraction(0)) + q, internal=True)
            left = missing[day][key]
            deficits[key] = checked(deficits.get(key, Fraction(0)) + left, internal=True)
            info = catalog['ingredients'].get(key)
            if info is None:
                errors.append({'code': 'INGREDIENT_DATA', 'ingredientId': int(key), 'day': day})
                continue
            life = info.get('life')
            if type(life) is not int or life <= 0:
                errors.append({'code': 'LIFE_DATA', 'ingredientId': int(key), 'day': day})
            elif not ignore_purchase_life and left and day > purchase_day + life - 1:
                errors.append({'code': 'SHELF_LIFE', 'ingredientId': int(key), 'day': day,
                               'quantityExact': canonical(left)})
    rows = []
    for key in sorted(totals, key=int):
        info = catalog['ingredients'].get(key, {})
        need, buy = totals[key], deficits[key]
        rows.append({'key': key, 'ingredientId': int(key), 'name': info.get('name', key),
            'unit': info.get('unit'), 'life': info.get('life'),
            'needExact': canonical(need), 'haveExact': canonical(need - buy),
            'buyExact': canonical(buy), 'need': mirror(need), 'have': mirror(need - buy), 'buy': mirror(buy)})

    def encode(by_day):
        return {str(day): {key: canonical(q) for key, q in quantities.items()}
                for day, quantities in sorted(by_day.items())}

    return {'needsByDay': encode(unpaid_needs), 'paidNeedsByDay': encode(paid_needs),
            'allocatedLots': allocations, 'missingByDay': encode(missing),
            'D': {key: canonical(q) for key, q in deficits.items() if q},
            'rows': rows, 'errors': errors, 'purchaseDay': purchase_day,
            'cycleStart': cycle_start, 'cycleEnd': cycle_end, 'portionedMenus': portioned}

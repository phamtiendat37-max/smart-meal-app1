"""Complete, deterministic menu search over a frozen, DB-free snapshot."""
from copy import deepcopy

from backend.cycle_needs import compute_needs
from backend.meal_suggest import (main_groups, rotation_groups,
                                 specific_main_policy, dish_priority)
from backend.quantities import (Cancelled, PrecisionMismatch, QuantityError,
                                ResourceLimit, parse_quantity, read_lot)
from backend.recipe_preferences import tailored
from backend.dietary import vegetarian_status, ingredient_food_groups
from backend.store_solver import (SolverControl, solve_basket, verify_basket,
                                 _valid_menu, optimistic_lower_bound)


def search(snapshot, cancel=None, emit=None):
    state, catalog = snapshot['state'], snapshot['catalog']
    scope = snapshot.get('proofScope', 'cycle_menu_search')
    limit = snapshot.get('limits', {}).get('residentStates', 250000)
    control = SolverControl(cancel, emit, limit)
    interval=1 if state.get('hasFridge') is False else 3
    first = snapshot.get('cycleStart', (state['day'] - 1) // interval * interval + 1)
    end = snapshot.get('cycleEnd', min(first + interval - 1, state['days']))
    purchase_day = snapshot.get('purchaseDay', state['day'])
    menus = {str(day): deepcopy(state.get('dailyMenus', {}).get(str(day), [])) for day in range(first, end + 1)}
    source_menus = snapshot.get('fixedMenus')
    if source_menus is not None:
        menus.update({str(day): deepcopy(rows) for day, rows in source_menus.items() if first <= int(day) <= end})
    consumed = set(state.get('consumedDays', []))
    paid = {day for log in state.get('logs', []) for day in range(log['day'], log.get('coverageEnd', log['day']) + 1)}
    locked = consumed | paid | set(range(first, purchase_day))
    allowed = snapshot.get('allowedDishIds')
    views, groups, rotations, unknown_views = {}, {}, {}, []
    historical_groups, historical_rotations = {}, {}
    raw_lookup = {dish['id']: dish for dish in catalog['dishes']}

    def finish(result):
        result['proofScope'] = scope
        result['progress'] = dict(control.progress)
        result.update(cycleStart=first, cycleEnd=end, purchaseDay=purchase_day,
                      available=snapshot['budget'], policyVersion=snapshot.get('policyVersion', 'store-exact-v1'),
                      conditions=deepcopy(snapshot.get('conditions', [])), inputSchemaVersion=1,
                      evaluatedAt=snapshot.get('evaluatedAt'))
        if snapshot.get('provisional'):
            result.update(provisional=True,actualDay=snapshot['actualDay'])
        if result['status'] != 'infeasible':
            result['exhausted'] = False
        control.emit(dict(control.progress))
        return result

    def fail(status, reason, **extra):
        return finish(dict(status=status, reason=reason, exhausted=status == 'infeasible', **extra))

    def allowed_fallback(dish):
        # Snapshot builders normally supply Application.allowed IDs. This pure
        # fallback retains the same preference categories for isolated callers.
        blocked = {'Không trứng': {'egg'}, 'Không hải sản': {'shrimp', 'fish', 'seafood'},
            'Không thịt bò': {'beef'}, 'Không thịt heo': {'pork'}, 'Không thịt gà': {'chicken'}}
        effective = tailored(dish, state, catalog)
        actual = set().union(*(ingredient_food_groups(catalog['ingredients'][str(key)])
                               for key in effective['needs']))
        prefs = state.get('preferences', [])
        return (effective['available']
                and ('Ăn chay' not in prefs or vegetarian_status(dish, catalog)['allowed'])
                and not any(actual & blocked.get(pref, set()) for pref in prefs))

    def day_groups(day, rows, *, required=True):
        if not rows:
            return None if required else (set(), set())
        ids = [ident for meal in rows for ident in meal]
        if any(not isinstance(meal, list) or not 1 <= len(meal) <= 10 for meal in rows):
            return None
        historical = day < purchase_day or day in consumed
        available_groups = historical_groups if historical else groups
        available_rotations = historical_rotations if historical else rotations
        if historical:
            for ident in ids:
                if ident in raw_lookup and ident not in historical_groups:
                    historical_groups[ident] = main_groups(raw_lookup[ident], catalog)
                    historical_rotations[ident] = rotation_groups(raw_lookup[ident], catalog)
        if len(ids) != len(set(ids)) or any(type(ident) is not int or ident not in available_groups for ident in ids):
            return None
        common = set.intersection(*(available_groups[ident] for ident in ids))
        union = set.union(*(available_rotations[ident] for ident in ids))
        return (common, union) if common else None

    try:
        control.check()
        for dish in catalog['dishes']:
            control.check()
            try:
                if (allowed is not None and dish['id'] not in allowed) or not allowed_fallback(dish):
                    continue
                effective = tailored(dish, state, catalog)
                if not effective['available']:
                    continue
                views[dish['id']] = effective
                groups[dish['id']] = main_groups(effective, catalog)
                rotations[dish['id']] = rotation_groups(effective, catalog)
            except (KeyError, QuantityError, TypeError, ValueError):
                unknown_views.append(dish.get('id'))
        reasons, unknown_results = set(), []

        def evaluate():
            control.bump('menuLeaves')
            needs = compute_needs(snapshot, menus=menus)
            if needs['errors']:
                codes = {error['code'] for error in needs['errors']}
                if codes & {'UNKNOWN_DISH', 'INGREDIENT_DATA', 'LIFE_DATA', 'PORTION_DATA'}:
                    unknown_results.extend(needs['errors'])
                else:
                    reasons.add('PORTION_UNATTAINABLE' if 'PORTION_UNATTAINABLE' in codes else
                                'SHELF_LIFE' if 'SHELF_LIFE' in codes else 'MIXED_CONSTRAINTS')
                return None
            # Count the complete menu first, after all non-price conditions
            # have been checked. This bound relaxes expiry and pack rounding;
            # an expensive partial prefix alone never manufactures BUDGET.
            if scope != 'fixed_menu_basket_search' and optimistic_lower_bound(snapshot, menus) > snapshot['budget']:
                reasons.add('BUDGET')
                control.bump('prunedSubtrees')
                return None
            basket = solve_basket(snapshot, needs, control=control)
            if scope == 'fixed_menu_basket_search' and basket.get('reason') == 'BUDGET':
                # Keep the same menu and store algorithm. A relaxed diagnostic
                # basket may be shown, but can never become an applicable job.
                from math import ceil
                from backend.store_solver import _offers
                known, _, _ = _offers(snapshot)
                ceiling = sum(ceil(parse_quantity(quantity, internal=True)/offer['pack'])*offer['price']
                              for key, quantity in needs['D'].items() for offer in known.get(key, []))
                if ceiling > snapshot['budget']:
                    diagnostic = solve_basket(dict(snapshot, budget=ceiling), needs, control=control)
                    if diagnostic['status'] == 'feasible':
                        diagnostic.update(status='infeasible', reason='BUDGET', exhausted=True,
                            dailyMenus=deepcopy(menus), needsByDay=needs['needsByDay'],
                            allocatedLots=needs['allocatedLots'], missingByDay=needs['missingByDay'],
                            portionedMenus=needs['portionedMenus'])
                    return finish(diagnostic)
            if basket['status'] == 'feasible':
                basket.update(dailyMenus=deepcopy(menus), needsByDay=needs['needsByDay'],
                    allocatedLots=needs['allocatedLots'], missingByDay=needs['missingByDay'],
                    portionedMenus=needs['portionedMenus'])
                return finish(basket)
            if basket['status'] == 'insufficient_data':
                unknown_results.extend(basket.get('missingData', [{'code': basket.get('reason')}]))
            else:
                reasons.add(basket['reason'])
            return None

        if scope != 'cycle_menu_search':
            if not _valid_menu(snapshot, menus):
                return fail('infeasible', 'CANDIDATE_CONSTRAINTS' if scope == 'candidate_pack_vector' else 'NO_VALID_MENU')
            if scope == 'candidate_pack_vector':
                source = deepcopy(snapshot.get('sourceLines', []))
                counts = snapshot.get('candidateOfferPacks', {})
                if not isinstance(counts, dict) or set(counts) != {line['lineId'] for line in source}:
                    raise QuantityError('Số gói phải có đúng mọi dòng của giỏ nguồn.')
                for line in source:
                    line['packCount'] = counts[line['lineId']]
                control.bump('menuLeaves')
                return finish(verify_basket(snapshot, menus, source, strict=False,
                    quantities=snapshot.get('candidateOfferQuantities')))
            answer = evaluate()
            if answer:
                return answer
        else:
            fixed = {}
            fixed_union = set()
            for day in sorted(locked):
                if not first <= day <= end:
                    continue
                result = day_groups(day, menus[str(day)], required=True)
                if result is None or result[1] & fixed_union:
                    return fail('infeasible', 'NO_VALID_MENU')
                fixed[day] = result[1]
                fixed_union |= result[1]
            targets = [day for day in range(first, end + 1) if day not in locked]
            ordered = sorted(views)
            if specific_main_policy(catalog):
                ordered.sort(key=lambda ident:dish_priority(views[ident], state, catalog, purchase_day))
            # Each dish is checked against an optimistic stock pool. Removing a
            # dish only when even all eligible stock cannot cover its expired
            # purchase need cannot remove a feasible combined menu.
            def possible_on_day(ident, day):
                for key, quantity in views[ident]['needs'].items():
                    quantity = views[ident].get('needsExact', {}).get(str(key), quantity)
                    info = catalog['ingredients'][str(key)]
                    life = info.get('life')
                    if type(life) is not int or life <= 0 or day <= purchase_day + life - 1:
                        continue
                    stock = sum((read_lot(lot) for lot in state.get('fridge', [])
                        if str(lot['key']) == str(key) and lot['expiry'] >= day), parse_quantity(0))
                    if parse_quantity(quantity, internal=True) > stock:
                        return False
                return True

            favorites = set(state.get('favorites', []))
            day_pools = {day: [ident for ident in ordered if possible_on_day(ident, day)] for day in targets}
            if specific_main_policy(catalog):
                for day, pool in day_pools.items():
                    pool.sort(key=lambda ident: (0 if ident in favorites else 1, dish_priority(views[ident], state, catalog, day)))
            elif favorites:
                for pool in day_pools.values():
                    pool.sort(key=lambda ident: 0 if ident in favorites else 1)
            day_indexes = {}
            for day, pool in day_pools.items():
                index = {}
                for ident in pool:
                    for group in groups[ident]:
                        index.setdefault(group, set()).add(ident)
                day_indexes[day] = index

            def future_possible(position, blocked):
                for future in targets[position:]:
                    if not any(sum(not rotations[ident] & blocked for ident in pool) >= state['meals']
                               for pool in day_indexes[future].values()):
                        return False
                return True

            first_pool = [ident for ident in ordered if not rotations[ident] & fixed_union]
            favorite_ids = {ident for ident in favorites if ident in first_pool and any(
                sum(group in groups[other] for other in first_pool) >= state['meals'] for group in groups[ident])}

            def days(position, used_groups):
                control.check(len(targets) * state['meals'])
                if position == len(targets):
                    return evaluate()
                if not future_possible(position, fixed_union | used_groups):
                    control.bump('prunedSubtrees')
                    return None
                day = targets[position]
                menus[str(day)] = [[] for _ in range(state['meals'])]
                blocked = fixed_union | used_groups

                def slots(slot, chosen, common, union):
                    control.check(len(targets) * state['meals'])
                    if slot == state['meals']:
                        return days(position + 1, used_groups | union)
                    pool = favorite_ids if day == first and slot == 0 and favorite_ids else ordered
                    eligible = (set.union(*(day_indexes[day][group] for group in common))
                                if common else set(day_pools[day]))
                    for ident in day_pools[day]:
                        if ident not in eligible:
                            continue
                        if ident not in pool or ident in chosen or rotations[ident] & blocked:
                            continue
                        next_common = groups[ident] if common is None else common & groups[ident]
                        if not next_common:
                            control.bump('prunedSubtrees')
                            continue
                        menus[str(day)][slot] = [ident]
                        answer = slots(slot + 1, chosen | {ident}, next_common, union | rotations[ident])
                        if answer:
                            return answer
                    menus[str(day)][slot] = []
                    return None

                return slots(0, set(), None, set())

            answer = days(0, set())
            if answer:
                return answer
        if unknown_results or unknown_views:
            reason = 'PORTION_DATA' if any(item.get('code') == 'PORTION_DATA' for item in unknown_results) else 'MISSING_DATA'
            return fail('insufficient_data', reason, missingData=unknown_results, unknownDishIds=unknown_views)
        if not reasons:
            return fail('infeasible', 'NO_VALID_MENU')
        return fail('infeasible', next(iter(reasons)) if len(reasons) == 1 else 'MIXED_CONSTRAINTS')
    except Cancelled:
        return fail('incomplete', 'CANCELLED')
    except ResourceLimit:
        return fail('incomplete', 'RESOURCE_LIMIT')
    except PrecisionMismatch as error:
        return fail('insufficient_data', error.code)
    except (QuantityError, KeyError, TypeError, ValueError) as error:
        return fail('insufficient_data', getattr(error, 'code', 'INVALID_SNAPSHOT'))

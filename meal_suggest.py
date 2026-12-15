"""Kien's daily main-group / cycle-favorite policy, adapted to numeric SQLite IDs.

Source: feature/Kien f3c466d, meal-suggest-engine.js and Application._generate.
Vi owns form/storage, Tri owns allowed/tailored recipes, Danh owns shopping facts.
No rendering-time generation; failed proposals never mutate the supplied state.
"""
import random
from copy import deepcopy
from fractions import Fraction
from backend.recipe_preferences import tailored, meal_views
from backend.cycle_finance import cycle_shopping, cycle_interval
from backend.inventory_policy import usable_lots
from backend.quantities import parse_quantity,read_lot,set_lot

PROTEINS={'beef','chicken','pork','shrimp','fish','seafood','tofu','egg'}


def specific_main_policy(catalog):
    return catalog.get('metadata', {}).get('mainIngredientPolicy') == 'specific-v1'


def main_ingredient_ids(dish, catalog):
    """Recipe roles define identity; the parent never substitutes for a leaf."""
    keys={str(r['ingredientId']) for r in dish.get('recipeIngredients', [])
          if r.get('role') == 'main'}
    if not keys:
        keys={str(key) for key in dish.get('mainIngredientIds', [])}
    if not keys and not specific_main_policy(catalog):
        keys=set(dish.get('needs', {}))
    return keys


def main_groups(dish,catalog):
    keys=main_ingredient_ids(dish, catalog)
    if specific_main_policy(catalog):
        return {'ingredient:'+key for key in keys}
    groups={catalog['ingredients'][k]['foodGroup'] for k in keys}
    proteins=groups & PROTEINS
    return proteins or {('vegetable' if catalog['ingredients'][k]['foodGroup']=='vegetable' else 'ingredient:'+k) for k in keys}


def rotation_groups(dish, catalog):
    """Cross-day rotation is independent of sharing one exact ingredient."""
    if not specific_main_policy(catalog) or catalog.get('metadata', {}).get('rotationMode', 'parent') == 'ingredient':
        return main_groups(dish, catalog)
    return {catalog['ingredients'][key].get('parentGroup') or 'ingredient:'+key
            for key in main_ingredient_ids(dish, catalog)}


def dish_priority(dish, state, catalog, day):
    """Order candidates using usable stock; full baskets still decide feasibility."""
    mains=main_ingredient_ids(dish, catalog)
    lots=usable_lots(state, day)
    main_stock=side_stock=expiring=Fraction(0)
    missing_cost=Fraction(0)
    for raw_key, amount in dish.get('needs', {}).items():
        key=str(raw_key)
        need=parse_quantity(dish.get('needsExact', {}).get(key, amount), internal=True)
        if not need:
            continue
        stock=sum((read_lot(lot) for lot in lots
                   if str(lot.get('key', lot.get('ingredientId'))) == key), Fraction(0))
        used=min(need, stock)
        if key in mains:
            main_stock+=used/need
        else:
            side_stock+=used/need
        if state.get('hasFridge', True):
            soon=sum((read_lot(lot) for lot in lots
                      if str(lot.get('key', lot.get('ingredientId'))) == key
                      and lot['expiry'] <= day+1), Fraction(0))
            expiring+=min(need, soon)/need
        info=catalog['ingredients'][key]
        if need > used:
            pack=parse_quantity(info.get('pack', 0), internal=True)
            missing_cost+=(need-used)*info.get('price', 0)/pack if pack else Fraction(10**18)
    return (-expiring, -main_stock, -side_stock, missing_cost, dish['id'])


def generate(app,state,catalog,start,end,rng=None):
    rng=rng or random.SystemRandom()
    draft=deepcopy(state);lookup={d['id']:d for d in catalog['dishes']}
    views={d['id']:tailored(d,draft,catalog) for d in catalog['dishes'] if app.allowed(d,draft,catalog)}
    views={i:d for i,d in views.items() if d['pricingReady']}
    if not views:raise ValueError('Không có món phù hợp để đề xuất. Hãy kiểm tra dị ứng và danh mục.')
    main_keys={ident:main_groups(dish, catalog) for ident,dish in views.items()}
    rotation_keys={ident:rotation_groups(dish, catalog) for ident,dish in views.items()}
    def cost(d):return sum(q/catalog['ingredients'][k]['pack']*catalog['ingredients'][k]['price'] for k,q in d['needs'].items())
    paid={day for log in draft.get('logs',[]) for day in range(log['day'],log.get('coverageEnd',log['day'])+1)}
    locked=paid|set(draft.get('consumedDays',[]))
    favorites=set(draft.get('favorites',[]));virtual=deepcopy(draft)
    cash=draft['budget']-sum(log['actual'] for log in draft.get('logs',[]))
    def consume(requirements):
        for day,items in sorted(requirements.items()):
            for key,q in items.items():
                q=parse_quantity(q)
                for lot in sorted(virtual['fridge'],key=lambda l:l['expiry']):
                    if lot['key']==key and lot['expiry']>=day:
                        used=min(q,read_lot(lot));set_lot(lot,read_lot(lot)-used);q-=used
        virtual['fridge']=[l for l in virtual['fridge'] if l['qty']>0]
    def needs_for(days,menus):
        needs={}
        for day in days:
            for meal in menus.get(str(day),[]):
                for dish in meal_views(meal,draft,catalog,day):
                    for key,q in dish['needs'].items():
                        needs.setdefault(day,{})[key]=needs.setdefault(day,{}).get(key,0)+parse_quantity(dish.get('needsExact',{}).get(key,q),internal=True)
        return needs
    # Project every preceding cycle, even when only one future day is replaced.
    interval=cycle_interval(state)
    for cycle_start in range((state['day']-1)//interval*interval+1,end+1,interval):
        finish=min(cycle_start+interval-1,draft['days']);first=max(state['day'],cycle_start)
        target=[day for day in range(max(start,cycle_start),min(end,finish)+1) if day not in locked]
        pending_locked=[day for day in range(first,finish+1) if day in locked and day not in state.get('consumedDays',[])]
        consume(needs_for(pending_locked,draft['dailyMenus']))
        unpaid=[day for day in range(first,finish+1) if day not in locked]
        if not unpaid:continue
        first=min(unpaid)
        allowance=cash*min(interval,draft['days']-first+1)//max(1,draft['days']-first+1)
        if not target:
            needs=needs_for(unpaid,draft['dailyMenus'])
            rows,errors=cycle_shopping({**virtual,'day':first},catalog,needs)
            total=sum(row['cost'] for row in rows)
            if errors or total>allowance:
                raise ValueError('Các ngày trước ngày cần đề xuất chưa đáp ứng ngân sách hoặc hạn dùng. Hãy điều chỉnh chu kỳ trước trước khi đề xuất ngày sau.')
            cash-=total
            for row in rows:
                if row['bought']:virtual['fridge'].append({'key':row['key'],'qty':row['bought'],'expiry':first+row['life']-1})
            consume(needs)
            continue
        best=None
        for attempt in range(320):
            menus=deepcopy(draft['dailyMenus']);used_groups=set();valid=True
            for fixed_day in range(cycle_start,finish+1):
                if fixed_day not in target:
                    for meal in menus.get(str(fixed_day),[]):
                        for id in meal:
                            if id in lookup:used_groups.update(rotation_groups(lookup[id],catalog))
            for day in range(cycle_start,finish+1):
                if day not in target:
                    for meal in menus.get(str(day),[]):
                        for id in meal:
                            if id in lookup:used_groups.update(rotation_groups(lookup[id],catalog))
                    continue
                relative=day-first+1
                pool=[d for d in views.values() if not(rotation_keys[d['id']]&used_groups) and all(
                    catalog['ingredients'][k]['life']>=relative or sum(l['qty'] for l in virtual['fridge'] if l['key']==k and l['expiry']>=day)>=q
                    for k,q in d['needs'].items())]
                groups={g for d in pool for g in main_keys[d['id']]}
                options=[]
                for group in sorted(groups):
                    choices=[d for d in pool if group in main_keys[d['id']]]
                    if len(choices)<draft['meals']:continue
                    fav=[d for d in choices if d['id'] in favorites] if day==cycle_start else []
                    options.append((group,choices,fav))
                if not options:valid=False;break
                preferred=[o for o in options if o[2]]
                selectable=preferred or options
                if specific_main_policy(catalog):
                    selectable.sort(key=lambda option:min(dish_priority(d, virtual, catalog, day) for d in option[1]))
                    group,choices,fav=selectable[attempt%len(selectable)]
                    choices.sort(key=lambda d:(0 if d['id'] in favorites else 1, dish_priority(d, virtual, catalog, day)))
                else:
                    group,choices,fav=rng.choice(selectable)
                    choices.sort(key=lambda d:(0 if d['id'] in favorites else 1, cost(d)))
                # Keep favorite dishes first when multiple favorites belong to the chosen group.
                fav_in_group=[d for d in choices if d['id'] in favorites]
                if len(fav_in_group)>=draft['meals']:
                    picked=fav_in_group[:draft['meals']]
                else:
                    shortlist=choices[:max(draft['meals'],min(len(choices),8))]
                    if fav_in_group:
                        needed=draft['meals']-len(fav_in_group)
                        fav_set={d['id'] for d in fav_in_group}
                        remainder=[d for d in shortlist if d['id'] not in fav_set]
                        if len(remainder)<needed:remainder=[d for d in choices if d['id'] not in fav_set]
                        picked=fav_in_group+rng.sample(remainder,needed)
                    else:
                        first_dish=rng.choice(fav or shortlist)
                        remainder=[d for d in shortlist if d['id']!=first_dish['id']]
                        if len(remainder)<draft['meals']-1:remainder=[d for d in choices if d['id']!=first_dish['id']]
                        picked=[first_dish]+rng.sample(remainder,draft['meals']-1)
                menus[str(day)]=[[d['id']] for d in picked]
                for dish in picked:used_groups.update(rotation_keys[dish['id']])
            if not valid:continue
            # Include unmodified later days for a single-day regeneration.
            needs=needs_for(unpaid,menus)
            shopping_state={**virtual,'day':first}
            rows,errors=cycle_shopping(shopping_state,catalog,needs)
            total=sum(row['cost'] for row in rows)
            if errors or total>allowance:continue
            best=(menus,rows,needs,total);break
        if best is None:
            raise ValueError('Chưa tìm được phương án cho chu kỳ ngày '+str(cycle_start)+'–'+str(finish)+': cần các nhóm chính khác nhau, đủ món, hạn dùng và ngân sách. Hãy điều chỉnh lựa chọn hoặc bổ sung danh mục.')
        menus,rows,needs,total=best
        for day in target:draft['dailyMenus'][str(day)]=menus[str(day)]
        cash-=total
        for row in rows:
            if row['bought']:virtual['fridge'].append({'key':row['key'],'qty':row['bought'],'expiry':first+row['life']-1})
        consume(needs)
    state['dailyMenus']=draft['dailyMenus']

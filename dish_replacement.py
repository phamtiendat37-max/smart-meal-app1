"""Read-only dish choices from the same draft used by the suggestion worker."""
from copy import deepcopy

from backend.recipe_preferences import normalized, tailored
from backend.suggestion_jobs import SuggestionError
from backend.meal_suggest import main_ingredient_ids, specific_main_policy


GROUP_NAMES = {
    'chicken': 'Thịt gà', 'pork': 'Thịt heo', 'beef': 'Thịt bò',
    'fish': 'Cá', 'shrimp': 'Tôm', 'seafood': 'Hải sản',
    'egg': 'Trứng', 'tofu': 'Đậu hũ', 'vegetable': 'Rau củ',
}
PARENT_GROUP_NAMES = {
    'pork': 'Thịt heo', 'chicken': 'Thịt gà', 'beef': 'Thịt bò',
    'fish': 'Cá', 'shrimp': 'Tôm', 'egg': 'Trứng', 'tofu': 'Đậu hũ',
    'seafood': 'Hải sản khác', 'poultry': 'Thịt vịt / Gia cầm', 'mixed': 'Chả / Nấm',
}
# Older catalog rows use "other" for these vegetables. This presentation
# adapter preserves the shared catalog and Kien's automatic menu policy.
OTHER_VEGETABLES = {'cà chua', 'dưa leo', 'đậu cô ve', 'su su', 'khổ qua',
                    'măng tây', 'rong biển khô'}


def _ingredient_group(item, catalog):
    if specific_main_policy(catalog):
        return item.get('parentGroup')
    group = item.get('foodGroup')
    if group == 'other' and normalized(item.get('name', '')) in OTHER_VEGETABLES:
        return 'vegetable'
    return group


def replacement_groups(dish, catalog):
    groups = set()
    names = PARENT_GROUP_NAMES if specific_main_policy(catalog) else GROUP_NAMES
    for row in dish.get('recipeIngredients', []):
        if row.get('role') != 'main':
            continue
        item = catalog['ingredients'].get(str(row['ingredientId']), {})
        group = _ingredient_group(item, catalog)
        if group in names:
            groups.add(group)
    return [group for group in names if group in groups]


def replacement_context(app, account, session, body):
    """Return eligible cards, not budget-filtered combinations or a saved plan."""
    if (not isinstance(body, dict) or set(body)-{'version', 'day', 'sourceJobId'}
            or type(body.get('version')) is not int or type(body.get('day')) is not int):
        raise SuggestionError('Yêu cầu đổi món không hợp lệ.', 'REQUEST_INVALID', 400)
    source_id = body.get('sourceJobId')
    public = app.get_suggestion(account, session, source_id) if source_id else None
    with app.connect() as db:
        current = app._read(db, account)
        if current['version'] != body['version']:
            raise SuggestionError('Dữ liệu đã thay đổi. Hãy tải lại trước khi đổi món.', 'STATE_CONFLICT', 409)
        if source_id:
            row = app.suggestion_store._row(db, account, source_id, app.suggestion_store.alias)
            source = app.suggestion_store._decode(row, private=True)
            if source['sourceVersion'] != current['version'] or not source.get('snapshot'):
                raise SuggestionError('Bản nháp đã thay đổi hoặc hết hạn. Hãy tìm lại phương án.', 'SUGGESTION_STALE', 409)
            if source['status'] in ('starting', 'running', 'cancelled', 'applied'):
                raise SuggestionError('Hãy mở một phương án chưa lưu để đổi món.', 'SUGGESTION_STALE', 409)
            snapshot = source['snapshot']
            state, catalog = snapshot['state'], snapshot['catalog']
            request = deepcopy(public['draft']['request'])
            menus = deepcopy((source.get('result') or {}).get('dailyMenus')
                             or snapshot.get('fixedMenus') or state.get('dailyMenus', {}))
            start, end = snapshot['cycleStart'], snapshot['cycleEnd']
            available = snapshot['budget']
            if request['intent'] != 'setup-new' and ((current.get('shoppingTrip') and not request.get('targetCycleStart')) or current['planId'] != state['planId']):
                raise SuggestionError('Kế hoạch đã đổi hoặc đã bắt đầu đi chợ.', 'PLAN_LOCKED', 409)
        else:
            from backend.cycle_suggestions import snapshot_metadata
            if not current['hasPlan'] or current['completed'] or current.get('shoppingTrip'):
                raise SuggestionError('Không thể đổi phần thực đơn đã khóa.', 'PLAN_LOCKED', 409)
            request = dict(intent='cycle-fixed', version=current['version'], planId=current['planId'],
                           location=dict(intent='reuse', inputAddress=current['location']['rawAddress']), fixedMenus={})
            snapshot = snapshot_metadata(app, db, account, session, request, current=current)['snapshot']
            state, catalog = snapshot['state'], snapshot['catalog']
            menus = deepcopy(state['dailyMenus'])
            start, end = snapshot['cycleStart'], snapshot['cycleEnd']
            available = snapshot['budget']

        locked = set(state.get('consumedDays', [])) | set(range(start, snapshot['purchaseDay']))
        for log in state.get('logs', []):
            locked.update(range(log['day'], log.get('coverageEnd', log['day'])+1))
        day = body['day']
        if day < start or day > end or day in locked:
            raise SuggestionError('Ngày này đã mua, đã dùng hoặc không thuộc lần mua đang chỉnh.', 'PLAN_LOCKED', 409)
        menus = {str(d): deepcopy(menus.get(str(d), [])) for d in range(start, end+1)}
        if any(not meals or len(meals) != state['meals'] or any(not meal for meal in meals) for meals in menus.values()):
            raise SuggestionError('Hãy tìm đủ thực đơn cho lần mua trước khi đổi món.', 'NO_VALID_MENU', 422)

        dishes, grouped, main_ingredients = [], {}, {}
        group_names = PARENT_GROUP_NAMES if specific_main_policy(catalog) else GROUP_NAMES
        for raw in catalog['dishes']:
            if not app.allowed(raw, state, catalog):
                continue
            dish = tailored(raw, state, catalog)
            if not dish.get('available', True):
                continue
            # Cards are independent of the selected day, stock, expiry and
            # money. Demand, supply and budget are verified after selection.
            groups = replacement_groups(dish, catalog)
            if not groups:
                continue
            main_ids = []
            for key in sorted(main_ingredient_ids(dish, catalog), key=int):
                info = catalog['ingredients'].get(key, {})
                group = _ingredient_group(info, catalog)
                if group not in groups:
                    continue
                ident = int(key)
                main_ids.append(ident)
                main_ingredients.setdefault(ident, dict(id=ident, name=info.get('name', key),
                    groupKey=group, dishIds=[]))['dishIds'].append(dish['id'])
            dishes.append(dict(id=dish['id'], name=dish['name'], image=dish.get('image'),
                               cost=dish.get('cost'), groups=groups, mainIngredientIds=main_ids))
            for group in groups:
                row = grouped.setdefault(group, dict(key=group, name=group_names[group], dishIds=[], ingredientIds=[]))
                row['dishIds'].append(dish['id'])
                row['ingredientIds'] = sorted(set(row['ingredientIds']) | {
                    ident for ident in main_ids if main_ingredients[ident]['groupKey'] == group})
        request['version'] = current['version']
        request['dishReplacement'] = True
        request.pop('clientRequestId', None)
        request.pop('fixedMenus', None)
        request.pop('sourceBasketVersion', None)
        request.pop('candidateOfferPacks', None)
        request.pop('candidateOfferQuantities', None)
        if request['intent'].startswith('cycle-'):
            request['intent'] = 'cycle-fixed'
        elif request['intent'] == 'setup-new':
            request.pop('planId', None)
        return dict(version=current['version'], day=day, cycleStart=start, cycleEnd=end,
                    hasFridge=state.get('hasFridge', True), hasVehicle=state.get('hasVehicle', True),
                    meals=state['meals'], available=available, lockedDays=sorted(locked),
                    dailyMenus=menus, groups=[grouped[g] for g in group_names if g in grouped],
                    mainIngredients=list(main_ingredients.values()), dishes=dishes, request=request)

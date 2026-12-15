"""Storage and validation for Vi's plan setup; SQLite remains the shared database."""
import json
import math
import uuid
from copy import deepcopy
from backend.quantities import parse_quantity,read_lot,set_lot
from backend.portions import PORTION_POLICY, portion_level, portion_policy
from backend.recipe_preferences import meal_views
from backend.dietary import normalize_preferences


def validate_day_menu(app,catalog,state,menus):
    dishes={d['id']:d for d in catalog['dishes']}
    if not isinstance(menus,list) or len(menus)!=state['meals']:
        raise ValueError('Số bữa trong thực đơn không khớp kế hoạch.')
    for meal in menus:
        if not isinstance(meal,list) or not 1<=len(meal)<=10 or any(type(i) is not int or i not in dishes or not app.allowed(dishes[i],state,catalog) for i in meal):
            raise ValueError('Thực đơn có món không tồn tại hoặc không phù hợp với dị ứng/chế độ ăn.')


def prepare_setup(app,s,p,catalog):
    """Validate a form without generating menus or writing business data."""
    budget=p.get('budget');days=p.get('days');meals=p.get('meals');level=p.get('nutritionLevel',0)
    if type(budget) is not int or not 1<=budget<=100000000 or type(days) is not int or not 1<=days<=365:
        raise ValueError('Ngân sách phải là số nguyên từ 1–100.000.000đ và thời gian từ 1–365 ngày.')
    if type(meals) is not int or meals not in (2,3) or type(level) is not int or level not in (0,1,2):
        raise ValueError('Số bữa hoặc mức khẩu phần không hợp lệ.')
    mode=p.get('mode','new')
    if mode not in ('new','edit'):raise ValueError('Cách lưu không hợp lệ.')
    edit=mode=='edit' and s['hasPlan']
    if edit and (s['completed'] or days<s['day'] or budget<sum(l['actual'] for l in s['logs'])):
        raise ValueError('Không thể sửa kế hoạch đã hoàn tất hoặc giảm dưới phần đã dùng.')
    ingredients=catalog['ingredients'];dishes={d['id']:d for d in catalog['dishes']}
    def ids(key,valid,numeric=False):
        values=p.get(key,[])
        if not isinstance(values,list) or len(values)>200 or any((type(v) is not int if numeric else not isinstance(v,str)) or v not in valid for v in values):
            raise ValueError('Lựa chọn '+key+' không hợp lệ.')
        return list(dict.fromkeys(values))
    # Retained only to reconstruct existing proposal fingerprints. These values
    # are not selection criteria and need not refer to the current catalog.
    def legacy_values(key):
        values=p.get(key,[])
        if not isinstance(values,list) or len(values)>200 or any(not isinstance(v,str) for v in values):
            return []
        return list(dict.fromkeys(values))
    allergies=ids('allergies',ingredients)
    dislike=legacy_values('dislikedKeys')
    favorites=ids('favorites',dishes,True)
    disliked_names=legacy_values('dislikedDishNames')
    preferences=normalize_preferences(p.get('preferences',[]))
    has_fridge=p.get('hasFridge',s.get('hasFridge',True))
    if type(has_fridge) is not bool:raise ValueError('Chế độ tủ lạnh không hợp lệ.')
    if edit and has_fridge != s.get('hasFridge',True) and s.get('logs'):
        raise ValueError('Không thể đổi chế độ tủ lạnh sau lần mua đầu tiên. Hãy tạo kế hoạch mới để chọn chế độ khác.')
    notes=p.get('allergyNotes',[])
    if not isinstance(notes,list) or len(notes)>50 or any(not isinstance(v,str) or len(v)>200 for v in notes):
        raise ValueError('Ghi chú dị ứng không hợp lệ.')
    has_vehicle=p.get('hasVehicle',s.get('hasVehicle',True))
    if type(has_vehicle) is not bool:
        raise ValueError('Lựa chọn phương tiện không hợp lệ.')
    draft=deepcopy(s)
    locked = set(s.get('consumedDays', [])) | set(range(1, s.get('day', 1))) if edit else set()
    if edit:
        for log in s.get('logs', []):
            if not log.get('partial'):
                locked.update(range(log['day'], log.get('coverageEnd', log['day']) + 1))
    # Freeze historical/purchased meals before changing the portion policy.
    # Future unpaid menus must use the new level when their cycle is checked.
    # Unmarked legacy plans did not scale their nutrition label: their level is 0.
    portion_levels = ({str(day): portion_level(s, int(day))
                       for day, menus in s.get('dailyMenus', {}).items() if any(menus) and int(day) in locked}
                      if edit else {})
    portion_policies = {day: portion_policy(s, int(day)) for day in portion_levels}
    if not edit:
        draft.update(day=1,logs=[],confirmedDays=[],consumedDays=[],completed=False,dailyMenus={},dayMealCounts={})
    draft.update(hasPlan=True,budget=budget,days=days,meals=meals,
                 nutrition=('Tiêu chuẩn','Khẩu phần lớn hơn khoảng 25%','Khẩu phần lớn hơn khoảng 50%')[level],
                 preferences=preferences,excluded=[],allergies=allergies,favorites=favorites,
                 mealSlots=list(range(meals)),nutritionLevel=level,allergyNotes=notes,
                 dislikedKeys=dislike,dislikedDishNames=disliked_names,setupProfile='vi',
                 hasVehicle=has_vehicle,hasFridge=has_fridge,
                 portionPolicy=PORTION_POLICY,portionLevelsByDay=portion_levels,
                 portionPoliciesByDay=portion_policies)
    interval = 1 if has_fridge is False else 3
    start = (draft['day'] - 1) // interval * interval + 1
    for day in range(start, min(start + interval, days + 1)):
        if day not in locked:
            portion_levels[str(day)] = level
            portion_policies[str(day)] = PORTION_POLICY
    fridge=p.get('fridge',[])
    if not isinstance(fridge,list) or len(fridge)>500:raise ValueError('Tủ lạnh không hợp lệ.')
    lots=[]
    for item in (fridge if has_fridge else []):
        if not isinstance(item,dict):raise ValueError('Lô nguyên liệu không hợp lệ.')
        key=item.get('key');q=item.get('qty');life=item.get('life')
        if not isinstance(key,str) or key not in ingredients or type(life) is not int or not 1<=life<=365:
            raise ValueError('Lượng hoặc hạn dùng trong tủ lạnh không hợp lệ.')
        saved=next((l for l in s['fridge'] if l['id']==item.get('id') and l['key']==key),None)
        if saved and item.get('qtyExact')==saved.get('qtyExact') and str(q)==str(saved['qty']):
            q=read_lot(saved)
        else:q=parse_quantity(q,allow_fraction=False,positive=True)
        if q>1000000:raise ValueError('Lượng nguyên liệu quá lớn.')
        lots.append(set_lot(dict(id=saved['id'] if saved else uuid.uuid4().hex,key=key,expiry=draft['day']+life-1,origin='setup'),q))
    draft['fridge']=lots if has_fridge else deepcopy(s['fridge'])
    draft['dailyMenus']={day:menus for day,menus in draft['dailyMenus'].items() if 1<=int(day)<=days}
    draft['dayMealCounts']={day:count for day,count in draft.get('dayMealCounts',{}).items() if 1<=int(day)<=days}
    draft['portionLevelsByDay']={day:value for day,value in portion_levels.items() if 1<=int(day)<=days}
    draft['portionPoliciesByDay']={day:value for day,value in portion_policies.items() if 1<=int(day)<=days}
    return draft


def save_setup(app,db,account,s,p,catalog):
    draft=prepare_setup(app,s,p,catalog)
    budget,days,meals=draft['budget'],draft['days'],draft['meals']
    preferences,allergies=draft['preferences'],draft['allergies']
    edit=p.get('mode','new')=='edit' and s['hasPlan']
    if p.get('autoSuggest') is True:
        draft['suggestionPolicy']='kien'
        from backend.meal_suggest import generate
        # Keep previously paid days intact, including the remaining days of a
        # three-day receipt. The generation transaction is rolled back on failure.
        draft['dailyMenus']={k:v for k,v in draft['dailyMenus'].items() if int(k)<=days}
        generate(app,draft,catalog,draft['day'],days)
        menus=draft['dailyMenus']
    else:
        menus=p.get('dailyMenus')
    if not isinstance(menus,dict):raise ValueError('Thiếu thực đơn của kế hoạch.')
    preserved={str(day) for l in draft['logs'] for day in range(l['day'],l.get('coverageEnd',l['day'])+1)} | {str(d) for d in draft['consumedDays']}
    combined={day:value for day,value in draft['dailyMenus'].items() if int(day)<draft['day'] or day in preserved}
    for day in range(draft['day'],days+1):
        key=str(day)
        if key in preserved:continue
        value=menus.get(key)
        validate_day_menu(app,catalog,draft,value)
        draft['portionLevelsByDay'][key]=draft['nutritionLevel']
        draft['portionPoliciesByDay'][key]=PORTION_POLICY
        for meal in value:
            for dish in meal_views(meal, draft, catalog, day):
                portion = dish.get('portion', {})
                if portion.get('level', 0) > 0 and portion.get('status') != 'ok':
                    raise ValueError(portion.get('note') or 'Không thể đáp ứng khẩu phần đã chọn.')
        combined[key]=value
    draft['dailyMenus']=combined
    draft['dayMealCounts']={key:len(value) for key,value in combined.items() if int(key)<draft['day'] or key in preserved}
    draft['confirmedDays']=[d for d in draft['confirmedDays'] if d<draft['day'] or str(d) in preserved]
    if not edit:
        db.execute('UPDATE plans SET active=0 WHERE account_id=? AND active=1',(account,))
        draft['planId']=uuid.uuid4().hex
        db.execute('''INSERT INTO plans(id,account_id,active,budget,days,day,meals,nutrition,
            preferences_json,excluded_json,confirmed_days_json,created_at,allergies_json)
            VALUES(?,?,1,?,?,1,?,?,?,'[]','[]',?,?)''',
            (draft['planId'],account,budget,days,meals,draft['nutrition'],json.dumps(preferences),int(app._now()),json.dumps(allergies)))
    return draft

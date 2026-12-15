"""Account-specific recipe views; canonical recipes and inventory remain unchanged."""
import re
from copy import deepcopy
from backend.dietary import ingredient_food_groups


def normalized(name):
    aliases={'hành hoa':'hành lá','hành khô':'hành tím','tỏi băm':'tỏi',
             'ớt cay':'ớt','ớt lát':'ớt','tiêu xay':'tiêu','tiêu đen':'tiêu',
             'hạt tiêu':'tiêu','tiêu cay':'tiêu','gừng tươi':'gừng','nấm mèo':'mộc nhĩ'}
    name=name.lower().strip()
    return aliases.get(name,name)


def matching_ids(selected, catalog, allergy=False):
    items=catalog['ingredients']
    names={normalized(items[str(k)]['name']) for k in selected if str(k) in items}
    groups={items[str(k)]['foodGroup'] for k in selected if str(k) in items}
    proteins={'egg','chicken','pork','beef','shrimp','fish','seafood','tofu','poultry'}
    return {k for k,v in items.items() if normalized(v['name']) in names
            or ((ingredient_food_groups(v) if allergy else {v['foodGroup']}) & groups & proteins)}


def rewrite(recipe, removed, retained):
    """Remove optional preparation clauses, with bounded ingredient aliases."""
    names={normalized(r['name']) for r in removed}
    keep_names={normalized(r['name']) for r in retained}
    aliases=set(names)
    for alias in ('hành hoa','hành khô','tỏi băm','ớt cay','ớt lát','tiêu xay','tiêu đen','hạt tiêu'):
        if normalized(alias) in names:aliases.add(alias)
    # Unqualified 'hành' is resolved only when no other kind of onion remains.
    if any(n.startswith('hành') for n in names) and not any(n.startswith('hành') for n in keep_names):aliases.add('hành')
    if any(n.startswith('ngò') for n in names) and not any(n.startswith('ngò') for n in keep_names):aliases.add('ngò')
    pattern=re.compile(r'(?<!\w)(?:'+ '|'.join(re.escape(n) for n in sorted(aliases,key=len,reverse=True))+r')(?!\w)',re.I)
    # Protect explicitly retained names before removing a shorter name.
    protected={}
    for i,name in enumerate(sorted(keep_names,key=len,reverse=True)):
        token=f'KEPTINGREDIENT{i}TOKEN'
        recipe=re.sub(r'(?<!\w)'+re.escape(name)+r'(?!\w)',lambda m: protected.setdefault(token,m.group(0)) and token,recipe,flags=re.I)
    clauses=[]
    for clause in re.split(r'(?<=[.;])\s*',recipe):
        if not pattern.search(clause):clauses.append(clause);continue
        clause=pattern.sub(' OMITTEDINGREDIENT ',clause)
        clause=re.sub(r'(?i)phi\s+(?:thơm\s+)?OMITTEDINGREDIENT\s*(?:cho\s+(?:thơm|vàng)\s*)?(?:rồi\s*)?', '',clause)
        clause=re.sub(r'(?i)(?:,\s*|\s+(?:và|cùng)\s+)OMITTEDINGREDIENT\s*',' ',clause)
        clause=re.sub(r'(?i)OMITTEDINGREDIENT\s*(?:,\s*|(?:và|cùng)\s+)','',clause)
        clause=clause.replace('OMITTEDINGREDIENT','')
        clause=re.sub(r'\s+([,.;])',r'\1',clause)
        clause=re.sub(r',\s*,',',',clause)
        clause=re.sub(r'(?i)\b(?:với|cùng)\s*([.;]|$)',r'\1',clause)
        clause=re.sub(r'(?i)^(?:rửa|nhặt|băm|thái|rắc|thêm|phi)\s*(?:sạch|nhỏ|thơm)?\s*[.;]?$', '',clause.strip())
        if clause.strip():clauses.append(clause)
    result=' '.join(clauses)
    for token,value in protected.items():result=result.replace(token,value)
    result=re.sub(r'\s+',' ',result).strip()
    result=re.sub(r'(?i)cho dầu vào\s+(?:rồi\s+)?bỏ', 'Cho dầu vào rồi bỏ',result)
    result=re.sub(r'(?i)phi\s+với\s+dầu', 'Làm nóng dầu',result)
    return result


def tailored(dish,state,catalog):
    result=deepcopy(dish)
    excluded=matching_ids(state.get('excluded',[]),catalog)
    allergy=matching_ids(state.get('allergies',[]),catalog,True)
    rows=dish.get('recipeIngredients',[])
    mains={str(r['ingredientId']) for r in rows if r['role']=='main'} or set(dish['needs'])
    blocked=mains & (excluded | allergy)
    result['available']=not bool(blocked)
    # Omit secondary ingredients marked as disliked or allergenic; unknown roles
    # are treated as main by the fallback above so they cannot slip through.
    removed=[r for r in rows if str(r['ingredientId']) in (excluded | allergy)-mains and r['role']=='secondary']
    removed_ids={str(r['ingredientId']) for r in removed}
    result['omittedIngredients']=removed if result['available'] else []
    if result['available'] and removed:
        removed_names=', '.join(r['name'] for r in removed)
        result['name']=f"{dish['name']} (đã bỏ nguyên liệu phụ: {removed_names})"
        result['recipeIngredients']=[r for r in rows if str(r['ingredientId']) not in removed_ids]
        result['needs']={k:q for k,q in dish['needs'].items() if k not in removed_ids}
        result['recipe']=rewrite(dish['recipe'],removed,result['recipeIngredients'])
        result['desc']=rewrite(dish.get('desc',''),removed,result['recipeIngredients']) or f"Đã điều chỉnh để bỏ nguyên liệu phụ: {removed_names}."
    result['pricingReady']=all(catalog['ingredients'][k]['priceKnown'] for k in result['needs'])
    return result


def meal_views(identifiers, state, catalog, day=None):
    """One meal is the unit of portioning, including fixed-unit compensation."""
    from backend.portions import portion_level, portion_meal, portion_policy
    lookup = {dish['id']: dish for dish in catalog['dishes']}
    views = [tailored(lookup[ident], state, catalog) for ident in identifiers if ident in lookup]
    return portion_meal(views, state, catalog, level=portion_level(state, day),
                        policy=portion_policy(state, day))


def portioned_menus(state, catalog, menus=None):
    """Derived recipe views; never persist them over the shared catalog."""
    return {str(day): [meal_views(meal, state, catalog, int(day)) for meal in meals]
            for day, meals in (menus if menus is not None else state.get('dailyMenus', {})).items()
            if any(meals)}

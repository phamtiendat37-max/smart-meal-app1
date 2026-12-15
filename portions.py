"""Exact meal-size views; original recipes, count units and seasonings stay intact.

Count-unit masses below are explicit planning estimates, not measured nutrition.
Catalog entries may override them with ``portionMassGramsPerUnit``.  They only
establish the meal-size target; purchasing continues to use the catalog's units.
"""
from copy import deepcopy
from fractions import Fraction
import re
import unicodedata

from backend.quantities import canonical, checked, mirror, parse_quantity


LEGACY_PORTION_POLICY = 'meal-mass-v1'
PORTION_POLICY = 'meal-mass-v2'
_POLICIES = {LEGACY_PORTION_POLICY, PORTION_POLICY}
_MASS_UNITS = {'g', 'gam', 'gram', 'grams', 'kg', 'kilogram', 'kilogam', 'kilograms'}
_KILOGRAM_UNITS = {'kg', 'kilogram', 'kilogam', 'kilograms'}
_FACTORS = (Fraction(1), Fraction(5, 4), Fraction(3, 2))
_SEASONING_GROUPS = {'seasoning', 'spice', 'condiment', 'oil'}
_SEASONINGS = {
    'hanh la', 'hanh hoa', 'hanh tim', 'hanh kho', 'hanh', 'toi', 'toi bam',
    'ot', 'ot cay', 'ot lat', 'gung', 'sa', 'sa bam', 'ngo', 'ngo gai',
    'ngo om', 'rau ram', 'tieu', 'tieu xay', 'tieu den', 'hat tieu',
    'muoi', 'duong', 'bot ngot', 'hat nem', 'nuoc mam', 'nuoc tuong',
    'xi dau', 'dau an', 'dau hao', 'dau me', 'nuoc',
}
_COUNT_MASSES = {
    ('trung ga', 'qua'): 50,
    ('trung vit', 'qua'): 65,
    ('trung cut', 'qua'): 9,
    ('ca chua', 'qua'): 100,
    ('dua leo', 'qua'): 150,
    ('banh mi', 'o'): 100,
    ('dau hu', 'mieng'): 100,
    ('dau hu non', 'mieng'): 200,
    ('rau cai', 'bo'): 200,
    ('hanh tay', 'cu'): 150,
}


def _normal(value):
    value = unicodedata.normalize('NFD', str(value).lower().replace('đ', 'd'))
    return ' '.join(''.join(c for c in value if not unicodedata.combining(c)).split())


def _uses_mass_unit(value):
    """Allow mass-unit annotations without mistaking a counted recipe unit."""
    normalized = _normal(value)
    return bool(normalized) and normalized.split(' ', 1)[0] in _MASS_UNITS


def portion_policy(state, day=None):
    """A saved day's policy wins, including an explicit unmarked/None day."""
    policy = state.get('portionPolicy')
    policies = state.get('portionPoliciesByDay') or {}
    if day is not None:
        if str(day) in policies:
            policy = policies[str(day)]
        elif day in policies:
            policy = policies[day]
    return policy if isinstance(policy, str) and policy in _POLICIES else None


def portion_level(state, day=None):
    """Only opted-in days use sizing; preserve legacy and unmarked histories."""
    if portion_policy(state, day) is None:
        return 0
    levels = state.get('portionLevelsByDay') or {}
    value = levels.get(str(day), levels.get(day, state.get('nutritionLevel', 0))) if day is not None else state.get('nutritionLevel', 0)
    return value if type(value) is int and value in (0, 1, 2) else 0


def _seasoning(info):
    if 'portionIsSeasoning' in info:
        return info['portionIsSeasoning'] is True
    name = _normal(info.get('name', ''))
    return info.get('foodGroup') in _SEASONING_GROUPS or name in _SEASONINGS or name.startswith(('dau an ', 'nuoc mam ', 'hat nem ', 'bot nem '))


def _mass_per_unit(info):
    override = info.get('portionMassGramsPerUnit')
    if override is not None:
        return parse_quantity(override, positive=True, internal=True), True
    unit = _normal(info.get('unit', ''))
    if unit in ('g', 'gam', 'gram', 'grams'):
        return Fraction(1), False
    if unit in _KILOGRAM_UNITS:
        return Fraction(1000), False
    # Food liquids use an explicit 1 g/ml planning density unless overridden.
    if unit in ('ml', 'l'):
        return Fraction(1 if unit == 'ml' else 1000), True
    name = _normal(info.get('name', ''))
    lookup_unit = 'qua' if unit == 'trai' else unit
    mass = _COUNT_MASSES.get((name, lookup_unit))
    # A bread/tofu item described as one piece is the same planning item as
    # its named loaf/piece estimate; keep its actual stock unit untouched.
    if mass is None and lookup_unit in ('cai', 'chiec'):
        mass = next((grams for (item_name, _), grams in _COUNT_MASSES.items()
                     if item_name == name), None)
    if mass is None and info.get('foodGroup') == 'egg' and lookup_unit == 'qua':
        mass = 50
    return (Fraction(mass), True) if mass is not None else (None, False)


def _base_view(dish):
    result = deepcopy(dish)
    base = result.get('_portionBase')
    if isinstance(base, dict):
        # Respect secondary ingredients removed after an earlier view was made.
        active = {str(key) for key in result.get('needs', {})}
        for key in ('needs', 'needsExact'):
            result[key] = {str(k): deepcopy(v) for k, v in base.get(key, {}).items() if str(k) in active}
        result['recipeIngredients'] = [deepcopy(row) for row in base.get('recipeIngredients', [])
                                       if str(row['ingredientId']) in active]
        result['recipe'] = base.get('recipe', '')
    result.pop('portion', None)
    result.pop('_portionBase', None)
    result.pop('baseRecipe', None)
    return result


def _display(value, unit='', *, round_up=False):
    q = parse_quantity(value, internal=True)
    prefix = ''
    if round_up:
        unit_head = _normal(unit).split(' ', 1)[0]
        step = Fraction(1, 1000) if unit_head in _KILOGRAM_UNITS | {'l', 'lit', 'litre', 'liter'} else Fraction(1)
        units = q / step
        rounded = ((units.numerator + units.denominator - 1) // units.denominator) * step
        prefix = '≈' if rounded != q else ''
        q = rounded
    for places in range(4):
        scaled = q * 10 ** places
        if scaled.denominator == 1:
            return prefix + f'{float(q):.{places}f}'.replace('.', ',')
    return prefix + canonical(q)


def _rewrite_quantities(recipe, rows, *, round_up=False):
    """Replace quantities only when bound to that ingredient name and unit."""
    text = recipe or ''
    number = r'(?<![\w.,/])(?:\d+/\d+|\d+(?:[.,]\d+)?)'
    for old, new in rows:
        before = parse_quantity(old.get('quantityExact', old.get('quantity', 0)), internal=True)
        after = parse_quantity(new.get('quantityExact', new.get('quantity', 0)), internal=True)
        if before == after and not round_up:
            continue
        name = re.escape(str(old.get('name', ''))).replace(r'\ ', r'\s+')
        unit = re.escape(str(old.get('unit', '')))
        if not name or not unit:
            continue
        patterns = (
            rf'(?P<amount>{number})(?P<tail>\s*{unit}\s+{name})(?!\w)',
            rf'(?<!\w)(?P<head>{name}\s*:?\s*)(?P<amount>{number})(?P<tail>\s*{unit})(?!\w)',
        )
        for pattern in patterns:
            def replace(match):
                if parse_quantity(match.group('amount').replace(',', '.'), internal=True) != before:
                    return match.group(0)
                start, end = match.span('amount')
                relative_start = start - match.start()
                relative_end = end - match.start()
                return (match.group(0)[:relative_start] +
                        _display(after, new.get('unit', ''), round_up=round_up) +
                        match.group(0)[relative_end:])
            text = re.sub(pattern, replace, text, flags=re.IGNORECASE)
    return text


def portion_meal(dishes, state, catalog, level=None, policy=None):
    """Adjust a complete meal, compensating for fixed count-unit food mass.

    ``dishes`` must already reflect allergy/ingredient exclusions.  Failure is
    explicit in every view's ``portion.status`` and leaves all original amounts
    intact.  Callers must reject a requested increase with a non-``ok`` status.
    """
    level = portion_level(state) if level is None else level
    if type(level) is not int or level not in (0, 1, 2):
        raise ValueError('Mức khẩu phần chỉ nhận 0, 1 hoặc 2.')
    policy = (portion_policy(state) or PORTION_POLICY) if policy is None else policy
    if policy not in _POLICIES:
        raise ValueError('Chính sách khẩu phần không hợp lệ.')
    views = [_base_view(dish) for dish in dishes]
    ingredients = catalog.get('ingredients', {})
    entries, bases = [], []
    meal_base = flexible = Fraction(0)
    unknown, estimates = set(), set()
    for index, dish in enumerate(views):
        base_mass = Fraction(0)
        for raw_key, amount in dish.get('needs', {}).items():
            key = str(raw_key)
            q = parse_quantity(dish.get('needsExact', {}).get(key, amount), internal=True)
            info = ingredients.get(key, {})
            is_seasoning = _seasoning(info)
            mass, estimated = _mass_per_unit(info) if not is_seasoning else (Fraction(0), False)
            fixed = info.get('foodGroup') == 'egg' or _normal(info.get('name', '')).startswith('trung ')
            if policy == PORTION_POLICY:
                counted_recipe = any(
                    str(row.get('ingredientId')) == key and row.get('unit') and not _uses_mass_unit(row['unit'])
                    for row in dish.get('recipeIngredients', []))
                if not _uses_mass_unit(info.get('unit', '')) or counted_recipe:
                    fixed = True
            if not is_seasoning and mass is None and q:
                unknown.add(info.get('name') or key)
            if estimated and q and not is_seasoning:
                estimates.add(info.get('name') or key)
            contribution = q * mass if mass is not None else Fraction(0)
            base_mass += contribution
            if not fixed and not is_seasoning:
                flexible += contribution
            entries.append((index, key, q, fixed or is_seasoning, contribution))
        bases.append(base_mass)
        meal_base += base_mass
    target = checked(meal_base * _FACTORS[level], internal=True)
    status = 'ok'
    if level and unknown:
        status = 'unknown_mass'
    elif level and not flexible:
        status = 'unattainable'
    factor = Fraction(1) if not level or status != 'ok' else checked(1 + (target - meal_base) / flexible, internal=True)
    factors, actuals = {}, [Fraction(0) for _ in views]
    for index, key, q, fixed, contribution in entries:
        multiplier = Fraction(1) if fixed else factor
        factors[index, key] = multiplier
        actuals[index] += contribution * multiplier
    meal_actual = sum(actuals, Fraction(0))
    for index, dish in enumerate(views):
        original = deepcopy({key: dish.get(key, default) for key, default in (
            ('needs', {}), ('needsExact', {}), ('recipeIngredients', []), ('recipe', ''))})
        dish['_portionBase'] = original
        dish['baseRecipe'] = original['recipe']
        needs = {}
        for raw_key, amount in original['needs'].items():
            key = str(raw_key)
            q = parse_quantity(original['needsExact'].get(key, amount), internal=True)
            needs[key] = checked(q * factors[index, key], internal=True)
        dish['needs'] = {key: mirror(q) for key, q in needs.items()}
        dish['needsExact'] = {key: canonical(q) for key, q in needs.items()}
        changed_rows = []
        for row in dish.get('recipeIngredients', []):
            old = deepcopy(row)
            key = str(row['ingredientId'])
            multiplier = factors.get((index, key), Fraction(1))
            if row.get('quantity') is not None:
                q = parse_quantity(row.get('quantityExact', row['quantity']), internal=True) * multiplier
                row['quantity'], row['quantityExact'] = mirror(q), canonical(q)
            if row.get('stockQuantity') is not None:
                q = parse_quantity(row.get('stockQuantityExact', row['stockQuantity']), internal=True) * multiplier
                row['stockQuantity'], row['stockQuantityExact'] = mirror(q), canonical(q)
            changed_rows.append((old, row))
        adjusted = any(multiplier != 1 and q for i, key, q, _, _ in entries
                       if i == index for multiplier in (factors[i, key],))
        if status == 'unknown_mass':
            note = 'Chưa có khối lượng quy đổi cho: ' + ', '.join(sorted(unknown)) + '. Hãy chọn món khác hoặc bổ sung quy đổi.'
        elif status == 'unattainable':
            note = ('Bữa này không có thực phẩm tính bằng g/kg để bù phần nguyên liệu theo đơn vị đếm giữ nguyên. Hãy thêm hoặc đổi món.'
                    if policy == PORTION_POLICY else
                    'Bữa này không có thực phẩm có thể tăng để bù phần trứng giữ nguyên. Hãy thêm hoặc đổi món.')
        elif not level:
            note = 'Khẩu phần gốc của công thức.'
        else:
            fixed_label = 'nguyên liệu theo đơn vị đếm' if policy == PORTION_POLICY else 'trứng'
            note = f'Tổng thực phẩm của bữa tăng {25 if level == 1 else 50}%; giữ nguyên {fixed_label} và gia vị.'
            if estimates:
                note += ' Khối lượng nguyên liệu tính theo quả/miếng/bó hoặc thể tích dùng quy đổi ước tính.'
            if policy == PORTION_POLICY:
                note += ' Định lượng hiển thị làm tròn lên; tính nhu cầu vẫn dùng lượng chính xác.'
        dish['portion'] = dict(policy=policy, level=level, status=status, adjusted=bool(adjusted), note=note,
            baseMassGramsExact=canonical(bases[index]), targetMassGramsExact=canonical(actuals[index] if status == 'ok' else bases[index]),
            actualMassGramsExact=canonical(actuals[index]), mealBaseMassGramsExact=canonical(meal_base),
            mealTargetMassGramsExact=canonical(target), mealActualMassGramsExact=canonical(meal_actual))
        if level and status == 'ok':
            round_up = policy == PORTION_POLICY
            summary = []
            for row in dish.get('recipeIngredients', []):
                if row.get('quantity') is not None:
                    summary.append(f"{_display(row.get('quantityExact', row['quantity']), row.get('unit', ''), round_up=round_up)} {row.get('unit', '')} {row.get('name', '')}".strip())
            if not summary:
                summary = [f"{_display(q, ingredients.get(key, {}).get('unit', ''), round_up=round_up)} {ingredients.get(key, {}).get('unit', '')} {ingredients.get(key, {}).get('name', key)}".strip()
                           for key, q in needs.items()]
            prefix = f"Định lượng khẩu phần +{25 if level == 1 else 50}% của bữa: " + '; '.join(summary) + '.'
            dish['recipe'] = prefix + ' ' + _rewrite_quantities(original['recipe'], changed_rows, round_up=round_up)
    return views

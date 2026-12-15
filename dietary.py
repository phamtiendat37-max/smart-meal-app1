"""Read-only dietary checks over the ingredients and recipe already in the catalog.

An omitted secondary ingredient never turns the canonical recipe vegetarian.
Unspecified seasoning bases are not assumed to be plant based.  No recipe is
rewritten or persisted by this module.
"""
import re
import unicodedata


# The selected definition is vegan: neither eggs nor dairy (nor honey).
ALLOW_EGGS = False
ALLOW_DAIRY = False

ANIMAL_GROUPS = frozenset({
    'chicken', 'beef', 'pork', 'shrimp', 'fish', 'seafood', 'meat',
    'poultry', 'duck', 'lamb', 'goat', 'animal',
})
EGG_GROUPS = frozenset({'egg', 'eggs'})
DAIRY_GROUPS = frozenset({'dairy', 'milk', 'cheese', 'butter'})


def _text(value):
    return re.sub(r'\s+', ' ', unicodedata.normalize('NFC', str(value or '')).lower()).strip()


def _plain(value):
    return ''.join(c for c in unicodedata.normalize('NFD', value.replace('đ', 'd'))
                   if unicodedata.category(c) != 'Mn')


def ingredient_food_groups(ingredient):
    """Keep an explicitly named composite ingredient's components visible."""
    groups = {ingredient.get('foodGroup', 'other')}
    groups.update(ingredient.get('allergenGroups', []))
    if _text(ingredient.get('name')) == 'đậu hũ trứng':
        groups.add('egg')
    return groups


def _words(pattern):
    return re.compile(r'(?<!\w)(?:' + pattern + r')(?!\w)', re.I)


# These are complete names, not substrings: ca/bo/chay without their accents
# would confuse ca chua, bo (avocado) and chay canh with fish, beef and vegan.
_PLANT_NAMES = _words(
    r'nấm (?:đùi gà|mỡ|sò|bào ngư|hải sản)|rau càng cua|đậu mắt (?:cua|bò)|'
    r'thịt (?:quả|dừa)|(?:quả|trái) bơ|bơ (?:thực vật|đậu phộng|lạc)|'
    r'sữa (?:đậu nành|đậu|hạt|dừa|gạo|yến mạch|hạnh nhân)|'
    r'(?:soy|oat|almond|coconut|rice) milk|peanut butter|cocoa butter'
)
_CHAY_NAMES = _words(
    r'(?:nước mắm|mắm(?: nêm| tôm| tép| ruốc| cá)?|dầu hào|hạt nêm|bột nêm|bột canh|'
    r'nước dùng|nước hầm|nước lèo|thịt(?: bò| gà| heo| lợn)?|cá|tôm|cua|trứng|sữa|bơ)'
    r'\s+(?:loại\s+)?(?:\(\s*)?chay(?:\s*\))?|'
    r'(?:nước mắm|hạt nêm|bột nêm|bột canh|nước dùng|nước hầm|nước lèo)'
    r'\s+(?:từ\s+)?(?:rau củ|rau|nấm|đậu nành)|'
    r'(?:vegan|plant[- ]based)\s+(?:fish sauce|oyster sauce|broth|stock|'
    r'seasoning|meat|chicken|beef|pork|egg|milk|butter|cheese)'
)
_ANIMAL_WORDS = _words(
    r'thịt|gà|vịt|ngan|ngỗng|heo|lợn|bò|dê|cừu|cá|tôm|tép|cua|ghẹ|'
    r'mực|bạch tuộc|hải sản|hàu|nghêu|ngao|sò|hến|ốc|lươn|ếch|'
    r'xương|sụn|da heo|da gà|mỡ|giò|chả|xúc xích|lạp xưởng|ruốc|chà bông|'
    r'beef|pork|chicken|duck|lamb|mutton|fish|shrimp|prawn|seafood|oyster|'
    r'anchovy|bacon|ham|lard|gelatin|gelatine'
)
_SEASONINGS = _words(
    r'nuoc mam|mam(?: nem| tom| tep| ruoc| ca)?|dau hao|hat nem|bot nem|bot canh|'
    r'nuoc dung|nuoc ham|nuoc leo|fish sauce|oyster sauce|bouillon|broth|stock'
)
_PLAIN_ANIMAL_PHRASES = _words(
    r'thit(?: bo| ga| heo| lon| vit| de| cuu)?|hai san|tom kho|ca kho|'
    r'xuong (?:heo|lon|ga|bo)|mo (?:heo|lon|ga|bo)|chiet xuat (?:thit|ga|bo|tom|ca)|'
    r'(?:ga|vit|bo|heo|lon) (?:xao|chien|kho|luoc|ham|nuong)|'
    r'tom (?:tuoi|su|the)|ca (?:hoi|loc|thu|ngu|tre|ro phi)'
)
_EGGS = _words(r'trứng|egg|eggs|lòng đỏ|lòng trắng')
_DAIRY = _words(r'sữa|phô mai|pho mát|bơ|kem|milk|cheese|butter|cream|whey|casein')
_HONEY = _words(r'mật ong|honey')
_PLAIN_EGGS = _words(r'trung (?:ga|vit|cut|ngong)|long (?:do|trang) trung')
_PLAIN_DAIRY = _words(r'sua (?:bo|de|cuu|tuoi|chua|dac|bot)|pho mai|pho mat|bo sua|kem tuoi')
_PLAIN_HONEY = _words(r'mat ong')
_NEGATED = re.compile(
    r'(?<!\w)(?:không|khong)\s+(?:(?:sử dụng|su dung|dùng|dung|có|co|chứa|chua|'
    r'thêm|them|nêm|nem|cần|can|ăn|an)\s+)?'
    r'(?:nước mắm|nuoc mam|dầu hào|dau hao|hạt nêm|hat nem|'
    r'thịt(?:\s+(?:gà|heo|lợn|bò|vịt))?|thit(?:\s+(?:ga|heo|lon|bo|vit))?|cá|tôm|'
    r'trứng(?:\s+(?:gà|vịt|cút))?|sữa(?:\s+(?:bò|dê))?|mật ong|mat ong|'
    r'fish sauce|oyster sauce|meat|eggs?|milk|honey)(?!\w)', re.I
)


def _check_text(value, *, allow_eggs, allow_dairy):
    text = _text(value)
    text = _NEGATED.sub(' ', text)
    text = _PLANT_NAMES.sub(' ', text)
    text = _CHAY_NAMES.sub(' ', text)
    # Species attached to eggs/milk describe their source, not an additional
    # meat ingredient.  The egg/dairy rules below still check the product.
    text = re.sub(r'(?<!\w)trứng\s+(?:gà|vịt|cút|ngỗng)(?!\w)', 'trứng', text)
    text = re.sub(r'(?<!\w)sữa\s+(?:bò|dê|cừu)(?!\w)', 'sữa', text)
    # "Tép" is also the unit of garlic in the stored recipe text.
    text = re.sub(r'(?<!\w)tỏi(?:\s+(?:băm nhỏ|băm|tươi|khô|bóc vỏ))?\s*:\s*'
                  r'\d+(?:[.,/]\d+)?\s+tép(?!\w)', 'tỏi', text)
    text = re.sub(r'(?<!\w)tép\s+tỏi(?!\w)', 'tỏi', text)
    plain = _plain(text)
    reasons = set()
    if _ANIMAL_WORDS.search(text) or _PLAIN_ANIMAL_PHRASES.search(plain):
        reasons.add('Có thành phần nguồn gốc động vật trong dữ liệu món ăn.')
    if _SEASONINGS.search(plain):
        reasons.add('Có gia vị hoặc nước dùng chưa xác định là loại chay.')
    if not allow_eggs and (_EGGS.search(text) or _PLAIN_EGGS.search(plain)):
        reasons.add('Có trứng trong dữ liệu món ăn.')
    if not allow_dairy and (_DAIRY.search(text) or _PLAIN_DAIRY.search(plain)):
        reasons.add('Có sữa hoặc sản phẩm từ sữa trong dữ liệu món ăn.')
    if not allow_eggs and not allow_dairy and (_HONEY.search(text) or _PLAIN_HONEY.search(plain)):
        reasons.add('Có mật ong trong dữ liệu món ăn.')
    return reasons


def vegetarian_status(dish, catalog, *, allow_eggs=None, allow_dairy=None):
    """Classify the original recipe, including seasoning mentioned only in text."""
    allow_eggs = ALLOW_EGGS if allow_eggs is None else allow_eggs
    allow_dairy = ALLOW_DAIRY if allow_dairy is None else allow_dairy
    # Callers also pass portioned/tailored views.  Check their original source
    # so removing an allergy or changing the serving cannot hide animal food.
    ident = dish.get('id')
    original = next((d for d in catalog.get('dishes', [])
                     if ident is not None and d.get('id') == ident), dish)
    reasons = set()
    keys = {str(k) for k in original.get('needs', {})}
    rows = original.get('recipeIngredients', [])
    keys.update(str(row['ingredientId']) for row in rows if 'ingredientId' in row)
    for key in sorted(keys):
        ingredient = catalog.get('ingredients', {}).get(key)
        if ingredient is None:
            reasons.add('Thiếu dữ liệu nguyên liệu để kiểm tra ăn chay.')
            continue
        group = _text(ingredient.get('foodGroup'))
        if (group in ANIMAL_GROUPS or (not allow_eggs and group in EGG_GROUPS)
                or (not allow_dairy and group in DAIRY_GROUPS)):
            reasons.add('Nguyên liệu không phù hợp với chế độ ăn chay.')
        reasons.update(_check_text(ingredient.get('name'), allow_eggs=allow_eggs, allow_dairy=allow_dairy))
    values = [original.get(field, '') for field in
              ('name', 'recipe', 'desc', 'description', 'mainIngredientsText', 'secondaryIngredientsText')]
    values.extend(row.get('name', '') for row in rows)
    for value in values:
        reasons.update(_check_text(value, allow_eggs=allow_eggs, allow_dairy=allow_dairy))
    return dict(allowed=not reasons, reasons=sorted(reasons),
                policy='vegetarian-v1-eggs-' + str(int(allow_eggs)) + '-dairy-' + str(int(allow_dairy)))


def normalize_preferences(values):
    """Default is an empty list; remove the retired preference without a DB edit."""
    if (not isinstance(values, list) or len(values) > 200
            or any(not isinstance(value, str) or value not in {'Ăn chay', 'Nhiều rau', 'Mặc định'}
                   for value in values)):
        raise ValueError('Lựa chọn chế độ ăn không hợp lệ.')
    return ['Ăn chay'] if 'Ăn chay' in values else []

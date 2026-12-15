"""Explicit offline builder for the supplied menu document; never runs at startup.

Prices, packages and storage days are demo planning data. Count-unit masses
only size portions; stock and purchases retain their original count units.
"""
import argparse
import hashlib
import json
import re
import sqlite3
from math import ceil
from pathlib import Path


PARENT_NAMES = {
    'pork': 'Thịt heo', 'chicken': 'Thịt gà', 'beef': 'Thịt bò',
    'fish': 'Cá', 'shrimp': 'Tôm', 'egg': 'Trứng', 'tofu': 'Đậu hũ',
    'seafood': 'Hải sản khác', 'poultry': 'Thịt vịt / Gia cầm', 'mixed': 'Chả / Nấm',
}
PARENTS = tuple(PARENT_NAMES)
MAIN_PRICES = (
    (16000, 18000, 15000, 16000, 14000),
    (11000, 10000, 12000, 9000, 10000),
    (29000, 25000, 18000, 20000, 23000),
    (9000, 5000, 6000, 13000, 6000),
    (18000, 13000, 35000, 20000, 22000),
    (3200, 4000, 1000, 5500, 6000),
    (3500, 4500, 8000, 20000, 9000),
    (20000, 24000, 18000, 6000, 28000),
    (11000, 17000, 12000, 12000, 14000),
    (12000, 15000, 9000, 8000, 7000),
)
COUNT_MASSES = {
    'Trứng gà': 50, 'Trứng vịt': 65, 'Trứng cút': 9,
    'Trứng vịt muối': 65, 'Trứng vịt bắc thảo': 65,
    'Đậu hũ trắng': 100, 'Đậu hũ chiên': 100, 'Đậu hũ non': 150,
    'Đậu hũ trứng': 100, 'Thịt chim cút': 150,
    'Cà chua': 100, 'Dưa leo': 150, 'Khổ qua': 120,
    'Bánh mì ổ': 100, 'Bánh tráng': 8,
}
AROMATICS = {'Hành tím', 'Tỏi củ', 'Gừng tươi', 'Sả', 'Ớt', 'Riềng tươi', 'Nghệ tươi'}
HERBS = {'Hành lá', 'Hẹ', 'Cần tây'}
PRESERVED = {'Kim chi cải thảo', 'Cà pháo muối chua', 'Mẻ', 'Mắm tôm'}
REPLACEMENTS = {
    128: ('Trứng gà xào cà rốt & đậu que',
          'Cắt nhỏ cà rốt và đậu que, xào chín. Đánh trứng gà, cho vào chảo và đảo đến khi trứng chín đều.'),
    142: ('Trứng vịt muối ăn kèm cà rốt & đậu que',
          'Luộc chín trứng vịt muối rồi bóc vỏ, cắt miếng. Luộc chín cà rốt và đậu que, để ráo và dọn cùng trứng.'),
    149: ('Trứng vịt bắc thảo trộn đậu que',
          'Luộc chín đậu que rồi để ráo. Bóc vỏ trứng vịt bắc thảo, cắt miếng và trộn nhẹ với đậu que cùng gia vị; rắc hành lá thái nhỏ.'),
}


def parse_menu(source, *, rice_mode):
    if rice_mode not in ('replace', 'drop'):
        raise ValueError('Phải chọn replace hoặc drop cho ba món cơm chiên.')
    text = Path(source).read_text(encoding='utf-8-sig')
    dishes, current, parent, leaf = [], None, None, None
    for line in text.splitlines():
        major = re.match(r'^## (\d+)\. ', line)
        branch = re.match(r'^### (\d+)\.(\d+)\. (.+)$', line)
        dish = re.match(r'^#### (\d{3})\. (.+)$', line)
        if major:
            parent = PARENTS[int(major[1]) - 1]
        elif branch:
            leaf = branch[3].strip()
        elif dish:
            current = dict(sourceId=int(dish[1]), name=dish[2].strip(),
                           parentGroup=parent, leaf=leaf, rows=[], steps=[])
            dishes.append(current)
        elif current is not None:
            row = re.match(r'^- (.+?): ([\d.,/]+) ([^\s.]+)(.*)$', line)
            step = re.match(r'^\d+\. (.+)$', line)
            if row:
                name, quantity, unit, note = row.groups()
                if name != 'Gạo tẻ':
                    current['rows'].append(dict(name=name, quantity=float(quantity.replace(',', '.')),
                        unit=unit, role='main' if 'nguyên liệu chính' in note else 'secondary'))
            elif step:
                current['steps'].append(step[1])
    if len(dishes) != 250 or len({d['leaf'] for d in dishes}) != 50:
        raise ValueError('Tài liệu không có đủ 250 món / 50 nhánh như đã duyệt.')
    for dish in dishes:
        if dish['sourceId'] in REPLACEMENTS:
            if rice_mode == 'drop':
                continue
            dish['name'], instruction = REPLACEMENTS[dish['sourceId']]
            dish['steps'] = [dish['steps'][0], instruction, 'Nêm vừa khẩu vị và trình bày món.']
        else:
            dish['name'] = re.sub(r'^Cơm\s+', '', dish['name'])
            dish['name'] = dish['name'][0].upper() + dish['name'][1:]
            cleaned = []
            has_rice = False
            for step in dish['steps']:
                if step.startswith('Chuẩn bị phần cơm từ gạo tẻ'):
                    has_rice = True
                    continue
                if step.startswith('Nêm vừa khẩu vị, hoàn thiện món và trình bày với phần cơm'):
                    cleaned.append('Nêm vừa khẩu vị, hoàn thiện và trình bày món.')
                    continue
                step = re.sub(r'((?:ăn kèm|dọn cùng|dọn kèm)) cơm(?: nóng)?\s*(?:,\s*|và\s+)', r'\1 ', step, flags=re.I)
                step = re.sub(r';?\s*dọn cùng phần cơm trong công thức\.', '.', step, flags=re.I)
                step = re.sub(r'\s+(?:ăn kèm|dọn cùng|dọn kèm) cơm(?: nóng)?(?=[.,;]|$)', '', step, flags=re.I)
                step = re.sub(r'(?:[;,]\s*|\s+)cơm(?: nóng)?\s+và\s+', ' ', step)
                step = step.replace('nước dùng nấm bào ngư', 'nước canh nấu từ nấm bào ngư')
                cleaned.append(step)
            dish['steps'] = cleaned
            dish['hadRice'] = has_rice
        if not dish['rows'] or not any(r['role'] == 'main' and r['name'] == dish['leaf'] for r in dish['rows']):
            raise ValueError('Thiếu nguyên liệu chính cho món ' + str(dish['sourceId']))
    return [d for d in dishes if rice_mode != 'drop' or d['sourceId'] not in REPLACEMENTS]


def ingredient_model(dishes, *, first_id=1001):
    ingredients, leaves = {}, {}
    for dish in dishes:
        leaves.setdefault(dish['leaf'], (dish['parentGroup'], len(leaves) % 5))
        for row in dish['rows']:
            item = ingredients.setdefault(row['name'], dict(name=row['name'], unit=row['unit'], minimum=row['quantity']))
            item['minimum'] = min(item['minimum'], row['quantity'])
            if item['unit'] != row['unit']:
                raise ValueError('Không thống nhất đơn vị: ' + row['name'])
    for index, item in enumerate(ingredients.values()):
        name, unit = item['name'], item['unit']
        parent, position = leaves.get(name, ('', 0))
        food = parent or 'vegetable'
        if parent == 'mixed':
            food = 'pork' if name == 'Chả lụa heo' else 'fish' if name == 'Chả cá thác lác' else 'vegetable'
        if name == 'Mắm tôm':
            food = 'shrimp'
        if name in AROMATICS | HERBS | PRESERVED or name in {'Bún tươi', 'Miến dong', 'Bánh mì ổ', 'Bánh tráng'}:
            food = 'shrimp' if name == 'Mắm tôm' else 'other'
        preservation = ('aromatics_dry' if name in AROMATICS else
                        'fresh_herbs' if name in HERBS else
                        'dry_staple' if name in {'Tôm khô', 'Miến dong', 'Bánh tráng', 'Tàu hũ ky'} else
                        'hard_produce' if name in PRESERVED else
                        'meat' if food in {'pork', 'chicken', 'beef', 'poultry'} else
                        'seafood_fish' if food in {'fish', 'shrimp', 'seafood'} else
                        'egg' if food == 'egg' else 'tofu_bread' if food == 'tofu' or name in {'Bánh mì ổ', 'Bún tươi'} else
                        'leafy_veg')
        if parent:
            reference = MAIN_PRICES[PARENTS.index(parent)][position]
        else:
            reference = 7000 if name in AROMATICS | HERBS else 4500
        base = 100 if unit == 'g' else 1
        pack = (50 if name in AROMATICS | HERBS | PRESERVED else 200) if unit == 'g' else (6 if food == 'egg' else 1)
        if unit == 'g':
            pack = min(pack, max(1, ceil(item['minimum'] * 2)))
        life = 14 if preservation in {'dry_staple', 'aromatics_dry', 'egg'} else 5 if name in PRESERVED else 3
        item.update(id=first_id + index, parent_group=parent, food_group=food,
                    pack=pack, price=max(500, round(reference * pack / base / 500) * 500),
                    price_known=1, life=life, preservation_group=preservation,
                    portion_mass_grams_per_unit=COUNT_MASSES.get(name), reference=reference, reference_qty=base)
    if len(ingredients) != 85:
        raise ValueError('Danh mục sau bỏ gạo phải có 85 nguyên liệu.')
    return ingredients


def build_catalog(source, output, store_source, *, rice_mode, rotation_mode):
    """Create a new file only. Callers back up and migrate runtime data separately."""
    output = Path(output)
    if output.exists():
        raise FileExistsError('Không ghi đè database có sẵn: ' + str(output))
    if rotation_mode not in ('parent', 'ingredient'):
        raise ValueError('Cấp xoay ngày không hợp lệ.')
    dishes = parse_menu(source, rice_mode=rice_mode)
    ingredients = ingredient_model(dishes)
    src = sqlite3.connect(Path(store_source).resolve().as_uri() + '?mode=ro', uri=True)
    src.row_factory = sqlite3.Row
    try:
        stores = [dict(row) for row in src.execute('SELECT * FROM stores ORDER BY id')]
    finally:
        src.close()
    from backend.store_catalog import branch_chains, rebuild_chain_catalog
    branch_chains(store['id'] for store in stores)
    output.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(output)
    db.row_factory = sqlite3.Row
    try:
        db.execute('PRAGMA foreign_keys=ON')
        db.executescript('''
            CREATE TABLE ingredients(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL UNIQUE,unit TEXT NOT NULL,
              pack REAL NOT NULL CHECK(pack>0),price INTEGER NOT NULL CHECK(price>=0),life INTEGER NOT NULL,
              price_known INTEGER NOT NULL,food_group TEXT NOT NULL,parent_group TEXT NOT NULL DEFAULT '',
              portion_mass_grams_per_unit REAL,preservation_group TEXT NOT NULL DEFAULT '');
            CREATE TABLE dishes(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,cost INTEGER NOT NULL,
              image TEXT,recipe TEXT,description TEXT,main_ingredients TEXT NOT NULL DEFAULT '',secondary_ingredients TEXT NOT NULL DEFAULT '');
            CREATE TABLE recipe_ingredients(dish_id INTEGER NOT NULL REFERENCES dishes(id),ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
              position INTEGER NOT NULL,role TEXT NOT NULL CHECK(role IN ('main','secondary')),name TEXT NOT NULL,
              quantity REAL NOT NULL CHECK(quantity>0),unit TEXT NOT NULL,stock_quantity REAL NOT NULL CHECK(stock_quantity>0),PRIMARY KEY(dish_id,position));
            CREATE VIEW dish_ingredients AS SELECT dish_id,ingredient_id,SUM(stock_quantity) AS quantity FROM recipe_ingredients GROUP BY dish_id,ingredient_id;
            CREATE TABLE stores(id TEXT PRIMARY KEY,name TEXT NOT NULL,address TEXT NOT NULL,latitude REAL NOT NULL,longitude REAL NOT NULL,map_url TEXT NOT NULL,updated_at TEXT NOT NULL);
            CREATE TABLE store_items(store_id TEXT NOT NULL REFERENCES stores(id),ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),ingredient_name TEXT NOT NULL,
              package_qty REAL NOT NULL CHECK(package_qty>0),unit TEXT NOT NULL,price INTEGER NOT NULL CHECK(price>=0),updated_at TEXT NOT NULL,PRIMARY KEY(store_id,ingredient_id));
            CREATE VIEW store_catalog_view AS SELECT s.id AS store_id,s.name AS store_name,s.longitude,s.latitude,si.ingredient_id,si.ingredient_name,si.package_qty,si.unit,si.price,si.updated_at FROM stores s JOIN store_items si ON s.id=si.store_id;
            CREATE TABLE catalog_metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
        ''')
        metadata = dict(version='specific-v1', mainIngredientPolicy='specific-v1', rotationMode=rotation_mode,
            simulatedPrices=True, simulatedStorageDays=True, excludesRice=True, sourceDishCount=250,
            riceDishMode=rice_mode, sourceSha256=hashlib.sha256(Path(source).read_bytes()).hexdigest())
        db.executemany('INSERT INTO catalog_metadata(key,value) VALUES(?,?)', [(k, json.dumps(v, ensure_ascii=False)) for k, v in metadata.items()])
        for item in ingredients.values():
            fields = ('id','name','unit','pack','price','life','price_known','food_group','parent_group','portion_mass_grams_per_unit','preservation_group')
            db.execute(f"INSERT INTO ingredients({','.join(fields)}) VALUES({','.join('?' for _ in fields)})", [item[k] for k in fields])
        store_fields = ('id','name','address','latitude','longitude','map_url','updated_at')
        for store in stores:
            db.execute(f"INSERT INTO stores({','.join(store_fields)}) VALUES(?,?,?,?,?,?,?)", [store[k] for k in store_fields])
        for dish in dishes:
            ident = 1000 + dish['sourceId']
            cost = round(sum(row['quantity'] / ingredients[row['name']]['pack'] * ingredients[row['name']]['price'] for row in dish['rows']))
            recipe = '\n'.join(f'{i}. {step}' for i, step in enumerate(dish['steps'], 1))
            db.execute('INSERT INTO dishes(id,name,cost,image,recipe,description) VALUES(?,?,?,?,?,?)',
                       (ident,dish['name'],cost,None,recipe,'Công thức mẫu cho đồ án; chi phí theo danh mục giá giả lập.'))
            for position, row in enumerate(dish['rows'], 1):
                db.execute('INSERT INTO recipe_ingredients(dish_id,ingredient_id,position,role,name,quantity,unit,stock_quantity) VALUES(?,?,?,?,?,?,?,?)',
                    (ident,ingredients[row['name']]['id'],position,row['role'],row['name'],row['quantity'],row['unit'],row['quantity']))
        from backend.catalog_import import organize_recipes
        organize_recipes(db)
        store_report = rebuild_chain_catalog(db)
        if db.execute('PRAGMA foreign_key_check').fetchall() or db.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise ValueError('Danh mục mới không đạt kiểm tra toàn vẹn.')
        counts = dict(db.execute('SELECT store_id,COUNT(*) FROM store_items GROUP BY store_id').fetchall())
        db.commit()
        return dict(ingredients=len(ingredients), dishes=len(dishes), offers=store_report['offers'], itemsPerStore=counts)
    finally:
        db.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--stores-from', required=True, type=Path)
    parser.add_argument('--rice-mode', required=True, choices=('replace','drop'))
    parser.add_argument('--rotation-mode', required=True, choices=('parent','ingredient'))
    args = parser.parse_args()
    print(json.dumps(build_catalog(args.source,args.output,args.stores_from,
        rice_mode=args.rice_mode,rotation_mode=args.rotation_mode),ensure_ascii=False))


if __name__ == '__main__':
    main()

"""Initialize catalog tables from a shared SQLite database, never an Excel/JSON file."""
import sqlite3
from pathlib import Path
from backend.ingredient_catalog import normalize_ingredients

SEED_DATABASE = Path(__file__).parent / 'data/catalog.sqlite3'

# Pantry seasonings are used in written instructions, not planned as groceries.
# Aromatics (onion, garlic, ginger, chilli, herbs) remain recipe ingredients.
SEASONING_NAMES = {
    'nước mắm', 'tiêu', 'dầu ăn', 'gia vị', 'đường', 'mật ong',
    'nước tương', 'hạt nêm', 'nước màu kho cá', 'dầu hào', 'gia vị nêm', 'muối',
}


def _ingredient_columns(db):
    columns={r['name'] for r in db.execute('PRAGMA table_info(dishes)')}
    for column in ('main_ingredients','secondary_ingredients'):
        if column not in columns:
            db.execute(f"ALTER TABLE dishes ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
    if 'main_ingredient' in columns:
        db.execute('ALTER TABLE dishes DROP COLUMN main_ingredient')


def compact_recipe_schema(db):
    """Keep recipe facts; remove import labels and derive stock totals on demand."""
    for event in ('insert','delete','update'):
        db.execute(f'DROP TRIGGER IF EXISTS recipe_ingredients_{event}_sync')
    db.execute('DROP VIEW IF EXISTS recipe_details')
    columns={r['name'] for r in db.execute('PRAGMA table_info(recipe_ingredients)')}
    for column in ('quantity_text','quantity_source','stock_source'):
        if column in columns:
            db.execute(f'ALTER TABLE recipe_ingredients DROP COLUMN {column}')
    if 'source_name' in columns:
        db.execute('ALTER TABLE recipe_ingredients RENAME COLUMN source_name TO name')
    kind=db.execute("SELECT type FROM sqlite_master WHERE name='dish_ingredients'").fetchone()
    if kind and kind[0]=='table':
        old={(r['dish_id'],r['ingredient_id']):r['quantity'] for r in db.execute('SELECT * FROM dish_ingredients')}
        derived={(r[0],r[1]):r[2] for r in db.execute('SELECT dish_id,ingredient_id,SUM(stock_quantity) FROM recipe_ingredients GROUP BY dish_id,ingredient_id')}
        if old != derived:
            raise ValueError('Nhu cầu nguyên liệu chưa khớp công thức; cần đối chiếu trước khi thu gọn.')
        db.execute('DROP TABLE dish_ingredients')
    db.execute('''CREATE VIEW IF NOT EXISTS dish_ingredients AS
        SELECT dish_id,ingredient_id,SUM(stock_quantity) AS quantity
        FROM recipe_ingredients GROUP BY dish_id,ingredient_id''')


def organize_recipes(db):
    """Keep two readable columns and stock needs synchronized with recipe rows."""
    _ingredient_columns(db)
    compact_recipe_schema(db)
    normalize_ingredients(db)
    summaries=[]
    for column,role in (('main_ingredients','main'),('secondary_ingredients','secondary')):
        summaries.append(f"""{column}=COALESCE((SELECT group_concat(item, '; ') FROM (
            SELECT name || ': ' || printf('%g',quantity) || ' ' || unit AS item
            FROM recipe_ingredients WHERE dish_id=dishes.id AND role='{role}'
            ORDER BY position)), '')""")
    update='UPDATE dishes SET '+','.join(summaries)
    # SQL edits through DB Browser use the same source of truth as the API.
    for event,affected in (
        ('INSERT','NEW.dish_id'),('DELETE','OLD.dish_id'),
        ('UPDATE','OLD.dish_id,NEW.dish_id'),
    ):
        db.execute(f'''CREATE TRIGGER IF NOT EXISTS recipe_ingredients_{event.lower()}_sync
            AFTER {event} ON recipe_ingredients BEGIN
              {update} WHERE id IN ({affected});
            END''')
    removed=[r['id'] for r in db.execute('SELECT id,name FROM ingredients')
             if r['name'].strip().casefold() in SEASONING_NAMES]
    if removed:
        marks=','.join('?' for _ in removed)
        db.execute(f'DELETE FROM recipe_ingredients WHERE ingredient_id IN ({marks})',removed)
        # Never destroy an existing inventory lot or purchase record to clean a catalog.
        tables={r['name'] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        guards=''.join(f' AND NOT EXISTS(SELECT 1 FROM {table} WHERE ingredient_id=ingredients.id)'
                       for table in ('inventory_lots','purchase_items') if table in tables)
        db.execute(f'DELETE FROM ingredients WHERE id IN ({marks})'+guards,removed)
    db.execute(update)
    if db.execute('PRAGMA foreign_key_check').fetchall():
        raise ValueError('Invalid references after organizing recipe ingredients.')


def initialize_recipes(db):
    columns = {r['name'] for r in db.execute('PRAGMA table_info(ingredients)')}
    if 'price_known' not in columns:
        db.execute('ALTER TABLE ingredients ADD COLUMN price_known INTEGER NOT NULL DEFAULT 1')
    if 'food_group' not in columns:
        db.execute("ALTER TABLE ingredients ADD COLUMN food_group TEXT NOT NULL DEFAULT 'other'")
    for name, definition in (
        ('parent_group', "TEXT NOT NULL DEFAULT ''"),
        ('portion_mass_grams_per_unit', 'REAL'),
        ('preservation_group', "TEXT NOT NULL DEFAULT ''"),
    ):
        if name not in columns:
            db.execute(f'ALTER TABLE ingredients ADD COLUMN {name} {definition}')
    db.execute('CREATE TABLE IF NOT EXISTS catalog_metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL)')
    from backend.store_catalog import ensure_store_catalog_schema
    ensure_store_catalog_schema(db)
    # Remove retired research metadata; references are documented in README.
    for table, fields in {
        'ingredients': ('price_source','price_checked_at','price_note','storage_note'),
        'dishes': ('recipe_source','recipe_checked_at','recipe_note')
    }.items():
        existing={row['name'] for row in db.execute(f'PRAGMA table_info({table})')}
        for name in fields:
            if name in existing:db.execute(f'ALTER TABLE {table} DROP COLUMN {name}')
    db.executescript('''
        CREATE TABLE IF NOT EXISTS recipe_ingredients (
            dish_id INTEGER NOT NULL REFERENCES dishes(id),
            ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
            position INTEGER NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('main','secondary')),
            name TEXT NOT NULL,
            quantity REAL NOT NULL CHECK(quantity>0),
            unit TEXT NOT NULL,
            stock_quantity REAL NOT NULL CHECK(stock_quantity>0),
            PRIMARY KEY(dish_id,position));
        DROP TABLE IF EXISTS dish_sources;
        DROP TABLE IF EXISTS catalog_imports;
    ''')
    if db.execute('SELECT 1 FROM dishes LIMIT 1').fetchone():
        organize_recipes(db)
        return
    _ingredient_columns(db)
    source = sqlite3.connect(SEED_DATABASE.resolve().as_uri() + '?mode=ro', uri=True)
    try:
        source_tables = {r[0] for r in source.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        for table in ('store_chains','ingredients','dishes','stores','chain_ingredients','store_items','recipe_ingredients','catalog_metadata'):
            if table not in source_tables:
                continue
            cursor=source.execute(f'SELECT * FROM {table}')
            columns=[description[0] for description in cursor.description]
            rows=cursor.fetchall()
            if table=='recipe_ingredients':
                keep=[i for i,c in enumerate(columns) if c not in ('quantity_text','quantity_source','stock_source')]
                columns=[('name' if columns[i]=='source_name' else columns[i]) for i in keep]
                rows=[tuple(row[i] for i in keep) for row in rows]
            if table=='dishes' and 'main_ingredient' in columns:
                index=columns.index('main_ingredient')
                columns.pop(index)
                rows=[row[:index]+row[index+1:] for row in rows]
            db.executemany(f"INSERT INTO {table} ({','.join(columns)}) VALUES ({','.join('?' for _ in columns)})",rows)
        organize_recipes(db)
        if db.execute('PRAGMA foreign_key_check').fetchall():
            raise ValueError('Invalid catalog references.')
    finally:
        source.close()

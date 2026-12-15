"""Transactional migration of catalog identifiers, preserving user references."""
import json
import sqlite3
from pathlib import Path


def numeric_catalog_ids(path):
    db=sqlite3.connect(str(path))
    db.row_factory=sqlite3.Row
    try:
        info=db.execute('PRAGMA table_info(dishes)').fetchall()
        if not info or next(r['type'] for r in info if r['name']=='id')=='INTEGER':return
        # A private backup is created before changing any schema or data.
        backup=Path(str(path)+'.before-numeric-ids.bak')
        if not backup.exists():
            target=sqlite3.connect(str(backup))
            try:db.backup(target)
            finally:target.close()
        db.execute('PRAGMA foreign_keys=OFF')
        db.execute('BEGIN IMMEDIATE')
        maps={t:{r[0]:i for i,r in enumerate(db.execute(f'SELECT id FROM {t} ORDER BY rowid'),1)} for t in ('dishes','ingredients')}
        tables=('ingredients','dishes','dish_ingredients','favorites','plan_meals','inventory_lots','purchase_items')
        definitions={t:db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name=?",(t,)).fetchone()[0] for t in tables}
        rows={t:[dict(r) for r in db.execute(f'SELECT * FROM {t}')] for t in tables}
        for t in tables:db.execute(f'DROP TABLE {t}')
        for t in tables:
            sql=definitions[t]
            if t in maps:sql=sql.replace('id TEXT PRIMARY KEY','id INTEGER PRIMARY KEY AUTOINCREMENT,code TEXT NOT NULL UNIQUE')
            sql=sql.replace('dish_id TEXT','dish_id INTEGER').replace('ingredient_id TEXT','ingredient_id INTEGER')
            db.execute(sql)
            for row in rows[t]:
                if t in maps:row['code']=row['id'];row['id']=maps[t][row['id']]
                for col,source in (('dish_id','dishes'),('ingredient_id','ingredients')):
                    if col in row:row[col]=maps[source][row[col]]
                cols=list(row)
                db.execute(f"INSERT INTO {t} ({','.join(cols)}) VALUES ({','.join('?' for _ in cols)})",list(row.values()))
        for row in db.execute('SELECT id,excluded_json FROM plans').fetchall():
            value=[str(maps['ingredients'][k]) for k in json.loads(row['excluded_json'])]
            db.execute('UPDATE plans SET excluded_json=? WHERE id=?',(json.dumps(value),row['id']))
        for row in db.execute('SELECT id,dish_ids_json FROM purchases').fetchall():
            value=[maps['dishes'][k] for k in json.loads(row['dish_ids_json'])]
            db.execute('UPDATE purchases SET dish_ids_json=? WHERE id=?',(json.dumps(value),row['id']))
        db.execute('UPDATE account_settings SET version=version+1')
        if db.execute('PRAGMA foreign_key_check').fetchall():raise ValueError('Invalid catalog references after migration')
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:db.close()


def simplify_dishes(path):
    """Drop retired dish metadata without changing IDs or recipe references."""
    db=sqlite3.connect(str(path))
    try:
        columns={r[1] for r in db.execute('PRAGMA table_info(dishes)')}
        with db:
            for column in ('tag','time','meal','category'):
                if column in columns:
                    db.execute(f'ALTER TABLE dishes DROP COLUMN {column}')
            if db.execute('PRAGMA foreign_key_check').fetchall():
                raise ValueError('Invalid references after simplifying dishes.')
    finally:
        db.close()


def remove_dish_code(path):
    """Rebuild the table because SQLite cannot DROP a UNIQUE column directly."""
    db=sqlite3.connect(str(path))
    try:
        columns=[r[1] for r in db.execute('PRAGMA table_info(dishes)')]
        if 'code' not in columns:
            return
        db.execute('PRAGMA foreign_keys=OFF')
        db.execute('BEGIN IMMEDIATE')
        sequence=db.execute("SELECT seq FROM sqlite_sequence WHERE name='dishes'").fetchone()
        db.execute('DROP VIEW IF EXISTS recipe_details')
        for event in ('insert','update','delete'):
            db.execute(f'DROP TRIGGER IF EXISTS recipe_ingredients_{event}_sync')
        db.execute('''CREATE TABLE dishes_without_code (
            id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,
            main_ingredient TEXT,cost INTEGER NOT NULL,image TEXT,recipe TEXT,description TEXT)''')
        keep='id,name,main_ingredient,cost,image,recipe,description'
        source=keep if 'main_ingredient' in columns else keep.replace('main_ingredient','NULL')
        db.execute(f'INSERT INTO dishes_without_code ({keep}) SELECT {source} FROM dishes')
        db.execute('DROP TABLE dishes')
        db.execute('ALTER TABLE dishes_without_code RENAME TO dishes')
        if sequence:
            db.execute("UPDATE sqlite_sequence SET seq=MAX(seq,?) WHERE name='dishes'",(sequence[0],))
        if db.execute('PRAGMA foreign_key_check').fetchall():
            raise ValueError('Invalid dish references after removing code.')
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def remove_ingredient_code(path):
    """Keep ingredient IDs and all quantities while removing the retired UNIQUE code."""
    db=sqlite3.connect(str(path))
    try:
        columns=[r[1] for r in db.execute('PRAGMA table_info(ingredients)')]
        if 'code' not in columns:
            return
        db.execute('PRAGMA foreign_keys=OFF')
        db.execute('BEGIN IMMEDIATE')
        sequence=db.execute("SELECT seq FROM sqlite_sequence WHERE name='ingredients'").fetchone()
        db.execute('DROP VIEW IF EXISTS recipe_details')
        db.execute('''CREATE TABLE ingredients_without_code (
            id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,unit TEXT NOT NULL,
            pack REAL NOT NULL CHECK(pack>0),price INTEGER NOT NULL CHECK(price>=0),
            life INTEGER NOT NULL,price_known INTEGER NOT NULL DEFAULT 1,
            food_group TEXT NOT NULL DEFAULT 'other')''')
        keep='id,name,unit,pack,price,life,price_known,food_group'
        db.execute(f'INSERT INTO ingredients_without_code ({keep}) SELECT {keep} FROM ingredients')
        db.execute('DROP TABLE ingredients')
        db.execute('ALTER TABLE ingredients_without_code RENAME TO ingredients')
        if sequence:
            db.execute("UPDATE sqlite_sequence SET seq=MAX(seq,?) WHERE name='ingredients'",(sequence[0],))
        if db.execute('PRAGMA foreign_key_check').fetchall():
            raise ValueError('Invalid ingredient references after removing code.')
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

def upgrade_stores_schema(path):
    """Add store location fields without removing existing shops or legacy fields.

    Old databases keep their store catalog; importing new shops is explicit.
    Coordinates and update times remain unknown until supplied by an import.
    Application initialization creates store_items and its view separately.
    """
    db = sqlite3.connect(str(path))
    try:
        columns = {r[1] for r in db.execute('PRAGMA table_info(stores)')}
        if not columns:
            return
        db.execute('BEGIN IMMEDIATE')
        for name, definition in (
            ('address', "TEXT NOT NULL DEFAULT ''"),
            ('latitude', 'REAL'),
            ('longitude', 'REAL'),
            ('map_url', "TEXT NOT NULL DEFAULT ''"),
            ('updated_at', "TEXT NOT NULL DEFAULT ''"),
        ):
            if name not in columns:
                db.execute(f'ALTER TABLE stores ADD COLUMN {name} {definition}')
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

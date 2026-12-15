"""Merge legacy ingredient identities without changing recipe portion labels."""
import json


# old ID, canonical ID, stock-unit multiplier, expected old name, expected target name.
# Count-to-weight estimates are documented in README; no import-tracking data is stored.
MERGES = (
    (27,8,1,'Đậu hũ trắng','Đậu hũ'),
    (31,8,2,'Đậu hũ','Đậu hũ'),
    (30,21,2,'Ớt','Ớt'),
    (41,77,600,'Dứa','Dứa'),
    (74,60,10,'Đậu bắp','Đậu bắp'),
    (80,54,120,'Khổ qua (mướp đắng)','Khổ qua'),
    (84,55,120,'Mướp hương','Mướp hương'),
)


def normalize_ingredients(db):
    """Run within the caller's transaction; subsequent calls make no data changes."""
    tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    changed=False
    for old,target,factor,old_name,target_name in MERGES:
        source=db.execute('SELECT * FROM ingredients WHERE id=?',(old,)).fetchone()
        if source is None or source['name']!=old_name:
            continue
        canonical=db.execute('SELECT * FROM ingredients WHERE id=?',(target,)).fetchone()
        if canonical is None or canonical['name']!=target_name:
            raise ValueError('Không tìm thấy nguyên liệu chuẩn để gộp.')
        expected_units={27:('miếng','miếng'),31:('miếng lớn','miếng'),
                        30:('quả','g'),41:('quả','g'),74:('quả','g'),
                        80:('quả nhỏ','g'),84:('quả','g')}
        if (source['unit'],canonical['unit']) != expected_units[old]:
            raise ValueError('Cần kiểm tra đơn vị trước khi quy đổi nguyên liệu.')
        db.execute('UPDATE recipe_ingredients SET ingredient_id=?,stock_quantity=stock_quantity*? WHERE ingredient_id=?',
                   (target,factor,old))
        if 'inventory_lots' in tables:
            db.execute('UPDATE inventory_lots SET ingredient_id=?,quantity=quantity*? WHERE ingredient_id=?',
                       (target,factor,old))
        if 'purchase_items' in tables:
            for row in db.execute('SELECT purchase_id,quantity FROM purchase_items WHERE ingredient_id=?',(old,)).fetchall():
                db.execute('''INSERT INTO purchase_items(purchase_id,ingredient_id,quantity) VALUES(?,?,?)
                    ON CONFLICT(purchase_id,ingredient_id) DO UPDATE SET quantity=quantity+excluded.quantity''',
                    (row['purchase_id'],target,row['quantity']*factor))
            db.execute('DELETE FROM purchase_items WHERE ingredient_id=?',(old,))
        if 'plans' in tables:
            columns={r[1] for r in db.execute('PRAGMA table_info(plans)')}
            for column in ('excluded_json','allergies_json'):
                if column not in columns:continue
                for row in db.execute(f'SELECT id,{column} FROM plans').fetchall():
                    values=json.loads(row[column])
                    if str(old) not in {str(value) for value in values}:continue
                    updated=list(dict.fromkeys(str(target) if str(value)==str(old) else str(value) for value in values))
                    db.execute(f'UPDATE plans SET {column}=? WHERE id=?',(json.dumps(updated),row['id']))
        db.execute('DELETE FROM ingredients WHERE id=?',(old,))
        changed=True
    if changed and 'account_settings' in tables:
        db.execute('UPDATE account_settings SET version=version+1')
    db.execute('CREATE UNIQUE INDEX IF NOT EXISTS unique_ingredient_name ON ingredients(trim(name) COLLATE NOCASE)')
    if db.execute('PRAGMA foreign_key_check').fetchall():
        raise ValueError('Liên kết nguyên liệu không hợp lệ sau khi gộp.')

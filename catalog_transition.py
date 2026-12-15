"""Explicit, backed-up replacement of the catalog and approved business reset.

This module is a maintenance command, never a startup migration. Authentication,
shop identities, account settings, residence, login visits and chat are retained.
"""
import argparse
import hashlib
import json
import sqlite3
from contextlib import closing
from pathlib import Path

from backend.catalog_import import initialize_recipes, organize_recipes


CATALOG_TABLES = ('ingredients', 'dishes', 'recipe_ingredients', 'chain_ingredients', 'store_items', 'catalog_metadata')


def backup_sqlite(source, destination):
    source, destination = Path(source).resolve(), Path(destination).resolve()
    if source == destination or destination.exists():
        raise ValueError('Bản sao lưu phải là file mới, khác nguồn.')
    destination.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(source.as_uri() + '?mode=ro', uri=True)) as src:
        with closing(sqlite3.connect(destination)) as dst:
            src.backup(dst)
            if dst.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
                raise ValueError('Bản sao SQLite không toàn vẹn.')


def _restore(source, destination):
    with closing(sqlite3.connect(Path(source).resolve().as_uri() + '?mode=ro', uri=True)) as src:
        with closing(sqlite3.connect(destination, timeout=10)) as dst:
            src.backup(dst)


def _hash(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def _checks(db):
    if db.execute('PRAGMA integrity_check').fetchone()[0] != 'ok' or db.execute('PRAGMA foreign_key_check').fetchall():
        raise ValueError('Database không đạt integrity_check/foreign_key_check.')


def _reset_order(db):
    tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")}
    references = {name: {row[2] for row in db.execute('PRAGMA foreign_key_list("' + name + '")')} for name in tables}
    selected = {'plans', 'ingredients', 'dishes', 'catalog_metadata'} & tables
    while True:
        additions = {name for name, parents in references.items() if parents & selected}
        if additions <= selected:
            break
        selected |= additions
    order = []
    while selected:
        children = set().union(*(references[name] & selected for name in selected))
        ready = selected - children
        if not ready:
            raise ValueError('Có chu trình FK; cần xem lại trước khi xóa dữ liệu.')
        order.extend(sorted(ready))
        selected -= ready
    return order


def prepare_reset(old_application, new_catalog, destination):
    """Build a reviewable candidate on a copy; returns only table counts."""
    backup_sqlite(old_application, destination)
    with closing(sqlite3.connect(destination)) as db:
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA foreign_keys=ON')
        initialize_recipes(db)
        db.commit()
        db.execute('BEGIN IMMEDIATE')
        removed = {}
        for table in _reset_order(db):
            removed[table] = db.execute(f'SELECT COUNT(*) FROM "{table}"').fetchone()[0]
            db.execute(f'DELETE FROM "{table}"')
        with closing(sqlite3.connect(Path(new_catalog).resolve().as_uri() + '?mode=ro', uri=True)) as src:
            source_tables = {row[0] for row in src.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            if 'store_chains' in source_tables:
                db.executemany('''INSERT INTO store_chains(id,name) VALUES(?,?)
                    ON CONFLICT(id) DO UPDATE SET name=excluded.name''',src.execute('SELECT id,name FROM store_chains').fetchall())
                db.executemany('UPDATE stores SET chain_id=? WHERE id=?',
                               src.execute('SELECT chain_id,id FROM stores').fetchall())
            for table in CATALOG_TABLES:
                if table not in source_tables:
                    continue
                cursor = src.execute(f'SELECT * FROM "{table}"')
                columns = [column[0] for column in cursor.description]
                db.executemany(f"INSERT INTO {table}({','.join(columns)}) VALUES({','.join('?' for _ in columns)})",cursor.fetchall())
        db.execute('UPDATE account_settings SET version=version+1,read_notifications=0')
        organize_recipes(db)
        _checks(db)
        db.commit()
        if db.execute('SELECT COUNT(*) FROM plans').fetchone()[0]:
            raise ValueError('Chưa xóa hết kế hoạch theo lựa chọn đã duyệt.')
        return removed


def replace_catalog(application, seed, replacement, backup_dir, *, clear_business_data=False):
    if not clear_business_data:
        raise ValueError('Phải xác nhận rõ clear_business_data trước khi chuyển dữ liệu.')
    application, seed, replacement = map(lambda p: Path(p).resolve(), (application, seed, replacement))
    backup_dir = Path(backup_dir).resolve()
    if len({application, seed, replacement}) != 3:
        raise ValueError('Ba đường dẫn database phải khác nhau.')
    with closing(sqlite3.connect(application.as_uri() + '?mode=ro', uri=True)) as db:
        if db.execute("SELECT 1 FROM sqlite_master WHERE name='catalog_metadata'").fetchone():
            version = db.execute("SELECT value FROM catalog_metadata WHERE key='version'").fetchone()
            if version and json.loads(version[0]) == 'specific-v1':
                raise ValueError('Đã chuyển danh mục; không tự xóa dữ liệu mới lần nữa.')
    backup_dir.mkdir(parents=True, exist_ok=False)
    originals = {'application':_hash(application),'seed':_hash(seed)}
    app_backup, seed_backup = backup_dir/'application.before.sqlite3', backup_dir/'catalog.before.sqlite3'
    backup_sqlite(application, app_backup)
    backup_sqlite(seed, seed_backup)
    candidate = backup_dir/'application.prepared.sqlite3'
    removed = prepare_reset(app_backup, replacement, candidate)
    with closing(sqlite3.connect(replacement.as_uri()+'?mode=ro',uri=True)) as new:
        _checks(new)
        store_columns = 'id,name,address,latitude,longitude,map_url,updated_at'
        stores_new = new.execute('SELECT '+store_columns+' FROM stores ORDER BY id').fetchall()
        counts = {table:new.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0] for table in ('ingredients','dishes','store_items')}
        model = new.execute("SELECT value FROM catalog_metadata WHERE key='storeCatalogModel'").fetchone()
        if model is not None:
            from backend.store_catalog import MODEL, validate_chain_catalog
            if json.loads(model[0]) != MODEL:
                raise ValueError('Mô hình danh mục cửa hàng chưa được hỗ trợ.')
            validate_chain_catalog(new)
        else:
            # The pre-chain layout supplies each ingredient at two stores.
            supplies = new.execute('SELECT ingredient_id,COUNT(*) FROM store_items GROUP BY ingredient_id').fetchall()
            if len(supplies) != counts['ingredients'] or any(count != 2 for _,count in supplies):
                raise ValueError('Danh mục cũ thiếu nguồn hàng theo mô hình hai nơi bán.')
    with closing(sqlite3.connect(application.as_uri()+'?mode=ro',uri=True)) as old:
        if old.execute('SELECT '+store_columns+' FROM stores ORDER BY id').fetchall() != stores_new:
            raise ValueError('Thông tin cửa hàng thay đổi; dừng chuyển dữ liệu.')
    if counts['ingredients'] != 85 or counts['dishes'] != 250:
        raise ValueError('Bộ thay thế không đúng số lượng đã duyệt: '+str(counts))
    if originals != {'application':_hash(application),'seed':_hash(seed)}:
        raise ValueError('Database gốc đã thay đổi trong lúc chuẩn bị; cần kiểm tra lại.')
    completed = []
    try:
        _restore(candidate, application)
        completed.append((app_backup,application))
        _restore(replacement, seed)
        completed.append((seed_backup,seed))
        for path in (application,seed):
            with closing(sqlite3.connect(path.as_uri()+'?mode=ro',uri=True)) as db:
                _checks(db)
    except Exception:
        for source, target in reversed(completed):
            _restore(source,target)
        raise
    report = dict(removed=removed,newCatalog=counts,backupDir=str(backup_dir),
                  preserved=['auth database','account settings','shops','residence','chat','login visits'])
    (backup_dir/'transition-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--application',required=True,type=Path)
    parser.add_argument('--seed',required=True,type=Path)
    parser.add_argument('--replacement',required=True,type=Path)
    parser.add_argument('--backup-dir',required=True,type=Path)
    parser.add_argument('--clear-business-data',action='store_true')
    args = parser.parse_args()
    print(json.dumps(replace_catalog(args.application,args.seed,args.replacement,args.backup_dir,
        clear_business_data=args.clear_business_data),ensure_ascii=False))


if __name__ == '__main__':
    main()

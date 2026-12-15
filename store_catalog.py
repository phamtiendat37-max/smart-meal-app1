"""Shared chain assortment and branch-specific demo offers.

Schema initialization is additive. Rebuilding offers is an explicit maintenance
operation: never call it during application startup or use it to reset accounts.
"""
import json
import re
import hashlib
import sqlite3
import time
from contextlib import closing
from fractions import Fraction
from pathlib import Path


MODEL = 'chain-shared-v1'
PACKAGING_MODEL = 'chain-shared-pack-v1'
BRANCH_EXPANSION_MODEL = 'verified-branches-v1'
CHAIN_NAMES = {'bhx': 'Bách Hóa Xanh', 'winmart': 'WinMart+', 'coopmart': 'Co.opmart'}
ORIGINAL_BRANCH_IDS = frozenset({'ST01', 'ST02', 'ST03', 'ST04', 'ST05'})
NEW_BRANCHES = {
    'ST06': dict(source_store_id='ST05', chain_id='winmart', name='WinMart+ — 331C Trần Hưng Đạo',
                 address='331C Trần Hưng Đạo, phường Cầu Ông Lãnh, TP.HCM', latitude=10.7617002, longitude=106.6901393),
    'ST07': dict(source_store_id='ST05', chain_id='winmart', name='WinMart+ — 37 Hồ Hảo Hớn',
                 address='37 Hồ Hảo Hớn, phường Cầu Ông Lãnh, TP.HCM', latitude=10.761201, longitude=106.692315),
    'ST08': dict(source_store_id='ST04', chain_id='coopmart', name='Co.opmart Hùng Vương',
                 address='96 Hùng Vương, phường An Đông, TP.HCM', latitude=10.7595226, longitude=106.6714696),
    'ST09': dict(source_store_id='ST04', chain_id='coopmart', name='Co.opmart Lý Thường Kiệt',
                 address='497 Hòa Hảo, phường Diên Hồng, TP.HCM', latitude=10.7598125, longitude=106.6614522),
    'ST10': dict(source_store_id='ST01', chain_id='bhx', name='Bách Hóa Xanh — 10–12 Nhiêu Tâm',
                 address='10–12 Nhiêu Tâm, phường An Đông, TP.HCM', latitude=10.7521134, longitude=106.676099),
}
for _branch in NEW_BRANCHES.values():
    _branch['map_url'] = ('https://www.google.com/maps/search/?api=1&query='
                          f"{_branch['latitude']},{_branch['longitude']}")
    _branch['updated_at'] = '2026-12-09T00:00:00Z'
BRANCH_CHAINS = {'ST01': 'bhx', 'ST02': 'bhx', 'ST03': 'bhx', 'ST04': 'coopmart', 'ST05': 'winmart',
                 **{ident: branch['chain_id'] for ident, branch in NEW_BRANCHES.items()}}
# Fictional differences between chains, not assertions about actual retailers.
# All other 73 ingredients are shared. Each chain has 73 + 4 = 77 items.
SPECIALTIES = {
    'bhx': {'Lòng gà', 'Chân giò heo', 'Cà pháo muối chua', 'Mẻ'},
    'winmart': {'Trứng vịt bắc thảo', 'Đậu hũ trứng', 'Kim chi cải thảo', 'Tôm sú'},
    'coopmart': {'Sườn bò', 'Tôm càng xanh', 'Sò điệp', 'Ức vịt'},
}
BRANCH_PRICE_FACTORS = {'ST01': 1.0, 'ST02': .99, 'ST03': 1.02, 'ST04': .98, 'ST05': 1.06,
                        'ST06': 1.06, 'ST07': 1.06, 'ST08': .98, 'ST09': .98, 'ST10': 1.0}
LARGE_PACK_CHAINS = {'coopmart'}


def _chain_package(item, chain):
    pack = item['pack']
    if chain in LARGE_PACK_CHAINS:
        pack = pack * 1.5 if item['unit'] == 'g' else pack + (4 if item['food_group'] == 'egg' else 1)
    return pack, item['unit']


def branch_chains(store_ids):
    """Resolve approved supermarket branches, allowing known independent stalls."""
    from backend.retail_catalog import RETAIL_STALL_IDS
    identities = set(store_ids)
    if not ORIGINAL_BRANCH_IDS <= identities or not identities <= set(BRANCH_CHAINS) | RETAIL_STALL_IDS:
        raise ValueError('Danh mục cần giữ năm chi nhánh gốc và chỉ thêm các chi nhánh đã duyệt.')
    return {ident: BRANCH_CHAINS[ident] for ident in sorted(identities & set(BRANCH_CHAINS))}


def _schema(value):
    if not re.fullmatch(r'[A-Za-z_][A-Za-z_0-9]*', value):
        raise ValueError('Tên schema không hợp lệ.')
    return value


def ensure_store_catalog_schema(db, schema='main'):
    schema = _schema(schema)
    db.execute(f'CREATE TABLE IF NOT EXISTS {schema}.store_chains(id TEXT PRIMARY KEY,name TEXT NOT NULL)')
    db.execute(f'''CREATE TABLE IF NOT EXISTS {schema}.chain_ingredients(
        chain_id TEXT NOT NULL REFERENCES store_chains(id),
        ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
        PRIMARY KEY(chain_id,ingredient_id))''')
    columns = {row[1] for row in db.execute(f'PRAGMA {schema}.table_info(stores)')}
    if 'chain_id' not in columns:
        db.execute(f'ALTER TABLE {schema}.stores ADD COLUMN chain_id TEXT REFERENCES store_chains(id)')
    columns = {row[1] for row in db.execute(f'PRAGMA {schema}.table_info(store_items)')}
    if 'available' not in columns:
        db.execute(f'ALTER TABLE {schema}.store_items ADD COLUMN available INTEGER NOT NULL DEFAULT 1 CHECK(available IN (0,1))')
    additions = {
        'sale_mode': "TEXT NOT NULL DEFAULT 'package' CHECK(sale_mode IN ('package','weight','piece'))",
        'min_qty': 'REAL NOT NULL DEFAULT 0 CHECK(min_qty>=0)',
        'step_qty': 'REAL NOT NULL DEFAULT 0 CHECK(step_qty>=0)',
        'stock_unit_size': 'REAL NOT NULL DEFAULT 1 CHECK(stock_unit_size>0)',
    }
    for name, definition in additions.items():
        if name not in columns:
            db.execute(f'ALTER TABLE {schema}.store_items ADD COLUMN {name} {definition}')
    db.execute(f'CREATE TABLE IF NOT EXISTS {schema}.catalog_metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL)')
    db.execute(f'DROP VIEW IF EXISTS {schema}.store_catalog_view')
    db.execute(f'''CREATE VIEW {schema}.store_catalog_view AS
        SELECT s.id AS store_id,s.name AS store_name,s.longitude,s.latitude,
               si.ingredient_id,si.ingredient_name,si.package_qty,si.unit,si.price,si.updated_at,
               s.chain_id,c.name AS chain_name,si.available,
               si.sale_mode,si.min_qty,si.step_qty,si.stock_unit_size
        FROM stores s JOIN store_items si ON s.id=si.store_id
        LEFT JOIN store_chains c ON c.id=s.chain_id''')


def _rows(db, table, schema):
    order = 'store_id,ingredient_id' if table == 'store_items' else 'id'
    cursor = db.execute(f'SELECT * FROM {schema}.{table} ORDER BY {order}')
    columns = [column[0] for column in cursor.description]
    return [dict(zip(columns, row)) for row in cursor]


def rebuild_chain_catalog(db, schema='main'):
    """Replace only chain membership/current offers, keeping business records."""
    schema = _schema(schema)
    ensure_store_catalog_schema(db, schema)
    ingredients = _rows(db, 'ingredients', schema)
    stores = _rows(db, 'stores', schema)
    chains = branch_chains(store['id'] for store in stores)
    if len(ingredients) != 85:
        raise ValueError('Bộ mô phỏng cần 85 nguyên liệu.')
    specialty_names = set().union(*SPECIALTIES.values())
    if not specialty_names <= {item['name'] for item in ingredients}:
        raise ValueError('Thiếu nguyên liệu đặc trưng trong bộ danh mục.')
    db.executemany(f'''INSERT INTO {schema}.store_chains(id,name) VALUES(?,?)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name''', CHAIN_NAMES.items())
    db.execute(f'DELETE FROM {schema}.store_items')
    db.execute(f'DELETE FROM {schema}.chain_ingredients')
    by_chain = {}
    for chain, name in CHAIN_NAMES.items():
        items = [item for item in ingredients if item['name'] not in specialty_names or item['name'] in SPECIALTIES[chain]]
        by_chain[chain] = items
        db.executemany(f'INSERT INTO {schema}.chain_ingredients(chain_id,ingredient_id) VALUES(?,?)',
                       [(chain,item['id']) for item in items])
    for store in stores:
        ident = store['id']
        if ident not in chains:
            continue
        chain = chains[ident]
        db.execute(f'UPDATE {schema}.stores SET chain_id=? WHERE id=?', (chain,ident))
        for item in by_chain[chain]:
            pack, unit = _chain_package(item, chain)
            price = max(500, round(item['price'] * pack / item['pack'] * BRANCH_PRICE_FACTORS[ident] / 500) * 500)
            db.execute(f'''INSERT INTO {schema}.store_items
                (store_id,ingredient_id,ingredient_name,package_qty,unit,price,updated_at,available)
                VALUES(?,?,?,?,?,?,?,1)''',
                (ident,item['id'],item['name'],pack,unit,price,'2026-12-08T00:00:00Z'))
    values = {'storeCatalogModel': MODEL, 'storePackagingModel': PACKAGING_MODEL, 'simulatedPrices': True,
              'sharedChainIngredientCount': 73, 'chainIngredientCount': 77}
    if set(chains) == set(BRANCH_CHAINS):
        values['storeBranchModel'] = BRANCH_EXPANSION_MODEL
    else:
        db.execute(f"DELETE FROM {schema}.catalog_metadata WHERE key='storeBranchModel'")
    db.executemany(f'''INSERT INTO {schema}.catalog_metadata(key,value) VALUES(?,?)
        ON CONFLICT(key) DO UPDATE SET value=excluded.value''',
        [(key,json.dumps(value,ensure_ascii=False)) for key,value in values.items()])
    from backend.retail_catalog import RETAIL_STALL_IDS, rebuild_market_offers
    if {store['id'] for store in stores} & RETAIL_STALL_IDS:
        rebuild_market_offers(db, schema)
        from backend.retail_catalog import validate_retail_catalog
        return validate_retail_catalog(db, schema)
    return validate_chain_catalog(db, schema)


def standardize_chain_packages(db, schema='main'):
    """Unify each chain's packs without replacing offers or branch stock."""
    schema = _schema(schema)
    ingredients = {item['id']: item for item in _rows(db, 'ingredients', schema)}
    stores = {store['id']: store for store in _rows(db, 'stores', schema)}
    from backend.retail_catalog import RETAIL_STALL_IDS
    changed = 0
    for offer in _rows(db, 'store_items', schema):
        chain = stores[offer['store_id']]['chain_id']
        if offer['store_id'] in RETAIL_STALL_IDS:
            continue
        if chain not in CHAIN_NAMES:
            raise ValueError('Chi nhánh chưa được gắn với chuỗi hợp lệ.')
        pack, unit = _chain_package(ingredients[offer['ingredient_id']], chain)
        if offer['unit'] != unit:
            raise ValueError('Đơn vị hàng bán khác nguyên liệu; cần quy đổi trước khi đổi quy cách.')
        old_pack = Fraction(str(offer['package_qty']))
        if old_pack <= 0:
            raise ValueError('Quy cách hàng bán cũ không hợp lệ.')
        if old_pack == Fraction(str(pack)):
            continue
        price = max(0, round(Fraction(offer['price']) * Fraction(str(pack)) / old_pack / 500) * 500)
        if offer['price'] > 0:
            price = max(500, price)
        db.execute(f'''UPDATE {schema}.store_items SET package_qty=?,price=?,updated_at=?
            WHERE store_id=? AND ingredient_id=?''',
            (pack,price,'2026-12-09T00:00:00Z',offer['store_id'],offer['ingredient_id']))
        changed += 1
    db.execute(f'''INSERT INTO {schema}.catalog_metadata(key,value) VALUES(?,?)
        ON CONFLICT(key) DO UPDATE SET value=excluded.value''',
        ('storePackagingModel',json.dumps(PACKAGING_MODEL)))
    report = validate_chain_catalog(db, schema)
    return dict(report,changedOffers=changed)


def validate_chain_catalog(db, schema='main'):
    schema = _schema(schema)
    stores = _rows(db, 'stores', schema)
    chains = branch_chains(store['id'] for store in stores)
    if any(store['chain_id'] != chains[store['id']] for store in stores if store['id'] in chains):
        raise ValueError('Chi nhánh chưa được gắn với đúng chuỗi đã duyệt.')
    counts = dict(db.execute(f'SELECT store_id,COUNT(*) FROM {schema}.store_items GROUP BY store_id'))
    if {key:value for key,value in counts.items() if key in chains} != {key:77 for key in chains}:
        raise ValueError('Số mặt hàng mỗi chi nhánh không khớp danh mục chuỗi.')
    if db.execute(f'SELECT COUNT(*) FROM {schema}.ingredients').fetchone()[0] != 85:
        raise ValueError('Bộ mô phỏng cần đúng 85 nguyên liệu.')
    if dict(db.execute(f'SELECT chain_id,COUNT(*) FROM {schema}.chain_ingredients GROUP BY chain_id')) != {chain:77 for chain in CHAIN_NAMES}:
        raise ValueError('Danh mục nền mỗi chuỗi phải có 77 nguyên liệu.')
    for ident, chain in chains.items():
        actual = {row[0] for row in db.execute(f'SELECT ingredient_id FROM {schema}.store_items WHERE store_id=?',(ident,))}
        expected = {row[0] for row in db.execute(f'SELECT ingredient_id FROM {schema}.chain_ingredients WHERE chain_id=?',(chain,))}
        if actual != expected:
            raise ValueError('Danh mục chi nhánh khác danh mục nền của chuỗi.')
    offered = db.execute(f'SELECT COUNT(DISTINCT ingredient_id) FROM {schema}.store_items').fetchone()[0]
    if offered != 85:
        raise ValueError('Danh mục nền chưa có nguồn bán cho mọi nguyên liệu.')
    packaging = db.execute(f"SELECT value FROM {schema}.catalog_metadata WHERE key='storePackagingModel'").fetchone()
    if packaging and json.loads(packaging[0]) == PACKAGING_MODEL:
        mismatches = db.execute(f'''SELECT s.chain_id,si.ingredient_id
            FROM {schema}.store_items si JOIN {schema}.stores s ON s.id=si.store_id
            WHERE s.chain_id IS NOT NULL GROUP BY s.chain_id,si.ingredient_id
            HAVING COUNT(DISTINCT si.package_qty)>1 OR COUNT(DISTINCT si.unit)>1''').fetchall()
        if mismatches:
            raise ValueError('Các chi nhánh cùng chuỗi phải dùng chung quy cách bán.')
    if db.execute(f'PRAGMA {schema}.foreign_key_check').fetchall():
        raise ValueError('Liên kết chuỗi/cửa hàng không hợp lệ.')
    return dict(chains=3,stores=len(stores),ingredients=85,offers=sum(counts.values()),itemsPerStore=counts)


def invalidate_unpurchased_baskets(db):
    """Recheck accepted baskets; receipts and open/paused trips keep snapshots."""
    tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    changed = []
    if 'plan_cycles' in tables:
        rows = db.execute('''SELECT plan_id,cycle_start,cycle_end FROM plan_cycles c
            WHERE status='ready'
              AND NOT EXISTS(SELECT 1 FROM shopping_trips t WHERE t.plan_id=c.plan_id
                    AND t.cycle_start=c.cycle_start AND t.status IN ('open','paused'))
              AND NOT EXISTS(SELECT 1 FROM purchases p WHERE p.plan_id=c.plan_id
                    AND p.day<=c.cycle_start AND COALESCE(p.coverage_end,p.day)>=c.cycle_end)''').fetchall()
        for plan_id, start, end in rows:
            db.execute('''UPDATE plan_cycles SET status='needs_recheck',basket_version=basket_version+1,
                verified_at=NULL,estimated=NULL,proposal_id=NULL WHERE plan_id=? AND cycle_start=?''',(plan_id,start))
            raw = db.execute('SELECT confirmed_days_json FROM plans WHERE id=?',(plan_id,)).fetchone()
            confirmed = [day for day in json.loads(raw[0]) if not start <= day <= end]
            db.execute('UPDATE plans SET confirmed_days_json=? WHERE id=?',(json.dumps(confirmed),plan_id))
            changed.append(dict(planId=plan_id,start=start,end=end))
    if 'account_settings' in tables:
        db.execute('UPDATE account_settings SET version=version+1')
    return changed


def _preserved_state(db, schema='main'):
    """Hash business facts; only verification metadata may change in this step."""
    ignored = {'store_items','store_chains','chain_ingredients','catalog_metadata','stores'}
    mutable = {'account_settings': {'version'}, 'plans': {'confirmed_days_json'},
               'plan_cycles': {'status','basket_version','verified_at','estimated','proposal_id'}}
    result = {}
    tables = [row[0] for row in db.execute(f"SELECT name FROM {schema}.sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]
    for table in tables:
        if table in ignored:
            continue
        columns = [row[1] for row in db.execute(f'PRAGMA {schema}.table_info("{table}")') if row[1] not in mutable.get(table,set())]
        rows = db.execute(f'SELECT {",".join(columns)} FROM {schema}."{table}"').fetchall()
        payload = json.dumps(sorted(rows,key=repr),ensure_ascii=False,default=str).encode('utf-8')
        result[table] = (len(rows),hashlib.sha256(payload).hexdigest())
    result['storeIdentities'] = db.execute(f'SELECT id,name,address,latitude,longitude,map_url,updated_at FROM {schema}.stores ORDER BY id').fetchall()
    return result


def apply_chain_catalog(application, seed, backup_dir, *, suggestions=None):
    """Atomically update offers and stale proofs while preserving current plans."""
    from backend.catalog_transition import backup_sqlite
    application, seed, backup_dir = Path(application).resolve(), Path(seed).resolve(), Path(backup_dir).resolve()
    if application == seed:
        raise ValueError('Database nghiệp vụ và seed phải khác nhau.')
    with closing(sqlite3.connect(application,timeout=15)) as db:
        db.execute('PRAGMA foreign_keys=ON')
        db.execute('ATTACH DATABASE ? AS seed_catalog',(str(seed),))
        has_jobs = suggestions is not None and Path(suggestions).is_file()
        if has_jobs:
            db.execute('ATTACH DATABASE ? AS old_jobs',(str(Path(suggestions).resolve()),))
        db.execute('BEGIN IMMEDIATE')
        if has_jobs and db.execute("SELECT COUNT(*) FROM old_jobs.search_jobs WHERE status IN ('starting','running')").fetchone()[0]:
            raise ValueError('Còn yêu cầu đề xuất đang chạy; đợi hoặc dừng yêu cầu đó trước khi đổi danh mục.')
        def current_model(schema, key, value):
            row = db.execute(f'SELECT value FROM {schema}.catalog_metadata WHERE key=?',(key,)).fetchone()
            return row is not None and json.loads(row[0]) == value
        schemas = ('main','seed_catalog')
        if all(current_model(schema,'storeCatalogModel',MODEL)
               and current_model(schema,'storePackagingModel',PACKAGING_MODEL) for schema in schemas):
            return dict(alreadyApplied=True,main=validate_chain_catalog(db),seed=validate_chain_catalog(db,'seed_catalog'))
        backup_dir.mkdir(parents=True,exist_ok=False)
        backup_sqlite(application,backup_dir/'application.before.sqlite3')
        backup_sqlite(seed,backup_dir/'catalog.before.sqlite3')
        if has_jobs:
            backup_sqlite(suggestions,backup_dir/'suggestions.before.sqlite3')
        before = _preserved_state(db)
        reports = {}
        for schema in schemas:
            if current_model(schema,'storeCatalogModel',MODEL):
                reports[schema] = standardize_chain_packages(db,schema)
            else:
                reports[schema] = rebuild_chain_catalog(db,schema)
        main_report, seed_report = reports['main'], reports['seed_catalog']
        invalidated = invalidate_unpurchased_baskets(db)
        stale_jobs = 0
        if has_jobs:
            stale_jobs = db.execute("""UPDATE old_jobs.search_jobs SET applicability='stale',updated_at=?
                WHERE status IN ('feasible','infeasible','insufficient_data','incomplete') AND applicability<>'stale'""",(int(time.time()),)).rowcount
        if _preserved_state(db) != before:
            raise ValueError('Dữ liệu nghiệp vụ hoặc thông tin cửa hàng thay đổi ngoài phạm vi cho phép.')
        for schema in ('main','seed_catalog'):
            if db.execute(f'PRAGMA {schema}.integrity_check').fetchone()[0] != 'ok' or db.execute(f'PRAGMA {schema}.foreign_key_check').fetchall():
                raise ValueError('Database không đạt kiểm tra toàn vẹn.')
        db.commit()
    report = dict(main=main_report,seed=seed_report,recheckBaskets=len(invalidated),staleJobs=stale_jobs,
                  preservedBusinessData=True,backupDir=str(backup_dir))
    (backup_dir/'chain-transition-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    return report


def _branch_addition_plan(db, schema):
    """Check conflicts without changing an existing branch or its offers."""
    validate_chain_catalog(db, schema)
    for key, expected in (('storeCatalogModel',MODEL),('storePackagingModel',PACKAGING_MODEL)):
        row = db.execute(f'SELECT value FROM {schema}.catalog_metadata WHERE key=?',(key,)).fetchone()
        if row is None or json.loads(row[0]) != expected:
            raise ValueError('Cần danh mục và quy cách chung theo chuỗi trước khi thêm chi nhánh.')
    stores = {store['id']: store for store in _rows(db, 'stores', schema)}
    marker = db.execute(f"SELECT value FROM {schema}.catalog_metadata WHERE key='storeBranchModel'").fetchone()
    if marker is not None and json.loads(marker[0]) == BRANCH_EXPANSION_MODEL:
        from backend.retail_catalog import RETAIL_STALL_IDS
        if set(stores) - RETAIL_STALL_IDS != set(BRANCH_CHAINS):
            raise ValueError('Danh mục đã đánh dấu mở rộng nhưng thiếu chi nhánh; cần kiểm tra dữ liệu.')
        return None
    offers = {}
    for offer in _rows(db, 'store_items', schema):
        offers.setdefault(offer['store_id'], {})[offer['ingredient_id']] = offer
    missing = []
    for ident, branch in NEW_BRANCHES.items():
        if ident not in stores:
            missing.append(ident)
            continue
        if any(stores[ident].get(field) != value for field, value in branch.items() if field != 'source_store_id'):
            raise ValueError('Chi nhánh ' + ident + ' đã tồn tại với thông tin khác; không ghi đè.')
        source = offers[branch['source_store_id']]
        if any({key:value for key,value in offer.items() if key != 'store_id'} !=
               {key:value for key,value in source[ingredient].items() if key != 'store_id'}
               for ingredient,offer in offers[ident].items()):
            raise ValueError('Hàng bán của chi nhánh ' + ident + ' khác nguồn sao chép; không ghi đè.')
    return missing


def _existing_branch_rows(db, schema, store_ids):
    """Keep row identities and every existing branch/offer column unchanged."""
    identities = tuple(sorted(store_ids))
    placeholders = ','.join('?' for _ in identities)
    return {
        'stores': db.execute(f'''SELECT rowid,* FROM {schema}.stores WHERE id IN ({placeholders}) ORDER BY id''',identities).fetchall(),
        'offers': db.execute(f'''SELECT rowid,* FROM {schema}.store_items WHERE store_id IN ({placeholders})
            ORDER BY store_id,ingredient_id''',identities).fetchall(),
    }


def _append_verified_branches(db, schema, missing):
    store_fields = ('id','name','address','latitude','longitude','map_url','updated_at','chain_id')
    offer_fields = [row[1] for row in db.execute(f'PRAGMA {schema}.table_info(store_items)')]
    copied_fields = [field for field in offer_fields if field != 'store_id']
    for ident in missing:
        branch = NEW_BRANCHES[ident]
        db.execute(f'''INSERT INTO {schema}.stores({','.join(store_fields)}) VALUES(?,?,?,?,?,?,?,?)''',
                   [ident if field == 'id' else branch[field] for field in store_fields])
        db.execute(f'''INSERT INTO {schema}.store_items(store_id,{','.join(copied_fields)})
            SELECT ?,{','.join(copied_fields)} FROM {schema}.store_items WHERE store_id=?''',
            (ident,branch['source_store_id']))
    db.execute(f'''INSERT INTO {schema}.catalog_metadata(key,value) VALUES(?,?)
        ON CONFLICT(key) DO UPDATE SET value=excluded.value''',
        ('storeBranchModel',json.dumps(BRANCH_EXPANSION_MODEL)))
    return dict(validate_chain_catalog(db,schema),addedStores=list(missing))


def add_verified_branches(application, seed, backup_dir, *, suggestions=None):
    """Append the five verified branches; never rebuild current catalog offers.

    This explicit maintenance operation backs up the attached databases before
    writing and invalidates only unpurchased proofs. Repeating it is a no-op.
    """
    from backend.catalog_transition import backup_sqlite
    application, seed, backup_dir = Path(application).resolve(), Path(seed).resolve(), Path(backup_dir).resolve()
    jobs = Path(suggestions).resolve() if suggestions is not None else None
    sources = (application,seed) + ((jobs,) if jobs is not None else ())
    if len(set(sources)) != len(sources) or any(not path.is_file() for path in sources):
        raise ValueError('Các database nguồn phải tồn tại và có đường dẫn khác nhau.')
    schemas = ('main','seed_catalog')
    with closing(sqlite3.connect(application,timeout=15)) as db:
        db.execute('PRAGMA foreign_keys=ON')
        db.execute('ATTACH DATABASE ? AS seed_catalog',(str(seed),))
        if jobs is not None:
            db.execute('ATTACH DATABASE ? AS old_jobs',(str(jobs),))
        db.execute('BEGIN IMMEDIATE')
        if jobs is not None and db.execute("SELECT COUNT(*) FROM old_jobs.search_jobs WHERE status IN ('starting','running')").fetchone()[0]:
            raise ValueError('Còn yêu cầu đề xuất đang chạy; đợi hoặc dừng trước khi thêm cửa hàng.')
        plans = {schema:_branch_addition_plan(db,schema) for schema in schemas}
        if all(plan is None for plan in plans.values()):
            return dict(alreadyApplied=True,main=validate_chain_catalog(db),
                        seed=validate_chain_catalog(db,'seed_catalog'),recheckBaskets=0,staleJobs=0,
                        preservedBusinessData=True)
        backup_dir.mkdir(parents=True,exist_ok=False)
        backup_sqlite(application,backup_dir/'application.before.sqlite3')
        backup_sqlite(seed,backup_dir/'catalog.before.sqlite3')
        if jobs is not None:
            backup_sqlite(jobs,backup_dir/'suggestions.before.sqlite3')
        before_business = {}
        before_catalog = {}
        old_store_ids = {}
        for schema in schemas:
            before_business[schema] = _preserved_state(db,schema)
            before_business[schema].pop('storeIdentities')
            old_store_ids[schema] = tuple(row[0] for row in db.execute(f'SELECT id FROM {schema}.stores'))
            before_catalog[schema] = _existing_branch_rows(db,schema,old_store_ids[schema])
        reports = {schema:_append_verified_branches(db,schema,missing)
                   if missing is not None else dict(validate_chain_catalog(db,schema),addedStores=[])
                   for schema,missing in plans.items()}
        invalidated = invalidate_unpurchased_baskets(db) if plans['main'] is not None else []
        stale_jobs = 0
        if jobs is not None and plans['main'] is not None:
            stale_jobs = db.execute("""UPDATE old_jobs.search_jobs SET applicability='stale',updated_at=?
                WHERE status IN ('feasible','infeasible','insufficient_data','incomplete') AND applicability<>'stale'""",
                (int(time.time()),)).rowcount
        for schema in schemas:
            after_business = _preserved_state(db,schema)
            after_business.pop('storeIdentities')
            if after_business != before_business[schema] or _existing_branch_rows(db,schema,old_store_ids[schema]) != before_catalog[schema]:
                raise ValueError('Dữ liệu nghiệp vụ hoặc cửa hàng/hàng bán cũ thay đổi ngoài phạm vi thêm chi nhánh.')
        for schema in schemas + (('old_jobs',) if jobs is not None else ()):
            if db.execute(f'PRAGMA {schema}.integrity_check').fetchone()[0] != 'ok' or db.execute(f'PRAGMA {schema}.foreign_key_check').fetchall():
                raise ValueError('Database không đạt kiểm tra toàn vẹn sau khi thêm chi nhánh.')
        db.commit()
    report = dict(main=reports['main'],seed=reports['seed_catalog'],recheckBaskets=len(invalidated),
                  staleJobs=stale_jobs,preservedBusinessData=True,backupDir=str(backup_dir))
    (backup_dir/'branch-expansion-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    return report

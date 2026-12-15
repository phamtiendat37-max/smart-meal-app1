"""Explicit, backed-up addition of fictional sellers at real market locations.

Market addresses/pins are real approximate public locations; stall names,
assortments and prices are planning fixtures. No claim is made that the named
sellers exist. Recipe/stock units remain unchanged when a seller weighs produce.
"""
import json
import math
import sqlite3
import time
from contextlib import closing
from fractions import Fraction
from pathlib import Path


RETAIL_MODEL = 'market-stalls-v1'
RETAIL_STALL_IDS = frozenset(f'ST{index:02}' for index in range(11, 22))
ORIGIN = (10.7628356, 106.6824824)
MARKETS = {
    'bau_sen': dict(name='Chợ Bàu Sen', address='381 An Dương Vương, phường Chợ Quán, TP.HCM',
                    latitude=10.75812, longitude=106.67848,
                    source='https://timduongdi.xim.tv/tin-tuc/cho-bau-sen-381-an-duong-vuong-phuong-3-quan-5-tphcm-new72268.html'),
    'hoa_binh': dict(name='Chợ Hòa Bình', address='37 Bạch Vân, phường An Đông, TP.HCM',
                     latitude=10.75205, longitude=106.67565,
                     source='https://vovgiaothong.vn/newsaudio/cho-hoa-binh--noi-luu-giu-phan-hon-cho-lon-d54653.html'),
    'thai_binh': dict(name='Chợ Thái Bình', address='Đường Cống Quỳnh, phường Bến Thành, TP.HCM',
                      latitude=10.76676, longitude=106.68887,
                      source='https://tanitour.vn/cho-thai-binh-phuong-pham-ngu-lao/'),
    'ban_co': dict(name='Chợ Bàn Cờ', address='664 Nguyễn Đình Chiểu, phường Bàn Cờ, TP.HCM',
                   latitude=10.76857, longitude=106.68041,
                   source='https://dantri.com.vn/thoi-su/tu-vung-lom-chinh-tri-den-dien-mao-moi-sau-sap-nhap-cua-phuong-ban-co-20250704001147051.htm'),
}
MARKET_PIN_SOURCE = 'https://viz.hapri.org/hcmc-diorama/reading.html'
RETAIL_STALLS = {
    'ST11': dict(name='Sạp thịt Cô Ba', group='meat', market='bau_sen', premium=1000),
    'ST12': dict(name='Sạp thịt Chú Tư', group='meat', market='hoa_binh', premium=1500),
    'ST13': dict(name='Sạp thịt Dì Sáu', group='meat', market='thai_binh', premium=2000),
    'ST14': dict(name='Sạp thịt Anh Hùng', group='meat', market='ban_co', premium=1500),
    'ST15': dict(name='Hải sản Cô Năm', group='seafood', market='bau_sen', premium=1000),
    'ST16': dict(name='Hải sản Chú Bảy', group='seafood', market='hoa_binh', premium=1500),
    'ST17': dict(name='Hải sản Anh Hải', group='seafood', market='thai_binh', premium=2000),
    'ST18': dict(name='Hải sản Chị Thủy', group='seafood', market='ban_co', premium=1500),
    'ST19': dict(name='Rau củ & Trứng Cô Lan', group='produce_eggs', market='bau_sen', premium=1000),
    'ST20': dict(name='Rau củ & Trứng Dì Hoa', group='produce_eggs', market='hoa_binh', premium=1500),
    'ST21': dict(name='Rau củ & Trứng Chị Hạnh', group='produce_eggs', market='thai_binh', premium=2000),
}
# Curated IDs deliberately exclude packaged tofu, noodles, sauces and pickles.
# Chả lụa/chả cá belong to their meat/fish counter; dried shrimp is seafood.
RETAIL_GROUPS = {
    'meat': frozenset((1001, 1014, 1019, 1026, 1030, 1037, 1039, 1040, 1041,
                       1042, 1043, 1044, 1045, 1046, 1048, 1076, 1077, 1078,
                       1079, 1080, 1081)),
    'seafood': frozenset((1050, 1051, 1053, 1054, 1055, 1056, 1057, 1058, 1059,
                          1060, 1071, 1072, 1073, 1074, 1075, 1082)),
    'produce_eggs': frozenset((1002, 1003, 1004, 1005, 1006, 1007, 1009, 1010,
                               1012, 1013, 1015, 1016, 1017, 1018, 1020, 1021,
                               1022, 1023, 1024, 1025, 1027, 1028, 1029, 1031,
                               1032, 1033, 1036, 1061, 1062, 1063, 1064, 1068,
                               1083, 1084, 1085)),
}
TIMESTAMP = '2026-12-09T00:00:00Z'


def retail_line_total(quantity, price_base_qty, price):
    """Charge each loose line once, rounding its exact rational total up to VND."""
    quantity, base = Fraction(str(quantity)), Fraction(str(price_base_qty))
    if quantity <= 0 or base <= 0 or isinstance(price, bool) or int(price) != price or price < 0:
        raise ValueError('Lượng mua và đơn giá bán lẻ không hợp lệ.')
    return math.ceil(quantity * int(price) / base)


def _schema(value):
    from backend.store_catalog import _schema as check
    return check(value)


def _dicts(db, sql, parameters=()):
    cursor = db.execute(sql, parameters)
    names = [column[0] for column in cursor.description]
    return [dict(zip(names, row)) for row in cursor]


def market_distance_km(market):
    """Straight radius from the approved school origin, not road distance."""
    lat1, lon1 = map(math.radians, ORIGIN)
    lat2, lon2 = map(math.radians, (market['latitude'], market['longitude']))
    a = math.sin((lat2-lat1)/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin((lon2-lon1)/2)**2
    return 6371.0088 * 2 * math.asin(min(1, math.sqrt(a)))


def stall_store(ident):
    stall = RETAIL_STALLS[ident]
    market = MARKETS[stall['market']]
    if market_distance_km(market) > 5:
        raise ValueError('Địa điểm sạp nằm ngoài bán kính 5km đã duyệt.')
    return dict(id=ident, name=stall['name'],
                address=market['name'] + ', ' + market['address'],
                latitude=market['latitude'], longitude=market['longitude'],
                map_url='https://www.google.com/maps/search/?api=1&query='
                        f"{market['latitude']},{market['longitude']}",
                updated_at=TIMESTAMP, chain_id=None)


def _market_offers(db, schema):
    from backend.store_catalog import BRANCH_CHAINS
    ingredients = {row['id']: row for row in _dicts(db, f'SELECT * FROM {schema}.ingredients')}
    supermarket_ids = tuple(sorted(BRANCH_CHAINS))
    if not all(ingredient in ingredients for group in RETAIL_GROUPS.values() for ingredient in group):
        raise ValueError('Danh mục nguồn thiếu nguyên liệu đã duyệt cho sạp.')
    source = _dicts(db, f'''SELECT * FROM {schema}.store_items
        WHERE store_id IN ({','.join('?' for _ in supermarket_ids)})''', supermarket_ids)
    highest = {}
    for offer in source:
        item = ingredients[offer['ingredient_id']]
        if offer['unit'] != item['unit']:
            raise ValueError('Đơn vị hàng bán siêu thị không khớp đơn vị nguyên liệu.')
        ratio = Fraction(offer['price']) / Fraction(str(offer['package_qty']))
        highest[item['id']] = max(highest.get(item['id'], Fraction(0)), ratio)
    offers = {}
    for ident, stall in RETAIL_STALLS.items():
        rows = []
        for ingredient in sorted(RETAIL_GROUPS[stall['group']]):
            item = ingredients[ingredient]
            if ingredient not in highest:
                raise ValueError('Không có giá siêu thị để đối chiếu giá bán lẻ.')
            piece = item['food_group'] == 'egg'
            base, unit = (1, item['unit']) if piece else (50, 'g')
            size = 1 if item['unit'] == unit else item['portion_mass_grams_per_unit']
            if size is None or size <= 0:
                raise ValueError('Thiếu khối lượng quy đổi cho nguyên liệu bán cân.')
            normalized = highest[ingredient] * base / Fraction(str(size))
            price = math.ceil(normalized + stall['premium'])
            rows.append(dict(store_id=ident, ingredient_id=ingredient,
                             ingredient_name=item['name'], package_qty=base,
                             unit=unit, price=price, updated_at=TIMESTAMP,
                             available=1, sale_mode='piece' if piece else 'weight',
                             min_qty=base, step_qty=1, stock_unit_size=size))
        offers[ident] = rows
    return offers


def _metadata(db, schema):
    values = {
        'storeRetailModel': RETAIL_MODEL, 'simulatedStallNames': True,
        'retailPriceModel': dict(reference='max-supermarket-unit-price',
                                 weightBaseGrams=50, premiums=[1000, 1500, 2000],
                                 rounding='ceil-whole-VND', eggBase='1-quả'),
        'retailMarketLocations': dict(origin=dict(latitude=ORIGIN[0],longitude=ORIGIN[1]),
            radiusKm=5, coordinateSource=MARKET_PIN_SOURCE,
            coordinatePrecision='approximate-market-location', markets=MARKETS),
        'retailStockConversion': dict(source='existing portion_mass_grams_per_unit demo estimates',
            description='sold quantity / stock_unit_size = original recipe and inventory quantity'),
    }
    db.executemany(f'''INSERT INTO {schema}.catalog_metadata(key,value) VALUES(?,?)
        ON CONFLICT(key) DO UPDATE SET value=excluded.value''',
        [(key, json.dumps(value, ensure_ascii=False)) for key,value in values.items()])


def rebuild_market_offers(db, schema='main'):
    """Builder-only regeneration after supermarket offers; no runtime reset."""
    schema = _schema(schema)
    present = {row[0] for row in db.execute(f'SELECT id FROM {schema}.stores')} & RETAIL_STALL_IDS
    offers = _market_offers(db, schema)
    for ident in sorted(present):
        db.execute(f'UPDATE {schema}.stores SET chain_id=NULL WHERE id=?', (ident,))
        db.execute(f'DELETE FROM {schema}.store_items WHERE store_id=?', (ident,))
        for offer in offers[ident]:
            columns = tuple(offer)
            db.execute(f'''INSERT INTO {schema}.store_items({','.join(columns)})
                VALUES({','.join('?' for _ in columns)})''', tuple(offer.values()))
    if present == RETAIL_STALL_IDS:
        _metadata(db, schema)
    return len(present)


def validate_retail_catalog(db, schema='main'):
    from backend.store_catalog import BRANCH_CHAINS, validate_chain_catalog
    schema = _schema(schema)
    summary = validate_chain_catalog(db, schema)
    stores = {row['id']: row for row in _dicts(db, f'SELECT * FROM {schema}.stores')}
    if set(stores) != set(BRANCH_CHAINS) | RETAIL_STALL_IDS:
        raise ValueError('Danh mục mới cần đủ 10 siêu thị và 11 sạp đã duyệt.')
    for ident, stall in RETAIL_STALLS.items():
        expected_store = stall_store(ident)
        if any(stores[ident].get(key) != value for key,value in expected_store.items()):
            raise ValueError('Sạp ' + ident + ' có thông tin khác địa điểm đã duyệt.')
        offers = _dicts(db, f'SELECT * FROM {schema}.store_items WHERE store_id=?', (ident,))
        if {row['ingredient_id'] for row in offers} != RETAIL_GROUPS[stall['group']]:
            raise ValueError('Danh mục sạp không đủ hoặc có nguyên liệu ngoài nhóm đã duyệt.')
        for offer in offers:
            item = _dicts(db, f'SELECT * FROM {schema}.ingredients WHERE id=?', (offer['ingredient_id'],))[0]
            piece = item['food_group'] == 'egg'
            base = 1 if piece else 50
            expected_size = 1 if piece or item['unit'] == 'g' else item['portion_mass_grams_per_unit']
            if (offer['sale_mode'] != ('piece' if piece else 'weight')
                    or offer['unit'] != (item['unit'] if piece else 'g')
                    or offer['package_qty'] != base or offer['min_qty'] != base
                    or offer['step_qty'] != 1 or offer['stock_unit_size'] != expected_size
                    or offer['ingredient_name'] != item['name']):
                raise ValueError('Quy cách mua lẻ của ' + ident + ' không đúng hợp đồng.')
    return dict(summary, retailStalls=11, retailOffers=sum(len(RETAIL_GROUPS[s['group']]) for s in RETAIL_STALLS.values()))


def _addition_plan(db, schema):
    from backend.store_catalog import BRANCH_CHAINS, MODEL, PACKAGING_MODEL, validate_chain_catalog
    validate_chain_catalog(db, schema)
    stores = {row['id']: row for row in _dicts(db, f'SELECT * FROM {schema}.stores')}
    if not set(BRANCH_CHAINS) <= set(stores):
        raise ValueError('Cần đủ 10 chi nhánh đã duyệt trước khi thêm sạp.')
    for key, value in (('storeCatalogModel', MODEL), ('storePackagingModel', PACKAGING_MODEL)):
        row = db.execute(f'SELECT value FROM {schema}.catalog_metadata WHERE key=?', (key,)).fetchone()
        if row is None or json.loads(row[0]) != value:
            raise ValueError('Danh mục siêu thị chưa đúng mô hình chung đã duyệt.')
    marker = db.execute(f"SELECT value FROM {schema}.catalog_metadata WHERE key='storeRetailModel'").fetchone()
    if marker is not None and json.loads(marker[0]) == RETAIL_MODEL:
        validate_retail_catalog(db, schema)
        return None
    expected_offers = _market_offers(db, schema)
    missing = []
    for ident in sorted(RETAIL_STALLS):
        if ident not in stores:
            missing.append(ident)
            continue
        if any(stores[ident].get(key) != value for key,value in stall_store(ident).items()):
            raise ValueError('ID sạp ' + ident + ' đã tồn tại với thông tin khác; không ghi đè.')
        actual = {row['ingredient_id']: row for row in _dicts(db,
            f'SELECT * FROM {schema}.store_items WHERE store_id=?', (ident,))}
        if set(actual) != RETAIL_GROUPS[RETAIL_STALLS[ident]['group']] or any(
                any(actual[offer['ingredient_id']].get(key) != value for key,value in offer.items())
                for offer in expected_offers[ident]):
            raise ValueError('Hàng bán của sạp ' + ident + ' đã tồn tại với dữ liệu khác; không ghi đè.')
    return missing


def _old_catalog_snapshot(db, schema, identities, columns=None):
    if columns is None:
        columns = {table: tuple(row[1] for row in db.execute(f'PRAGMA {schema}.table_info({table})'))
                   for table in ('stores', 'store_items')}
    placeholders = ','.join('?' for _ in identities)
    values = {}
    for table, names in columns.items():
        identity = 'id' if table == 'stores' else 'store_id'
        order = 'id' if table == 'stores' else 'store_id,ingredient_id'
        values[table] = db.execute(f'''SELECT rowid,{','.join(names)} FROM {schema}.{table}
            WHERE {identity} IN ({placeholders}) ORDER BY {order}''', identities).fetchall()
    return columns, values


def add_market_stalls(application, seed, backup_dir, *, suggestions=None):
    """Append eleven stalls to both databases, preserving all prior business data."""
    from backend.catalog_transition import backup_sqlite
    from backend.store_catalog import ensure_store_catalog_schema, invalidate_unpurchased_baskets, _preserved_state
    application, seed, backup_dir = Path(application).resolve(), Path(seed).resolve(), Path(backup_dir).resolve()
    jobs = Path(suggestions).resolve() if suggestions is not None else None
    sources = (application, seed) + ((jobs,) if jobs is not None else ())
    if len(set(sources)) != len(sources) or any(not path.is_file() for path in sources):
        raise ValueError('Các database nguồn phải tồn tại và có đường dẫn khác nhau.')
    schemas = ('main', 'seed_catalog')
    with closing(sqlite3.connect(application, timeout=15)) as db:
        db.execute('PRAGMA foreign_keys=ON')
        db.execute('ATTACH DATABASE ? AS seed_catalog', (str(seed),))
        if jobs is not None:
            db.execute('ATTACH DATABASE ? AS old_jobs', (str(jobs),))
        db.execute('BEGIN IMMEDIATE')
        if jobs is not None and db.execute("SELECT COUNT(*) FROM old_jobs.search_jobs WHERE status IN ('starting','running')").fetchone()[0]:
            raise ValueError('Còn yêu cầu đề xuất đang chạy; đợi hoặc dừng trước khi thêm sạp.')
        plans = {schema: _addition_plan(db, schema) for schema in schemas}
        if all(plan is None for plan in plans.values()):
            return dict(alreadyApplied=True, main=validate_retail_catalog(db),
                        seed=validate_retail_catalog(db, 'seed_catalog'), recheckBaskets=0,
                        staleJobs=0, preservedBusinessData=True)
        backup_dir.mkdir(parents=True, exist_ok=False)
        backup_sqlite(application, backup_dir/'application.before.sqlite3')
        backup_sqlite(seed, backup_dir/'catalog.before.sqlite3')
        if jobs is not None:
            backup_sqlite(jobs, backup_dir/'suggestions.before.sqlite3')
        before_business, before_catalog, old_ids = {}, {}, {}
        for schema in schemas:
            before_business[schema] = _preserved_state(db, schema)
            before_business[schema].pop('storeIdentities')
            old_ids[schema] = tuple(row[0] for row in db.execute(f'SELECT id FROM {schema}.stores'))
            before_catalog[schema] = _old_catalog_snapshot(db, schema, old_ids[schema])
        reports = {}
        for schema, missing in plans.items():
            if missing is not None:
                ensure_store_catalog_schema(db, schema)
                offers = _market_offers(db, schema)
                for ident in missing:
                    store = stall_store(ident)
                    db.execute(f'''INSERT INTO {schema}.stores({','.join(store)})
                        VALUES({','.join('?' for _ in store)})''', tuple(store.values()))
                    for offer in offers[ident]:
                        db.execute(f'''INSERT INTO {schema}.store_items({','.join(offer)})
                            VALUES({','.join('?' for _ in offer)})''', tuple(offer.values()))
                _metadata(db, schema)
            reports[schema] = dict(validate_retail_catalog(db, schema), addedStores=list(missing or ()))
        invalidated = invalidate_unpurchased_baskets(db) if plans['main'] is not None else []
        stale_jobs = 0
        if jobs is not None and plans['main'] is not None:
            stale_jobs = db.execute("""UPDATE old_jobs.search_jobs SET applicability='stale',updated_at=?
                WHERE status IN ('feasible','infeasible','insufficient_data','incomplete')
                  AND applicability<>'stale'""", (int(time.time()),)).rowcount
        for schema in schemas:
            after_business = _preserved_state(db, schema)
            after_business.pop('storeIdentities')
            columns, snapshot = before_catalog[schema]
            if (after_business != before_business[schema]
                    or _old_catalog_snapshot(db, schema, old_ids[schema], columns)[1] != snapshot):
                raise ValueError('Dữ liệu nghiệp vụ hoặc hàng bán cũ thay đổi ngoài phạm vi thêm sạp.')
        for schema in schemas + (('old_jobs',) if jobs is not None else ()):
            if (db.execute(f'PRAGMA {schema}.integrity_check').fetchone()[0] != 'ok'
                    or db.execute(f'PRAGMA {schema}.foreign_key_check').fetchall()):
                raise ValueError('Database không đạt kiểm tra toàn vẹn sau khi thêm sạp.')
        db.commit()
    report = dict(main=reports['main'], seed=reports['seed_catalog'],
                  recheckBaskets=len(invalidated), staleJobs=stale_jobs,
                  preservedBusinessData=True, backupDir=str(backup_dir))
    (backup_dir/'retail-expansion-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    return report

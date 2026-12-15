"""Nạp dữ liệu 5 cửa hàng thực tế quanh ĐH KHTN vào catalog.sqlite3 và application.sqlite3."""
import sqlite3
from pathlib import Path
from backend.migrations import upgrade_stores_schema

BASE_DIR = Path(__file__).resolve().parent.parent
DB_PATHS = [
    BASE_DIR / 'backend' / 'data' / 'catalog.sqlite3',
    BASE_DIR / 'var' / 'application.sqlite3',
]

UPDATED_AT = '2026-11-17 22:30:00'

STORES = [
    (
        'ST01',
        'Bách Hóa Xanh — 102–104 Nguyễn Trãi',
        '102-104 Nguyễn Trãi, Phường Chợ Quán, Quận 5',
        10.7611,
        106.6838,
        'https://www.google.com/maps/search/?api=1&query=Bach+Hoa+Xanh+102+Nguyen+Trai+Quan+5',
        UPDATED_AT,
    ),
    (
        'ST02',
        'Bách Hóa Xanh — 62 Trần Bình Trọng',
        '62 Trần Bình Trọng, Phường Chợ Quán, Quận 5',
        10.7584,
        106.6805,
        'https://www.google.com/maps/search/?api=1&query=Bach+Hoa+Xanh+62+Tran+Binh+Trong+Quan+5',
        UPDATED_AT,
    ),
    (
        'ST03',
        'Bách Hoá Xanh — 115B Trần Đình Xu',
        '115B Trần Đình Xu, Phường Cầu Ông Lãnh, Quận 1',
        10.7621,
        106.6885,
        'https://www.google.com/maps/search/?api=1&query=Bach+Hoa+Xanh+115B+Tran+Dinh+Xu+Quan+1',
        UPDATED_AT,
    ),
    (
        'ST04',
        'Co.opmart Cống Quỳnh',
        '189C Cống Quỳnh, Phường Cầu Ông Lãnh, Quận 1',
        10.7675,
        106.6874,
        'https://www.google.com/maps/search/?api=1&query=Co.opmart+Cong+Quynh+189C+Cong+Quynh',
        UPDATED_AT,
    ),
    (
        'ST05',
        'WinMart+ — 440 Nguyễn Trãi',
        '440 Nguyễn Trãi, Phường An Đông, Quận 5',
        10.7565,
        106.6718,
        'https://www.google.com/maps/search/?api=1&query=WinMart+440+Nguyen+Trai+Quan+5',
        UPDATED_AT,
    ),
]

# Danh sách mặt hàng bán tại từng cửa hàng: (ingredient_id, package_qty, price)
# Các ID khớp 100% với bảng ingredients trong database của nhóm
STORE_STOCK_RULES = {
    # ST01: BHX 102-104 Nguyễn Trãi (Gần cổng KHTN nhất, đầy đủ đồ tươi & rau củ thiết yếu)
    'ST01': [
        (1, 1000.0, 21000), (2, 10.0, 31000), (3, 4.0, 12000), (4, 1.0, 7500),
        (5, 300.0, 29000), (6, 2.0, 8000), (7, 2.0, 6500), (8, 2.0, 8000),
        (9, 250.0, 30000), (12, 100.0, 12500), (16, 100.0, 6500), (18, 500.0, 84000),
        (20, 500.0, 95000), (21, 100.0, 5000), (22, 200.0, 26000), (26, 200.0, 12000),
        (29, 3.0, 6000), (33, 500.0, 75000), (36, 500.0, 44000), (38, 2.0, 12000),
        (43, 500.0, 48500), (44, 500.0, 45500), (45, 280.0, 13300), (46, 300.0, 16900),
        (47, 300.0, 16900), (48, 1000.0, 17900), (49, 250.0, 6200), (52, 300.0, 18900),
        (53, 500.0, 12000), (54, 500.0, 15500), (55, 500.0, 15000), (60, 200.0, 9700),
        (61, 1000.0, 23900), (62, 200.0, 18000), (64, 280.0, 13300), (66, 2.0, 9000),
        (68, 500.0, 10000), (69, 500.0, 10000), (72, 250.0, 13300), (79, 300.0, 21500),
    ],
    # ST02: BHX 62 Trần Bình Trọng (Gần KTX, bán gói nhỏ tiện cho 1-2 người ăn)
    'ST02': [
        (1, 500.0, 11000), (2, 6.0, 18500), (3, 2.0, 6500), (4, 1.0, 7000),
        (6, 1.0, 4000), (7, 2.0, 6000), (8, 2.0, 8000), (9, 200.0, 25000),
        (11, 150.0, 31000), (12, 100.0, 12500), (16, 100.0, 6500), (18, 300.0, 51000),
        (21, 100.0, 5000), (22, 200.0, 26000), (26, 200.0, 12000), (34, 500.0, 31000),
        (36, 500.0, 43000), (38, 2.0, 12000), (43, 500.0, 48500), (45, 280.0, 13300),
        (46, 300.0, 16900), (47, 300.0, 16900), (49, 250.0, 6200), (52, 300.0, 18900),
        (54, 500.0, 15000), (60, 200.0, 9700), (63, 200.0, 12000), (64, 280.0, 13300),
        (66, 1.0, 5000), (68, 500.0, 9800), (72, 250.0, 13300), (73, 300.0, 66000),
        (78, 300.0, 25000), (82, 300.0, 18000), (83, 300.0, 24000),
    ],
    # ST03: BHX 115B Trần Đình Xu (Phía Q.1, có thêm thịt bò, cá lóc, rau gia vị nấu canh chua)
    'ST03': [
        (1, 1000.0, 21500), (2, 10.0, 31500), (3, 4.0, 12500), (4, 1.0, 7500),
        (5, 300.0, 29500), (7, 2.0, 6500), (8, 2.0, 8000), (9, 250.0, 30500),
        (10, 200.0, 46000), (11, 200.0, 41000), (12, 100.0, 12500), (16, 100.0, 6500),
        (20, 500.0, 96000), (22, 200.0, 26000), (26, 200.0, 12000), (33, 500.0, 74500),
        (36, 500.0, 43500), (38, 2.0, 12000), (42, 300.0, 16000), (43, 500.0, 48500),
        (45, 280.0, 13300), (46, 300.0, 16900), (48, 1000.0, 17900), (49, 250.0, 6200),
        (51, 500.0, 30500), (52, 300.0, 18900), (53, 500.0, 11800), (55, 500.0, 15000),
        (60, 200.0, 9700), (67, 100.0, 8000), (69, 500.0, 9800), (73, 300.0, 66000),
        (75, 200.0, 12000), (76, 100.0, 8000), (77, 500.0, 15000), (83, 300.0, 24000),
    ],
    # ST04: Co.opmart Cống Quỳnh (Siêu thị lớn, độ phủ hàng cao nhất, có đủ hải sản & đồ khô)
    'ST04': [
        (1, 2000.0, 41000), (2, 6.0, 19000), (3, 4.0, 11500), (4, 1.0, 7500),
        (5, 200.0, 21000), (6, 2.0, 8000), (7, 3.0, 8500), (8, 2.0, 8500),
        (9, 200.0, 26000), (10, 150.0, 35500), (11, 150.0, 31000), (12, 100.0, 12000),
        (16, 100.0, 6500), (18, 500.0, 83000), (20, 500.0, 94000), (21, 100.0, 5000),
        (22, 250.0, 31000), (25, 500.0, 46000), (26, 200.0, 11500), (29, 3.0, 6000),
        (32, 100.0, 30000), (33, 500.0, 74000), (34, 500.0, 30000), (35, 100.0, 11000),
        (36, 500.0, 42500), (38, 2.0, 11500), (40, 300.0, 119000), (42, 300.0, 15500),
        (43, 500.0, 48000), (44, 500.0, 45000), (45, 300.0, 14000), (46, 300.0, 16500),
        (47, 300.0, 16500), (48, 1000.0, 17500), (49, 250.0, 6000), (50, 200.0, 16000),
        (51, 500.0, 29500), (52, 300.0, 18500), (53, 500.0, 11500), (54, 500.0, 15000),
        (55, 500.0, 14800), (59, 200.0, 66000), (60, 200.0, 9500), (61, 1000.0, 23500),
        (62, 200.0, 17500), (64, 300.0, 14000), (65, 100.0, 124000), (66, 2.0, 9000),
        (68, 500.0, 9700), (69, 500.0, 9500), (70, 250.0, 26500), (72, 250.0, 13500),
        (73, 300.0, 65000), (77, 500.0, 14500), (78, 300.0, 24500), (79, 300.0, 21000),
        (81, 50.0, 47000), (82, 300.0, 17500), (83, 300.0, 23500),
    ],
    # ST05: WinMart+ 440 Nguyễn Trãi (Siêu thị mini tiện lợi, có thịt bò/ức gà đóng khay sạch)
    'ST05': [
        (1, 1000.0, 23500), (2, 6.0, 19500), (3, 3.0, 10000), (4, 1.0, 8500),
        (5, 250.0, 25000), (7, 2.0, 7000), (8, 2.0, 8500), (9, 200.0, 26000),
        (10, 200.0, 45000), (11, 200.0, 42000), (12, 100.0, 13000), (16, 100.0, 7000),
        (18, 300.0, 52000), (20, 300.0, 59000), (22, 200.0, 27000), (26, 200.0, 12500),
        (33, 400.0, 62000), (36, 400.0, 36000), (38, 2.0, 12500), (43, 500.0, 50000),
        (45, 300.0, 14500), (46, 300.0, 17500), (47, 300.0, 17500), (49, 250.0, 6800),
        (51, 400.0, 25000), (52, 300.0, 19500), (54, 400.0, 13000), (59, 200.0, 68000),
        (60, 200.0, 10500), (62, 200.0, 19000), (66, 2.0, 9500), (68, 500.0, 10500),
        (69, 500.0, 10500), (73, 300.0, 68000), (81, 50.0, 48500),
    ],
}


def seed_database(db_path: Path):
    if not db_path.exists():
        print(f'[Bỏ qua] Không tìm thấy {db_path}')
        return

    upgrade_stores_schema(db_path)
    db = sqlite3.connect(str(db_path))
    try:
        db.execute('PRAGMA foreign_keys=ON')
        ing_map = {
            r[0]: (r[1], r[2])
            for r in db.execute('SELECT id, name, unit FROM ingredients')
        }

        with db:
            db.execute('DROP VIEW IF EXISTS store_catalog_view')
            db.execute('''CREATE TABLE IF NOT EXISTS stores (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                address TEXT NOT NULL DEFAULT '',
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                map_url TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL)''')
            db.execute('''CREATE TABLE IF NOT EXISTS store_items (
                store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
                ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
                ingredient_name TEXT NOT NULL,
                package_qty REAL NOT NULL CHECK(package_qty > 0),
                unit TEXT NOT NULL,
                price INTEGER NOT NULL CHECK(price >= 0),
                updated_at TEXT NOT NULL,
                PRIMARY KEY (store_id, ingredient_id))''')
            db.execute('''CREATE VIEW store_catalog_view AS
                SELECT s.id AS store_id, s.name AS store_name, s.longitude, s.latitude,
                       si.ingredient_id, si.ingredient_name, si.package_qty, si.unit, si.price, si.updated_at
                FROM stores s
                JOIN store_items si ON s.id = si.store_id''')

            db.execute('DELETE FROM store_items')
            db.execute('DELETE FROM stores')
            db.executemany(
                'INSERT INTO stores (id, name, address, latitude, longitude, map_url, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
                STORES,
            )

            item_rows = []
            for store_id, items in STORE_STOCK_RULES.items():
                for ing_id, pkg_qty, price in items:
                    if ing_id in ing_map:
                        ing_name, unit = ing_map[ing_id]
                        item_rows.append((store_id, ing_id, ing_name, pkg_qty, unit, price, UPDATED_AT))

            db.executemany(
                '''INSERT INTO store_items
                   (store_id, ingredient_id, ingredient_name, package_qty, unit, price, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?)''',
                item_rows,
            )

            fk_errors = db.execute('PRAGMA foreign_key_check').fetchall()
            if fk_errors:
                raise ValueError(f'Lỗi khóa ngoại trong {db_path}: {fk_errors}')

        print(f'[OK] Đã nạp {len(STORES)} cửa hàng & {len(item_rows)} mặt hàng vào {db_path}')
    finally:
        db.close()


if __name__ == '__main__':
    for path in DB_PATHS:
        seed_database(path)
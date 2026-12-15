"""Account-scoped application data and commands. SQLite is the source of truth."""
import json
import math
import sqlite3
import time
import uuid
import threading
from datetime import datetime
from copy import deepcopy
from contextlib import contextmanager
from pathlib import Path
from backend.migrations import numeric_catalog_ids, simplify_dishes, remove_dish_code, remove_ingredient_code, upgrade_stores_schema
from backend.catalog_import import initialize_recipes
from backend.recipe_preferences import tailored, meal_views, portioned_menus
from backend.dietary import vegetarian_status, ingredient_food_groups
from backend.plan_setup import save_setup, validate_day_menu
from backend import agent_quota, overview
from backend.inventory_policy import usable_lots
from backend.user_location import LocationStore, LocationError, normalize_uuid, request_hash
from backend.quantities import parse_quantity, canonical, mirror, read_lot, exact_lot, lot_pair, set_lot
from backend.suggestion_jobs import SuggestionError


class Conflict(ValueError):
    pass


def integer(value, minimum, maximum, label):
    if type(value) is not int or not minimum <= value <= maximum:
        raise ValueError(label + ' không hợp lệ.')
    return value


class Application:
    def __init__(self, path, *, location_path=None, geocoder=None, clock=None, auth_path=None, public_root=None, location_limits=None,
                 suggestions_path=None,suggestion_limits=None,suggestion_worker=None):
        self.path = Path(path).resolve()
        self.clock = clock or time.time
        self._context = threading.local()
        self.geocoder = geocoder
        self.locations = LocationStore(self.path, path=location_path, clock=self.clock,
            auth_path=auth_path, public_root=public_root, limits=location_limits)
        from backend.suggestion_jobs import JobStore
        self.suggestion_store=JobStore(self.path,path=suggestions_path,clock=self.clock,
            auth_path=auth_path,location_path=self.locations.path,public_root=public_root,limits=suggestion_limits)
        self._suggestions=None
        self._suggestion_lock=threading.RLock()
        self._suggestion_worker=suggestion_worker
        self._suggestion_limits=suggestion_limits
        self._suggestion_proofs={}
        self.path.parent.mkdir(parents=True, exist_ok=True)
        numeric_catalog_ids(self.path)
        simplify_dishes(self.path)
        remove_dish_code(self.path)
        remove_ingredient_code(self.path)
        upgrade_stores_schema(self.path)
        with self.connect() as db:
            db.executescript('''
              CREATE TABLE IF NOT EXISTS ingredients (
                id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,unit TEXT NOT NULL,
                pack REAL NOT NULL CHECK(pack>0),price INTEGER NOT NULL CHECK(price>=0),life INTEGER NOT NULL);
              CREATE TABLE IF NOT EXISTS dishes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,
                cost INTEGER NOT NULL,
                image TEXT,recipe TEXT,description TEXT);
              CREATE TABLE IF NOT EXISTS stores (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                address TEXT NOT NULL DEFAULT '',
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                map_url TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL);
              CREATE TABLE IF NOT EXISTS store_items (
                store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
                ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
                ingredient_name TEXT NOT NULL,
                package_qty REAL NOT NULL CHECK(package_qty > 0),
                unit TEXT NOT NULL,
                price INTEGER NOT NULL CHECK(price >= 0),
                updated_at TEXT NOT NULL,
                PRIMARY KEY (store_id, ingredient_id));
              CREATE VIEW IF NOT EXISTS store_catalog_view AS
                SELECT s.id AS store_id, s.name AS store_name, s.longitude, s.latitude,
                       si.ingredient_id, si.ingredient_name, si.package_qty, si.unit, si.price, si.updated_at
                FROM stores s
                JOIN store_items si ON s.id = si.store_id;
              CREATE TABLE IF NOT EXISTS account_settings (
                account_id TEXT PRIMARY KEY,version INTEGER NOT NULL DEFAULT 0,
                theme TEXT NOT NULL DEFAULT 'light',area TEXT NOT NULL DEFAULT '',unit TEXT NOT NULL DEFAULT 'g',
                reminders INTEGER NOT NULL DEFAULT 1,read_notifications INTEGER NOT NULL DEFAULT 0);
              CREATE TABLE IF NOT EXISTS favorites (
                account_id TEXT NOT NULL,dish_id INTEGER REFERENCES dishes(id),PRIMARY KEY(account_id,dish_id));
              CREATE TABLE IF NOT EXISTS plans (
                id TEXT PRIMARY KEY,account_id TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,
                budget INTEGER NOT NULL CHECK(budget>0),days INTEGER NOT NULL,day INTEGER NOT NULL,
                meals INTEGER NOT NULL,nutrition TEXT NOT NULL,preferences_json TEXT NOT NULL,
                excluded_json TEXT NOT NULL,confirmed_days_json TEXT NOT NULL,created_at INTEGER NOT NULL);
              CREATE UNIQUE INDEX IF NOT EXISTS one_active_plan ON plans(account_id) WHERE active=1;
              CREATE TABLE IF NOT EXISTS plan_meals (
                plan_id TEXT REFERENCES plans(id),day INTEGER NOT NULL,slot INTEGER NOT NULL,
                dish_id INTEGER REFERENCES dishes(id),position INTEGER NOT NULL,
                PRIMARY KEY(plan_id,day,slot,position));
              CREATE TABLE IF NOT EXISTS inventory_lots (
                id TEXT PRIMARY KEY,account_id TEXT NOT NULL,ingredient_id INTEGER REFERENCES ingredients(id),
                quantity REAL NOT NULL CHECK(quantity>0),expiry INTEGER NOT NULL,origin TEXT NOT NULL);
              CREATE TABLE IF NOT EXISTS purchases (
                id TEXT PRIMARY KEY,plan_id TEXT REFERENCES plans(id),day INTEGER NOT NULL,
                planned INTEGER NOT NULL,actual INTEGER NOT NULL CHECK(actual>=0),
                names_json TEXT NOT NULL,dish_ids_json TEXT NOT NULL,UNIQUE(plan_id,day));
              CREATE TABLE IF NOT EXISTS purchase_items (
                purchase_id TEXT REFERENCES purchases(id),ingredient_id INTEGER REFERENCES ingredients(id),
                quantity REAL NOT NULL CHECK(quantity>=0),PRIMARY KEY(purchase_id,ingredient_id));
              CREATE TABLE IF NOT EXISTS day_consumptions (
                plan_id TEXT REFERENCES plans(id),day INTEGER NOT NULL,items_json TEXT NOT NULL,
                PRIMARY KEY(plan_id,day));
              CREATE TABLE IF NOT EXISTS chat_messages (
                id INTEGER PRIMARY KEY,account_id TEXT NOT NULL,role TEXT NOT NULL,content TEXT NOT NULL,created_at INTEGER NOT NULL);
              CREATE TABLE IF NOT EXISTS feedback (
                id INTEGER PRIMARY KEY,account_id TEXT NOT NULL,content TEXT NOT NULL,created_at INTEGER NOT NULL);
              CREATE TABLE IF NOT EXISTS dish_reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                account_id TEXT NOT NULL,
                plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
                day INTEGER NOT NULL,
                slot INTEGER NOT NULL,
                dish_id INTEGER NOT NULL REFERENCES dishes(id),
                cooked INTEGER NOT NULL DEFAULT 1,
                rating INTEGER CHECK(rating BETWEEN 1 AND 5),
                comment TEXT,
                cooked_at INTEGER,
                deducted_lots_json TEXT NOT NULL DEFAULT '[]',
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                UNIQUE(plan_id, day, slot, dish_id));
              CREATE INDEX IF NOT EXISTS idx_dish_reviews_plan_day ON dish_reviews(plan_id, day);
              CREATE INDEX IF NOT EXISTS idx_dish_reviews_account ON dish_reviews(account_id);
            ''')
            initialize_recipes(db)
            if 'completed_at' not in {r['name'] for r in db.execute('PRAGMA table_info(plans)')}:
                db.execute('ALTER TABLE plans ADD COLUMN completed_at INTEGER')
            if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='plan_completions'").fetchone():
                db.execute('''UPDATE plans SET completed_at=(SELECT completed_at FROM plan_completions WHERE plan_id=plans.id)
                    WHERE id IN (SELECT plan_id FROM plan_completions)''')
                db.execute('DROP TABLE plan_completions')
            if 'allergies_json' not in {r['name'] for r in db.execute('PRAGMA table_info(plans)')}:
                db.execute("ALTER TABLE plans ADD COLUMN allergies_json TEXT NOT NULL DEFAULT '[]'")
            if 'coverage_end' not in {r['name'] for r in db.execute('PRAGMA table_info(purchases)')}:
                db.execute('ALTER TABLE purchases ADD COLUMN coverage_end INTEGER')
            if 'setup_json' not in {r['name'] for r in db.execute('PRAGMA table_info(plans)')}:
                db.execute("ALTER TABLE plans ADD COLUMN setup_json TEXT NOT NULL DEFAULT '{}'")
            overview.initialize(db)
            agent_quota.initialize(db)
            db.commit()  # Schema initialization precedes the shared business transaction.
            db.execute('BEGIN IMMEDIATE')
            from backend.cycle_suggestions import initialize as initialize_cycles
            initialize_cycles(db)
            from backend.shopping_tracking import initialize as initialize_tracking
            initialize_tracking(db)
            self.locations.initialize(db)
            self.suggestion_store.initialize(db)
            self.locations.migrate_legacy(db)
            self.locations.purge(db)
        from backend.agent_service import AgentService
        self.agent = AgentService(self)

    def _now(self):
        frozen = getattr(self._context, 'now', None)
        return self.clock() if frozen is None else frozen

    @property
    def suggestions(self):
        # Direct storage callers need no coordinator thread or singleton lock.
        # HTTP startup and suggestion operations explicitly acquire it.
        with self._suggestion_lock:
            if self._suggestions is None:
                from backend.suggestion_jobs import SuggestionManager
                self._suggestions=SuggestionManager(self.suggestion_store,
                    worker_target=self._suggestion_worker,limits=self._suggestion_limits)
            return self._suggestions

    def close(self):
        if self._suggestions is not None:self._suggestions.close()
        self._suggestion_proofs.clear()

    @contextmanager
    def connect(self):
        db=sqlite3.connect(str(self.path),timeout=10)
        db.row_factory=sqlite3.Row
        db.execute('PRAGMA foreign_keys=ON')
        previous = getattr(self._context, 'now', None)
        self._context.now = previous if previous is not None else self.clock()
        try:
            self.locations.attach(db)
            self.suggestion_store.attach(db)
            with db: yield db
        finally:
            db.close()
            self._context.now = previous

    def catalog(self, db=None):
        if db is None:
            with self.connect() as connection:return self.catalog(connection)
        ingredients={str(r['id']):{'id':r['id'],'name':r['name'],'unit':r['unit'],'pack':r['pack'],'price':r['price'],'life':r['life'],'priceKnown':bool(r['price_known']),'foodGroup':r['food_group']}
                     for r in db.execute('SELECT * FROM ingredients ORDER BY rowid')}
        from backend.catalog_builder import PARENT_NAMES
        for row in db.execute('SELECT id,parent_group,portion_mass_grams_per_unit,preservation_group FROM ingredients'):
            item = ingredients[str(row['id'])]
            item['parentGroup'] = row['parent_group']
            item['parentName'] = PARENT_NAMES.get(row['parent_group'], '')
            item['preservationGroup'] = row['preservation_group']
            item['allergenGroups'] = sorted(ingredient_food_groups(item) - {item['foodGroup']})
            if row['portion_mass_grams_per_unit'] is not None:
                item['portionMassGramsPerUnit'] = row['portion_mass_grams_per_unit']
        needs={}
        for r in db.execute('SELECT * FROM dish_ingredients'):
            needs.setdefault(r['dish_id'],{})[str(r['ingredient_id'])]=r['quantity']
        dishes=[{'id':r['id'],'name':r['name'],
                 'cost':r['cost'],
                 'image':r['image'],'recipe':r['recipe'],'desc':r['description'],'needs':needs[r['id']],
                 'mainIngredientsText':r['main_ingredients'] if 'main_ingredients' in r.keys() else '',
                 'secondaryIngredientsText':r['secondary_ingredients'] if 'secondary_ingredients' in r.keys() else ''}
                for r in db.execute('SELECT * FROM dishes ORDER BY rowid')]
        recipes={};needs_exact={}
        for r in db.execute('SELECT * FROM recipe_ingredients ORDER BY dish_id,position'):
            key=str(r['ingredient_id'])
            exact=needs_exact.setdefault(r['dish_id'],{})
            exact[key]=exact.get(key,0)+parse_quantity(r['stock_quantity'])
            recipes.setdefault(r['dish_id'],[]).append({'ingredientId':r['ingredient_id'],'name':r['name'],
                'role':r['role'],'quantity':r['quantity'],'unit':r['unit'],'stockQuantity':r['stock_quantity']})
        for dish in dishes:
            dish['needsExact']={k:canonical(v) for k,v in needs_exact.get(dish['id'],{}).items()}
            dish['recipeIngredients']=recipes.get(dish['id'],[])
            dish['mainIngredientIds'] = sorted({r['ingredientId'] for r in dish['recipeIngredients'] if r['role'] == 'main'})
            dish['servings']=1
            dish['pricingReady']=all(ingredients[key]['priceKnown'] for key in dish['needs'])
            dish['vegetarian']=vegetarian_status(dish,{'ingredients':ingredients})
        store_items = {}
        for r in db.execute('SELECT * FROM store_items ORDER BY store_id, ingredient_id'):
            store_items.setdefault(r['store_id'], []).append(dict(r))
        stores = []
        chain_names = dict(db.execute('SELECT id,name FROM store_chains'))
        for r in db.execute('SELECT * FROM stores ORDER BY id'):
            st = dict(r)
            st['chainId'] = st.get('chain_id')
            st['chainName'] = chain_names.get(st['chainId'], '')
            st['items'] = store_items.get(st['id'], [])
            for item in st['items']:
                item['available'] = bool(item.get('available', 1))
            stores.append(st)
        metadata = {row['key']:json.loads(row['value']) for row in db.execute('SELECT key,value FROM catalog_metadata')}
        return {'ingredients':ingredients,'dishes':dishes,'stores':stores,'metadata':metadata}

    def _read(self, db, account):
        db.execute('INSERT OR IGNORE INTO account_settings(account_id) VALUES(?)',(account,))
        settings=dict(db.execute('SELECT * FROM account_settings WHERE account_id=?',(account,)).fetchone())
        location=self.locations.read(db,account)
        s={'version':settings['version'],'hasPlan':False,'hasFridge':True,'planId':None,'budget':0,'days':30,'day':1,'meals':3,
           'nutrition':'Tiết kiệm','preferences':[],'excluded':[],'allergies':[],'confirmedDays':[],
           'theme':settings['theme'],'area':location['rawAddress'],'unit':settings['unit'],'location':location,
           'locationServiceMode':self._location_service_mode(),
           'reminders':bool(settings['reminders']),'readNotifications':bool(settings['read_notifications']),
           'favorites':[r[0] for r in db.execute('SELECT dish_id FROM favorites WHERE account_id=?',(account,))],
           'fridge':[{'id':r['id'],'key':str(r['ingredient_id']),'qty':r['quantity'],'qtyExact':canonical(exact_lot(r['quantity'],r['quantity_exact'])),'expiry':r['expiry'],'origin':r['origin']}
                     for r in db.execute('SELECT * FROM inventory_lots WHERE account_id=? ORDER BY rowid',(account,))],
           'logs':[],'dailyMenus':{},'consumedDays':[],'mealSlots':[0,1,2],'completed':False,'hasVehicle':True,'dishReviews':{},'allDishReviews':[]}
        p=db.execute('SELECT * FROM plans WHERE account_id=? AND active=1',(account,)).fetchone()
        if p:
            p=dict(p)
            overview.sync_plan_day(db,p,settings,now=datetime.fromtimestamp(self._now(), overview.VIETNAM_TIME))
            s.update(version=settings['version'],readNotifications=bool(settings['read_notifications']))
            s.update(hasPlan=True,planId=p['id'],budget=p['budget'],days=p['days'],day=p['day'],meals=p['meals'],
                     nutrition=p['nutrition'],preferences=json.loads(p['preferences_json']),
                     excluded=json.loads(p['excluded_json']),allergies=json.loads(p['allergies_json']),confirmedDays=json.loads(p['confirmed_days_json']))
            s.update(json.loads(p['setup_json']))
            s['mealSlots']=list(range(s['meals']))
            s['dailyMenus']={str(day):[[] for _ in range(s.get('dayMealCounts',{}).get(str(day),s['meals']))] for day in range(1,s['days']+1)}
            for r in db.execute('SELECT * FROM plan_meals WHERE plan_id=? ORDER BY day,slot,position',(p['id'],)):
                while len(s['dailyMenus'][str(r['day'])])<=r['slot']:s['dailyMenus'][str(r['day'])].append([])
                s['dailyMenus'][str(r['day'])][r['slot']].append(r['dish_id'])
            s['mealSlots']=list(range(len(s['dailyMenus'][str(s['day'])])))
            for r in db.execute('SELECT * FROM purchases WHERE plan_id=? ORDER BY day',(p['id'],)):
                item_rows=list(db.execute('SELECT * FROM purchase_items WHERE purchase_id=?',(r['id'],)))
                items={str(x['ingredient_id']):x['quantity'] for x in item_rows}
                items_exact={str(x['ingredient_id']):canonical(exact_lot(x['quantity'],x['quantity_exact'])) for x in item_rows}
                s['logs'].append({'id':r['id'],'day':r['day'],'planned':r['planned'],'actual':r['actual'],
                                  'names':json.loads(r['names_json']),'dishIds':json.loads(r['dish_ids_json']),
                                  'mealSlots':[slot for slot,ids in enumerate(s['dailyMenus'].get(str(r['day']),[[],[],[]])) for id in ids],'items':items,'itemsExact':items_exact})
            for log,row in zip(s['logs'],db.execute('SELECT coverage_end FROM purchases WHERE plan_id=? ORDER BY day',(p['id'],))):
                if row['coverage_end'] is not None:log['coverageEnd']=row['coverage_end']
                log['plannedPurchaseCost']=log['planned']
                log['plannedSource']='ingredients'
                from backend.cycle_suggestions import line_from_row
                log['storeLines']=[line_from_row(r) for r in db.execute('SELECT * FROM purchase_store_lines WHERE purchase_id=? ORDER BY rowid',(log['id'],))]
            s['consumedDays']=[r[0] for r in db.execute('SELECT day FROM day_consumptions WHERE plan_id=?',(p['id'],))]
            s['completed']=p['completed_at'] is not None
            s['dishReviews'] = {}
            for r in db.execute('SELECT day, slot, dish_id, cooked, rating, comment, cooked_at FROM dish_reviews WHERE plan_id=?', (p['id'],)):
                key = f"{r['day']}_{r['slot']}_{r['dish_id']}"
                s['dishReviews'][key] = {
                    'day': r['day'], 'slot': r['slot'], 'dishId': r['dish_id'],
                    'cooked': bool(r['cooked']), 'rating': r['rating'],
                    'comment': r['comment'] or '', 'cookedAt': r['cooked_at']
                }
        all_reviews = []
        for r in db.execute('''
            SELECT dr.id, dr.plan_id, dr.day, dr.slot, dr.dish_id, dr.cooked, dr.rating, dr.comment, dr.cooked_at, dr.created_at,
                   d.name as dish_name, d.image as dish_image, d.cost as dish_cost,
                   p.calendar_start, p.created_at as plan_created_at
            FROM dish_reviews dr
            JOIN dishes d ON d.id = dr.dish_id
            LEFT JOIN plans p ON p.id = dr.plan_id
            WHERE dr.account_id=? AND dr.cooked=1
            ORDER BY COALESCE(dr.cooked_at, dr.created_at) DESC
        ''', (account,)):
            all_reviews.append({
                'id': r['id'], 'planId': r['plan_id'], 'day': r['day'], 'slot': r['slot'],
                'dishId': r['dish_id'], 'dishName': r['dish_name'], 'dishImage': r['dish_image'], 'dishCost': r['dish_cost'],
                'cooked': bool(r['cooked']), 'rating': r['rating'], 'comment': r['comment'] or '',
                'cookedAt': r['cooked_at'], 'createdAt': r['created_at'],
                'planDate': r['calendar_start'] or (str(r['plan_created_at']) if r['plan_created_at'] else '')
            })
        s['allDishReviews'] = all_reviews
        from backend.cycle_suggestions import load_state
        load_state(db,s)
        from backend.shopping_tracking import load_state as load_tracking
        load_tracking(db,s,account)
        self._derive(s,self.catalog(db))
        return s

    def catalog_for(self,account):
        with self.connect() as db:
            state=self._read(db,account)
            result=self.catalog(db)
            result['dishes']=[tailored(d,state,result) for d in result['dishes']]
            return result

    def _snapshot(self, db, account):
        state = self._read(db, account)
        state['overview'] = overview.activity(db, account, state['planId'], state['day'])
        return state

    def snapshot(self, account):
        with self.connect() as db:return self._snapshot(db, account)

    def record_dashboard_visit(self, account):
        with self.connect() as db:
            db.execute('INSERT OR IGNORE INTO dashboard_visits (account_id,local_day) VALUES (?,?)',
                       (account, overview.local_now().date().isoformat()))
            plan = db.execute('SELECT id,day FROM plans WHERE account_id=? AND active=1', (account,)).fetchone()
            return overview.activity(db, account, plan['id'] if plan else None, plan['day'] if plan else None)

    @staticmethod
    def menu(s, catalog, day=None):
        day = day or s['day']
        return [dish for meal in s['dailyMenus'].get(str(day), [[], [], []])
                for dish in meal_views(meal, s, catalog, day)]

    @staticmethod
    def allowed(dish, s, catalog):
        effective=tailored(dish,s,catalog)
        if not effective['available']:return False
        needs=set().union(*(ingredient_food_groups(catalog['ingredients'][key]) for key in effective['needs']))
        prefs=s.get('preferences',[])
        if 'Ăn chay' in prefs and not vegetarian_status(dish,catalog)['allowed']:return False
        blocked={'Không trứng':['egg'],'Không hải sản':['shrimp','fish','seafood'],'Không thịt bò':['beef'],
                 'Không thịt heo':['pork'],'Không thịt gà':['chicken']}
        return not any(pref in prefs and any(key in needs for key in keys) for pref,keys in blocked.items())

    def shopping(self, s, catalog, day=None):
        day=day or s['day'];needs={}
        for dish in self.menu(s,catalog,day):
            for key,quantity in dish['needs'].items():needs[key]=needs.get(key,0)+parse_quantity(dish.get('needsExact',{}).get(key,quantity),internal=True)
        result=[]
        for key,need in needs.items():
            info=catalog['ingredients'][key]
            have=sum((read_lot(i) for i in usable_lots(s,day) if i['key']==key),parse_quantity(0))
            buy=max(0,need-have);pack=parse_quantity(info['pack'],positive=True);packs=math.ceil(buy/pack);bought=packs*pack
            result.append(dict(key=key,need=mirror(need),needExact=canonical(need),have=mirror(have),haveExact=canonical(have),buy=mirror(buy),buyExact=canonical(buy),packs=packs,bought=mirror(bought),boughtExact=canonical(bought),cost=packs*info['price'],**info))
        return result

    def _derive(self,s,catalog):
        s['nextCycle']={'visible':False}
        s['portionedMenus']=portioned_menus(s,catalog)
        today=s['dailyMenus'].get(str(s['day']),[[],[],[]])
        s['selected']=[m[0] if m else '' for m in today];s['unfilled']=[i for i,m in enumerate(today) if not m]
        s['confirmed']=s['day'] in s['confirmedDays']
        s['checkedOut']=any(l['day']==s['day'] for l in s['logs'])
        s['consumed']=s['day'] in s['consumedDays']
        spent=sum(l['actual'] for l in s['logs']);remaining=s['budget']-spent
        left=s['days']-s['day']+1 if s['hasPlan'] and not s['completed'] else 0
        interval=3 if s.get('hasFridge') is not False else 1
        start=((s['day']-1)//interval)*interval+1
        before=s['budget']-sum(l['actual'] for l in s['logs'] if l['day']<start)
        cycle=before*min(interval,s['days']-start+1)//(s['days']-start+1) if s['hasPlan'] else 0
        cycle_spent=sum(l['actual'] for l in s['logs'] if start<=l['day']<start+interval)
        s['shopping']=[] if s['consumed'] or s['completed'] else self.shopping(s,catalog)
        s['summary']={'spent':spent,'remaining':remaining,'daysLeft':left,'allowance':remaining//left if left else 0,
                      'dayAllowance':s['budget']//s['days'] if s['days'] else 0,
                      'estimated':sum(r['cost'] for r in s['shopping']),
                      'cycleBudget':cycle,'cycleRemaining':cycle-cycle_spent,'cycleStart':start}
        from backend.cycle_suggestions import derive as derive_store
        if s['hasPlan'] and derive_store(self,s,catalog):return
        s['cycles']=self._project(s,catalog) if s['hasPlan'] and not s['completed'] else []
        s['warnings']=['Chu kỳ ngày '+str(c['start'])+' cần mua thêm '+str(c['estimated'])+'đ, vượt hạn mức còn '+str(c['available'])+'đ.'
                       for c in s['cycles'] if c['estimated']>c['available']]
        if s.get('setupProfile')=='vi':
            s['warnings']=['Dự chi hôm nay vượt định mức còn lại mỗi ngày. Hãy điều chỉnh món hoặc ngân sách.'] if not s['checkedOut'] and s['summary']['estimated']>s['summary']['allowance'] else []
        if any(not dish['pricingReady'] for dish in self.menu(s,catalog)):
            s['warnings'].append('Một số nguyên liệu chưa có giá gói mua. Tổng dự chi hiện chưa đầy đủ; cần cập nhật giá trước khi chốt thực đơn.')
        if s['hasPlan'] and any(not meal for day,meals in s['dailyMenus'].items() if int(day)>=s['day'] for meal in meals):
            s['warnings'].append('Chưa đủ món phù hợp cho mọi bữa. Hãy xem lại nguyên liệu loại trừ hoặc bổ sung danh mục.')

        from backend.cycle_finance import derive
        derive(self,s,catalog)
        if s.get('cycleRecords'):derive_store(self,s,catalog)

    def _project(self,s,catalog):
        # Only virtual lots/cash change here. Never reuse stock independently for each day.
        temp=deepcopy(s);cash=s['summary']['remaining'];groups=[]
        for day in range(s['day'],s['days']+1):
            interval=3 if s.get('hasFridge') is not False else 1
            start=((day-1)//interval)*interval+1
            if not groups or groups[-1]['start']!=start:
                available=max(0,s['summary']['cycleRemaining']) if start==s['summary']['cycleStart'] else max(0,cash*min(interval,s['days']-day+1)//(s['days']-day+1))
                groups.append({'start':start,'available':available,'estimated':0,'days':{}})
            if day in s['consumedDays']:continue
            rows=self.shopping(temp,catalog,day)
            price=sum(r['cost'] for r in rows);groups[-1]['estimated']+=price;groups[-1]['days'][str(day)]=price;cash-=price
            for row in rows:
                if row['bought']:
                    temp['fridge'].append(set_lot({'id':'projection','key':row['key'],'expiry':day+row['life']-1},parse_quantity(row['boughtExact'])))
                need=parse_quantity(row['needExact'])
                for lot in sorted(temp['fridge'],key=lambda i:i['expiry']):
                    if lot['key']==row['key'] and lot['expiry']>=day:
                        used=min(read_lot(lot),need);set_lot(lot,read_lot(lot)-used);need-=used
            temp['fridge']=[i for i in temp['fridge'] if i['qty']>0]
        return groups

    def _generate(self,s,catalog,start,end):
        if s.get('suggestionPolicy')=='kien':
            from backend.meal_suggest import generate
            return generate(self,s,catalog,start,end)
        # Legacy plans retain their existing generator.
        # Deterministic greedy ranking; no fabricated template or bypass of hard filters.
        for day in range(start,end+1):
            used=set();previous={id for m in s['dailyMenus'].get(str(day-1),[]) for id in m}
            result=[]
            for slot in range(s['meals']):
                pool=[d for d in catalog['dishes'] if self.allowed(d,s,catalog) and tailored(d,s,catalog)['pricingReady'] and d['id'] not in used]
                def rank(d):
                    active_needs=tailored(d,s,catalog)['needs']
                    stock=sum(min(q,sum(i['qty'] for i in usable_lots(s,day) if i['key']==k))/q
                              for k,q in active_needs.items())/max(1,len(active_needs))
                    purchase_cost=sum(math.ceil(max(0,q-sum(i['qty'] for i in usable_lots(s,day) if i['key']==k))
                                                /catalog['ingredients'][k]['pack'])*catalog['ingredients'][k]['price']
                                      for k,q in active_needs.items())
                    return (d['id'] in previous,-(d['id'] in s['favorites']),-stock,purchase_cost,d['cost'],d['id'])
                pool.sort(key=rank)
                chosen=pool[0]['id'] if pool else None
                result.append([chosen] if chosen else [])
                if chosen:used.add(chosen)
            s['dailyMenus'][str(day)]=result

    def _deduct_dish_ingredients(self, s, dish_needs):
        deducted = []
        for key, need_amount in (dish_needs or {}).items():
            remaining = parse_quantity(need_amount, internal=True)
            if not remaining or remaining <= 0:
                continue
            matching_lots = [lot for lot in usable_lots(s,s['day']) if str(lot['key']) == str(key)]
            matching_lots.sort(key=lambda x: x.get('expiry', 999999))
            for lot in matching_lots:
                if remaining <= 0:
                    break
                avail = read_lot(lot)
                if avail > 0:
                    take = min(avail, remaining)
                    set_lot(lot, avail - take)
                    remaining -= take
                    deducted.append({
                        'lotId': lot['id'],
                        'key': str(key),
                        'qty': canonical(take),
                        'expiry': lot['expiry'],
                        'origin': lot.get('origin', 'manual')
                    })
        s['fridge'] = [lot for lot in s['fridge'] if read_lot(lot) > 0]
        return deducted

    def _restore_deducted_ingredients(self, s, deducted_list):
        for item in (deducted_list or []):
            lot_id = item.get('lotId')
            qty_val = parse_quantity(item.get('qty', 0), internal=True)
            if not qty_val or qty_val <= 0:
                continue
            found = next((lot for lot in s['fridge'] if lot['id'] == lot_id), None)
            if found:
                set_lot(found, read_lot(found) + qty_val)
            else:
                s['fridge'].append(set_lot({
                    'id': lot_id or uuid.uuid4().hex,
                    'key': str(item['key']),
                    'expiry': item.get('expiry', s['day'] + 3),
                    'origin': item.get('origin', 'manual')
                }, qty_val))

    def _write(self,db,account,s):
        db.execute('UPDATE account_settings SET version=version+1,theme=?,area=?,unit=?,reminders=?,read_notifications=? WHERE account_id=?',
                   (s['theme'],'',s['unit'],int(s['reminders']),int(s['readNotifications']),account))
        db.execute('DELETE FROM favorites WHERE account_id=?',(account,))
        db.executemany('INSERT INTO favorites VALUES(?,?)',[(account,id) for id in s['favorites']])
        if s['hasPlan']:
            extra={k:s[k] for k in ('nutritionLevel','allergyNotes','dislikedKeys','dislikedDishNames','setupProfile','dayMealCounts','suggestionPolicy','shoppingPolicy','hasVehicle','hasFridge','portionPolicy','portionLevelsByDay','portionPoliciesByDay') if k in s}
            db.execute('UPDATE plans SET setup_json=? WHERE id=? AND account_id=?',(json.dumps(extra,ensure_ascii=False),s['planId'],account))
            db.execute('UPDATE plans SET budget=?,days=?,day=?,meals=?,nutrition=?,preferences_json=?,excluded_json=?,confirmed_days_json=?,allergies_json=? WHERE id=? AND account_id=?',
                       (s['budget'],s['days'],s['day'],s['meals'],s['nutrition'],json.dumps(s['preferences']),json.dumps(s['excluded']),json.dumps(s['confirmedDays']),json.dumps(s['allergies']),s['planId'],account))
            db.execute('DELETE FROM plan_meals WHERE plan_id=?',(s['planId'],))
            db.executemany('INSERT INTO plan_meals VALUES(?,?,?,?,?)',[(s['planId'],int(day),slot,id,pos)
                           for day,meals in s['dailyMenus'].items() for slot,ids in enumerate(meals) for pos,id in enumerate(ids)])
            for log in s['logs']:
                db.execute('INSERT OR IGNORE INTO purchases(id,plan_id,day,planned,actual,names_json,dish_ids_json,coverage_end,recorded_at) VALUES(?,?,?,?,?,?,?,?,?)',(log['id'],s['planId'],log['day'],log['planned'],log['actual'],json.dumps(log['names'],ensure_ascii=False),json.dumps(log['dishIds']),log.get('coverageEnd'),int(time.time())))
                for key,quantity in log.get('items',{}).items():
                    exact=parse_quantity(log.get('itemsExact',{}).get(key,quantity),internal=True)
                    db.execute('INSERT OR IGNORE INTO purchase_items(purchase_id,ingredient_id,quantity,quantity_exact) VALUES(?,?,?,?)',(log['id'],key,mirror(exact),canonical(exact)))
        db.execute('DELETE FROM inventory_lots WHERE account_id=?',(account,))
        db.executemany('INSERT INTO inventory_lots(id,account_id,ingredient_id,quantity,expiry,origin,quantity_exact) VALUES(?,?,?,?,?,?,?)',[(i['id'],account,i['key'],mirror(read_lot(i)),i['expiry'],i.get('origin','manual'),canonical(read_lot(i))) for i in s['fridge']])

    def command(self,account,version,action,p,*,session_hash=None):
        self.purge_suggestion_proofs()
        try:
            return self._command(account,version,action,p,session_hash=session_hash)
        except Exception:
            # Business rollback must not resurrect expired provider content.
            try:self.locations.purge()
            except LocationError:pass
            raise

    def _command(self,account,version,action,p,*,session_hash=None):
        if not isinstance(p,dict):raise ValueError('Dữ liệu yêu cầu không hợp lệ.')
        operation_id = digest = None
        if action in ('setup_plan','apply_cycle_suggestion'):
            operation_id=normalize_uuid(p.get('operationId'))
            digest=request_hash({'version':version,'action':action,'payload':p})
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            from backend.shopping_tracking import replay as replay_shopping
            if replay_shopping(db,account,version,action,p):
                return self._snapshot(db,account)
            if operation_id:
                receipt=self.locations.get_operation(db,account,operation_id,digest)
                if receipt:
                    self._check_receipt(db,account,receipt)
                    return {'state':self._snapshot(db,account),'receipt':receipt,'replayed':True}
            s=self._read(db,account);catalog=self.catalog(db);dishes={d['id']:d for d in catalog['dishes']}
            if type(version) is not int or version!=s['version']:raise Conflict('Dữ liệu đã thay đổi. Hãy tải lại rồi thử lại.')
            if s.get('shoppingTrip') and (action in ('confirm_cycle','purchase_cycle',
                    'menu_add','menu_remove','menu_replace','replace_day_menu','generate','update_plan')
                    or action=='setup_plan' and p.get('mode')=='edit' and p.get('planIntent')!='unchanged'):
                raise SuggestionError('Đợt này đã bắt đầu đi chợ. Hãy tiếp tục theo tiến độ đã lưu.', 'SHOPPING_LOCKED',409)
            if action=='apply_cycle_suggestion' or (action=='setup_plan' and p.get('proposalId')):
                from backend.cycle_suggestions import apply as apply_suggestion
                return apply_suggestion(self,db,account,s,session_hash,p,action,digest)
            choice=None
            if action=='setup_plan':
                if p.get('planIntent') not in ('apply','unchanged'):
                    raise LocationError('Ý định lưu kế hoạch không hợp lệ.','PLAN_INVALID')
                if p.get('planIntent')=='unchanged':
                    if set(p)-{'operationId','mode','planIntent','planId','location'}:
                        raise LocationError('Chỉ đổi nơi ở không được kèm thay đổi kế hoạch.','PLAN_FIELDS_NOT_ALLOWED')
                    if p.get('mode')!='edit' or not s['hasPlan'] or s['completed']:
                        raise LocationError('Không có kế hoạch đang hoạt động để cập nhật.','PLAN_INVALID')
                    if p.get('planId')!=s['planId']:
                        raise LocationError('Kế hoạch đã thay đổi. Hãy tải lại và rà soát.','PLAN_CONFLICT',409)
                    choice=self.locations.resolve(db,account,session_hash,p.get('location'))
                    self.locations.save(db,account,choice)
                    db.execute('UPDATE account_settings SET version=version+1 WHERE account_id=?',(account,))
                    receipt=self.locations.record_operation(db,account,operation_id,digest,s['planId'],s['version']+1)
                    return {'state':self._snapshot(db,account),'receipt':receipt,'replayed':False}
                choice=self.locations.resolve(db,account,session_hash,p.get('location'))
            elif action in ('create_plan','update_plan'):
                choice=self.locations.resolve(db,account,session_hash,{'intent':'reuse','inputAddress':s['location']['rawAddress']})
            from backend import cycle_finance
            from backend.cycle_suggestions import is_store_cycle
            before=deepcopy(s)
            cycle_finance.guard(s,action,p)
            if s['hasPlan'] and is_store_cycle(s):
                if action in ('confirm_cycle','purchase_cycle'):
                    from backend.cycle_suggestions import current_witness
                    current_witness(self,s,catalog)
                    if p.get('basketVersion')!=s['cycleFinance']['basketVersion']:
                        raise SuggestionError('Phiên bản giỏ mua đã đổi.','SUGGESTION_STALE',409)
                if action in ('generate','confirm','purchase','update_plan'):
                    raise SuggestionError('Hãy tìm hoặc xác nhận theo giỏ cửa hàng của đợt hiện tại.','SUGGESTION_REQUIRED',409)
                if action in ('menu_add','menu_remove','menu_replace','replace_day_menu'):
                    first,last=cycle_finance.bounds(s)
                    if not first<=p.get('day',s['day'])<=last:
                        raise SuggestionError('Chỉ thay món của chu kỳ đến lượt.','SUGGESTION_REQUIRED',409)
            from backend.shopping_tracking import ACTIONS as shopping_actions, command as shopping_command
            if action in shopping_actions:
                shopping_command(self,db,account,s,catalog,action,p)
            elif action in ('confirm_cycle','purchase_cycle'):
                if is_store_cycle(s):
                    from backend.cycle_suggestions import command as store_command
                    store_command(self,db,s,catalog,action,p)
                else:cycle_finance.command(self,s,catalog,action,p)
            elif action in ('record_cooked_meal','skip_cooked_meal'):
                from backend.next_cycle import guard_preview_action
                guard_preview_action(s,s['day'])
                overview.record_meal(db,s,p,cooked=action=='record_cooked_meal')
            elif action=='save_overview_goal':
                overview.save_goal(db,account,p)
            elif action=='setup_plan':
                s=save_setup(self,db,account,s,p,catalog)
                if p.get('mode')=='edit':cycle_finance.preserve_paid_menus(before,s,self,catalog)
            elif action=='replace_day_menu':
                if not s['hasPlan'] or s['completed']:raise ValueError('Không có kế hoạch đang hoạt động.')
                day=integer(p.get('day'),s['day'],s['days'],'Ngày')
                if day in s['consumedDays'] or any(l['day']==day for l in s['logs']):raise ValueError('Ngày đã ghi mua hoặc sử dụng không được đổi thực đơn.')
                menus=p.get('menus')
                validate_day_menu(self,catalog,s,menus)
                s['dailyMenus'][str(day)]=menus
                s['confirmedDays']=[d for d in s['confirmedDays'] if d!=day]
            elif action in ('create_plan','update_plan'):
                budget=integer(p.get('budget'),1,100000000,'Ngân sách');days=integer(p.get('days'),3,360,'Số ngày')
                if days%3 or p.get('meals',3)!=3:raise ValueError('Kế hoạch cần số ngày là bội số của 3 và 3 bữa/ngày.')
                prefs=p.get('preferences',[]);excluded=p.get('excluded',[]);allergies=p.get('allergies',s.get('allergies',[]))
                if not isinstance(prefs,list) or len(prefs)>30 or any(not isinstance(v,str) or len(v)>60 for v in prefs):raise ValueError('Sở thích không hợp lệ.')
                allowed_prefs={'Nhiều rau','Mặc định','Nhiều đạm','Ít cay','Không trứng','Không hải sản','Không thịt bò','Không thịt heo','Không thịt gà','Ăn chay'}
                if any(v not in allowed_prefs for v in prefs):raise ValueError('Lựa chọn sở thích không được hỗ trợ.')
                prefs=list(dict.fromkeys(v for v in prefs if v not in ('Nhiều rau','Mặc định')))
                if p.get('nutrition','Tiết kiệm') not in ('Tiết kiệm','Cân bằng','Nhiều đạm'):raise ValueError('Ưu tiên ăn uống không hợp lệ.')
                if not isinstance(excluded,list) or any(not isinstance(k,str) or k not in catalog['ingredients'] for k in excluded):raise ValueError('Nguyên liệu loại trừ không hợp lệ.')
                if not isinstance(allergies,list) or any(not isinstance(k,str) or k not in catalog['ingredients'] for k in allergies):raise ValueError('Nguyên liệu dị ứng không hợp lệ.')
                if action=='update_plan' and s['completed']:raise ValueError('Kế hoạch đã hoàn tất. Hãy tạo kế hoạch mới.')
                if action=='create_plan' or not s['hasPlan']:
                    carried=deepcopy(s['fridge'])
                    for lot in carried:lot['expiry']=lot['expiry']-s['day']+1
                    db.execute('UPDATE plans SET active=0 WHERE account_id=? AND active=1',(account,))
                    id=uuid.uuid4().hex
                    db.execute('INSERT INTO plans(id,account_id,active,budget,days,day,meals,nutrition,preferences_json,excluded_json,confirmed_days_json,created_at,allergies_json) VALUES(?,?,1,?,?,1,3,?,?,?, ?,?,?)',
                               (id,account,budget,days,str(p.get('nutrition','Tiết kiệm'))[:60],json.dumps(prefs),json.dumps(excluded),'[]',int(self._now()),json.dumps(allergies)))
                    s=self._read(db,account)
                    s['fridge']=carried
                else:
                    if days<s['day'] or budget<sum(l['actual'] for l in s['logs']):raise ValueError('Kế hoạch mới không được nhỏ hơn số ngày hoặc tiền đã dùng.')
                    s.update(budget=budget,days=days,preferences=prefs,excluded=excluded,allergies=allergies,nutrition=str(p.get('nutrition','Tiết kiệm'))[:60])
                self._generate(s,catalog,s['day']+(1 if s['checkedOut'] or s['consumed'] else 0),days)
                s['confirmedDays']=[d for d in s['confirmedDays'] if d<s['day'] or (d==s['day'] and (s['checkedOut'] or s['consumed']))]
            elif action=='settings':
                if any(key in p for key in ('area','location','rawAddress','latitude','longitude')):
                    raise LocationError('Hãy thay nơi ở trong form thiết lập kế hoạch.','LOCATION_EDIT_NOT_ALLOWED')
                if p.get('theme',s['theme']) not in ('light','dark') or p.get('unit',s['unit']) not in ('g','kg'):raise ValueError('Cài đặt không hợp lệ.')
                for key in ('theme','unit','reminders'):
                    if key in p:
                        if key=='area' and (not isinstance(p[key],str) or len(p[key])>100):raise ValueError('Khu vực không hợp lệ.')
                        if key=='reminders' and type(p[key]) is not bool:raise ValueError('Nhắc nhở không hợp lệ.')
                        s[key]=p[key]
            elif action=='favorite':
                id=p.get('dish_id')
                if type(id) is not int or id not in dishes:raise ValueError('Món không tồn tại.')
                s['favorites'].remove(id) if id in s['favorites'] else s['favorites'].append(id)
            elif action=='notifications_read':s['readNotifications']=True
            elif action=='inventory_add':
                if not s.get('hasFridge',True):raise ValueError('Chế độ không có tủ lạnh đang bật; không thể thêm tồn kho.')
                key=p.get('key');quantity=p.get('qty');life=integer(p.get('life'),1,365,'Hạn dùng')
                if not isinstance(key,str) or key not in catalog['ingredients']:raise ValueError('Nguyên liệu/số lượng không hợp lệ.')
                quantity=parse_quantity(quantity,allow_fraction=False,positive=True)
                if quantity>1000000:raise ValueError('Lượng nguyên liệu quá lớn.')
                s['fridge'].append(set_lot({'id':uuid.uuid4().hex,'key':key,'expiry':s['day']+life-1,'origin':'manual'},quantity))
            elif action=='inventory_update':
                if not s.get('hasFridge',True):raise ValueError('Chế độ không có tủ lạnh đang bật; tồn kho không được quản lý trong chế độ này.')
                target_lot=next((i for i in s['fridge'] if i['id']==p.get('id')),None)
                if target_lot is None:raise ValueError('Không tìm thấy lô nguyên liệu.')
                quantity=parse_quantity(p.get('qty'),allow_fraction=True,positive=True)
                if quantity>1000000:raise ValueError('Lượng nguyên liệu quá lớn.')
                set_lot(target_lot,quantity)
                if p.get('life') is not None:
                    life=integer(p.get('life'),1,365,'Hạn dùng')
                    target_lot['expiry']=s['day']+life-1
            elif action=='inventory_remove':
                if not s.get('hasFridge',True):raise ValueError('Chế độ không có tủ lạnh đang bật; tồn kho không được quản lý trong chế độ này.')
                target_lot=next((i for i in s['fridge'] if i['id']==p.get('id')),None)
                if target_lot is None:raise ValueError('Không tìm thấy lô nguyên liệu.')
                if p.get('qty') is not None and str(p.get('qty')).strip()!='':
                    deduct_qty=parse_quantity(p.get('qty'),allow_fraction=True,positive=True)
                    rem_qty=read_lot(target_lot)-deduct_qty
                    if rem_qty>0:
                        set_lot(target_lot,rem_qty)
                    else:
                        s['fridge']=[i for i in s['fridge'] if i['id']!=p['id']]
                else:
                    s['fridge']=[i for i in s['fridge'] if i['id']!=p['id']]
            elif action=='clear_plan':
                carried=deepcopy(s['fridge'])
                for lot in carried:lot['expiry']=lot['expiry']-s['day']+1
                db.execute('UPDATE plans SET active=0 WHERE account_id=? AND active=1',(account,));s=self._read(db,account);s['fridge']=carried
            elif action in ('menu_add','menu_remove','menu_replace','generate','confirm','purchase','consume_day'):
                if not s['hasPlan']:raise ValueError('Hãy tạo kế hoạch trước.')
                if s['completed']:raise ValueError('Kế hoạch đã hoàn tất. Hãy tạo kế hoạch mới để tiếp tục.')
                day=integer(p.get('day',s['day']),s['day'],s['days'],'Ngày')
                if action in ('purchase','consume_day') and any(not self.allowed(d,s,catalog) for d in self.menu(s,catalog,day)):raise ValueError('Món không còn phù hợp với nguyên liệu cần tránh.')
                if action in ('purchase','consume_day') and day!=s['day']:raise ValueError('Chỉ ghi giao dịch cho ngày hiện tại.')
                if action in ('menu_add','menu_remove','menu_replace','generate','confirm') and any(l['day']==day for l in s['logs']):raise ValueError('Ngày đã ghi mua không được đổi thực đơn.')
                if action.startswith('menu_'):
                    slot=integer(p.get('slot'),0,s['meals']-1,'Bữa');id=p.get('dish_id')
                    if type(id) is not int or id not in dishes:raise ValueError('Không tìm thấy món.')
                    meal=s['dailyMenus'][str(day)][slot]
                    if action=='menu_remove':
                        if id not in meal:raise ValueError('Món không có trong bữa.')
                        meal.remove(id)
                    else:
                        if not self.allowed(dishes[id],s,catalog):raise ValueError('Món chứa nguyên liệu bị loại trừ.')
                        if action=='menu_replace':
                            old=p.get('old_id')
                            if id in meal and id!=old:raise ValueError('Món này đã có trong bữa.')
                            if old in meal:meal[meal.index(old)]=id
                            elif not meal:meal.append(id)
                            else:raise ValueError('Món cần thay đã thay đổi. Hãy tải lại.')
                        elif id not in meal:
                            if len(meal)>=10:raise ValueError('Bữa ăn đã đạt giới hạn món.')
                            meal.append(id)
                    s['confirmedDays']=[d for d in s['confirmedDays'] if d!=day]
                elif action=='generate':
                    self._generate(s,catalog,day,day);s['confirmedDays']=[d for d in s['confirmedDays'] if d!=day]
                elif action=='confirm':
                    if any(not dish['pricingReady'] for dish in self.menu(s,catalog,day)):
                        raise ValueError('Món có nguyên liệu chưa có giá gói mua. Cần cập nhật giá trước khi kiểm tra ngân sách và chốt thực đơn.')
                    meals=s['dailyMenus'][str(day)]
                    if any(not meal for meal in meals) or any(not self.allowed(d,s,catalog) for d in self.menu(s,catalog,day)):raise ValueError('Hãy chọn đủ món phù hợp cho các bữa trong kế hoạch.')
                    if sum(row['cost'] for row in self.shopping(s,catalog,day))>s['summary']['remaining']:raise ValueError('Tiền dự kiến mua vượt số dư.')
                    if s.get('setupProfile')=='vi':
                        if sum(row['cost'] for row in self.shopping(s,catalog,day))>s['summary']['allowance']:raise ValueError('Dự chi vượt định mức mỗi ngày. Hãy đổi món hoặc sửa kế hoạch.')
                    else:
                        group=next(c for c in s['cycles'] if c['start']==((day-1)//3)*3+1)
                        if group['estimated']>group['available']:raise ValueError('Dự kiến mua của chu kỳ 3 ngày vượt hạn mức. Hãy đổi món hoặc điều chỉnh kế hoạch.')
                    if day not in s['confirmedDays']:s['confirmedDays'].append(day)
                elif action=='purchase':
                    if s['checkedOut']:raise ValueError('Ngày này đã ghi mua, không ghi lặp.')
                    if not s['confirmed']:raise ValueError('Hãy xác nhận thực đơn trước.')
                    actual=integer(p.get('actual'),0,s['summary']['remaining'],'Tiền thực chi')
                    quantities=p.get('quantities',{})
                    quantities_exact={}
                    if not isinstance(quantities,dict):raise ValueError('Lượng mua không hợp lệ.')
                    rows=self.shopping(s,catalog)
                    if any(k not in {r['key'] for r in rows} for k in quantities):raise ValueError('Chỉ ghi nguyên liệu trong danh sách mua.')
                    for row in rows:
                        quantity=parse_quantity(quantities.get(row['key'],row['bought']),allow_fraction=False)
                        if quantity<parse_quantity(row['buy']) or quantity>1000000:raise ValueError('Lượng mua chưa đủ hoặc không hợp lệ.')
                        quantities[row['key']]=mirror(quantity)
                        quantities_exact[row['key']]=canonical(quantity)
                        if quantity:s['fridge'].append(set_lot({'id':uuid.uuid4().hex,'key':row['key'],'expiry':s['day']+row['life']-1,'origin':f"purchase-daily:{s['planId']}:{s['day']}" if s.get('hasFridge') is False else 'purchase'},quantity))
                    menu=self.menu(s,catalog)
                    s['logs'].append({'id':uuid.uuid4().hex,'day':s['day'],'planned':sum(r['cost'] for r in rows),'actual':actual,
                                      'names':[d['name'] for d in menu],'dishIds':[d['id'] for d in menu],'items':quantities,'itemsExact':quantities_exact})
                elif action=='consume_day':
                    from backend.next_cycle import guard_preview_action
                    guard_preview_action(s,day)
                    if s['consumed']:raise ValueError('Ngày này đã ghi dùng nguyên liệu.')
                    if not s['confirmed']:raise ValueError('Hãy chốt thực đơn trước khi ghi dùng.')
                    used={}
                    for row in self.shopping(s,catalog):
                        if row['buy']>0:raise ValueError('Chưa đủ nguyên liệu để nấu. Hãy cập nhật mua hoặc tủ lạnh.')
                        remaining=parse_quantity(row['needExact'])
                        for lot in sorted(usable_lots(s,s['day']),key=lambda i:i['expiry']):
                            if lot['key']==row['key'] and lot['expiry']>=s['day']:
                                quantity=min(read_lot(lot),remaining);set_lot(lot,read_lot(lot)-quantity);remaining-=quantity
                                if quantity:used[lot['id']]=canonical(quantity)
                    s['fridge']=[i for i in s['fridge'] if i['qty']>0]
                    db.execute('INSERT INTO day_consumptions VALUES(?,?,?)',(s['planId'],s['day'],json.dumps(used)))
            elif action == 'mark_dish_cooked':
                if not s['hasPlan']:raise ValueError('Hãy tạo kế hoạch trước.')
                day = integer(p.get('day'), 1, s['days'], 'Ngày')
                from backend.next_cycle import guard_preview_action
                guard_preview_action(s,day)
                slot = integer(p.get('slot'), 0, s['meals'] - 1, 'Bữa')
                dish_id = p.get('dishId') or p.get('dish_id')
                if type(dish_id) is not int or dish_id not in dishes:raise ValueError('Không tìm thấy món ăn.')
                cooked = bool(p.get('cooked', True))
                rating = p.get('rating')
                if rating is not None:
                    rating = integer(rating, 1, 5, 'Đánh giá')
                comment = (p.get('comment') or '').strip()
                now_ts = int(time.time())
                row = db.execute('SELECT * FROM dish_reviews WHERE plan_id=? AND day=? AND slot=? AND dish_id=?',
                                 (s['planId'], day, slot, dish_id)).fetchone()
                if cooked:
                    if not row or not row['cooked']:
                        dish_obj = dishes.get(dish_id)
                        deducted = self._deduct_dish_ingredients(s, dish_obj.get('needs', {}) if dish_obj else {})
                        db.execute('''
                            INSERT INTO dish_reviews(account_id, plan_id, day, slot, dish_id, cooked, rating, comment, cooked_at, deducted_lots_json, created_at, updated_at)
                            VALUES(?,?,?,?,?,1,?,?,?,?,?,?)
                            ON CONFLICT(plan_id, day, slot, dish_id) DO UPDATE SET
                                cooked=1,
                                rating=COALESCE(excluded.rating, dish_reviews.rating),
                                comment=CASE WHEN excluded.comment != '' THEN excluded.comment ELSE dish_reviews.comment END,
                                cooked_at=COALESCE(dish_reviews.cooked_at, excluded.cooked_at),
                                deducted_lots_json=excluded.deducted_lots_json,
                                updated_at=excluded.updated_at
                        ''', (account, s['planId'], day, slot, dish_id, rating, comment, now_ts, json.dumps(deducted, ensure_ascii=False), now_ts, now_ts))
                        db.execute('INSERT OR IGNORE INTO cooked_meals (plan_id, day, slot, local_day) VALUES (?, ?, ?, ?)',
                                   (s['planId'], day, slot, overview.local_now().date().isoformat()))
                    else:
                        db.execute('''
                            UPDATE dish_reviews SET
                                rating=COALESCE(?, rating),
                                comment=CASE WHEN ? != '' THEN ? ELSE comment END,
                                updated_at=?
                            WHERE plan_id=? AND day=? AND slot=? AND dish_id=?
                        ''', (rating, comment, comment, now_ts, s['planId'], day, slot, dish_id))
                else:
                    if row and row['cooked']:
                        deducted = json.loads(row['deducted_lots_json'] or '[]')
                        self._restore_deducted_ingredients(s, deducted)
                        db.execute('''
                            UPDATE dish_reviews SET cooked=0, deducted_lots_json='[]', updated_at=?
                            WHERE plan_id=? AND day=? AND slot=? AND dish_id=?
                        ''', (now_ts, s['planId'], day, slot, dish_id))
            elif action == 'batch_mark_dishes_cooked':
                if not s['hasPlan']:raise ValueError('Hãy tạo kế hoạch trước.')
                items = p.get('items', [])
                if not isinstance(items, list):raise ValueError('Danh sách món không hợp lệ.')
                now_ts = int(time.time())
                local_day_str = overview.local_now().date().isoformat()
                for item in items:
                    day = integer(item.get('day'), 1, s['days'], 'Ngày')
                    from backend.next_cycle import guard_preview_action
                    guard_preview_action(s,day)
                    slot = integer(item.get('slot'), 0, s['meals'] - 1, 'Bữa')
                    dish_id = item.get('dishId') or item.get('dish_id')
                    if type(dish_id) is not int or dish_id not in dishes:continue
                    row = db.execute('SELECT * FROM dish_reviews WHERE plan_id=? AND day=? AND slot=? AND dish_id=?',
                                     (s['planId'], day, slot, dish_id)).fetchone()
                    if not row or not row['cooked']:
                        dish_obj = dishes.get(dish_id)
                        deducted = self._deduct_dish_ingredients(s, dish_obj.get('needs', {}) if dish_obj else {})
                        db.execute('''
                            INSERT INTO dish_reviews(account_id, plan_id, day, slot, dish_id, cooked, rating, comment, cooked_at, deducted_lots_json, created_at, updated_at)
                            VALUES(?,?,?,?,?,1,NULL,'',?,?,?,?)
                            ON CONFLICT(plan_id, day, slot, dish_id) DO UPDATE SET
                                cooked=1,
                                cooked_at=COALESCE(dish_reviews.cooked_at, excluded.cooked_at),
                                deducted_lots_json=excluded.deducted_lots_json,
                                updated_at=excluded.updated_at
                        ''', (account, s['planId'], day, slot, dish_id, now_ts, json.dumps(deducted, ensure_ascii=False), now_ts, now_ts))
                        db.execute('INSERT OR IGNORE INTO cooked_meals (plan_id, day, slot, local_day) VALUES (?, ?, ?, ?)',
                                   (s['planId'], day, slot, local_day_str))
            elif action == 'save_dish_review':
                if not s['hasPlan']:raise ValueError('Hãy tạo kế hoạch trước.')
                day = integer(p.get('day'), 1, s['days'], 'Ngày')
                from backend.next_cycle import guard_preview_action
                guard_preview_action(s,day)
                slot = integer(p.get('slot'), 0, s['meals'] - 1, 'Bữa')
                dish_id = p.get('dishId') or p.get('dish_id')
                if type(dish_id) is not int or dish_id not in dishes:raise ValueError('Không tìm thấy món ăn.')
                rating = integer(p.get('rating'), 1, 5, 'Đánh giá')
                comment = (p.get('comment') or '').strip()
                now_ts = int(time.time())
                row = db.execute('SELECT * FROM dish_reviews WHERE plan_id=? AND day=? AND slot=? AND dish_id=?',
                                 (s['planId'], day, slot, dish_id)).fetchone()
                if not row or not row['cooked']:
                    dish_obj = dishes.get(dish_id)
                    deducted = self._deduct_dish_ingredients(s, dish_obj.get('needs', {}) if dish_obj else {})
                    db.execute('''
                        INSERT INTO dish_reviews(account_id, plan_id, day, slot, dish_id, cooked, rating, comment, cooked_at, deducted_lots_json, created_at, updated_at)
                        VALUES(?,?,?,?,?,1,?,?,?,?,?,?)
                        ON CONFLICT(plan_id, day, slot, dish_id) DO UPDATE SET
                            cooked=1, rating=excluded.rating, comment=excluded.comment,
                            cooked_at=COALESCE(dish_reviews.cooked_at, excluded.cooked_at),
                            deducted_lots_json=excluded.deducted_lots_json,
                            updated_at=excluded.updated_at
                    ''', (account, s['planId'], day, slot, dish_id, rating, comment, now_ts, json.dumps(deducted, ensure_ascii=False), now_ts, now_ts))
                    db.execute('INSERT OR IGNORE INTO cooked_meals (plan_id, day, slot, local_day) VALUES (?, ?, ?, ?)',
                               (s['planId'], day, slot, overview.local_now().date().isoformat()))
                else:
                    db.execute('''
                        UPDATE dish_reviews SET rating=?, comment=?, updated_at=?
                        WHERE plan_id=? AND day=? AND slot=? AND dish_id=?
                    ''', (rating, comment, now_ts, s['planId'], day, slot, dish_id))
            else:raise ValueError('Thao tác không được hỗ trợ.')
            if action=='update_plan':cycle_finance.preserve_paid_menus(before,s,self,catalog)
            if s['hasPlan'] and is_store_cycle(s) and action in ('menu_add','menu_remove','menu_replace','replace_day_menu'):
                start,end=cycle_finance.bounds(s)
                db.execute("UPDATE plan_cycles SET status='needs_recheck',basket_version=basket_version+1,verified_at=NULL WHERE plan_id=? AND cycle_start=? AND status!='purchased'",(s['planId'],start))
                s['confirmedDays']=[d for d in s['confirmedDays'] if d<start or d>end]
            self._write(db,account,s)
            if action in ('confirm_cycle','purchase_cycle') and is_store_cycle(s):
                fault=getattr(self,'suggestion_fault',None)
                if action=='purchase_cycle' and fault:fault('before_purchase_commit')
                self.locations.resolve(db,account,session_hash,dict(intent='reuse',inputAddress=s['location']['rawAddress']))
            if action in ('create_plan','update_plan'):
                self.locations.save(db,account,choice)  # Recheck live TTL after generation/writes.
            if action=='setup_plan':
                self.locations.save(db,account,choice)
                receipt=self.locations.record_operation(db,account,operation_id,digest,s['planId'],s['version']+1)
                return {'state':self._snapshot(db,account),'receipt':receipt,'replayed':False}
            return self._snapshot(db, account)

    @staticmethod
    def _check_receipt(db,account,receipt):
        version=db.execute('SELECT version FROM account_settings WHERE account_id=?',(account,)).fetchone()
        plan=db.execute('SELECT account_id FROM plans WHERE id=?',(receipt['planId'],)).fetchone()
        if not version or version[0]<receipt['appliedVersion'] or not plan or plan[0]!=account:
            raise LocationError('Dữ liệu khôi phục chưa đồng bộ. Cần đối chiếu database phía máy chủ.',
                                'STORAGE_RECONCILIATION_REQUIRED',409)

    def location_receipt(self,account,operation_id):
        operation_id=normalize_uuid(operation_id)
        with self.connect() as db:
            receipt=self.locations.get_operation(db,account,operation_id)
            if not receipt:return {'status':'unknown','operationId':operation_id}
            self._check_receipt(db,account,receipt)
            return {'status':'committed','receipt':receipt,'state':self._snapshot(db,account)}

    def _location_provider(self):
        if self.geocoder is None:
            from backend.geocoding import NominatimGeocoder
            self.geocoder=NominatimGeocoder()
        return self.geocoder

    def _location_service_mode(self):
        provider=self._location_provider()
        if not getattr(provider,'configured',True):return 'unconfigured'
        return 'public' if getattr(provider,'is_public',False) else 'private'

    def geocode(self,account,session_hash,address,request_id):
        return self.locations.geocode(account,session_hash,address,request_id,self._location_provider())

    def _decorate_suggestion(self,account,session,job):
        self.purge_suggestion_proofs()
        value=deepcopy(job)
        request=(value.get('draft') or {}).get('request',{})
        location=request.get('location',{})
        value['locationConfirmationRequired']=location.get('intent')!='reuse'
        remembered=self._suggestion_proofs.get(value['jobId'])
        now=self.locations._now()
        if remembered and remembered['expiresAt']<=now:
            self._suggestion_proofs.pop(value['jobId'],None)
            remembered=None
        if remembered and remembered['account']==account and remembered['session']==session:
            value.setdefault('draft',{}).setdefault('request',{})['location']=deepcopy(remembered['location'])
            value['locationProofExpiresAt']=remembered['expiresAt']
            value['locationConfirmationRequired']=False
        return value

    def start_suggestion(self,account,session,body):
        self.purge_suggestion_proofs()
        from backend.cycle_suggestions import validate_request,snapshot_metadata
        validate_request(body)
        built={}
        def factory():
            with self.connect() as db:
                db.execute('BEGIN IMMEDIATE')
                meta=snapshot_metadata(self,db,account,session,body)
                built.update(meta)
                return meta
        job,created=self.suggestions.start(account,body,factory)
        if built.get('locationProofExpiresAt'):
            self._suggestion_proofs[job['jobId']]=dict(account=account,session=session,
                location=deepcopy(body['location']),expiresAt=built['locationProofExpiresAt'])
        return self._decorate_suggestion(account,session,job),created

    def get_suggestion(self,account,session,job_id):
        return self._decorate_suggestion(account,session,self.suggestions.get(account,job_id))

    def dish_replacement_context(self,account,session,body):
        from backend.dish_replacement import replacement_context
        return replacement_context(self,account,session,body)

    def list_suggestions(self,account,session=None):
        self.purge_suggestion_proofs()
        return self.suggestions.list(account)

    def purge_suggestion_proofs(self):
        now=self.locations._now()
        with self._suggestion_lock:
            for ident,proof in list(self._suggestion_proofs.items()):
                if proof['expiresAt']<=now:self._suggestion_proofs.pop(ident,None)

    def cancel_suggestion(self,account,job_id,revision):
        return self.suggestions.cancel(account,job_id,revision)

    def messages(self,account):
        def _meta(raw):
            if not raw:
                return {}
            try:
                parsed = json.loads(raw)
                return parsed if isinstance(parsed, dict) else {}
            except (TypeError, ValueError):
                return {}
        with self.connect() as db:
            rows=db.execute('SELECT id,role,content,meta_json FROM chat_messages WHERE account_id=? ORDER BY id DESC LIMIT 100',(account,)).fetchall()
        return [{'id':row['id'],'role':row['role'],'content':row['content'],'meta':_meta(row['meta_json'])} for row in reversed(rows)]

    def chat(self,account,message):
        if not isinstance(message,str) or not 1<=len(message.strip())<=1000:raise ValueError('Tin nhắn cần từ 1 đến 1.000 ký tự.')
        state=self.snapshot(account)
        reply='Bạn có thể quản lý kế hoạch, thực đơn, danh sách mua và tủ lạnh từ các mục bên trái. Trợ lý hiện dùng quy tắc, chưa kết nối AI.'
        if 'tủ' in message.lower() or 'còn' in message.lower():
            catalog=self.catalog()
            items=[catalog['ingredients'][i['key']]['name']+' '+str(i['qty'])+' '+catalog['ingredients'][i['key']]['unit']
                   for i in state['fridge'] if i['expiry']>=state['day']]
            reply='Tủ lạnh còn: '+', '.join(items) if items else 'Tủ lạnh chưa có nguyên liệu còn hạn.'
        with self.connect() as db:
            db.executemany('INSERT INTO chat_messages(account_id,role,content,created_at) VALUES(?,?,?,?)',
                           [(account,'user',message.strip(),int(time.time())),(account,'assistant',reply,int(time.time()))])
        return self.messages(account)

    def feedback(self,account,message):
        if not isinstance(message,str) or not 1<=len(message.strip())<=1000:raise ValueError('Phản hồi cần từ 1 đến 1.000 ký tự.')
        with self.connect() as db:db.execute('INSERT INTO feedback(account_id,content,created_at) VALUES(?,?,?)',(account,message.strip(),int(time.time())))

    def history(self,account):
        from backend.cycle_suggestions import line_from_row
        with self.connect() as db:
            dishes_by_id={r['id']:dict(r) for r in db.execute('SELECT id,name,cost,image FROM dishes')}
            ingredients_by_id={r['id']:dict(r) for r in db.execute('SELECT id,name,unit,pack,price,food_group FROM ingredients')}
            result=[]
            for p in db.execute('SELECT id,budget,days,day,meals,active,created_at,completed_at FROM plans WHERE account_id=? ORDER BY created_at DESC,rowid DESC',(account,)):
                item=dict(p)
                item['completedAt']=item.pop('completed_at')
                item['mealEntries']=[
                    {'day':m['day'],'slot':m['slot'],'dishId':dish['id'],'name':dish['name'],
                     'cost':dish['cost'],'image':dish['image'] or ''}
                    for m in db.execute('SELECT day,slot,dish_id FROM plan_meals WHERE plan_id=? ORDER BY day,slot,position',(p['id'],))
                    if (dish:=dishes_by_id.get(m['dish_id'])) is not None
                ]
                purchases=[]
                for r in db.execute('SELECT id,day,coverage_end,planned,actual,names_json,dish_ids_json FROM purchases WHERE plan_id=? ORDER BY day',(p['id'],)):
                    names=json.loads(r['names_json'] or '[]')
                    dish_ids=json.loads(r['dish_ids_json'] or '[]')
                    if dish_ids:
                        dishes=[]
                        for idx,did in enumerate(dish_ids):
                            dish=dishes_by_id.get(did)
                            if dish is not None:
                                dishes.append({'id':dish['id'],'name':dish['name'],'image':dish['image'] or '','cost':dish['cost']})
                            else:
                                dishes.append({'id':did,'name':names[idx] if idx<len(names) else '','image':'','cost':None})
                    else:
                        dishes=[{'id':None,'name':name,'image':'','cost':None} for name in names]
                    items=[
                        {'ingredientId':ing['id'],'name':ing['name'],'quantity':x['quantity'],
                         'quantityExact':canonical(exact_lot(x['quantity'],x['quantity_exact'])),
                         'unit':ing['unit'],'foodGroup':ing['food_group'] or 'other',
                         'pack':ing['pack'],'price':ing['price']}
                        for x in db.execute('SELECT ingredient_id,quantity,quantity_exact FROM purchase_items WHERE purchase_id=? ORDER BY rowid',(r['id'],))
                        if (ing:=ingredients_by_id.get(x['ingredient_id'])) is not None
                    ]
                    purchases.append({
                        'id':r['id'],'day':r['day'],'coverageEnd':r['coverage_end'],
                        'plannedPurchaseCost':r['planned'],'plannedSource':'ingredients',
                        'actual':r['actual'],'names':names,'dishIds':dish_ids,'dishes':dishes,'items':items,
                        'storeLines':[line_from_row(sr) for sr in db.execute('SELECT * FROM purchase_store_lines WHERE purchase_id=? ORDER BY rowid',(r['id'],))]
                    })
                from backend.shopping_tracking import history_rounds
                item['purchases']=[row for purchase in purchases for row in history_rounds(db,account,purchase)]
                item['spent']=sum(purchase['actual'] for purchase in item['purchases'])
                result.append(item)
            return result

    def purge_accounts(self, account_ids):
        targets = list(dict.fromkeys(
            a for a in (account_ids or ()) if isinstance(a, str) and a
        ))
        if not targets:
            return 0
        target_set = set(targets)
        with self._suggestion_lock:
            for ident, proof in list(self._suggestion_proofs.items()):
                if proof.get('account') in target_set:
                    self._suggestion_proofs.pop(ident, None)
        placeholders = ','.join('?' for _ in targets)
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute(f'DELETE FROM shopping_rounds WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM shopping_trips WHERE account_id IN ({placeholders})', targets)
            plan_ids = [
                r[0] for r in db.execute(
                    f'SELECT id FROM plans WHERE account_id IN ({placeholders})',
                    targets
                )
            ]
            if plan_ids:
                plan_ph = ','.join('?' for _ in plan_ids)
                purchase_ids = [
                    r[0] for r in db.execute(
                        f'SELECT id FROM purchases WHERE plan_id IN ({plan_ph})',
                        plan_ids
                    )
                ]
                if purchase_ids:
                    pur_ph = ','.join('?' for _ in purchase_ids)
                    db.execute(f'DELETE FROM purchase_store_lines WHERE purchase_id IN ({pur_ph})', purchase_ids)
                    db.execute(f'DELETE FROM purchase_items WHERE purchase_id IN ({pur_ph})', purchase_ids)
                db.execute(f'DELETE FROM purchases WHERE plan_id IN ({plan_ph})', plan_ids)
                db.execute(f'DELETE FROM day_consumptions WHERE plan_id IN ({plan_ph})', plan_ids)
                db.execute(f'DELETE FROM plan_meals WHERE plan_id IN ({plan_ph})', plan_ids)
                db.execute(f'DELETE FROM cycle_store_lines WHERE plan_id IN ({plan_ph})', plan_ids)
                db.execute(f'DELETE FROM plan_cycles WHERE plan_id IN ({plan_ph})', plan_ids)
                db.execute(f'DELETE FROM cooked_meals WHERE plan_id IN ({plan_ph})', plan_ids)
                db.execute(f'DELETE FROM skipped_meals WHERE plan_id IN ({plan_ph})', plan_ids)
                db.execute(f'DELETE FROM dish_reviews WHERE plan_id IN ({plan_ph})', plan_ids)
            db.execute(f'DELETE FROM dish_reviews WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM plans WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM inventory_lots WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM favorites WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM chat_messages WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM agent_quotas WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM feedback WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM dashboard_visits WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM dashboard_goals WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM account_settings WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM residence.plan_save_operations WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM residence.geocoding_previews WHERE account_id IN ({placeholders})', targets)
            db.execute(f"DELETE FROM residence.geocoding_usage WHERE scope='account' AND subject_key IN ({placeholders})", targets)
            db.execute(f'DELETE FROM residence.user_locations WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM suggestions.search_request_aliases WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM suggestions.search_jobs WHERE account_id IN ({placeholders})', targets)
        if self._suggestions is not None:
            try:
                with self._suggestions._lock:
                    self._suggestions._collect()
            except SuggestionError:
                pass
        return len(targets)

"""Account-scoped activity and goals for the dashboard overview."""
from datetime import date, datetime, timedelta, timezone


VIETNAM_TIME = timezone(timedelta(hours=7))


def local_now():
    return datetime.now(VIETNAM_TIME)


def initialize(db):
    db.execute('''CREATE TABLE IF NOT EXISTS dashboard_visits (
        account_id TEXT NOT NULL, local_day TEXT NOT NULL,
        PRIMARY KEY(account_id, local_day))''')
    db.execute('''CREATE TABLE IF NOT EXISTS cooked_meals (
        plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
        day INTEGER NOT NULL, slot INTEGER NOT NULL, local_day TEXT NOT NULL,
        PRIMARY KEY(plan_id, day, slot))''')
    db.execute('''CREATE TABLE IF NOT EXISTS skipped_meals (
        plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
        day INTEGER NOT NULL, slot INTEGER NOT NULL,
        PRIMARY KEY(plan_id, day, slot))''')
    db.execute('''CREATE TABLE IF NOT EXISTS dashboard_goals (
        account_id TEXT PRIMARY KEY NOT NULL,
        metric TEXT NOT NULL CHECK(metric IN ('cooked', 'purchases')),
        target INTEGER NOT NULL CHECK(target BETWEEN 1 AND 28))''')
    if 'recorded_at' not in {row[1] for row in db.execute('PRAGMA table_info(purchases)')}:
        db.execute('ALTER TABLE purchases ADD COLUMN recorded_at INTEGER')
    if 'calendar_start' not in {row[1] for row in db.execute('PRAGMA table_info(plans)')}:
        db.execute('ALTER TABLE plans ADD COLUMN calendar_start TEXT')
        db.execute("""UPDATE plans SET calendar_start=date(?, '-' || (day-1) || ' days')
            WHERE active=1 AND completed_at IS NULL""", (local_now().date().isoformat(),))


def sync_plan_day(db, plan, settings, now=None):
    if plan['completed_at'] is not None:
        return
    now = now if now is not None else local_now()
    if plan['calendar_start'] is None:
        start = datetime.fromtimestamp(plan['created_at'], VIETNAM_TIME).date()
        plan['calendar_start'] = start.isoformat()
        db.execute('UPDATE plans SET calendar_start=? WHERE id=?', (plan['calendar_start'], plan['id']))
    else:
        start = date.fromisoformat(plan['calendar_start'])
    elapsed = (now.date() - start).days
    day = min(plan['days'], max(plan['day'], elapsed + 1))
    if day == plan['day'] and elapsed < plan['days']:
        return
    if elapsed >= plan['days']:
        end = datetime.combine(start + timedelta(days=plan['days']), datetime.min.time(), VIETNAM_TIME)
        plan['completed_at'] = int(end.timestamp())
    plan['day'] = day
    db.execute('UPDATE plans SET day=?,completed_at=? WHERE id=?', (day, plan['completed_at'], plan['id']))
    db.execute('UPDATE account_settings SET version=version+1,read_notifications=0 WHERE account_id=?',
               (plan['account_id'],))
    settings['version'] += 1
    settings['read_notifications'] = 0


def streak(days, today, allow_yesterday=False):
    days = set(days)
    expected = today
    if allow_yesterday and today.isoformat() not in days:
        expected -= timedelta(days=1)
    count = 0
    while expected.isoformat() in days:
        count += 1
        expected -= timedelta(days=1)
    return count


WEEKDAY_LABELS = ('T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN')


def _has_table(db, name):
    return db.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (name,)
    ).fetchone() is not None


def _to_local_day(raw_value):
    if raw_value is None:
        return None
    if isinstance(raw_value, (int, float)):
        return datetime.fromtimestamp(raw_value, VIETNAM_TIME).date().isoformat()
    if isinstance(raw_value, str):
        text = raw_value.strip()
        if not text:
            return None
        try:
            return datetime.fromtimestamp(float(text), VIETNAM_TIME).date().isoformat()
        except ValueError:
            pass
        try:
            return date.fromisoformat(text[:10]).isoformat()
        except ValueError:
            return None
    return None


def _effective_cooking(db, account, today_key):
    reviewed_keys = set()
    slot_days = {}
    dish_entries = []

    if _has_table(db, 'dish_reviews'):
        rows = db.execute(
            '''SELECT plan_id, day, slot, dish_id, cooked, cooked_at, created_at
               FROM dish_reviews WHERE account_id=?''',
            (account,),
        ).fetchall()
        for row in rows:
            key = (row['plan_id'], row['day'], row['slot'])
            reviewed_keys.add(key)
            if not row['cooked']:
                continue
            local_day = _to_local_day(row['cooked_at']) or _to_local_day(row['created_at'])
            if not local_day or local_day > today_key:
                continue
            prev = slot_days.get(key)
            if prev is None or local_day > prev:
                slot_days[key] = local_day
            if row['dish_id'] is not None:
                dish_entries.append((row['dish_id'], local_day))

    legacy_slots = {}
    legacy_rows = db.execute(
        '''SELECT c.plan_id, c.day, c.slot, c.local_day
           FROM cooked_meals c
           JOIN plans p ON p.id=c.plan_id
           WHERE p.account_id=? AND c.local_day<=?''',
        (account, today_key),
    ).fetchall()
    for row in legacy_rows:
        key = (row['plan_id'], row['day'], row['slot'])
        if key in reviewed_keys:
            continue
        slot_days[key] = row['local_day']
        legacy_slots[key] = row['local_day']

    if legacy_slots and _has_table(db, 'plan_meals'):
        plan_ids = sorted({k[0] for k in legacy_slots})
        placeholders = ','.join('?' for _ in plan_ids)
        pm_rows = db.execute(
            f'SELECT plan_id, day, slot, dish_id FROM plan_meals WHERE plan_id IN ({placeholders})',
            plan_ids,
        ).fetchall()
        for row in pm_rows:
            key = (row['plan_id'], row['day'], row['slot'])
            local_day = legacy_slots.get(key)
            if local_day and row['dish_id'] is not None:
                dish_entries.append((row['dish_id'], local_day))

    effective_slots = [
        {'plan_id': pid, 'day': d, 'slot': sl, 'local_day': ld}
        for (pid, d, sl), ld in slot_days.items()
    ]
    return effective_slots, dish_entries


def activity(db, account, plan_id, day):
    now = local_now()
    today = now.date()
    monday = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    monday_date = monday.date()
    sunday = monday + timedelta(days=6)
    monday_key = monday_date.isoformat()
    today_key = today.isoformat()

    visit_days = [
        row[0] for row in db.execute(
            'SELECT local_day FROM dashboard_visits WHERE account_id=? AND local_day<=?',
            (account, today_key),
        ).fetchall()
    ]
    visit_set = set(visit_days)

    effective_slots, dish_entries = _effective_cooking(db, account, today_key)
    cooked_by_day = {}
    for item in effective_slots:
        ld = item['local_day']
        cooked_by_day[ld] = cooked_by_day.get(ld, 0) + 1

    purchases_week = db.execute(
        '''SELECT COUNT(*) FROM purchases r
           JOIN plans p ON p.id=r.plan_id
           WHERE p.account_id=? AND r.recorded_at>=? AND r.recorded_at<=?''',
        (account, int(monday.timestamp()), int(now.timestamp())),
    ).fetchone()[0]

    purchase_totals = db.execute(
        '''SELECT COUNT(*),
                  COALESCE(SUM(CASE WHEN r.planned IS NOT NULL AND r.actual <= r.planned THEN 1 ELSE 0 END), 0)
           FROM purchases r
           JOIN plans p ON p.id=r.plan_id
           WHERE p.account_id=?''',
        (account,),
    ).fetchone()
    total_purchases = int(purchase_totals[0] or 0)
    under_budget_purchases = int(purchase_totals[1] or 0)

    goal_target = None
    if plan_id is not None:
        plan_cols = {row[1] for row in db.execute('PRAGMA table_info(plans)')}
        if 'meals' in plan_cols:
            plan_row = db.execute(
                'SELECT meals FROM plans WHERE id=? AND account_id=?',
                (plan_id, account),
            ).fetchone()
            if plan_row is not None and isinstance(plan_row['meals'], int) and plan_row['meals'] > 0:
                goal_target = plan_row['meals'] * 7

    progress = {
        'cooked': sum(1 for item in effective_slots if item['local_day'] >= monday_key),
        'purchases': purchases_week,
    }

    week_days = []
    for offset in range(7):
        day_date = monday_date + timedelta(days=offset)
        day_key = day_date.isoformat()
        week_days.append({
            'date': day_key,
            'label': WEEKDAY_LABELS[offset],
            'cookedCount': cooked_by_day.get(day_key, 0),
            'visited': day_key in visit_set,
            'isToday': day_date == today,
            'isFuture': day_date > today,
        })

    return {
        'calendarRefreshInMs': int(((now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0) - now).total_seconds() * 1000),
        'today': today_key,
        'accessStreak': streak(visit_days, today),
        'cookingStreak': streak((item['local_day'] for item in effective_slots), today, allow_yesterday=True),
        'cookedSlots': sorted(
            item['slot'] for item in effective_slots if item['plan_id'] == plan_id and item['day'] == day
        ),
        'skippedSlots': [
            row['slot'] for row in db.execute(
                'SELECT slot FROM skipped_meals WHERE plan_id=? AND day=? ORDER BY slot',
                (plan_id, day),
            )
        ],
        'week': {'start': monday_key, 'end': sunday.date().isoformat()},
        'weekDays': week_days,
        'progress': progress,
        'stats': {
            'totalCookedMeals': len(effective_slots),
            'totalUniqueDishes': len({did for did, _ in dish_entries}),
            'weekUniqueDishes': len({did for did, ld in dish_entries if ld >= monday_key}),
            'underBudgetPurchases': under_budget_purchases,
            'totalPurchases': total_purchases,
        },
        'goal': {'metric': 'cooked', 'target': goal_target} if goal_target else None,
    }


def record_meal(db, state, payload, *, cooked):
    day, slot = payload.get('day'), payload.get('slot')
    if (not state['hasPlan'] or state['completed'] or payload.get('planId') != state['planId']
            or type(day) is not int or day != state['day']):
        raise ValueError('Chỉ ghi nhận bữa trong ngày hiện tại của kế hoạch.')
    meals = state['dailyMenus'][str(day)]
    if type(slot) is not int or not 0 <= slot < len(meals) or not meals[slot]:
        raise ValueError('Bữa này chưa có món để ghi nhận.')
    key = (state['planId'], day, slot)
    other = 'skipped_meals' if cooked else 'cooked_meals'
    if db.execute(f'SELECT 1 FROM {other} WHERE plan_id=? AND day=? AND slot=?', key).fetchone():
        raise ValueError('Bữa này đã được ghi nhận.')
    if cooked:
        db.execute('INSERT OR IGNORE INTO cooked_meals (plan_id,day,slot,local_day) VALUES (?,?,?,?)',
                   (*key, local_now().date().isoformat()))
    else:
        db.execute('INSERT OR IGNORE INTO skipped_meals (plan_id,day,slot) VALUES (?,?,?)', key)


def save_goal(db, account, payload):
    target = payload.get('target')
    if type(target) is not int or not 1 <= target <= 28:
        raise ValueError('Số bữa tự nấu mỗi tuần phải từ 1 đến 28.')
    db.execute('''INSERT INTO dashboard_goals (account_id,metric,target) VALUES (?,'cooked',?)
        ON CONFLICT(account_id) DO UPDATE SET metric=excluded.metric,target=excluded.target''',
               (account, target))

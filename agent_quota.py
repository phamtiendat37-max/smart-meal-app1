"""Account-scoped free AI Agent usage tracking and chat metadata migration."""
from __future__ import annotations


def _has_table(db, name: str) -> bool:
    return (
        db.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",
            (name,),
        ).fetchone()
        is not None
    )


def initialize(db) -> None:
    db.execute(
        '''CREATE TABLE IF NOT EXISTS agent_quotas (
               account_id TEXT PRIMARY KEY,
               plan_tier TEXT NOT NULL DEFAULT 'free' CHECK(plan_tier IN ('free', 'premium')),
               onboarding_plan_id TEXT NULL,
               onboarding_locked INTEGER NOT NULL DEFAULT 0,
               lock_reason TEXT NULL,
               live_turns_used INTEGER NOT NULL DEFAULT 0,
               sim_turns_used INTEGER NOT NULL DEFAULT 0,
               turns_limit INTEGER NOT NULL DEFAULT 20,
               free_qa_used INTEGER NOT NULL DEFAULT 0,
               free_qa_limit INTEGER NOT NULL DEFAULT 30,
               upgraded_at INTEGER NULL,
               updated_at INTEGER NOT NULL
           )'''
    )
    chat_cols = {row[1] for row in db.execute('PRAGMA table_info(chat_messages)')}
    if chat_cols and 'meta_json' not in chat_cols:
        db.execute("ALTER TABLE chat_messages ADD COLUMN meta_json TEXT NOT NULL DEFAULT '{}'")


def _ensure_row(db, account_id: str, *, now: int) -> None:
    db.execute(
        '''INSERT OR IGNORE INTO agent_quotas (
               account_id, updated_at
           ) VALUES (?, ?)''',
        (account_id, int(now)),
    )


def get_quota_status(
    db,
    account_id: str,
    *,
    ai_configured: bool,
    now: int,
) -> dict:
    now = int(now)
    _ensure_row(db, account_id, now=now)
    row = db.execute(
        'SELECT live_turns_used, sim_turns_used FROM agent_quotas WHERE account_id=?',
        (account_id,),
    ).fetchone()

    live_turns_used = int(row['live_turns_used']) if row is not None else 0
    sim_turns_used = int(row['sim_turns_used']) if row is not None else 0

    active_plan = (
        db.execute(
            'SELECT days, day FROM plans WHERE account_id=? AND active=1 ORDER BY created_at DESC, rowid DESC LIMIT 1',
            (account_id,),
        ).fetchone()
        if _has_table(db, 'plans')
        else None
    )

    turns_used = live_turns_used if ai_configured else sim_turns_used
    return {
        'planTier': 'free',
        'mode': 'agent_free',
        'canExecuteActions': True,
        'lockReason': None,
        'turnsUsed': turns_used,
        'turnsLimit': None,
        'liveTurnsUsed': live_turns_used,
        'simTurnsUsed': sim_turns_used,
        'planDay': active_plan['day'] if active_plan is not None else None,
        'planDays': active_plan['days'] if active_plan is not None else None,
    }


def record_turn(
    db,
    account_id: str,
    *,
    ai_configured: bool,
    now: int,
) -> dict:
    now = int(now)
    _ensure_row(db, account_id, now=now)
    if ai_configured:
        db.execute(
            'UPDATE agent_quotas SET live_turns_used = live_turns_used + 1, updated_at = ? WHERE account_id = ?',
            (now, account_id),
        )
    else:
        db.execute(
            'UPDATE agent_quotas SET sim_turns_used = sim_turns_used + 1, updated_at = ? WHERE account_id = ?',
            (now, account_id),
        )
    return get_quota_status(
        db,
        account_id,
        ai_configured=ai_configured,
        now=now,
    )

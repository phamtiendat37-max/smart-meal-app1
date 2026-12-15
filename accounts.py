"""SQLite accounts with server-side password verification."""
import hashlib
import secrets
import sqlite3
import time
import uuid
from contextlib import contextmanager
from pathlib import Path

SESSION_SECONDS = 7 * 24 * 60 * 60
GUEST_SECONDS = 24 * 60 * 60
MAX_ACTIVE_GUESTS = 200
PASSWORD_ITERATIONS = 600_000
DEFAULT_DATABASE = Path(__file__).resolve().parents[1] / 'var' / 'auth.sqlite3'


class PasswordError(ValueError):
    """Validation or credential mismatch error during password change/reset."""

    def __init__(self, message, code='VALIDATION_ERROR'):
        super().__init__(message)
        self.code = code


class Accounts:
    def __init__(self, path, *, clock=None):
        self.path = Path(path).resolve()
        self.clock = clock or time.time
        self.path.parent.mkdir(parents=True, exist_ok=True)
        # Preserve existing credentials and account IDs during the naming migration.
        legacy = self.path.with_name('demo-auth.sqlite3')
        if self.path == DEFAULT_DATABASE.resolve() and not self.path.exists() and legacy.exists():
            legacy.rename(self.path)
        self._migrate_nullable_if_needed()
        with self.connect() as db:
            tables = {row['name'] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            for old, new in (('demo_accounts', 'accounts'), ('demo_sessions', 'sessions')):
                if old in tables and new not in tables:
                    db.execute(f'ALTER TABLE {old} RENAME TO {new}')
            db.execute('DROP INDEX IF EXISTS demo_account_email')
            db.executescript('''
                CREATE TABLE IF NOT EXISTS accounts (
                    id TEXT PRIMARY KEY,
                    display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 60),
                    created_at INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    account_id TEXT NOT NULL REFERENCES accounts(id),
                    expires_at INTEGER NOT NULL
                );
            ''')
            columns = {row['name'] for row in db.execute('PRAGMA table_info(accounts)')}
            for column in ('email', 'password_hash'):
                if column not in columns:
                    db.execute(f'ALTER TABLE accounts ADD COLUMN {column} TEXT')
            if 'is_guest' not in columns:
                db.execute('ALTER TABLE accounts ADD COLUMN is_guest INTEGER NOT NULL DEFAULT 0')
            if 'guest_expires_at' not in columns:
                db.execute('ALTER TABLE accounts ADD COLUMN guest_expires_at INTEGER')
            db.execute('CREATE UNIQUE INDEX IF NOT EXISTS account_email ON accounts(email COLLATE NOCASE)')
            db.execute('CREATE INDEX IF NOT EXISTS idx_guest_expires ON accounts(guest_expires_at) WHERE is_guest=1')
            db.execute('''
                CREATE TABLE IF NOT EXISTS guest_quotas (
                    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    kind TEXT NOT NULL CHECK(kind IN ('geocode', 'suggestion')),
                    used INTEGER NOT NULL DEFAULT 0 CHECK(used >= 0),
                    PRIMARY KEY (account_id, kind)
                )
            ''')
        # Unknown emails perform the same expensive password check as known ones.
        self.dummy_hash = self.hash_password(secrets.token_urlsafe(24))

    def _now(self):
        return int(self.clock())

    def _migrate_nullable_if_needed(self):
        if not self.path.exists():
            return
        check_db = sqlite3.connect(str(self.path), timeout=5)
        check_db.row_factory = sqlite3.Row
        try:
            has_accounts = check_db.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='accounts'"
            ).fetchone()
            if not has_accounts:
                return
            info = {row['name']: row for row in check_db.execute('PRAGMA table_info(accounts)')}
            needs_rebuild = any(
                col in info and info[col]['notnull']
                for col in ('email', 'password_hash')
            )
            if not needs_rebuild:
                return
            backup_path = self.path.parent / 'private' / f'{self.path.stem}.pre-guest-backup.sqlite3'
            backup_path.parent.mkdir(parents=True, exist_ok=True)
            backup_conn = sqlite3.connect(str(backup_path))
            try:
                check_db.backup(backup_conn)
            finally:
                backup_conn.close()
            check_db.execute('PRAGMA foreign_keys=OFF')
            with check_db:
                has_guest = 'is_guest' in info
                has_exp = 'guest_expires_at' in info
                check_db.execute('''
                    CREATE TABLE accounts_new (
                        id TEXT PRIMARY KEY,
                        display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 60),
                        created_at INTEGER NOT NULL,
                        email TEXT,
                        password_hash TEXT,
                        is_guest INTEGER NOT NULL DEFAULT 0,
                        guest_expires_at INTEGER
                    )
                ''')
                email_expr = 'email' if 'email' in info else 'NULL'
                pwd_expr = 'password_hash' if 'password_hash' in info else 'NULL'
                guest_expr = 'COALESCE(is_guest, 0)' if has_guest else '0'
                exp_expr = 'guest_expires_at' if has_exp else 'NULL'
                check_db.execute(f'''
                    INSERT INTO accounts_new (id, display_name, created_at, email, password_hash, is_guest, guest_expires_at)
                    SELECT id, display_name, created_at, {email_expr}, {pwd_expr}, {guest_expr}, {exp_expr}
                    FROM accounts
                ''')
                check_db.execute('DROP TABLE accounts')
                check_db.execute('ALTER TABLE accounts_new RENAME TO accounts')
                check_db.execute('CREATE UNIQUE INDEX IF NOT EXISTS account_email ON accounts(email COLLATE NOCASE)')
                check_db.execute('CREATE INDEX IF NOT EXISTS idx_guest_expires ON accounts(guest_expires_at) WHERE is_guest=1')
            check_db.execute('PRAGMA foreign_keys=ON')
            integrity = check_db.execute('PRAGMA integrity_check').fetchone()[0]
            fk_errors = check_db.execute('PRAGMA foreign_key_check').fetchall()
            if integrity != 'ok' or fk_errors:
                raise RuntimeError('Kiểm tra toàn vẹn auth database thất bại sau migration.')
        finally:
            check_db.close()

    @contextmanager
    def connect(self):
        db = sqlite3.connect(str(self.path), timeout=5)
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA foreign_keys=ON')
        try:
            with db:
                yield db
        finally:
            db.close()

    @staticmethod
    def digest(token):
        return hashlib.sha256(token.encode()).hexdigest()

    def get(self, token):
        if not token:
            return None
        now = self._now()
        with self.connect() as db:
            row = db.execute('''SELECT a.id, a.display_name, a.email, a.is_guest, a.guest_expires_at
                FROM accounts a
                JOIN sessions s ON s.account_id=a.id
                WHERE s.token_hash=? AND s.expires_at>?
                AND (
                    (a.is_guest=0 AND a.email IS NOT NULL AND a.password_hash IS NOT NULL)
                    OR (a.is_guest=1 AND a.guest_expires_at IS NOT NULL AND a.guest_expires_at>?)
                )''',
                (self.digest(token), now, now)).fetchone()
        if not row:
            return None
        is_guest = bool(row['is_guest'])
        return {
            'id': row['id'],
            'display_name': row['display_name'],
            'email': row['email'],
            'isGuest': is_guest,
            'guestExpiresAt': row['guest_expires_at'] if is_guest else None,
        }

    @staticmethod
    def hash_password(password):
        salt = secrets.token_hex(16)
        digest = hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), PASSWORD_ITERATIONS)
        return f'pbkdf2_sha256${PASSWORD_ITERATIONS}${salt}${digest.hex()}'

    @staticmethod
    def verify_password(password, encoded):
        try:
            scheme, iterations, salt, expected = encoded.split('$')
            if scheme != 'pbkdf2_sha256':
                return False
            result = hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), int(iterations))
            return secrets.compare_digest(result.hex(), expected)
        except (ValueError, TypeError):
            return False

    def set_credentials(self, email, password, display_name):
        email = email.strip().lower()
        if not 3 <= len(email) <= 254 or email.count('@') != 1 or any(c.isspace() for c in email):
            raise ValueError('Email không hợp lệ.')
        if not 10 <= len(password) <= 128:
            raise ValueError('Mật khẩu phải có từ 10 đến 128 ký tự.')
        if not 1 <= len(display_name.strip()) <= 60:
            raise ValueError('Tên phải có từ 1 đến 60 ký tự.')
        password_hash = self.hash_password(password)
        with self.connect() as db:
            old = db.execute('SELECT id FROM accounts WHERE email=? COLLATE NOCASE', (email,)).fetchone()
            if old:
                db.execute('UPDATE accounts SET display_name=?, password_hash=?, is_guest=0, guest_expires_at=NULL WHERE id=?',
                           (display_name.strip(), password_hash, old['id']))
                db.execute('DELETE FROM sessions WHERE account_id=?', (old['id'],))
            else:
                db.execute('INSERT INTO accounts(id,display_name,created_at,email,password_hash,is_guest,guest_expires_at) VALUES(?,?,?,?,?,0,NULL)',
                           (uuid.uuid4().hex, display_name.strip(), self._now(), email, password_hash))

    @staticmethod
    def _validate_registration(email, password, display_name):
        if not isinstance(email, str) or not isinstance(password, str) or not isinstance(display_name, str):
            raise ValueError('Thông tin đăng ký không hợp lệ.')
        email = email.strip().lower()
        display_name = display_name.strip()
        if not 3 <= len(email) <= 254 or email.count('@') != 1 or any(c.isspace() for c in email):
            raise ValueError('Email không hợp lệ.')
        if not 6 <= len(password) <= 128:
            raise ValueError('Mật khẩu phải có từ 6 đến 128 ký tự.')
        if not 1 <= len(display_name) <= 60:
            raise ValueError('Tên phải có từ 1 đến 60 ký tự.')
        return email, password, display_name

    def register(self, email, password, display_name):
        email, password, display_name = self._validate_registration(email, password, display_name)
        password_hash = self.hash_password(password)
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            existing = db.execute('SELECT id FROM accounts WHERE email=? COLLATE NOCASE', (email,)).fetchone()
            if existing:
                raise ValueError('Email này đã được sử dụng.')
            account_id = uuid.uuid4().hex
            now = self._now()
            db.execute(
                'INSERT INTO accounts(id,display_name,created_at,email,password_hash,is_guest,guest_expires_at) VALUES(?,?,?,?,?,0,NULL)',
                (account_id, display_name, now, email, password_hash)
            )
            token = secrets.token_urlsafe(32)
            db.execute('INSERT INTO sessions(token_hash,account_id,expires_at) VALUES (?, ?, ?)',
                       (self.digest(token), account_id, now + SESSION_SECONDS))
        return {
            'id': account_id,
            'display_name': display_name,
            'email': email,
            'isGuest': False,
            'guestExpiresAt': None,
        }, token

    def create_guest(self, max_active=MAX_ACTIVE_GUESTS):
        now = self._now()
        expires_at = now + GUEST_SECONDS
        account_id = uuid.uuid4().hex
        token = secrets.token_urlsafe(32)
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('DELETE FROM sessions WHERE expires_at<=?', (now,))
            if max_active is not None:
                active_count = db.execute(
                    'SELECT COUNT(*) FROM accounts WHERE is_guest=1 AND guest_expires_at>?',
                    (now,)
                ).fetchone()[0]
                if active_count >= max_active:
                    raise OverflowError('Hệ thống đang có quá nhiều phiên khách dùng thử. Hãy đăng ký tài khoản hoặc thử lại sau.')
            db.execute(
                '''INSERT INTO accounts(id,display_name,created_at,email,password_hash,is_guest,guest_expires_at)
                   VALUES(?,?,?,NULL,NULL,1,?)''',
                (account_id, 'Khách', now, expires_at)
            )
            db.execute(
                'INSERT INTO sessions(token_hash,account_id,expires_at) VALUES (?, ?, ?)',
                (self.digest(token), account_id, expires_at)
            )
        return {
            'id': account_id,
            'display_name': 'Khách',
            'email': None,
            'isGuest': True,
            'guestExpiresAt': expires_at,
        }, token

    def upgrade_guest(self, token, email, password, display_name):
        if not token:
            raise LookupError('Phiên khách đã hết hạn hoặc không tồn tại.')
        email, password, display_name = self._validate_registration(email, password, display_name)
        password_hash = self.hash_password(password)
        now = self._now()
        new_token = secrets.token_urlsafe(32)
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            guest = db.execute(
                '''SELECT a.id FROM accounts a
                   JOIN sessions s ON s.account_id=a.id
                   WHERE s.token_hash=? AND s.expires_at>?
                   AND a.is_guest=1 AND a.guest_expires_at IS NOT NULL AND a.guest_expires_at>?''',
                (self.digest(token), now, now)
            ).fetchone()
            if not guest:
                raise LookupError('Phiên khách đã hết hạn hoặc không tồn tại.')
            existing = db.execute('SELECT id FROM accounts WHERE email=? COLLATE NOCASE', (email,)).fetchone()
            if existing:
                raise ValueError('Email này đã được sử dụng.')
            account_id = guest['id']
            db.execute(
                '''UPDATE accounts
                   SET email=?, password_hash=?, display_name=?, is_guest=0, guest_expires_at=NULL
                   WHERE id=? AND is_guest=1''',
                (email, password_hash, display_name, account_id)
            )
            db.execute('DELETE FROM guest_quotas WHERE account_id=?', (account_id,))
            db.execute('DELETE FROM sessions WHERE account_id=?', (account_id,))
            db.execute(
                'INSERT INTO sessions(token_hash,account_id,expires_at) VALUES (?, ?, ?)',
                (self.digest(new_token), account_id, now + SESSION_SECONDS)
            )
        return {
            'id': account_id,
            'display_name': display_name,
            'email': email,
            'isGuest': False,
            'guestExpiresAt': None,
        }, new_token

    def expire_guest(self, account_id):
        if not account_id:
            return False
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            cur = db.execute(
                'UPDATE accounts SET guest_expires_at=0 WHERE id=? AND is_guest=1',
                (account_id,),
            )
            if not cur.rowcount:
                return False
            db.execute('DELETE FROM sessions WHERE account_id=?', (account_id,))
            return True

    def delete_guests(self, account_ids):
        targets = list(dict.fromkeys(a for a in (account_ids or ()) if isinstance(a, str) and a))
        if not targets:
            return 0
        placeholders = ','.join('?' for _ in targets)
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute(f'DELETE FROM sessions WHERE account_id IN ({placeholders})', targets)
            db.execute(f'DELETE FROM guest_quotas WHERE account_id IN ({placeholders})', targets)
            cur = db.execute(
                f'DELETE FROM accounts WHERE id IN ({placeholders}) AND is_guest=1',
                targets,
            )
            return cur.rowcount

    def delete_guest(self, account_id):
        if not account_id:
            return False
        return bool(self.delete_guests([account_id]))

    def expired_guest_ids(self):
        now = self._now()
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('DELETE FROM sessions WHERE expires_at<=?', (now,))
            rows = db.execute(
                'SELECT id FROM accounts WHERE is_guest=1 AND (guest_expires_at IS NULL OR guest_expires_at<=?)',
                (now,),
            ).fetchall()
            expired_ids = [r['id'] for r in rows]
            if expired_ids:
                placeholders = ','.join('?' for _ in expired_ids)
                db.execute(f'DELETE FROM sessions WHERE account_id IN ({placeholders})', expired_ids)
            return expired_ids

    def purge_expired_guests(self):
        expired_ids = self.expired_guest_ids()
        if expired_ids:
            self.delete_guests(expired_ids)
        return expired_ids

    def reserve_guest_quota(self, account_id, kind, limit=5):
        if kind not in ('geocode', 'suggestion'):
            raise ValueError('Loại hạn mức khách không hợp lệ.')
        now = self._now()
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            guest = db.execute(
                'SELECT 1 FROM accounts WHERE id=? AND is_guest=1 AND guest_expires_at>?',
                (account_id, now)
            ).fetchone()
            if not guest:
                return False
            row = db.execute(
                'SELECT used FROM guest_quotas WHERE account_id=? AND kind=?',
                (account_id, kind)
            ).fetchone()
            used = row['used'] if row else 0
            if used >= limit:
                return False
            db.execute(
                '''INSERT INTO guest_quotas(account_id, kind, used) VALUES(?, ?, 1)
                   ON CONFLICT(account_id, kind) DO UPDATE SET used = used + 1''',
                (account_id, kind)
            )
            return True

    def release_guest_quota(self, account_id, kind):
        if kind not in ('geocode', 'suggestion') or not account_id:
            return
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute(
                '''UPDATE guest_quotas
                   SET used = CASE WHEN used > 0 THEN used - 1 ELSE 0 END
                   WHERE account_id=? AND kind=?''',
                (account_id, kind)
            )

    def login(self, email, password, old_token=''):
        with self.connect() as db:
            row = db.execute(
                'SELECT id,display_name,email,password_hash FROM accounts WHERE email=? COLLATE NOCASE AND is_guest=0',
                (email.strip().lower(),)
            ).fetchone()
        encoded = row['password_hash'] if row and row['password_hash'] else self.dummy_hash
        valid = self.verify_password(password, encoded)
        if not row or not valid:
            return None
        token = secrets.token_urlsafe(32)
        now = self._now()
        with self.connect() as db:
            db.execute('DELETE FROM sessions WHERE expires_at<=?', (now,))
            if old_token:
                db.execute('DELETE FROM sessions WHERE token_hash=?', (self.digest(old_token),))
            db.execute('INSERT INTO sessions(token_hash,account_id,expires_at) VALUES (?, ?, ?)',
                       (self.digest(token), row['id'], now + SESSION_SECONDS))
        return {
            'id': row['id'],
            'display_name': row['display_name'],
            'email': row['email'],
            'isGuest': False,
            'guestExpiresAt': None,
        }, token

    def rename(self, token, name):
        if not isinstance(name, str) or not 1 <= len(name.strip()) <= 60:
            raise ValueError('Tên phải có từ 1 đến 60 ký tự.')
        now = self._now()
        with self.connect() as db:
            result = db.execute('''UPDATE accounts SET display_name=? WHERE is_guest=0 AND id=(
                SELECT account_id FROM sessions WHERE token_hash=? AND expires_at>?)''',
                (name.strip(), self.digest(token), now))
            if not result.rowcount:
                return None
        return self.get(token)

    def change_password(self, token, current_password, new_password):
        if not token:
            raise LookupError('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.')
        if not isinstance(current_password, str) or not current_password:
            raise PasswordError('Vui lòng nhập mật khẩu hiện tại.', 'CURRENT_PASSWORD_REQUIRED')
        if len(current_password) > 128:
            raise PasswordError('Mật khẩu hiện tại không đúng.', 'CURRENT_PASSWORD_INVALID')
        if not isinstance(new_password, str) or not 6 <= len(new_password) <= 128:
            raise PasswordError('Mật khẩu mới phải có từ 6 đến 128 ký tự.', 'PASSWORD_INVALID')

        now = self._now()
        token_hash = self.digest(token)
        with self.connect() as db:
            row = db.execute('''SELECT a.id, a.display_name, a.email, a.password_hash
                FROM accounts a
                JOIN sessions s ON s.account_id=a.id
                WHERE s.token_hash=? AND s.expires_at>?
                AND a.is_guest=0 AND a.email IS NOT NULL AND a.password_hash IS NOT NULL''',
                (token_hash, now)).fetchone()
        if not row:
            raise LookupError('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.')

        if not self.verify_password(current_password, row['password_hash']):
            raise PasswordError('Mật khẩu hiện tại không đúng.', 'CURRENT_PASSWORD_INVALID')
        if new_password == current_password or self.verify_password(new_password, row['password_hash']):
            raise PasswordError('Mật khẩu mới không được trùng với mật khẩu hiện tại.', 'PASSWORD_UNCHANGED')

        new_hash = self.hash_password(new_password)
        now = self._now()
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            live = db.execute('''SELECT a.id, a.display_name, a.email, a.password_hash
                FROM accounts a
                JOIN sessions s ON s.account_id=a.id
                WHERE s.token_hash=? AND s.expires_at>?
                AND a.is_guest=0 AND a.email IS NOT NULL AND a.password_hash IS NOT NULL''',
                (token_hash, now)).fetchone()
            if not live:
                raise LookupError('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.')
            if live['password_hash'] != row['password_hash']:
                if not self.verify_password(current_password, live['password_hash']):
                    raise PasswordError('Mật khẩu hiện tại không đúng.', 'CURRENT_PASSWORD_INVALID')
                if self.verify_password(new_password, live['password_hash']):
                    raise PasswordError('Mật khẩu mới không được trùng với mật khẩu hiện tại.', 'PASSWORD_UNCHANGED')
            db.execute(
                'UPDATE accounts SET password_hash=? WHERE id=? AND is_guest=0',
                (new_hash, live['id'])
            )
            db.execute(
                'DELETE FROM sessions WHERE account_id=? AND token_hash!=?',
                (live['id'], token_hash)
            )
            db.execute(
                'UPDATE sessions SET expires_at=? WHERE token_hash=? AND account_id=?',
                (now + SESSION_SECONDS, token_hash, live['id'])
            )
        return {
            'id': live['id'],
            'display_name': live['display_name'],
            'email': live['email'],
            'isGuest': False,
            'guestExpiresAt': None,
        }

    def logout(self, token):
        if not token:
            return
        with self.connect() as db:
            db.execute('DELETE FROM sessions WHERE token_hash=?', (self.digest(token),))

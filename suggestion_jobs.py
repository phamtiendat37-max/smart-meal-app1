"""Account-owned suggestion jobs; workers never receive database access.

The caller owns business transactions.  ``attach`` and ``mark_applied`` never
commit an Application connection.  Standalone JobStore mutations are short and
use a separate private SQLite connection.
"""
import hashlib
import json
import math
import multiprocessing
import os
import sqlite3
import threading
import time
import uuid
from contextlib import contextmanager
from pathlib import Path

ACTIVE = ('starting', 'running')
STATUSES = ACTIVE + ('feasible', 'infeasible', 'insufficient_data', 'incomplete',
                     'cancelled', 'applied')
SCOPES = ('cycle_menu_search', 'fixed_menu_basket_search', 'candidate_pack_vector')
DEFAULT_LIMITS = dict(workers=2, payload_seconds=86400, metadata_seconds=86400,
                      max_payload_bytes=2 * 1024 * 1024, progress_interval=0.25,
                      join_timeout=0.15, shutdown_timeout=0.5)


def _limits(overrides=None, base=None):
    values = dict(DEFAULT_LIMITS if base is None else base)
    if overrides is not None:
        if not isinstance(overrides, dict):
            raise ValueError('Giới hạn lần tìm không hợp lệ.')
        values.update(overrides)
    for name in DEFAULT_LIMITS:
        value = values[name]
        if (isinstance(value, bool) or not isinstance(value, (int, float)) or
                not math.isfinite(value) or value <= 0):
            raise ValueError('Giới hạn lần tìm không hợp lệ.')
    if type(values['workers']) is not int or values['workers'] > 2:
        raise ValueError('Tối đa hai tiến trình tìm.')
    if (values['payload_seconds'] > 86400 or values['progress_interval'] < 0.25 or
            values['max_payload_bytes'] > 2 * 1024 * 1024):
        raise ValueError('Không được gia hạn payload hoặc tăng tần suất ghi tiến độ.')
    return values


class SuggestionError(ValueError):
    def __init__(self, message, code, status=422, retry_after=None):
        super().__init__(message)
        self.code, self.status, self.retry_after = code, status, retry_after


def _storage_error():
    return SuggestionError('Chưa thể truy cập nơi lưu lần tìm.', 'STORAGE_BUSY', 503, 1)


def _uuid(value):
    if not isinstance(value, str) or len(value) != 36:
        raise SuggestionError('Mã yêu cầu không hợp lệ.', 'REQUEST_INVALID', 400)
    try:
        return str(uuid.UUID(value))
    except (ValueError, AttributeError):
        raise SuggestionError('Mã yêu cầu không hợp lệ.', 'REQUEST_INVALID', 400) from None


def _json(value):
    try:
        return json.dumps(value, sort_keys=True, separators=(',', ':'),
                          ensure_ascii=False, allow_nan=False)
    except (TypeError, ValueError, UnicodeError):
        raise SuggestionError('Dữ liệu lần tìm không hợp lệ.', 'REQUEST_INVALID', 400) from None


def canonical_hash(value):
    return hashlib.sha256(_json(value).encode('utf-8')).hexdigest()


def _owner(account):
    if not isinstance(account, str) or not account:
        raise SuggestionError('Cần đăng nhập.', 'AUTH_REQUIRED', 401)
    return account


class JobStore:
    alias = 'suggestions'

    def __init__(self, app_path, *, path=None, auth_path=None, location_path=None,
                 public_root=None, clock=None, limits=None):
        if str(app_path) == ':memory:' or str(app_path).startswith('file:'):
            raise _storage_error()
        self.app_path = Path(app_path).resolve()
        self.auth_path = Path(auth_path).resolve() if auth_path else self.app_path.parent / 'auth.sqlite3'
        self.location_path = (Path(location_path).resolve() if location_path else
            self.app_path.parent / 'private' / (self.app_path.stem + '-locations.sqlite3'))
        self.path = (Path(path).resolve() if path is not None else
            self.app_path.parent / 'private' / (self.app_path.stem + '-suggestions.sqlite3'))
        root = Path(public_root).resolve() if public_root else Path(__file__).resolve().parents[1]
        protected = (self.app_path, self.auth_path, self.location_path)
        if (str(path) == ':memory:' or str(path).startswith('file:') or
                self.path in protected or self.path == root or self.path.parent == root or
                any(self.path.is_relative_to(root / folder) for folder in ('css', 'js', 'assets'))):
            raise _storage_error()
        try:
            if self.path.exists() and any(p.exists() and self.path.samefile(p) for p in protected):
                raise _storage_error()
        except OSError:
            raise _storage_error() from None
        self.clock = clock or time.time
        self.limits = _limits(limits)

    def _now(self):
        return int(self.clock())

    @staticmethod
    def _configure(db, schema):
        if db.execute('PRAGMA ' + schema + '.journal_mode=DELETE').fetchone()[0].lower() != 'delete':
            raise _storage_error()
        db.execute('PRAGMA ' + schema + '.synchronous=EXTRA')
        if db.execute('PRAGMA ' + schema + '.synchronous').fetchone()[0] != 3:
            raise _storage_error()

    @contextmanager
    def connect(self):
        db = None
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            db = sqlite3.connect(str(self.path), timeout=0.25)
            db.row_factory = sqlite3.Row
            self._configure(db, 'main')
            db.execute('PRAGMA foreign_keys=ON')
            with db:
                yield db
        except (sqlite3.OperationalError, OSError):
            raise _storage_error() from None
        finally:
            if db is not None:
                db.close()

    def attach(self, db):
        if db.in_transaction:
            raise _storage_error()
        try:
            attached = {r[1]: r[2] for r in db.execute('PRAGMA database_list')}
            if not attached.get('main') or Path(attached['main']).resolve() != self.app_path:
                raise _storage_error()
            self.path.parent.mkdir(parents=True, exist_ok=True)
            if self.alias in attached:
                if Path(attached[self.alias]).resolve() != self.path:
                    raise _storage_error()
            else:
                db.execute('ATTACH DATABASE ? AS suggestions', (str(self.path),))
            self._configure(db, 'main')
            self._configure(db, self.alias)
            db.execute('PRAGMA foreign_keys=ON')
        except (sqlite3.Error, OSError):
            raise _storage_error() from None

    def initialize(self, db=None):
        if db is None:
            with self.connect() as connection:
                self._initialize(connection, 'main')
        else:
            self._initialize(db, self.alias)

    def _initialize(self, db, schema):
        statements = [
            '''CREATE TABLE IF NOT EXISTS {s}.search_jobs (
                job_id TEXT PRIMARY KEY, account_id TEXT NOT NULL,
                client_request_id TEXT NOT NULL, request_hash TEXT NOT NULL,
                semantic_hash TEXT NOT NULL, input_schema_version INTEGER NOT NULL DEFAULT 1,
                intent TEXT NOT NULL CHECK(intent IN ('setup-new','setup-edit','cycle-auto','cycle-fixed')),
                proof_scope TEXT NOT NULL CHECK(proof_scope IN ('cycle_menu_search','fixed_menu_basket_search','candidate_pack_vector')),
                source_plan_id TEXT, source_version INTEGER NOT NULL,
                cycle_start INTEGER NOT NULL, cycle_end INTEGER NOT NULL, purchase_day INTEGER NOT NULL,
                draft_json TEXT, snapshot_json TEXT, input_fingerprint TEXT,
                progress_json TEXT NOT NULL, result_json TEXT,
                instance_id TEXT NOT NULL, control_revision INTEGER NOT NULL CHECK(control_revision>=1),
                progress_sequence INTEGER NOT NULL DEFAULT 0 CHECK(progress_sequence>=0),
                status TEXT NOT NULL CHECK(status IN ('starting','running','feasible','infeasible','insufficient_data','incomplete','cancelled','applied')),
                reason_code TEXT, applicability TEXT NOT NULL CHECK(applicability IN ('unvalidated','fresh','stale')),
                created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
                payload_expires_at INTEGER NOT NULL, metadata_expires_at INTEGER NOT NULL,
                source_location_expires_at INTEGER,
                applied_plan_id TEXT, applied_version INTEGER, applied_operation_id TEXT, applied_at INTEGER,
                UNIQUE(account_id, client_request_id), UNIQUE(account_id,job_id))''',
            '''CREATE TABLE IF NOT EXISTS {s}.search_request_aliases (
                account_id TEXT NOT NULL, client_request_id TEXT NOT NULL,
                job_id TEXT NOT NULL, request_hash TEXT NOT NULL, created_at INTEGER NOT NULL,
                PRIMARY KEY(account_id,client_request_id),
                FOREIGN KEY(account_id,job_id) REFERENCES search_jobs(account_id,job_id) ON DELETE CASCADE)''',
            '''CREATE UNIQUE INDEX IF NOT EXISTS {s}.active_semantic
                ON search_jobs(account_id,semantic_hash) WHERE status IN ('starting','running')''',
            '''CREATE UNIQUE INDEX IF NOT EXISTS {s}.active_account
                ON search_jobs(account_id) WHERE status IN ('starting','running')''',
            '''CREATE INDEX IF NOT EXISTS {s}.job_expiry ON search_jobs(metadata_expires_at)''',
        ]
        for statement in statements:
            db.execute(statement.format(s=schema))

    def _purge(self, db, schema='main'):
        now = self._now()
        db.execute('''UPDATE {s}.search_jobs SET status='incomplete',reason_code='RESOURCE_LIMIT',
            control_revision=control_revision+1,updated_at=?
            WHERE status IN ('starting','running') AND payload_expires_at<=?'''.format(s=schema), (now, now))
        db.execute('''UPDATE {s}.search_jobs SET draft_json=NULL,snapshot_json=NULL,
            input_fingerprint=NULL,result_json=NULL WHERE payload_expires_at<=?'''.format(s=schema), (now,))
        db.execute('DELETE FROM ' + schema + '.search_jobs WHERE metadata_expires_at<=?', (now,))

    def purge(self):
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            self._purge(db)

    def _row(self, db, account, job_id, schema='main'):
        row = db.execute('SELECT * FROM ' + schema + '.search_jobs WHERE account_id=? AND job_id=?',
                         (_owner(account), _uuid(job_id))).fetchone()
        if row is None:
            raise SuggestionError('Không tìm thấy lần tìm.', 'SUGGESTION_NOT_FOUND', 404)
        if row['payload_expires_at'] <= self._now():
            raise SuggestionError('Lần tìm đã hết hạn.', 'SUGGESTION_EXPIRED', 410)
        return row

    def _decode(self, row, private=False):
        result = dict(jobId=row['job_id'], revision=row['control_revision'],
            status=row['status'], reason=row['reason_code'], applicability=row['applicability'],
            intent=row['intent'], proofScope=row['proof_scope'], planId=row['source_plan_id'],
            sourceVersion=row['source_version'], cycleStart=row['cycle_start'],
            cycleEnd=row['cycle_end'], purchaseDay=row['purchase_day'],
            createdAt=row['created_at'], updatedAt=row['updated_at'],
            expiresAt=row['payload_expires_at'], metadataExpiresAt=row['metadata_expires_at'],
            progress=json.loads(row['progress_json']))
        result['inputSchemaVersion'] = row['input_schema_version']
        result['progress']['sequence'] = row['progress_sequence']
        result['draft'] = json.loads(row['draft_json']) if row['draft_json'] else None
        result['result'] = json.loads(row['result_json']) if row['result_json'] else None
        result['locationConfirmationRequired'] = True  # No persisted token grants apply rights.
        if private:
            result.update(snapshot=json.loads(row['snapshot_json']) if row['snapshot_json'] else None,
                inputFingerprint=row['input_fingerprint'], semanticHash=row['semantic_hash'],
                requestHash=row['request_hash'], sourceLocationExpiresAt=row['source_location_expires_at'],
                clientRequestId=row['client_request_id'], instanceId=row['instance_id'])
        return result

    def replay(self, account, request_id, request_hash):
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            self._purge(db)
            db.commit()  # Expiry cleanup must survive the subsequent 410 response.
            return self._replay(db, account, request_id, request_hash)

    def _replay(self, db, account, request_id, request_hash):
        alias = db.execute('SELECT job_id,request_hash FROM search_request_aliases WHERE account_id=? AND client_request_id=?',
                           (_owner(account), _uuid(request_id))).fetchone()
        if alias is None:
            return None
        if alias['request_hash'] != request_hash:
            raise SuggestionError('Mã yêu cầu đã dùng cho dữ liệu khác.', 'REQUEST_ID_CONFLICT', 409)
        return self._decode(self._row(db, account, alias['job_id']))

    def get(self, account, job_id):
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            self._purge(db)
            db.commit()
            return self._decode(self._row(db, account, job_id))

    def list(self, account):
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            self._purge(db)
            rows = db.execute('SELECT * FROM search_jobs WHERE account_id=? ORDER BY created_at DESC,rowid DESC LIMIT 10',
                              (_owner(account),)).fetchall()
            values = []
            for row in rows:
                item = self._decode(row)
                item.pop('draft', None)
                item.pop('result', None)
                item['expired'] = row['payload_expires_at'] <= self._now()
                values.append(item)
            return values

    def get_for_apply(self, db, account, job_id, revision):
        row = self._row(db, account, job_id, self.alias)
        if row['status'] != 'feasible':
            raise SuggestionError('Kết quả không còn có thể áp dụng.', 'SUGGESTION_CONFLICT', 409)
        if type(revision) is not int or revision != row['control_revision']:
            raise SuggestionError('Phiên bản đề xuất đã thay đổi.', 'SUGGESTION_CONFLICT', 409)
        return self._decode(row, private=True)

    def mark_applied(self, db, account, job_id, revision, plan_id, version, operation_id):
        self.get_for_apply(db, account, job_id, revision)
        now = self._now()
        cursor = db.execute('''UPDATE suggestions.search_jobs SET status='applied',
            applicability='fresh',control_revision=control_revision+1,updated_at=?,
            applied_plan_id=?,applied_version=?,applied_operation_id=?,applied_at=?,
            metadata_expires_at=MAX(metadata_expires_at,?)
            WHERE account_id=? AND job_id=? AND status='feasible' AND control_revision=?''',
            (now, plan_id, version, operation_id, now, now + max(86400,int(self.limits['metadata_seconds'])),
             account, job_id, revision))
        if cursor.rowcount != 1:
            raise SuggestionError('Kết quả đã thay đổi.', 'SUGGESTION_CONFLICT', 409)


def _default_search(snapshot, cancel, emit):
    from backend.suggestion_search import search
    return search(snapshot, cancel, emit)


def _child_entry(snapshot, cancelled, sender, target, maximum):
    """Import-safe spawn target. Its only handles are its own pipe and Event."""
    last_emit = [0.0]
    def emit(progress):
        now = time.monotonic()
        if cancelled.is_set() or now-last_emit[0] < 0.25 or not isinstance(progress,dict):
            return
        counts = {key:progress[key] for key in ('menuLeaves','prunedSubtrees','packStates')
                  if type(progress.get(key)) is int and 0<=progress[key]<=2**53-1}
        if counts:
            sender.send(('progress',counts))
            last_emit[0] = now
    try:
        result = target(snapshot, cancelled.is_set, emit)
        encoded = _json(result).encode('utf-8')
        if len(encoded) > maximum:
            result = dict(status='incomplete', reason='RESOURCE_LIMIT', exhausted=False)
        sender.send(('result', result))
    except BaseException:
        try:
            sender.send(('result', dict(status='incomplete', reason='WORKER_FAILED', exhausted=False)))
        except (OSError, EOFError, BrokenPipeError):
            pass
    finally:
        sender.close()


class SuggestionManager:
    """One coordinator per private store; two bounded child slots, no queue."""

    def __init__(self, store, *, worker_target=None, limits=None):
        self.store = store
        self.path = store.path
        self.limits = _limits(limits, store.limits)
        self.worker_target = worker_target or _default_search
        self.instance_id = str(uuid.uuid4())
        self._workers = {}
        self._startup_failures = set()
        self._lock = threading.RLock()
        self._stop = threading.Event()
        self._closed = False
        self._file_lock = None
        self._acquire()
        try:
            store.initialize()
            with store.connect() as db:
                db.execute('BEGIN IMMEDIATE')
                store._purge(db)
                db.execute('''UPDATE search_jobs SET status='incomplete',reason_code='SERVER_INTERRUPTED',
                    control_revision=control_revision+1,updated_at=?
                    WHERE status IN ('starting','running') AND instance_id<>?''',
                    (store._now(), self.instance_id))
            self._thread = threading.Thread(target=self._loop, daemon=True,
                                            name='bep-suggestion-coordinator')
            self._thread.start()
        except BaseException:
            self._release()
            raise

    def _acquire(self):
        handle = None
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            handle = open(str(self.path) + '.lock', 'a+b')
            handle.seek(0, os.SEEK_END)
            if handle.tell() == 0:
                handle.write(b'0')
                handle.flush()
            handle.seek(0)
            if os.name == 'nt':
                import msvcrt
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            self._file_lock = handle
        except (OSError, IOError):
            if handle:
                handle.close()
            raise SuggestionError('Đã có bên xử lý dùng nơi lưu này.',
                                  'SUGGESTION_COORDINATOR_BUSY', 503) from None

    def _release(self):
        handle, self._file_lock = self._file_lock, None
        if handle is None:
            return
        try:
            handle.seek(0)
            if os.name == 'nt':
                import msvcrt
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle.fileno(), fcntl.LOCK_UN)
        finally:
            handle.close()

    @property
    def worker_pids(self):
        with self._lock:
            return [entry['process'].pid for entry in self._workers.values()
                    if entry['process'].is_alive()]

    def start(self, account, request, snapshot_factory):
        _owner(account)
        if self._closed:
            raise SuggestionError('Bên xử lý đã dừng.', 'SERVER_INTERRUPTED', 503)
        if not isinstance(request, dict):
            raise SuggestionError('Yêu cầu không hợp lệ.', 'REQUEST_INVALID', 400)
        body = dict(request)
        body['clientRequestId'] = _uuid(body.get('clientRequestId'))
        request_hash = canonical_hash(body)
        if len(_json(body).encode('utf-8')) > 65536:
            raise SuggestionError('Yêu cầu quá lớn.', 'REQUEST_INVALID', 400)
        request_id = body['clientRequestId']
        replayed = self.store.replay(account, request_id, request_hash)
        if replayed is not None:
            return replayed, False
        # No private transaction is held while Application reads its attached DBs.
        meta = snapshot_factory()
        if not isinstance(meta, dict) or not isinstance(meta.get('snapshot'), dict):
            raise SuggestionError('Snapshot không hợp lệ.', 'REQUEST_INVALID', 400)
        snapshot = json.loads(_json(meta['snapshot']))
        draft = meta.get('draft', {})
        draft_json = _json(draft)
        scope = meta.get('proofScope', snapshot.get('proofScope', 'cycle_menu_search'))
        if scope not in SCOPES:
            raise SuggestionError('Phạm vi kiểm không hợp lệ.', 'REQUEST_INVALID', 400)
        snapshot['proofScope'] = scope
        snapshot_json = _json(snapshot)
        semantic_hash = meta.get('semanticHash') or canonical_hash({key: value for key, value in snapshot.items()
            if key not in ('sourceVersion', 'version', 'theme', 'notifications', 'clientRequestId')})
        now = self.store._now()
        expires = now + int(self.limits['payload_seconds'])
        source_expiry = meta.get('sourceLocationExpiresAt', meta.get('locationExpiresAt'))
        if source_expiry is not None:
            if type(source_expiry) is not int:
                raise SuggestionError('Thời hạn vị trí không hợp lệ.', 'REQUEST_INVALID', 400)
            expires = min(expires, source_expiry)
        too_large = (len(snapshot_json.encode('utf-8')) > self.limits['max_payload_bytes'] or
                     len(draft_json.encode('utf-8')) > self.limits['max_payload_bytes'] or expires <= now)
        with self._lock:
            self._collect()
            with self.store.connect() as db:
                db.execute('BEGIN IMMEDIATE')
                again = self.store._replay(db, account, request_id, request_hash)
                if again is not None:
                    return again, False
                active = db.execute('''SELECT * FROM search_jobs WHERE account_id=? AND semantic_hash=?
                    AND status IN ('starting','running')''', (account, semantic_hash)).fetchone()
                if active is not None:
                    db.execute('''INSERT INTO search_request_aliases
                        (account_id,client_request_id,job_id,request_hash,created_at) VALUES(?,?,?,?,?)''',
                        (account, request_id, active['job_id'], request_hash, now))
                    return self.store._decode(active), False
                account_active = db.execute("SELECT 1 FROM search_jobs WHERE account_id=? AND status IN ('starting','running')", (account,)).fetchone()
                if account_active or len(self._workers) >= int(self.limits['workers']):
                    raise SuggestionError('Đang có lần tìm khác; hãy thử lại.', 'SUGGESTION_BUSY', 429, 1)
                job_id = str(uuid.uuid4())
                status = 'incomplete' if too_large else 'starting'
                reason = 'RESOURCE_LIMIT' if too_large else None
                progress = dict(menuLeaves=0, prunedSubtrees=0, packStates=0, exhausted=False)
                result = dict(status='incomplete', reason=reason, exhausted=False, proofScope=scope) if too_large else None
                columns = ('job_id','account_id','client_request_id','request_hash','semantic_hash',
                    'input_schema_version','intent','proof_scope','source_plan_id','source_version',
                    'cycle_start','cycle_end','purchase_day','draft_json','snapshot_json','input_fingerprint',
                    'progress_json','result_json','instance_id','control_revision','progress_sequence',
                    'status','reason_code','applicability','created_at','updated_at','payload_expires_at',
                    'metadata_expires_at','source_location_expires_at')
                values = (job_id, account, request_id, request_hash, semantic_hash, 1,
                    meta.get('intent', body.get('intent','cycle-auto')), scope, meta.get('sourcePlanId'),
                    meta.get('sourceVersion',body.get('version',0)),meta.get('cycleStart',1),
                    meta.get('cycleEnd',3),meta.get('purchaseDay',1),draft_json,
                    None if too_large else snapshot_json, meta.get('inputFingerprint') or canonical_hash(snapshot),
                    _json(progress), _json(result) if result else None,self.instance_id,1,0,status,reason,
                    'unvalidated',now,now,expires,expires+int(self.limits['metadata_seconds']),source_expiry)
                db.execute('INSERT INTO search_jobs ('+','.join(columns)+') VALUES('+','.join('?' for _ in values)+')',values)
                db.execute('''INSERT INTO search_request_aliases
                    (account_id,client_request_id,job_id,request_hash,created_at) VALUES(?,?,?,?,?)''',
                    (account,request_id,job_id,request_hash,now))
            if not too_large:
                self._spawn(job_id, snapshot)
            return self.store.get(account, job_id), True

    def _spawn(self, job_id, snapshot):
        context = multiprocessing.get_context('spawn')
        receiver, sender = context.Pipe(duplex=False)
        event = context.Event()
        process = context.Process(target=_child_entry,
            args=(snapshot,event,sender,self.worker_target,int(self.limits['max_payload_bytes'])),
            name='bep-suggestion-worker', daemon=True)
        # Register ownership before either Process.start or the following
        # storage transition can fail. Cleanup must never forget a live child.
        entry = dict(process=process,receiver=receiver,event=event,revision=1,
            last_progress=None,pending_result=None,last_persist=0,quarantine=False)
        self._workers[job_id] = entry
        try:
            process.start()
            sender.close()
            with self.store.connect() as db:
                db.execute('''UPDATE search_jobs SET status='running',control_revision=control_revision+1,
                    updated_at=? WHERE job_id=? AND status='starting' AND instance_id=?''',
                    (self.store._now(),job_id,self.instance_id))
                revision = db.execute('SELECT control_revision FROM search_jobs WHERE job_id=?',(job_id,)).fetchone()[0]
            entry['revision'] = revision
        except BaseException as error:
            sender.close()
            self._startup_failures.add(job_id)
            self._stop_worker(job_id)
            try:
                self._flush_startup_failures()
            except SuggestionError:
                pass  # The coordinator retries without releasing a live slot.
            if isinstance(error,SuggestionError) or not isinstance(error,Exception):
                raise

    def _flush_startup_failures(self):
        pending=list(self._startup_failures)
        if not pending:
            return
        with self.store.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            for job_id in pending:
                db.execute('''UPDATE search_jobs SET status='incomplete',reason_code='WORKER_FAILED',
                    control_revision=control_revision+1,updated_at=?
                    WHERE job_id=? AND instance_id=? AND status IN ('starting','running')''',
                    (self.store._now(),job_id,self.instance_id))
        self._startup_failures.difference_update(pending)  # Only acknowledge a committed update.

    def _stop_worker(self, job_id):
        entry = self._workers.get(job_id)
        if entry is None:
            return
        process = entry['process']
        if process.pid is None:
            entry['receiver'].close()
            process.close()
            self._workers.pop(job_id,None)
            return
        try:
            entry['event'].set()
        except OSError:
            pass
        alive = True
        for action in (None, 'terminate', 'kill'):
            try:
                if action is not None and process.is_alive() and hasattr(process, action):
                    getattr(process, action)()
                process.join(self.limits['join_timeout'])
                alive = process.is_alive()
                if not alive:
                    break
            except (OSError, ValueError):
                # A failed termination is not evidence of death.  Keep both
                # the slot and singleton ownership until a later confirmation.
                alive = True
        if alive:
            entry['quarantine'] = True
            return
        entry['receiver'].close()
        process.close()
        self._workers.pop(job_id,None)

    def _collect(self):
        try:
            self._flush_startup_failures()
        except SuggestionError:
            pass
        for job_id, entry in list(self._workers.items()):
            receiver, process = entry['receiver'], entry['process']
            eof = False
            deadline = time.monotonic()+0.01
            try:
                # Bound each drain so an eager child cannot hold the HTTP/control
                # lock indefinitely. IPC progress is also throttled in the child.
                for _ in range(64):
                    if time.monotonic()>=deadline or not receiver.poll():
                        break
                    kind, value = receiver.recv()
                    if kind == 'progress' and isinstance(value,dict):
                        entry['last_progress'] = {key: value[key] for key in
                            ('menuLeaves','prunedSubtrees','packStates')
                            if type(value.get(key)) is int and value[key]>=0}
                    elif kind == 'result':
                        entry['pending_result'] = value
            except (EOFError,OSError):
                eof = True
            try:
                unread = not eof and receiver.poll()
            except OSError:
                unread = False
            written_result = written_progress = None
            try:
                with self.store.connect() as db:
                    db.execute('BEGIN IMMEDIATE')
                    row=db.execute('SELECT * FROM search_jobs WHERE job_id=?',(job_id,)).fetchone()
                    if row is None or row['status']!='running' or row['control_revision']!=entry['revision'] or row['payload_expires_at']<=self.store._now():
                        stale=True
                    else:
                        stale=False
                        if entry['pending_result'] is None and not unread and not process.is_alive():
                            entry['pending_result']=dict(status='incomplete',reason='WORKER_FAILED',exhausted=False)
                        candidate=entry['pending_result']
                        progress_value=entry['last_progress']
                        if candidate is not None:
                            result=self._result(candidate,row)
                            progress=dict(json.loads(row['progress_json']))
                            final_counts=result.get('progress')
                            if isinstance(final_counts,dict):
                                progress.update({key:final_counts[key] for key in
                                    ('menuLeaves','prunedSubtrees','packStates')
                                    if type(final_counts.get(key)) is int and final_counts[key]>=0})
                            elif progress_value is not None:
                                progress.update(progress_value)
                            progress['exhausted']=result['status']=='infeasible'
                            db.execute('''UPDATE search_jobs SET status=?,reason_code=?,result_json=?,
                                progress_json=?,progress_sequence=progress_sequence+1,
                                control_revision=control_revision+1,updated_at=?
                                WHERE job_id=? AND status='running' AND control_revision=? AND instance_id=?''',
                                (result['status'],result.get('reason'),_json(result),_json(progress),
                                 self.store._now(),job_id,entry['revision'],self.instance_id))
                            written_result=candidate
                            written_progress=progress_value
                            stale=True
                        elif progress_value is not None and time.monotonic()-entry['last_persist']>=self.limits['progress_interval']:
                            progress=dict(json.loads(row['progress_json']))
                            progress.update(progress_value)
                            progress['exhausted']=False
                            db.execute('''UPDATE search_jobs SET progress_json=?,progress_sequence=progress_sequence+1,
                                updated_at=? WHERE job_id=? AND status='running' AND control_revision=? AND instance_id=?''',
                                (_json(progress),self.store._now(),job_id,entry['revision'],self.instance_id))
                            written_progress=progress_value
                # SQLite can fail COMMIT after UPDATE succeeded. Keep IPC data
                # until the transaction has actually committed, then acknowledge.
                if written_result is not None and entry['pending_result'] is written_result:
                    entry['pending_result']=None
                if written_progress is not None and entry['last_progress'] is written_progress:
                    entry['last_progress']=None
                    entry['last_persist']=time.monotonic()
                if stale:
                    self._stop_worker(job_id)
            except SuggestionError:
                # Retain a terminal message until storage accepts it; do not lose
                # the only result merely because another transaction is busy.
                continue

    @staticmethod
    def _result(value,row):
        if (not isinstance(value,dict) or value.get('status') not in
                ('feasible','infeasible','insufficient_data','incomplete') or
                (value.get('status')=='infeasible' and value.get('exhausted') is not True) or
                value.get('proofScope',row['proof_scope'])!=row['proof_scope']):
            value=dict(status='incomplete',reason='WORKER_FAILED',exhausted=False)
        value=dict(value)
        value['proofScope']=row['proof_scope']
        value['exhausted']=value['status']=='infeasible'
        if value['status']=='feasible':
            value.update(proposalId=row['job_id'],proposalRevision=row['control_revision']+1)
        return value

    def _loop(self):
        last_cleanup=0
        while not self._stop.wait(0.03):
            with self._lock:
                try:
                    if time.monotonic()-last_cleanup>=1:
                        self.store.purge()
                        last_cleanup=time.monotonic()
                    self._collect()
                except (SuggestionError, sqlite3.Error):
                    pass

    def get(self, account, job_id):
        with self._lock:
            self._collect()
            return self.store.get(account,job_id)

    def list(self, account):
        with self._lock:
            self._collect()
            return self.store.list(account)

    def cancel(self, account, job_id, expected_revision):
        with self._lock:
            self._collect()
            with self.store.connect() as db:
                db.execute('BEGIN IMMEDIATE')
                row=self.store._row(db,account,job_id)
                if type(expected_revision) is not int or expected_revision<1 or expected_revision>row['control_revision']:
                    raise SuggestionError('Phiên bản lần tìm không hợp lệ.','SUGGESTION_CONFLICT',409)
                if row['status']=='applied':
                    raise SuggestionError('Đề xuất đã được áp dụng.','ALREADY_APPLIED',409)
                if row['status'] not in ('starting','running','feasible'):
                    return self.store._decode(row)
                progress=json.loads(row['progress_json']);progress['exhausted']=False
                db.execute('''UPDATE search_jobs SET status='cancelled',reason_code='CANCELLED',
                    result_json=NULL,progress_json=?,control_revision=control_revision+1,updated_at=?
                    WHERE account_id=? AND job_id=? AND control_revision=?''',
                    (_json(progress),self.store._now(),account,job_id,row['control_revision']))
            self._stop_worker(job_id)
            return self.store.get(account,job_id)

    def purge(self):
        with self._lock:
            self.store.purge()
            self._collect()

    def close(self):
        if self._closed:
            return
        self._closed=True
        self._stop.set()
        self._thread.join(1)
        with self._lock:
            try:
                with self.store.connect() as db:
                    db.execute('''UPDATE search_jobs SET status='incomplete',reason_code='SERVER_INTERRUPTED',
                        control_revision=control_revision+1,updated_at=?
                        WHERE instance_id=? AND status IN ('starting','running')''',
                        (self.store._now(),self.instance_id))
            except SuggestionError:
                # Restart reconciles any old active row if storage is busy
                # during shutdown; own children must still be reclaimed.
                pass
            finally:
                for job_id in list(self._workers):
                    self._stop_worker(job_id)
                if not self._workers:
                    self._release()
                else:
                    # Retain the singleton lock and ownership until stubborn
                    # children are confirmed dead, even during server shutdown.
                    threading.Thread(target=self._reap_closed,daemon=True,
                                     name='bep-suggestion-quarantine').start()

    def _reap_closed(self):
        while self._workers:
            with self._lock:
                for job_id in list(self._workers):
                    self._stop_worker(job_id)
            time.sleep(0.05)
        self._release()


JobManager = SuggestionManager


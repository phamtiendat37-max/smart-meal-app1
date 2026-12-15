"""Account-owned residence data, stored outside the shared application database.

Common-save helpers use the caller's ATTACH connection and never commit it.
Only geocoding reservations/previews and standalone maintenance open a private
connection; provider work always happens after its reservation has committed.
"""
import argparse
import hashlib
import json
import math
import re
import secrets
import sqlite3
import time
import unicodedata
import uuid
from contextlib import contextmanager
from copy import deepcopy
from pathlib import Path

PROVIDER = 'nominatim_osm'
# Application refresh policy, not an OpenStreetMap licensing retention limit.
RESULT_TTL = 30 * 86400 - 5 * 60
PREVIEW_TTL = 10 * 60
OPERATION_TTL = 24 * 60 * 60
DEFAULT_LIMITS = {'account_minute': 5, 'account_day': 20, 'server_day': 100}
_HEX = re.compile(r'^[0-9a-f]{64}$')
_UUID = re.compile(r'^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$')
_TOKEN = re.compile(r'^[A-Za-z0-9_-]{43}$')
_RESULT_FIELDS = ('formatted_address', 'latitude', 'longitude', 'place_id',
                  'precision', 'provider', 'geocoded_at', 'expires_at')
_CANDIDATE_FIELDS = ('candidateId', 'formattedAddress', 'latitude', 'longitude',
                     'placeId', 'countryCode', 'precision', 'provider',
                     'geocodedAt', 'expiresAt')


class LocationError(ValueError):
    def __init__(self, message, code, status=422, retry_after=None):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status = status
        self.retry_after = retry_after


def _storage_error():
    return LocationError('Chưa thể truy cập nơi lưu vị trí an toàn.',
                         'LOCATION_STORAGE_UNAVAILABLE', 503)


def normalize_address(value):
    if not isinstance(value, str):
        raise LocationError('Địa chỉ phải là chuỗi văn bản.', 'ADDRESS_INVALID')
    # Control characters remain invalid even if strip would remove them.
    if any(unicodedata.category(char) in ('Cc', 'Cs') for char in value):
        raise LocationError('Địa chỉ chứa ký tự không hợp lệ.', 'ADDRESS_INVALID')
    value = unicodedata.normalize('NFC', value).strip()
    if not value:
        raise LocationError('Hãy nhập nơi ở của bạn.', 'ADDRESS_REQUIRED')
    if len(value) > 500:
        raise LocationError('Địa chỉ chỉ được dài tối đa 500 ký tự.', 'ADDRESS_INVALID')
    return value


def normalize_uuid(value):
    if not isinstance(value, str) or not _UUID.fullmatch(value):
        raise LocationError('Mã yêu cầu không hợp lệ.', 'REQUEST_INVALID', 400)
    try:
        return str(uuid.UUID(value))
    except ValueError:
        raise LocationError('Mã yêu cầu không hợp lệ.', 'REQUEST_INVALID', 400) from None


def _hash(value):
    return hashlib.sha256(value.encode('utf-8')).hexdigest()


def request_hash(envelope):
    """Hash the full envelope; keys are canonical, array order stays meaningful."""
    if not isinstance(envelope, dict):
        raise LocationError('Yêu cầu lưu không hợp lệ.', 'REQUEST_INVALID', 400)
    value = deepcopy(envelope)
    payload = value.get('payload')
    if isinstance(payload, dict):
        if 'operationId' in payload:
            payload['operationId'] = normalize_uuid(payload['operationId'])
        location = payload.get('location')
        if isinstance(location, dict) and 'inputAddress' in location:
            location['inputAddress'] = normalize_address(location['inputAddress'])
    try:
        return _hash(json.dumps(value, sort_keys=True, separators=(',', ':'),
                                ensure_ascii=False, allow_nan=False))
    except (ValueError, TypeError, UnicodeError):
        raise LocationError('Yêu cầu lưu không hợp lệ.', 'REQUEST_INVALID', 400) from None


def _owner(account):
    if not isinstance(account, str) or not account:
        raise LocationError('Cần đăng nhập để sử dụng vị trí.', 'AUTH_REQUIRED', 401)
    return account


def _session(value):
    if not isinstance(value, str) or not _HEX.fullmatch(value):
        raise LocationError('Phiên tra cứu không hợp lệ.', 'PREVIEW_INVALID')
    return value


def _text(value, maximum):
    return (isinstance(value, str) and 0 < len(value) <= maximum
            and not any(unicodedata.category(c) in ('Cc', 'Cs') for c in value))


def _coordinate(value, bound):
    # Bound arbitrary-size JSON integers before math.isfinite converts to float.
    return type(value) in (int, float) and -bound <= value <= bound and math.isfinite(value)


def _candidate(value, now):
    if not isinstance(value, dict):
        return None
    if (not _text(value.get('formattedAddress'), 2000)
            or not _coordinate(value.get('latitude'), 90)
            or not _coordinate(value.get('longitude'), 180)
            or value.get('countryCode') != 'VN'
            or value.get('precision') not in ('ADDRESS', 'APPROXIMATE')
            or value.get('provider', PROVIDER) != PROVIDER
            or (value.get('placeId') is not None and not _text(value['placeId'], 512))):
        return None
    return {'candidateId': str(uuid.uuid4()), 'formattedAddress': value['formattedAddress'],
            'latitude': value['latitude'], 'longitude': value['longitude'],
            'placeId': value.get('placeId'), 'countryCode': 'VN',
            'precision': value['precision'], 'provider': PROVIDER,
            'geocodedAt': now, 'expiresAt': now + RESULT_TTL}


def _valid_stored_candidate(value, created_at):
    if not isinstance(value, dict) or not _text(value.get('candidateId'), 128):
        return False
    sanitized = _candidate(value, created_at)
    return (sanitized is not None and value.get('provider') == PROVIDER
            and type(value.get('geocodedAt')) is int
            and value['geocodedAt'] == created_at
            and type(value.get('expiresAt')) is int
            and value['expiresAt'] == created_at + RESULT_TTL)


def _preview_response(address, request_id, token, candidates, expires_at):
    return {'clientRequestId': request_id, 'rawAddress': address, 'previewToken': token,
            'previewExpiresAt': expires_at,
            'candidates': [{key: value for key, value in c.items()
                            if key in _CANDIDATE_FIELDS and key != 'placeId'} for c in candidates],
            'attribution': {'text': '\u00a9 OpenStreetMap contributors',
                            'url': 'https://www.openstreetmap.org/copyright'}}


class LocationStore:
    def __init__(self, app_path, path=None, clock=time.time, auth_path=None,
                 public_root=None, limits=None):
        if str(app_path) == ':memory:' or str(app_path).startswith('file:'):
            raise _storage_error()
        self.app_path = Path(app_path).resolve()
        self.path = (Path(path) if path is not None else
                     self.app_path.parent / 'private' / (self.app_path.stem + '-locations.sqlite3')).resolve()
        self.auth_path = Path(auth_path).resolve() if auth_path is not None else self.app_path.parent / 'auth.sqlite3'
        root = Path(public_root).resolve() if public_root is not None else Path(__file__).resolve().parents[1]
        if (self.path in (self.app_path, self.auth_path, root)
                or self.path.parent == root
                or any(self.path.is_relative_to(root / folder) for folder in ('css', 'js', 'assets'))
                or str(path) == ':memory:' or str(path).startswith('file:')):
            raise _storage_error()
        try:
            if self.path.exists() and any(other.exists() and self.path.samefile(other)
                                          for other in (self.app_path, self.auth_path)):
                raise _storage_error()
        except OSError:
            raise _storage_error() from None
        self.clock = clock
        self.limits = dict(DEFAULT_LIMITS)
        if limits is not None:
            if isinstance(limits, dict) and 'global_day' in limits:
                limits = dict(limits)
                if 'server_day' in limits and limits['server_day'] != limits['global_day']:
                    raise _storage_error()
                limits['server_day'] = limits.pop('global_day')
            if not isinstance(limits, dict) or set(limits) - set(DEFAULT_LIMITS):
                raise _storage_error()
            self.limits.update(limits)
        if any(type(n) is not int or n < 1 for n in self.limits.values()):
            raise _storage_error()

    def _now(self):
        return int(self.clock())

    @staticmethod
    def _configure(db, schema, private=False):
        if db.execute('PRAGMA ' + schema + '.journal_mode=DELETE').fetchone()[0].lower() != 'delete':
            raise _storage_error()
        db.execute('PRAGMA ' + schema + '.synchronous=EXTRA')
        if db.execute('PRAGMA ' + schema + '.synchronous').fetchone()[0] != 3:
            raise _storage_error()
        if private:
            db.execute('PRAGMA ' + schema + '.secure_delete=ON')
            if db.execute('PRAGMA ' + schema + '.secure_delete').fetchone()[0] != 1:
                raise _storage_error()

    def attach(self, db):
        """Configure file-backed rollback journals before a caller opens BEGIN."""
        try:
            if db.in_transaction:
                raise _storage_error()
            databases = {row[1]: row[2] for row in db.execute('PRAGMA database_list')}
            if not databases.get('main') or Path(databases['main']).resolve() != self.app_path:
                raise _storage_error()
            self.path.parent.mkdir(parents=True, exist_ok=True)
            if 'residence' in databases:
                if not databases['residence'] or Path(databases['residence']).resolve() != self.path:
                    raise _storage_error()
            else:
                db.execute('ATTACH DATABASE ? AS residence', (str(self.path),))
            self._configure(db, 'main')
            self._configure(db, 'residence', private=True)
            db.execute('PRAGMA foreign_keys=ON')
            if db.execute('PRAGMA foreign_keys').fetchone()[0] != 1:
                raise _storage_error()
        except (sqlite3.Error, OSError):
            raise _storage_error() from None

    def initialize(self, db):
        """Create four ordinary tables without executescript or implicit commits."""
        version = db.execute('PRAGMA residence.user_version').fetchone()[0]
        if version > 3:
            raise _storage_error()
        if version == 1:
            # The caller's transaction covers table rebuild, content removal,
            # unchanged receipts/counters, and the schema-version change.
            if not db.in_transaction:
                raise _storage_error()
            db.execute('ALTER TABLE residence.user_locations RENAME TO user_locations_v1')
        if version == 2:
            if not db.in_transaction:
                raise _storage_error()
            db.execute('ALTER TABLE residence.user_locations RENAME TO user_locations_v2')
        statements = [
            '''CREATE TABLE IF NOT EXISTS residence.user_locations (
                account_id TEXT NOT NULL PRIMARY KEY,
                raw_address TEXT NOT NULL CHECK(typeof(raw_address)='text' AND length(raw_address) BETWEEN 1 AND 500),
                address_hash TEXT NOT NULL CHECK(length(address_hash)=64 AND address_hash NOT GLOB '*[^0-9a-f]*'),
                verification_state TEXT NOT NULL CHECK(verification_state IN ('unverified','verified','expired')),
                formatted_address TEXT CHECK(formatted_address IS NULL OR (typeof(formatted_address)='text' AND length(formatted_address) BETWEEN 1 AND 2000)),
                latitude REAL CHECK(latitude IS NULL OR (typeof(latitude) IN ('real','integer') AND latitude BETWEEN -90 AND 90)),
                longitude REAL CHECK(longitude IS NULL OR (typeof(longitude) IN ('real','integer') AND longitude BETWEEN -180 AND 180)),
                place_id TEXT CHECK(place_id IS NULL OR (typeof(place_id)='text' AND length(place_id) BETWEEN 1 AND 512)),
                precision TEXT CHECK(precision IS NULL OR precision IN ('ADDRESS','APPROXIMATE')),
                provider TEXT CHECK(provider IS NULL OR provider='nominatim_osm'),
                geocoded_at INTEGER CHECK(geocoded_at IS NULL OR typeof(geocoded_at)='integer'),
                expires_at INTEGER CHECK(expires_at IS NULL OR typeof(expires_at)='integer'),
                created_at INTEGER NOT NULL CHECK(typeof(created_at)='integer'),
                updated_at INTEGER NOT NULL CHECK(typeof(updated_at)='integer'),
                CHECK((verification_state='verified' AND formatted_address IS NOT NULL
                    AND latitude IS NOT NULL AND longitude IS NOT NULL AND precision IS NOT NULL
                    AND provider IS NOT NULL AND geocoded_at IS NOT NULL AND expires_at IS NOT NULL
                    AND expires_at=geocoded_at+2591700)
                  OR (verification_state IN ('unverified','expired') AND formatted_address IS NULL
                    AND latitude IS NULL AND longitude IS NULL AND place_id IS NULL AND precision IS NULL
                    AND provider IS NULL AND geocoded_at IS NULL AND expires_at IS NULL)))''',
            '''CREATE TABLE IF NOT EXISTS residence.geocoding_previews (
                token_hash TEXT NOT NULL PRIMARY KEY CHECK(length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
                account_id TEXT NOT NULL,session_hash TEXT NOT NULL CHECK(length(session_hash)=64 AND session_hash NOT GLOB '*[^0-9a-f]*'),
                request_id TEXT NOT NULL,
                raw_address TEXT NOT NULL CHECK(length(raw_address) BETWEEN 1 AND 500),
                address_hash TEXT NOT NULL CHECK(length(address_hash)=64 AND address_hash NOT GLOB '*[^0-9a-f]*'),
                candidates_json TEXT NOT NULL,created_at INTEGER NOT NULL CHECK(typeof(created_at)='integer'),
                expires_at INTEGER NOT NULL CHECK(typeof(expires_at)='integer' AND expires_at=created_at+600))''',
            '''CREATE TABLE IF NOT EXISTS residence.geocoding_usage (
                scope TEXT NOT NULL CHECK(scope IN ('account','server')),subject_key TEXT NOT NULL,
                window_kind TEXT NOT NULL CHECK(window_kind IN ('minute','day')),
                window_start INTEGER NOT NULL CHECK(typeof(window_start)='integer'),
                reserved_count INTEGER NOT NULL CHECK(typeof(reserved_count)='integer' AND reserved_count>=0),
                expires_at INTEGER NOT NULL CHECK(typeof(expires_at)='integer'),
                PRIMARY KEY(scope,subject_key,window_kind,window_start),
                CHECK((scope='account' AND window_kind='minute' AND window_start%60=0 AND expires_at=window_start+60)
                   OR (window_kind='day' AND window_start%86400=0 AND expires_at=window_start+86400
                     AND (scope='account' OR (scope='server' AND subject_key='global')))))''',
            '''CREATE TABLE IF NOT EXISTS residence.plan_save_operations (
                account_id TEXT NOT NULL,operation_id TEXT NOT NULL,
                request_hash TEXT NOT NULL CHECK(length(request_hash)=64 AND request_hash NOT GLOB '*[^0-9a-f]*'),
                plan_id TEXT NOT NULL,applied_version INTEGER NOT NULL CHECK(typeof(applied_version)='integer' AND applied_version>=0),
                committed_at INTEGER NOT NULL CHECK(typeof(committed_at)='integer'),
                expires_at INTEGER NOT NULL CHECK(typeof(expires_at)='integer' AND expires_at=committed_at+86400),
                PRIMARY KEY(account_id,operation_id))''',
            'CREATE INDEX IF NOT EXISTS residence.location_expiry ON user_locations(expires_at)',
            'CREATE INDEX IF NOT EXISTS residence.preview_expiry ON geocoding_previews(expires_at)',
            'CREATE INDEX IF NOT EXISTS residence.usage_expiry ON geocoding_usage(expires_at)',
            'CREATE INDEX IF NOT EXISTS residence.operation_expiry ON plan_save_operations(expires_at)',
        ]
        for index, statement in enumerate(statements):
            db.execute(statement)
            if index == 0 and version == 1:
                # Never relabel Google coordinates as OSM. Copy user input only,
                # preserving its bytes/hash/creation time for every account.
                db.execute('''INSERT INTO residence.user_locations
                    (account_id,raw_address,address_hash,verification_state,created_at,updated_at)
                    SELECT account_id,raw_address,address_hash,'unverified',created_at,?
                    FROM residence.user_locations_v1''', (self._now(),))
                # Dropping the old table also releases its old location_expiry
                # index name before the new table's indexes are created below.
                db.execute('DROP TABLE residence.user_locations_v1')
            if index == 0 and version == 2:
                # Preserve all accounts and metadata; only widen precision.
                columns = ('account_id,raw_address,address_hash,verification_state,'
                           'formatted_address,latitude,longitude,place_id,precision,provider,'
                           'geocoded_at,expires_at,created_at,updated_at')
                db.execute('INSERT INTO residence.user_locations (' + columns + ') '
                           'SELECT ' + columns + ' FROM residence.user_locations_v2')
                db.execute('DROP TABLE residence.user_locations_v2')
        if version == 1:
            db.execute('DELETE FROM residence.geocoding_previews')
        db.execute('PRAGMA residence.user_version=3')

    @contextmanager
    def _private(self):
        db = None
        try:
            # mode=rw prevents maintenance/lookup from creating an uninitialized DB.
            db = sqlite3.connect(self.path.as_uri() + '?mode=rw', uri=True, timeout=1)
            db.row_factory = sqlite3.Row
            db.execute('PRAGMA busy_timeout=1000')
            self._configure(db, 'main', private=True)
            with db:
                yield db
        except (sqlite3.Error, OSError):
            raise _storage_error() from None
        finally:
            if db is not None:
                db.close()

    def migrate_legacy(self, db):
        now = self._now()
        rows = db.execute("SELECT account_id,area FROM main.account_settings WHERE area<>''").fetchall()
        for row in rows:
            try:
                address = normalize_address(row['area'])
            except LocationError:
                raise _storage_error() from None
            existing = db.execute('SELECT 1 FROM residence.user_locations WHERE account_id=?', (row['account_id'],)).fetchone()
            if not existing:
                db.execute('''INSERT INTO residence.user_locations
                    (account_id,raw_address,address_hash,verification_state,created_at,updated_at)
                    VALUES (?,?,?,'unverified',?,?)''', (row['account_id'], address, _hash(address), now, now))
            db.execute("UPDATE main.account_settings SET area='' WHERE account_id=?", (row['account_id'],))

    @staticmethod
    def _purge(db, schema, now):
        prefix = schema + '.'
        locations = db.execute('UPDATE ' + prefix + '''user_locations SET verification_state='expired',
            formatted_address=NULL,latitude=NULL,longitude=NULL,place_id=NULL,precision=NULL,
            provider=NULL,geocoded_at=NULL,expires_at=NULL,updated_at=?
            WHERE verification_state='verified' AND expires_at<=?''', (now, now)).rowcount
        counts = {'locations': locations}
        for label, table in [('previews', 'geocoding_previews'), ('operations', 'plan_save_operations'), ('usage', 'geocoding_usage')]:
            counts[label] = db.execute('DELETE FROM ' + prefix + table + ' WHERE expires_at<=?', (now,)).rowcount
        return counts

    def purge(self, db=None):
        now = self._now()
        if db is not None:
            return self._purge(db, 'residence', now)
        with self._private() as private:
            private.execute('BEGIN IMMEDIATE')
            return self._purge(private, 'main', now)

    def read(self, db, account):
        account = _owner(account)
        now = self._now()
        row = db.execute('SELECT * FROM residence.user_locations WHERE account_id=?', (account,)).fetchone()
        # Purge before projection as well as on the periodic worker.
        if row and row['verification_state'] == 'verified' and row['expires_at'] <= now:
            db.execute('UPDATE residence.user_locations SET verification_state=\'expired\','
                       'formatted_address=NULL,latitude=NULL,longitude=NULL,place_id=NULL,precision=NULL,'
                       'provider=NULL,geocoded_at=NULL,expires_at=NULL,updated_at=? '
                       'WHERE account_id=? AND verification_state=\'verified\' AND expires_at<=?', (now, account, now))
            row = db.execute('SELECT * FROM residence.user_locations WHERE account_id=?', (account,)).fetchone()
        result = {'status': row['verification_state'] if row else 'missing',
                  'rawAddress': row['raw_address'] if row else '',
                  'formattedAddress': None, 'latitude': None, 'longitude': None,
                  'countryCode': None, 'precision': None, 'provider': None,
                  'geocodedAt': None, 'expiresAt': None}
        if row and row['verification_state'] == 'verified':
            result.update(formattedAddress=row['formatted_address'], latitude=row['latitude'],
                          longitude=row['longitude'], countryCode='VN', precision=row['precision'],
                          provider=row['provider'], geocodedAt=row['geocoded_at'], expiresAt=row['expires_at'])
        return result

    def resolve(self, db, account, session_hash, location):
        account = _owner(account)
        if not isinstance(location, dict):
            raise LocationError('Hãy xác định nơi ở trước khi lưu kế hoạch.', 'LOCATION_REQUIRED')
        intent = location.get('intent')
        keys = {'intent', 'inputAddress'}
        if intent == 'replace':
            keys.update(('previewToken', 'candidateId', 'confirmed'))
        elif intent != 'reuse':
            raise LocationError('Hãy chọn và xác nhận nơi ở.', 'LOCATION_SELECTION_REQUIRED')
        if set(location) - keys:
            raise LocationError('Thông tin nơi ở không hợp lệ.', 'REQUEST_INVALID', 400)
        address = normalize_address(location.get('inputAddress'))
        if intent == 'reuse':
            current = self.read(db, account)
            if current['status'] == 'expired':
                raise LocationError('Tọa độ nơi ở đã hết hạn. Hãy xác định lại.', 'LOCATION_EXPIRED')
            if current['status'] != 'verified':
                raise LocationError('Hãy xác định nơi ở trước khi lưu kế hoạch.', 'LOCATION_REQUIRED')
            if address != current['rawAddress']:
                raise LocationError('Hãy xác định và xác nhận địa chỉ vừa nhập.', 'LOCATION_SELECTION_REQUIRED')
            return {'intent': intent, 'account_id': account, 'location': {'intent': intent, 'inputAddress': address}}
        session_hash = _session(session_hash)
        if location.get('confirmed') is not True or not location.get('candidateId'):
            raise LocationError('Hãy chọn một địa chỉ và xác nhận.', 'LOCATION_SELECTION_REQUIRED')
        token = location.get('previewToken')
        if not isinstance(token, str) or not _TOKEN.fullmatch(token):
            raise LocationError('Bản xem trước không còn hợp lệ.', 'PREVIEW_INVALID')
        row = db.execute('''SELECT * FROM residence.geocoding_previews
            WHERE token_hash=? AND account_id=? AND session_hash=?''', (_hash(token), account, session_hash)).fetchone()
        if row is None or row['raw_address'] != address or row['address_hash'] != _hash(address):
            raise LocationError('Bản xem trước không còn hợp lệ.', 'PREVIEW_INVALID')
        now = self._now()
        if row['expires_at'] <= now:
            raise LocationError('Bản xem trước đã hết hạn. Hãy xác định lại.', 'PREVIEW_EXPIRED')
        try:
            candidates = json.loads(row['candidates_json'])
        except (ValueError, TypeError):
            raise _storage_error() from None
        if (not isinstance(candidates, list) or not 1 <= len(candidates) <= 40
                or not all(_valid_stored_candidate(c, row['created_at']) for c in candidates)
                or len({c['candidateId'] for c in candidates}) != len(candidates)):
            raise _storage_error()
        candidate = next((c for c in candidates if c['candidateId'] == location['candidateId']), None)
        if candidate is None:
            raise LocationError('Ứng viên không thuộc bản xem trước này.', 'PREVIEW_INVALID')
        if candidate['expiresAt'] <= now:
            raise LocationError('Tọa độ nơi ở đã hết hạn. Hãy xác định lại.', 'LOCATION_EXPIRED')
        return {'intent': intent, 'account_id': account, 'session_hash': session_hash,
                'location': dict(location, inputAddress=address), 'candidate': candidate,
                'token_hash': row['token_hash']}

    def save(self, db, account, choice):
        account = _owner(account)
        if not isinstance(choice, dict) or choice.get('account_id') != account:
            raise LocationError('Bản xem trước không còn hợp lệ.', 'PREVIEW_INVALID')
        # Re-read authoritative rows and clock, including when resolve happened earlier.
        choice = self.resolve(db, account, choice.get('session_hash'), choice.get('location'))
        if choice['intent'] == 'reuse':
            return self.read(db, account)
        now = self._now()
        candidate = choice['candidate']
        if candidate['expiresAt'] <= now:
            raise LocationError('Tọa độ nơi ở đã hết hạn. Hãy xác định lại.', 'LOCATION_EXPIRED')
        consumed = db.execute('''DELETE FROM residence.geocoding_previews
            WHERE token_hash=? AND account_id=? AND session_hash=? AND expires_at>?''',
                              (choice['token_hash'], account, choice['session_hash'], now)).rowcount
        if consumed != 1:
            raise LocationError('Bản xem trước đã hết hạn. Hãy xác định lại.', 'PREVIEW_EXPIRED')
        address = choice['location']['inputAddress']
        db.execute('''INSERT INTO residence.user_locations
            (account_id,raw_address,address_hash,verification_state,formatted_address,latitude,longitude,
             place_id,precision,provider,geocoded_at,expires_at,created_at,updated_at)
            VALUES (?,?,?,'verified',?,?,?,?,?,?,?,?,?,?)
            ON CONFLICT(account_id) DO UPDATE SET raw_address=excluded.raw_address,address_hash=excluded.address_hash,
              verification_state=excluded.verification_state,formatted_address=excluded.formatted_address,
              latitude=excluded.latitude,longitude=excluded.longitude,place_id=excluded.place_id,
              precision=excluded.precision,provider=excluded.provider,geocoded_at=excluded.geocoded_at,
              expires_at=excluded.expires_at,updated_at=excluded.updated_at''',
                   (account, address, _hash(address), candidate['formattedAddress'], candidate['latitude'],
                    candidate['longitude'], candidate['placeId'], candidate['precision'], PROVIDER,
                    candidate['geocodedAt'], candidate['expiresAt'], now, now))
        return self.read(db, account)

    def get_operation(self, db, account, operation_id, request_hash=None):
        account = _owner(account)
        operation_id = normalize_uuid(operation_id)
        now = self._now()
        row = db.execute('SELECT * FROM residence.plan_save_operations WHERE account_id=? AND operation_id=?',
                         (account, operation_id)).fetchone()
        if row is None:
            return None
        if row['expires_at'] <= now:
            db.execute('DELETE FROM residence.plan_save_operations WHERE account_id=? AND operation_id=? AND expires_at<=?',
                       (account, operation_id, now))
            return None
        if request_hash is not None and row['request_hash'] != request_hash:
            raise LocationError('Mã thao tác đã được dùng cho nội dung khác.', 'OPERATION_CONFLICT', 409)
        return {'operationId': row['operation_id'], 'planId': row['plan_id'],
                'appliedVersion': row['applied_version'], 'committedAt': row['committed_at'],
                'expiresAt': row['expires_at']}

    def record_operation(self, db, account, operation_id, request_hash, plan_id, version):
        account = _owner(account)
        operation_id = normalize_uuid(operation_id)
        if (not isinstance(request_hash, str) or not _HEX.fullmatch(request_hash)
                or not isinstance(plan_id, str) or not plan_id
                or type(version) is not int or version < 0):
            raise _storage_error()
        now = self._now()
        db.execute('''INSERT INTO residence.plan_save_operations
            (account_id,operation_id,request_hash,plan_id,applied_version,committed_at,expires_at)
            VALUES (?,?,?,?,?,?,?)''', (account, operation_id, request_hash, plan_id, version, now, now + OPERATION_TTL))
        return {'operationId': operation_id, 'planId': plan_id, 'appliedVersion': version,
                'committedAt': now, 'expiresAt': now + OPERATION_TTL}

    def _reserve(self, account):
        now = self._now()
        windows = [('account', account, 'minute', now // 60 * 60, 60, self.limits['account_minute']),
                   ('account', account, 'day', now // 86400 * 86400, 86400, self.limits['account_day']),
                   ('server', 'global', 'day', now // 86400 * 86400, 86400, self.limits['server_day'])]
        with self._private() as private:
            private.execute('BEGIN IMMEDIATE')
            retries = []
            for scope, subject, kind, start, duration, limit in windows:
                row = private.execute('''SELECT reserved_count FROM geocoding_usage
                    WHERE scope=? AND subject_key=? AND window_kind=? AND window_start=?''',
                                      (scope, subject, kind, start)).fetchone()
                if row and row['reserved_count'] >= limit:
                    retries.append(start + duration - now)
            if retries:
                raise LocationError('Đã đạt hạn mức tra cứu. Hãy thử lại sau.',
                                    'GEOCODING_RATE_LIMITED', 429, max(retries))
            for scope, subject, kind, start, duration, limit in windows:
                private.execute('''INSERT INTO geocoding_usage
                    (scope,subject_key,window_kind,window_start,reserved_count,expires_at)
                    VALUES (?,?,?,?,1,?) ON CONFLICT(scope,subject_key,window_kind,window_start)
                    DO UPDATE SET reserved_count=reserved_count+1''', (scope, subject, kind, start, start + duration))

    def _cached_public_preview(self, account, session_hash, address, request_id):
        """Reuse a short-lived same-owner/session preview, never its raw token."""
        with self._private() as private:
            private.execute('BEGIN IMMEDIATE')
            now=self._now()
            rows=private.execute('''SELECT * FROM geocoding_previews
                WHERE account_id=? AND session_hash=? AND raw_address=? AND address_hash=? AND expires_at>?
                ORDER BY created_at DESC,rowid DESC''',
                (account,session_hash,address,_hash(address),now)).fetchall()
            for row in rows:
                try:
                    candidates=json.loads(row['candidates_json'])
                except (ValueError,TypeError,RecursionError,OverflowError):
                    continue
                if (not isinstance(candidates,list) or not 1<=len(candidates)<=40
                        or not all(_valid_stored_candidate(c,row['created_at']) for c in candidates)
                        or len({c['candidateId'] for c in candidates})!=len(candidates)):
                    continue
                now=self._now()
                if row['expires_at']<=now or any(c['expiresAt']<=now for c in candidates):
                    continue
                # Keep only the minimal, validated fields. IDs and both source
                # timestamps retain their original values; no TTL is renewed.
                candidates=[{key:value for key,value in c.items() if key in _CANDIDATE_FIELDS}
                            for c in candidates]
                token=secrets.token_urlsafe(32)
                private.execute('''INSERT INTO geocoding_previews
                    (token_hash,account_id,session_hash,request_id,raw_address,address_hash,candidates_json,created_at,expires_at)
                    VALUES (?,?,?,?,?,?,?,?,?)''',(_hash(token),account,session_hash,request_id,
                        address,_hash(address),json.dumps(candidates,ensure_ascii=False,allow_nan=False),
                        row['created_at'],row['expires_at']))
                return _preview_response(address,request_id,token,candidates,row['expires_at'])
        return None

    def geocode(self, account, session_hash, address, clientRequestId, provider):
        account = _owner(account)
        session_hash = _session(session_hash)
        address = normalize_address(address)
        normalize_uuid(clientRequestId)
        if provider is None or not callable(getattr(provider, 'geocode', None)):
            raise LocationError('Dịch vụ xác định địa chỉ chưa sẵn sàng.', 'GEOCODING_UNAVAILABLE', 503)
        if getattr(provider, 'configured', True) is False:
            raise LocationError('Dịch vụ xác định địa chỉ chưa sẵn sàng.', 'GEOCODING_UNAVAILABLE', 503)
        preflight = getattr(provider, 'ensure_available', None)
        if callable(preflight):
            preflight()
        if getattr(provider,'is_public',False) is True:
            cached=self._cached_public_preview(account,session_hash,address,clientRequestId)
            if cached is not None:
                return cached
        self._reserve(account)
        try:
            values = provider.geocode(address)
        except LocationError:
            raise
        except Exception:
            raise LocationError('Chưa thể xác định địa chỉ. Hãy thử lại sau.', 'GEOCODING_UNAVAILABLE', 503) from None
        now = self._now()
        if not isinstance(values, list):
            raise LocationError('Chưa thể xác định địa chỉ. Hãy thử lại sau.', 'GEOCODING_UNAVAILABLE', 503)
        candidates = [candidate for value in values if (candidate := _candidate(value, now)) is not None]
        if not candidates:
            raise LocationError('Chưa có vị trí hợp lệ tại Việt Nam. Hãy kiểm tra địa chỉ rồi thử lại.', 'LOCATION_NO_MATCH')
        if len(candidates) > 40:
            raise LocationError('Dịch vụ trả quá giới hạn 40 gợi ý. Hãy nhập rõ khu vực hơn.', 'LOCATION_TOO_MANY_MATCHES')
        token = secrets.token_urlsafe(32)
        with self._private() as private:
            private.execute('BEGIN IMMEDIATE')
            private.execute('''INSERT INTO geocoding_previews
                (token_hash,account_id,session_hash,request_id,raw_address,address_hash,candidates_json,created_at,expires_at)
                VALUES (?,?,?,?,?,?,?,?,?)''', (_hash(token), account, session_hash, clientRequestId,
                    address, _hash(address), json.dumps(candidates, ensure_ascii=False, allow_nan=False), now, now + PREVIEW_TTL))
        return _preview_response(address,clientRequestId,token,candidates,now+PREVIEW_TTL)


def main(argv=None):
    """Standalone maintenance for an explicitly selected existing private file."""
    parser = argparse.ArgumentParser(description='Dọn dữ liệu vị trí hết hạn; không tạo database hoặc backup.')
    parser.add_argument('--private-path', required=True, type=Path)
    args = parser.parse_args(argv)
    try:
        path = args.private_path.resolve()
        # This sentinel main path is never opened; purge only opens mode=rw private.
        store = LocationStore(path.parent / '__maintenance_main__.sqlite3', path=path)
        counts = store.purge()
    except LocationError as error:
        print(error.code)
        return 1
    print(json.dumps(counts, sort_keys=True))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())

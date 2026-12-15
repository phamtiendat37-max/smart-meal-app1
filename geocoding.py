"""Configured Nominatim search with bounded, isolated workers.

No database, request URL, provider body or credential is logged here. A worker
receives only request values and one pipe; it never receives application state
or database locks. Tests can inject a module-level, spawn-picklable worker.
"""
import ipaddress
import json
import math
import multiprocessing
import os
import re
import threading
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

from backend.user_location import LocationError, normalize_address


MAX_RESPONSE_BYTES = 1024 * 1024
MAX_CANDIDATES = 40
_STREET_KEYS = ('road', 'pedestrian', 'residential', 'footway', 'path')
# Numbered addr:place addresses need no street. Keep these named local anchors
# explicit; a city, district or country alone never identifies a house here.
_PLACE_KEYS = ('place', 'locality', 'hamlet', 'village', 'neighbourhood')
_BUILDING_POI_CATEGORIES = ('amenity', 'shop', 'office', 'tourism')
_NON_BUILDINGS = frozenset(('no', '0', 'false', 'none', 'demolished', 'ruins', 'construction'))
_OSM_TYPES = {'node': 'N', 'way': 'W', 'relation': 'R'}
_NUMBER = re.compile(r'^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$')
_REFERENCE = re.compile(r'^[NWR][1-9][0-9]{0,18}$')
# Across provider instances within one server process, at most four children
# can be alive. The per-instance limit below can only tighten this bound.
_GLOBAL_SLOTS = threading.BoundedSemaphore(4)
_START_LOCK = threading.Lock()
_NEXT_START = 0.0
_rate_clock = time.monotonic
_PUBLIC_HOST = 'nominatim.openstreetmap.org'
_PUBLIC_LOCK = threading.Lock()
_PUBLIC_IN_USE = False
_PUBLIC_READY_AT = 0.0
_ERRORS = {
    'LOCATION_NO_MATCH': ('OpenStreetMap chưa có kết quả phù hợp. Hãy kiểm tra cách viết hoặc tên địa chỉ; dữ liệu khu vực có thể còn thiếu.', 422, None),
    'LOCATION_NOT_SPECIFIC': ('OpenStreetMap có kết quả nhưng dữ liệu tên hoặc tọa độ không hợp lệ, hoặc nằm ngoài Việt Nam. Hãy kiểm tra địa chỉ rồi thử lại.', 422, None),
    'LOCATION_TOO_MANY_MATCHES': ('Dịch vụ trả quá giới hạn 40 gợi ý. Hãy nhập rõ khu vực hơn.', 422, None),
    'GEOCODING_UNAVAILABLE': ('Chưa thể xác định vị trí. Hãy thử lại sau.', 503, None),
    'GEOCODING_TIMEOUT': ('Tra cứu vị trí mất quá lâu. Bạn có thể chủ động thử lại.', 504, None),
    'GEOCODING_BUSY': ('Dịch vụ xác định vị trí đang bận. Hãy thử lại sau.', 429, 1),
}


def _error(code='GEOCODING_UNAVAILABLE'):
    if code not in _ERRORS:
        code = 'GEOCODING_UNAVAILABLE'
    message, status, retry = _ERRORS[code]
    return LocationError(message, code, status, retry_after=retry)


def _text(value, maximum):
    return (isinstance(value, str) and bool(value.strip()) and len(value) <= maximum
            and not any(unicodedata.category(c) in ('Cc', 'Cs') for c in value))


def _coordinate(value, bound):
    # Bounds first also reject enormous JSON integers without float conversion.
    return type(value) in (int, float) and -bound <= value <= bound and math.isfinite(value)


def _parse_coordinate(value, bound):
    if isinstance(value, str):
        if not 1 <= len(value) <= 64 or not _NUMBER.fullmatch(value):
            return None
        try:
            value = float(value)
        except (ValueError, OverflowError):
            return None
    return float(value) if _coordinate(value, bound) else None


def _osm_reference(kind, identifier):
    if not isinstance(kind, str) or kind not in _OSM_TYPES:
        return None
    if type(identifier) is int:
        number = identifier
    elif isinstance(identifier, str) and len(identifier) <= 19 and identifier.isascii() and identifier.isdigit():
        number = int(identifier)
    else:
        return None
    if not 0 < number <= 2 ** 63 - 1:
        return None
    return _OSM_TYPES[kind] + str(number)


def _minimal_candidate(value):
    """Recheck the child protocol before returning only the permitted fields."""
    if not isinstance(value, dict):
        return None
    address = value.get('formattedAddress')
    place = value.get('placeId')
    latitude, longitude = value.get('latitude'), value.get('longitude')
    precision = value.get('precision')
    if (not _text(address, 2000) or not _text(place, 512)
            or not _coordinate(latitude, 90) or not _coordinate(longitude, 180)
            or not _REFERENCE.fullmatch(place) or int(place[1:]) > 2 ** 63 - 1
            or precision not in ('ADDRESS', 'APPROXIMATE')
            or value.get('countryCode') != 'VN'):
        return None
    return {'formattedAddress': address, 'latitude': latitude, 'longitude': longitude,
            'placeId': place, 'precision': precision, 'countryCode': 'VN'}


def _positive_building_tag(value):
    return _text(value, 500) and value.strip().lower() not in _NON_BUILDINGS


def _physical_building(value):
    """Require explicit object-level building evidence, never a pin or name alone."""
    category, kind = value.get('category'), value.get('type')
    if category == 'building':
        return _positive_building_tag(kind)
    if category == 'place' and kind == 'house':
        return True
    extras = value.get('extratags')
    return (category in _BUILDING_POI_CATEGORIES and _text(kind, 500)
            and isinstance(extras, dict) and _positive_building_tag(extras.get('building')))


def _from_nominatim(value):
    if not isinstance(value, dict):
        return None
    address = value.get('address')
    if not isinstance(address, dict):
        return None
    country = address.get('country_code')
    if not isinstance(country, str) or country.lower() != 'vn':
        return None
    numbered_address = _text(address.get('house_number'), 500) and any(
        _text(address.get(key), 500) for key in _STREET_KEYS + _PLACE_KEYS)
    # Preserve every usable suggestion, including streets, POIs and areas.
    # ADDRESS describes object-level evidence, never guaranteed accuracy.
    precision = ('ADDRESS' if type(value.get('place_rank')) is int
                 and value['place_rank'] == 30
                 and (numbered_address or _physical_building(value)) else 'APPROXIMATE')
    return _minimal_candidate({
        'formattedAddress': value.get('display_name'),
        'placeId': _osm_reference(value.get('osm_type'), value.get('osm_id')),
        'latitude': _parse_coordinate(value.get('lat'), 90),
        'longitude': _parse_coordinate(value.get('lon'), 180), 'precision': precision,
        'countryCode': 'VN',
    })


def _reject_constant(_value):
    raise ValueError('Non-finite JSON number')


def decode_response(body, max_bytes=MAX_RESPONSE_BYTES):
    """Keep usable Vietnam suggestions in the provider's original order."""
    if not isinstance(body, (bytes, bytearray)) or len(body) > max_bytes:
        raise _error() from None
    try:
        payload = json.loads(body.decode('utf-8'), parse_constant=_reject_constant)
    except (ValueError, TypeError, UnicodeError, RecursionError, OverflowError):
        raise _error() from None
    if not isinstance(payload, list):
        raise _error() from None
    candidates = []
    for result in payload:
        candidate = _from_nominatim(result)
        if candidate is not None:
            candidates.append(candidate)
            if len(candidates) > MAX_CANDIDATES:
                raise _error('LOCATION_TOO_MANY_MATCHES') from None
    if not candidates:
        raise _error('LOCATION_NOT_SPECIFIC' if payload else 'LOCATION_NO_MATCH') from None
    return candidates


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        return None


def _normalize_endpoint(value):
    """Explicit admin endpoint only; blank configuration never has a fallback."""
    if not isinstance(value, str):
        return ''
    value = value.strip()
    if (not value or '?' in value or '#' in value or '\\' in value
            or any(c.isspace() or unicodedata.category(c) in ('Cc', 'Cs') for c in value)):
        return ''
    try:
        parsed = urllib.parse.urlsplit(value)
        if parsed.scheme not in ('https', 'http') or parsed.username is not None or parsed.password is not None:
            return ''
        host = (parsed.hostname or '').encode('idna').decode('ascii').lower().rstrip('.')
        port = parsed.port
        if not host or (port is not None and not 1 <= port <= 65535):
            return ''
        if '%' in host:
            return ''
        try:
            ip = ipaddress.ip_address(host)
        except ValueError:
            ip = None
            if not re.fullmatch(r'[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?', host) or '..' in host:
                return ''
        if parsed.scheme == 'http' and host != 'localhost' and not (ip and ip.is_loopback):
            return ''
        if not parsed.path or parsed.path == '/':
            return ''
        netloc = ('[' + host + ']') if ':' in host else host
        if port is not None:
            netloc += ':' + str(port)
        path = urllib.parse.quote(parsed.path, safe="/%:@!$&'()*+,;=-._~")
        return urllib.parse.urlunsplit((parsed.scheme, netloc, path, '', ''))
    except (ValueError, UnicodeError):
        return ''


def _user_agent(value):
    return value if _text(value, 256) and value.isascii() else ''


def _claim_start():
    """A process-wide initiation gate; reject instead of sleeping/queuing."""
    global _NEXT_START
    with _START_LOCK:
        now = _rate_clock()
        if now < _NEXT_START:
            raise _error('GEOCODING_BUSY')
        _NEXT_START = now + 1.0


def _claim_public():
    """Public demo: no overlapping child and no queue during the cooldown."""
    global _PUBLIC_IN_USE
    with _PUBLIC_LOCK:
        if _PUBLIC_IN_USE or _rate_clock() < _PUBLIC_READY_AT:
            raise _error('GEOCODING_BUSY')
        _PUBLIC_IN_USE = True


def _release_public():
    """Only call once the child is proved dead, or no child was ever started."""
    global _PUBLIC_IN_USE, _PUBLIC_READY_AT
    with _PUBLIC_LOCK:
        if _PUBLIC_IN_USE:
            _PUBLIC_READY_AT = _rate_clock() + 1.0
            _PUBLIC_IN_USE = False


def _request_bytes(address, search_url, user_agent, socket_timeout, max_bytes):
    endpoint = _normalize_endpoint(search_url)
    agent = _user_agent(user_agent)
    if not endpoint or not agent:
        raise _error() from None
    query = urllib.parse.urlencode({'q': address, 'format': 'jsonv2', 'addressdetails': 1, 'extratags': 1,
                                    'countrycodes': 'vn', 'accept-language': 'vi', 'limit': MAX_CANDIDATES})
    request = urllib.request.Request(endpoint + '?' + query,
                                     headers={'Accept': 'application/json', 'User-Agent': agent})
    try:
        opener = urllib.request.build_opener(_NoRedirect())
        with opener.open(request, timeout=socket_timeout) as response:
            data = response.read(max_bytes + 1)
        if not isinstance(data, bytes) or len(data) > max_bytes:
            raise _error()
        return data
    except TimeoutError:
        raise _error('GEOCODING_TIMEOUT') from None
    except urllib.error.HTTPError as exc:
        code = 'GEOCODING_BUSY' if exc.code == 429 else 'GEOCODING_UNAVAILABLE'
        exc.close()  # Release the response without logging its URL/reason/body.
        raise _error(code) from None
    except urllib.error.URLError as exc:
        if isinstance(exc.reason, TimeoutError):
            raise _error('GEOCODING_TIMEOUT') from None
        raise _error() from None
    except BaseException:
        raise _error() from None


def _worker(pipe, address, search_url, user_agent, socket_timeout, max_bytes):
    """Module-level target: spawn can import it safely on Windows and macOS."""
    try:
        candidates = decode_response(_request_bytes(address, search_url, user_agent, socket_timeout, max_bytes), max_bytes)
        message = ('ok', candidates)
    except LocationError as exc:
        message = ('error', exc.code if exc.code in _ERRORS else 'GEOCODING_UNAVAILABLE')
    except BaseException:
        message = ('error', 'GEOCODING_UNAVAILABLE')
    try:
        pipe.send(message)
    except BaseException:
        pass  # Parent has timed out or shut down; never print provider details.
    finally:
        pipe.close()


def _receive(pipe, messages, done):
    # A reader thread keeps a partial IPC frame from blocking the deadline.
    # Killing the sole writer closes the pipe and releases a blocked receive.
    try:
        messages.append(pipe.recv())
    except BaseException:
        messages.append(None)
    finally:
        done.set()


def _alive(process):
    try:
        return process.is_alive()
    except (ValueError, AssertionError):
        return False


def _stop(process):
    """Bounded cleanup; caller retains its capacity slot if death is unproved."""
    try:
        if _alive(process):
            process.terminate()
        process.join(timeout=.2)
        if _alive(process):
            process.kill()
            process.join(timeout=.2)
    except (ValueError, AssertionError, OSError):
        pass
    return not _alive(process)


class NominatimGeocoder:
    def __init__(self, search_url=None, user_agent=None, *, deadline=12.0, socket_timeout=6.0,
                 max_workers=4, max_bytes=MAX_RESPONSE_BYTES, worker=None, context=None):
        for value, maximum in ((deadline, 12), (socket_timeout, 6)):
            if type(value) not in (int, float) or not math.isfinite(value) or not 0 < value <= maximum:
                raise ValueError('Geocoding time limit is outside the supported range.')
        if type(max_workers) is not int or not 1 <= max_workers <= 4:
            raise ValueError('Geocoding supports one to four workers.')
        if type(max_bytes) is not int or not 1 <= max_bytes <= MAX_RESPONSE_BYTES:
            raise ValueError('Geocoding response limit exceeds the supported range.')
        endpoint = os.environ.get('NOMINATIM_SEARCH_URL', '') if search_url is None else search_url
        agent = os.environ.get('NOMINATIM_USER_AGENT', 'BepSinhVien/1.0') if user_agent is None else user_agent
        self._search_url = _normalize_endpoint(endpoint)
        self._user_agent = _user_agent(agent)
        self._deadline, self._socket_timeout, self._max_bytes = float(deadline), float(socket_timeout), max_bytes
        self._context = context or multiprocessing.get_context('spawn')
        if self._context.get_start_method() != 'spawn':
            raise ValueError('Geocoding workers require the spawn context.')
        self._worker = worker or _worker
        self._slots = threading.BoundedSemaphore(max_workers)
        self._lock = threading.RLock()
        self._active = set()
        self._closed = False

    @property
    def configured(self):
        return bool(self._search_url and self._user_agent) and not self._closed

    @property
    def is_public(self):
        return urllib.parse.urlsplit(self._search_url).hostname == _PUBLIC_HOST

    def ensure_available(self):
        if not self.configured:
            raise _error() from None

    def _retire(self, process):
        if not _stop(process):
            # Quarantine a stubborn child; do not release capacity and spawn
            # more children beyond the advertised limit. close() retries it.
            return
        with self._lock:
            if process not in self._active:
                return
            self._active.remove(process)
            try:
                process.close()
            except (ValueError, OSError):
                pass
            self._slots.release()
            _GLOBAL_SLOTS.release()
            if self.is_public:
                _release_public()

    def geocode(self, address):
        address = normalize_address(address)
        self.ensure_available()
        if not self._slots.acquire(blocking=False):
            raise _error('GEOCODING_BUSY') from None
        if not _GLOBAL_SLOTS.acquire(blocking=False):
            self._slots.release()
            raise _error('GEOCODING_BUSY') from None
        process = read_pipe = write_pipe = reader = None
        registered = False
        public_claimed = False
        started = time.monotonic()
        messages, done = [], threading.Event()
        try:
            if self.is_public:
                _claim_public()
                public_claimed = True
            else:
                _claim_start()
            read_pipe, write_pipe = self._context.Pipe(duplex=False)
            process = self._context.Process(target=self._worker,
                                            args=(write_pipe, address, self._search_url, self._user_agent, self._socket_timeout, self._max_bytes),
                                            daemon=True)
            with self._lock:
                self.ensure_available()
                process.start()
                self._active.add(process)
                registered = True
            write_pipe.close()
            reader = threading.Thread(target=_receive, args=(read_pipe, messages, done), daemon=True)
            reader.start()
            remaining = self._deadline - (time.monotonic() - started)
            if remaining <= 0 or not done.wait(remaining):
                raise _error('GEOCODING_TIMEOUT')
            message = messages[0] if messages else None
            if not isinstance(message, tuple) or len(message) != 2:
                raise _error()
            kind, value = message
            if kind == 'error':
                raise _error(value if isinstance(value, str) else 'GEOCODING_UNAVAILABLE')
            if kind != 'ok' or not isinstance(value, list) or not 1 <= len(value) <= MAX_CANDIDATES:
                raise _error()
            candidates = [_minimal_candidate(candidate) for candidate in value]
            if any(candidate is None for candidate in candidates):
                raise _error()
            return candidates
        except LocationError:
            raise
        except BaseException:
            raise _error() from None
        finally:
            if write_pipe is not None:
                write_pipe.close()
            if registered:
                self._retire(process)
            else:
                stopped = process is None or _stop(process)
                if not stopped:
                    # Startup failed after a child appeared: quarantine its
                    # capacity/public lease until close() can prove it dead.
                    with self._lock:
                        self._active.add(process)
                if process is not None:
                    if stopped:
                        try:
                            process.close()
                        except (ValueError, OSError):
                            pass
                if stopped:
                    self._slots.release()
                    _GLOBAL_SLOTS.release()
                    if public_claimed:
                        _release_public()
            if read_pipe is not None:
                read_pipe.close()
            if reader is not None:
                reader.join(timeout=.2)

    def close(self):
        with self._lock:
            self._closed = True
            children = tuple(self._active)
        for process in children:
            self._retire(process)

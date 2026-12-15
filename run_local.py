"""Loopback server for authenticated accounts and allowlisted frontend files.

Uses only Python's standard library; not a production deployment server.
Email/password verification is backed by a private SQLite database.
"""
import argparse
import json
import hashlib
import hmac
import secrets
import mimetypes
import os
import socket
import sqlite3
import threading
import time
from http.cookies import SimpleCookie, CookieError
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from backend.accounts import Accounts, PasswordError, SESSION_SECONDS, DEFAULT_DATABASE
from backend.application import Application, Conflict
from backend.user_location import LocationError
from backend.suggestion_jobs import SuggestionError
from backend.password_reset import PasswordResetManager

ROOT = Path(__file__).resolve().parent
COOKIE = 'bep_session'
PAGES = {'index.html', 'login.html', 'dashboard.html', 'kham-pha-mon-an.html'}
ASSETS = {'css', 'js', 'assets'}


class LoopbackServer(ThreadingHTTPServer):
    allow_reuse_address = not hasattr(socket, 'SO_EXCLUSIVEADDRUSE')

    def server_bind(self):
        exclusive = getattr(socket, 'SO_EXCLUSIVEADDRUSE', None)
        if exclusive is not None:
            self.socket.setsockopt(socket.SOL_SOCKET, exclusive, 1)
        super().server_bind()

    def server_close(self):
        cleanup = getattr(self, 'location_cleanup', None)
        if cleanup:
            cleanup()
            self.location_cleanup = None
        super().server_close()


def load_env():
    env_file = ROOT / '.env'
    if not env_file.is_file():
        return
    try:
        with open(env_file, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith('#') or '=' not in line:
                    continue
                k, v = line.split('=', 1)
                k = k.strip()
                v = v.strip().strip('"').strip("'")
                if k and k not in os.environ:
                    os.environ[k] = v
    except Exception:
        pass


load_env()


def create_server(port=8000, database_path=None, application_path=None, mock_email_sender=None,
                  *, location_path=None, geocoder=None, clock=None, location_limits=None,
                  maintenance_interval=60, cookie_name=None,suggestions_path=None,
                  suggestion_limits=None,suggestion_worker=None, max_guests=200):
    load_env()
    session_cookie=COOKIE if cookie_name is None else cookie_name
    if (not isinstance(session_cookie,str) or not 1<=len(session_cookie)<=64 or
        not session_cookie.isascii() or not session_cookie.replace('_','').isalnum()):
        raise ValueError('Tên cookie phiên không hợp lệ.')
    # Authentication database, separate from application data.
    path = Path(database_path or os.environ.get('AUTH_DATABASE_PATH', str(DEFAULT_DATABASE)))
    if not path.is_absolute():
        path = ROOT / path
    path = path.resolve()
    if path == ROOT or any(path.is_relative_to(ROOT / folder) for folder in ASSETS):
        raise ValueError('Database phải nằm ngoài thư mục public css/js/assets.')
    now_fn = clock or time.time
    store = Accounts(path, clock=now_fn)
    mock_sender = mock_email_sender
    if os.environ.get('MOCK_RESEND') == '1' and not mock_sender:
        mock_sender = lambda to, otp, name: {'id': 'mock_test_resend'}
    reset_manager = PasswordResetManager(path, store, mock_email_sender=mock_sender)
    default_app=path.parent / ('application.sqlite3' if database_path is None else path.stem+'-application.sqlite3')
    app_path=Path(application_path or (default_app if database_path is not None else os.environ.get('APP_DATABASE_PATH',str(default_app))))
    if not app_path.is_absolute():app_path=ROOT/app_path
    app_path=app_path.resolve()
    if app_path==path:raise ValueError('Database tài khoản và database nghiệp vụ phải là hai file riêng.')
    if any(app_path.is_relative_to(ROOT / folder) for folder in ASSETS):
        raise ValueError('Database nghiệp vụ phải nằm ngoài thư mục public.')
    if location_limits is None:
        def limit(name,default):
            try:
                value=int(os.environ.get(name,default))
                return value if 1<=value<=1000000 else default
            except (TypeError,ValueError):return default
        location_limits={'account_minute':limit('GEOCODING_PER_ACCOUNT_MINUTE',5),
            'account_day':limit('GEOCODING_PER_ACCOUNT_DAY',20),
            'global_day':limit('GEOCODING_GLOBAL_DAY',100)}
    application=Application(app_path,location_path=location_path,geocoder=geocoder,clock=clock,
        auth_path=path,public_root=ROOT,location_limits=location_limits,suggestions_path=suggestions_path,
        suggestion_limits=suggestion_limits,suggestion_worker=suggestion_worker)
    login_attempts = []
    login_lock = threading.Lock()
    pwd_change_attempts = {}
    pwd_change_lock = threading.Lock()
    guest_attempts = {}
    guest_lock = threading.Lock()
    context_key=secrets.token_bytes(32)
    def context_headers(token,account):
        if not account:return {}
        marker=hmac.new(context_key,token.encode('utf-8'),hashlib.sha256).hexdigest()
        return {'X-Bep-Account':account['id'],'X-Bep-Session-Context':marker}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass  # Do not log cookies or profile data.

        def send(self, status, body, content_type='application/json; charset=utf-8', cookie=None, headers=None):
            try:
                if cookie:
                    response_cookie=SimpleCookie()
                    response_cookie.load(cookie)
                    new_token=response_cookie[session_cookie].value if session_cookie in response_cookie else ''
                    if new_token:
                        self.auth_headers=context_headers(new_token,store.get(new_token))
                self.send_response(status)
                self.send_header('Content-Type', content_type)
                self.send_header('Content-Length', str(len(body)))
                self.send_header('Cache-Control', 'no-store')
                self.send_header('X-Content-Type-Options', 'nosniff')
                self.send_header('Referrer-Policy', 'same-origin')
                if cookie:
                    self.send_header('Set-Cookie', cookie)
                for key,value in getattr(self,'auth_headers',{}).items():
                    self.send_header(key,value)
                for key,value in (headers or {}).items():
                    self.send_header(key,str(value))
                self.end_headers()
                if self.command != 'HEAD':
                    self.wfile.write(body)
            except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
                pass

        def json(self, status, data, cookie=None, headers=None):
            self.send(status, json.dumps(data, ensure_ascii=False, allow_nan=False).encode(), cookie=cookie, headers=headers)

        def token(self):
            try:
                cookies = SimpleCookie(self.headers.get('Cookie', ''))
                return cookies[session_cookie].value if session_cookie in cookies else ''
            except CookieError:
                return ''

        def application_api(self):
            account=store.get(self.token())
            if not account:return self.json(401,{'error':'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.','code':'AUTH_REQUIRED'})
            method=self.command;route=urlsplit(self.path).path
            payload={}
            if method!='GET':
                origin='http://'+self.headers.get('Host','')
                if self.headers.get('Origin')!=origin or self.headers.get('X-Bep-Request')!='1':
                    return self.json(403,{'error':'Yêu cầu không hợp lệ.','code':'REQUEST_FORBIDDEN'})
                try:
                    size=int(self.headers.get('Content-Length','0'))
                    maximum=4096 if route=='/api/location/geocode' else 65536
                    if not 0<size<=maximum:raise ValueError('Dữ liệu yêu cầu quá lớn hoặc trống.')
                    if self.headers.get('Content-Type','').split(';')[0]!='application/json':raise ValueError('Yêu cầu cần dữ liệu JSON.')
                    def bad_constant(_):raise ValueError('JSON có giá trị số không hợp lệ.')
                    payload=json.loads(self.rfile.read(size),parse_constant=bad_constant)
                    if not isinstance(payload,dict):raise ValueError('Dữ liệu không hợp lệ.')
                except (ValueError,UnicodeError,RecursionError):return self.json(400,{'error':'Dữ liệu yêu cầu không hợp lệ.','code':'REQUEST_INVALID'})
            try:
                user=account['id'];status=200
                if route=='/api/catalog/base' and method=='GET':data=application.catalog()
                elif route=='/api/catalog' and method=='GET':data=application.catalog_for(user)
                elif route=='/api/state' and method=='GET':data=application.snapshot(user)
                elif route=='/api/location/geocode' and method=='POST':
                    if set(payload)!={'address','clientRequestId'}:
                        raise LocationError('Dữ liệu tra cứu không hợp lệ.','REQUEST_INVALID',400)
                    if account.get('isGuest'):
                        if not store.reserve_guest_quota(user, 'geocode', limit=5):
                            return self.json(429, {
                                'error': 'Bạn đã dùng hết 5 lượt tra địa chỉ ở chế độ khách. Đăng ký tài khoản để dùng tiếp.',
                                'code': 'GUEST_QUOTA_EXCEEDED',
                            })
                        try:
                            data = application.geocode(user, store.digest(self.token()), payload['address'], payload['clientRequestId'])
                        except LocationError as exc:
                            if exc.code in ('ADDRESS_INVALID', 'ADDRESS_REQUIRED', 'REQUEST_INVALID'):
                                store.release_guest_quota(user, 'geocode')
                            raise
                    else:
                        data=application.geocode(user,store.digest(self.token()),payload['address'],payload['clientRequestId'])
                elif route=='/api/shopping/route' and method=='POST':
                    from backend.shopping_tracking import find_stores
                    data=find_stores(application,user,store.digest(self.token()),payload)
                elif route.startswith('/api/location/saves/') and method=='GET':
                    data=application.location_receipt(user,route.removeprefix('/api/location/saves/'))
                elif route=='/api/suggestions' and method=='POST':
                    if account.get('isGuest'):
                        if not store.reserve_guest_quota(user, 'suggestion', limit=5):
                            return self.json(429, {
                                'error': 'Bạn đã dùng hết 5 lần chạy đề xuất ở chế độ khách. Đăng ký tài khoản để dùng tiếp.',
                                'code': 'GUEST_QUOTA_EXCEEDED',
                            })
                        try:
                            data, created = application.start_suggestion(user, store.digest(self.token()), payload)
                        except Exception:
                            store.release_guest_quota(user, 'suggestion')
                            raise
                        if not created:
                            store.release_guest_quota(user, 'suggestion')
                        status = 202 if created else 200
                    else:
                        data,created=application.start_suggestion(user,store.digest(self.token()),payload)
                        status=202 if created else 200
                elif route=='/api/suggestions/replacement-context' and method=='POST':
                    data=application.dish_replacement_context(user,store.digest(self.token()),payload)
                elif route=='/api/suggestions' and method=='GET':data=application.list_suggestions(user,store.digest(self.token()))
                elif route.startswith('/api/suggestions/saves/') and method=='GET':
                    data=application.location_receipt(user,route.removeprefix('/api/suggestions/saves/'))
                elif route.startswith('/api/suggestions/') and route.endswith('/cancel') and method=='POST':
                    if set(payload)!={'expectedRevision'}:raise SuggestionError('Yêu cầu hủy không hợp lệ.','REQUEST_INVALID',400)
                    data=application.cancel_suggestion(user,route[len('/api/suggestions/'):-len('/cancel')],payload['expectedRevision'])
                elif route.startswith('/api/suggestions/') and method=='GET':
                    data=application.get_suggestion(user,store.digest(self.token()),route.removeprefix('/api/suggestions/'))
                elif route=='/api/dashboard-visit' and method=='POST':data=application.record_dashboard_visit(user)
                elif route=='/api/plans' and method=='GET':data=application.history(user)
                elif route=='/api/commands' and method=='POST':
                    data=application.command(user,payload.get('version'),payload.get('action'),payload.get('payload',{}),session_hash=store.digest(self.token()))
                elif route=='/api/agent/status' and method=='GET':data=application.agent.status(user)
                elif route=='/api/agent/chat' and method=='POST':
                    data=application.agent.chat(user,payload.get('message'),payload.get('clientContext'))
                elif route=='/api/agent/action-status' and method=='POST':
                    summary_arg=payload['summary'] if 'summary' in payload else payload.get('resultSummary','')
                    data=application.agent.update_action_status(user,payload.get('messageId'),payload.get('actionIndex'),payload.get('status'),summary_arg)
                elif route=='/api/chat' and method=='GET':data=application.messages(user)
                elif route=='/api/chat' and method=='POST':data=application.chat(user,payload.get('message'))
                elif route=='/api/feedback' and method=='POST':
                    if account.get('isGuest'):
                        return self.json(403, {
                            'error': 'Chế độ khách không hỗ trợ gửi phản hồi. Hãy đăng ký tài khoản để gửi góp ý.',
                            'code': 'GUEST_FORBIDDEN',
                        })
                    application.feedback(user,payload.get('message'));data={'saved':True}
                else:return self.json(404,{'error':'Không tìm thấy API.'})
            except (LocationError,SuggestionError) as exc:
                headers={'Retry-After':exc.retry_after} if exc.retry_after is not None else None
                return self.json(exc.status,{'error':str(exc),'code':exc.code},headers=headers)
            except Conflict as exc:return self.json(409,{'error':str(exc),'code':'STATE_CONFLICT'})
            except ValueError as exc:return self.json(422,{'error':str(exc),'code':'PLAN_INVALID'})
            except sqlite3.Error:
                return self.json(503,{'error':'Chưa thể lưu dữ liệu an toàn. Hãy kiểm tra lại kết quả trước khi thử tiếp.','code':'LOCATION_STORAGE_UNAVAILABLE'})
            return self.json(status,{'data':data})

        def api(self):
            route = urlsplit(self.path).path
            if not route.startswith('/api/account'):
                return self.application_api()
            if self.command != 'GET':
                allowed_origins = {
                    'http://127.0.0.1:' + str(self.server.server_port),
                    'http://localhost:' + str(self.server.server_port),
                }
                origin = self.headers.get('Origin')
                if (origin and origin not in allowed_origins) or self.headers.get('X-Bep-Request') != '1':
                    return self.json(403, {'error': 'Yêu cầu không hợp lệ.'})
            token = self.token()
            if self.command == 'POST':
                try:
                    length = int(self.headers.get('Content-Length', '0'))
                    if not 0 < length <= 4096:
                        raise ValueError()
                    data = json.loads(self.rfile.read(length))
                    if not isinstance(data, dict):
                        raise ValueError()
                except (ValueError, UnicodeError):
                    return self.json(400, {'error': 'Dữ liệu yêu cầu không hợp lệ.'})

                action = data.get('action')
                current_session = store.get(token)

                is_pwd_action = (
                    route in (
                        '/api/account/reset-request',
                        '/api/account/reset-verify',
                        '/api/account/reset-password',
                        '/api/account/change-password',
                    )
                    or action in ('reset_request', 'reset_verify', 'reset_password', 'change_password')
                )
                if is_pwd_action and current_session and current_session.get('isGuest'):
                    return self.json(403, {
                        'error': 'Chế độ khách không hỗ trợ khôi phục hoặc đổi mật khẩu qua OTP. Hãy tạo tài khoản chính thức.',
                        'code': 'GUEST_FORBIDDEN',
                    })

                if action == 'guest' or route == '/api/account/guest':
                    expired_ids = store.expired_guest_ids()
                    if expired_ids:
                        application.purge_accounts(expired_ids)
                        store.delete_guests(expired_ids)
                    current_session = store.get(token)
                    if current_session and current_session.get('isGuest'):
                        remaining = max(1, int(current_session['guestExpiresAt'] - int(now_fn())))
                        cookie = (f'{session_cookie}={token}; Path=/; HttpOnly; SameSite=Strict; '
                                  f'Max-Age={remaining}')
                        return self.json(200, {'account': current_session}, cookie)
                    if current_session and not current_session.get('isGuest'):
                        store.logout(token)
                    client_ip = self.client_address[0]
                    with guest_lock:
                        now_ts = float(now_fn())
                        bucket = [t for t in guest_attempts.get(client_ip, []) if now_ts - t < 600]
                        if len(bucket) >= 5:
                            guest_attempts[client_ip] = bucket
                            return self.json(429, {
                                'error': 'Bạn đã tạo quá nhiều phiên khách trong 10 phút qua. Hãy đăng ký tài khoản hoặc thử lại sau.',
                                'code': 'GUEST_RATE_LIMITED',
                            })
                        try:
                            guest_account, guest_token = store.create_guest(max_active=max_guests)
                        except OverflowError as exc:
                            guest_attempts[client_ip] = bucket
                            return self.json(429, {'error': str(exc), 'code': 'GUEST_CAPACITY_REACHED'})
                        bucket.append(now_ts)
                        guest_attempts[client_ip] = bucket
                    remaining = max(1, int(guest_account['guestExpiresAt'] - int(now_fn())))
                    cookie = (f'{session_cookie}={guest_token}; Path=/; HttpOnly; SameSite=Strict; '
                              f'Max-Age={remaining}')
                    return self.json(200, {'account': guest_account}, cookie)

                # Authenticated in-app password change handler
                if route == '/api/account/change-password' or action == 'change_password':
                    if not current_session:
                        return self.json(401, {
                            'error': 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
                            'code': 'AUTH_REQUIRED',
                        })
                    current_password = data.get('current_password')
                    new_password = data.get('new_password') if 'new_password' in data else data.get('password')
                    acc_key = 'acc:' + current_session['id']
                    ip_key = 'ip:' + self.client_address[0]
                    now_ts = float(now_fn())
                    with pwd_change_lock:
                        acc_bucket = [t for t in pwd_change_attempts.get(acc_key, []) if now_ts - t < 60]
                        ip_bucket = [t for t in pwd_change_attempts.get(ip_key, []) if now_ts - t < 60]
                        pwd_change_attempts[acc_key] = acc_bucket
                        pwd_change_attempts[ip_key] = ip_bucket
                        if len(acc_bucket) >= 5 or len(ip_bucket) >= 5:
                            return self.json(429, {
                                'error': 'Bạn đã nhập sai mật khẩu hiện tại quá nhiều lần. Vui lòng thử lại sau 1 phút.',
                                'code': 'PASSWORD_RATE_LIMITED',
                            })
                    try:
                        store.change_password(token, current_password, new_password)
                    except LookupError as exc:
                        return self.json(401, {'error': str(exc), 'code': 'AUTH_REQUIRED'})
                    except PasswordError as exc:
                        if exc.code == 'CURRENT_PASSWORD_INVALID':
                            with pwd_change_lock:
                                fail_ts = float(now_fn())
                                pwd_change_attempts[acc_key] = [
                                    t for t in pwd_change_attempts.get(acc_key, []) if fail_ts - t < 60
                                ] + [fail_ts]
                                pwd_change_attempts[ip_key] = [
                                    t for t in pwd_change_attempts.get(ip_key, []) if fail_ts - t < 60
                                ] + [fail_ts]
                        return self.json(400, {'error': str(exc), 'code': exc.code})
                    except ValueError as exc:
                        return self.json(400, {'error': str(exc), 'code': 'VALIDATION_ERROR'})
                    with pwd_change_lock:
                        pwd_change_attempts.pop(acc_key, None)
                    cookie = (f'{session_cookie}={token}; Path=/; HttpOnly; SameSite=Strict; '
                              f'Max-Age={SESSION_SECONDS}')
                    return self.json(200, {
                        'ok': True,
                        'message': 'Đã cập nhật mật khẩu mới. Các thiết bị khác đã được đăng xuất.',
                    }, cookie)

                # Password reset handlers (login.html unauthenticated & in-app OTP)
                in_app = bool(data.get('in_app'))
                if route == '/api/account/reset-request' or action == 'reset_request':
                    email = data.get('email')
                    if in_app:
                        if not current_session:
                            return self.json(401, {
                                'error': 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
                                'code': 'AUTH_REQUIRED',
                            })
                        session_email = (current_session.get('email') or '').strip().lower()
                        if isinstance(email, str) and email.strip() and email.strip().lower() != session_email:
                            return self.json(403, {
                                'error': 'Bạn chỉ có thể gửi mã OTP cho email của tài khoản đang đăng nhập.',
                                'code': 'EMAIL_MISMATCH',
                            })
                        email = session_email
                    if not isinstance(email, str) or not email.strip():
                        return self.json(400, {'error': 'Vui lòng cung cấp địa chỉ email.'})
                    try:
                        res = reset_manager.request_otp(email, client_ip=self.client_address[0])
                        return self.json(200, res)
                    except ValueError as exc:
                        err_str = str(exc)
                        status = 429 if ('đợi' in err_str or 'quá nhiều lần' in err_str) else 400
                        return self.json(status, {'error': err_str})
                    except Exception as exc:
                        return self.json(500, {'error': f'Lỗi gửi email: {str(exc)}'})

                if route == '/api/account/reset-verify' or action == 'reset_verify':
                    email = data.get('email')
                    otp = data.get('otp')
                    if in_app:
                        if not current_session:
                            return self.json(401, {
                                'error': 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
                                'code': 'AUTH_REQUIRED',
                            })
                        session_email = (current_session.get('email') or '').strip().lower()
                        if isinstance(email, str) and email.strip() and email.strip().lower() != session_email:
                            return self.json(403, {
                                'error': 'Bạn chỉ có thể xác thực mã OTP cho email của tài khoản đang đăng nhập.',
                                'code': 'EMAIL_MISMATCH',
                            })
                        email = session_email
                    if not isinstance(email, str) or not isinstance(otp, str):
                        return self.json(400, {'error': 'Vui lòng cung cấp email và mã xác thực 6 chữ số.'})
                    try:
                        res = reset_manager.verify_otp(email, otp)
                        return self.json(200, res)
                    except ValueError as exc:
                        err_str = str(exc)
                        status = 429 if 'quá 5 lần' in err_str else 400
                        return self.json(status, {'error': err_str})
                    except Exception as exc:
                        return self.json(500, {'error': str(exc)})

                if route == '/api/account/reset-password' or action == 'reset_password':
                    reset_token = data.get('reset_token')
                    new_password = data.get('password') if 'password' in data else data.get('new_password')
                    if in_app and not current_session:
                        return self.json(401, {
                            'error': 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
                            'code': 'AUTH_REQUIRED',
                        })
                    if not isinstance(reset_token, str) or not isinstance(new_password, str):
                        return self.json(400, {'error': 'Vui lòng cung cấp mã phiên và mật khẩu mới.'})
                    try:
                        if in_app and current_session:
                            res = reset_manager.reset_password(
                                reset_token,
                                new_password,
                                keep_token_hash=store.digest(token),
                                reject_same_password=True,
                                expected_account_id=current_session['id'],
                            )
                            cookie = (f'{session_cookie}={token}; Path=/; HttpOnly; SameSite=Strict; '
                                      f'Max-Age={SESSION_SECONDS}')
                            return self.json(200, res, cookie)
                        res = reset_manager.reset_password(reset_token, new_password)
                        return self.json(200, res)
                    except PermissionError as exc:
                        return self.json(403, {'error': str(exc), 'code': 'ACCOUNT_MISMATCH'})
                    except PasswordError as exc:
                        return self.json(400, {'error': str(exc), 'code': exc.code})
                    except ValueError as exc:
                        return self.json(400, {'error': str(exc), 'code': 'VALIDATION_ERROR'})
                    except Exception as exc:
                        return self.json(500, {'error': str(exc)})

                # Standard login / register / upgrade_guest handlers
                email, password = data.get('email'), data.get('password')
                if not isinstance(email, str) or not isinstance(password, str) or not email.strip() or not password:
                    return self.json(400, {'error': 'Hãy nhập email và mật khẩu hợp lệ.'})
                if len(email) > 254 or len(password) > 128:
                    return self.json(400, {'error': 'Hãy nhập email và mật khẩu hợp lệ.'})

                if action == 'upgrade_guest':
                    if not current_session:
                        return self.json(401, {
                            'error': 'Phiên khách đã hết hạn. Hãy bắt đầu lại hoặc đăng ký tài khoản mới.',
                            'code': 'AUTH_REQUIRED',
                        })
                    if not current_session.get('isGuest'):
                        return self.json(403, {
                            'error': 'Tài khoản hiện tại đã là tài khoản chính thức.',
                            'code': 'NOT_GUEST',
                        })
                    raw_name = data.get('name') if data.get('name') is not None else data.get('display_name')
                    if raw_name is not None and not isinstance(raw_name, str):
                        return self.json(400, {'error': 'Tên phải có từ 1 đến 60 ký tự.', 'code': 'VALIDATION_ERROR'})
                    display_name = raw_name if isinstance(raw_name, str) and raw_name.strip() else email.strip().split('@')[0]
                    try:
                        account, new_token = store.upgrade_guest(token, email, password, display_name)
                    except LookupError as exc:
                        return self.json(401, {'error': str(exc), 'code': 'AUTH_REQUIRED'})
                    except ValueError as exc:
                        err_code = 'EMAIL_EXISTS' if 'đã được sử dụng' in str(exc) else 'VALIDATION_ERROR'
                        return self.json(400, {'error': str(exc), 'code': err_code})
                    cookie = (f'{session_cookie}={new_token}; Path=/; HttpOnly; SameSite=Strict; '
                              f'Max-Age={SESSION_SECONDS}')
                    return self.json(200, {'account': account}, cookie)

                if action == 'register':
                    raw_name = data.get('name') if data.get('name') is not None else data.get('display_name')
                    if raw_name is not None and not isinstance(raw_name, str):
                        return self.json(400, {'error': 'Tên phải có từ 1 đến 60 ký tự.', 'code': 'VALIDATION_ERROR'})
                    display_name = raw_name if isinstance(raw_name, str) and raw_name.strip() else email.strip().split('@')[0]
                    try:
                        if current_session and current_session.get('isGuest'):
                            try:
                                account, new_token = store.upgrade_guest(token, email, password, display_name)
                            except LookupError:
                                account, new_token = store.register(email, password, display_name)
                        else:
                            account, new_token = store.register(email, password, display_name)
                    except ValueError as exc:
                        err_code = 'EMAIL_EXISTS' if 'đã được sử dụng' in str(exc) else 'VALIDATION_ERROR'
                        return self.json(400, {'error': str(exc), 'code': err_code})
                    cookie = (f'{session_cookie}={new_token}; Path=/; HttpOnly; SameSite=Strict; '
                              f'Max-Age={SESSION_SECONDS}')
                    return self.json(200, {'account': account}, cookie)
                with login_lock:
                    now = time.monotonic()
                    login_attempts[:] = [t for t in login_attempts if now - t < 60]
                    if len(login_attempts) >= 5:
                        return self.json(429, {'error': 'Bạn đã thử quá nhiều lần. Hãy thử lại sau một phút.'})
                    login_attempts.append(now)
                result = store.login(email, password, token)
                if result is None:
                    return self.json(401, {'error': 'Email hoặc mật khẩu không đúng.'})
                with login_lock:
                    login_attempts.clear()
                account, new_token = result
                if current_session and current_session.get('isGuest') and current_session['id'] != account['id']:
                    store.expire_guest(current_session['id'])
                    application.purge_accounts([current_session['id']])
                    store.delete_guest(current_session['id'])
                cookie = (f'{session_cookie}={new_token}; Path=/; HttpOnly; SameSite=Strict; '
                          f'Max-Age={SESSION_SECONDS}')
                return self.json(200, {'account': account}, cookie)
            if self.command == 'DELETE':
                current_session = store.get(token)
                if current_session and current_session.get('isGuest'):
                    store.expire_guest(current_session['id'])
                    application.purge_accounts([current_session['id']])
                    store.delete_guest(current_session['id'])
                else:
                    store.logout(token)
                expired_ids = store.expired_guest_ids()
                if expired_ids:
                    application.purge_accounts(expired_ids)
                    store.delete_guests(expired_ids)
                return self.json(200, {'ok': True},
                                 f'{session_cookie}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0')
            account = store.get(token)
            if not account:
                return self.json(401, {'error': 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.'})
            if self.command == 'PATCH':
                if account.get('isGuest'):
                    return self.json(403, {
                        'error': 'Chế độ khách không hỗ trợ đổi tên hồ sơ. Hãy tạo tài khoản để lưu thông tin cá nhân.',
                        'code': 'GUEST_FORBIDDEN',
                    })
                try:
                    length = int(self.headers.get('Content-Length', '0'))
                    if not 0 < length <= 2048:
                        raise ValueError('Yêu cầu quá lớn hoặc trống.')
                    data = json.loads(self.rfile.read(length))
                    if not isinstance(data, dict):
                        raise ValueError('Yêu cầu không hợp lệ.')
                    account = store.rename(token, data.get('display_name'))
                except (ValueError, UnicodeError) as exc:
                    return self.json(400, {'error': str(exc)})
            elif self.command != 'GET':
                return self.json(405, {'error': 'Phương thức không được hỗ trợ.'})
            self.json(200, {'account': account})

        def dispatch(self):
            # Prevent DNS rebinding. Allow loopback addresses 127.0.0.1 and localhost
            port = str(self.server.server_port)
            host = self.headers.get('Host', '')
            if host not in (f'127.0.0.1:{port}', f'localhost:{port}'):
                return self.json(403, {'error': 'Chỉ chấp nhận địa chỉ loopback của ứng dụng.'})
            route = urlsplit(self.path).path
            if route == '/api/public/dishes':
                if self.command not in ('GET', 'HEAD'):
                    return self.json(405, {'error': 'Phương thức không được hỗ trợ.'})
                try:
                    dishes = application.catalog()['dishes']
                    fields = ('id', 'name', 'image', 'desc', 'recipe', 'recipeIngredients')
                    return self.json(200, {'data': [{field: dish[field] for field in fields} for dish in dishes]})
                except Exception:
                    return self.json(500, {'error': 'Không tải được danh mục món ăn.'})
            if route.startswith('/api/'):
                try:
                    token=self.token()
                    current=store.get(token)
                    self.auth_headers=context_headers(token,current)
                    expected_account=self.headers.get('X-Bep-Account')
                    expected_context=self.headers.get('X-Bep-Session-Context')
                    if expected_account or expected_context:
                        if not current:
                            return self.json(401,{'error':'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.','code':'AUTH_REQUIRED'})
                        if ((expected_account and expected_account!=current['id']) or
                            (expected_context and (not expected_context.isascii() or not hmac.compare_digest(expected_context,self.auth_headers['X-Bep-Session-Context'])))):
                            return self.json(409,{'error':'Phiên đăng nhập đã thay đổi. Hãy tải lại trang.','code':'SESSION_CONTEXT_CHANGED'})
                    return self.api()
                except Exception:
                    return self.json(500, {'error': 'Không truy cập được database tài khoản.'})
            if self.command not in ('GET', 'HEAD'):
                return self.json(405, {'error': 'Phương thức không được hỗ trợ.'})
            relative = unquote(urlsplit(self.path).path).lstrip('/') or 'index.html'
            target = (ROOT / relative).resolve()
            public = (relative in PAGES or (target != ROOT and target.is_relative_to(ROOT) and
                      target.relative_to(ROOT).parts[0] in ASSETS))
            if not public or not target.is_file() or target == path:
                return self.json(404, {'error': 'Không tìm thấy tài nguyên.'})
            if relative == 'dashboard.html' and not store.get(self.token()):
                self.send_response(302)
                self.send_header('Location', '/login.html')
                self.send_header('Cache-Control', 'no-store')
                self.send_header('Content-Length', '0')
                self.end_headers()
                return
            self.send(200, target.read_bytes(), mimetypes.guess_type(str(target))[0] or
                      'application/octet-stream')

        do_GET = dispatch
        do_HEAD = dispatch
        do_POST = dispatch
        do_PATCH = dispatch
        do_DELETE = dispatch

    server = LoopbackServer(('127.0.0.1', port), Handler)
    try:application.suggestions
    except Exception:
        server.server_close()
        application.close()
        raise
    server.daemon_threads = True
    server.application = application
    server.accounts = store
    server.cookie_name = session_cookie
    stop=threading.Event()
    server.location_maintenance_error=None
    def maintain_locations():
        while not stop.wait(maintenance_interval):
            try:
                expired_guests = store.expired_guest_ids()
                if expired_guests:
                    application.purge_accounts(expired_guests)
                    store.delete_guests(expired_guests)
                application.locations.purge()
                application.purge_suggestion_proofs()
                application.suggestions.purge()
                server.location_maintenance_error=None
            except (LocationError,SuggestionError,sqlite3.Error) as error:
                server.location_maintenance_error=getattr(error,'code','MAINTENANCE_ERROR')  # Sanitized diagnostic only.
    maintenance=threading.Thread(target=maintain_locations,name='location-expiry',daemon=True)
    maintenance.start()
    def cleanup():
        stop.set()
        maintenance.join(2)
        application.close()
        close=getattr(application.geocoder,'close',None)
        if close:close()
    server.location_cleanup=cleanup
    return server


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8000)
    args = parser.parse_args()
    server = create_server(args.port)
    print(f'Bep Sinh Vien: http://127.0.0.1:{server.server_port}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

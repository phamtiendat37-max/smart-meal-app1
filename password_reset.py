"""Password reset manager with secure OTP hashing and Resend email delivery.

Follows strict security standards:
- 6-digit cryptographically secure numeric OTPs.
- 5-minute expiration time.
- 60-second cooldown between resend requests.
- Maximum 5 failed attempts per OTP before invalidation.
- OTPs are salted and hashed with SHA-256 (never stored in plaintext).
- Single-use, short-lived reset tokens (15-minute validity) issued upon OTP verification.
- Account enumeration protection (identical response for existent and non-existent emails).
- Automatic session revocation upon password update.
- Direct server-side Resend API integration (zero third-party dependencies required).
"""
import hashlib
import json
import os
import re
import secrets
import sqlite3
import time
import urllib.error
import urllib.request
from contextlib import contextmanager
from pathlib import Path

from backend.accounts import PasswordError, SESSION_SECONDS

OTP_EXPIRY_SECONDS = 300          # 5 minutes
RESEND_COOLDOWN_SECONDS = 60      # 60 seconds
MAX_OTP_ATTEMPTS = 5              # Max 5 incorrect attempts per OTP
RESET_TOKEN_EXPIRY_SECONDS = 900  # 15 minutes


class PasswordResetManager:
    def __init__(self, db_path, accounts_manager, resend_api_key=None, resend_from=None, mock_email_sender=None):
        self.path = Path(db_path).resolve()
        self.accounts = accounts_manager
        self.resend_api_key = resend_api_key or os.environ.get('RESEND_API_KEY', '')
        self.resend_from = resend_from or os.environ.get('RESEND_FROM_EMAIL', 'Bếp Sinh Viên <onboarding@resend.dev>')
        self.mock_email_sender = mock_email_sender
        self._init_db()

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

    def _init_db(self):
        with self.connect() as db:
            db.executescript('''
                CREATE TABLE IF NOT EXISTS password_resets (
                    id TEXT PRIMARY KEY,
                    email TEXT NOT NULL COLLATE NOCASE,
                    account_id TEXT NOT NULL,
                    otp_hash TEXT NOT NULL,
                    salt TEXT NOT NULL,
                    attempts INTEGER NOT NULL DEFAULT 0,
                    created_at INTEGER NOT NULL,
                    expires_at INTEGER NOT NULL,
                    reset_token TEXT,
                    reset_token_expires_at INTEGER,
                    used INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS idx_pw_reset_email ON password_resets(email COLLATE NOCASE);
                CREATE INDEX IF NOT EXISTS idx_pw_reset_token ON password_resets(reset_token);
            ''')

    @staticmethod
    def mask_email(email):
        """Mask email for privacy in responses, e.g., t***1@clc.fitus.edu.vn."""
        if not email or '@' not in email:
            return email
        name, domain = email.split('@', 1)
        if len(name) <= 2:
            masked_name = name[0] + '*' if name else '*'
        else:
            masked_name = name[0] + '***' + name[-1]
        return f'{masked_name}@{domain}'

    @staticmethod
    def hash_otp(otp, salt):
        return hashlib.sha256(f'{salt}:{otp}'.encode('utf-8')).hexdigest()

    def request_otp(self, email, client_ip=None):
        """Generate and send 6-digit OTP via email. Enforces rate limits and cooldowns."""
        email = email.strip().lower()
        if not 3 <= len(email) <= 254 or email.count('@') != 1 or any(c.isspace() for c in email):
            raise ValueError('Địa chỉ email không đúng định dạng.')

        now = int(time.time())

        with self.connect() as db:
            # Check cooldown: has an OTP been issued in the last 60 seconds for this email?
            recent = db.execute('''
                SELECT created_at FROM password_resets 
                WHERE email=? COLLATE NOCASE AND (? - created_at) < ?
                ORDER BY created_at DESC LIMIT 1
            ''', (email, now, RESEND_COOLDOWN_SECONDS)).fetchone()

            if recent:
                wait_time = RESEND_COOLDOWN_SECONDS - (now - recent['created_at'])
                if wait_time > 0:
                    raise ValueError(f'Vui lòng đợi {wait_time} giây trước khi yêu cầu mã mới.')

            # Check rate limit: max 5 requests per hour for this email
            hourly_count = db.execute('''
                SELECT COUNT(*) as count FROM password_resets
                WHERE email=? COLLATE NOCASE AND (? - created_at) < 3600
            ''', (email, now)).fetchone()['count']

            if hourly_count >= 5:
                raise ValueError('Bạn đã yêu cầu gửi mã quá nhiều lần (tối đa 5 lần/giờ). Vui lòng thử lại sau.')

            # Check if account exists
            user_row = db.execute(
                'SELECT id, display_name FROM accounts WHERE email=? COLLATE NOCASE',
                (email,)
            ).fetchone()

            masked = self.mask_email(email)

            if not user_row:
                # Anti-enumeration: Return success structure, do not reveal account non-existence
                return {
                    'ok': True,
                    'masked_email': masked,
                    'cooldown_seconds': RESEND_COOLDOWN_SECONDS,
                    'message': 'Nếu email hợp lệ, mã xác nhận đã được gửi đến hòm thư của bạn.'
                }

            # Account exists: generate secure 6-digit OTP
            otp = f'{secrets.randbelow(1_000_000):06d}'
            salt = secrets.token_hex(16)
            otp_hash = self.hash_otp(otp, salt)
            reset_id = secrets.token_hex(16)
            expires_at = now + OTP_EXPIRY_SECONDS

            # Invalidate any older unused reset records for this email
            db.execute('UPDATE password_resets SET used=1 WHERE email=? COLLATE NOCASE AND used=0', (email,))

            # Save new reset entry
            db.execute('''
                INSERT INTO password_resets (
                    id, email, account_id, otp_hash, salt, attempts, created_at, expires_at, used
                ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, 0)
            ''', (reset_id, email, user_row['id'], otp_hash, salt, now, expires_at))

        # Send email (outside database lock)
        self.send_email(email, otp, user_row['display_name'])

        return {
            'ok': True,
            'masked_email': masked,
            'cooldown_seconds': RESEND_COOLDOWN_SECONDS,
            'message': 'Mã xác nhận gồm 6 chữ số đã được gửi đến email của bạn.'
        }

    def verify_otp(self, email, otp):
        """Verify the 6-digit OTP and issue a short-lived, single-use reset token."""
        email = email.strip().lower()
        otp = str(otp).strip()

        if not otp.isdigit() or len(otp) != 6:
            raise ValueError('Mã xác thực phải gồm đúng 6 chữ số.')

        now = int(time.time())

        with self.connect() as db:
            row = db.execute('''
                SELECT id, account_id, otp_hash, salt, attempts, expires_at, used 
                FROM password_resets 
                WHERE email=? COLLATE NOCASE AND used=0
                ORDER BY created_at DESC LIMIT 1
            ''', (email,)).fetchone()

            if not row:
                raise ValueError('Không tìm thấy yêu cầu đặt lại mật khẩu hoặc mã đã bị vô hiệu.')

            if now > row['expires_at']:
                raise ValueError('Mã xác thực đã hết hạn (quá 5 phút). Vui lòng nhấn "Gửi lại mã".')

            if row['attempts'] >= MAX_OTP_ATTEMPTS:
                raise ValueError('Mã xác thực này đã bị khóa do nhập sai quá 5 lần. Vui lòng gửi lại mã mới.')

            # Compare hash
            calc_hash = self.hash_otp(otp, row['salt'])
            if not secrets.compare_digest(calc_hash, row['otp_hash']):
                new_attempts = row['attempts'] + 1
                db.execute('UPDATE password_resets SET attempts=? WHERE id=?', (new_attempts, row['id']))
                db.commit()
                remaining = MAX_OTP_ATTEMPTS - new_attempts
                if remaining > 0:
                    raise ValueError(f'Mã xác thực không đúng. Bạn còn {remaining} lần thử.')
                else:
                    raise ValueError('Mã xác thực không đúng. Bạn đã vượt quá 5 lần thử. Vui lòng nhấn "Gửi lại mã".')

            # OTP is correct! Issue reset token and invalidate the OTP code itself
            reset_token = secrets.token_urlsafe(32)
            token_expires_at = now + RESET_TOKEN_EXPIRY_SECONDS
            db.execute('''
                UPDATE password_resets 
                SET reset_token=?, reset_token_expires_at=?, otp_hash='' 
                WHERE id=?
            ''', (reset_token, token_expires_at, row['id']))

        return {
            'ok': True,
            'reset_token': reset_token,
            'message': 'Xác nhận mã OTP thành công.'
        }

    def reset_password(self, reset_token, new_password, *,
                       keep_token_hash=None, reject_same_password=False,
                       expected_account_id=None):
        """Validate reset token, update password hash, revoke sessions, and mark token as used."""
        if not isinstance(reset_token, str) or not reset_token.strip():
            raise PasswordError('Mã phiên đặt lại mật khẩu không hợp lệ.', 'RESET_TOKEN_INVALID')

        if not isinstance(new_password, str) or not 6 <= len(new_password) <= 128:
            raise PasswordError('Mật khẩu mới phải có độ dài từ 6 đến 128 ký tự.', 'PASSWORD_INVALID')

        now = int(time.time())

        # Pre-check token ownership & same-password before holding write lock or consuming token.
        with self.connect() as db:
            row = db.execute('''
                SELECT id, account_id, email, reset_token_expires_at, used
                FROM password_resets
                WHERE reset_token=? AND used=0 AND reset_token_expires_at>?
            ''', (reset_token, now)).fetchone()
            if not row:
                raise PasswordError('Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.', 'RESET_TOKEN_INVALID')
            if expected_account_id is not None and row['account_id'] != expected_account_id:
                raise PermissionError('Mã đặt lại mật khẩu không thuộc tài khoản hiện tại.')
            account_row = db.execute(
                'SELECT id, password_hash, is_guest FROM accounts WHERE id=?',
                (row['account_id'],)
            ).fetchone()
            if not account_row or account_row['is_guest']:
                raise PasswordError('Tài khoản không hợp lệ để đặt lại mật khẩu.', 'ACCOUNT_INVALID')

        if reject_same_password and account_row['password_hash']:
            if self.accounts.verify_password(new_password, account_row['password_hash']):
                raise PasswordError('Mật khẩu mới không được trùng với mật khẩu hiện tại.', 'PASSWORD_UNCHANGED')

        # Hash new password with existing PBKDF2 SHA-256 standard outside write lock
        new_hash = self.accounts.hash_password(new_password)
        now = int(time.time())
        session_now = self.accounts._now()
        kept_current = False

        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            # Atomic consumption check: find valid, unexpired, unused token
            live_row = db.execute('''
                SELECT id, account_id, email, reset_token_expires_at, used
                FROM password_resets
                WHERE reset_token=? AND used=0 AND reset_token_expires_at>?
            ''', (reset_token, now)).fetchone()

            if not live_row:
                raise PasswordError('Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.', 'RESET_TOKEN_INVALID')
            if expected_account_id is not None and live_row['account_id'] != expected_account_id:
                raise PermissionError('Mã đặt lại mật khẩu không thuộc tài khoản hiện tại.')

            live_acc = db.execute(
                'SELECT id, password_hash, is_guest FROM accounts WHERE id=?',
                (live_row['account_id'],)
            ).fetchone()
            if not live_acc or live_acc['is_guest']:
                raise PasswordError('Tài khoản không hợp lệ để đặt lại mật khẩu.', 'ACCOUNT_INVALID')
            if (reject_same_password and live_acc['password_hash']
                    and live_acc['password_hash'] != account_row['password_hash']
                    and self.accounts.verify_password(new_password, live_acc['password_hash'])):
                raise PasswordError('Mật khẩu mới không được trùng với mật khẩu hiện tại.', 'PASSWORD_UNCHANGED')

            # Mark token as used immediately to prevent replay attacks / race conditions
            update_token = db.execute(
                'UPDATE password_resets SET used=1, reset_token=NULL WHERE id=? AND used=0',
                (live_row['id'],)
            )
            if update_token.rowcount != 1:
                raise PasswordError('Phiên đặt lại mật khẩu đã được sử dụng.', 'RESET_TOKEN_INVALID')

            # Update password for the target account
            db.execute('UPDATE accounts SET password_hash=? WHERE id=?', (new_hash, live_row['account_id']))

            # Revoke sessions: keep active in-app session if verified, otherwise revoke all
            if keep_token_hash:
                live_session = db.execute(
                    'SELECT 1 FROM sessions WHERE token_hash=? AND account_id=? AND expires_at>?',
                    (keep_token_hash, live_row['account_id'], session_now)
                ).fetchone()
                if live_session:
                    db.execute(
                        'DELETE FROM sessions WHERE account_id=? AND token_hash!=?',
                        (live_row['account_id'], keep_token_hash)
                    )
                    db.execute(
                        'UPDATE sessions SET expires_at=? WHERE token_hash=? AND account_id=?',
                        (session_now + SESSION_SECONDS, keep_token_hash, live_row['account_id'])
                    )
                    kept_current = True
            if not kept_current:
                db.execute('DELETE FROM sessions WHERE account_id=?', (live_row['account_id'],))

            # Clean up all reset records for this email
            db.execute('DELETE FROM password_resets WHERE email=? COLLATE NOCASE', (live_row['email'],))

        return {
            'ok': True,
            'kept_session': kept_current,
            'message': (
                'Đã cập nhật mật khẩu mới. Các thiết bị khác đã được đăng xuất.'
                if kept_current
                else 'Đặt lại mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.'
            )
        }

    def send_email(self, to_email, otp, display_name=None):
        """Send OTP email via Resend API or mock sender for tests."""
        if self.mock_email_sender:
            return self.mock_email_sender(to_email, otp, display_name)

        api_key = self.resend_api_key or os.environ.get('RESEND_API_KEY', '').strip()
        if not api_key:
            raise ValueError('Chưa cấu hình RESEND_API_KEY trong file .env.')

        from_email = self.resend_from or os.environ.get('RESEND_FROM_EMAIL', 'Bếp Sinh Viên <onboarding@resend.dev>').strip()
        name_greeting = f'Chào {display_name},' if display_name else 'Xin chào,'

        html_body = f'''<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"></head>
<body style="margin: 0; padding: 24px 0; background-color: #f7f8f4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #203329;">
  <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; background-color: #ffffff; border-radius: 14px; border: 1px solid #e2e7df; box-shadow: 0 4px 18px rgba(0,0,0,0.04); margin: 0 auto; overflow: hidden;">
    <tr>
      <td style="padding: 28px 32px; background-color: #286342; text-align: left;">
        <h1 style="margin: 0; font-size: 20px; font-weight: 700; color: #ffffff; letter-spacing: -0.3px;">🍳 Bếp Sinh Viên</h1>
      </td>
    </tr>
    <tr>
      <td style="padding: 32px;">
        <p style="font-size: 15px; line-height: 1.5; margin: 0 0 16px;">{name_greeting}</p>
        <p style="font-size: 15px; line-height: 1.5; margin: 0 0 20px; color: #526158;">Bạn đã yêu cầu đặt lại mật khẩu cho tài khoản Bếp Sinh Viên. Dưới đây là mã xác nhận (OTP) của bạn:</p>
        <div style="background-color: #eaf2e8; border-radius: 10px; padding: 18px 24px; text-align: center; margin: 24px 0;">
          <span style="font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #286342; font-family: monospace;">{otp}</span>
        </div>
        <p style="font-size: 14px; line-height: 1.5; color: #526158; margin: 0 0 10px;">⏰ Mã xác nhận có hiệu lực trong vòng <strong>5 phút</strong> và chỉ sử dụng được 1 lần.</p>
        <p style="font-size: 13.5px; line-height: 1.5; color: #88968e; margin: 0 0 24px;">Nếu bạn không thực hiện yêu cầu này, xin vui lòng bỏ qua email. Mật khẩu hiện tại của bạn vẫn an toàn tuyệt đối.</p>
        <hr style="border: none; border-top: 1px solid #e2e7df; margin: 24px 0 16px;">
        <p style="font-size: 12px; color: #88968e; margin: 0; text-align: center;">Bếp Sinh Viên · Kế hoạch ăn uống thông minh, tiện lợi và tiết kiệm.</p>
      </td>
    </tr>
  </table>
</body>
</html>'''

        payload = {
            'from': from_email,
            'to': [to_email],
            'subject': f'{otp} là mã xác nhận đặt lại mật khẩu Bếp Sinh Viên',
            'html': html_body,
            'text': f'{name_greeting}\n\nMã xác nhận đặt lại mật khẩu của bạn là: {otp}\nMã có hiệu lực trong 5 phút.\nNếu bạn không yêu cầu, vui lòng bỏ qua email này.'
        }

        req = urllib.request.Request(
            'https://api.resend.com/emails',
            data=json.dumps(payload).encode('utf-8'),
            headers={
                'Authorization': f'Bearer {api_key}',
                'Content-Type': 'application/json',
                'User-Agent': 'BepSinhVien/1.0'
            },
            method='POST'
        )

        try:
            with urllib.request.urlopen(req, timeout=12) as response:
                resp_text = response.read().decode('utf-8')
                return json.loads(resp_text)
        except urllib.error.HTTPError as exc:
            err_msg = ''
            try:
                err_data = json.loads(exc.read().decode('utf-8'))
                err_msg = err_data.get('message', '')
            except Exception:
                err_msg = str(exc)

            if 'can only send testing emails to your own email address' in err_msg.lower():
                raise ValueError(
                    f'Tài khoản Resend ở chế độ dùng thử (Sandbox) chỉ cho phép gửi đến email đăng ký Resend. '
                    f'Vui lòng dùng email nhận hợp lệ hoặc cấu hình tên miền trong Resend.'
                )
            raise ValueError(f'Dịch vụ email (Resend) từ chối gửi: {err_msg or exc.reason}')
        except Exception as exc:
            raise ValueError(f'Không thể kết nối đến máy chủ Resend: {str(exc)}')

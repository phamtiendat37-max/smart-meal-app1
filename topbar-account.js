(function () {
  'use strict';

  const UI = (window.UI = window.UI || {});

  const fallbackEsc = value =>
    String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));

  function esc(value) {
    return typeof UI.esc === 'function' ? UI.esc(value) : fallbackEsc(value);
  }

  const SETTINGS_SVG =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="m10 2-.7 3-2 .9-2.8-.9-2 3.5 2.2 2.1v2.8L2.5 16l2 3.5 2.8-.9 2 .9.7 3h4l.7-3 2-.9 2.8.9 2-3.5-2.2-2.1v-2.8L21.5 8l-2-3.5-2.8.9-2-.9L14 2Zm2 7a3 3 0 1 1 0 6 3 3 0 0 1 0-6"/>' +
    '</svg>';

  const HISTORY_SVG =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M4 3v18h17M9 17v-5m5 5V8m5 9V4"/>' +
    '</svg>';

  const LOGOUT_SVG =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M9 3H3v18h6m5-14 5 5-5 5M8 12h13"/>' +
    '</svg>';

  const CHEVRON_RIGHT_SVG =
    '<svg class="icon profile-quick-arrow" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="m9 6 6 6-6 6"/>' +
    '</svg>';

  const LOCK_SVG =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<rect x="5" y="11" width="14" height="10" rx="2"/>' +
    '<path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2"/>' +
    '</svg>';

  const CLOSE_SVG =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="m6 6 12 12M6 18 18 6"/>' +
    '</svg>';

  const EYE_OPEN_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>' +
    '<circle cx="12" cy="12" r="3"/>' +
    '</svg>';

  const EYE_CLOSED_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>' +
    '<line x1="1" y1="1" x2="23" y2="23"/>' +
    '</svg>';

  const SHIELD_INFO_SVG =
    '<svg class="icon pwd-modal-note-icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>' +
    '<path d="m9 12 2 2 4-4"/>' +
    '</svg>';

  function getInitials(displayName) {
    const words = String(displayName ?? '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return 'SV';
    const initials = words
      .slice(-2)
      .map(word => Array.from(word)[0] || '')
      .join('')
      .toUpperCase();
    return initials || 'SV';
  }

  function renderDrawerHtml(account, state, icons = {}) {
    const safeAccount = account && typeof account === 'object' ? account : {};
    const safeState = state && typeof state === 'object' ? state : {};
    const safeIcons = icons && typeof icons === 'object' ? icons : {};

    const name = String(safeAccount.display_name ?? '');
    const email = String(safeAccount.email ?? '');
    const initials = getInitials(name);
    const heroName = name.trim() || 'Bếp của bạn';

    const planText = safeState.hasPlan
      ? `Ngày ${safeState.day || 1}/${safeState.days || safeState.duration || 7}`
      : 'Chưa lập';
    const fridgeCount = Array.isArray(safeState.fridge) ? safeState.fridge.length : 0;
    const favCount = Array.isArray(safeState.favorites) ? safeState.favorites.length : 0;

    const settingsSvg = safeIcons.settings || SETTINGS_SVG;
    const historySvg = safeIcons.history || safeIcons.chart || HISTORY_SVG;
    const logoutSvg = safeIcons.logout || LOGOUT_SVG;
    const lockSvg = safeIcons.lock || LOCK_SVG;

    return `<div class="profile-drawer-wrap">
      <section class="profile-hero-card" aria-label="Thông tin hồ sơ">
        <div class="profile-hero-avatar" aria-hidden="true">${esc(initials)}</div>
        <div class="profile-hero-info">
          <strong class="profile-hero-name" title="${esc(heroName)}">${esc(heroName)}</strong>
          <span class="profile-hero-email" title="${esc(email)}">${esc(email)}</span>
          <span class="profile-role-badge">Tài khoản chính thức</span>
        </div>
      </section>

      <section class="profile-stats-grid" aria-label="Tổng quan bếp của bạn">
        <div class="profile-stat-card">
          <span class="profile-stat-label">Kế hoạch</span>
          <strong class="profile-stat-value number">${esc(planText)}</strong>
        </div>
        <div class="profile-stat-card">
          <span class="profile-stat-label">Tủ lạnh</span>
          <strong class="profile-stat-value number">${fridgeCount} nguyên liệu</strong>
        </div>
        <div class="profile-stat-card">
          <span class="profile-stat-label">Yêu thích</span>
          <strong class="profile-stat-value number">${favCount} món</strong>
        </div>
      </section>

      <form id="profile-form" class="profile-drawer-form">
        <label class="field profile-field">
          <span class="profile-field-head">
            <span>Tên hiển thị</span>
            <span class="profile-char-count number" id="profile-name-count">${name.length}/60</span>
          </span>
          <input name="name" value="${esc(name)}" required maxlength="60" autocomplete="name">
        </label>
        <label class="field profile-field">
          <span class="profile-field-head">
            <span>Email</span>
            <span class="profile-field-tag">Cố định</span>
          </span>
          <input value="${esc(email)}" readonly autocomplete="username">
        </label>
        <button type="button" class="btn profile-reset-btn" id="profile-reset-password-btn" data-profile-reset-password>
          ${lockSvg}
          <span>Đặt lại mật khẩu tài khoản</span>
        </button>
        <button type="submit" class="btn primary profile-save-btn">Lưu tên hiển thị</button>
        <p id="profile-status" class="profile-status" role="status"></p>
      </form>

      <div class="profile-quick-links" role="group" aria-label="Lối tắt nhanh">
        <button type="button" class="profile-quick-btn" data-profile-settings>
          ${settingsSvg}
          <span>Cài đặt giao diện &amp; nhắc nhở</span>
          ${CHEVRON_RIGHT_SVG}
        </button>
        <button type="button" class="profile-quick-btn" data-profile-go="history">
          ${historySvg}
          <span>Lịch sử &amp; Thống kê</span>
          ${CHEVRON_RIGHT_SVG}
        </button>
      </div>

      <div class="profile-drawer-footer">
        <button type="button" class="btn danger profile-logout-btn" id="logout-account">${logoutSvg} Thoát tài khoản</button>
      </div>
    </div>`;
  }

  function bindEnhancements(rootEl, hooks = {}) {
    if (!rootEl) return;
    const safeHooks = hooks && typeof hooks === 'object' ? hooks : {};

    const nameInput = typeof rootEl.querySelector === 'function'
      ? rootEl.querySelector('input[name="name"]')
      : null;
    const countEl = typeof rootEl.querySelector === 'function'
      ? rootEl.querySelector('#profile-name-count')
      : null;

    if (nameInput && countEl && typeof nameInput.addEventListener === 'function') {
      nameInput.addEventListener('input', () => {
        countEl.textContent = `${String(nameInput.value ?? '').length}/60`;
      });
    }

    const settingsButtons = typeof rootEl.querySelectorAll === 'function'
      ? Array.from(rootEl.querySelectorAll('[data-profile-settings]'))
      : (typeof rootEl.querySelector === 'function' && rootEl.querySelector('[data-profile-settings]')
          ? [rootEl.querySelector('[data-profile-settings]')]
          : []);

    for (const btn of settingsButtons) {
      if (btn && typeof btn.addEventListener === 'function') {
        btn.addEventListener('click', () => {
          safeHooks.onOpenSettings?.();
        });
      }
    }

    const goButtons = typeof rootEl.querySelectorAll === 'function'
      ? Array.from(rootEl.querySelectorAll('[data-profile-go]'))
      : [];

    for (const btn of goButtons) {
      if (btn && typeof btn.addEventListener === 'function') {
        btn.addEventListener('click', () => {
          safeHooks.onGo?.(btn.getAttribute('data-profile-go'));
        });
      }
    }

    const resetButtons = typeof rootEl.querySelectorAll === 'function'
      ? Array.from(rootEl.querySelectorAll('[data-profile-reset-password]'))
      : (typeof rootEl.querySelector === 'function' && rootEl.querySelector('[data-profile-reset-password]')
          ? [rootEl.querySelector('[data-profile-reset-password]')]
          : []);

    for (const btn of resetButtons) {
      if (btn && typeof btn.addEventListener === 'function') {
        btn.addEventListener('click', () => {
          if (typeof safeHooks.onOpenPasswordReset === 'function') {
            safeHooks.onOpenPasswordReset();
          } else {
            openPasswordResetModal();
          }
        });
      }
    }
  }

  /* ==========================================================================
     Password Reset Modal (<dialog>) — Standard Change + In-App OTP Reset
     ========================================================================== */

  let pwdModalEl = null;
  let pwdModalState = null;

  async function accountPost(path, body) {
    if (window.AccountApi && typeof window.AccountApi.request === 'function') {
      return window.AccountApi.request('POST', body, path);
    }
    let response;
    try {
      response = await fetch(path, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Bep-Request': '1' },
        body: JSON.stringify(body)
      });
    } catch {
      throw Object.assign(new Error('Không kết nối được máy chủ. Hãy thử lại.'), { code: 'NETWORK_ERROR' });
    }
    let data;
    try {
      data = await response.json();
    } catch {
      throw Object.assign(new Error('Máy chủ trả dữ liệu không hợp lệ.'), { status: response.status, code: 'INVALID_RESPONSE' });
    }
    if (!response.ok) {
      const err = new Error(data?.error || 'Yêu cầu không thành công.');
      err.status = response.status;
      err.code = data?.code || 'REQUEST_FAILED';
      if (response.status === 401 && location.pathname.endsWith('/dashboard.html')) {
        location.replace('login.html');
      }
      throw err;
    }
    return data;
  }

  function linkErrorId(inputEl, errorId, shown) {
    if (!inputEl || !errorId) return;
    const ids = (inputEl.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter(id => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) inputEl.setAttribute('aria-describedby', ids.join(' '));
    else inputEl.removeAttribute('aria-describedby');
  }

  function setFieldError(inputEl, errEl, message) {
    if (!errEl) return;
    const hasErr = Boolean(message);
    if (inputEl) {
      inputEl.setAttribute('aria-invalid', hasErr ? 'true' : 'false');
      linkErrorId(inputEl, errEl.id, hasErr);
    }
    errEl.textContent = hasErr ? message : '';
    errEl.hidden = !hasErr;
  }

  function setStatusMessage(el, message, isSuccess = false) {
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('is-success', Boolean(isSuccess));
    el.hidden = !message;
  }

  function buildPasswordModalHtml() {
    return (
      '<div class="pwd-modal-shell">' +
        '<header class="pwd-modal-head">' +
          '<h1 class="pwd-modal-title" id="pwd-modal-title">Đặt lại mật khẩu tài khoản</h1>' +
          `<button type="button" class="icon-btn pwd-modal-close" id="pwd-modal-close" aria-label="Đóng hộp thoại">${CLOSE_SVG}</button>` +
        '</header>' +
        '<div class="pwd-modal-tabs" role="tablist" aria-label="Phương thức đặt lại mật khẩu">' +
          '<button type="button" class="pwd-modal-tab" role="tab" id="pwd-tab-standard" aria-selected="true" tabindex="0">Đặt lại thông thường</button>' +
          '<button type="button" class="pwd-modal-tab" role="tab" id="pwd-tab-otp" aria-selected="false" tabindex="-1">Đặt lại bằng OTP</button>' +
        '</div>' +
        '<div class="pwd-modal-body">' +
          '<div id="pwd-panel-standard" role="tabpanel" aria-labelledby="pwd-tab-standard">' +
            '<form id="pwd-standard-form" class="pwd-modal-form" novalidate>' +
              '<input type="email" name="username" id="pwd-std-username" autocomplete="username" readonly tabindex="-1" aria-hidden="true" class="pwd-modal-sr-only">' +
              '<div class="pwd-modal-field">' +
                '<label class="pwd-modal-label" for="pwd-current">Mật khẩu hiện tại</label>' +
                '<div class="pwd-modal-input-wrap">' +
                  '<input id="pwd-current" name="current_password" type="password" autocomplete="current-password" maxlength="128" required placeholder="Nhập mật khẩu hiện tại" aria-invalid="false" data-error="pwd-err-current" autofocus>' +
                  `<button type="button" class="pwd-modal-eye" data-pwd-toggle="pwd-current" aria-pressed="false" aria-label="Hiện mật khẩu">${EYE_OPEN_SVG}</button>` +
                '</div>' +
                '<small class="pwd-modal-error" id="pwd-err-current" hidden></small>' +
              '</div>' +
              '<div class="pwd-modal-field">' +
                '<label class="pwd-modal-label" for="pwd-new">Mật khẩu mới</label>' +
                '<span class="pwd-modal-hint" id="pwd-new-hint">Từ 6 đến 128 ký tự và khác mật khẩu hiện tại.</span>' +
                '<div class="pwd-modal-input-wrap">' +
                  '<input id="pwd-new" name="new_password" type="password" autocomplete="new-password" minlength="6" maxlength="128" required placeholder="Nhập mật khẩu mới (6–128 ký tự)" aria-describedby="pwd-new-hint" aria-invalid="false" data-error="pwd-err-new">' +
                  `<button type="button" class="pwd-modal-eye" data-pwd-toggle="pwd-new" aria-pressed="false" aria-label="Hiện mật khẩu">${EYE_OPEN_SVG}</button>` +
                '</div>' +
                '<small class="pwd-modal-error" id="pwd-err-new" hidden></small>' +
              '</div>' +
              '<div class="pwd-modal-field">' +
                '<label class="pwd-modal-label" for="pwd-confirm">Xác nhận lại mật khẩu</label>' +
                '<div class="pwd-modal-input-wrap">' +
                  '<input id="pwd-confirm" name="confirm_password" type="password" autocomplete="new-password" minlength="6" maxlength="128" required placeholder="Nhập lại mật khẩu mới" aria-invalid="false" data-error="pwd-err-confirm">' +
                  `<button type="button" class="pwd-modal-eye" data-pwd-toggle="pwd-confirm" aria-pressed="false" aria-label="Hiện mật khẩu">${EYE_OPEN_SVG}</button>` +
                '</div>' +
                '<small class="pwd-modal-error" id="pwd-err-confirm" hidden></small>' +
              '</div>' +
              '<p class="pwd-modal-status" id="pwd-standard-status" role="alert" hidden></p>' +
              '<p class="pwd-modal-note">' +
                SHIELD_INFO_SVG +
                '<span>Sau khi cập nhật mật khẩu, các thiết bị khác đang đăng nhập tài khoản này sẽ tự động bị đăng xuất (thiết bị hiện tại vẫn giữ đăng nhập).</span>' +
              '</p>' +
              '<button type="submit" class="btn primary pwd-modal-submit" id="pwd-standard-submit">Cập nhật</button>' +
            '</form>' +
          '</div>' +
          '<div id="pwd-panel-otp" role="tabpanel" aria-labelledby="pwd-tab-otp" hidden>' +
            '<div class="pwd-modal-otp-wrap">' +
              '<ol class="pwd-otp-steps" id="pwd-otp-steps" aria-label="Tiến trình đặt lại bằng OTP">' +
                '<li class="pwd-otp-step is-active" data-otp-step-ind="1">1. Gửi OTP</li>' +
                '<li class="pwd-otp-step" data-otp-step-ind="2">2. Xác nhận</li>' +
                '<li class="pwd-otp-step" data-otp-step-ind="3">3. Mật khẩu mới</li>' +
              '</ol>' +
              '<div class="pwd-modal-field">' +
                '<span class="profile-field-head">' +
                  '<label class="pwd-modal-label" for="pwd-otp-email">Email tài khoản</label>' +
                  '<span class="profile-field-tag">Cố định</span>' +
                '</span>' +
                '<input id="pwd-otp-email" type="email" readonly autocomplete="username" spellcheck="false">' +
              '</div>' +
              '<div id="pwd-otp-step-1" class="pwd-otp-stage">' +
                '<p class="pwd-modal-hint">Hệ thống sẽ gửi mã xác nhận gồm 6 chữ số tới email cố định ở trên (hiệu lực 5 phút).</p>' +
                '<p class="pwd-modal-status" id="pwd-otp-step1-status" role="alert" hidden></p>' +
                '<button type="button" class="btn primary pwd-modal-submit" id="pwd-otp-send-btn">Gửi mã OTP</button>' +
              '</div>' +
              '<form id="pwd-otp-verify-form" class="pwd-otp-stage pwd-modal-form" novalidate hidden>' +
                '<p class="pwd-otp-sent-banner" id="pwd-otp-sent-banner" role="status"></p>' +
                '<div class="pwd-modal-field">' +
                  '<label class="pwd-modal-label" for="pwd-otp-code">Mã xác nhận OTP (6 chữ số)</label>' +
                  '<input id="pwd-otp-code" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" spellcheck="false" required placeholder="Nhập 6 chữ số" aria-invalid="false" data-error="pwd-err-otp">' +
                  '<small class="pwd-modal-error" id="pwd-err-otp" hidden></small>' +
                '</div>' +
                '<div class="pwd-otp-resend-row">' +
                  '<span class="pwd-modal-hint">Chưa nhận được mã?</span>' +
                  '<button type="button" class="pwd-modal-link-btn" id="pwd-otp-resend-btn" disabled>Gửi lại mã (60s)</button>' +
                '</div>' +
                '<p class="pwd-modal-status" id="pwd-otp-step2-status" role="alert" hidden></p>' +
                '<button type="submit" class="btn primary pwd-modal-submit" id="pwd-otp-verify-btn">Xác nhận OTP</button>' +
              '</form>' +
              '<form id="pwd-otp-reset-form" class="pwd-otp-stage pwd-modal-form" novalidate hidden>' +
                '<input type="email" name="username" id="pwd-otp-username" autocomplete="username" readonly tabindex="-1" aria-hidden="true" class="pwd-modal-sr-only">' +
                '<div class="pwd-modal-field">' +
                  '<label class="pwd-modal-label" for="pwd-otp-new">Mật khẩu mới</label>' +
                  '<span class="pwd-modal-hint" id="pwd-otp-new-hint">Từ 6 đến 128 ký tự và khác mật khẩu hiện tại.</span>' +
                  '<div class="pwd-modal-input-wrap">' +
                    '<input id="pwd-otp-new" name="new_password" type="password" autocomplete="new-password" minlength="6" maxlength="128" required placeholder="Nhập mật khẩu mới (6–128 ký tự)" aria-describedby="pwd-otp-new-hint" aria-invalid="false" data-error="pwd-err-otp-new">' +
                    `<button type="button" class="pwd-modal-eye" data-pwd-toggle="pwd-otp-new" aria-pressed="false" aria-label="Hiện mật khẩu">${EYE_OPEN_SVG}</button>` +
                  '</div>' +
                  '<small class="pwd-modal-error" id="pwd-err-otp-new" hidden></small>' +
                '</div>' +
                '<div class="pwd-modal-field">' +
                  '<label class="pwd-modal-label" for="pwd-otp-confirm">Xác nhận lại mật khẩu</label>' +
                  '<div class="pwd-modal-input-wrap">' +
                    '<input id="pwd-otp-confirm" name="confirm_password" type="password" autocomplete="new-password" minlength="6" maxlength="128" required placeholder="Nhập lại mật khẩu mới" aria-invalid="false" data-error="pwd-err-otp-confirm">' +
                    `<button type="button" class="pwd-modal-eye" data-pwd-toggle="pwd-otp-confirm" aria-pressed="false" aria-label="Hiện mật khẩu">${EYE_OPEN_SVG}</button>` +
                  '</div>' +
                  '<small class="pwd-modal-error" id="pwd-err-otp-confirm" hidden></small>' +
                '</div>' +
                '<p class="pwd-modal-status" id="pwd-otp-step3-status" role="alert" hidden></p>' +
                '<button type="button" class="pwd-modal-link-btn pwd-otp-restart-btn" id="pwd-otp-restart-btn" hidden>Gửi lại mã OTP mới</button>' +
                '<button type="submit" class="btn primary pwd-modal-submit" id="pwd-otp-submit-btn">Cập nhật</button>' +
              '</form>' +
              '<p class="pwd-modal-note">' +
                SHIELD_INFO_SVG +
                '<span>Sau khi cập nhật mật khẩu, các thiết bị khác đang đăng nhập tài khoản này sẽ tự động bị đăng xuất (thiết bị hiện tại vẫn giữ đăng nhập).</span>' +
              '</p>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function ensurePasswordModal() {
    if (typeof document === 'undefined' || !document.body) return null;
    if (pwdModalEl && pwdModalEl.isConnected) return pwdModalEl;

    const dialog = document.createElement('dialog');
    dialog.id = 'pwd-reset-modal';
    dialog.className = 'pwd-modal-dialog';
    dialog.setAttribute('closedby', 'any');
    dialog.setAttribute('aria-labelledby', 'pwd-modal-title');
    dialog.innerHTML = buildPasswordModalHtml();
    document.body.appendChild(dialog);

    // Fallback light-dismiss for browsers without native closedby support (e.g. Safari)
    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = event => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', event => {
        pressedOutside = isOutside(event);
      });
      dialog.addEventListener('pointerup', event => {
        if (pressedOutside && isOutside(event)) {
          dialog.close();
        }
        pressedOutside = false;
      });
    }

    const q = sel => dialog.querySelector(sel);
    const tabStd = q('#pwd-tab-standard');
    const tabOtp = q('#pwd-tab-otp');
    const panelStd = q('#pwd-panel-standard');
    const panelOtp = q('#pwd-panel-otp');
    const tabButtons = [tabStd, tabOtp];

    const stdForm = q('#pwd-standard-form');
    const stdCurrent = q('#pwd-current');
    const stdNew = q('#pwd-new');
    const stdConfirm = q('#pwd-confirm');
    const stdErrCurrent = q('#pwd-err-current');
    const stdErrNew = q('#pwd-err-new');
    const stdErrConfirm = q('#pwd-err-confirm');
    const stdStatus = q('#pwd-standard-status');
    const stdSubmit = q('#pwd-standard-submit');

    const otpEmailInput = q('#pwd-otp-email');
    const otpStep1 = q('#pwd-otp-step-1');
    const otpStep2 = q('#pwd-otp-verify-form');
    const otpStep3 = q('#pwd-otp-reset-form');
    const otpSendBtn = q('#pwd-otp-send-btn');
    const otpStep1Status = q('#pwd-otp-step1-status');
    const otpSentBanner = q('#pwd-otp-sent-banner');
    const otpCodeInput = q('#pwd-otp-code');
    const otpErrCode = q('#pwd-err-otp');
    const otpResendBtn = q('#pwd-otp-resend-btn');
    const otpStep2Status = q('#pwd-otp-step2-status');
    const otpVerifyBtn = q('#pwd-otp-verify-btn');
    const otpNewInput = q('#pwd-otp-new');
    const otpConfirmInput = q('#pwd-otp-confirm');
    const otpErrNew = q('#pwd-err-otp-new');
    const otpErrConfirm = q('#pwd-err-otp-confirm');
    const otpStep3Status = q('#pwd-otp-step3-status');
    const otpRestartBtn = q('#pwd-otp-restart-btn');
    const otpSubmitBtn = q('#pwd-otp-submit-btn');

    const state = {
      email: '',
      otpResetToken: '',
      cooldownTimer: null,
      cooldownRemaining: 0,
      otpStep: 1
    };

    function stopCooldown() {
      if (state.cooldownTimer) {
        window.clearInterval(state.cooldownTimer);
        state.cooldownTimer = null;
      }
      state.cooldownRemaining = 0;
      otpResendBtn.disabled = false;
      otpResendBtn.textContent = 'Gửi lại mã';
    }

    function startCooldown(seconds) {
      stopCooldown();
      let remaining = Math.max(1, Number(seconds) || 60);
      state.cooldownRemaining = remaining;
      otpResendBtn.disabled = true;
      otpResendBtn.textContent = `Gửi lại mã (${remaining}s)`;
      state.cooldownTimer = window.setInterval(() => {
        remaining -= 1;
        state.cooldownRemaining = Math.max(0, remaining);
        if (remaining <= 0) {
          stopCooldown();
        } else {
          otpResendBtn.textContent = `Gửi lại mã (${remaining}s)`;
        }
      }, 1000);
    }

    function setOtpStep(stepNum) {
      state.otpStep = stepNum;
      otpStep1.hidden = stepNum !== 1;
      otpStep2.hidden = stepNum !== 2;
      otpStep3.hidden = stepNum !== 3;
      dialog.querySelectorAll('[data-otp-step-ind]').forEach(item => {
        const idx = Number(item.getAttribute('data-otp-step-ind'));
        item.classList.toggle('is-active', idx === stepNum);
        item.classList.toggle('is-done', idx < stepNum);
        if (idx === stepNum) item.setAttribute('aria-current', 'step');
        else item.removeAttribute('aria-current');
      });
    }

    function selectTab(which, moveFocus = false) {
      const isStd = which !== 'otp';
      tabStd.setAttribute('aria-selected', String(isStd));
      tabStd.tabIndex = isStd ? 0 : -1;
      tabOtp.setAttribute('aria-selected', String(!isStd));
      tabOtp.tabIndex = !isStd ? 0 : -1;
      panelStd.hidden = !isStd;
      panelOtp.hidden = isStd;
      if (moveFocus) {
        (isStd ? tabStd : tabOtp).focus();
      }
    }

    function resetEyeToggles() {
      dialog.querySelectorAll('.pwd-modal-eye').forEach(btn => {
        const targetId = btn.getAttribute('data-pwd-toggle');
        const input = targetId ? dialog.querySelector('#' + targetId) : null;
        if (input) input.type = 'password';
        btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-label', 'Hiện mật khẩu');
        btn.innerHTML = EYE_OPEN_SVG;
      });
    }

    function clearSensitiveFields() {
      state.otpResetToken = '';
      stopCooldown();
      stdCurrent.value = '';
      stdNew.value = '';
      stdConfirm.value = '';
      otpCodeInput.value = '';
      otpNewInput.value = '';
      otpConfirmInput.value = '';
      resetEyeToggles();
      setFieldError(stdCurrent, stdErrCurrent, '');
      setFieldError(stdNew, stdErrNew, '');
      setFieldError(stdConfirm, stdErrConfirm, '');
      setStatusMessage(stdStatus, '');
      setFieldError(otpCodeInput, otpErrCode, '');
      setFieldError(otpNewInput, otpErrNew, '');
      setFieldError(otpConfirmInput, otpErrConfirm, '');
      setStatusMessage(otpStep1Status, '');
      setStatusMessage(otpStep2Status, '');
      setStatusMessage(otpStep3Status, '');
      otpSentBanner.textContent = '';
      otpRestartBtn.hidden = true;
      setOtpStep(1);
      selectTab('standard', false);
    }

    function handlePasswordSuccess(message) {
      clearSensitiveFields();
      if (dialog.open) dialog.close('updated');
      UI.closeDrawer?.();
      UI.sound?.play?.('success');
      UI.toast?.(message || 'Đã cập nhật mật khẩu mới. Các thiết bị khác đã được đăng xuất.');
    }

    q('#pwd-modal-close').addEventListener('click', () => dialog.close('close'));

    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
      clearSensitiveFields();
    });

    tabStd.addEventListener('click', () => selectTab('standard', false));
    tabOtp.addEventListener('click', () => selectTab('otp', false));

    q('.pwd-modal-tabs').addEventListener('keydown', event => {
      const idx = tabButtons.indexOf(document.activeElement);
      if (idx < 0) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        selectTab(idx === 0 ? 'otp' : 'standard', true);
      } else if (event.key === 'Home') {
        event.preventDefault();
        selectTab('standard', true);
      } else if (event.key === 'End') {
        event.preventDefault();
        selectTab('otp', true);
      }
    });

    dialog.querySelectorAll('.pwd-modal-eye').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-pwd-toggle');
        const input = targetId ? dialog.querySelector('#' + targetId) : null;
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.setAttribute('aria-pressed', String(show));
        btn.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
        btn.innerHTML = show ? EYE_CLOSED_SVG : EYE_OPEN_SVG;
      });
    });

    [
      [stdCurrent, stdErrCurrent, stdStatus],
      [stdNew, stdErrNew, stdStatus],
      [stdConfirm, stdErrConfirm, stdStatus],
      [otpCodeInput, otpErrCode, otpStep2Status],
      [otpNewInput, otpErrNew, otpStep3Status],
      [otpConfirmInput, otpErrConfirm, otpStep3Status]
    ].forEach(([inputEl, errEl, statusEl]) => {
      inputEl.addEventListener('input', () => {
        setFieldError(inputEl, errEl, '');
        setStatusMessage(statusEl, '');
      });
    });

    // Tab 1: Standard change password
    stdForm.addEventListener('submit', async event => {
      event.preventDefault();
      setStatusMessage(stdStatus, '');
      setFieldError(stdCurrent, stdErrCurrent, '');
      setFieldError(stdNew, stdErrNew, '');
      setFieldError(stdConfirm, stdErrConfirm, '');

      const currentVal = stdCurrent.value;
      const newVal = stdNew.value;
      const confirmVal = stdConfirm.value;

      if (!currentVal) {
        setFieldError(stdCurrent, stdErrCurrent, 'Vui lòng nhập mật khẩu hiện tại.');
        stdCurrent.focus();
        return;
      }
      if (newVal.length < 6 || newVal.length > 128) {
        setFieldError(stdNew, stdErrNew, 'Mật khẩu mới phải có từ 6 đến 128 ký tự.');
        stdNew.focus();
        return;
      }
      if (newVal === currentVal) {
        setFieldError(stdNew, stdErrNew, 'Mật khẩu mới không được trùng với mật khẩu hiện tại.');
        stdNew.focus();
        return;
      }
      if (confirmVal !== newVal) {
        setFieldError(stdConfirm, stdErrConfirm, 'Mật khẩu xác nhận không khớp.');
        stdConfirm.focus();
        return;
      }

      stdSubmit.disabled = true;
      const prevLabel = stdSubmit.textContent;
      stdSubmit.textContent = 'Đang cập nhật…';
      try {
        const res = await accountPost('/api/account/change-password', {
          current_password: currentVal,
          new_password: newVal
        });
        handlePasswordSuccess(res?.message);
      } catch (error) {
        const code = error?.code || '';
        const msg = error?.message || 'Không thể cập nhật mật khẩu.';
        if (code === 'CURRENT_PASSWORD_INVALID' || code === 'CURRENT_PASSWORD_REQUIRED') {
          setFieldError(stdCurrent, stdErrCurrent, msg);
          stdCurrent.focus();
        } else if (code === 'PASSWORD_UNCHANGED' || code === 'PASSWORD_INVALID') {
          setFieldError(stdNew, stdErrNew, msg);
          stdNew.focus();
        } else {
          setStatusMessage(stdStatus, msg);
        }
      } finally {
        stdSubmit.disabled = false;
        stdSubmit.textContent = prevLabel;
      }
    });

    // Tab 2: Step 1 & Resend OTP
    async function sendOtpRequest(triggerBtn, statusEl) {
      if (!state.email) {
        setStatusMessage(statusEl, 'Không tìm thấy email tài khoản.');
        return;
      }
      setStatusMessage(statusEl, '');
      triggerBtn.disabled = true;
      const prevText = triggerBtn.textContent;
      triggerBtn.textContent = 'Đang gửi mã…';
      try {
        const res = await accountPost('/api/account/reset-request', {
          email: state.email,
          in_app: true
        });
        const masked = res?.masked_email || state.email;
        otpSentBanner.textContent = `Đã gửi mã xác nhận gồm 6 chữ số tới ${masked}. Mã có hiệu lực trong 5 phút.`;
        otpCodeInput.value = '';
        setFieldError(otpCodeInput, otpErrCode, '');
        setStatusMessage(otpStep2Status, '');
        setOtpStep(2);
        startCooldown(res?.cooldown_seconds || 60);
        otpCodeInput.focus();
      } catch (error) {
        setStatusMessage(statusEl, error?.message || 'Không thể gửi mã OTP. Vui lòng thử lại.');
        triggerBtn.disabled = false;
        triggerBtn.textContent = prevText;
        return;
      }
      if (triggerBtn === otpSendBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = prevText;
      }
    }

    otpSendBtn.addEventListener('click', () => sendOtpRequest(otpSendBtn, otpStep1Status));
    otpResendBtn.addEventListener('click', () => {
      if (state.cooldownRemaining > 0) return;
      void sendOtpRequest(otpResendBtn, otpStep2Status);
    });

    // Tab 2: Step 2 Verify OTP
    otpStep2.addEventListener('submit', async event => {
      event.preventDefault();
      setStatusMessage(otpStep2Status, '');
      setFieldError(otpCodeInput, otpErrCode, '');
      const otpVal = otpCodeInput.value.trim();
      if (!/^\d{6}$/.test(otpVal)) {
        setFieldError(otpCodeInput, otpErrCode, 'Mã xác nhận OTP phải gồm đúng 6 chữ số.');
        otpCodeInput.focus();
        return;
      }
      otpVerifyBtn.disabled = true;
      const prevLabel = otpVerifyBtn.textContent;
      otpVerifyBtn.textContent = 'Đang xác nhận…';
      try {
        const res = await accountPost('/api/account/reset-verify', {
          email: state.email,
          otp: otpVal,
          in_app: true
        });
        state.otpResetToken = String(res?.reset_token || '');
        if (!state.otpResetToken) {
          throw new Error('Không nhận được mã phiên đặt lại mật khẩu.');
        }
        otpNewInput.value = '';
        otpConfirmInput.value = '';
        setFieldError(otpNewInput, otpErrNew, '');
        setFieldError(otpConfirmInput, otpErrConfirm, '');
        setStatusMessage(otpStep3Status, '');
        otpRestartBtn.hidden = true;
        setOtpStep(3);
        otpNewInput.focus();
      } catch (error) {
        const msg = error?.message || 'Mã OTP không đúng hoặc đã hết hạn.';
        setFieldError(otpCodeInput, otpErrCode, msg);
        otpCodeInput.focus();
      } finally {
        otpVerifyBtn.disabled = false;
        otpVerifyBtn.textContent = prevLabel;
      }
    });

    // Tab 2: Step 3 Submit New Password with Reset Token
    otpRestartBtn.addEventListener('click', () => {
      state.otpResetToken = '';
      otpNewInput.value = '';
      otpConfirmInput.value = '';
      setFieldError(otpNewInput, otpErrNew, '');
      setFieldError(otpConfirmInput, otpErrConfirm, '');
      setStatusMessage(otpStep3Status, '');
      otpRestartBtn.hidden = true;
      setOtpStep(1);
      otpSendBtn.focus();
    });

    otpStep3.addEventListener('submit', async event => {
      event.preventDefault();
      setStatusMessage(otpStep3Status, '');
      setFieldError(otpNewInput, otpErrNew, '');
      setFieldError(otpConfirmInput, otpErrConfirm, '');
      otpRestartBtn.hidden = true;

      const newVal = otpNewInput.value;
      const confirmVal = otpConfirmInput.value;

      if (newVal.length < 6 || newVal.length > 128) {
        setFieldError(otpNewInput, otpErrNew, 'Mật khẩu mới phải có từ 6 đến 128 ký tự.');
        otpNewInput.focus();
        return;
      }
      if (confirmVal !== newVal) {
        setFieldError(otpConfirmInput, otpErrConfirm, 'Mật khẩu xác nhận không khớp.');
        otpConfirmInput.focus();
        return;
      }
      if (!state.otpResetToken) {
        setStatusMessage(otpStep3Status, 'Phiên đặt lại mật khẩu đã hết hạn. Vui lòng gửi lại mã OTP.');
        otpRestartBtn.hidden = false;
        return;
      }

      otpSubmitBtn.disabled = true;
      const prevLabel = otpSubmitBtn.textContent;
      otpSubmitBtn.textContent = 'Đang cập nhật…';
      try {
        const res = await accountPost('/api/account/reset-password', {
          reset_token: state.otpResetToken,
          password: newVal,
          in_app: true
        });
        handlePasswordSuccess(res?.message);
      } catch (error) {
        const code = error?.code || '';
        const msg = error?.message || 'Không thể cập nhật mật khẩu.';
        if (code === 'PASSWORD_UNCHANGED' || code === 'PASSWORD_INVALID') {
          setFieldError(otpNewInput, otpErrNew, msg);
          otpNewInput.focus();
        } else if (code === 'RESET_TOKEN_INVALID') {
          setStatusMessage(otpStep3Status, msg);
          otpRestartBtn.hidden = false;
        } else {
          setStatusMessage(otpStep3Status, msg);
        }
      } finally {
        otpSubmitBtn.disabled = false;
        otpSubmitBtn.textContent = prevLabel;
      }
    });

    pwdModalEl = dialog;
    pwdModalState = {
      open(email) {
        clearSensitiveFields();
        state.email = String(email || '').trim();
        otpEmailInput.value = state.email;
        q('#pwd-std-username').value = state.email;
        q('#pwd-otp-username').value = state.email;
        if (!dialog.open && typeof dialog.showModal === 'function') {
          dialog.showModal();
        }
        stdCurrent.focus();
      }
    };
    return dialog;
  }

  function openPasswordResetModal() {
    if (!UI.account || UI.account.isGuest || !UI.account.email) return;
    const dialog = ensurePasswordModal();
    if (!dialog || !pwdModalState) return;
    pwdModalState.open(UI.account.email);
  }

  UI.accountView = {
    getInitials,
    renderDrawerHtml,
    bindEnhancements,
    openPasswordResetModal
  };
})();

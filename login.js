'use strict';

const EYE_ICON_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_SLASH_ICON_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

let currentMode = 'login';

function setAuthMode(mode) {
  currentMode = mode;
  const isReg = mode === 'register';
  document.querySelectorAll('#home-nav [data-auth-mode]').forEach(link => {
    if (link.dataset.authMode === mode) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
  if (isReg && !location.hash) {
    history.replaceState(history.state, '', '#register');
  } else if (!isReg && location.hash === '#register') {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  document.querySelector('#tab-login')?.classList.toggle('active', !isReg);
  document.querySelector('#tab-login')?.setAttribute('aria-selected', String(!isReg));
  document.querySelector('#tab-register')?.classList.toggle('active', isReg);
  document.querySelector('#tab-register')?.setAttribute('aria-selected', String(isReg));

  const nameContainer = document.querySelector('#field-name-container');
  const confirmContainer = document.querySelector('#field-confirm-container');
  const forgotRow = document.querySelector('#forgot-password-row');
  const guestSection = document.querySelector('#guest-auth-section');
  const guestStatus = document.querySelector('#guest-auth-status');
  const title = document.querySelector('#auth-title');
  const desc = document.querySelector('#auth-description');
  const submitBtn = document.querySelector('#auth-submit');
  const switchLink = document.querySelector('#auth-switch-link');
  const status = document.querySelector('#auth-status');

  if (status) status.textContent = '';
  if (guestStatus) {
    guestStatus.textContent = '';
    guestStatus.hidden = true;
  }

  if (nameContainer) nameContainer.style.display = isReg ? 'block' : 'none';
  if (confirmContainer) confirmContainer.style.display = isReg ? 'block' : 'none';
  if (forgotRow) forgotRow.style.display = isReg ? 'none' : 'flex';
  if (guestSection) guestSection.hidden = isReg;

  if (title) title.textContent = isReg ? 'Tạo tài khoản mới.' : 'Chào mừng về Bếp.';
  if (desc) desc.textContent = isReg ? 'Đăng ký tài khoản để bắt đầu trải nghiệm kế hoạch ăn uống.' : 'Đăng nhập để tiếp tục kế hoạch ăn uống của bạn.';
  if (submitBtn) submitBtn.textContent = isReg ? 'Đăng ký tài khoản' : 'Đăng nhập';

  if (switchLink) {
    switchLink.innerHTML = isReg
      ? 'Đã có tài khoản? <a id="switch-to-login">Đăng nhập ngay</a>'
      : 'Chưa có tài khoản? <a id="switch-to-register">Đăng ký ngay</a>';
    attachSwitchListeners();
  }
}

function attachSwitchListeners() {
  document.querySelector('#switch-to-register')?.addEventListener('click', e => {
    e.preventDefault();
    setAuthMode('register');
  });
  document.querySelector('#switch-to-login')?.addEventListener('click', e => {
    e.preventDefault();
    setAuthMode('login');
  });
}

document.querySelector('#tab-login')?.addEventListener('click', () => setAuthMode('login'));
document.querySelector('#tab-register')?.addEventListener('click', () => setAuthMode('register'));
attachSwitchListeners();

// Reusable SVG password visibility toggler
function attachPasswordToggles() {
  document.querySelectorAll('.toggle-pwd-btn').forEach(btn => {
    if (btn.dataset.initialized) return;
    btn.dataset.initialized = 'true';
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const input = document.getElementById(targetId);
      if (!input) return;
      if (input.type === 'password') {
        input.type = 'text';
        btn.innerHTML = EYE_SLASH_ICON_SVG;
        btn.setAttribute('aria-label', 'Ẩn mật khẩu');
      } else {
        input.type = 'password';
        btn.innerHTML = EYE_ICON_SVG;
        btn.setAttribute('aria-label', 'Hiện mật khẩu');
      }
    });
  });
}
attachPasswordToggles();

// Main Login & Register form submission
document.querySelector('#auth-form')?.addEventListener('submit', async e => {
  e.preventDefault();
  const button = document.querySelector('#auth-submit');
  const emailInput = document.querySelector('#auth-email');
  const passwordInput = document.querySelector('#auth-password');
  const nameInput = document.querySelector('#auth-name');
  const confirmInput = document.querySelector('#auth-confirm-password');
  const status = document.querySelector('#auth-status');

  const email = emailInput?.value.trim() || '';
  const password = passwordInput?.value || '';

  if (status) status.textContent = '';

  if (currentMode === 'register') {
    const name = nameInput?.value.trim() || '';
    const confirm = confirmInput?.value || '';
    if (!name) {
      if (status) status.textContent = 'Vui lòng nhập họ và tên.';
      nameInput?.focus();
      return;
    }
    if (password.length < 6) {
      if (status) status.textContent = 'Mật khẩu phải có từ 6 ký tự trở lên.';
      passwordInput?.focus();
      return;
    }
    if (password !== confirm) {
      if (status) status.textContent = 'Mật khẩu xác nhận không khớp.';
      confirmInput?.focus();
      return;
    }

    button.disabled = true;
    button.textContent = 'Đang đăng ký…';
    try {
      await AccountApi.request('POST', {
        action: 'register',
        email,
        password,
        name
      });
      try { sessionStorage.setItem('bsv_just_logged_in', '1'); } catch {}
      location.href = 'dashboard.html';
    } catch (error) {
      if (status) status.textContent = error.message;
      passwordInput.value = '';
      if (confirmInput) confirmInput.value = '';
    } finally {
      button.disabled = false;
      button.textContent = 'Đăng ký tài khoản';
    }
    return;
  }

  // Login mode
  button.disabled = true;
  button.textContent = 'Đang đăng nhập…';
  try {
    await AccountApi.request('POST', {
      email,
      password
    });
    passwordInput.value = '';
    try { sessionStorage.setItem('bsv_just_logged_in', '1'); } catch {}
    location.href = 'dashboard.html';
  } catch (error) {
    passwordInput.value = '';
    if (status) status.textContent = error.message;
    passwordInput?.focus();
  } finally {
    button.disabled = false;
    button.textContent = 'Đăng nhập';
  }
});

// ============================================================================
// PASSWORD RESET MODAL & WORKFLOW (OTP VIA RESEND)
// ============================================================================
const modal = document.getElementById('pwd-reset-modal');
const modalTrigger = document.getElementById('forgot-pwd-btn');
const modalCloseBtn = document.getElementById('modal-close-btn');

let currentResetEmail = '';
let currentResetToken = '';
let countdownTimer = null;
let activeResetRequestId = 0;
let lastFocusedBeforeModal = null;

function setModalStatus(stepNum, message, type = 'error') {
  const el = document.getElementById(`reset-status-${stepNum}`);
  if (!el) return;
  if (!message) {
    el.style.display = 'none';
    el.textContent = '';
    el.className = 'modal-status-msg';
    return;
  }
  el.textContent = message;
  el.className = `modal-status-msg ${type}`;
  el.style.display = 'block';
}

function showResetStep(stepIndex) {
  for (let i = 1; i <= 4; i++) {
    const view = document.getElementById(`modal-step-${i}`);
    if (view) view.style.display = i === stepIndex ? 'block' : 'none';
    setModalStatus(i, '');
  }
}

function stopCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function startCountdown(seconds = 60) {
  stopCountdown();
  let remaining = seconds;
  const resendBtn = document.getElementById('btn-resend-otp');
  const timerSpan = document.getElementById('resend-countdown');
  if (!resendBtn || !timerSpan) return;

  resendBtn.disabled = true;
  timerSpan.textContent = String(remaining);

  countdownTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      stopCountdown();
      resendBtn.disabled = false;
      resendBtn.textContent = 'Gửi lại mã';
    } else {
      timerSpan.textContent = String(remaining);
      resendBtn.innerHTML = `Gửi lại mã (<span id="resend-countdown">${remaining}</span>s)`;
    }
  }, 1000);
}

function openResetModal() {
  lastFocusedBeforeModal = (document.activeElement && document.activeElement !== document.body)
    ? document.activeElement
    : modalTrigger;
  activeResetRequestId++;
  currentResetEmail = '';
  currentResetToken = '';
  stopCountdown();

  // Pre-fill email from login form if available
  const loginEmail = document.getElementById('auth-email')?.value.trim();
  const resetEmailInput = document.getElementById('reset-email');
  if (resetEmailInput) {
    resetEmailInput.value = loginEmail || '';
  }

  showResetStep(1);
  if (modal) {
    modal.hidden = false;
    modal.removeAttribute('hidden');
  }
  setTimeout(() => resetEmailInput?.focus(), 50);
}

function closeResetModal() {
  if (!modal) return;
  modal.hidden = true;
  modal.setAttribute('hidden', '');
  stopCountdown();
  activeResetRequestId++; // Invalidate any pending in-flight requests

  // Clear modal inputs
  const resetOtp = document.getElementById('reset-otp');
  if (resetOtp) resetOtp.value = '';
  const newPass = document.getElementById('reset-new-password');
  if (newPass) newPass.value = '';
  const confirmPass = document.getElementById('reset-confirm-password');
  if (confirmPass) confirmPass.value = '';

  lastFocusedBeforeModal?.focus();
}

modalTrigger?.addEventListener('click', e => {
  e.preventDefault();
  openResetModal();
});

modalCloseBtn?.addEventListener('click', closeResetModal);
document.getElementById('btn-cancel-step1')?.addEventListener('click', closeResetModal);

// Close on backdrop click
modal?.addEventListener('click', e => {
  if (e.target === modal) closeResetModal();
});

// Escape key to close & Focus trap
document.addEventListener('keydown', e => {
  if (modal?.hidden) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeResetModal();
    return;
  }
  if (e.key === 'Tab') {
    const focusable = modal.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), [tabindex="0"]'
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

// STEP 1: Request OTP
document.getElementById('form-reset-step1')?.addEventListener('submit', async e => {
  e.preventDefault();
  const emailInput = document.getElementById('reset-email');
  const submitBtn = document.getElementById('btn-submit-step1');
  const email = emailInput?.value.trim().toLowerCase() || '';

  if (!email || email.indexOf('@') === -1) {
    setModalStatus(1, 'Vui lòng nhập địa chỉ email hợp lệ.');
    emailInput?.focus();
    return;
  }

  setModalStatus(1, '');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang gửi mã…';
  const reqId = ++activeResetRequestId;

  try {
    const res = await AccountApi.request('POST', { email }, '/api/account/reset-request');
    if (reqId !== activeResetRequestId || modal.hidden) return; // Request aborted or modal closed

    currentResetEmail = email;
    const maskedSpan = document.getElementById('reset-masked-email');
    if (maskedSpan) {
      maskedSpan.textContent = res.masked_email || email;
    }

    showResetStep(2);
    startCountdown(res.cooldown_seconds || 60);
    const otpInput = document.getElementById('reset-otp');
    if (otpInput) {
      otpInput.value = '';
      otpInput.focus();
    }
  } catch (err) {
    if (reqId !== activeResetRequestId || modal.hidden) return;
    setModalStatus(1, err.message || 'Không thể gửi mã xác nhận. Hãy thử lại sau.');
    emailInput?.focus();
  } finally {
    if (reqId === activeResetRequestId) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Gửi mã xác nhận';
    }
  }
});

// STEP 2: Format OTP input (only allow numeric 6 digits)
const otpInputEl = document.getElementById('reset-otp');
otpInputEl?.addEventListener('input', e => {
  let val = e.target.value.replace(/\D/g, '');
  if (val.length > 6) val = val.slice(0, 6);
  e.target.value = val;
});

// Step 2 Resend OTP
document.getElementById('btn-resend-otp')?.addEventListener('click', async () => {
  if (!currentResetEmail) return;
  const resendBtn = document.getElementById('btn-resend-otp');
  resendBtn.disabled = true;
  resendBtn.textContent = 'Đang gửi lại…';
  setModalStatus(2, 'Đang gửi lại mã xác nhận qua email…', 'loading');
  const reqId = ++activeResetRequestId;

  try {
    const res = await AccountApi.request('POST', { email: currentResetEmail }, '/api/account/reset-request');
    if (reqId !== activeResetRequestId || modal.hidden) return;
    setModalStatus(2, 'Mã xác nhận mới đã được gửi thành công.', 'success');
    startCountdown(res.cooldown_seconds || 60);
    otpInputEl?.focus();
  } catch (err) {
    if (reqId !== activeResetRequestId || modal.hidden) return;
    setModalStatus(2, err.message || 'Không gửi lại được mã. Hãy thử lại.');
    resendBtn.disabled = false;
    resendBtn.textContent = 'Gửi lại mã';
  }
});

// Step 2 Change Email
document.getElementById('btn-change-email')?.addEventListener('click', () => {
  stopCountdown();
  showResetStep(1);
  const emailInput = document.getElementById('reset-email');
  emailInput?.focus();
});

// STEP 2: Verify OTP
document.getElementById('form-reset-step2')?.addEventListener('submit', async e => {
  e.preventDefault();
  const submitBtn = document.getElementById('btn-submit-step2');
  const otp = otpInputEl?.value.trim() || '';

  if (!otp || otp.length !== 6 || !/^\d{6}$/.test(otp)) {
    setModalStatus(2, 'Vui lòng nhập đủ 6 chữ số của mã xác nhận.');
    otpInputEl?.focus();
    return;
  }

  setModalStatus(2, '');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang kiểm tra mã…';
  const reqId = ++activeResetRequestId;

  try {
    const res = await AccountApi.request('POST', {
      email: currentResetEmail,
      otp
    }, '/api/account/reset-verify');

    if (reqId !== activeResetRequestId || modal.hidden) return;

    currentResetToken = res.reset_token;
    stopCountdown();
    showResetStep(3);
    attachPasswordToggles();
    document.getElementById('reset-new-password')?.focus();
  } catch (err) {
    if (reqId !== activeResetRequestId || modal.hidden) return;
    setModalStatus(2, err.message || 'Mã xác nhận không đúng hoặc đã hết hạn.');
    if (otpInputEl) {
      otpInputEl.value = '';
      otpInputEl.focus();
    }
  } finally {
    if (reqId === activeResetRequestId) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Xác nhận mã';
    }
  }
});

// STEP 3: Submit New Password
document.getElementById('form-reset-step3')?.addEventListener('submit', async e => {
  e.preventDefault();
  const submitBtn = document.getElementById('btn-submit-step3');
  const newPassInput = document.getElementById('reset-new-password');
  const confirmPassInput = document.getElementById('reset-confirm-password');

  const newPass = newPassInput?.value || '';
  const confirmPass = confirmPassInput?.value || '';

  if (newPass.length < 6) {
    setModalStatus(3, 'Mật khẩu mới phải có tối thiểu 6 ký tự.');
    newPassInput?.focus();
    return;
  }

  if (newPass !== confirmPass) {
    setModalStatus(3, 'Mật khẩu xác nhận không trùng khớp.');
    confirmPassInput?.focus();
    return;
  }

  setModalStatus(3, '');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang đặt lại mật khẩu…';
  const reqId = ++activeResetRequestId;

  try {
    await AccountApi.request('POST', {
      reset_token: currentResetToken,
      password: newPass
    }, '/api/account/reset-password');

    if (reqId !== activeResetRequestId || modal.hidden) return;

    currentResetToken = '';
    showResetStep(4);
    document.getElementById('btn-finish-reset')?.focus();
  } catch (err) {
    if (reqId !== activeResetRequestId || modal.hidden) return;
    setModalStatus(3, err.message || 'Không thể cập nhật mật khẩu. Hãy thử lại.');
    if (newPassInput) newPassInput.value = '';
    if (confirmPassInput) confirmPassInput.value = '';
  } finally {
    if (reqId === activeResetRequestId) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Đặt lại mật khẩu';
    }
  }
});

// STEP 4: Finish & Return to login
document.getElementById('btn-finish-reset')?.addEventListener('click', () => {
  const savedEmail = currentResetEmail;
  closeResetModal();

  // Populate email in login form
  const loginEmailInput = document.getElementById('auth-email');
  if (loginEmailInput && savedEmail) {
    loginEmailInput.value = savedEmail;
  }

  // Clear any existing password inputs in the main login form
  const loginPasswordInput = document.getElementById('auth-password');
  if (loginPasswordInput) loginPasswordInput.value = '';
  const confirmPasswordInput = document.getElementById('auth-confirm-password');
  if (confirmPasswordInput) confirmPasswordInput.value = '';

  // Switch to login tab and show friendly success status
  setAuthMode('login');
  const status = document.getElementById('auth-status');
  if (status) {
    status.textContent = 'Mật khẩu đã được cập nhật thành công! Vui lòng đăng nhập bằng mật khẩu mới.';
    status.style.color = 'var(--green)';
  }

  loginPasswordInput?.focus();
});

// Follow the registration link from any public page, including this header.
function applyAuthLocation() {
  const mode = location.hash === '#register' ? 'register' : 'login';
  if (mode !== currentMode) setAuthMode(mode);
}

window.addEventListener('hashchange', applyAuthLocation);
applyAuthLocation();

// ============================================================================
// CONTINUE AS GUEST (TIẾP TỤC VỚI TƯ CÁCH KHÁCH)
// ============================================================================
const guestLoginBtn = document.getElementById('guest-login-btn');
const guestAuthStatus = document.getElementById('guest-auth-status');
const guestOtpLockNote = document.getElementById('guest-otp-lock-note');

guestLoginBtn?.addEventListener('click', async () => {
  if (guestAuthStatus) {
    guestAuthStatus.textContent = '';
    guestAuthStatus.hidden = true;
  }
  guestLoginBtn.disabled = true;
  const originalLabel = guestLoginBtn.textContent;
  guestLoginBtn.textContent = 'Đang mở chế độ khách…';
  try {
    await AccountApi.request('POST', { action: 'guest' });
    location.href = 'dashboard.html';
  } catch (error) {
    if (guestAuthStatus) {
      guestAuthStatus.textContent = error.message || 'Không thể mở chế độ khách. Hãy thử lại.';
      guestAuthStatus.hidden = false;
    }
  } finally {
    guestLoginBtn.disabled = false;
    guestLoginBtn.textContent = originalLabel;
  }
});

AccountApi.request('GET').then(acc => {
  if (acc?.isGuest && modalTrigger) {
    modalTrigger.disabled = true;
    modalTrigger.title = 'Chế độ khách không dùng OTP khôi phục mật khẩu';
    if (guestOtpLockNote) guestOtpLockNote.hidden = false;
  }
}).catch(() => {});

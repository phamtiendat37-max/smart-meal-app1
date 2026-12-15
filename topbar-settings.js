(function () {
  'use strict';

  const rootGlobal = typeof window !== 'undefined' ? window : globalThis;
  const UI = rootGlobal.UI = rootGlobal.UI || {};

  const SUN_SVG =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>' +
    '</svg>';

  const MOON_SVG =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>' +
    '</svg>';

  function renderDrawerHtml(state) {
    const current = state || {};
    const theme = current.theme === 'dark' ? 'dark' : 'light';
    const unit = current.unit === 'kg' ? 'kg' : 'g';
    const reminders = Boolean(current.reminders);
    const soundEnabled = UI.sound && typeof UI.sound.isEnabled === 'function'
      ? Boolean(UI.sound.isEnabled())
      : true;
    const hasPlan = Boolean(current.hasPlan);

    const dangerSection = hasPlan
      ? '<section class="settings-danger-card" aria-label="Quản lý kế hoạch">' +
          '<p class="settings-danger-text">Kế hoạch hiện tại sẽ được lưu vào kho lưu trữ. Tủ lạnh và món yêu thích vẫn được giữ nguyên.</p>' +
          '<button type="button" class="btn danger settings-archive-btn" id="archive-plan">Kết thúc kế hoạch hiện tại</button>' +
        '</section>'
      : '';

    return (
      '<form id="settings-form" class="settings-drawer-form">' +
        '<fieldset class="settings-group">' +
          '<legend>Giao diện</legend>' +
          '<div class="settings-choice-grid">' +
            '<label class="settings-choice-card">' +
              `<input class="sr-only" type="radio" name="theme" value="light"${theme === 'light' ? ' checked' : ''}>` +
              '<span class="settings-choice-head">' +
                `<span class="settings-choice-icon">${SUN_SVG}</span>` +
                '<span class="settings-choice-dot" aria-hidden="true"></span>' +
              '</span>' +
              '<span class="settings-choice-title">Sáng</span>' +
              '<span class="settings-choice-desc">Nền ngà dịu mắt</span>' +
            '</label>' +
            '<label class="settings-choice-card">' +
              `<input class="sr-only" type="radio" name="theme" value="dark"${theme === 'dark' ? ' checked' : ''}>` +
              '<span class="settings-choice-head">' +
                `<span class="settings-choice-icon">${MOON_SVG}</span>` +
                '<span class="settings-choice-dot" aria-hidden="true"></span>' +
              '</span>' +
              '<span class="settings-choice-title">Tối</span>' +
              '<span class="settings-choice-desc">Đá phiến ấm</span>' +
            '</label>' +
          '</div>' +
        '</fieldset>' +

        '<fieldset class="settings-group">' +
          '<legend>Hiển thị khối lượng</legend>' +
          '<div class="settings-choice-grid">' +
            '<label class="settings-choice-card is-compact">' +
              `<input class="sr-only" type="radio" name="unit" value="g"${unit === 'g' ? ' checked' : ''}>` +
              '<span class="settings-choice-title">Gram (g)</span>' +
              '<span class="settings-choice-desc">Ví dụ: 500 g</span>' +
            '</label>' +
            '<label class="settings-choice-card is-compact">' +
              `<input class="sr-only" type="radio" name="unit" value="kg"${unit === 'kg' ? ' checked' : ''}>` +
              '<span class="settings-choice-title">Kilogram (kg)</span>' +
              '<span class="settings-choice-desc">Ví dụ: 0.5 kg</span>' +
            '</label>' +
          '</div>' +
        '</fieldset>' +

        '<label class="settings-switch-row">' +
          '<span class="settings-switch-copy">' +
            '<span class="settings-switch-title">Nhắc nhở nguyên liệu</span>' +
            '<span class="settings-switch-desc">Báo đồ sắp hết hạn và nhắc cập nhật chi tiêu</span>' +
          '</span>' +
          '<span class="settings-switch">' +
            `<input class="sr-only" type="checkbox" name="reminders"${reminders ? ' checked' : ''}>` +
            '<span class="settings-switch-track" aria-hidden="true"></span>' +
          '</span>' +
        '</label>' +

        '<label class="settings-switch-row">' +
          '<span class="settings-switch-copy">' +
            '<span class="settings-switch-title">Âm thanh hiệu ứng</span>' +
            '<span class="settings-switch-desc">Tiếng chạm nhẹ khi bấm nút, thông báo bếp và Hỏi Bếp AI</span>' +
          '</span>' +
          '<span class="settings-switch">' +
            `<input class="sr-only" type="checkbox" id="settings-sound-toggle" data-sound-toggle${soundEnabled ? ' checked' : ''}>` +
            '<span class="settings-switch-track" aria-hidden="true"></span>' +
          '</span>' +
        '</label>' +

        '<p id="settings-error" class="settings-error" role="status"></p>' +
      '</form>' +
      dangerSection
    );
  }

  function bindAutoSave(rootEl, initialState, onSave, doc) {
    const targetDoc = doc || (typeof document !== 'undefined' ? document : null);
    let committed = {
      theme: initialState?.theme === 'dark' ? 'dark' : 'light',
      unit: initialState?.unit === 'kg' ? 'kg' : 'g',
      reminders: Boolean(initialState?.reminders)
    };
    let inFlight = false;
    let pending = false;

    const formEl = rootEl && typeof rootEl.querySelector === 'function'
      ? rootEl.querySelector('#settings-form')
      : null;
    const statusEl = rootEl && typeof rootEl.querySelector === 'function'
      ? rootEl.querySelector('#settings-error')
      : null;

    function setTheme(themeValue) {
      if (!targetDoc || !targetDoc.documentElement || !targetDoc.documentElement.dataset) {
        return;
      }
      targetDoc.documentElement.dataset.theme = themeValue;
    }

    function setStatus(text, tone) {
      if (!statusEl) return;
      statusEl.textContent = text || '';
      if (statusEl.classList && typeof statusEl.classList.toggle === 'function') {
        statusEl.classList.toggle('is-ok', tone === 'ok');
        statusEl.classList.toggle('is-saving', tone === 'saving');
      }
    }

    function readValues() {
      const inputs = rootEl && typeof rootEl.querySelectorAll === 'function'
        ? Array.from(rootEl.querySelectorAll('input') || [])
        : [];
      let theme = committed.theme;
      let unit = committed.unit;
      let reminders = committed.reminders;
      for (const input of inputs) {
        if (!input) continue;
        if (input.name === 'theme' && input.checked && (input.value === 'light' || input.value === 'dark')) {
          theme = input.value;
        } else if (input.name === 'unit' && input.checked && (input.value === 'g' || input.value === 'kg')) {
          unit = input.value;
        } else if (input.name === 'reminders') {
          reminders = Boolean(input.checked);
        }
      }
      return { theme, unit, reminders };
    }

    function restoreControls(values) {
      const inputs = rootEl && typeof rootEl.querySelectorAll === 'function'
        ? Array.from(rootEl.querySelectorAll('input') || [])
        : [];
      for (const input of inputs) {
        if (!input) continue;
        if (input.name === 'theme') input.checked = input.value === values.theme;
        else if (input.name === 'unit') input.checked = input.value === values.unit;
        else if (input.name === 'reminders') input.checked = Boolean(values.reminders);
      }
      setTheme(values.theme);
    }

    async function flushSave() {
      if (inFlight) {
        pending = true;
        return;
      }
      const next = readValues();
      setTheme(next.theme);
      if (
        next.theme === committed.theme &&
        next.unit === committed.unit &&
        next.reminders === committed.reminders
      ) {
        return;
      }
      if (typeof onSave !== 'function') {
        committed = next;
        return;
      }
      inFlight = true;
      setStatus('Đang lưu…', 'saving');
      try {
        await onSave(next);
        committed = next;
        setStatus('Đã tự động lưu.', 'ok');
      } catch (error) {
        pending = false;
        restoreControls(committed);
        setStatus(error?.message || 'Không thể lưu cài đặt.', 'error');
      } finally {
        inFlight = false;
        if (pending) {
          pending = false;
          flushSave();
        }
      }
    }

    const onChange = event => {
      const target = event && event.target;
      if (target && (target.id === 'settings-sound-toggle' || (typeof target.getAttribute === 'function' && target.getAttribute('data-sound-toggle') !== null))) {
        const nextSound = Boolean(target.checked);
        UI.sound?.setEnabled?.(nextSound);
        if (nextSound) UI.sound?.play?.('toggleOn');
        setStatus(nextSound ? 'Đã bật âm thanh hiệu ứng.' : 'Đã tắt âm thanh hiệu ứng.', 'ok');
        return;
      }
      if (target && target.name === 'theme' && (target.value === 'light' || target.value === 'dark')) {
        setTheme(target.value);
      }
      flushSave();
    };

    const onSubmit = event => {
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
    };

    if (formEl && typeof formEl.addEventListener === 'function') {
      formEl.addEventListener('submit', onSubmit);
    }
    if (rootEl && typeof rootEl.addEventListener === 'function') {
      rootEl.addEventListener('change', onChange);
    }

    function cleanup() {
      if (formEl && typeof formEl.removeEventListener === 'function') {
        formEl.removeEventListener('submit', onSubmit);
      }
      if (rootEl && typeof rootEl.removeEventListener === 'function') {
        rootEl.removeEventListener('change', onChange);
      }
    }

    return { flushSave, cleanup };
  }

  function bindPreview(rootEl, dialogEl, initialTheme, doc) {
    const targetDoc = doc || (typeof document !== 'undefined' ? document : null);
    const fallbackTheme = initialTheme || 'light';
    let saved = false;

    function setTheme(themeValue) {
      if (!targetDoc || !targetDoc.documentElement || !targetDoc.documentElement.dataset) {
        return;
      }
      targetDoc.documentElement.dataset.theme = themeValue;
    }

    function applyFromInput(input) {
      if (!input || input.name !== 'theme') return;
      if (input.value === 'light' || input.value === 'dark') {
        setTheme(input.value);
      }
    }

    const inputBindings = [];
    if (rootEl && typeof rootEl.querySelectorAll === 'function') {
      const themeInputs = Array.from(rootEl.querySelectorAll('input[name="theme"]') || []);
      for (const input of themeInputs) {
        if (input && typeof input.addEventListener === 'function') {
          const onInputChange = () => applyFromInput(input);
          input.addEventListener('change', onInputChange);
          inputBindings.push({ input, handler: onInputChange });
        }
      }
    }

    const onRootChange = event => {
      applyFromInput(event && event.target);
    };
    if (rootEl && typeof rootEl.addEventListener === 'function') {
      rootEl.addEventListener('change', onRootChange);
    }

    function revert() {
      setTheme(fallbackTheme);
    }

    const onDialogClose = () => {
      if (!saved) {
        revert();
      }
    };
    if (dialogEl && typeof dialogEl.addEventListener === 'function') {
      dialogEl.addEventListener('close', onDialogClose, { once: true });
    }

    function cleanup() {
      for (const { input, handler } of inputBindings) {
        if (typeof input.removeEventListener === 'function') {
          input.removeEventListener('change', handler);
        }
      }
      inputBindings.length = 0;

      if (rootEl && typeof rootEl.removeEventListener === 'function') {
        rootEl.removeEventListener('change', onRootChange);
      }
      if (dialogEl && typeof dialogEl.removeEventListener === 'function') {
        dialogEl.removeEventListener('close', onDialogClose);
      }
    }

    return {
      markSaved() {
        saved = true;
      },
      revert,
      cleanup
    };
  }

  UI.settingsView = {
    renderDrawerHtml,
    bindAutoSave,
    bindPreview
  };
})();

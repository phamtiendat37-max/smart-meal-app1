(function () {
  'use strict';

  const rootGlobal = typeof window !== 'undefined' ? window : globalThis;
  const UI = (rootGlobal.UI = rootGlobal.UI || {});

  const HTML_ESC_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  function esc(value) {
    if (typeof UI.esc === 'function') {
      return UI.esc(value);
    }
    return String(value ?? '').replace(/[&<>"']/g, ch => HTML_ESC_MAP[ch]);
  }

  function resolveIngredients(ingredients) {
    if (ingredients !== undefined) {
      return ingredients && typeof ingredients === 'object' ? ingredients : {};
    }
    if (typeof Demo !== 'undefined' && Demo && Demo.ingredients && typeof Demo.ingredients === 'object') {
      return Demo.ingredients;
    }
    if (rootGlobal.Demo && rootGlobal.Demo.ingredients && typeof rootGlobal.Demo.ingredients === 'object') {
      return rootGlobal.Demo.ingredients;
    }
    return {};
  }

  const SVG_PATHS = {
    danger: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>',
    warn: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
    'bell-off': '<path d="M13.7 21a2 2 0 0 1-3.4 0"/><path d="M18 8a6 6 0 0 0-9.3-5"/><path d="M6.3 6.3A6 6 0 0 0 6 8c0 7-3 7-3 9h14"/><path d="M21 17c-.9-.9-2.2-2-2.8-4.7"/><path d="M2 2l20 20"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>'
  };

  function svgIcon(name, className) {
    const body = SVG_PATHS[name] || SVG_PATHS.info;
    const cls = className ? ` class="${esc(className)}"` : '';
    return `<svg${cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function resolveIngredientName(entry, ingMap) {
    const key = entry.key;
    const meta = key != null && Object.prototype.hasOwnProperty.call(ingMap, key) ? ingMap[key] : null;
    if (meta && typeof meta.name === 'string' && meta.name.trim()) {
      return meta.name.trim();
    }
    if (typeof entry.name === 'string' && entry.name.trim()) {
      return entry.name.trim();
    }
    return 'Nguyên liệu';
  }

  function buildModel(state, ingredients) {
    if (!state || typeof state !== 'object' || !state.reminders) {
      return {
        items: [],
        urgentCount: 0,
        unreadCount: 0,
        highestLevel: 'none',
        remindersEnabled: false
      };
    }

    const ingMap = resolveIngredients(ingredients);
    const parsedDay = Number(state.day);
    const day = Number.isFinite(parsedDay) ? parsedDay : 1;
    const fridge = Array.isArray(state.fridge) ? state.fridge : [];

    const dangerItems = [];
    const warnItems = [];

    for (let i = 0; i < fridge.length; i += 1) {
      const entry = fridge[i];
      if (!entry || typeof entry !== 'object') continue;
      const expiry = Number(entry.expiry);
      if (!Number.isFinite(expiry) || expiry > day + 1) continue;

      const name = resolveIngredientName(entry, ingMap);
      if (expiry < day) {
        dangerItems.push({
          level: 'danger',
          title: `${name} đã hết hạn`,
          body: 'Nên kiểm tra và bỏ khỏi nguyên liệu có thể dùng.',
          actionLabel: 'Mở Tủ lạnh',
          actionTab: 'fridge'
        });
      } else {
        warnItems.push({
          level: 'warn',
          title: `${name} nên dùng sớm`,
          body: 'Ưu tiên nấu trong thực đơn hôm nay để tránh lãng phí.',
          actionLabel: 'Xem Tủ lạnh',
          actionTab: 'fridge'
        });
      }
    }

    const items = dangerItems.concat(warnItems);
    const hasPlan = Boolean(state.hasPlan);
    const checkedOut = Boolean(state.checkedOut);

    if (hasPlan && !checkedOut) {
      items.push({
        level: 'info',
        title: 'Đừng quên cập nhật thực chi',
        body: `Ngày ${day} của kế hoạch hiện tại.`,
        actionLabel: 'Cập nhật chi tiêu',
        actionTab: 'budget'
      });
    } else if (hasPlan && checkedOut && dangerItems.length === 0 && warnItems.length === 0) {
      items.push({
        level: 'ok',
        title: 'Đã cập nhật chi tiêu',
        body: `Ngày ${day} của kế hoạch đã được ghi nhận.`
      });
    }

    const urgentCount = items.reduce(
      (acc, item) => acc + (item.level === 'danger' || item.level === 'warn' || item.level === 'info' ? 1 : 0),
      0
    );
    const unreadCount = state.readNotifications ? 0 : urgentCount;

    let highestLevel = 'none';
    if (items.some(item => item.level === 'danger')) {
      highestLevel = 'danger';
    } else if (items.some(item => item.level === 'warn')) {
      highestLevel = 'warn';
    } else if (items.some(item => item.level === 'info')) {
      highestLevel = 'info';
    }

    return {
      items,
      urgentCount,
      unreadCount,
      highestLevel,
      remindersEnabled: true
    };
  }

  function updateBadge(state, ingredients, doc) {
    const model = buildModel(state, ingredients);
    const rootDoc = doc || (typeof document !== 'undefined' ? document : null);

    if (rootDoc && typeof rootDoc.querySelector === 'function') {
      const hasUnread = model.unreadCount > 0;
      const dot = rootDoc.querySelector('#notification-dot');
      if (dot) {
        dot.hidden = !hasUnread;
      }

      const countEl = rootDoc.querySelector('#notification-count');
      if (countEl) {
        countEl.hidden = !hasUnread;
        countEl.textContent = hasUnread ? (model.unreadCount > 9 ? '9+' : String(model.unreadCount)) : '';
        if (countEl.classList && typeof countEl.classList.toggle === 'function') {
          countEl.classList.toggle('is-danger', hasUnread && model.highestLevel === 'danger');
          countEl.classList.toggle('is-warn', hasUnread && model.highestLevel === 'warn');
        }
      }
    }

    return model;
  }

  function renderItem(item) {
    const level = esc(item.level || 'info');
    const actionHtml = item.actionTab
      ? `<button type="button" class="notif-action-link" data-notif-go="${esc(item.actionTab)}"><span>${esc(item.actionLabel || 'Xem ngay')}</span>${svgIcon('arrow', 'notif-link-icon')}</button>`
      : '';

    return (
      `<li class="notif-item notif-item--${level}">` +
        `<span class="notif-item-icon notif-item-icon--${level}">${svgIcon(item.level, 'notif-icon')}</span>` +
        `<div class="notif-item-content">` +
          `<strong class="notif-item-title">${esc(item.title)}</strong>` +
          `<p class="notif-item-desc">${esc(item.body)}</p>` +
          actionHtml +
        `</div>` +
      `</li>`
    );
  }

  function renderPopover(containerEl, state, ingredients, hooks) {
    const model = buildModel(state, ingredients);
    if (!containerEl) {
      return model;
    }

    const safeHooks = hooks && typeof hooks === 'object' ? hooks : {};
    const countPillHtml = model.urgentCount > 0
      ? `<span class="notif-count-pill notif-count-pill--${esc(model.highestLevel)}">${esc(model.urgentCount)} cần chú ý</span>`
      : '';

    const headerHtml =
      `<header class="notif-header">` +
        `<div class="notif-header-main">` +
          `<h3 class="notif-title">Thông báo của Bếp</h3>` +
          countPillHtml +
        `</div>` +
        `<button type="button" class="notif-close-btn" data-notif-close aria-label="Đóng thông báo">${svgIcon('close', 'notif-icon')}</button>` +
      `</header>`;

    let bodyHtml;
    if (!model.remindersEnabled) {
      bodyHtml =
        `<div class="notif-body">` +
          `<div class="notif-state notif-disabled">` +
            `<span class="notif-state-icon notif-state-icon--muted">${svgIcon('bell-off', 'notif-icon')}</span>` +
            `<p class="notif-state-text">Bạn đã tắt nhắc nhở nguyên liệu và chi tiêu. Bật lại để không bỏ sót món sắp hết hạn.</p>` +
            `<button type="button" class="btn primary notif-settings-btn" data-notif-settings>Bật trong Cài đặt</button>` +
          `</div>` +
        `</div>`;
    } else if (model.items.length === 0) {
      bodyHtml =
        `<div class="notif-body">` +
          `<div class="notif-state notif-empty">` +
            `<span class="notif-state-icon notif-state-icon--ok">${svgIcon('ok', 'notif-icon')}</span>` +
            `<p class="notif-state-text">Bếp hôm nay gọn gàng, chưa có nhắc nhở khẩn nào.</p>` +
          `</div>` +
        `</div>`;
    } else {
      bodyHtml =
        `<div class="notif-body">` +
          `<ul class="notif-list">${model.items.map(renderItem).join('')}</ul>` +
        `</div>`;
    }

    containerEl.innerHTML = headerHtml + bodyHtml;

    containerEl.onclick = event => {
      const target = event && event.target;
      if (!target || typeof target.closest !== 'function') return;

      if (target.closest('[data-notif-close]')) {
        if (typeof safeHooks.onClose === 'function') safeHooks.onClose();
        return;
      }

      if (target.closest('[data-notif-settings]')) {
        if (typeof safeHooks.onClose === 'function') safeHooks.onClose();
        if (typeof safeHooks.onOpenSettings === 'function') safeHooks.onOpenSettings();
        return;
      }

      const goBtn = target.closest('[data-notif-go]');
      if (goBtn) {
        const tab = (goBtn.dataset && goBtn.dataset.notifGo) || (typeof goBtn.getAttribute === 'function' ? goBtn.getAttribute('data-notif-go') : '');
        if (typeof safeHooks.onClose === 'function') safeHooks.onClose();
        if (tab && typeof safeHooks.onGo === 'function') safeHooks.onGo(tab);
      }
    };

    return model;
  }

  UI.notifications = {
    buildModel,
    updateBadge,
    renderPopover
  };
})();

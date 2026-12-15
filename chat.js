(function () {
  'use strict';

  const $ = s => document.querySelector(s);
  const esc = value => window.UI?.esc
    ? window.UI.esc(value)
    : String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  const money = value => Number.isFinite(value)
    ? (window.UI?.money ? window.UI.money(value) : value + 'đ')
    : 'Chưa xác định';

  const REASON_MESSAGES = {
    NO_VALID_MENU: 'Không có thực đơn đáp ứng điều kiện món và bộ lọc hiện tại.',
    NO_KNOWN_SUPPLY: 'Chưa có nguồn bán đủ nguyên liệu trong danh mục cửa hàng.',
    SHELF_LIFE: 'Không đáp ứng hạn dùng nguyên liệu cho các ngày cần nấu.',
    BUDGET: 'Ngân sách dự kiến không đủ cho giỏ mua 3 ngày đầu. Hãy tăng ngân sách hoặc giảm số ngày.',
    MIXED_CONSTRAINTS: 'Các điều kiện món, nguồn mua và ngân sách chưa đồng thời đáp ứng.',
    LOCATION_DATA: 'Cần xác nhận lại địa chỉ nơi ở hợp lệ để tìm cửa hàng.'
  };

  const ACTION_TARGET_TAB = {
    propose_plan_setup: 'setup',
    prefill_plan_setup: 'setup',
    suggest_cycle: 'menu',
    menu_modify: 'menu',
    mark_cooked: 'menu',
    confirm_and_purchase: 'shopping',
    inventory_add: 'fridge',
    inventory_remove: 'fridge',
    set_weekly_goal: 'overview'
  };

  const RESULT_TAB_BY_ACTION = {
    propose_plan_setup: ['menu', 'Xem thực đơn'],
    prefill_plan_setup: ['setup', 'Mở Thiết lập kế hoạch'],
    suggest_cycle: ['menu', 'Xem thực đơn'],
    menu_modify: ['menu', 'Xem thực đơn'],
    mark_cooked: ['menu', 'Xem thực đơn'],
    confirm_and_purchase: ['history', 'Xem lịch sử chi tiêu'],
    inventory_add: ['fridge', 'Mở tủ lạnh'],
    inventory_remove: ['fridge', 'Mở tủ lạnh'],
    set_weekly_goal: ['overview', 'Xem tổng quan']
  };

  const CHAT_LOGO_SVG = '<svg class="chat-logo-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><rect class="logo-bg" width="64" height="64" rx="16"/><path class="logo-bubble" d="M18.3 40.3L15.5 49L25.4 46.3A18 18 0 1 0 18.3 40.3Z"/><path class="logo-hat" d="M27.5 35V33.2C24.5 33.2 22.5 31.2 22.5 28.5C22.5 26 24.3 24.1 26.8 23.9C27.6 21.1 30.1 19.2 33 19.2C35.9 19.2 38.4 21.1 39.2 23.9C41.7 24.1 43.5 26 43.5 28.5C43.5 31.2 41.5 33.2 38.5 33.2V35H27.5Z"/><rect class="logo-hat" x="27.5" y="37.2" width="11" height="2.8" rx="1.4"/></svg>';

  const ICONS = {
    expand: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>',
    collapse: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>',
    check: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
    clock: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2"/></svg>',
    copy: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    calendar: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    fridge: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M5 10h14M9 6v2M9 14v3"/></svg>',
    sparkles: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.9 4.8L18.7 9.7l-4.8 1.9L12 16.4l-1.9-4.8-4.8-1.9 4.8-1.9L12 3ZM5 17l.9 2.1L8 20l-2.1.9L5 23l-.9-2.1L2 20l2.1-.9L5 17Z"/></svg>',
    wallet: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z"/><path d="M16 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v2"/><circle cx="16.5" cy="13.5" r="1"/></svg>',
    utensils: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
    target: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
    arrowRight: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>'
  };

  const ACTION_CARD_META = {
    propose_plan_setup: ['Bản nháp Kế hoạch ăn uống', 'calendar'],
    prefill_plan_setup: ['Điền sẵn Thiết lập kế hoạch', 'calendar'],
    suggest_cycle: ['Đề xuất Đợt đi chợ', 'sparkles'],
    menu_modify: ['Cập nhật Thực đơn', 'utensils'],
    confirm_and_purchase: ['Ghi nhận Đi chợ', 'wallet'],
    inventory_add: ['Cập nhật Tủ lạnh', 'fridge'],
    inventory_remove: ['Cập nhật Tủ lạnh', 'fridge'],
    mark_cooked: ['Nhật ký Nấu ăn', 'utensils'],
    set_weekly_goal: ['Mục tiêu Tự nấu', 'target'],
    navigate_tab: ['Điều hướng nhanh', 'arrowRight']
  };

  const TAB_EXTRA_CHIPS = {
    overview: ['Tuần này mình nấu được mấy bữa rồi?'],
    explore: ['Gợi ý 3 món sinh viên dưới 25k dễ nấu'],
    setup: ['Gợi ý 2 món rẻ dễ nấu rồi điền vào kế hoạch'],
    menu: ['Đổi bữa tối hôm nay sang món trứng', 'Món nào nấu dưới 15 phút?'],
    fridge: ['Món nào dùng hết rau sắp hết hạn?', 'Thêm 10 quả trứng gà vào tủ lạnh'],
    shopping: ['Kiểm tra giỏ đi chợ đợt 3 ngày tới'],
    budget: ['Ngân sách đợt này còn dư bao nhiêu?'],
    history: ['Tổng kết chi tiêu các đợt đi chợ gần đây']
  };

  const NUTRITION_LABELS = {
    0: 'Tiêu chuẩn',
    1: 'Khẩu phần lớn hơn khoảng 25%',
    2: 'Khẩu phần lớn hơn khoảng 50%'
  };

  let currentQuota = null;
  let currentAi = { configured: false, provider: 'gemini', model: '' };
  let currentMessages = [];
  let pending = false;

  const cardJobs = new Map();
  const cardErrors = new Map();
  const busyCards = new Set();

  function cardKey(messageId, actionIndex) {
    return `${messageId}:${actionIndex}`;
  }

  function disposeCardMonitor(key) {
    const entry = cardJobs.get(key);
    if (entry?.monitor) {
      try { entry.monitor.dispose(); } catch {}
      entry.monitor = null;
    }
  }

  function dishNameById(id) {
    const numId = Number(id);
    return window.Demo?.dish?.(numId)?.name
      || window.SetupService?.dish?.(numId)?.name
      || `Món #${numId}`;
  }

  function slotLabel(slot, meals) {
    const s = Number(slot);
    if (Number(meals) === 2) {
      return ['Trưa', 'Tối'][s] || `Bữa ${s + 1}`;
    }
    return ['Sáng', 'Trưa', 'Tối'][s] || `Bữa ${s + 1}`;
  }

  function cardHeaderHtml(actionType, pillHtml) {
    const [label, iconKey] = ACTION_CARD_META[actionType] || ['Thao tác nhanh', 'sparkles'];
    const svg = ICONS[iconKey] || ICONS.sparkles;
    return `<div class="chat-card-head">
      <span class="chat-card-type"><span class="chat-card-type-icon" aria-hidden="true">${svg}</span>${esc(label)}</span>
      ${pillHtml || ''}
    </div>`;
  }

  function formatMessageHtml(raw) {
    const escaped = esc(raw).replace(/\u0000/g, '');
    const lines = escaped.split(/\r?\n/);
    const blocks = [];
    let listState = null;
    let inCodeFence = false;
    let codeLines = [];

    const inlineFmt = s => {
      const codeSpans = [];
      let out = s.replace(/`([^`\n]+)`/g, (_, code) => {
        const idx = codeSpans.push(`<code class="chat-md-code">${code}</code>`) - 1;
        return `\u0000C${idx}\u0000`;
      });
      out = out.replace(/\*\*([^\n]+?)\*\*/g, '<strong>$1</strong>');
      out = out.replace(/(^|[^*])\*([^\s*][^*\n]*?)\*(?!\*)/g, '$1<em>$2</em>');
      return out.replace(/\u0000C(\d+)\u0000/g, (_, idx) => codeSpans[Number(idx)] || '');
    };

    function parseListLine(line) {
      const m = line.match(/^([ \t]*)(.*)$/);
      const indent = m ? m[1].replace(/\t/g, '  ').length : 0;
      const trimmed = (m ? m[2] : line).trim();
      if (!trimmed) return null;
      const ul = trimmed.match(/^[-*•+]\s+(.+)$/);
      if (ul) return { kind: 'ul', text: ul[1], indent, num: null };
      const ol = trimmed.match(/^(\d+)[.)]\s+(.+)$/);
      if (ol) return { kind: 'ol', text: ol[2], indent, num: Number(ol[1]) };
      return null;
    }

    function flushList() {
      if (!listState || !listState.items.length) {
        listState = null;
        return;
      }
      const tag = listState.kind === 'ol' ? 'ol' : 'ul';
      const startAttr = tag === 'ol' && Number.isInteger(listState.startNum) && listState.startNum > 1
        ? ` start="${listState.startNum}"`
        : '';
      const itemsHtml = listState.items.map(item => {
        let subHtml = '';
        if (item.subItems.length) {
          const subTag = item.subKind === 'ol' ? 'ol' : 'ul';
          subHtml = `<${subTag} class="chat-md-sublist">${item.subItems.map(sub => `<li>${inlineFmt(sub)}</li>`).join('')}</${subTag}>`;
        }
        return `<li>${inlineFmt(item.text)}${subHtml}</li>`;
      }).join('');
      blocks.push(`<${tag} class="chat-md-list"${startAttr}>${itemsHtml}</${tag}>`);
      listState = null;
    }

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const trimmed = line.trim();

      if (trimmed.startsWith('```')) {
        flushList();
        if (inCodeFence) {
          blocks.push(`<pre class="chat-md-pre"><code>${codeLines.join('\n')}</code></pre>`);
          inCodeFence = false;
          codeLines = [];
        } else {
          inCodeFence = true;
          codeLines = [];
        }
        continue;
      }

      if (inCodeFence) {
        codeLines.push(line);
        continue;
      }

      if (!trimmed) {
        if (listState) {
          let nextNonEmpty = '';
          for (let j = i + 1; j < lines.length; j += 1) {
            if (lines[j].trim()) {
              nextNonEmpty = lines[j];
              break;
            }
          }
          const nextList = nextNonEmpty ? parseListLine(nextNonEmpty) : null;
          const keepList = nextList && (nextList.indent >= 2 || nextList.kind === listState.kind);
          if (!keepList) flushList();
        }
        continue;
      }

      if (/^(?:---+|\*\*\*+)$/.test(trimmed)) {
        flushList();
        blocks.push('<hr class="chat-md-divider">');
        continue;
      }

      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        flushList();
        const cls = headingMatch[1].length <= 3 ? 'chat-md-heading' : 'chat-md-subheading';
        blocks.push(`<p class="${cls}"><strong>${inlineFmt(headingMatch[2])}</strong></p>`);
        continue;
      }

      const listItem = parseListLine(line);
      if (listItem) {
        if (listState && listItem.indent >= 2 && listState.items.length > 0) {
          const last = listState.items[listState.items.length - 1];
          if (!last.subKind) last.subKind = listItem.kind;
          last.subItems.push(listItem.text);
        } else {
          if (listState && listState.kind !== listItem.kind) flushList();
          if (!listState) {
            listState = {
              kind: listItem.kind,
              startNum: listItem.kind === 'ol' && listItem.num ? listItem.num : 1,
              items: []
            };
          }
          listState.items.push({ text: listItem.text, subKind: null, subItems: [] });
        }
        continue;
      }

      flushList();
      blocks.push(`<p>${inlineFmt(trimmed)}</p>`);
    }

    if (inCodeFence && codeLines.length) {
      blocks.push(`<pre class="chat-md-pre"><code>${codeLines.join('\n')}</code></pre>`);
    }
    flushList();
    return blocks.join('') || `<p>${escaped}</p>`;
  }

  function syncComposerState() {
    const input = $('#chat-input');
    const sendBtn = $('#chat-send-btn');
    const charCount = $('#chat-char-count');
    if (!input) return;

    const val = String(input.value ?? '');
    if (input.style && typeof input.scrollHeight === 'number' && input.scrollHeight > 0) {
      input.style.height = 'auto';
      input.style.height = `${Math.min(input.scrollHeight, 116)}px`;
    } else if (input.style && !val) {
      input.style.height = '';
    }

    const hasText = val.trim().length > 0;
    if (sendBtn && sendBtn.classList) {
      sendBtn.classList.toggle('is-idle', !hasText);
    }
    if (charCount) {
      const len = val.length;
      charCount.hidden = len < 380;
      charCount.textContent = `${len}/500`;
    }
  }

  function updateQuotaUI() {
    updateSuggestionsUI();
  }

  function updateScrollBtn() {
    const host = $('#chat-messages');
    const btn = $('#chat-scroll-bottom');
    if (!host || !btn) return;
    const clientH = Number(host.clientHeight) || 0;
    const away = clientH > 0 && (host.scrollHeight - host.scrollTop - clientH) > 80;
    btn.hidden = !away;
  }

  function updateSuggestionsUI() {
    const host = $('#chat-suggestions');
    if (!host) return;
    const hasPlan = Boolean(window.UI?.state?.hasPlan && !window.UI?.state?.completed);
    const activeTab = window.UI?.tab || 'overview';

    const baseChips = hasPlan
      ? ['Gợi ý thực đơn 3 ngày đợt này', 'Hôm nay đi chợ hết 48k', 'Tủ lạnh còn gì nấu nhanh?']
      : ['Lập kế hoạch 500k cho 7 ngày', 'Tủ lạnh có 6 trứng gà', 'Hôm nay ăn gì rẻ?'];

    const extraChips = (TAB_EXTRA_CHIPS[activeTab] || []).filter(label => !baseChips.includes(label));
    const rendered = [
      ...extraChips.map(label => `<button type="button" class="is-context-chip" data-chat="${esc(label)}">${esc(label)}</button>`),
      ...baseChips.map(label => `<button type="button" data-chat="${esc(label)}">${esc(label)}</button>`)
    ];
    host.innerHTML = rendered.join('');
  }

  function renderParamGrid(items) {
    const valid = items.filter(pair => Array.isArray(pair) && pair[0] && pair[1] != null && String(pair[1]).trim() !== '');
    if (!valid.length) return '';
    return `<div class="chat-param-grid">${valid.map(([k, v]) => `<div class="chat-param-item"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('')}</div>`;
  }

  function renderThreeDayWitness(job, planDays, planMeals = 3) {
    const witness = job?.result?.witness || job?.result || {};
    const menus = witness.dailyMenus || {};
    const maxDay = Math.min(Math.max(1, Number(planDays) || 3), 3);
    const rows = [];
    for (let d = 1; d <= maxDay; d++) {
      const daySlots = menus[String(d)] || menus[d];
      if (!Array.isArray(daySlots) || !daySlots.length) continue;
      const slotParts = [];
      daySlots.forEach((slot, sIdx) => {
        const ids = (Array.isArray(slot) ? slot : [slot]).filter(id => id != null && id !== '');
        if (ids.length) {
          slotParts.push(`${esc(slotLabel(sIdx, planMeals))}: ${ids.map(id => esc(dishNameById(id))).join(', ')}`);
        }
      });
      if (slotParts.length) {
        rows.push(`<li class="chat-day-row"><span class="chat-day-badge">Ngày ${esc(d)}</span><span>${slotParts.join(' · ')}</span></li>`);
      }
    }
    const costText = Number.isFinite(witness.estimated)
      ? `<div class="chat-preview-total"><span>Tổng dự chi cửa hàng (Đợt 1)</span><strong class="number">${esc(money(witness.estimated))}</strong></div>`
      : '';
    return `<div class="chat-card-menu-preview">
      ${rows.length ? `<ul class="chat-day-rows">${rows.join('')}</ul>` : ''}
      ${costText}
    </div>`;
  }

  function renderActionCard(item, idx, action, actionState) {
    if (!action || typeof action !== 'object') return '';
    const msgId = item.id;
    const key = cardKey(msgId, idx);
    const isBusy = busyCards.has(key);
    const errText = cardErrors.get(key) || '';
    const status = actionState?.status || 'pending';
    const p = action.params || {};

    if (status === 'applied') {
      const summary = actionState?.summary || action.summary || 'Đã thực hiện thao tác.';
      const nav = RESULT_TAB_BY_ACTION[action.type];
      const pillLabel = action.type === 'prefill_plan_setup' ? 'Đã điền sẵn biểu mẫu' : 'Đã áp dụng';
      let extraPreview = '';
      if (action.type === 'prefill_plan_setup') {
        const favNames = Array.isArray(p.favoriteNames) && p.favoriteNames.length
          ? p.favoriteNames.join(', ')
          : (Array.isArray(p.favorites) && p.favorites.length ? p.favorites.map(dishNameById).join(', ') : '');
        extraPreview = renderParamGrid([
          ['Ngân sách & Thời gian', `${money(p.budget)} · ${p.days || 7} ngày`],
          ['Số bữa mỗi ngày', `${p.meals || 3} bữa/ngày`],
          ...(favNames ? [['Món ưu tiên đã chọn', favNames]] : [])
        ]);
      }
      const showNavBtn = Boolean(nav && window.UI?.tab !== nav[0]);
      const actionBtns = action.type === 'prefill_plan_setup'
        ? (window.UI?.tab !== 'setup'
          ? `<div class="chat-card-actions"><button type="button" class="btn small" data-agent-action="open-setup" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}">${esc(nav ? nav[1] : 'Mở Thiết lập kế hoạch')}</button></div>`
          : '')
        : (showNavBtn ? `<div class="chat-card-actions"><button type="button" class="btn small" data-agent-nav="${esc(nav[0])}">${esc(nav[1])}</button></div>` : '');
      return `<div class="chat-action-card is-applied">
        ${cardHeaderHtml(action.type, `<span class="chat-card-pill ok">${ICONS.check} ${esc(pillLabel)}</span>`)}
        <div class="chat-card-body">
          <div class="chat-card-title">${esc(summary)}</div>
          ${extraPreview}
          ${actionBtns}
        </div>
      </div>`;
    }

    if (status === 'dismissed') {
      return `<div class="chat-action-card is-dismissed">
        ${cardHeaderHtml(action.type, '<span class="chat-card-pill muted">Đã bỏ qua</span>')}
        <div class="chat-card-body">
          <div class="chat-card-title">${esc(action.summary || '')}</div>
        </div>
      </div>`;
    }

    let metaHtml = '';
    let bodyHtml = '';
    let primaryBtnHtml = '';
    let secondaryBtnHtml = '';
    const dismissBtnHtml = `<button type="button" class="btn small subtle" data-agent-action="dismiss" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>Bỏ qua</button>`;

    if (action.type === 'propose_plan_setup') {
      const nutLabel = NUTRITION_LABELS[Number(p.nutritionLevel || 0)] || NUTRITION_LABELS[0];
      const prefText = Array.isArray(p.preferences) && p.preferences.includes('Ăn chay') ? 'Ăn chay' : 'Mặc định';
      const favCount = Array.isArray(p.favorites) ? p.favorites.length : 0;
      const fridgeCount = Array.isArray(p.fridge) ? p.fridge.length : 0;
      const extraSlotLabel = favCount
        ? ['Món ưu tiên', p.favorites.slice(0, 2).map(dishNameById).join(', ') + (favCount > 2 ? '…' : '')]
        : (fridgeCount ? ['Tận dụng tủ lạnh', `${fridgeCount} nguyên liệu sẵn có`] : ['Trạng thái', 'Chưa lưu vào kế hoạch']);

      metaHtml = renderParamGrid([
        ['Ngân sách & Thời gian', `${money(p.budget)} · ${p.days} ngày`],
        ['Số bữa & Khẩu phần', `${p.meals || 3} bữa/ngày · ${nutLabel}`],
        ['Chế độ ăn', prefText],
        extraSlotLabel
      ]);

      const verified = window.UI?.state?.location?.status === 'verified';
      if (!verified) {
        bodyHtml = `<p class="chat-card-meta warn-note">Cần xác nhận địa chỉ nơi ở để tìm cửa hàng cho 3 ngày đầu</p>`;
        primaryBtnHtml = `<button type="button" class="btn primary small" data-agent-action="confirm" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>Điền sẵn &amp; Chọn nơi ở</button>`;
      } else {
        secondaryBtnHtml = `<button type="button" class="btn small" data-agent-action="open-setup" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>Tự chỉnh ở Thiết lập</button>`;
        const jobEntry = cardJobs.get(key);
        if (jobEntry?.phase === 'searching') {
          bodyHtml = `<p class="chat-card-meta">Đang tìm thực đơn &amp; cửa hàng cho 3 ngày đầu…</p>`;
          primaryBtnHtml = `<button type="button" class="btn primary small" disabled>Đang tìm phương án…</button>`;
        } else if (jobEntry?.phase === 'feasible' && jobEntry.job) {
          bodyHtml = renderThreeDayWitness(jobEntry.job, p.days, p.meals || 3);
          primaryBtnHtml = `<button type="button" class="btn primary small" data-agent-action="apply-proposal" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>${isBusy ? 'Đang áp dụng…' : `Áp dụng kế hoạch ${esc(p.days)} ngày`}</button>`;
        } else {
          if (jobEntry?.phase === 'infeasible' && jobEntry.reasonText) {
            bodyHtml = `<p class="chat-card-error" role="alert">${esc(jobEntry.reasonText)}</p>`;
          }
          primaryBtnHtml = `<button type="button" class="btn primary small" data-agent-action="confirm" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>Tìm phương án 3 ngày đầu</button>`;
        }
      }
    } else if (action.type === 'prefill_plan_setup') {
      primaryBtnHtml = `<button type="button" class="btn primary small" data-agent-action="open-setup" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>Mở Thiết lập kế hoạch</button>`;
    } else if (action.type === 'suggest_cycle') {
      const start = p.cycleStart ?? 1;
      const end = p.cycleEnd ?? 3;
      metaHtml = renderParamGrid([
        ['Phạm vi đợt mua', `Ngày ${start}–${end}`],
        ['Kiểm tra tự động', 'Thực đơn & giỏ cửa hàng']
      ]);
      primaryBtnHtml = `<button type="button" class="btn primary small" data-agent-action="confirm" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>Mở đề xuất đợt 3 ngày</button>`;
    } else if (action.type === 'confirm_and_purchase') {
      const cf = window.UI?.state?.cycleFinance || {};
      const start = cf.start ?? p.cycleStart ?? 1;
      const end = cf.end ?? p.cycleEnd ?? 3;
      metaHtml = `<p class="chat-card-meta">Đợt Ngày ${esc(start)}–${esc(end)} · Dự chi giỏ: <span class="number">${esc(money(cf.estimated))}</span> · Thực chi: <strong class="number">${esc(money(p.actual))}</strong></p>`;
      primaryBtnHtml = `<button type="button" class="btn primary small" data-agent-action="confirm" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>${isBusy ? 'Đang ghi mua…' : 'Xác nhận ghi mua'}</button>`;
    } else if (action.type === 'inventory_add') {
      metaHtml = renderParamGrid([
        ['Nguyên liệu', p.name || p.key || '—'],
        ['Định lượng', `${p.qty ?? ''} ${p.unit || ''}`.trim()],
        ['Hạn bảo quản', `${p.life ?? 3} ngày`],
        ['Trạng thái', 'Chờ bạn xác nhận']
      ]);
      primaryBtnHtml = `<button type="button" class="btn primary small" data-agent-action="confirm" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>Thêm vào tủ lạnh</button>`;
    } else if (action.type === 'inventory_remove') {
      const isPartial = p.deductQty != null && String(p.deductQty).trim() !== '';
      metaHtml = renderParamGrid(
        isPartial
          ? [
              ['Nguyên liệu', p.name || 'Lô tồn kho'],
              ['Lượng trừ đi', `${p.deductQty} ${p.unit || ''}`.trim()],
              ['Còn lại trong tủ', `${p.remainingQty ?? ''} ${p.unit || ''}`.trim()]
            ]
          : [
              ['Nguyên liệu', p.name || 'Lô tồn kho'],
              ['Khối lượng lô', `${p.qty ?? ''} ${p.unit || ''}`.trim() || '—']
            ]
      );
      primaryBtnHtml = `<button type="button" class="btn primary small" data-agent-action="confirm" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>${isPartial ? 'Cập nhật tủ lạnh' : 'Xóa khỏi tủ lạnh'}</button>`;
    } else if (action.type === 'mark_cooked') {
      primaryBtnHtml = `<button type="button" class="btn primary small" data-agent-action="confirm" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>Xác nhận đã nấu</button>`;
    } else if (action.type === 'navigate_tab') {
      primaryBtnHtml = `<button type="button" class="btn small" data-agent-nav="${esc(p.tab || 'overview')}">${esc(action.summary || 'Mở mục')}</button>`;
    } else {
      primaryBtnHtml = `<button type="button" class="btn primary small" data-agent-action="confirm" data-msg-id="${esc(msgId)}" data-action-idx="${esc(idx)}" ${isBusy ? 'disabled' : ''}>Thực hiện</button>`;
    }

    const pendingPill = action.requiresConfirmation
      ? `<span class="chat-card-pill pending">${ICONS.clock} Chờ xác nhận</span>`
      : '';

    return `<div class="chat-action-card">
      ${cardHeaderHtml(action.type, pendingPill)}
      <div class="chat-card-body">
        <div class="chat-card-title">${esc(action.summary || '')}</div>
        ${metaHtml}
        ${bodyHtml}
        ${errText ? `<p class="chat-card-error" role="alert">${esc(errText)}</p>` : ''}
        <div class="chat-card-actions">${primaryBtnHtml}${secondaryBtnHtml}${action.requiresConfirmation ? dismissBtnHtml : ''}</div>
      </div>
    </div>`;
  }

  function renderWelcomeHero() {
    return `<div class="chat-welcome">
      <span class="chat-welcome-emblem" aria-hidden="true">${CHAT_LOGO_SVG}</span>
      <div class="chat-welcome-copy">
        <span class="chat-welcome-title">Chào bạn, Bếp sẵn sàng hỗ trợ!</span>
        <p>Hỏi cách nấu món ngon, kiểm tra tủ lạnh &amp; ngân sách, hoặc nhờ Bếp lập kế hoạch và điền sẵn thông tin giúp bạn.</p>
      </div>
      <div class="chat-starter-grid">
        <button type="button" class="chat-starter-card" data-chat="Lập kế hoạch 500k cho 7 ngày với chế độ ăn mặc định">
          <span class="chat-starter-icon" aria-hidden="true">${ICONS.calendar}</span>
          <strong>Lập kế hoạch 7 ngày</strong>
          <span>Gợi ý thực đơn &amp; giỏ mua vừa ngân sách</span>
        </button>
        <button type="button" class="chat-starter-card" data-chat="Tủ lạnh còn gì nấu nhanh trong 15 phút?">
          <span class="chat-starter-icon" aria-hidden="true">${ICONS.fridge}</span>
          <strong>Nấu nhanh từ tủ lạnh</strong>
          <span>Tận dụng nguyên liệu sắp đến hạn dùng</span>
        </button>
        <button type="button" class="chat-starter-card" data-chat="Gợi ý thực đơn 3 ngày đợt này">
          <span class="chat-starter-icon" aria-hidden="true">${ICONS.sparkles}</span>
          <strong>Đề xuất đợt 3 ngày</strong>
          <span>Tìm phương án thực đơn &amp; cửa hàng</span>
        </button>
        <button type="button" class="chat-starter-card" data-chat="Ngân sách đợt này còn dư bao nhiêu?">
          <span class="chat-starter-icon" aria-hidden="true">${ICONS.wallet}</span>
          <strong>Theo dõi ngân sách</strong>
          <span>Kiểm tra số dư &amp; định mức chi mỗi ngày</span>
        </button>
      </div>
    </div>`;
  }

  function render(messages) {
    const container = $('#chat-messages');
    if (!container) return;
    if (Array.isArray(messages)) currentMessages = messages;

    const rows = [];
    if (!currentMessages.length) {
      rows.push(renderWelcomeHero());
    } else {
      currentMessages.forEach((item, msgIdx) => {
        const isUser = item.role === 'user';
        if (isUser) {
          rows.push(`<div class="message-row user"><div class="message user">${esc(item.content)}</div></div>`);
        } else {
          rows.push(`<div class="message-row assistant">
            <span class="message-avatar" aria-hidden="true">${CHAT_LOGO_SVG}</span>
            <div class="message-content-col">
              <div class="message assistant">${formatMessageHtml(item.content)}</div>
              <div class="message-tools">
                <button type="button" class="chat-copy-btn" data-copy-idx="${esc(msgIdx)}" aria-label="Sao chép câu trả lời">${ICONS.copy}<span>Sao chép</span></button>
              </div>
            </div>
          </div>`);
        }
        if (!isUser && item.meta && typeof item.meta === 'object') {
          const actions = Array.isArray(item.meta.actions) ? item.meta.actions : [];
          const states = item.meta.actionStates && typeof item.meta.actionStates === 'object'
            ? item.meta.actionStates
            : {};
          actions.forEach((act, idx) => {
            const cardHtml = renderActionCard(item, idx, act, states[String(idx)]);
            if (cardHtml) rows.push(cardHtml);
          });
        }
      });
    }

    if (pending) {
      rows.push(`<div class="message-row assistant">
        <span class="message-avatar" aria-hidden="true">${CHAT_LOGO_SVG}</span>
        <div class="chat-typing" role="status">
          <span class="chat-typing-dots" aria-hidden="true">
            <span class="chat-typing-dot"></span>
            <span class="chat-typing-dot"></span>
            <span class="chat-typing-dot"></span>
          </span>
          <span>Bếp đang chuẩn bị câu trả lời…</span>
        </div>
      </div>`);
    }

    container.innerHTML = rows.join('');
    container.scrollTop = container.scrollHeight;
    updateScrollBtn();
  }

  async function copyAssistantMessage(msgIdx, btnEl) {
    const target = currentMessages[Number(msgIdx)];
    if (!target || !target.content) return;
    const rawText = String(target.content);
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(rawText);
        copied = true;
      }
    } catch {}
    if (!copied && typeof document.execCommand === 'function') {
      try {
        const tmp = document.createElement('textarea');
        tmp.value = rawText;
        tmp.setAttribute('readonly', '');
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body?.appendChild?.(tmp);
        tmp.select?.();
        copied = Boolean(document.execCommand('copy'));
        tmp.remove?.();
      } catch {}
    }
    if (btnEl) {
      btnEl.classList?.add('is-copied');
      btnEl.innerHTML = `${ICONS.check}<span>Đã chép</span>`;
      setTimeout(() => {
        if (!btnEl.isConnected && btnEl.isConnected !== undefined) return;
        btnEl.classList?.remove('is-copied');
        btnEl.innerHTML = `${ICONS.copy}<span>Sao chép</span>`;
      }, 1600);
    }
  }

  async function markActionStatus(messageId, actionIndex, status, summary = '') {
    const idNum = Number(messageId);
    const idxNum = Number(actionIndex);
    const cleanSummary = String(summary || '').slice(0, 300);

    const msg = currentMessages.find(m => Number(m.id) === idNum);
    if (msg) {
      if (!msg.meta || typeof msg.meta !== 'object') msg.meta = {};
      if (!msg.meta.actionStates || typeof msg.meta.actionStates !== 'object') msg.meta.actionStates = {};
      msg.meta.actionStates[String(idxNum)] = { status, summary: cleanSummary };
    }

    if (Number.isInteger(idNum) && idNum > 0) {
      try {
        await AppApi.request('/api/agent/action-status', 'POST', {
          messageId: idNum,
          actionIndex: idxNum,
          status,
          summary: cleanSummary
        });
      } catch {
        /* Local state updated; status sync can recover on next refresh. */
      }
    }
    render(currentMessages);
  }

  function resolveActionTargetTab(action) {
    if (!action || typeof action !== 'object') return null;
    if (action.type === 'navigate_tab') {
      return action.params?.tab || null;
    }
    return ACTION_TARGET_TAB[action.type] || null;
  }

  async function ensureActionTab(action, { prefillSetup = false } = {}) {
    if (!action || !window.UI) return;
    const p = action.params || {};
    const targetTab = resolveActionTargetTab(action);
    if (!targetTab) return;
    if (targetTab === 'fridge' && window.UI.state?.hasFridge === false) return;

    if (targetTab === 'setup' && prefillSetup && window.UI.setupExtra?.applyAgentDraft) {
      await window.UI.setupExtra.applyAgentDraft(p);
      if (window.UI.tab !== 'setup' && typeof window.UI.go === 'function') {
        window.UI.go('setup', true);
      }
      updateSuggestionsUI();
      return;
    }

    if (window.UI.tab !== targetTab && typeof window.UI.go === 'function') {
      window.UI.go(targetTab, true);
      updateSuggestionsUI();
    }
  }

  async function executeImmediateAction(messageId, idx, action) {
    const p = action.params || {};
    const key = cardKey(messageId, idx);
    cardErrors.delete(key);
    try {
      if (action.type === 'navigate_tab') {
        if (p.tab) {
          window.UI.go(p.tab, true);
          updateSuggestionsUI();
        }
        const msg = currentMessages.find(m => Number(m.id) === Number(messageId));
        if (msg) {
          if (!msg.meta || typeof msg.meta !== 'object') msg.meta = {};
          if (!msg.meta.actionStates || typeof msg.meta.actionStates !== 'object') msg.meta.actionStates = {};
          msg.meta.actionStates[String(idx)] = { status: 'applied', summary: String(action.summary || '').slice(0, 300) };
        }
        render(currentMessages);
        return;
      }
      if (action.type === 'prefill_plan_setup') {
        await ensureActionTab(action, { prefillSetup: true });
        const msg = currentMessages.find(m => Number(m.id) === Number(messageId));
        if (msg) {
          if (!msg.meta || typeof msg.meta !== 'object') msg.meta = {};
          if (!msg.meta.actionStates || typeof msg.meta.actionStates !== 'object') msg.meta.actionStates = {};
          msg.meta.actionStates[String(idx)] = { status: 'applied', summary: String(action.summary || '').slice(0, 300) };
        }
        render(currentMessages);
        return;
      }
      if (action.type === 'set_weekly_goal') {
        await ensureActionTab(action);
        await window.UI.command('save_overview_goal', { target: Number(p.target) });
      } else if (action.type === 'menu_modify') {
        const cmdMap = { replace: 'menu_replace', add: 'menu_add', remove: 'menu_remove' };
        const cmd = cmdMap[p.op];
        if (!cmd) throw Error('Thao tác thực đơn không hợp lệ.');
        await ensureActionTab(action);
        const payload = {
          day: Number(p.day),
          slot: Number(p.slot),
          dish_id: Number(p.dishId),
          ...(p.op === 'replace' ? { old_id: p.oldDishId != null ? Number(p.oldDishId) : null } : {})
        };
        if (window.SuggestionUI?.isExact?.(window.UI.state) && typeof window.SuggestionUI.editMenu === 'function') {
          await window.SuggestionUI.editMenu(cmd, payload);
        } else {
          await window.UI.command(cmd, payload);
        }
      }
      await markActionStatus(messageId, idx, 'applied', action.summary || '');
    } catch (error) {
      const msg = error?.status === 409
        ? `Dữ liệu đã thay đổi (409): ${error.message || 'Vui lòng kiểm tra lại thực đơn.'}`
        : (error?.message || 'Không thể tự động áp dụng thao tác.');
      cardErrors.set(key, msg);
      render(currentMessages);
    }
  }

  function handleProposalJobUpdate(key, job, S) {
    if (!job) return;
    if (job.status === 'feasible') {
      disposeCardMonitor(key);
      cardJobs.set(key, { phase: 'feasible', job, reasonText: '', monitor: null });
      render(currentMessages);
      return;
    }
    if (['starting', 'running'].includes(job.status)) {
      const existing = cardJobs.get(key);
      let monitor = existing?.monitor || null;
      if (!monitor) {
        monitor = S.createMonitor({
          onJob(nextJob) {
            handleProposalJobUpdate(key, nextJob, S);
          },
          onError(err) {
            disposeCardMonitor(key);
            cardJobs.delete(key);
            cardErrors.set(key, err?.message || 'Gián đoạn khi kiểm tra phương án 3 ngày đầu.');
            render(currentMessages);
          }
        });
        monitor.follow(job.jobId);
      }
      cardJobs.set(key, { phase: 'searching', job, reasonText: '', monitor });
      render(currentMessages);
      return;
    }

    disposeCardMonitor(key);
    const code = job.reasonCode || job.reason || job.reason_code || job.result?.reason || '';
    cardJobs.set(key, {
      phase: 'infeasible',
      job,
      reasonText: REASON_MESSAGES[code] || 'Không tìm được phương án phù hợp với ngân sách và điều kiện hiện tại.',
      monitor: null
    });
    render(currentMessages);
  }

  async function handleCardConfirm(messageId, actionIndex, mode = 'confirm') {
    const msg = currentMessages.find(m => Number(m.id) === Number(messageId));
    const action = msg?.meta?.actions?.[actionIndex];
    if (!action) return;

    const key = cardKey(messageId, actionIndex);
    if (busyCards.has(key)) return;
    busyCards.add(key);
    cardErrors.delete(key);
    render(currentMessages);

    const p = action.params || {};
    try {
      if (mode === 'open-setup') {
        await ensureActionTab(action, { prefillSetup: true });
        disposeCardMonitor(key);
        cardJobs.delete(key);
        if (action.requiresConfirmation) {
          await markActionStatus(messageId, actionIndex, 'applied', action.summary || 'Đã điền sẵn biểu mẫu thiết lập');
        }
        return;
      }

      if (mode === 'apply-proposal') {
        const S = window.SuggestionService;
        const entry = cardJobs.get(key);
        const job = entry?.job;
        if (!S || !job) throw Error('Chưa có phương án khả thi để áp dụng.');
        await ensureActionTab(action);
        const applyReq = S.makeApplyRequest({
          version: window.UI.state.version,
          mode: p.mode || 'new',
          ...(p.mode === 'edit' ? { planId: window.UI.state.planId } : {}),
          proposalId: job.jobId,
          proposalRevision: job.revision,
          location: {
            intent: 'reuse',
            inputAddress: window.UI.state.location?.rawAddress || ''
          }
        });
        const result = await S.sendApply(applyReq);
        if (window.UI.setupExtra?.showSaved && result?.receipt) {
          await window.UI.setupExtra.showSaved(result);
        } else if (window.UI.setupExtra?.publishState) {
          await window.UI.setupExtra.publishState(result.state);
          window.UI.render?.();
        } else {
          window.UI.state = result.state;
          window.UI.render?.();
        }
        disposeCardMonitor(key);
        cardJobs.delete(key);
        await markActionStatus(messageId, actionIndex, 'applied', action.summary || `Đã áp dụng kế hoạch ${p.days} ngày`);
        await refreshStatus({ skipMessages: true }).catch(() => {});
        return;
      }

      if (action.type === 'propose_plan_setup') {
        if (window.UI.state?.location?.status !== 'verified') {
          await ensureActionTab(action, { prefillSetup: true });
          await markActionStatus(messageId, actionIndex, 'applied', action.summary || 'Đã điền sẵn biểu mẫu thiết lập');
          return;
        }
        await ensureActionTab(action, { prefillSetup: window.UI.tab !== 'setup' });
        const S = window.SuggestionService;
        if (!S) throw Error('Chưa tải được dịch vụ đề xuất.');
        disposeCardMonitor(key);
        cardJobs.set(key, { phase: 'searching', job: null, reasonText: '', monitor: null });
        render(currentMessages);

        const startReq = S.makeStartRequest({
          version: window.UI.state.version,
          intent: p.mode === 'edit' ? 'setup-edit' : 'setup-new',
          ...(p.mode === 'edit' ? { planId: window.UI.state.planId } : {}),
          draft: {
            budget: p.budget,
            days: p.days,
            meals: p.meals,
            nutritionLevel: p.nutritionLevel ?? 0,
            preferences: Array.isArray(p.preferences) && p.preferences.includes('Ăn chay') ? ['Ăn chay'] : [],
            allergies: p.allergies || [],
            allergyNotes: [],
            favorites: p.favorites || [],
            fridge: p.fridge || []
          },
          location: {
            intent: 'reuse',
            inputAddress: window.UI.state.location.rawAddress || ''
          }
        });
        const job = await S.start(startReq);
        handleProposalJobUpdate(key, job, S);
        return;
      }

      if (action.type === 'suggest_cycle') {
        await ensureActionTab(action);
        await window.SuggestionUI.openCycle({ intent: 'cycle-auto' });
        await markActionStatus(messageId, actionIndex, 'applied', action.summary || 'Đã mở đề xuất đợt 3 ngày');
        await refreshStatus({ skipMessages: true }).catch(() => {});
        return;
      }

      if (action.type === 'confirm_and_purchase') {
        await ensureActionTab(action);
        if (window.SuggestionUI?.isExact?.(window.UI.state)) {
          const v = window.UI.state.cycleFinance || {};
          if (v.status !== 'ready') {
            throw Error('Giỏ mua đợt này chưa sẵn sàng. Hãy tìm phương án cho đợt 3 ngày trước.');
          }
          if (!v.confirmed) {
            await window.UI.command('confirm_cycle', { basketVersion: v.basketVersion });
          }
          const v2 = window.UI.state.cycleFinance || v;
          const offerPacks = Object.fromEntries((v2.lines || []).map(l => [l.lineId, l.packCount]));
          await window.UI.command('purchase_cycle', {
            basketVersion: v2.basketVersion,
            actual: Number(p.actual),
            offerPacks
          });
        } else {
          const v = window.UI.state.cycleFinance || {};
          if (!v.confirmed) {
            await window.UI.command('confirm_cycle', {});
          }
          const v2 = window.UI.state.cycleFinance || v;
          const quantities = Object.fromEntries((v2.rows || []).map(r => [r.key, Number(r.bought ?? r.buy ?? 0)]));
          await window.UI.command('purchase_cycle', {
            actual: Number(p.actual),
            quantities
          });
        }
        await markActionStatus(messageId, actionIndex, 'applied', action.summary || 'Đã xác nhận và ghi mua');
        await refreshStatus({ skipMessages: true }).catch(() => {});
        return;
      }

      if (action.type === 'inventory_add') {
        await ensureActionTab(action);
        await window.UI.command('inventory_add', {
          key: String(p.key),
          qty: String(p.qty),
          life: Number(p.life)
        });
        await markActionStatus(messageId, actionIndex, 'applied', action.summary || '');
        return;
      }

      if (action.type === 'inventory_remove') {
        await ensureActionTab(action);
        const removePayload = { id: p.lotId ?? p.id };
        if (p.deductQty != null && String(p.deductQty).trim() !== '') {
          removePayload.qty = String(p.deductQty);
        }
        await window.UI.command('inventory_remove', removePayload);
        await markActionStatus(messageId, actionIndex, 'applied', action.summary || '');
        return;
      }

      if (action.type === 'mark_cooked') {
        await ensureActionTab(action);
        const items = Array.isArray(p.items) ? p.items : [];
        if (items.length === 1 && p.rating != null) {
          await window.UI.command('mark_dish_cooked', {
            day: Number(items[0].day),
            slot: Number(items[0].slot),
            dishId: Number(items[0].dishId),
            cooked: true,
            rating: Number(p.rating)
          });
        } else {
          await window.UI.command('batch_mark_dishes_cooked', {
            items: items.map(it => ({
              day: Number(it.day),
              slot: Number(it.slot),
              dishId: Number(it.dishId)
            }))
          });
        }
        await markActionStatus(messageId, actionIndex, 'applied', action.summary || '');
        return;
      }

      if (!action.requiresConfirmation) {
        await executeImmediateAction(messageId, actionIndex, action);
      }
    } catch (error) {
      if (error?.status === 409 || error?.code === 'STATE_CONFLICT' || error?.code === 'SUGGESTION_STALE') {
        try {
          const fresh = await AppApi.request('/api/state');
          if (fresh && typeof fresh === 'object') window.UI.state = fresh;
        } catch {}
        cardErrors.set(
          key,
          `Xung đột dữ liệu (409): ${error.message || 'Trạng thái đã thay đổi, vui lòng kiểm tra lại trước khi xác nhận.'}`
        );
      } else {
        cardErrors.set(key, error?.message || 'Không thể thực hiện thao tác.');
      }
    } finally {
      busyCards.delete(key);
      render(currentMessages);
    }
  }

  async function refreshStatus(opts = {}) {
    const data = await AppApi.request('/api/agent/status');
    if (data?.quota) currentQuota = data.quota;
    if (data?.ai) currentAi = data.ai;
    updateQuotaUI();
    if (!opts.skipMessages && Array.isArray(data?.messages)) {
      render(data.messages);
    }
    return data;
  }

  function open(value) {
    const panel = $('#chat-panel');
    if (!panel) return;
    panel.hidden = !value;
    $('#chat-toggle')?.setAttribute('aria-expanded', String(Boolean(value)));
    if (value) {
      updateSuggestionsUI();
      $('#chat-input')?.focus?.();
      if (window.UI?.loaded) {
        void refreshStatus().catch(() => {});
      }
    }
  }

  async function send(message) {
    const clean = String(message ?? '').trim();
    if (!clean || pending || !window.UI?.loaded) return;
    pending = true;
    const input = $('#chat-input');
    const hadInputText = Boolean(input && String(input.value ?? '').trim() === clean);
    if (input) {
      input.value = '';
      syncComposerState();
    }
    const submitBtn = $('#chat-form')?.querySelector?.('button');
    if (submitBtn) submitBtn.disabled = true;
    const prevMessages = currentMessages.slice();
    currentMessages = [...prevMessages, { id: null, role: 'user', content: clean }];
    window.UI?.sound?.play?.('chatSend');
    render(currentMessages);

    let response = null;
    try {
      response = await AppApi.request('/api/agent/chat', 'POST', {
        message: clean,
        clientContext: {
          activeTab: window.UI.tab || 'overview',
          isGuest: Boolean(window.UI?.account?.isGuest)
        }
      });
      if (response?.quota) currentQuota = response.quota;
      updateQuotaUI();
      if (Array.isArray(response?.messages) && response.messages.length) {
        currentMessages = response.messages;
        window.UI?.sound?.play?.('chatReceive');
      } else if (response?.reply) {
        currentMessages = [
          ...prevMessages,
          { id: null, role: 'user', content: clean },
          {
            id: response.messageId ?? null,
            role: 'assistant',
            content: response.reply,
            meta: { actions: Array.isArray(response.actions) ? response.actions : [], actionStates: {} }
          }
        ];
        window.UI?.sound?.play?.('chatReceive');
      }
    } catch (error) {
      currentMessages = prevMessages;
      if (hadInputText && input && !input.value) {
        input.value = clean;
        syncComposerState();
      }
      window.UI.toast(error.message || 'Không thể gửi tin nhắn.');
    } finally {
      pending = false;
      if (submitBtn) submitBtn.disabled = false;
      render(currentMessages);
      input?.focus?.();
    }

    if (response && Array.isArray(response.actions)) {
      let navigatedForTurn = false;
      for (let i = 0; i < response.actions.length; i++) {
        const act = response.actions[i];
        if (!act) continue;
        if (act.requiresConfirmation === false) {
          await executeImmediateAction(response.messageId, i, act);
          if (resolveActionTargetTab(act)) navigatedForTurn = true;
        } else if (!navigatedForTurn && resolveActionTargetTab(act)) {
          await ensureActionTab(act, {
            prefillSetup: act.type === 'propose_plan_setup'
          });
          navigatedForTurn = true;
          render(currentMessages);
        }
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const toggleBtn = $('#chat-toggle');
    const closeBtn = $('#chat-close');
    const expandBtn = $('#chat-expand');
    const scrollBottomBtn = $('#chat-scroll-bottom');
    const form = $('#chat-form');
    const inputEl = $('#chat-input');
    const suggestionsEl = $('#chat-suggestions');
    const messagesEl = $('#chat-messages');

    if (suggestionsEl) {
      suggestionsEl.addEventListener('wheel', e => {
        const max = suggestionsEl.scrollWidth - suggestionsEl.clientWidth;
        if (max <= 0 || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? suggestionsEl.clientWidth : 1;
        const next = Math.max(0, Math.min(max, suggestionsEl.scrollLeft + e.deltaY * unit));
        if (next === suggestionsEl.scrollLeft) return;
        suggestionsEl.scrollLeft = next;
        e.preventDefault();
      }, { passive: false });
    }

    if (toggleBtn) toggleBtn.onclick = () => open($('#chat-panel').hidden);
    if (closeBtn) closeBtn.onclick = () => open(false);

    if (expandBtn) {
      expandBtn.onclick = () => {
        const panel = $('#chat-panel');
        if (!panel) return;
        const expanded = panel.classList.toggle('is-expanded');
        expandBtn.setAttribute('aria-pressed', String(expanded));
        expandBtn.setAttribute('aria-label', expanded ? 'Thu gọn khung chat' : 'Mở rộng khung chat');
        expandBtn.innerHTML = expanded ? ICONS.collapse : ICONS.expand;
      };
    }

    if (scrollBottomBtn) {
      scrollBottomBtn.onclick = () => {
        const host = $('#chat-messages');
        if (!host) return;
        if (typeof host.scrollTo === 'function') {
          host.scrollTo({ top: host.scrollHeight, behavior: 'smooth' });
        } else {
          host.scrollTop = host.scrollHeight;
        }
        updateScrollBtn();
      };
    }

    if (inputEl) {
      inputEl.addEventListener?.('input', syncComposerState);
      inputEl.addEventListener?.('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
          e.preventDefault?.();
          send(inputEl.value?.trim() || '');
        }
      });
      syncComposerState();
    }

    if (form) {
      form.onsubmit = e => {
        e.preventDefault();
        send($('#chat-input')?.value?.trim() || '');
      };
    }

    if (suggestionsEl) {
      suggestionsEl.onclick = e => {
        const chip = e.target.closest?.('[data-chat]');
        if (chip) return send(chip.dataset.chat);
      };
    }

    if (messagesEl) {
      messagesEl.addEventListener?.('scroll', updateScrollBtn);
      messagesEl.onclick = e => {
        const starterBtn = e.target.closest?.('[data-chat]');
        if (starterBtn) {
          return send(starterBtn.dataset.chat);
        }
        const copyBtn = e.target.closest?.('[data-copy-idx]');
        if (copyBtn) {
          return copyAssistantMessage(copyBtn.dataset.copyIdx, copyBtn);
        }
        const navBtn = e.target.closest?.('[data-agent-nav]');
        if (navBtn) {
          window.UI.go(navBtn.dataset.agentNav, true);
          updateSuggestionsUI();
          return;
        }
        const actBtn = e.target.closest?.('[data-agent-action]');
        if (!actBtn || actBtn.disabled) return;
        const msgId = Number(actBtn.dataset.msgId);
        const idx = Number(actBtn.dataset.actionIdx);
        const kind = actBtn.dataset.agentAction;
        if (kind === 'dismiss') {
          return markActionStatus(msgId, idx, 'dismissed', 'Đã bỏ qua');
        }
        if (kind === 'confirm' || kind === 'apply-proposal' || kind === 'open-setup') {
          return handleCardConfirm(msgId, idx, kind);
        }
      };
    }
  });

  document.addEventListener('click', e => {
    if (e.target?.closest?.('[data-tab]')) {
      setTimeout(() => {
        updateSuggestionsUI();
        if (!$('#chat-panel')?.hidden) render(currentMessages);
      }, 0);
    }
  });

  document.addEventListener('app-ready', async () => {
    try {
      await refreshStatus();
    } catch (error) {
      window.UI.toast(error.message);
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') open(false);
  });

  if (window.UI) {
    window.UI.chat = {
      refreshStatus,
      formatMessageHtml,
      render,
      send,
      open,
      getQuota: () => currentQuota,
      getAiInfo: () => currentAi
    };
  }
})();

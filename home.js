(() => {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  function setTextWithStrong(target, parts) {
    if (!target) return;
    const nodes = parts.map((part) => {
      if (typeof part === 'string') return document.createTextNode(part);
      const el = document.createElement(part.tag || 'strong');
      el.textContent = part.text;
      return el;
    });
    target.replaceChildren(...nodes);
  }

  function initTabGroup({
    container,
    tabSelector,
    panelSelector,
    keyAttr,
    panelAttr,
    orientation = 'horizontal',
    onChange,
  }) {
    if (!container) return null;
    const tabs = [...container.querySelectorAll(tabSelector)];
    const panels = panelSelector ? [...container.querySelectorAll(panelSelector)] : [];
    if (!tabs.length) return null;

    let activeIndex = Math.max(0, tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true'));

    const activate = (index, { moveFocus = false } = {}) => {
      const normalized = ((index % tabs.length) + tabs.length) % tabs.length;
      activeIndex = normalized;
      const activeKey = tabs[normalized].dataset[keyAttr];

      tabs.forEach((tab, idx) => {
        const selected = idx === normalized;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });

      panels.forEach((panel) => {
        const match = panel.dataset[panelAttr] === activeKey;
        panel.hidden = !match;
        if (match) {
          panel.tabIndex = 0;
        } else {
          panel.removeAttribute('tabindex');
        }
      });

      if (moveFocus) {
        tabs[normalized].focus();
      }

      if (typeof onChange === 'function') {
        onChange(activeKey, normalized, tabs[normalized]);
      }
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activate(index, { moveFocus: false }));
      tab.addEventListener('keydown', (event) => {
        const prevKeys = orientation === 'vertical' ? ['ArrowUp', 'ArrowLeft'] : ['ArrowLeft'];
        const nextKeys = orientation === 'vertical' ? ['ArrowDown', 'ArrowRight'] : ['ArrowRight'];

        if (nextKeys.includes(event.key)) {
          event.preventDefault();
          activate(index + 1, { moveFocus: true });
        } else if (prevKeys.includes(event.key)) {
          event.preventDefault();
          activate(index - 1, { moveFocus: true });
        } else if (event.key === 'Home') {
          event.preventDefault();
          activate(0, { moveFocus: true });
        } else if (event.key === 'End') {
          event.preventDefault();
          activate(tabs.length - 1, { moveFocus: true });
        }
      });
    });

    return {
      activate,
      getActiveIndex: () => activeIndex,
      count: tabs.length,
    };
  }

  function initOnboardingTour() {
    const section = document.getElementById('onboarding-tour');
    if (!section) return;

    const stepBadge = document.getElementById('onb-demo-step');
    const titleEl = document.getElementById('onb-demo-title');
    const textEl = document.getElementById('onb-demo-text');
    const prevBtn = document.getElementById('onb-demo-prev');
    const nextBtn = document.getElementById('onb-demo-next');

    const STAGES = [
      {
        step: 'Bước 1–2 / 9',
        title: 'Xác định nơi ở của bạn',
        text: 'Bếp chào tại Tổng quan rồi mời xác nhận địa chỉ OpenStreetMap; chọn gợi ý đúng khu vực để tự nhảy sang Bước 3.',
      },
      {
        step: 'Bước 3–4 / 9',
        title: 'Ngân sách, tủ lạnh & khẩu phần',
        text: 'Nếu ngân sách chưa đủ gói mua tối thiểu, Bếp tự quay lại Bước 3 gợi ý tăng quỹ hoặc giảm ngày — không thoát hướng dẫn.',
      },
      {
        step: 'Bước 5–6 / 9',
        title: 'Chế độ ăn, dị ứng & tủ lạnh',
        text: 'Lọc Ăn chay thuần chay hoặc dị ứng chính/phụ; nếu chọn Không có tủ lạnh, Bếp tự động bỏ qua Bước 6 để sang tìm phương án.',
      },
      {
        step: 'Bước 7–9 / 9',
        title: 'Tìm phương án, đổi món & lưu',
        text: 'Kiểm tra đủ 3 phần kết quả, đổi món từng ngày theo nhóm đạm nếu cần, rồi bấm Chấp nhận và lưu để nhận pháo hoa chúc mừng.',
      },
    ];

    const syncBubble = (index) => {
      const stage = STAGES[index] || STAGES[0];
      if (stepBadge) stepBadge.textContent = stage.step;
      if (titleEl) titleEl.textContent = stage.title;
      if (textEl) textEl.textContent = stage.text;
      if (prevBtn) prevBtn.disabled = index === 0;
      if (nextBtn) {
        nextBtn.textContent = index === STAGES.length - 1 ? 'Xem lại Chặng 1' : 'Chặng tiếp theo';
      }
    };

    const controller = initTabGroup({
      container: section,
      tabSelector: '.onb-stage-tab',
      panelSelector: '.onb-stage-panel',
      keyAttr: 'onbStage',
      panelAttr: 'onbPanel',
      orientation: 'horizontal',
      onChange: (_key, index) => syncBubble(index),
    });

    if (!controller) return;
    syncBubble(controller.getActiveIndex());

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        const idx = controller.getActiveIndex();
        if (idx > 0) controller.activate(idx - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const idx = controller.getActiveIndex();
        const nextIdx = idx < controller.count - 1 ? idx + 1 : 0;
        controller.activate(nextIdx);
      });
    }
  }

  function initDailyModes() {
    const section = document.getElementById('daily-modes');
    if (!section) return;

    const cycleChip = document.getElementById('mode-cycle-chip');
    const radiusChip = document.getElementById('mode-radius-chip');
    const menuDesc = document.getElementById('mode-menu-desc');
    const actionMeta = document.getElementById('mode-action-meta');
    const mealCost = document.getElementById('mode-meal-cost');
    const cycleBadge = document.getElementById('mode-cycle-badge');
    const remaining = document.getElementById('mode-remaining');
    const dailyAllowance = document.getElementById('mode-daily-allowance');
    const financeNote = document.getElementById('mode-finance-note');
    const pantryTitle = document.getElementById('mode-pantry-title');
    const pantryDesc = document.getElementById('mode-pantry-desc');
    const pantryList = document.getElementById('mode-pantry-list');

    const MODES = {
      with: {
        cycleChip: 'Đợt Ngày 1–3 · Nhóm Trứng gà',
        radiusChip: 'Xe cá nhân ≤ 5 km / chặng',
        menuParts: [
          'Hôm nay dùng chung nhóm ',
          { tag: 'strong', text: 'Trứng gà' },
          ' (Sáng: Bánh mì trứng ốp la · Trưa: Cơm trứng sốt cà chua · Tối: Canh cà chua trứng mây) để mua gọn gói, không dư lẻ thịt cá.',
        ],
        actionMeta: 'Trước khi ghi mua: bấm Đổi món cả ngày · Sau khi nấu: Đánh dấu Đã nấu & chấm 1–5 sao',
        mealCostParts: ['15.000đ ', { tag: 'small', text: '/ khẩu phần Cơm trứng sốt cà chua' }],
        cycleBadge: 'Cuốn chiếu 3 ngày',
        remainingParts: ['382.000', { tag: 'small', text: 'đ' }],
        dailyParts: ['54.570', { tag: 'small', text: 'đ' }],
        financeParts: [
          'Ghi ',
          { tag: 'strong', text: 'Thực chi' },
          ' duy nhất 1 lần khi xác nhận giỏ mua đợt này — khi đánh dấu Đã nấu từng ngày chỉ trừ nguyên liệu trong kho, không trừ tiền lần hai.',
        ],
        pantryTitle: 'Tủ lạnh trừ kho trước, mua gói sau',
        pantryDesc: 'Tồn kho trừ theo thứ tự hết hạn trước (FEFO) trước khi làm tròn gói bán · Tối đa 3 cảnh báo gấp trên Tổng quan · Xuất danh sách đi chợ .txt.',
        pantryItems: [
          { name: 'Cà chua ', detail: '2 quả · dùng hôm nay', badge: 'Dùng sớm', warn: true },
          { name: 'Trứng gà ', detail: '6 quả · còn hạn 3 ngày', badge: 'Trừ khỏi đợt 1', warn: false },
        ],
      },
      without: {
        cycleChip: 'Mua từng ngày · Nhóm Đậu hũ',
        radiusChip: 'Đi bộ ≤ 1,5 km / chặng (≤ 3 km/chuyến)',
        menuParts: [
          'Chế độ ',
          { tag: 'strong', text: 'Không có tủ lạnh' },
          ' lên giỏ mua vừa đủ nấu trọn trong ngày (ví dụ ngày nhóm Đậu hũ: Cơm đậu hũ sốt cà chua & Canh rau cải đậu hũ), không để tồn qua đêm.',
        ],
        actionMeta: 'Đổi món từng ngày trước khi ghi mua · Hệ thống tự ẩn mục Tủ lạnh tồn kho ở thanh bên',
        mealCostParts: ['14.000đ ', { tag: 'small', text: '/ khẩu phần Cơm đậu hũ sốt cà chua' }],
        cycleBadge: 'Từng ngày · Ẩn Tủ lạnh',
        remainingParts: ['395.000', { tag: 'small', text: 'đ' }],
        dailyParts: ['56.420', { tag: 'small', text: 'đ' }],
        financeParts: [
          'Mua ngày nào ghi ',
          { tag: 'strong', text: 'Thực chi' },
          ' cho đúng giỏ ngày đó và không cộng dồn đồ dư sang hôm sau — vẫn giới hạn bán kính đi bộ ≤ 1,5 km mỗi chặng.',
        ],
        pantryTitle: 'Phòng trọ chưa có tủ lạnh',
        pantryDesc: 'Bếp tự ẩn tab Tủ lạnh tồn kho, bỏ qua Bước 6 khi thiết lập và tính giỏ riêng từng ngày — vẫn hỗ trợ tải danh sách đi chợ .txt.',
        pantryItems: [
          { name: 'Tab Tủ lạnh tồn kho ', detail: 'tự động ẩn cho gọn', badge: 'Ẩn theo chế độ', warn: false },
          { name: 'Quãng đường đi bộ ', detail: '≤ 1,5 km/chặng · ≤ 3 km/chuyến', badge: 'Ưu tiên gần trọ', warn: false },
        ],
      },
    };

    const renderMode = (modeKey) => {
      const data = MODES[modeKey] || MODES.with;
      if (cycleChip) cycleChip.textContent = data.cycleChip;
      if (radiusChip) radiusChip.textContent = data.radiusChip;
      setTextWithStrong(menuDesc, data.menuParts);
      if (actionMeta) actionMeta.textContent = data.actionMeta;
      setTextWithStrong(mealCost, data.mealCostParts);
      if (cycleBadge) cycleBadge.textContent = data.cycleBadge;
      setTextWithStrong(remaining, data.remainingParts);
      setTextWithStrong(dailyAllowance, data.dailyParts);
      setTextWithStrong(financeNote, data.financeParts);
      if (pantryTitle) pantryTitle.textContent = data.pantryTitle;
      if (pantryDesc) pantryDesc.textContent = data.pantryDesc;

      if (pantryList) {
        const listItems = data.pantryItems.map((item) => {
          const li = document.createElement('li');
          const left = document.createElement('span');
          left.append(document.createTextNode(item.name));
          const detail = document.createElement('small');
          detail.className = 'number';
          detail.textContent = item.detail;
          left.append(detail);

          const badge = document.createElement('span');
          badge.className = item.warn ? 'badge warn' : 'badge';
          badge.textContent = item.badge;

          li.append(left, badge);
          return li;
        });
        pantryList.replaceChildren(...listItems);
      }
    };

    initTabGroup({
      container: section,
      tabSelector: '.mode-tab',
      keyAttr: 'fridgeMode',
      orientation: 'horizontal',
      onChange: (key) => renderMode(key),
    });
  }

  function initAssistantTabs() {
    const section = document.getElementById('smart-assistant');
    if (!section) return;

    initTabGroup({
      container: section,
      tabSelector: '.assistant-tab',
      panelSelector: '.assistant-panel',
      keyAttr: 'assistantTab',
      panelAttr: 'assistantPanel',
      orientation: 'vertical',
    });
  }

  function initDonutCharts() {
    document.querySelectorAll('[data-donut]').forEach((card) => {
      const valueEl = card.querySelector('[data-ring-value]');
      const labelEl = card.querySelector('[data-ring-label]');
      const buttons = [...card.querySelectorAll('[data-ring-part]')];
      const segments = [...card.querySelectorAll('.donut-segment[data-ring-segment]')];
      if (!buttons.length) return;

      const selectPart = (partId) => {
        const targetBtn = buttons.find((btn) => btn.dataset.ringPart === partId);
        if (!targetBtn) return;

        if (valueEl && targetBtn.dataset.value) valueEl.textContent = targetBtn.dataset.value;
        if (labelEl && targetBtn.dataset.label) labelEl.textContent = targetBtn.dataset.label;

        buttons.forEach((btn) => {
          btn.setAttribute('aria-pressed', String(btn === targetBtn));
        });

        segments.forEach((seg) => {
          seg.classList.toggle('is-active', seg.dataset.ringSegment === partId);
        });
      };

      const initialBtn = buttons.find((btn) => btn.getAttribute('aria-pressed') === 'true') || buttons[0];
      if (initialBtn) selectPart(initialBtn.dataset.ringPart);

      buttons.forEach((btn) => {
        btn.addEventListener('click', () => selectPart(btn.dataset.ringPart));
        btn.addEventListener('mouseenter', () => selectPart(btn.dataset.ringPart));
      });

      segments.forEach((seg) => {
        seg.addEventListener('click', () => selectPart(seg.dataset.ringSegment));
        seg.addEventListener('mouseenter', () => selectPart(seg.dataset.ringSegment));
      });
    });
  }

  function initStoriesCarousel() {
    const track = document.getElementById('story-track');
    const prevBtn = document.getElementById('story-prev');
    const pauseBtn = document.getElementById('story-pause');
    const nextBtn = document.getElementById('story-next');
    const positionEl = document.getElementById('story-position');
    const controls = document.querySelector('.story-controls');
    if (!track) return;

    const cards = [...track.querySelectorAll('.story-card')];
    if (!cards.length) return;
    if (controls && cards.length > 1) controls.hidden = false;

    let currentIndex = 0;
    let userPaused = prefersReducedMotion();
    let timerId = 0;
    let rafId = 0;
    let ignoreSyncUntil = 0;

    const isGloballyPaused = () => document.documentElement.classList.contains('motion-paused');

    const updatePositionText = (index) => {
      if (positionEl) positionEl.textContent = `${index + 1} / ${cards.length}`;
    };

    const syncPauseButton = () => {
      if (!pauseBtn) return;
      pauseBtn.textContent = userPaused ? 'Tiếp tục' : 'Tạm dừng';
    };

    const goTo = (targetIndex, { smooth = true } = {}) => {
      const normalized = ((targetIndex % cards.length) + cards.length) % cards.length;
      currentIndex = normalized;
      const maxLeft = Math.max(0, track.scrollWidth - track.clientWidth);
      const targetLeft = Math.min(maxLeft, Math.max(0, cards[normalized].offsetLeft));
      ignoreSyncUntil = performance.now() + 600;
      track.scrollTo({
        left: targetLeft,
        behavior: smooth && !prefersReducedMotion() && !isGloballyPaused() ? 'smooth' : 'auto',
      });
      updatePositionText(normalized);
    };

    const stopTimer = () => {
      if (timerId) {
        window.clearInterval(timerId);
        timerId = 0;
      }
    };

    const startTimer = () => {
      stopTimer();
      if (userPaused || prefersReducedMotion() || isGloballyPaused() || document.hidden || cards.length < 2) {
        return;
      }
      timerId = window.setInterval(() => goTo(currentIndex + 1), 6500);
    };

    const syncNearestCard = () => {
      rafId = 0;
      if (performance.now() < ignoreSyncUntil) return;
      const currentLeft = track.scrollLeft;
      let nearest = 0;
      let bestDistance = Infinity;
      cards.forEach((card, idx) => {
        const dist = Math.abs(card.offsetLeft - currentLeft);
        if (dist < bestDistance) {
          bestDistance = dist;
          nearest = idx;
        }
      });
      currentIndex = nearest;
      updatePositionText(nearest);
    };

    track.addEventListener(
      'scroll',
      () => {
        if (!rafId) rafId = window.requestAnimationFrame(syncNearestCard);
      },
      { passive: true },
    );

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        goTo(currentIndex - 1);
        startTimer();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        goTo(currentIndex + 1);
        startTimer();
      });
    }

    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        userPaused = !userPaused;
        syncPauseButton();
        if (userPaused) stopTimer();
        else startTimer();
      });
    }

    track.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goTo(currentIndex + 1);
        startTimer();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goTo(currentIndex - 1);
        startTimer();
      }
    });

    track.addEventListener('pointerenter', stopTimer);
    track.addEventListener('pointerleave', startTimer);
    track.addEventListener('focusin', stopTimer);
    track.addEventListener('focusout', startTimer);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopTimer();
      else startTimer();
    });

    document.addEventListener('bep:motion-change', () => {
      if (isGloballyPaused()) stopTimer();
      else startTimer();
    });

    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', () => {
        userPaused = prefersReducedMotion();
        syncPauseButton();
        if (userPaused) stopTimer();
        else startTimer();
      });
    }

    updatePositionText(0);
    syncPauseButton();
    startTimer();
  }

  initOnboardingTour();
  initDailyModes();
  initAssistantTabs();
  initDonutCharts();
  initStoriesCarousel();
})();

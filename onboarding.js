/* Bảng trợ giúp người mới (Onboarding) cho Bếp Sinh Viên.
   Hoạt động độc lập bằng quan sát DOM & UI.state; không sửa logic của thành viên khác. */
(function () {
  'use strict';

  const A = window.UI;
  if (!A) return;

  const TOUR_STORAGE_KEY = 'bsv_onboarding_tour_v1';
  const CHAT_LOGO_SVG =
    '<svg class="chat-logo-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
      '<rect class="logo-bg" width="64" height="64" rx="16"/>' +
      '<path class="logo-bubble" d="M18.3 40.3L15.5 49L25.4 46.3A18 18 0 1 0 18.3 40.3Z"/>' +
      '<path class="logo-hat" d="M27.5 35V33.2C24.5 33.2 22.5 31.2 22.5 28.5C22.5 26 24.3 24.1 26.8 23.9C27.6 21.1 30.1 19.2 33 19.2C35.9 19.2 38.4 21.1 39.2 23.9C41.7 24.1 43.5 26 43.5 28.5C43.5 31.2 41.5 33.2 38.5 33.2V35H27.5Z"/>' +
      '<rect class="logo-hat" x="27.5" y="37.2" width="11" height="2.8" rx="1.4"/>' +
    '</svg>';
  const SKIP_SVG =
    '<svg class="onb-skip-svg" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M3 6.5v11l8.5-5.5L3 6.5Zm9.5 0v11L21 12l-8.5-5.5Z"/>' +
    '</svg>';
  const SPARKLE_SVG =
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M16 4l2.4 6.6L25 13l-6.6 2.4L16 22l-2.4-6.6L7 13l6.6-2.4L16 4Z"/>' +
      '<path d="M25.5 21l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z"/>' +
      '<circle cx="7.5" cy="24" r="1.5" fill="currentColor" stroke="none"/>' +
    '</svg>';

  const prefersReducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const $ = (selector, root = document) => root.querySelector(selector);

  /* ---------- Quan sát trạng thái từng bước trên form Thiết lập ---------- */
  function isLocationConfirmed() {
    const host = $('#sx-location-host');
    if (!host) return false;
    const err = host.querySelector('[data-location-error]');
    if (err && !err.hidden && err.textContent.trim()) return false;
    const statusEl = host.querySelector('[data-location-status]');
    const text = (statusEl?.textContent || '').trim();
    if (text.startsWith('Đã xác nhận địa chỉ') || text.startsWith('Đã khôi phục xác nhận nơi ở')) {
      return true;
    }
    if (text.startsWith('Đã lưu') && A.state?.location?.status === 'verified') {
      return true;
    }
    return false;
  }

  function isBasicsValid() {
    const form = $('#plan-form');
    if (!form) return false;
    const budgetRaw = String(form.elements?.budget?.value ?? '').trim();
    const daysRaw = String(form.elements?.days?.value ?? '').trim();
    const budget = Number(budgetRaw);
    const days = Number(daysRaw);
    const mealChecked = form.querySelector('input[name="meals"]:checked');
    const meals = Number(mealChecked?.value);
    return (
      budgetRaw !== '' &&
      daysRaw !== '' &&
      Number.isSafeInteger(budget) && budget >= 1 && budget <= 100000000 &&
      Number.isSafeInteger(days) && days >= 1 && days <= 365 &&
      (meals === 2 || meals === 3)
    );
  }

  function inspectSuggestionState() {
    const host = $('#sx-suggestion-host');
    if (!host) return { phase: 'idle', signature: '' };
    const heading = (host.querySelector('[data-suggestion-heading]')?.textContent || '').trim();
    const bodyText = (host.querySelector('[data-suggestion-body]')?.textContent || '').trim();
    const acceptBtn = host.querySelector('[data-suggestion-action="accept"]');
    const cancelBtn = host.querySelector('[data-suggestion-action="cancel"]');
    const formErr = ($('#plan-error')?.textContent || '').trim();
    const isBusy = host.getAttribute('aria-busy') === 'true';

    if (isBusy || cancelBtn || heading === 'Đang bắt đầu tìm phương án' || heading === 'Đang tìm phương án') {
      return { phase: 'running', signature: 'running:' + heading };
    }
    if (heading.startsWith('Biểu mẫu đã đổi')) {
      return { phase: 'idle', signature: '' };
    }
    if (acceptBtn && !acceptBtn.disabled && heading === 'Đã tìm được phương án khả thi') {
      return { phase: 'feasible', signature: 'feasible:' + bodyText.slice(0, 80) };
    }

    const infeasibleHeading =
      heading === 'Không có phương án trong phạm vi đã kiểm' ||
      heading === 'Chưa đủ dữ liệu để kết luận' ||
      heading === 'Chưa hoàn tất';
    const budgetFormError = Boolean(formErr && /ngân sách|không đủ/i.test(formErr));

    if (infeasibleHeading || budgetFormError) {
      return {
        phase: 'infeasible',
        signature: 'infeasible:' + heading + ':' + bodyText.slice(0, 120) + ':' + formErr.slice(0, 80)
      };
    }
    return { phase: 'idle', signature: '' };
  }

  /* 3 mục của bảng kế hoạch trong .suggestion-witness (Bước 8: Điều chỉnh bảng kế hoạch) */
  const REVIEW_CALLOUT_SPECS = [
    {
      id: 'menus',
      num: 1,
      badge: '1 · Thực đơn đã xác minh',
      body: 'Thực đơn theo từng ngày đã được Bếp xác minh theo ngân sách và khẩu vị của bạn. Bạn có thể bấm nút "Đổi món" ở từng ngày để thay món theo ý muốn.'
    },
    {
      id: 'needs',
      num: 2,
      badge: '2 · Nhu cầu nguyên liệu',
      body: 'Bảng tổng hợp lượng nguyên liệu cần dùng cho cả đợt, phần đã có sẵn trong tủ lạnh (tồn dùng được) và lượng còn thiếu cần mua thêm.'
    },
    {
      id: 'stores',
      num: 3,
      badge: '3 · Cửa hàng & mua sắm',
      body: 'Danh sách cửa hàng gần nơi ở, quy cách mua nguyên gói, số tiền thực trả tại từng điểm bán và thứ tự ghé dự kiến.'
    }
  ];

  function findReviewSections() {
    const witness = $('#sx-suggestion-host .suggestion-witness');
    if (!witness) return [];
    const headings = Array.from(witness.querySelectorAll(':scope > h3'));
    const found = [];

    const nextNonCalloutSibling = node => {
      let cur = node?.nextElementSibling;
      while (cur && cur.classList.contains('onb-callout')) {
        cur = cur.nextElementSibling;
      }
      return cur;
    };

    const menuHeading = headings.find(h => /thực đơn đã xác minh/i.test(h.textContent || ''));
    if (menuHeading) {
      const list = nextNonCalloutSibling(menuHeading);
      if (list && list.matches('ol.suggestion-menus')) {
        found.push({
          ...REVIEW_CALLOUT_SPECS[0],
          heading: menuHeading,
          elements: [menuHeading, list]
        });
      }
    }

    const needsHeading = headings.find(h => /nhu cầu nguyên liệu/i.test(h.textContent || ''));
    if (needsHeading) {
      const wrap = nextNonCalloutSibling(needsHeading);
      if (wrap && wrap.matches('.table-wrap')) {
        found.push({
          ...REVIEW_CALLOUT_SPECS[1],
          heading: needsHeading,
          elements: [needsHeading, wrap]
        });
      }
    }

    const storesHeading = headings.find(h => /vị trí cửa hàng/i.test(h.textContent || ''));
    if (storesHeading) {
      const grouped = nextNonCalloutSibling(storesHeading);
      if (grouped && grouped.matches('.store-grouped-list')) {
        const elems = [storesHeading, grouped];
        const routeHeading = headings.find(h => /thứ tự ghé dự kiến/i.test(h.textContent || ''));
        if (routeHeading) {
          elems.push(routeHeading);
          const routeList = nextNonCalloutSibling(routeHeading);
          if (routeList) elems.push(routeList);
        }
        found.push({
          ...REVIEW_CALLOUT_SPECS[2],
          heading: storesHeading,
          elements: elems
        });
      }
    }

    return found;
  }

  function isFridgeSectionHidden() {
    const sec = $('#sx-fridge-section') || $('#sx-fridge')?.closest('.form-section');
    if (!sec || !sec.isConnected) return true;
    if (sec.hidden) return true;
    const style = window.getComputedStyle(sec);
    return style.display === 'none' || style.visibility === 'hidden';
  }

  /* Danh sách 9 bước khớp đúng thứ tự các khối thực tế trong js/setup-extra.js */
  const STEPS = [
    {
      id: 'intro',
      title: 'Chào mừng tới Thiết lập kế hoạch',
      text: 'Đây là nơi bạn lập kế hoạch ăn uống. Bếp sẽ dẫn bạn qua từng bước, bấm ▶▶ để tiếp tục.',
      cue: 'Bấm vào khung hoặc ▶▶ để bắt đầu',
      required: false,
      targets: () => []
    },
    {
      id: 'location',
      title: 'Xác định nơi ở của bạn',
      text: 'Bước đầu tiên hãy nhập vị trí hiện tại của bạn (xung quanh trường ĐH KHTN), bấm "Xác định vị trí", chọn gợi ý rồi bấm "Xác nhận địa chỉ này".',
      cue: 'Xác nhận địa chỉ để tự động sang Bước 3',
      required: true,
      check: isLocationConfirmed,
      missingHint: 'Bạn chưa xác nhận nơi ở. Hãy nhập địa chỉ, bấm "Xác định vị trí", chọn một gợi ý rồi bấm "Xác nhận địa chỉ này" nhé.',
      targets: () => [$('#sx-location-host')].filter(Boolean)
    },
    {
      id: 'basics',
      title: 'Ngân sách, số ngày và số bữa',
      text: 'Nhập tổng ngân sách, số ngày muốn lập kế hoạch và chọn 2 hoặc 3 bữa mỗi ngày cho phù hợp lịch học của bạn.',
      cue: 'Điền đủ thông tin rồi bấm ▶▶',
      required: true,
      check: isBasicsValid,
      missingHint: 'Hãy nhập tổng ngân sách (1–100.000.000đ), số ngày (1–365 ngày) là số nguyên hợp lệ và chọn 2 hoặc 3 bữa/ngày nhé.',
      targets: () => [
        $('#plan-form input[name="budget"]')?.closest('.form-section'),
        $('#plan-form input[name="meals"]')?.closest('.form-section')
      ].filter(Boolean)
    },
    {
      id: 'nutrition',
      title: 'Tủ lạnh, mức dinh dưỡng và phương tiện',
      text: 'Chọn xem bạn có tủ lạnh không (để gộp mua 3 ngày hay mua từng ngày), chọn mức khẩu phần dinh dưỡng và phương tiện đi chợ để Bếp gợi ý cửa hàng trong bán kính phù hợp.',
      cue: 'Bấm ▶▶ để sang bước tiếp theo',
      required: false,
      targets: () => [
        $('#plan-form input[name="hasFridge"]')?.closest('.form-section'),
        $('#plan-form input[name="level"]')?.closest('.form-section'),
        $('#plan-form input[name="hasVehicle"]')?.closest('.form-section')
      ].filter(Boolean)
    },
    {
      id: 'taste',
      title: 'Chế độ ăn, món sở thích và dị ứng',
      text: 'Bạn có thể chọn chế độ ăn, thêm món yêu thích hoặc nguyên liệu cần tránh nếu bị dị ứng. Phần này không bắt buộc, có thể bấm ▶▶ để bỏ qua.',
      cue: 'Tùy chọn · có thể bỏ qua',
      required: false,
      targets: () => [
        $('#sx-diet')?.closest('.form-section'),
        $('#sx-fav')?.closest('.form-section'),
        $('#sx-allergy')?.closest('.form-section')
      ].filter(Boolean)
    },
    {
      id: 'fridge',
      title: 'Nguyên liệu sẵn có trong tủ lạnh',
      text: 'Nếu đang có sẵn nguyên liệu ở nhà, thêm vào đây để Bếp ưu tiên dùng và trừ bớt khi tính giỏ đi chợ. Phần này cũng có thể bỏ qua.',
      cue: 'Tùy chọn · có thể bỏ qua',
      required: false,
      isSkipped: () => isFridgeSectionHidden(),
      targets: () => {
        if (isFridgeSectionHidden()) return [];
        return [$('#sx-fridge-section') || $('#sx-fridge')?.closest('.form-section')].filter(Boolean);
      }
    },
    {
      id: 'search',
      title: 'Tìm phương án thực đơn & đi chợ',
      text: 'Bấm nút "Tìm phương án cho kế hoạch mới" và chờ Bếp kiểm tra thực đơn cùng giỏ mua theo cửa hàng gần nơi ở của bạn.',
      cue: 'Có phương án khả thi sẽ tự sang Bước 8',
      required: true,
      check: () => inspectSuggestionState().phase === 'feasible',
      missingHint: () => {
        const s = inspectSuggestionState();
        if (s.phase === 'running') {
          return 'Bếp đang tìm phương án, bạn chờ thêm một chút cho tới khi có kết quả khả thi nhé.';
        }
        return 'Hãy bấm nút "Tìm phương án cho kế hoạch mới" ở vùng nổi bật để Bếp tìm thực đơn và giỏ đi chợ trước nhé.';
      },
      targets: () => {
        const actions = $('#plan-form .setup-actions');
        const host = $('#sx-suggestion-host');
        const hasVisibleHost = Boolean(
          host &&
          !host.hidden &&
          host.children.length > 0 &&
          host.getBoundingClientRect().height > 0
        );
        return [actions, hasVisibleHost ? host : null].filter(Boolean);
      }
    },
    {
      id: 'review',
      title: 'Điều chỉnh bảng kế hoạch',
      text: 'Hãy xem qua 3 mục kế hoạch vừa tạo và bấm "Đổi món" ở từng ngày nếu muốn chỉnh sửa. Khi đã ưng ý, bấm vào khung này hoặc ▶▶ để sang bước chấp nhận và lưu.',
      cue: 'Đã ưng ý? Bấm ▶▶ để sang Bước 9',
      scrollBlock: 'start',
      required: true,
      check: () => inspectSuggestionState().phase === 'feasible',
      missingHint: () => {
        const s = inspectSuggestionState();
        if (s.phase === 'running') {
          return 'Bếp đang cập nhật lại phương án sau khi bạn chỉnh sửa, vui lòng chờ một chút nhé.';
        }
        return 'Biểu mẫu vừa thay đổi nên chưa có phương án khả thi. Hãy bấm tìm lại phương án trước khi sang bước lưu nhé.';
      },
      targets: () => {
        const witness = $('#sx-suggestion-host .suggestion-witness');
        if (witness) return [witness];
        const host = $('#sx-suggestion-host');
        return host && host.children.length ? [host] : [$('#plan-form .setup-actions')].filter(Boolean);
      }
    },
    {
      id: 'accept',
      title: 'Chấp nhận và lưu kế hoạch',
      text: 'Xem nhanh thực đơn và danh sách cửa hàng vừa gợi ý, rồi bấm "Chấp nhận và lưu phương án" để hoàn tất kế hoạch đầu tiên của bạn!',
      cue: 'Bấm "Chấp nhận và lưu phương án" để hoàn tất',
      required: true,
      check: () => false,
      missingHint: 'Hãy bấm nút "Chấp nhận và lưu phương án" trong khung đề xuất để máy chủ lưu kế hoạch của bạn nhé.',
      targets: () => {
        const acceptBtn = $('#sx-suggestion-host [data-suggestion-action="accept"]');
        const actions = acceptBtn?.closest('.actions');
        if (actions) return [actions];
        const host = $('#sx-suggestion-host');
        return host && host.children.length ? [host] : [$('#plan-form .setup-actions')].filter(Boolean);
      }
    }
  ];

  const stepIndexById = id => STEPS.findIndex(s => s.id === id);

  /* ---------- Trạng thái nội bộ (chỉ trong bộ nhớ + sessionStorage tạm cho bước UI) ---------- */
  let initialized = false;
  let lastObservedTab = null;
  let lastAccountId = null;
  let lastAccountIsGuest = null;
  let dismissedOnOverviewVisit = false;

  const newUserCache = {
    accountId: null,
    version: null,
    isNew: null,
    promise: null
  };

  const tour = {
    active: false,
    step: 0,
    warning: '',
    chatWasOpen: false,
    lastInfeasibleSig: '',
    lastCelebratedPlanId: null,
    lastScrolledStep: -1,
    locationConfirmedPrev: false,
    suggestionPhasePrev: 'idle',
    dismissedReviewCallouts: new Set(),
    lockedBounds: null,
    lastGeomKey: '',
    programmaticScrollUntil: 0
  };

  let spotlightEl = null;
  let guideEl = null;
  let reviewLayerEl = null;
  let celebrationDialog = null;
  let viewObserver = null;
  let formObserver = null;
  let resizeObserver = null;
  let observedFormNode = null;
  let syncScheduled = false;
  let layoutRaf = null;
  let pendingReframe = false;
  let mutatingReviewDom = false;
  let lastTouchY = null;

  /* ---------- Lưu / đọc tạm bước UI trong sessionStorage (không lưu cờ nghiệp vụ) ---------- */
  function readSavedTourStep(accountId) {
    if (!accountId) return null;
    try {
      const raw = window.sessionStorage.getItem(TOUR_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.active === true && String(parsed.accountId) === String(accountId)) {
        if (typeof parsed.stepId === 'string') {
          const byId = stepIndexById(parsed.stepId);
          if (byId >= 0) return byId;
        }
        const idx = Number(parsed.step);
        if (Number.isInteger(idx) && idx >= 0 && idx < STEPS.length) return idx;
      }
    } catch {
      /* Trình duyệt chặn sessionStorage: bỏ qua nhẹ nhàng */
    }
    return null;
  }

  function writeSavedTourStep() {
    if (!tour.active || !A.account?.id || A.account.isGuest) return;
    try {
      window.sessionStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify({
        active: true,
        accountId: A.account.id,
        step: tour.step,
        stepId: STEPS[tour.step]?.id || ''
      }));
    } catch {
      /* Bỏ qua nếu không lưu được sessionStorage */
    }
  }

  function clearSavedTourStep() {
    try {
      window.sessionStorage.removeItem(TOUR_STORAGE_KEY);
    } catch {
      /* Bỏ qua */
    }
  }

  /* ---------- Xác định tài khoản mới từ dữ liệu máy chủ ---------- */
  function resetNewUserCache() {
    newUserCache.accountId = null;
    newUserCache.version = null;
    newUserCache.isNew = null;
    newUserCache.promise = null;
  }

  async function resolveIsNewUser() {
    if (!A.loaded || !A.account?.id) return false;
    const accountId = A.account.id;
    const version = A.state?.version ?? null;

    if (A.state?.hasPlan) {
      newUserCache.accountId = accountId;
      newUserCache.version = version;
      newUserCache.isNew = false;
      newUserCache.promise = null;
      return false;
    }

    if (
      newUserCache.accountId === accountId &&
      newUserCache.version === version &&
      typeof newUserCache.isNew === 'boolean'
    ) {
      return newUserCache.isNew;
    }

    if (newUserCache.promise && newUserCache.accountId === accountId && newUserCache.version === version) {
      return newUserCache.promise;
    }

    newUserCache.accountId = accountId;
    newUserCache.version = version;
    const req = AppApi.request('/api/plans')
      .then(plans => {
        if (A.account?.id !== accountId) return false;
        const isNew = !A.state?.hasPlan && Array.isArray(plans) && plans.length === 0;
        newUserCache.accountId = accountId;
        newUserCache.version = A.state?.version ?? version;
        newUserCache.isNew = isNew;
        return isNew;
      })
      .catch(() => false)
      .finally(() => {
        if (newUserCache.promise === req) newUserCache.promise = null;
      });
    newUserCache.promise = req;
    return req;
  }

  /* ---------- Phần 1: Chèn bảng trợ giúp ở Tổng quan ---------- */
  function removeOverviewCard() {
    const existing = $('#onb-overview-card');
    if (existing) existing.remove();
  }

  function buildOverviewCard(isGuest) {
    const card = document.createElement('section');
    card.id = 'onb-overview-card';
    card.className = 'panel onb-card';
    card.setAttribute('aria-labelledby', 'onb-card-title');

    const desc =
      'Chỉ mất vài phút để có kế hoạch ăn uống đầu tiên: Bếp sẽ dẫn bạn từng bước nhập nơi ở, ' +
      'ngân sách, số ngày và khẩu vị, rồi tự tìm thực đơn và giỏ đi chợ vừa túi tiền.';

    if (isGuest) {
      card.innerHTML =
        '<div class="onb-card-main">' +
          `<span class="onb-card-icon" aria-hidden="true">${A.icon('plan')}</span>` +
          '<div class="onb-card-copy">' +
            '<h3 class="onb-card-title" id="onb-card-title">Lần đầu sử dụng Bếp Sinh Viên?</h3>' +
            `<p class="onb-card-desc">${A.esc(desc)}</p>` +
          '</div>' +
        '</div>' +
        '<div class="onb-guest-box">' +
          '<p class="onb-guest-notice">Hãy đăng nhập để sử dụng tính năng này!</p>' +
          '<button type="button" class="btn" id="onb-guest-login-btn">Đăng nhập / Tạo tài khoản</button>' +
        '</div>';
      card.querySelector('#onb-guest-login-btn')?.addEventListener('click', () => {
        if (typeof A.profile === 'function') A.profile();
      });
      return card;
    }

    card.innerHTML =
      '<div class="onb-card-main">' +
        `<span class="onb-card-icon" aria-hidden="true">${A.icon('plan')}</span>` +
        '<div class="onb-card-copy">' +
          '<h3 class="onb-card-title" id="onb-card-title">Lần đầu sử dụng Bếp Sinh Viên?</h3>' +
          `<p class="onb-card-desc">${A.esc(desc)}</p>` +
        '</div>' +
      '</div>' +
      '<div class="onb-card-actions">' +
        '<button type="button" class="btn primary" id="onb-start-btn">Bắt đầu ngay</button>' +
        '<button type="button" class="btn" id="onb-later-btn">Để sau</button>' +
      '</div>';

    card.querySelector('#onb-start-btn')?.addEventListener('click', () => {
      if (A.account?.isGuest) return;
      startTour(tour.active ? tour.step : 0);
    });
    card.querySelector('#onb-later-btn')?.addEventListener('click', () => {
      dismissedOnOverviewVisit = true;
      removeOverviewCard();
    });
    return card;
  }

  async function syncOverviewCard() {
    if (!A.loaded || A.tab !== 'overview' || !A.account?.id) {
      removeOverviewCard();
      return;
    }
    if (dismissedOnOverviewVisit) {
      removeOverviewCard();
      return;
    }
    const isNew = await resolveIsNewUser();
    if (!isNew || A.tab !== 'overview' || dismissedOnOverviewVisit || !A.account?.id) {
      removeOverviewCard();
      return;
    }
    const view = $('#view');
    const hero = view?.querySelector('.overview-hero');
    if (!hero || !hero.parentElement) return;

    const isGuest = Boolean(A.account.isGuest);
    const existing = view.querySelector('#onb-overview-card');
    if (existing) {
      const existingIsGuest = existing.dataset.mode === 'guest';
      if (existingIsGuest === isGuest && existing.nextElementSibling === hero) return;
      existing.remove();
    }

    const card = buildOverviewCard(isGuest);
    card.dataset.mode = isGuest ? 'guest' : 'user';
    hero.parentElement.insertBefore(card, hero);
  }

  /* ---------- Phần 2: UI Spotlight + Linh vật (bên phải) & Bong bóng chỉ dẫn ---------- */
  function ensureTourDom() {
    if (!spotlightEl || !spotlightEl.isConnected) {
      spotlightEl = document.createElement('div');
      spotlightEl.id = 'onb-spotlight';
      spotlightEl.className = 'onb-spotlight';
      spotlightEl.hidden = true;
      spotlightEl.setAttribute('aria-hidden', 'true');
      spotlightEl.innerHTML =
        '<div class="onb-shade" data-shade="top"></div>' +
        '<div class="onb-shade" data-shade="bottom"></div>' +
        '<div class="onb-shade" data-shade="left"></div>' +
        '<div class="onb-shade" data-shade="right"></div>' +
        '<div class="onb-ring" data-ring></div>';
      document.body.appendChild(spotlightEl);
    }

    if (!guideEl || !guideEl.isConnected) {
      guideEl = document.createElement('div');
      guideEl.id = 'onb-guide';
      guideEl.className = 'onb-guide';
      guideEl.hidden = true;
      guideEl.innerHTML =
        '<aside class="onb-bubble" id="onb-bubble" tabindex="0" aria-label="Hướng dẫn lập kế hoạch">' +
          '<div class="onb-bubble-head">' +
            '<span class="onb-step-badge" id="onb-step-badge"></span>' +
            '<button type="button" class="onb-exit-btn" id="onb-exit-btn">Thoát hướng dẫn</button>' +
          '</div>' +
          '<div class="onb-bubble-live" aria-live="polite" aria-atomic="true">' +
            '<h3 class="onb-bubble-title" id="onb-bubble-title"></h3>' +
            '<p class="onb-bubble-text" id="onb-bubble-text"></p>' +
            '<p class="onb-bubble-warn" id="onb-bubble-warn" hidden></p>' +
          '</div>' +
          '<div class="onb-bubble-foot">' +
            '<span class="onb-bubble-cue" id="onb-bubble-cue"></span>' +
            '<div class="onb-bubble-nav">' +
              '<button type="button" class="onb-prev-btn" id="onb-prev-btn" aria-label="Quay lại bước trước" hidden>Quay lại</button>' +
              `<button type="button" class="onb-next-btn" id="onb-next-btn" aria-label="Bước tiếp theo">${SKIP_SVG}</button>` +
            '</div>' +
          '</div>' +
        '</aside>' +
        `<div class="onb-mascot" aria-hidden="true">${CHAT_LOGO_SVG}</div>`;

      const bubble = guideEl.querySelector('#onb-bubble');
      const exitBtn = guideEl.querySelector('#onb-exit-btn');
      const prevBtn = guideEl.querySelector('#onb-prev-btn');
      const nextBtn = guideEl.querySelector('#onb-next-btn');

      exitBtn.addEventListener('click', event => {
        event.stopPropagation();
        void requestExitTour();
      });

      prevBtn.addEventListener('click', event => {
        event.stopPropagation();
        goBackStep();
      });

      nextBtn.addEventListener('click', event => {
        event.stopPropagation();
        advanceStep();
      });

      bubble.addEventListener('click', event => {
        if (
          event.target.closest('#onb-exit-btn') ||
          event.target.closest('#onb-prev-btn') ||
          event.target.closest('#onb-next-btn')
        ) return;
        advanceStep();
      });

      bubble.addEventListener('keydown', event => {
        if (event.target !== bubble) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          advanceStep();
        } else if (event.key === ' ') {
          event.preventDefault();
        }
      });

      bubble.addEventListener('keyup', event => {
        if (event.target !== bubble) return;
        if (event.key === ' ') {
          event.preventDefault();
          advanceStep();
        }
      });

      document.body.appendChild(guideEl);
    }

    if (!reviewLayerEl || !reviewLayerEl.isConnected) {
      reviewLayerEl = document.createElement('div');
      reviewLayerEl.id = 'onb-review-layer';
      reviewLayerEl.className = 'onb-review-layer';
      reviewLayerEl.hidden = true;
      document.body.appendChild(reviewLayerEl);
    }
  }

  /* ---------- Bước 8: 3 pop-up giới thiệu 3 mục của bảng kế hoạch ---------- */
  function syncReviewHeadingMarks(visibleSections) {
    const wanted = new Map();
    for (const sec of visibleSections) {
      if (sec.heading && sec.heading.isConnected) {
        wanted.set(sec.heading, String(sec.num));
      }
    }
    document.querySelectorAll('.onb-review-heading').forEach(el => {
      if (!wanted.has(el)) {
        el.classList.remove('onb-review-heading');
        el.removeAttribute('data-onb-sec');
      }
    });
    for (const [heading, secStr] of wanted.entries()) {
      if (!heading.classList.contains('onb-review-heading')) {
        heading.classList.add('onb-review-heading');
      }
      if (heading.dataset.onbSec !== secStr) {
        heading.dataset.onbSec = secStr;
      }
    }
  }

  function clearReviewCallouts() {
    mutatingReviewDom = true;
    try {
      syncReviewHeadingMarks([]);
      document.querySelectorAll('#sx-suggestion-host .onb-callout').forEach(el => el.remove());
      if (reviewLayerEl) {
        if (reviewLayerEl.childElementCount > 0) reviewLayerEl.replaceChildren();
        reviewLayerEl.hidden = true;
      }
    } finally {
      formObserver?.takeRecords();
      mutatingReviewDom = false;
    }
  }

  function createReviewCalloutEl(sec, mode) {
    const el = document.createElement('aside');
    el.className = `onb-callout is-sec-${sec.num} ${mode === 'floating' ? 'is-floating' : 'is-inline'}`;
    el.dataset.onbCallout = sec.id;
    el.dataset.onbSec = String(sec.num);
    el.tabIndex = 0;
    const badgeId = `onb-callout-badge-${sec.id}`;
    el.setAttribute('aria-labelledby', badgeId);
    el.innerHTML =
      '<div class="onb-callout-head">' +
        `<span class="onb-callout-badge" id="${badgeId}">${A.esc(sec.badge)}</span>` +
        `<button type="button" class="onb-callout-close" aria-label="Ẩn ghi chú ${A.esc(sec.badge)}">${A.icon('close')}</button>` +
      '</div>' +
      `<p class="onb-callout-body">${A.esc(sec.body)}</p>` +
      '<span class="onb-callout-cue">Bấm vào thẻ này để ẩn</span>';

    const dismiss = event => {
      if (event) event.stopPropagation();
      const wasKeyboard = event && event.type !== 'click';
      tour.dismissedReviewCallouts.add(sec.id);
      syncReviewCallouts();
      if (wasKeyboard && sec.heading && sec.heading.isConnected) {
        const nextCallout = document.querySelector('.onb-callout');
        if (nextCallout) {
          nextCallout.focus({ preventScroll: true });
        } else {
          guideEl?.querySelector('#onb-bubble')?.focus?.({ preventScroll: true });
        }
      }
    };

    const closeBtn = el.querySelector('.onb-callout-close');
    closeBtn.addEventListener('click', dismiss);
    el.addEventListener('click', dismiss);
    el.addEventListener('keydown', event => {
      if (event.target !== el) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        dismiss(event);
      } else if (event.key === ' ') {
        event.preventDefault();
      }
    });
    el.addEventListener('keyup', event => {
      if (event.target !== el) return;
      if (event.key === ' ') {
        event.preventDefault();
        dismiss(event);
      }
    });
    return el;
  }

  function syncReviewCallouts() {
    const step = STEPS[tour.step];
    if (!tour.active || A.tab !== 'setup' || A.account?.isGuest || step?.id !== 'review') {
      clearReviewCallouts();
      return;
    }

    const witness = $('#sx-suggestion-host .suggestion-witness');
    if (!witness || !witness.isConnected) {
      clearReviewCallouts();
      return;
    }

    const sections = findReviewSections();
    const visibleSections = sections.filter(sec => !tour.dismissedReviewCallouts.has(sec.id));
    if (!visibleSections.length) {
      clearReviewCallouts();
      return;
    }

    ensureTourDom();
    const witnessRect = witness.getBoundingClientRect();
    const panel = witness.closest('.suggestion-panel');
    const panelRect = panel ? panel.getBoundingClientRect() : witnessRect;
    const anchorRight = Math.max(witnessRect.right, panelRect.right);
    const docWidth = document.documentElement.clientWidth || window.innerWidth;
    const gap = 18;
    const rightMargin = 16;
    const availableRight = docWidth - anchorRight - gap - rightMargin;
    const useFloating = docWidth >= 960 && availableRight >= 250;

    mutatingReviewDom = true;
    try {
      syncReviewHeadingMarks(visibleSections);

      if (useFloating) {
        // Dọn các thẻ inline cũ nếu vừa resize từ màn nhỏ lên desktop
        document.querySelectorAll('#sx-suggestion-host .onb-callout').forEach(el => el.remove());

        const cardWidth = Math.min(308, Math.max(240, Math.floor(availableRight)));
        const leftDoc = Math.round(window.scrollX + anchorRight + gap);

        // Giữ lại các node đã có để tránh nháy animation khi cuộn / đổi món
        const existingMap = new Map();
        Array.from(reviewLayerEl.querySelectorAll('.onb-callout')).forEach(node => {
          existingMap.set(node.dataset.onbCallout, node);
        });

        const activeIds = new Set(visibleSections.map(s => s.id));
        existingMap.forEach((node, id) => {
          if (!activeIds.has(id)) node.remove();
        });

        reviewLayerEl.hidden = false;

        let minNextTop = 0;
        for (const sec of visibleSections) {
          let node = existingMap.get(sec.id);
          if (!node) {
            node = createReviewCalloutEl(sec, 'floating');
            reviewLayerEl.appendChild(node);
          } else {
            if (!node.classList.contains('is-floating')) node.classList.add('is-floating');
            if (node.classList.contains('is-inline')) node.classList.remove('is-inline');
          }
          const wPx = `${cardWidth}px`;
          const lPx = `${leftDoc}px`;
          if (node.style.width !== wPx) node.style.width = wPx;
          if (node.style.left !== lPx) node.style.left = lPx;

          const headRect = sec.heading.getBoundingClientRect();
          const desiredTop = Math.round(window.scrollY + headRect.top - 10);
          const placedTop = Math.max(desiredTop, minNextTop);
          const tPx = `${placedTop}px`;
          if (node.style.top !== tPx) node.style.top = tPx;

          const cardHeight = node.offsetHeight || 120;
          minNextTop = placedTop + cardHeight + 14;
        }
      } else {
        // Màn hình hẹp (768px / 360px): gắn thẻ gọn ngay trên đầu từng mục tương ứng
        if (reviewLayerEl) {
          if (reviewLayerEl.childElementCount > 0) reviewLayerEl.replaceChildren();
          reviewLayerEl.hidden = true;
        }

        const existingInline = new Map();
        document.querySelectorAll('#sx-suggestion-host .onb-callout').forEach(node => {
          existingInline.set(node.dataset.onbCallout, node);
        });
        const activeIds = new Set(visibleSections.map(s => s.id));
        existingInline.forEach((node, id) => {
          if (!activeIds.has(id)) node.remove();
        });

        for (const sec of visibleSections) {
          let node = existingInline.get(sec.id);
          if (!node) {
            node = createReviewCalloutEl(sec, 'inline');
          } else {
            if (!node.classList.contains('is-inline')) node.classList.add('is-inline');
            if (node.classList.contains('is-floating')) node.classList.remove('is-floating');
            if (node.style.top) node.style.top = '';
            if (node.style.left) node.style.left = '';
            if (node.style.width) node.style.width = '';
          }
          if (node.nextElementSibling !== sec.heading) {
            sec.heading.parentElement.insertBefore(node, sec.heading);
          }
        }
      }
    } finally {
      formObserver?.takeRecords();
      mutatingReviewDom = false;
    }
  }

  function hideTourVisuals() {
    document.body.classList.remove('onboarding-active');
    document.body.classList.remove('onb-scroll-locked');
    tour.lockedBounds = null;
    tour.lastGeomKey = '';
    if (spotlightEl) spotlightEl.hidden = true;
    if (guideEl) guideEl.hidden = true;
    clearReviewCallouts();
  }

  function restoreFloatingTools(restoreChatIfOpen) {
    document.body.classList.remove('onboarding-active');
    document.body.classList.remove('onb-scroll-locked');
    tour.lockedBounds = null;
    tour.lastGeomKey = '';
    if (restoreChatIfOpen && tour.chatWasOpen) {
      if (typeof A.chat?.open === 'function') {
        A.chat.open(true);
      } else {
        const panel = $('#chat-panel');
        if (panel) panel.hidden = false;
        $('#chat-toggle')?.setAttribute('aria-expanded', 'true');
      }
    }
  }

  function hideFloatingToolsForTour() {
    const panel = $('#chat-panel');
    if (panel && !panel.hidden) {
      if (typeof A.chat?.open === 'function') {
        A.chat.open(false);
      } else {
        panel.hidden = true;
        $('#chat-toggle')?.setAttribute('aria-expanded', 'false');
      }
    }
    document.body.classList.add('onboarding-active');
  }

  /* ---------- Cố định khung hình từ Bước 2 trở đi (ngoại trừ Bước 8) & tự căn chỉnh ---------- */
  function isStepScrollLocked(step = STEPS[tour.step]) {
    if (!tour.active || A.tab !== 'setup' || A.account?.isGuest) return false;
    if (!step || step.id === 'intro' || step.id === 'review') return false;
    if (document.querySelector('dialog[open]')) return false;
    return true;
  }

  function syncScrollLockClass() {
    const locked = isStepScrollLocked();
    document.body.classList.toggle('onb-scroll-locked', locked);
    if (!locked) {
      tour.lockedBounds = null;
      tour.lastGeomKey = '';
    }
    return locked;
  }

  function isElementVisible(el) {
    if (!el || !el.isConnected || el.hidden) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 || r.height > 0;
  }

  function getSpotlightElements(step = STEPS[tour.step]) {
    if (!step) return [];
    const base = step.targets().filter(isElementVisible);
    if (!base.length) return [];
    const extras = [];
    const seen = new Set(base);
    for (const el of base) {
      el.querySelectorAll('.sx-suggestions:not([hidden]), .sx-location-candidates:not([hidden])').forEach(child => {
        if (!seen.has(child) && isElementVisible(child)) {
          seen.add(child);
          extras.push(child);
        }
      });
    }
    return base.concat(extras);
  }

  function getUnionRect(elements) {
    let top = Infinity;
    let left = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    let count = 0;

    for (const el of elements) {
      if (!el || !el.isConnected) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      top = Math.min(top, r.top);
      left = Math.min(left, r.left);
      right = Math.max(right, r.right);
      bottom = Math.max(bottom, r.bottom);
      count++;
    }
    if (!count) return null;
    return { top, left, right, bottom, width: right - left, height: bottom - top };
  }

  function computeSpotlightFrame(rect) {
    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const topbar = $('.topbar');
    const topbarPos = topbar ? window.getComputedStyle(topbar).position : '';
    const topbarRect = topbar ? topbar.getBoundingClientRect() : null;
    const safeTop =
      topbarRect && (topbarPos === 'fixed' || topbarPos === 'sticky')
        ? Math.max(16, Math.ceil(topbarRect.bottom) + 12)
        : 16;

    let safeBottom = vh - 20;
    if (guideEl && !guideEl.hidden) {
      const gRect = guideEl.getBoundingClientRect();
      const horizontalOverlap = gRect.left < rect.right + 16 && gRect.right > rect.left - 16;
      if (horizontalOverlap && gRect.top > safeTop + 110) {
        safeBottom = Math.min(safeBottom, Math.floor(gRect.top) - 14);
      }
    }
    const availableH = Math.max(120, safeBottom - safeTop);
    const docTop = window.scrollY + rect.top - pad;
    const docBottom = window.scrollY + rect.bottom + pad;
    const boxHeight = docBottom - docTop;
    const maxDocScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    const clampY = y => Math.max(0, Math.min(maxDocScroll, Math.round(y)));

    let minY;
    let maxY;
    let idealY;
    if (boxHeight <= availableH) {
      idealY = clampY(docTop - safeTop - Math.floor((availableH - boxHeight) / 2));
      minY = idealY;
      maxY = idealY;
    } else {
      minY = clampY(docTop - safeTop);
      maxY = Math.max(minY, clampY(docBottom - safeBottom));
      idealY = minY;
    }

    return {
      safeTop,
      safeBottom,
      availableH,
      docTop,
      docBottom,
      boxHeight,
      minY,
      maxY,
      idealY,
      fitsViewport: boxHeight <= availableH
    };
  }

  function programmaticScrollTo(targetY, behavior = 'auto') {
    const clamped = Math.max(0, Math.min(Math.max(0, document.documentElement.scrollHeight - window.innerHeight), Math.round(targetY)));
    const actualBehavior = behavior === 'smooth' && !prefersReducedMotion() ? 'smooth' : 'instant';
    tour.programmaticScrollUntil = performance.now() + (actualBehavior === 'smooth' ? 520 : 80);
    try {
      window.scrollTo({ top: clamped, behavior: actualBehavior });
    } catch {
      window.scrollTo(0, clamped);
    }
  }

  function findOpenDropdownIn(elements) {
    for (const el of elements) {
      if (el.matches?.('.sx-suggestions:not([hidden]), .sx-location-candidates:not([hidden])')) {
        return el;
      }
      const nested = el.querySelector?.('.sx-suggestions:not([hidden]), .sx-location-candidates:not([hidden])');
      if (nested && isElementVisible(nested)) return nested;
    }
    return null;
  }

  function canScrollInsideTarget(eventTarget, deltaY) {
    if (!eventTarget) return false;
    const step = STEPS[tour.step];
    const elements = getSpotlightElements(step);
    let node = eventTarget.nodeType === 1 ? eventTarget : eventTarget.parentElement;
    if (!node) return false;

    const insideSpotlight = elements.some(root => root.contains(node));
    const insideGuide = Boolean(guideEl && guideEl.contains(node));
    if (!insideSpotlight && !insideGuide) return false;

    while (node && node !== document.body && node !== document.documentElement) {
      if (node.classList?.contains('main-content') || node.id === 'main') break;
      const style = window.getComputedStyle(node);
      const oy = style.overflowY;
      if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && node.scrollHeight > node.clientHeight + 1) {
        if (deltaY < 0 && node.scrollTop > 0.5) return true;
        if (deltaY > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 0.5) return true;
        return false;
      }
      node = node.parentElement;
    }
    return false;
  }

  function refreshLockedBoundsFromRect(rect) {
    if (!isStepScrollLocked() || !rect) {
      tour.lockedBounds = null;
      return null;
    }
    const frame = computeSpotlightFrame(rect);
    tour.lockedBounds = { minY: frame.minY, maxY: frame.maxY };
    return frame;
  }

  function reframeSpotlightIfNeeded(elements, rect) {
    if (!isStepScrollLocked() || !rect) return;
    const frame = refreshLockedBoundsFromRect(rect);
    if (!frame) return;

    const openDropdown = findOpenDropdownIn(elements);
    const geomKey = [
      tour.step,
      Math.round(frame.docTop),
      Math.round(frame.docBottom),
      window.innerWidth,
      window.innerHeight,
      openDropdown ? Math.round(openDropdown.getBoundingClientRect().height) : 0
    ].join(':');

    if (geomKey === tour.lastGeomKey) return;
    tour.lastGeomKey = geomKey;

    const curY = window.scrollY;
    if (frame.fitsViewport) {
      if (Math.abs(curY - frame.idealY) > 4) {
        programmaticScrollTo(frame.idealY, 'smooth');
      }
      return;
    }

    // Vùng spotlight cao hơn khoảng trống viewport: ưu tiên giữ phần vừa xổ xuống / đáy trong vùng nhìn được
    let desiredY = curY;
    if (openDropdown) {
      const ddRect = openDropdown.getBoundingClientRect();
      const ddDocBottom = curY + ddRect.bottom + 12;
      const ddDocTop = curY + ddRect.top - 58;
      if (ddRect.bottom + 10 > frame.safeBottom) {
        desiredY = Math.min(frame.maxY, Math.max(frame.minY, Math.round(ddDocBottom - frame.safeBottom)));
      } else if (ddRect.top - 48 < frame.safeTop) {
        desiredY = Math.min(frame.maxY, Math.max(frame.minY, Math.round(ddDocTop - frame.safeTop)));
      }
    } else if (curY < frame.minY) {
      desiredY = frame.minY;
    } else if (curY > frame.maxY) {
      desiredY = frame.maxY;
    } else if (rect.bottom + 8 > frame.safeBottom && curY < frame.maxY) {
      // Nội dung vừa nở rộng xuống dưới (ví dụ danh sách địa chỉ hoặc khung Đang tìm phương án)
      desiredY = Math.min(frame.maxY, Math.max(frame.minY, Math.round(frame.docBottom - frame.safeBottom)));
    }

    if (Math.abs(desiredY - curY) > 4) {
      programmaticScrollTo(desiredY, 'smooth');
    }
  }

  function updateSpotlightPosition(allowReframe = false) {
    if (!spotlightEl || !tour.active || A.tab !== 'setup' || A.account?.isGuest) {
      if (spotlightEl) spotlightEl.hidden = true;
      syncScrollLockClass();
      return;
    }
    const step = STEPS[tour.step];
    const elements = getSpotlightElements(step);
    const rect = getUnionRect(elements);
    syncScrollLockClass();
    if (!rect) {
      spotlightEl.hidden = true;
      tour.lockedBounds = null;
      return;
    }

    if (allowReframe) {
      reframeSpotlightIfNeeded(elements, rect);
    } else {
      refreshLockedBoundsFromRect(rect);
    }

    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const top = rect.top - pad;
    const left = rect.left - pad;
    const right = rect.right + pad;
    const bottom = rect.bottom + pad;

    const cTop = Math.max(0, Math.min(vh, top));
    const cBottom = Math.max(cTop, Math.min(vh, bottom));
    const cLeft = Math.max(0, Math.min(vw, left));
    const cRight = Math.max(cLeft, Math.min(vw, right));

    const shadeTop = spotlightEl.querySelector('[data-shade="top"]');
    const shadeBottom = spotlightEl.querySelector('[data-shade="bottom"]');
    const shadeLeft = spotlightEl.querySelector('[data-shade="left"]');
    const shadeRight = spotlightEl.querySelector('[data-shade="right"]');
    const ring = spotlightEl.querySelector('[data-ring]');

    shadeTop.style.cssText = `top:0;left:0;width:${vw}px;height:${cTop}px;`;
    shadeBottom.style.cssText = `top:${cBottom}px;left:0;width:${vw}px;height:${Math.max(0, vh - cBottom)}px;`;
    shadeLeft.style.cssText = `top:${cTop}px;left:0;width:${cLeft}px;height:${Math.max(0, cBottom - cTop)}px;`;
    shadeRight.style.cssText = `top:${cTop}px;left:${cRight}px;width:${Math.max(0, vw - cRight)}px;height:${Math.max(0, cBottom - cTop)}px;`;

    ring.style.top = `${top}px`;
    ring.style.left = `${left}px`;
    ring.style.width = `${Math.max(0, right - left)}px`;
    ring.style.height = `${Math.max(0, bottom - top)}px`;

    spotlightEl.hidden = false;
  }

  function scheduleSpotlightLayout(allowReframe = false) {
    if (allowReframe) pendingReframe = true;
    if (layoutRaf !== null) return;
    layoutRaf = window.requestAnimationFrame(() => {
      const shouldReframe = pendingReframe;
      pendingReframe = false;
      layoutRaf = null;
      syncReviewCallouts();
      updateSpotlightPosition(shouldReframe);
    });
  }

  function scrollTargetIntoView(targets, scrollBlock = 'center') {
    const step = STEPS[tour.step];
    const elements = targets?.length ? targets : getSpotlightElements(step);
    if (!elements.length) return;
    const rect = getUnionRect(elements);
    if (!rect) return;
    const behavior = prefersReducedMotion() ? 'instant' : 'smooth';

    if (scrollBlock === 'start') {
      const topbar = $('.topbar');
      const topbarPos = topbar ? window.getComputedStyle(topbar).position : '';
      const headerOffset =
        topbar && (topbarPos === 'fixed' || topbarPos === 'sticky')
          ? topbar.getBoundingClientRect().height + 16
          : 20;
      const targetTop = Math.max(0, Math.round(window.scrollY + rect.top - headerOffset));
      programmaticScrollTo(targetTop, behavior);
    } else {
      const frame = computeSpotlightFrame(rect);
      if (isStepScrollLocked(step)) {
        tour.lockedBounds = { minY: frame.minY, maxY: frame.maxY };
        tour.lastGeomKey = [
          tour.step,
          Math.round(frame.docTop),
          Math.round(frame.docBottom),
          window.innerWidth,
          window.innerHeight,
          0
        ].join(':');
      }
      programmaticScrollTo(frame.idealY, behavior);
    }
    window.setTimeout(() => scheduleSpotlightLayout(false), 120);
    window.setTimeout(() => scheduleSpotlightLayout(false), 380);
  }

  function enforceLockedScrollBounds() {
    if (!isStepScrollLocked()) return;
    if (performance.now() < tour.programmaticScrollUntil) return;
    const bounds = tour.lockedBounds;
    if (!bounds) return;
    const curY = window.scrollY;
    if (curY < bounds.minY - 2) {
      programmaticScrollTo(bounds.minY, 'instant');
    } else if (curY > bounds.maxY + 2) {
      programmaticScrollTo(bounds.maxY, 'instant');
    }
  }

  function applyBoundedScrollDelta(deltaPx) {
    const bounds = tour.lockedBounds;
    if (!bounds || bounds.maxY <= bounds.minY + 1) return false;
    const curY = window.scrollY;
    const nextY = Math.max(bounds.minY, Math.min(bounds.maxY, curY + deltaPx));
    if (Math.abs(nextY - curY) > 0.5) {
      programmaticScrollTo(nextY, 'instant');
      scheduleSpotlightLayout(false);
    }
    return true;
  }

  function handleLockedWheel(event) {
    if (!isStepScrollLocked()) return;
    if (event.ctrlKey) return; // Cho phép phóng to/thu nhỏ trình duyệt
    let deltaPx = event.deltaY;
    if (event.deltaMode === 1) deltaPx *= 32;
    else if (event.deltaMode === 2) deltaPx *= window.innerHeight * 0.85;

    if (canScrollInsideTarget(event.target, deltaPx)) return;
    event.preventDefault();
    applyBoundedScrollDelta(deltaPx);
  }

  function handleLockedTouchStart(event) {
    lastTouchY = event.touches?.[0]?.clientY ?? null;
  }

  function handleLockedTouchMove(event) {
    if (!isStepScrollLocked()) return;
    if (!event.touches || event.touches.length !== 1) return;
    const curY = event.touches[0].clientY;
    const deltaY = lastTouchY === null ? 0 : lastTouchY - curY;
    lastTouchY = curY;

    if (canScrollInsideTarget(event.target, deltaY)) return;
    event.preventDefault();
    if (Math.abs(deltaY) > 0.5) {
      applyBoundedScrollDelta(deltaY);
    }
  }

  function handleLockedKeydown(event) {
    if (!isStepScrollLocked()) return;
    const key = event.key;
    const scrollKeys = new Set([' ', 'Spacebar', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End']);
    if (!scrollKeys.has(key)) return;

    const target = event.target;
    const tag = target?.tagName || '';
    const isEditable =
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target?.isContentEditable ||
      target?.getAttribute?.('role') === 'combobox' ||
      target?.getAttribute?.('role') === 'listbox';
    if (isEditable) return;

    if (tag === 'INPUT') {
      const type = String(target.type || 'text').toLowerCase();
      if (type !== 'radio' && type !== 'checkbox' && type !== 'button' && type !== 'submit') {
        return; // Đang gõ trong ô nhập liệu
      }
      if ((type === 'radio' || type === 'checkbox') && (key === ' ' || key === 'Spacebar' || key === 'ArrowUp' || key === 'ArrowDown')) {
        return; // Đang chọn radio/checkbox bằng bàn phím
      }
    }

    const isInteractiveBtn =
      tag === 'BUTTON' || tag === 'A' || target?.getAttribute?.('role') === 'button' || target?.id === 'onb-bubble';
    if (isInteractiveBtn && (key === ' ' || key === 'Spacebar')) {
      return; // Phím Space kích hoạt nút / bong bóng hướng dẫn
    }

    event.preventDefault();
    const bounds = tour.lockedBounds;
    if (!bounds || bounds.maxY <= bounds.minY + 1) return;
    const stepPx = key === 'ArrowDown' ? 64 : key === 'ArrowUp' ? -64
      : key === 'PageDown' || key === ' ' || key === 'Spacebar' ? Math.round(window.innerHeight * 0.65)
      : key === 'PageUp' ? -Math.round(window.innerHeight * 0.65)
      : key === 'End' ? bounds.maxY - window.scrollY
      : bounds.minY - window.scrollY;
    applyBoundedScrollDelta(stepPx);
  }

  function handleWindowScroll() {
    enforceLockedScrollBounds();
    scheduleSpotlightLayout(false);
  }

  function nudgeBubble() {
    const bubble = guideEl?.querySelector('#onb-bubble');
    if (!bubble || prefersReducedMotion()) return;
    bubble.classList.remove('is-nudge');
    void bubble.offsetWidth;
    bubble.classList.add('is-nudge');
  }

  function renderBubbleContent() {
    if (!guideEl) return;
    const step = STEPS[tour.step];
    if (!step) return;

    const badge = guideEl.querySelector('#onb-step-badge');
    const title = guideEl.querySelector('#onb-bubble-title');
    const text = guideEl.querySelector('#onb-bubble-text');
    const warn = guideEl.querySelector('#onb-bubble-warn');
    const cue = guideEl.querySelector('#onb-bubble-cue');
    const prevBtn = guideEl.querySelector('#onb-prev-btn');

    badge.textContent = `Bước ${tour.step + 1}/${STEPS.length}`;
    title.textContent = step.title;
    if (prevBtn) {
      const shouldHide = tour.step <= 0;
      const hadFocus = shouldHide && document.activeElement === prevBtn;
      prevBtn.hidden = shouldHide;
      if (hadFocus) {
        guideEl.querySelector('#onb-next-btn')?.focus?.({ preventScroll: true });
      }
    }

    let bodyCopy = step.text;
    let cueCopy = step.cue;
    if (step.id === 'location' && isLocationConfirmed()) {
      cueCopy = 'Địa chỉ đã xác nhận · bấm ▶▶ để sang Bước 3';
    } else if (step.id === 'search') {
      const sug = inspectSuggestionState();
      if (sug.phase === 'feasible') {
        bodyCopy = 'Đã có phương án khả thi! Bấm ▶▶ để xem và điều chỉnh bảng kế hoạch.';
        cueCopy = 'Sẵn sàng · bấm ▶▶ sang Bước 8';
      } else if (sug.phase === 'running') {
        bodyCopy = 'Bếp đang tìm thực đơn và giỏ mua phù hợp. Chờ một chút cho đến khi có kết quả nhé.';
        cueCopy = 'Đang tìm phương án…';
      }
    }

    text.textContent = bodyCopy;
    cue.textContent = cueCopy;

    if (tour.warning) {
      warn.textContent = tour.warning;
      warn.hidden = false;
    } else {
      warn.textContent = '';
      warn.hidden = true;
    }
  }

  function resolveNonSkippedStep(targetIdx, direction = 1) {
    let next = Math.max(0, Math.min(STEPS.length - 1, targetIdx));
    const dir = direction < 0 ? -1 : 1;
    while (
      next >= 0 &&
      next <= STEPS.length - 1 &&
      typeof STEPS[next]?.isSkipped === 'function' &&
      STEPS[next].isSkipped()
    ) {
      if ((dir > 0 && next >= STEPS.length - 1) || (dir < 0 && next <= 0)) break;
      next += dir;
    }
    return next;
  }

  function transitionToStep(targetIdx, warning = '', direction = 1) {
    const clamped = resolveNonSkippedStep(targetIdx, direction);
    const prevId = STEPS[tour.step]?.id;
    const nextId = STEPS[clamped]?.id;

    tour.step = clamped;
    tour.warning = warning;
    tour.lastScrolledStep = -1;
    tour.lockedBounds = null;
    tour.lastGeomKey = '';

    if (nextId === 'location') {
      tour.locationConfirmedPrev = isLocationConfirmed();
    }
    if (nextId === 'search') {
      tour.suggestionPhasePrev = inspectSuggestionState().phase;
    }
    if (nextId === 'review' && prevId !== 'review') {
      tour.dismissedReviewCallouts.clear();
    }
    if (prevId === 'review' && nextId !== 'review') {
      clearReviewCallouts();
    }

    writeSavedTourStep();
    syncTourView(true);
  }

  function checkSuggestionFeedbackAndRoute() {
    if (!tour.active || A.tab !== 'setup' || A.account?.isGuest) return;
    const step = STEPS[tour.step];
    if (!step) return;

    // Bước 2 (Nơi ở): tự động chuyển sang Bước 3 ngay khi chuyển từ chưa xác nhận -> đã xác nhận
    if (step.id === 'location') {
      const prevConfirmed = tour.locationConfirmedPrev;
      const nowConfirmed = isLocationConfirmed();
      if (!prevConfirmed && nowConfirmed) {
        tour.locationConfirmedPrev = true;
        const basicsIdx = stepIndexById('basics');
        transitionToStep(basicsIdx >= 0 ? basicsIdx : 2, '');
        return;
      }
      tour.locationConfirmedPrev = nowConfirmed;
      if ((tour.warning && nowConfirmed) || prevConfirmed !== nowConfirmed) {
        if (nowConfirmed) tour.warning = '';
        renderBubbleContent();
      }
      return;
    }

    const sug = inspectSuggestionState();
    if (sug.phase === 'running' || sug.phase === 'feasible') {
      tour.lastInfeasibleSig = '';
    }

    // Nếu đề xuất trả về không khả thi ở Bước 7 / 8 / 9 -> quay lại Bước 3 gợi ý tăng ngân sách / giảm ngày
    if ((step.id === 'search' || step.id === 'review' || step.id === 'accept') && sug.phase === 'infeasible') {
      if (sug.signature && sug.signature !== tour.lastInfeasibleSig) {
        tour.lastInfeasibleSig = sug.signature;
        const basicsIdx = stepIndexById('basics');
        transitionToStep(
          basicsIdx >= 0 ? basicsIdx : 2,
          'Chưa tìm được phương án phù hợp với ngân sách hoặc điều kiện hiện tại. ' +
          'Bạn hãy thử tăng tổng ngân sách hoặc giảm số ngày, rồi tìm lại phương án nhé!'
        );
        nudgeBubble();
        return;
      }
    }

    // Bước 7 (Tìm phương án): khi phase chuyển sang 'feasible' -> tự động sang Bước 8 (Điều chỉnh bảng kế hoạch)
    if (step.id === 'search') {
      const prevPhase = tour.suggestionPhasePrev;
      tour.suggestionPhasePrev = sug.phase;
      if (sug.phase === 'feasible' && prevPhase !== 'feasible') {
        const reviewIdx = stepIndexById('review');
        transitionToStep(reviewIdx >= 0 ? reviewIdx : 7, '');
        return;
      }
      if ((sug.phase === 'running' || sug.phase === 'feasible') && tour.warning) {
        tour.warning = '';
      }
      renderBubbleContent();
      return;
    }

    if (step.id === 'review') {
      if (sug.phase === 'feasible' && tour.warning) {
        tour.warning = '';
        renderBubbleContent();
      }
      syncReviewCallouts();
      return;
    }

    if (step.id === 'basics' && tour.warning && isBasicsValid() && !tour.warning.includes('ngân sách hoặc điều kiện hiện tại')) {
      tour.warning = '';
      renderBubbleContent();
    }
  }

  function onFormFieldEdit() {
    scheduleSpotlightLayout(true);
    checkSuggestionFeedbackAndRoute();
  }

  function attachFormObservers() {
    const form = $('#plan-form');
    if (form === observedFormNode) return;

    if (observedFormNode) {
      observedFormNode.removeEventListener('input', onFormFieldEdit);
      observedFormNode.removeEventListener('change', onFormFieldEdit);
    }
    if (formObserver) {
      formObserver.disconnect();
      formObserver = null;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    observedFormNode = form || null;
    if (!form) return;

    form.addEventListener('input', onFormFieldEdit);
    form.addEventListener('change', onFormFieldEdit);

    formObserver = new MutationObserver(mutations => {
      if (mutatingReviewDom) return;
      const relevant = mutations.some(m => {
        const t = m.target;
        if (t && t.nodeType === 1 && t.closest('.onb-callout')) return false;
        return true;
      });
      if (!relevant) return;
      scheduleSpotlightLayout(true);
      checkSuggestionFeedbackAndRoute();
    });
    formObserver.observe(form, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['hidden', 'disabled', 'aria-busy', 'class']
    });

    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(() => {
        if (mutatingReviewDom) return;
        scheduleSpotlightLayout(true);
      });
      resizeObserver.observe(form);
    }
  }

  function detachFormObservers() {
    if (observedFormNode) {
      observedFormNode.removeEventListener('input', onFormFieldEdit);
      observedFormNode.removeEventListener('change', onFormFieldEdit);
    }
    if (formObserver) {
      formObserver.disconnect();
      formObserver = null;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    observedFormNode = null;
  }

  function syncTourView(forceScroll = false) {
    if (!tour.active || !A.loaded || !A.account?.id || A.account.isGuest) {
      hideTourVisuals();
      detachFormObservers();
      return;
    }

    if (A.tab !== 'setup') {
      hideTourVisuals();
      detachFormObservers();
      return;
    }

    const form = $('#plan-form');
    if (!form) {
      ensureTourDom();
      hideFloatingToolsForTour();
      if (spotlightEl) spotlightEl.hidden = true;
      clearReviewCallouts();
      document.body.classList.remove('onb-scroll-locked');
      tour.lockedBounds = null;
      guideEl.hidden = false;
      renderBubbleContent();
      return;
    }

    // Nếu bước hiện tại bị ẩn (ví dụ Bước 6 khi người dùng chọn "Không có tủ lạnh") -> tự bỏ qua
    const activeStep = STEPS[tour.step];
    if (typeof activeStep?.isSkipped === 'function' && activeStep.isSkipped()) {
      const nextStepIdx = resolveNonSkippedStep(tour.step + 1);
      if (nextStepIdx !== tour.step) {
        transitionToStep(nextStepIdx, '');
        return;
      }
    }

    ensureTourDom();
    hideFloatingToolsForTour();
    attachFormObservers();
    guideEl.hidden = false;
    renderBubbleContent();

    const step = STEPS[tour.step];
    if (step?.id === 'review') {
      syncReviewCallouts();
    } else {
      clearReviewCallouts();
    }

    syncScrollLockClass();

    const elements = getSpotlightElements(step);
    if (forceScroll || tour.lastScrolledStep !== tour.step) {
      tour.lastScrolledStep = tour.step;
      tour.lastGeomKey = '';
      scrollTargetIntoView(elements, step?.scrollBlock || 'center');
    }
    updateSpotlightPosition(false);
  }

  function advanceStep() {
    if (!tour.active || A.tab !== 'setup' || A.account?.isGuest) return;
    const step = STEPS[tour.step];
    if (!step) return;

    if (step.required && typeof step.check === 'function' && !step.check()) {
      const hint = typeof step.missingHint === 'function' ? step.missingHint() : step.missingHint;
      tour.warning = hint || 'Hãy hoàn tất bước hiện tại trước khi tiếp tục nhé.';
      renderBubbleContent();
      nudgeBubble();
      const elements = getSpotlightElements(step);
      scrollTargetIntoView(elements, step.scrollBlock || 'center');
      return;
    }

    if (tour.step < STEPS.length - 1) {
      transitionToStep(tour.step + 1, '', 1);
    }
  }

  function goBackStep() {
    if (!tour.active || A.tab !== 'setup' || A.account?.isGuest) return;
    if (tour.step <= 0) return;
    transitionToStep(tour.step - 1, '', -1);
  }

  function startTour(initialStep = 0) {
    if (!A.loaded || !A.account?.id || A.account.isGuest) return;
    if (A.state?.hasPlan) return;

    if (!tour.active) {
      const panel = $('#chat-panel');
      tour.chatWasOpen = Boolean(panel && !panel.hidden);
    }
    tour.active = true;
    tour.step = Math.max(0, Math.min(STEPS.length - 1, initialStep));
    tour.warning = '';
    tour.lastInfeasibleSig = '';
    tour.lastScrolledStep = -1;
    tour.locationConfirmedPrev = isLocationConfirmed();
    tour.suggestionPhasePrev = inspectSuggestionState().phase;
    tour.dismissedReviewCallouts.clear();
    writeSavedTourStep();

    if (A.tab !== 'setup') {
      A.go('setup', true);
    } else {
      syncTourView(true);
    }
  }

  function stopTour(restoreChatIfOpen = true) {
    tour.active = false;
    tour.step = 0;
    tour.warning = '';
    tour.lastInfeasibleSig = '';
    tour.lastScrolledStep = -1;
    tour.locationConfirmedPrev = false;
    tour.suggestionPhasePrev = 'idle';
    tour.dismissedReviewCallouts.clear();
    clearSavedTourStep();
    detachFormObservers();
    clearReviewCallouts();
    if (spotlightEl) spotlightEl.hidden = true;
    if (guideEl) guideEl.hidden = true;
    restoreFloatingTools(restoreChatIfOpen);
  }

  async function requestExitTour() {
    if (!tour.active) return;
    const agreed = await A.confirm(
      'Thoát hướng dẫn người mới?',
      'Bạn vẫn có thể tự điền biểu mẫu Thiết lập kế hoạch bình thường. Nếu chưa lưu kế hoạch, bảng trợ giúp sẽ hiện lại ở trang Tổng quan.'
    );
    if (!agreed) return;
    stopTour(true);
  }

  /* ---------- Phần 4: Hộp chúc mừng (<dialog>) & Pháo hoa canvas thuần ---------- */
  let fireworksRaf = null;
  let fireworksResizeHandler = null;

  function scrollPageToTop() {
    const scrollables = [
      document.scrollingElement,
      document.documentElement,
      document.body,
      $('#main'),
      $('.main-content')
    ];
    for (const el of scrollables) {
      if (el && typeof el.scrollTop === 'number' && el.scrollTop !== 0) {
        el.scrollTop = 0;
      }
    }
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
  }

  function stopFireworks(canvas) {
    if (fireworksRaf !== null) {
      window.cancelAnimationFrame(fireworksRaf);
      fireworksRaf = null;
    }
    if (fireworksResizeHandler) {
      window.removeEventListener('resize', fireworksResizeHandler);
      fireworksResizeHandler = null;
    }
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function startFireworks(canvas) {
    stopFireworks(canvas);
    if (!canvas || prefersReducedMotion()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = document.documentElement.dataset.theme === 'dark';
    const palette = isDark
      ? ['#68C593', '#84D3A8', '#F4CA7A', '#F1F5F2', '#A8E0BE']
      : ['#265336', '#3B7D52', '#D49A3A', '#F4CA7A', '#F9F6EE'];

    let width = 0;
    let height = 0;
    let dpr = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    fireworksResizeHandler = resize;
    window.addEventListener('resize', resize);

    const launchSchedule = [
      { delay: 80, xFrac: 0.22, targetYFrac: 0.26, color: palette[0] },
      { delay: 320, xFrac: 0.78, targetYFrac: 0.24, color: palette[2] },
      { delay: 680, xFrac: 0.5, targetYFrac: 0.18, color: palette[1] },
      { delay: 1050, xFrac: 0.3, targetYFrac: 0.3, color: palette[3] },
      { delay: 1450, xFrac: 0.72, targetYFrac: 0.28, color: palette[0] },
      { delay: 1920, xFrac: 0.18, targetYFrac: 0.22, color: palette[2] },
      { delay: 2300, xFrac: 0.84, targetYFrac: 0.25, color: palette[4] }
    ];

    const rockets = [];
    const particles = [];
    const startTime = performance.now();
    const MAX_DURATION_MS = 4500;
    let lastTime = startTime;
    let nextLaunchIdx = 0;

    function spawnRocket(cfg) {
      const startX = width * cfg.xFrac + (Math.random() - 0.5) * 32;
      const targetY = height * cfg.targetYFrac;
      rockets.push({
        x: startX,
        y: height + 10,
        vx: (Math.random() - 0.5) * 35,
        vy: -(height - targetY) * 1.45,
        targetY,
        color: cfg.color,
        trail: []
      });
    }

    function burst(x, y, primaryColor) {
      const count = 30;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
        const speed = 75 + Math.random() * 145;
        const color = i % 3 === 0 ? palette[(i + 2) % palette.length] : primaryColor;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 20,
          size: 2.2 + Math.random() * 2.2,
          alpha: 1,
          decay: 0.45 + Math.random() * 0.35,
          color
        });
      }
    }

    function tick(now) {
      const elapsed = now - startTime;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      while (nextLaunchIdx < launchSchedule.length && elapsed >= launchSchedule[nextLaunchIdx].delay) {
        spawnRocket(launchSchedule[nextLaunchIdx]);
        nextLaunchIdx++;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 6) r.trail.shift();

        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 260 * dt;

        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        for (let t = 0; t < r.trail.length; t++) {
          const pt = r.trail[t];
          if (t === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.lineTo(r.x, r.y);
        ctx.stroke();

        ctx.fillStyle = r.color;
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (r.y <= r.targetY || r.vy >= -20) {
          burst(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= 0.982;
        p.vy = p.vy * 0.985 + 150 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha -= p.decay * dt;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const stillGoing =
        elapsed < MAX_DURATION_MS &&
        (nextLaunchIdx < launchSchedule.length || rockets.length > 0 || particles.length > 0);

      if (stillGoing && celebrationDialog?.open) {
        fireworksRaf = window.requestAnimationFrame(tick);
      } else {
        stopFireworks(canvas);
      }
    }

    fireworksRaf = window.requestAnimationFrame(tick);
  }

  function ensureCelebrationDialog() {
    if (celebrationDialog && celebrationDialog.isConnected) return celebrationDialog;

    const dialog = document.createElement('dialog');
    dialog.id = 'onb-celebration-dialog';
    dialog.className = 'onb-celebration-dialog';
    dialog.setAttribute('aria-labelledby', 'onb-celebration-title');
    dialog.innerHTML =
      '<canvas class="onb-fireworks-canvas" aria-hidden="true"></canvas>' +
      '<div class="panel onb-celebration-card">' +
        `<button type="button" class="icon-btn onb-celebration-close" id="onb-celebration-x" aria-label="Đóng">${A.icon('close')}</button>` +
        `<div class="onb-celebration-emblem" aria-hidden="true">${SPARKLE_SVG}</div>` +
        '<h1 class="onb-celebration-title" id="onb-celebration-title">Chúc mừng bạn! 🎉</h1>' +
        '<p class="onb-celebration-text">' +
          'Bạn đã tạo xong kế hoạch ăn uống hoàn chỉnh với ngân sách ' +
          '<strong class="number" id="onb-celebration-budget"></strong> ' +
          'cho <strong class="number" id="onb-celebration-days"></strong> ngày.' +
        '</p>' +
        '<div class="onb-celebration-actions">' +
          '<button type="button" class="btn primary" id="onb-celebration-ok" autofocus>Tuyệt vời cú mèo!</button>' +
        '</div>' +
      '</div>';

    const closeBtn = dialog.querySelector('#onb-celebration-x');
    const okBtn = dialog.querySelector('#onb-celebration-ok');
    const canvas = dialog.querySelector('.onb-fireworks-canvas');

    closeBtn.addEventListener('click', () => dialog.close('close'));
    okBtn.addEventListener('click', () => dialog.close('ok'));

    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
      stopFireworks(canvas);
      const topFocusTarget =
        document.querySelector('#sx-save-result [data-open-saved-menu]') ||
        document.querySelector('#main');
      if (topFocusTarget && typeof topFocusTarget.focus === 'function') {
        topFocusTarget.focus({ preventScroll: true });
      }
      scrollPageToTop();
      window.requestAnimationFrame(() => scrollPageToTop());
    });

    document.body.appendChild(dialog);
    celebrationDialog = dialog;
    return dialog;
  }

  function openCelebrationModal(budget, days) {
    const dialog = ensureCelebrationDialog();
    const budgetEl = dialog.querySelector('#onb-celebration-budget');
    const daysEl = dialog.querySelector('#onb-celebration-days');
    const canvas = dialog.querySelector('.onb-fireworks-canvas');
    const okBtn = dialog.querySelector('#onb-celebration-ok');

    budgetEl.textContent = A.money(Number(budget));
    daysEl.textContent = String(Number(days));

    if (!dialog.open) {
      dialog.showModal();
    }
    okBtn?.focus?.();
    startFireworks(canvas);
  }

  function completeTourWithCelebration(saved) {
    const budget = Number(saved?.budget);
    const days = Number(saved?.days);
    if (!Number.isFinite(budget) || !Number.isFinite(days) || days < 1) return;

    const planKey = String(saved?.planId || `${budget}:${days}:${A.state?.version ?? ''}`);
    if (tour.lastCelebratedPlanId === planKey) return;
    tour.lastCelebratedPlanId = planKey;

    newUserCache.accountId = A.account?.id || null;
    newUserCache.version = A.state?.version ?? null;
    newUserCache.isNew = false;

    stopTour(true);
    openCelebrationModal(budget, days);
  }

  function checkServerPlanSavedCompletion() {
    if (!tour.active || !A.loaded || !A.account?.id || A.account.isGuest) return false;
    if (
      A.state?.hasPlan === true &&
      A.state?.planId &&
      Number.isFinite(Number(A.state.budget)) &&
      Number.isFinite(Number(A.state.days))
    ) {
      completeTourWithCelebration({
        budget: A.state.budget,
        days: A.state.days,
        planId: A.state.planId
      });
      return true;
    }
    return false;
  }

  /* ---------- Đồng bộ theo vòng đời tab & tài khoản ---------- */
  function syncAll() {
    syncScheduled = false;
    if (!A.loaded) return;

    const currentAccountId = A.account?.id ?? null;
    const currentIsGuest = Boolean(A.account?.isGuest);
    if (currentAccountId !== lastAccountId) {
      lastAccountId = currentAccountId;
      lastAccountIsGuest = currentIsGuest;
      dismissedOnOverviewVisit = false;
      resetNewUserCache();
      if (!currentAccountId || currentIsGuest) {
        if (tour.active) stopTour(true);
      }
    } else if (currentIsGuest !== lastAccountIsGuest) {
      lastAccountIsGuest = currentIsGuest;
      dismissedOnOverviewVisit = false;
      if (currentIsGuest && tour.active) stopTour(true);
    }

    if (lastObservedTab === 'overview' && A.tab !== 'overview') {
      dismissedOnOverviewVisit = false;
    }
    lastObservedTab = A.tab;

    if (checkServerPlanSavedCompletion()) {
      removeOverviewCard();
      return;
    }

    if (A.tab === 'overview') {
      void syncOverviewCard();
    } else {
      removeOverviewCard();
    }

    if (tour.active) {
      syncTourView(false);
    } else {
      hideTourVisuals();
      detachFormObservers();
    }
  }

  function scheduleSync() {
    if (syncScheduled) return;
    syncScheduled = true;
    Promise.resolve().then(syncAll);
  }

  async function tryResumeTourFromSession() {
    if (!A.loaded || !A.account?.id || A.account.isGuest) {
      clearSavedTourStep();
      return;
    }
    const savedStep = readSavedTourStep(A.account.id);
    if (savedStep === null) return;
    const isNew = await resolveIsNewUser();
    if (!isNew || !A.account?.id || A.account.isGuest) {
      clearSavedTourStep();
      return;
    }
    tour.active = true;
    tour.step = savedStep;
    tour.warning = '';
    tour.lastScrolledStep = -1;
    tour.locationConfirmedPrev = isLocationConfirmed();
    tour.suggestionPhasePrev = inspectSuggestionState().phase;
    tour.dismissedReviewCallouts.clear();
    syncTourView(true);
  }

  function installObservers() {
    if (initialized) return;
    initialized = true;

    if (typeof A.render === 'function' && !A.render.__onbWrapped) {
      const originalRender = A.render;
      const wrappedRender = function () {
        const result = originalRender.apply(this, arguments);
        scheduleSync();
        return result;
      };
      wrappedRender.__onbWrapped = true;
      A.render = wrappedRender;
    }

    if (typeof A.header === 'function' && !A.header.__onbWrapped) {
      const originalHeader = A.header;
      const wrappedHeader = function () {
        const result = originalHeader.apply(this, arguments);
        if (A.loaded) scheduleSync();
        return result;
      };
      wrappedHeader.__onbWrapped = true;
      A.header = wrappedHeader;
    }

    const view = $('#view');
    if (view && !viewObserver) {
      viewObserver = new MutationObserver(() => scheduleSync());
      viewObserver.observe(view, { childList: true });
    }

    window.addEventListener('scroll', handleWindowScroll, { passive: true });
    window.addEventListener('resize', () => scheduleSpotlightLayout(true));
    window.addEventListener('wheel', handleLockedWheel, { passive: false });
    window.addEventListener('touchstart', handleLockedTouchStart, { passive: true });
    window.addEventListener('touchmove', handleLockedTouchMove, { passive: false });
    document.addEventListener('keydown', handleLockedKeydown);

    document.addEventListener('bep:plan-saved', event => {
      if (!tour.active || A.account?.isGuest) return;
      const detail = event?.detail || {};
      const budget = Number.isFinite(Number(detail.budget)) ? Number(detail.budget) : A.state?.budget;
      const days = Number.isFinite(Number(detail.days)) ? Number(detail.days) : A.state?.days;
      completeTourWithCelebration({
        budget,
        days,
        planId: detail.planId || A.state?.planId
      });
    });

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!tour.active || A.tab !== 'setup' || A.account?.isGuest) return;
      if (document.querySelector('dialog[open]')) return;
      const activeSearch = document.activeElement?.closest?.('[data-sx-picker]');
      if (activeSearch && !activeSearch.querySelector('.sx-suggestions')?.hidden) return;
      event.preventDefault();
      void requestExitTour();
    });
  }

  function boot() {
    installObservers();
    scheduleSync();
    void tryResumeTourFromSession();
  }

  document.addEventListener('app-ready', boot);
  if (A.loaded) boot();

  A.onboarding = {
    isActive: () => tour.active,
    currentStep: () => tour.step,
    isScrollLocked: () => isStepScrollLocked(),
    steps: STEPS.map(s => ({ id: s.id, title: s.title, required: s.required }))
  };
})();

(function () {
  'use strict';

  const A = window.UI;
  const {esc, icon, money} = A;
  const qty = typeof A.qty === 'function' ? A.qty : (v, u) => `${v} ${u}`;

  const LOCAL_ICONS = {
    flame: 'M12 2c.5 4-2.5 6-2.5 9.5a4.5 4.5 0 0 0 9 0c0-3.2-2-5.4-3.3-7.5-.3 1.7-1.4 2.8-2.2 3.1C13.4 5.2 13 3.4 12 2Z',
    star: 'M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9Z',
    trophy: 'M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v5M8 21h8'
  };

  function svgIcon(name, cls = '') {
    if (LOCAL_ICONS[name]) {
      return `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${LOCAL_ICONS[name]}"/></svg>`;
    }
    return icon(name, cls);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
  }

  function safeImageName(file) {
    if (typeof file !== 'string') return null;
    const trimmed = file.trim();
    if (!trimmed || /[\\/]/.test(trimmed) || trimmed === '.' || trimmed === '..') return null;
    return trimmed;
  }

  function dishPhoto(image, alt, cls = '') {
    const safe = safeImageName(image);
    if (!safe) {
      return `<div class="overview-photo-empty ${cls}" aria-hidden="true">${icon('bowl')}</div>`;
    }
    return `<img class="${cls}" src="assets/images/${encodeURIComponent(safe)}" alt="${esc(alt)}" loading="lazy">`;
  }

  function vietnamHour() {
    return new Date(Date.now() + 7 * 3600000).getUTCHours();
  }

  function greetingByHour(hour) {
    if (hour >= 5 && hour < 11) return 'Chào buổi sáng';
    if (hour >= 11 && hour < 14) return 'Chào buổi trưa';
    if (hour >= 14 && hour < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
  }

  function displayName() {
    const raw = typeof A.account?.display_name === 'string' ? A.account.display_name.trim() : '';
    return raw || 'bạn';
  }

  function cycleRange(s) {
    const start = Number.isInteger(s.cycleFinance?.start)
      ? s.cycleFinance.start
      : Math.floor((Math.max(1, Number(s.day) || 1) - 1) / 3) * 3 + 1;
    const end = Number.isInteger(s.cycleFinance?.end)
      ? s.cycleFinance.end
      : Math.min(Math.max(start, Number(s.days) || start), start + 2);
    return {start, end};
  }

  function currentCycleStatus(s) {
    const demo = window.Demo;
    if (demo && typeof demo.cycleStatus === 'function') {
      return demo.cycleStatus(s, s.day);
    }
    const found = Array.isArray(s.cycles)
      ? s.cycles.find(c => c && Number.isInteger(c.start) && Number.isInteger(c.end) && s.day >= c.start && s.day <= c.end)
      : null;
    return found?.status || null;
  }

  function isCatalogReady() {
    return !A.catalogView || typeof A.catalogView.ready !== 'function' || A.catalogView.ready();
  }

  function lookupDish(dishId) {
    if (!isCatalogReady()) return null;
    const demo = window.Demo;
    if (demo && typeof demo.dish === 'function') return demo.dish(dishId);
    if (Array.isArray(demo?.dishes)) {
      return demo.dishes.find(d => d && String(d.id) === String(dishId)) || null;
    }
    return null;
  }

  function preferredSlotForHour(count, hour) {
    if (count <= 1) return 0;
    if (count === 2) return hour < 15 ? 0 : 1;
    if (hour < 10) return 0;
    if (hour < 15) return 1;
    if (count >= 4 && hour < 17) return 2;
    return count - 1;
  }

  /**
   * Tổng hợp trạng thái các bữa ăn hôm nay từ dailyMenus + dishReviews (+ fallback legacy cookedSlots).
   */
  function summarizeTodayMeals(s, nowHour = vietnamHour()) {
    const dayKey = String(s.day ?? 1);
    const rawSlots = Array.isArray(s.dailyMenus?.[dayKey]) ? s.dailyMenus[dayKey] : [];
    const slotCount = rawSlots.length || Math.max(0, Number(s.meals) || 0);
    const labels = typeof A.getMealLabels === 'function'
      ? A.getMealLabels(slotCount || 3)
      : (slotCount === 2 ? ['Bữa trưa', 'Bữa tối'] : ['Bữa sáng', 'Bữa trưa', 'Bữa tối']);
    const catalogReady = isCatalogReady();
    const dishReviews = s.dishReviews && typeof s.dishReviews === 'object' ? s.dishReviews : {};
    const legacyCookedSet = new Set(Array.isArray(s.overview?.cookedSlots) ? s.overview.cookedSlots : []);

    let catalogMissing = !catalogReady;
    const meals = [];

    for (let slot = 0; slot < rawSlots.length; slot++) {
      const dishIds = Array.isArray(rawSlots[slot]) ? rawSlots[slot] : [];
      const items = [];
      let hasReviewEntry = false;
      let cookedCount = 0;
      const ratings = [];
      let totalCost = 0;
      let hasKnownCost = false;

      for (const id of dishIds) {
        const dish = lookupDish(id);
        if (!dish) catalogMissing = true;
        const rev = dishReviews[`${s.day}_${slot}_${id}`];
        if (rev) {
          hasReviewEntry = true;
          if (rev.cooked) cookedCount++;
          if (Number.isInteger(rev.rating) && rev.rating >= 1 && rev.rating <= 5) {
            ratings.push(rev.rating);
          }
        }
        if (dish && Number.isFinite(dish.cost)) {
          totalCost += dish.cost;
          hasKnownCost = true;
        }
        items.push({
          id,
          name: dish?.name || `Món #${id}`,
          cost: Number.isFinite(dish?.cost) ? dish.cost : null,
          image: safeImageName(dish?.image),
          available: dish ? dish.available !== false : true,
          found: Boolean(dish)
        });
      }

      let status = 'pending';
      if (dishIds.length > 0) {
        if (hasReviewEntry) {
          if (cookedCount === dishIds.length) status = 'done';
          else if (cookedCount > 0) status = 'partial';
        } else if (legacyCookedSet.has(slot)) {
          status = 'done';
          cookedCount = dishIds.length;
        }
      }

      const avgRating = ratings.length
        ? Math.round((ratings.reduce((acc, r) => acc + r, 0) / ratings.length) * 10) / 10
        : null;
      const mainItem = items[0] || null;
      const firstImage = items.map(i => i.image).find(Boolean) || null;

      meals.push({
        slot,
        label: labels[slot] || `Bữa ${slot + 1}`,
        items,
        mainId: mainItem?.found ? mainItem.id : null,
        names: items.map(i => i.name),
        image: firstImage,
        cost: hasKnownCost ? totalCost : null,
        totalDishes: dishIds.length,
        cookedDishes: cookedCount,
        status,
        rating: avgRating
      });
    }

    const totalMeals = meals.filter(m => m.totalDishes > 0).length;
    const doneMeals = meals.filter(m => m.status === 'done').length;
    let nextSlot = null;
    if (!s.completed && meals.length) {
      const start = preferredSlotForHour(meals.length, nowHour);
      const order = meals.map((_, idx) => idx);
      for (const idx of [...order.slice(start), ...order.slice(0, start)]) {
        const meal = meals[idx];
        if (meal.totalDishes > 0 && meal.status !== 'done') {
          nextSlot = meal.slot;
          break;
        }
      }
    }

    return {meals, totalMeals, doneMeals, nextSlot, catalogMissing};
  }

  /**
   * Tổng hợp tóm tắt ngân sách chu kỳ 3 ngày + burn-rate (an toàn với actual=0, thiếu planned, bội chi).
   */
  function summarizeBudget(s) {
    const BH = window.BudgetHistory;
    const bhSummary = BH && typeof BH.getSummary === 'function' ? BH.getSummary(s) : null;
    const fin = s.finance && s.finance.status === 'ready'
      ? s.finance
      : (bhSummary && bhSummary.status === 'ready' ? bhSummary : null);
    const demoSum = window.Demo && typeof window.Demo.summary === 'function' ? window.Demo.summary(s) : null;

    const initialBudget = Number.isFinite(fin?.initialBudget) ? fin.initialBudget : (Number.isFinite(s.budget) ? s.budget : 0);
    const spent = Number.isFinite(fin?.spent) ? fin.spent : (Number.isFinite(demoSum?.spent) ? demoSum.spent : 0);
    const remaining = Number.isFinite(fin?.remaining)
      ? fin.remaining
      : (Number.isFinite(demoSum?.remaining) ? demoSum.remaining : initialBudget - spent);
    const nextTripAllowance = fin && 'nextTripAllowance' in fin
      ? fin.nextTripAllowance
      : null;

    const range = cycleRange(s);
    const status = currentCycleStatus(s);
    const logs = Array.isArray(s.logs) ? s.logs : [];
    const receipt = logs.find(r => r && s.cycleFinance?.receiptId && r.id === s.cycleFinance.receiptId)
      || logs.find(r => r && Number.isInteger(r.day) && s.day >= r.day && s.day <= (r.coverageEnd ?? r.day))
      || null;

    const hasReceipt = Boolean(receipt && Number.isFinite(receipt.actual));
    const actual = hasReceipt ? receipt.actual : null;
    const plannedCandidate = receipt?.plannedPurchaseCost ?? receipt?.planned;
    const hasValidReceiptPlanned = hasReceipt
      && receipt.plannedSource === 'ingredients'
      && Number.isSafeInteger(plannedCandidate);
    const planned = hasValidReceiptPlanned ? plannedCandidate : null;
    const difference = hasReceipt && planned !== null ? planned - actual : null;

    let estimated = null;
    if (!hasReceipt && !s.completed) {
      const canShowEstimate = status === 'ready' || status === 'purchased' || s.cycleFinance?.mode === 'cycle';
      if (canShowEstimate && Number.isSafeInteger(s.cycleFinance?.estimated)) {
        estimated = s.cycleFinance.estimated;
      } else if (s.cycleFinance?.mode !== 'store-exact' && s.shoppingPolicy !== 'store-exact-v1' && Number.isSafeInteger(demoSum?.estimated)) {
        estimated = demoSum.estimated;
      }
    }

    const cycleScope = receipt?.coverageEnd != null
      ? `Đợt ngày ${receipt.day}–${receipt.coverageEnd}`
      : (receipt ? `Ngày ${receipt.day}` : `Đợt ngày ${range.start}–${range.end}`);

    const FA = window.FinanceAnalytics;
    const burnRate = FA && typeof FA.computeBurnRate === 'function' ? FA.computeBurnRate(s) : null;

    return {
      initialBudget,
      spent,
      remaining,
      isOverBudget: remaining < 0,
      nextTripAllowance,
      range,
      cycleScope,
      cycleStatus: status,
      hasReceipt,
      actual,
      planned,
      difference,
      estimated,
      burnRate: burnRate && burnRate.status === 'ready' ? burnRate : null
    };
  }

  /**
   * Chọn đúng 1 hành động ưu tiên nhất trong luồng chu kỳ 3 ngày.
   */
  function resolveNextStep(s, mealSummary, budgetSummary) {
    if (s.completed) {
      return {
        tone: 'done',
        title: 'Kế hoạch kỳ này đã hoàn tất',
        detail: 'Xem lại tổng kết chi tiêu và các món bạn đã tự nấu trong kỳ vừa qua.',
        ctaText: 'Xem lịch sử & thống kê',
        ctaAttr: 'data-go="history"'
      };
    }

    const status = budgetSummary.cycleStatus;
    const {start, end} = budgetSummary.range;
    if (status === 'needs_suggestion' || status === 'needs_recheck') {
      return {
        tone: 'action',
        title: status === 'needs_recheck'
          ? `Cần kiểm tra lại phương án mua đợt ngày ${start}–${end}`
          : `Tìm phương án thực đơn & cửa hàng cho đợt ngày ${start}–${end}`,
        detail: 'Hệ thống sẽ đối chiếu tồn kho, giá gói và hạn mức trước khi chốt giỏ mua.',
        ctaText: 'Tìm phương án đợt này',
        ctaAttr: 'data-suggest-cycle'
      };
    }

    if (status === 'pending') {
      return {
        tone: 'info',
        title: `Đợt ngày ${start}–${end} chưa đến lượt đề xuất`,
        detail: 'Thực đơn và giỏ mua cho đợt tiếp theo sẽ tự mở khi đến ngày.',
        ctaText: 'Mở Thực đơn hôm nay',
        ctaAttr: 'data-go="menu"'
      };
    }

    const purchased = budgetSummary.hasReceipt || Boolean(s.cycleFinance?.purchased);
    if (!purchased) {
      return {
        tone: 'action',
        title: `Chuẩn bị đi chợ cho đợt ngày ${start}–${end}`,
        detail: Number.isSafeInteger(budgetSummary.estimated)
          ? `Danh sách đã trừ sẵn tồn kho còn hạn · dự chi khoảng ${money(budgetSummary.estimated)}.`
          : 'Mở danh sách nguyên liệu cần mua đã trừ sẵn đồ còn trong tủ lạnh.',
        ctaText: 'Mở danh sách đi chợ',
        ctaAttr: 'data-go="shopping"'
      };
    }

    if (mealSummary.totalMeals === 0) {
      return {
        tone: 'info',
        title: 'Hôm nay chưa có món trong thực đơn',
        detail: 'Mở Thực đơn hôm nay để kiểm tra hoặc bổ sung món cho ngày hiện tại.',
        ctaText: 'Mở Thực đơn hôm nay',
        ctaAttr: 'data-go="menu"'
      };
    }

    if (mealSummary.doneMeals < mealSummary.totalMeals) {
      const nextMeal = mealSummary.meals.find(m => m.slot === mealSummary.nextSlot)
        || mealSummary.meals.find(m => m.totalDishes > 0 && m.status !== 'done');
      const remainingMeals = mealSummary.totalMeals - mealSummary.doneMeals;
      return {
        tone: 'action',
        title: nextMeal
          ? `${nextMeal.status === 'partial' ? 'Nấu tiếp' : 'Sẵn sàng vào bếp cho'} ${nextMeal.label.toLowerCase()}`
          : `Còn ${remainingMeals} bữa hôm nay chưa hoàn tất`,
        detail: nextMeal && nextMeal.names.length
          ? `${nextMeal.names.join(', ')} · đánh dấu đã nấu và trừ kho tại Thực đơn hôm nay.`
          : 'Vào Thực đơn hôm nay để xem công thức, đánh dấu đã nấu và chấm điểm món.',
        ctaText: 'Vào Thực đơn hôm nay',
        ctaAttr: 'data-go="menu"'
      };
    }

    return {
      tone: 'done',
      title: 'Tuyệt vời! Bạn đã hoàn tất các bữa hôm nay',
      detail: 'Chuỗi tự nấu và lịch sử chi tiêu của bạn đã được cập nhật tự động.',
      ctaText: 'Xem thống kê chi tiêu',
      ctaAttr: 'data-go="history"'
    };
  }

  function resolveWeeklyGoalTarget(s) {
    if (s && s.hasPlan && Number.isFinite(s.meals) && s.meals > 0) {
      return Math.round(s.meals) * 7;
    }
    return 0;
  }

  /**
   * Tính 5 huy hiệu thành tích thật từ dữ liệu overview SQLite.
   */
  function buildMilestones(s) {
    const ov = s.overview;
    const stats = ov?.stats || {};
    const progress = ov?.progress || {};
    const goalTarget = resolveWeeklyGoalTarget(s);
    const totalCooked = Number(stats.totalCookedMeals) || 0;
    const cookingStreak = Number(ov?.cookingStreak) || 0;
    const weekCooked = Number(progress.cooked) || 0;
    const underBudget = Number(stats.underBudgetPurchases) || 0;
    const uniqueDishes = Number(stats.totalUniqueDishes) || 0;

    const items = [
      {
        id: 'first-cook',
        label: 'Khởi đầu vào bếp',
        unlocked: totalCooked >= 1,
        progressText: totalCooked >= 1 ? 'Đã đạt' : 'Tự nấu bữa đầu tiên'
      },
      {
        id: 'streak-3',
        label: 'Giữ lửa 3 ngày',
        unlocked: cookingStreak >= 3,
        progressText: cookingStreak >= 3 ? `${cookingStreak} ngày liên tiếp` : `${cookingStreak}/3 ngày liên tiếp`
      },
      {
        id: 'weekly-goal',
        label: 'Chạm mục tiêu tuần',
        unlocked: goalTarget > 0 && weekCooked >= goalTarget,
        progressText: goalTarget > 0 ? `${Math.min(weekCooked, goalTarget)}/${goalTarget} bữa tuần này` : 'Chưa có kế hoạch tuần'
      },
      {
        id: 'on-budget',
        label: 'Chi tiêu chuẩn chỉnh',
        unlocked: underBudget >= 1,
        progressText: underBudget >= 1 ? `${underBudget} đợt trong dự chi` : 'Hoàn tất 1 đợt không vượt dự chi'
      },
      {
        id: 'diverse-chef',
        label: 'Đầu bếp đa dạng',
        unlocked: uniqueDishes >= 5,
        progressText: uniqueDishes >= 5 ? `${uniqueDishes} món khác nhau` : `${uniqueDishes}/5 món khác nhau`
      }
    ];

    const unlockedCount = items.filter(i => i.unlocked).length;
    const nextLocked = items.find(i => !i.unlocked) || null;
    const nextHint = nextLocked
      ? `Mốc kế tiếp: ${nextLocked.label} (${nextLocked.progressText})`
      : 'Bạn đã mở khóa toàn bộ 5 huy hiệu!';

    return {items, unlockedCount, totalCount: items.length, nextHint};
  }

  /**
   * Lọc tối đa 3 nguyên liệu sắp/đã hết hạn cho thẻ Đừng quên trong tủ lạnh.
   */
  function getFridgeAlerts(s) {
    const ingredients = window.Demo?.ingredients || {};
    const day = Number(s.day) || 1;
    const list = Array.isArray(s.fridge) ? s.fridge : [];
    return list
      .filter(item => item && Number.isFinite(item.expiry) && item.expiry <= day + 1 && ingredients[String(item.key)])
      .sort((a, b) => a.expiry - b.expiry)
      .slice(0, 3)
      .map(item => {
        const info = ingredients[String(item.key)];
        const diff = item.expiry - day;
        const badgeLabel = diff < 0 ? 'Đã hết hạn' : (diff === 0 ? 'Dùng trong hôm nay' : 'Còn 1 ngày');
        const badgeType = diff < 0 ? 'danger' : 'warn';
        const iconName = info.foodGroup === 'vegetable' ? 'leaf' : (Number(item.key) === 1 ? 'box' : 'bowl');
        return {
          id: item.id,
          key: item.key,
          name: info.name,
          quantityText: qty(item.qtyExact ?? item.qty, info.unit || ''),
          badgeLabel,
          badgeType,
          iconName
        };
      });
  }

  function dateSeed(dateText) {
    const str = String(dateText || '2026-01-01');
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash * 31) + str.charCodeAt(i)) >>> 0;
    }
    return hash;
  }

  function isDishAllowed(dish, s) {
    if (!dish || dish.available === false) return false;
    if (typeof window.Demo?.allowed === 'function') {
      return Boolean(window.Demo.allowed(dish, s));
    }
    return true;
  }

  /**
   * Chọn món nổi bật cho Góc giữ chân: ưu tiên món chấm 4-5 sao gần nhất, fallback món hợp lệ từ danh mục.
   */
  function pickSpotlightDish(s, mealSummary) {
    const reviews = Array.isArray(s.allDishReviews) ? s.allDishReviews : [];
    const rated = reviews
      .filter(r => r && r.cooked !== false && Number.isInteger(r.rating) && r.rating >= 4)
      .sort((a, b) => (b.rating - a.rating) || ((b.cookedAt || b.createdAt || 0) - (a.cookedAt || a.createdAt || 0)));

    if (rated.length) {
      const top = rated[0];
      const liveDish = lookupDish(top.dishId);
      return {
        mode: 'favorite-review',
        heading: 'Món tủ gần đây của bạn',
        dishId: liveDish && liveDish.available !== false ? liveDish.id : null,
        name: top.dishName || liveDish?.name || `Món #${top.dishId}`,
        image: safeImageName(top.dishImage || liveDish?.image),
        cost: Number.isFinite(top.dishCost) ? top.dishCost : (Number.isFinite(liveDish?.cost) ? liveDish.cost : null),
        rating: top.rating,
        caption: `Bạn đã tự nấu và chấm ${top.rating}/5 sao.`
      };
    }

    if (!isCatalogReady() || !Array.isArray(window.Demo?.dishes)) return null;
    const todayIds = new Set(
      (mealSummary?.meals || []).flatMap(m => m.items.map(i => String(i.id)))
    );
    const favSet = new Set((Array.isArray(s.favorites) ? s.favorites : []).map(String));
    const available = window.Demo.dishes.filter(d => isDishAllowed(d, s));
    if (!available.length) return null;

    const preferredPool = available.filter(d => favSet.has(String(d.id)) && !todayIds.has(String(d.id)));
    const freshPool = available.filter(d => !todayIds.has(String(d.id)));
    const pool = preferredPool.length ? preferredPool : (freshPool.length ? freshPool : available);
    const chosen = pool[dateSeed(s.overview?.today || s.day) % pool.length];

    return {
      mode: 'discovery',
      heading: 'Gợi ý đổi gió hôm nay',
      dishId: chosen.id,
      name: chosen.name,
      image: safeImageName(chosen.image),
      cost: Number.isFinite(chosen.cost) ? chosen.cost : null,
      rating: null,
      caption: favSet.has(String(chosen.id))
        ? 'Từ danh sách món yêu thích của bạn.'
        : 'Món ngon tiết kiệm trong thực đơn Bếp Sinh Viên.'
    };
  }

  function pickEmptyStateDishes(s) {
    if (!isCatalogReady() || !Array.isArray(window.Demo?.dishes)) return [];
    const available = window.Demo.dishes.filter(d => isDishAllowed(d, s));
    if (!available.length) return [];
    const sorted = [...available].sort((a, b) => (Number.isFinite(a.cost) ? a.cost : 999999) - (Number.isFinite(b.cost) ? b.cost : 999999));
    return sorted.slice(0, 3).map(d => ({
      id: d.id,
      name: d.name,
      cost: Number.isFinite(d.cost) ? d.cost : null,
      image: safeImageName(d.image)
    }));
  }

  function renderGoalRing(progress, target) {
    const pct = target > 0 ? Math.round(clamp((progress / target) * 100, 0, 100)) : 0;
    const cap = pct > 0 && pct < 100 ? 'round' : 'butt';
    const done = target > 0 && progress >= target;
    const label = target > 0
      ? `Tiến độ mục tiêu tuần: ${progress} trên ${target} bữa (${pct}%)`
      : 'Chưa đặt mục tiêu tuần';
    return (
      `<svg class="overview-goal-svg ${done ? 'is-complete' : ''}" viewBox="0 0 84 84" role="img" aria-label="${esc(label)}">` +
        `<title>${esc(label)}</title>` +
        '<circle class="overview-ring-track" cx="42" cy="42" r="33" fill="none" stroke-width="8" />' +
        `<circle class="overview-ring-fill" cx="42" cy="42" r="33" pathLength="100" fill="none" stroke-width="8" ` +
          `stroke-dasharray="${pct} ${100 - pct}" stroke-linecap="${cap}" transform="rotate(-90 42 42)" />` +
        `<text class="overview-ring-num" x="42" y="42" text-anchor="middle">${target > 0 ? `${Math.min(progress, 99)}/${target}` : '—'}</text>` +
        `<text class="overview-ring-sub" x="42" y="56" text-anchor="middle">${target > 0 ? 'bữa' : 'mục tiêu'}</text>` +
      '</svg>'
    );
  }

  function renderMiniBurnRing(burnRate) {
    if (!burnRate || burnRate.status !== 'ready') return '';
    const level = burnRate.level === 'danger' || burnRate.level === 'warn' ? burnRate.level : 'safe';
    const barPct = Math.round(clamp(burnRate.barPercent, 0, 100));
    const timePct = Math.round(clamp(burnRate.timePercent, 0, 100));
    const displayPct = Number.isFinite(burnRate.spentRatio) && burnRate.spentRatio > 1
      ? Math.round(burnRate.spentRatio * 100)
      : barPct;
    const spentCap = barPct > 0 && barPct < 100 ? 'round' : 'butt';
    const timeCap = timePct > 0 && timePct < 100 ? 'round' : 'butt';
    const aria = `Tốc độ đốt tiền: đã chi ${displayPct}% ngân sách so với ${timePct}% thời gian (${burnRate.label || ''})`;

    return (
      `<div class="overview-mini-burn burn-level-${level}">` +
        `<svg class="overview-mini-burn-svg" viewBox="0 0 76 76" role="img" aria-label="${esc(aria)}">` +
          `<title>${esc(aria)}</title>` +
          '<circle class="overview-mini-track" cx="38" cy="38" r="30" fill="none" stroke-width="7" />' +
          `<circle class="overview-mini-spent" cx="38" cy="38" r="30" pathLength="100" fill="none" stroke-width="7" ` +
            `stroke-dasharray="${barPct} ${100 - barPct}" stroke-linecap="${spentCap}" transform="rotate(-90 38 38)" />` +
          '<circle class="overview-mini-time-track" cx="38" cy="38" r="21" fill="none" stroke-width="4" />' +
          `<circle class="overview-mini-time" cx="38" cy="38" r="21" pathLength="100" fill="none" stroke-width="4" ` +
            `stroke-dasharray="${timePct} ${100 - timePct}" stroke-linecap="${timeCap}" transform="rotate(-90 38 38)" />` +
          `<text class="overview-mini-val" x="38" y="42" text-anchor="middle">${displayPct}%</text>` +
        '</svg>' +
        '<div class="overview-mini-meta">' +
          `<span class="badge overview-burn-badge-${level}">${esc(burnRate.label || 'Tốc độ chi')}</span>` +
          `<small class="number">${displayPct}% ngân sách · ${timePct}% thời gian</small>` +
        '</div>' +
      '</div>'
    );
  }

  let loginFlameIgniting = false;
  let loginFlameTimer = null;
  let loginSplashTimer = null;
  let loginSplashRemoveTimer = null;
  let loginSplashBumpTimer = null;
  let loginSplashKeyHandler = null;

  /**
   * Phân cấp ngọn lửa chuỗi đăng nhập kiểu TikTok (chỉ dùng cho đăng nhập, không dùng cho tự nấu).
   */
  function getLoginFlameTier(streak) {
    const days = Number.isFinite(streak) && streak > 0 ? Math.floor(streak) : 0;
    if (days >= 100) {
      return {tier: 'violet', label: 'Lửa huyền thoại', hint: 'Chuỗi đăng nhập siêu bền bỉ', ignited: true};
    }
    if (days >= 30) {
      return {tier: 'crimson', label: 'Lửa đỏ rực', hint: `Còn ${100 - days} ngày lên Lửa huyền thoại`, ignited: true};
    }
    if (days >= 7) {
      return {tier: 'gold', label: 'Lửa vàng rực', hint: `Còn ${30 - days} ngày lên Lửa đỏ rực`, ignited: true};
    }
    if (days >= 3) {
      return {tier: 'blaze', label: 'Đang nổi lửa', hint: `Còn ${7 - days} ngày lên Lửa vàng`, ignited: true};
    }
    if (days >= 1) {
      return {tier: 'spark', label: 'Đang nhóm lửa', hint: `Còn ${3 - days} ngày để nổi lửa`, ignited: true};
    }
    return {tier: 'off', label: 'Chưa nổi lửa', hint: 'Đăng nhập mỗi ngày để nhóm lửa', ignited: false};
  }

  function renderLoginFlameSvg(tier, days) {
    const aria = days > 0 ? `Ngọn lửa chuỗi đăng nhập ${days} ngày` : 'Ngọn lửa chuỗi đăng nhập chưa bật';
    return (
      `<span class="overview-flame-wrap" aria-hidden="true">` +
        '<span class="overview-flame-burst"></span>' +
        `<svg class="overview-flame-svg" viewBox="0 0 36 40" role="img" aria-label="${esc(aria)}">` +
          '<path class="overview-flame-outer" d="M18.6 3.5c.6 5.4-3.7 8.4-4.2 12.6-.2 1.8.8 3.2 2.1 3.7-1.1-2.5-.2-5.4 2.1-7.4 3.5 3.1 8.4 7.7 8.4 14.3 0 5.5-4.1 9.8-9.5 9.8-5.7 0-9.5-4.3-9.5-9.9 0-5.1 2.9-9.1 5.9-13.2 2-2.7 4-5.7 4.7-9.9Z" />' +
          '<path class="overview-flame-inner" d="M18.1 17.8c2.1 2.3 4.3 4.8 4.3 8.4 0 2.9-2.1 5.2-4.8 5.2-2.8 0-4.7-2.2-4.7-5 0-2.6 1.6-4.7 3.2-6.5.7-.8 1.4-1.4 2-2.1Z" />' +
        '</svg>' +
      '</span>'
    );
  }

  function renderHabitCard(s) {
    const stats = s.overview;
    if (!stats) {
      return (
        '<section class="panel overview-habit-card" aria-labelledby="overview-habit-title">' +
          '<div class="overview-card-head">' +
            `<h2 id="overview-habit-title">${icon('calendar')} Nhịp bếp & thói quen</h2>` +
          '</div>' +
          '<p class="overview-habit-notice" role="status">Chưa tải được chuỗi ngày và mục tiêu.</p>' +
          '<button class="text-btn" type="button" data-retry-overview>Thử lại</button>' +
        '</section>'
      );
    }

    const weekCooked = Number(stats.progress?.cooked) || 0;
    const goalTarget = resolveWeeklyGoalTarget(s);
    const dailyMeals = goalTarget > 0 ? Math.round(s.meals) : 0;
    const accessStreak = Number(stats.accessStreak) || 0;
    const cookingStreak = Number(stats.cookingStreak) || 0;
    const flame = getLoginFlameTier(accessStreak);
    const weekDays = Array.isArray(stats.weekDays) ? stats.weekDays : [];
    const milestones = buildMilestones(s);

    const weekStripHtml = weekDays.length
      ? '<div class="overview-week-strip" aria-label="Nhịp tự nấu 7 ngày trong tuần">' +
          weekDays.map(d => {
            const cls = [
              'overview-day-pill',
              d.cookedCount > 0 ? 'is-cooked' : '',
              d.isToday ? 'is-today' : '',
              d.isFuture ? 'is-future' : ''
            ].filter(Boolean).join(' ');
            const stateDesc = d.cookedCount > 0
              ? `${d.label}: đã tự nấu ${d.cookedCount} bữa`
              : (d.isFuture ? `${d.label}: sắp tới` : `${d.label}: chưa nấu`);
            return (
              `<div class="${cls}" title="${esc(stateDesc)}" aria-label="${esc(stateDesc)}">` +
                `<span class="overview-day-label">${esc(d.label)}</span>` +
                `<span class="overview-day-dot">${d.cookedCount > 0 ? icon('check') : (d.isToday ? '<i aria-hidden="true"></i>' : '')}</span>` +
              '</div>'
            );
          }).join('') +
        '</div>'
      : '';

    const milestoneHtml =
      '<div class="overview-milestones">' +
        '<div class="overview-milestones-head">' +
          `<span class="overview-sub-label">${svgIcon('trophy')} Thành tích (${milestones.unlockedCount}/${milestones.totalCount})</span>` +
          `<small>${esc(milestones.nextHint)}</small>` +
        '</div>' +
        '<ul class="overview-badge-list">' +
          milestones.items.map(item =>
            `<li class="overview-milestone-chip ${item.unlocked ? 'is-unlocked' : 'is-locked'}" title="${esc(item.progressText)}">` +
              `${item.unlocked ? icon('check') : svgIcon('star')}` +
              `<span>${esc(item.label)}</span>` +
            '</li>'
          ).join('') +
        '</ul>' +
      '</div>';

    return (
      '<section class="panel overview-habit-card" aria-labelledby="overview-habit-title">' +
        '<div class="overview-card-head">' +
          `<h2 id="overview-habit-title">${icon('calendar')} Nhịp bếp & thói quen</h2>` +
          (dailyMeals > 0 ? `<span class="overview-card-sub">${dailyMeals} bữa/ngày × 7</span>` : '') +
        '</div>' +
        '<div class="overview-habit-top">' +
          renderGoalRing(weekCooked, goalTarget) +
          '<dl class="overview-streak-grid">' +
            `<div class="overview-streak-item overview-login-streak flame-tier-${flame.tier}${loginFlameIgniting ? ' is-igniting' : ''}">` +
              renderLoginFlameSvg(flame.tier, accessStreak) +
              '<div class="overview-login-copy">' +
                '<dt>Chuỗi đăng nhập</dt>' +
                `<dd class="overview-login-value"><span class="number" data-access-streak aria-live="polite">${accessStreak} ngày</span><span class="overview-flame-tag">${esc(flame.label)}</span></dd>` +
                `<span class="overview-flame-hint">${esc(flame.hint)}</span>` +
              '</div>' +
            '</div>' +
            '<div class="overview-streak-item">' +
              '<dt>Chuỗi tự nấu</dt>' +
              `<dd class="number">${cookingStreak} ngày</dd>` +
            '</div>' +
            '<div class="overview-streak-item">' +
              '<dt>Mục tiêu tuần</dt>' +
              `<dd>${goalTarget > 0
                ? `<span class="number">${weekCooked}/${goalTarget} bữa</span>${weekCooked >= goalTarget ? ' · <strong class="overview-goal-hit">Đã đạt</strong>' : ''}`
                : 'Theo kế hoạch'}</dd>` +
            '</div>' +
          '</dl>' +
        '</div>' +
        weekStripHtml +
        milestoneHtml +
      '</section>'
    );
  }

  function renderMealsSection(s, mealSummary) {
    const subtitle = s.completed
      ? 'Kế hoạch đã hoàn tất'
      : (mealSummary.totalMeals > 0
        ? `Hoàn tất ${mealSummary.doneMeals}/${mealSummary.totalMeals} bữa hôm nay`
        : 'Chưa có món cho hôm nay');

    const catalogBanner = mealSummary.catalogMissing
      ? '<div class="overview-inline-notice" role="status"><span>Một số chi tiết món chưa tải xong.</span><button class="text-btn" type="button" data-retry-catalog>Tải lại danh mục</button></div>'
      : '';

    const cardsHtml = mealSummary.meals.length
      ? '<div class="overview-meal-grid">' +
          mealSummary.meals.map(meal => {
            const isNext = !s.completed && mealSummary.nextSlot === meal.slot;
            const statusBadge = meal.status === 'done'
              ? `<span class="badge overview-meal-badge is-done">${icon('check')} Đã nấu</span>`
              : (meal.status === 'partial'
                ? `<span class="badge overview-meal-badge is-partial">${meal.cookedDishes}/${meal.totalDishes} món đã nấu</span>`
                : (isNext ? '<span class="badge overview-meal-badge is-next">Bữa sắp tới</span>' : ''));

            const ratingBadge = meal.rating !== null
              ? `<span class="overview-dish-stars" aria-label="Đánh giá ${meal.rating} trên 5 sao">${svgIcon('star')} ${meal.rating}</span>`
              : '';

            const titleText = meal.names.length ? meal.names.join(', ') : 'Chưa chọn món';
            const recipeBtn = meal.mainId !== null
              ? `<button type="button" class="text-btn overview-recipe-btn" data-recipe="${esc(meal.mainId)}" data-recipe-day="${esc(s.day)}" data-recipe-slot="${esc(meal.slot)}">Cách nấu</button>`
              : '';

            return (
              `<article class="overview-meal-card ${isNext ? 'is-next' : ''} ${meal.status === 'done' ? 'is-done' : ''}">` +
                '<figure class="overview-meal-media">' +
                  dishPhoto(meal.image, titleText, 'overview-meal-img') +
                  (statusBadge ? `<div class="overview-meal-badges">${statusBadge}</div>` : '') +
                '</figure>' +
                '<div class="overview-meal-body">' +
                  '<div class="overview-meal-meta">' +
                    `<span class="overview-meal-slot">${esc(meal.label)}</span>` +
                    ratingBadge +
                  '</div>' +
                  `<h3>${esc(titleText)}</h3>` +
                  '<div class="overview-meal-foot">' +
                    `<span class="overview-meal-price number">${meal.cost !== null ? money(meal.cost) : 'Chưa có giá'}</span>` +
                    recipeBtn +
                  '</div>' +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>'
      : '<p class="hint">Chưa có thực đơn cho ngày hôm nay. Mở Thực đơn hôm nay hoặc tìm phương án cho đợt này.</p>';

    return (
      '<section class="panel overview-meals-panel" aria-labelledby="overview-meals-title">' +
        '<div class="overview-card-head">' +
          `<div><h2 id="overview-meals-title">Thực đơn hôm nay</h2><p class="overview-card-sub">${esc(subtitle)}</p></div>` +
          `<button class="text-btn" type="button" data-go="menu">Mở Thực đơn hôm nay ${icon('arrow')}</button>` +
        '</div>' +
        catalogBanner +
        cardsHtml +
      '</section>'
    );
  }

  function renderBudgetCard(budgetSummary) {
    const cycleLine = budgetSummary.hasReceipt
      ? `Thực chi ${money(budgetSummary.actual)}` +
        (budgetSummary.planned !== null ? ` · Dự chi ${money(budgetSummary.planned)}` : '')
      : (Number.isSafeInteger(budgetSummary.estimated)
        ? `Dự chi ${money(budgetSummary.estimated)} (chưa ghi mua)`
        : 'Chưa chốt giỏ mua');

    let diffLine = '';
    if (budgetSummary.difference !== null) {
      diffLine = budgetSummary.difference > 0
        ? `<span class="overview-diff is-good">Thấp hơn dự chi ${money(budgetSummary.difference)}</span>`
        : (budgetSummary.difference < 0
          ? `<span class="overview-diff is-over">Vượt dự chi ${money(-budgetSummary.difference)}</span>`
          : '<span class="overview-diff">Đúng dự chi</span>');
    }

    const nextTripText = budgetSummary.nextTripAllowance === null
      ? 'Không còn đợt tiếp theo'
      : money(budgetSummary.nextTripAllowance);

    return (
      '<section class="panel overview-budget-card" aria-labelledby="overview-budget-title">' +
        '<div class="overview-card-head">' +
          `<h2 id="overview-budget-title">${icon('wallet')} Tóm tắt ngân sách</h2>` +
          `<button class="text-btn" type="button" data-go="budget">Quản lý ngân sách ${icon('arrow')}</button>` +
        '</div>' +
        '<div class="overview-budget-top">' +
          '<div class="overview-budget-hero">' +
            '<span class="overview-budget-label">Còn lại cả kỳ</span>' +
            `<strong class="overview-budget-amount number ${budgetSummary.isOverBudget ? 'is-over' : ''}">${money(budgetSummary.remaining)}</strong>` +
            `<span class="overview-budget-ratio number">Đã chi ${money(budgetSummary.spent)} / ${money(budgetSummary.initialBudget)}</span>` +
          '</div>' +
          renderMiniBurnRing(budgetSummary.burnRate) +
        '</div>' +
        '<dl class="overview-budget-rows">' +
          `<div><dt>${esc(budgetSummary.cycleScope)}</dt><dd class="number">${esc(cycleLine)}${diffLine ? ' ' + diffLine : ''}</dd></div>` +
          `<div><dt>Đợt kế tiếp</dt><dd class="number">${esc(nextTripText)}</dd></div>` +
        '</dl>' +
      '</section>'
    );
  }

  function renderFridgeCard(s) {
    const alerts = getFridgeAlerts(s);
    const listHtml = alerts.length
      ? '<ul class="overview-fridge-list">' +
          alerts.map(item =>
            '<li class="overview-fridge-item">' +
              `<span class="ingredient-symbol ${item.badgeType}">${icon(item.iconName)}</span>` +
              '<div class="overview-fridge-info">' +
                `<strong>${esc(item.name)}</strong>` +
                `<span class="number">Còn ${esc(item.quantityText)}</span>` +
              '</div>' +
              `<span class="badge ${item.badgeType}">${esc(item.badgeLabel)}</span>` +
            '</li>'
          ).join('') +
        '</ul>'
      : '<p class="overview-fridge-ok">Tủ lạnh đang gọn gàng, không có nguyên liệu cần dùng gấp.</p>';

    return (
      '<section class="panel overview-fridge-card" aria-labelledby="overview-fridge-title">' +
        '<div class="overview-card-head">' +
          `<h2 id="overview-fridge-title">${icon('fridge')} Đừng quên trong tủ lạnh</h2>` +
          `<button class="text-btn" type="button" data-go="fridge">Xem tủ lạnh ${icon('arrow')}</button>` +
        '</div>' +
        listHtml +
        `<div class="leftover-note">${icon('leaf')}<span>Nguyên liệu hết hạn không được trừ vào danh sách cần mua.</span></div>` +
      '</section>'
    );
  }

  function renderSpotlightRow(s, mealSummary) {
    const spotlight = pickSpotlightDish(s, mealSummary);
    const ov = s.overview;
    const weekCooked = Number(ov?.progress?.cooked) || 0;
    const weekDishes = Number(ov?.stats?.weekUniqueDishes) || 0;
    const weekPurchases = Number(ov?.progress?.purchases) || 0;

    const spotlightCard = spotlight
      ? '<section class="panel overview-spotlight-card" aria-labelledby="overview-spotlight-title">' +
          '<div class="overview-card-head">' +
            `<h2 id="overview-spotlight-title">${svgIcon('star')} ${esc(spotlight.heading)}</h2>` +
            `<button class="text-btn" type="button" data-go="explore">Khám phá thêm ${icon('arrow')}</button>` +
          '</div>' +
          '<div class="overview-spotlight-body">' +
            '<div class="overview-spotlight-thumb">' +
              dishPhoto(spotlight.image, spotlight.name, 'overview-spotlight-img') +
            '</div>' +
            '<div class="overview-spotlight-info">' +
              `<h3>${esc(spotlight.name)}</h3>` +
              `<p>${esc(spotlight.caption)}</p>` +
              '<div class="overview-spotlight-foot">' +
                (spotlight.cost !== null ? `<span class="number overview-meal-price">${money(spotlight.cost)}</span>` : '') +
                (spotlight.rating !== null ? `<span class="overview-dish-stars">${svgIcon('star')} ${spotlight.rating}/5</span>` : '') +
                (spotlight.dishId !== null ? `<button type="button" class="btn small" data-recipe="${esc(spotlight.dishId)}">Cách nấu</button>` : '') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>'
      : '';

    const recapCard =
      '<section class="panel overview-week-recap" aria-labelledby="overview-recap-title">' +
        '<div class="overview-card-head">' +
          `<h2 id="overview-recap-title">${icon('chart')} Tóm tắt tuần này</h2>` +
          `<button class="text-btn" type="button" data-go="history">Lịch sử & thống kê ${icon('arrow')}</button>` +
        '</div>' +
        '<dl class="overview-recap-grid">' +
          `<div><dt>Bữa tự nấu</dt><dd class="number">${weekCooked}</dd></div>` +
          `<div><dt>Món khác nhau</dt><dd class="number">${weekDishes}</dd></div>` +
          `<div><dt>Đợt đã đi chợ</dt><dd class="number">${weekPurchases}</dd></div>` +
        '</dl>' +
      '</section>';

    return `<div class="overview-spotlight-row ${spotlightCard ? '' : 'is-single'}">${spotlightCard}${recapCard}</div>`;
  }

  function renderEmptyState(s) {
    const greeting = `${greetingByHour(vietnamHour())}, ${displayName()}!`;
    const sampleDishes = pickEmptyStateDishes(s);
    const discoveryHtml = sampleDishes.length
      ? '<section class="panel overview-discovery-panel" aria-labelledby="overview-discovery-title">' +
          '<div class="overview-card-head">' +
            '<div><h2 id="overview-discovery-title">Gợi ý món sinh viên dễ nấu</h2><p class="overview-card-sub">Tham khảo nhanh trước khi lập thực đơn đầu tiên</p></div>' +
            `<button class="text-btn" type="button" data-go="explore">Xem tất cả món ${icon('arrow')}</button>` +
          '</div>' +
          '<div class="overview-discovery-grid">' +
            sampleDishes.map(d =>
              '<article class="overview-meal-card">' +
                `<figure class="overview-meal-media">${dishPhoto(d.image, d.name, 'overview-meal-img')}</figure>` +
                '<div class="overview-meal-body">' +
                  `<h3>${esc(d.name)}</h3>` +
                  '<div class="overview-meal-foot">' +
                    `<span class="overview-meal-price number">${d.cost !== null ? money(d.cost) : 'Chưa có giá'}</span>` +
                    `<button type="button" class="text-btn overview-recipe-btn" data-recipe="${esc(d.id)}">Cách nấu</button>` +
                  '</div>' +
                '</div>' +
              '</article>'
            ).join('') +
          '</div>' +
        '</section>'
      : '';

    return (
      '<div class="overview-dashboard">' +
        '<section class="panel overview-hero overview-hero-empty" aria-labelledby="overview-hero-title">' +
          '<div class="overview-hero-top">' +
            '<div>' +
              `<h1 id="overview-hero-title">${esc(greeting)}</h1>` +
              '<p class="overview-hero-lead">Bắt đầu kế hoạch đầu tiên để lên thực đơn 3 ngày, đi chợ gọn và giữ ngân sách luôn trong tầm tay.</p>' +
            '</div>' +
          '</div>' +
          '<div class="overview-hero-actions">' +
            `<button class="btn primary" type="button" data-go="setup">Lập kế hoạch ngay ${icon('arrow')}</button>` +
            '<button class="btn" type="button" data-go="explore">Khám phá món ăn</button>' +
          '</div>' +
        '</section>' +
        renderHabitCard(s) +
        discoveryHtml +
      '</div>'
    );
  }

  /**
   * Render toàn bộ trang Tổng quan 4 tầng.
   */
  function render(s) {
    if (!s || !s.hasPlan) return renderEmptyState(s || {});

    const mealSummary = summarizeTodayMeals(s);
    const budgetSummary = summarizeBudget(s);
    const nextStep = resolveNextStep(s, mealSummary, budgetSummary);
    const greeting = `${greetingByHour(vietnamHour())}, ${displayName()}!`;
    const totalDays = Math.max(1, Number(s.days) || 1);
    const currentDay = clamp(Number(s.day) || 1, 1, totalDays);
    const dayPct = Math.round(clamp((currentDay / totalDays) * 100, 0, 100));
    const contextBadge = s.completed
      ? 'Kế hoạch đã hoàn tất'
      : `Ngày ${currentDay} / ${totalDays} · Đợt ngày ${budgetSummary.range.start}–${budgetSummary.range.end}`;
    const mealProgressText = mealSummary.totalMeals > 0
      ? `Hôm nay: hoàn tất ${mealSummary.doneMeals}/${mealSummary.totalMeals} bữa`
      : 'Hôm nay chưa có bữa ăn';

    return (
      '<div class="overview-dashboard">' +
        `<section class="panel overview-hero overview-hero-${nextStep.tone}" aria-labelledby="overview-hero-title">` +
          '<div class="overview-hero-top">' +
            '<div>' +
              `<h1 id="overview-hero-title">${esc(greeting)}</h1>` +
              '<p class="overview-hero-lead">Một bữa ăn vừa ý, một khoản chi vừa vặn.</p>' +
            '</div>' +
            `<span class="overview-context-pill">${icon('calendar')} ${esc(contextBadge)}</span>` +
          '</div>' +
          '<div class="overview-hero-progress">' +
            `<div class="overview-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${dayPct}" aria-label="${esc(`Tiến độ kỳ ${currentDay} trên ${totalDays} ngày`)}">` +
              `<span class="overview-progress-fill" style="width:${dayPct}%"></span>` +
            '</div>' +
            `<div class="overview-progress-meta"><span class="number">${currentDay}/${totalDays} ngày</span><span>${esc(mealProgressText)}</span></div>` +
          '</div>' +
          `<div class="overview-next-step overview-next-${nextStep.tone}">` +
            '<div class="overview-next-copy">' +
              `<strong>${esc(nextStep.title)}</strong>` +
              `<p>${esc(nextStep.detail)}</p>` +
            '</div>' +
            `<button class="btn ${nextStep.tone === 'action' ? 'primary' : ''}" type="button" ${nextStep.ctaAttr}>${esc(nextStep.ctaText)} ${icon('arrow')}</button>` +
          '</div>' +
        '</section>' +
        '<div class="overview-mid-grid">' +
          renderHabitCard(s) +
          '<div class="overview-side-stack">' +
            renderBudgetCard(budgetSummary) +
            renderFridgeCard(s) +
          '</div>' +
        '</div>' +
        renderSpotlightRow(s, mealSummary) +
        renderMealsSection(s, mealSummary) +
      '</div>'
    );
  }

  function openGoal() {
    const goal = A.state.overview?.goal;
    A.openDrawer(goal ? 'Chỉnh mục tiêu tuần' : 'Đặt mục tiêu tuần', `
      <form id="overview-goal-form">
        <label class="field">Số bữa tự nấu mỗi tuần
          <input name="target" type="number" min="1" max="28" step="1" required value="${goal?.target ?? ''}" placeholder="Ví dụ: 5">
        </label>
        <button class="btn primary" type="submit">Lưu mục tiêu</button>
        <p role="status" id="overview-goal-status"></p>
      </form>`);
    const formEl = document.querySelector('#overview-goal-form');
    if (!formEl) return;
    formEl.onsubmit = async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const fields = new FormData(form);
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        await A.command('save_overview_goal', {target: Number(fields.get('target'))});
        A.closeDrawer();
        A.toast('Đã lưu mục tiêu tuần.');
      } catch (error) {
        const statusEl = form.querySelector('#overview-goal-status');
        if (statusEl) statusEl.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    };
  }

  function cleanupLoginSplashHandlers() {
    if (typeof clearTimeout === 'function') {
      if (loginSplashTimer) { clearTimeout(loginSplashTimer); loginSplashTimer = null; }
      if (loginSplashRemoveTimer) { clearTimeout(loginSplashRemoveTimer); loginSplashRemoveTimer = null; }
      if (loginSplashBumpTimer) { clearTimeout(loginSplashBumpTimer); loginSplashBumpTimer = null; }
    }
    if (loginSplashKeyHandler && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('keydown', loginSplashKeyHandler);
    }
    loginSplashKeyHandler = null;
  }

  function showLoginFlameSplash(prevStreak, accessStreak, flame) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function' || !document.body) return false;
    const existing = document.querySelector('#overview-flame-splash');
    if (existing && typeof existing.remove === 'function') existing.remove();
    cleanupLoginSplashHandlers();

    const safeDays = Number.isFinite(accessStreak) && accessStreak > 0 ? Math.floor(accessStreak) : 1;
    const shouldCountUp = Number.isFinite(prevStreak) && prevStreak > 0 && prevStreak < safeDays;
    const initialNum = shouldCountUp ? Math.floor(prevStreak) : safeDays;
    const numFontSize = String(safeDays).length >= 4 ? 40 : (String(safeDays).length === 3 ? 48 : 54);

    const confettiSpecs = [
      {tx: '-136px', ty: '-118px', rot: '-32deg', delay: '0.04s', w: '12px', h: '20px', blur: '2.2px', tone: 'var(--flame-top)'},
      {tx: '132px', ty: '-124px', rot: '38deg', delay: '0.06s', w: '11px', h: '18px', blur: '2px', tone: 'var(--ribbon-1)'},
      {tx: '-162px', ty: '-36px', rot: '-54deg', delay: '0.1s', w: '13px', h: '22px', blur: '2.8px', tone: 'var(--flame-mid)'},
      {tx: '164px', ty: '-42px', rot: '48deg', delay: '0.12s', w: '12px', h: '20px', blur: '2.5px', tone: 'var(--flame-core)'},
      {tx: '-148px', ty: '52px', rot: '-24deg', delay: '0.08s', w: '10px', h: '16px', blur: '1px', tone: 'var(--flame-top)'},
      {tx: '150px', ty: '60px', rot: '26deg', delay: '0.09s', w: '11px', h: '18px', blur: '1.2px', tone: 'var(--flame-mid)'},
      {tx: '-112px', ty: '126px', rot: '42deg', delay: '0.14s', w: '13px', h: '21px', blur: '2.6px', tone: 'var(--ribbon-1)'},
      {tx: '116px', ty: '122px', rot: '-46deg', delay: '0.16s', w: '12px', h: '20px', blur: '2.4px', tone: 'var(--flame-top)'},
      {tx: '-74px', ty: '-154px', rot: '18deg', delay: '0.11s', w: '9px', h: '15px', blur: '0.6px', tone: 'var(--flame-core)'},
      {tx: '78px', ty: '-152px', rot: '-20deg', delay: '0.15s', w: '10px', h: '16px', blur: '0.8px', tone: 'var(--flame-top)'},
      {tx: '-184px', ty: '10px', rot: '64deg', delay: '0.18s', w: '14px', h: '22px', blur: '3px', tone: 'var(--flame-mid)'},
      {tx: '186px', ty: '14px', rot: '-62deg', delay: '0.19s', w: '14px', h: '22px', blur: '3px', tone: 'var(--ribbon-1)'},
      {tx: '-48px', ty: '148px', rot: '-16deg', delay: '0.13s', w: '9px', h: '15px', blur: '1.4px', tone: 'var(--flame-core)'},
      {tx: '52px', ty: '150px', rot: '22deg', delay: '0.17s', w: '10px', h: '16px', blur: '1.4px', tone: 'var(--flame-top)'},
      {tx: '-128px', ty: '-78px', rot: '28deg', delay: '0.2s', w: '8px', h: '13px', blur: '0px', tone: '#ffffff'},
      {tx: '124px', ty: '88px', rot: '-30deg', delay: '0.22s', w: '8px', h: '13px', blur: '0px', tone: '#ffffff'}
    ];
    const confettiHtml = confettiSpecs.map(c =>
      `<i style="--tx:${c.tx};--ty:${c.ty};--rot:${c.rot};--delay:${c.delay};--w:${c.w};--h:${c.h};--blur:${c.blur};--tone:${c.tone}"></i>`
    ).join('');

    const splash = document.createElement('div');
    splash.id = 'overview-flame-splash';
    splash.className = `overview-flame-splash flame-tier-${flame.tier}`;
    splash.setAttribute('role', 'status');
    splash.setAttribute('aria-live', 'polite');
    splash.setAttribute('aria-label', `Chuỗi đăng nhập ${safeDays} ngày liên tiếp`);

    const headline = `${safeDays} ngày liên tiếp`;
    splash.innerHTML =
      '<div class="overview-splash-stage">' +
        '<span class="overview-splash-glow" aria-hidden="true"></span>' +
        '<span class="overview-splash-rays" aria-hidden="true"></span>' +
        `<span class="overview-splash-confetti" aria-hidden="true">${confettiHtml}</span>` +
        '<div class="overview-splash-emblem">' +
          '<svg class="overview-splash-svg" viewBox="0 0 240 250" aria-hidden="true">' +
            '<defs>' +
              '<linearGradient id="ov-tiktok-flame-grad" x1="50%" y1="0%" x2="50%" y2="100%">' +
                '<stop offset="0%" stop-color="var(--flame-top)"/>' +
                '<stop offset="52%" stop-color="var(--flame-mid)"/>' +
                '<stop offset="100%" stop-color="var(--flame-bot)"/>' +
              '</linearGradient>' +
              '<linearGradient id="ov-tiktok-core-grad" x1="50%" y1="0%" x2="50%" y2="100%">' +
                '<stop offset="0%" stop-color="#ffffff"/>' +
                '<stop offset="100%" stop-color="var(--flame-core)"/>' +
              '</linearGradient>' +
              '<linearGradient id="ov-tiktok-ribbon-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
                '<stop offset="0%" stop-color="var(--ribbon-1)"/>' +
                '<stop offset="50%" stop-color="var(--ribbon-2)"/>' +
                '<stop offset="100%" stop-color="var(--ribbon-1)"/>' +
              '</linearGradient>' +
            '</defs>' +
            '<g class="overview-splash-flame-group">' +
              '<path class="overview-splash-flame-main" fill="url(#ov-tiktok-flame-grad)" d="M124 22c5 24-12 42-22 57-6 9-12 20-8 31-8-6-13-16-12-27-16 14-27 36-27 60 0 36 28 63 65 63s65-27 65-63c0-25-11-46-24-64 1 13-4 24-12 31 5-17 0-34-10-49-7-10-12-22-15-39Z"/>' +
              '<path class="overview-splash-flame-spark" fill="url(#ov-tiktok-flame-grad)" d="M159 44c6 7 12 16 10 24-1 5-5 8-9 6-5-2-6-9-4-15 1-5 2-10 3-15Z"/>' +
              '<path class="overview-splash-core" fill="url(#ov-tiktok-core-grad)" d="M120 112c11 14 23 29 23 47 0 15-10 27-23 27s-23-12-23-27c0-18 12-33 23-47Z"/>' +
            '</g>' +
            '<g class="overview-splash-ribbon">' +
              '<path fill="var(--ribbon-fold)" d="M40 163 60 157v26l-20-6zM200 163l-20-6v26l20-6z"/>' +
              '<path fill="var(--ribbon-2)" d="M22 150c14 6 27 9 40 12v28c-13-3-26-7-40-12l11-14-11-14ZM218 150c-14 6-27 9-40 12v28c13-3 26-7 40-12l-11-14 11-14Z"/>' +
              '<path fill="url(#ov-tiktok-ribbon-grad)" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" d="M46 156c48 14 100 14 148 0v36c-48 14-100 14-148 0v-36Z"/>' +
              `<text class="overview-splash-num" data-splash-count x="120" y="191" text-anchor="middle" font-size="${numFontSize}">${esc(initialNum)}</text>` +
            '</g>' +
          '</svg>' +
        '</div>' +
        '<div class="overview-splash-copy">' +
          `<span class="overview-flame-tag">${esc(flame.label)}</span>` +
          `<strong class="overview-splash-title number">${esc(headline)}</strong>` +
          `<p class="overview-splash-sub">${esc(`Chuỗi đăng nhập · ${flame.hint}`)}</p>` +
        '</div>' +
      '</div>';

    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      cleanupLoginSplashHandlers();
      splash.classList?.add('is-leaving');
      if (typeof setTimeout === 'function') {
        loginSplashRemoveTimer = setTimeout(() => { splash.remove?.(); }, 450);
      } else {
        splash.remove?.();
      }
    };

    splash.onclick = dismiss;
    if (typeof document.addEventListener === 'function') {
      loginSplashKeyHandler = event => {
        if (event && event.key === 'Escape') dismiss();
      };
      document.addEventListener('keydown', loginSplashKeyHandler);
    }
    document.body.appendChild(splash);
    window.UI?.sound?.play?.('success');

    if (shouldCountUp && typeof setTimeout === 'function') {
      const countEl = splash.querySelector?.('[data-splash-count]');
      const emblemEl = splash.querySelector?.('.overview-splash-emblem');
      loginSplashBumpTimer = setTimeout(() => {
        if (countEl) countEl.textContent = String(safeDays);
        emblemEl?.classList?.add('is-bumped');
      }, 480);
    }

    if (typeof setTimeout === 'function') {
      loginSplashTimer = setTimeout(dismiss, 2650);
    }
    return true;
  }

  A.recordDashboardVisit = async () => {
    try {
      const prevStreak = Number(A.state.overview?.accessStreak) || 0;
      const stats = await AppApi.request('/api/dashboard-visit', 'POST', {});
      const accessStreak = Number(stats?.accessStreak) || 0;
      const hadOverview = Boolean(A.state.overview);
      if (!hadOverview && stats?.progress) {
        A.state.overview = stats;
      } else if (A.state.overview) {
        A.state.overview.accessStreak = accessStreak;
        if (stats?.today) A.state.overview.today = stats.today;
        if (Array.isArray(stats?.weekDays)) A.state.overview.weekDays = stats.weekDays;
      }

      let justLoggedIn = false;
      try {
        if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('bsv_just_logged_in') !== null) {
          justLoggedIn = true;
          sessionStorage.removeItem('bsv_just_logged_in');
        }
      } catch {}

      const shouldIgnite = accessStreak >= 1 && justLoggedIn;
      if (shouldIgnite) {
        const flame = getLoginFlameTier(accessStreak);
        loginFlameIgniting = true;
        if (typeof clearTimeout === 'function' && loginFlameTimer) clearTimeout(loginFlameTimer);
        if (typeof setTimeout === 'function') {
          loginFlameTimer = setTimeout(() => { loginFlameIgniting = false; }, 2200);
        }
        if (A.tab === 'overview' && typeof A.render === 'function') {
          A.render();
        }
        const splashMounted = showLoginFlameSplash(prevStreak, accessStreak, flame);
        if (!splashMounted && typeof A.toast === 'function') {
          const message = accessStreak >= 3
            ? `Nổi lửa! Chuỗi đăng nhập ${accessStreak} ngày liên tiếp.`
            : `Đã nhóm lửa hôm nay! Chuỗi đăng nhập ${accessStreak} ngày — còn ${3 - accessStreak} ngày để nổi lửa.`;
          A.toast(message);
        }
      } else if ((!hadOverview || accessStreak !== prevStreak) && A.tab === 'overview' && typeof A.render === 'function') {
        A.render();
      } else {
        const value = document.querySelector('[data-access-streak]');
        if (value) value.textContent = `${accessStreak} ngày`;
      }
    } catch {
      // The overview stays usable if the visit cannot be recorded.
    }
  };

  A.overview = {
    render,
    activity: renderHabitCard,
    openGoal,
    getLoginFlameTier,
    showLoginFlameSplash,
    resolveNextStep,
    summarizeTodayMeals,
    summarizeBudget,
    buildMilestones,
    pickSpotlightDish,
    getFridgeAlerts
  };

  document.addEventListener('click', event => {
    if (event.target.closest('[data-retry-overview]')) {
      location.reload();
      return;
    }
    if (event.target.closest('[data-overview-goal]')) {
      openGoal();
    }
  });
})();

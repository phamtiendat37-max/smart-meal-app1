(function(){
  'use strict';

  function isValidPlanState(state) {
    return Boolean(
      state &&
      state.hasPlan &&
      Number.isFinite(state.budget) &&
      state.budget > 0 &&
      Number.isInteger(state.days) &&
      state.days >= 1
    );
  }

  function clampDay(state) {
    return Math.min(state.days, Math.max(1, Number(state.day) || 1));
  }

  function sumAmounts(list, getValue) {
    if (!Array.isArray(list)) return 0;
    let total = 0;
    for (const item of list) {
      if (!item) continue;
      const value = getValue(item);
      if (Number.isFinite(value) && value >= 0) total += value;
    }
    return total;
  }

  function classifyBurnRate(spentRatio, timeRatio) {
    if (spentRatio >= 1 || spentRatio > timeRatio + 0.15) {
      return {
        level: 'danger',
        label: 'Báo động vượt mức',
        advice: 'Tốc độ chi đang vượt ngưỡng an toàn. Hãy ưu tiên các món đạm tiết kiệm như trứng, đậu hũ và tận dụng nguyên liệu có sẵn trong tủ lạnh.'
      };
    }
    if ((spentRatio >= 0.8 && timeRatio < 0.8) || spentRatio > timeRatio + 0.05) {
      return {
        level: 'warn',
        label: 'Chú ý tốc độ chi',
        advice: 'Bạn đang chi hơi nhanh so với tiến độ ngày. Nên cân đối lại định mức cho các buổi đi chợ sắp tới.'
      };
    }
    return {
      level: 'safe',
      label: 'An toàn',
      advice: 'Tốc độ chi tiêu đang hợp lý và bám sát kế hoạch ngân sách.'
    };
  }

  /**
   * Tính KPI tốc độ đốt ngân sách (Burn-rate) so với tiến độ ngày hiện tại.
   */
  function computeBurnRate(state) {
    if (!isValidPlanState(state)) {
      return {
        status: 'empty',
        spentRatio: 0,
        timeRatio: 0,
        barPercent: 0,
        timePercent: 0,
        level: 'safe',
        label: '',
        advice: ''
      };
    }

    const spent = sumAmounts(state.logs, l => l.actual);
    const elapsed = clampDay(state);
    const spentRatio = spent / state.budget;
    const timeRatio = elapsed / state.days;
    const {level, label, advice} = classifyBurnRate(spentRatio, timeRatio);
    const barPercent = Math.min(100, Math.max(0, Math.round(spentRatio * 100)));
    const timePercent = Math.min(100, Math.max(0, Math.round(timeRatio * 100)));

    return {
      status: 'ready',
      spent,
      budget: state.budget,
      spentRatio,
      timeRatio,
      barPercent,
      timePercent,
      level,
      label,
      advice
    };
  }

  /**
   * Chuẩn bị chuỗi dữ liệu Dự chi vs Thực chi (tối đa 12 lần gần nhất, cũ -> mới).
   */
  function buildPlannedVsActualSeries(historyData) {
    if (!historyData || historyData.status !== 'ready' || !Array.isArray(historyData.rows) || !historyData.rows.length) {
      return {status: 'empty', items: [], maxValue: 0};
    }

    const items = historyData.rows.slice(0, 12).reverse().map(row => ({
      number: row.number,
      label: 'Lần ' + row.number,
      day: row.day,
      coverageEnd: row.coverageEnd ?? null,
      planned: Number.isFinite(row.planned) ? row.planned : null,
      actual: Number.isFinite(row.actual) ? row.actual : 0,
      difference: Number.isFinite(row.difference) ? row.difference : null
    }));

    const maxValue = Math.max(1, ...items.flatMap(i => [i.planned ?? 0, i.actual]));

    return {status: 'ready', items, maxValue};
  }

  /**
   * Chuẩn bị chuỗi dữ liệu Burn-down ngân sách theo từng ngày (lý tưởng vs thực tế).
   */
  function buildBurnDownSeries(state) {
    if (!isValidPlanState(state)) {
      return {status: 'empty'};
    }

    const currentDay = clampDay(state);
    const idealPoints = [{day: 0, value: state.budget}, {day: state.days, value: 0}];
    const actualPoints = [{day: 0, value: state.budget}];

    let remaining = state.budget;
    for (let d = 1; d <= currentDay; d++) {
      const daySpent = sumAmounts(state.logs, l => (l.day === d ? l.actual : 0));
      remaining -= daySpent;
      actualPoints.push({day: d, value: remaining});
    }

    const idealAtCurrent = state.budget * (state.days - currentDay) / state.days;
    const actualAtCurrent = actualPoints[actualPoints.length - 1].value;
    const statusFlag = actualAtCurrent >= idealAtCurrent ? 'safe' : 'over';
    const summary = statusFlag === 'safe'
      ? 'Đang tiết kiệm tốt so với tiến độ ngân sách.'
      : 'Đang tiêu nhanh hơn kế hoạch, cần cân đối lại các ngày tới.';
    const minValue = Math.min(0, ...actualPoints.map(p => p.value));

    return {
      status: 'ready',
      initialBudget: state.budget,
      totalDays: state.days,
      currentDay,
      idealPoints,
      actualPoints,
      minValue,
      statusFlag,
      summary
    };
  }

  const PROTEIN_FOOD_GROUPS = new Set([
    'beef', 'chicken', 'pork', 'fish', 'shrimp', 'seafood', 'egg', 'tofu'
  ]);

  // Dùng biên từ Unicode ([^\p{L}\p{N}_]) thay cho \b vì \b trong JS chỉ khớp ký tự ASCII.
  const STARCH_NAME_RE = /(?:gạo|bánh mì|bún|phở|miến|khoai|xôi|cơm|(?:^|[^\p{L}\p{N}_])mì(?=$|[^\p{L}\p{N}_]))/u;
  const VEGETABLE_NAME_RE = /(?:cà chua|dưa leo|hành tây|cần tây|hẹ|đậu cô ve|su su|khổ qua|măng tây|nấm|dứa|mộc nhĩ|rong biển|mướp|đậu bắp|cà rốt|xà lách|(?:^|[^\p{L}\p{N}_])(?:bí|rau)(?=$|[^\p{L}\p{N}_]))/u;

  const CATEGORY_ORDER = ['protein', 'vegetable', 'starch', 'seasoning'];
  const CATEGORY_META = {
    protein: {label: 'Đạm', color: '#286342'},
    vegetable: {label: 'Rau củ', color: '#59985e'},
    starch: {label: 'Tinh bột', color: '#d99b38'},
    seasoning: {label: 'Gia vị & phụ trợ', color: '#b86b43'}
  };

  const MEAL_SLOT_LABELS = {
    0: 'Bữa sáng',
    1: 'Bữa trưa',
    2: 'Bữa tối',
    3: 'Bữa phụ'
  };

  /**
   * Phân loại nguyên liệu vào 4 nhóm: protein, vegetable, starch, seasoning.
   */
  function classifyIngredientCategory(ingredient) {
    if (!ingredient || typeof ingredient !== 'object') return 'seasoning';
    const foodGroup = typeof ingredient.foodGroup === 'string'
      ? ingredient.foodGroup.trim().toLowerCase()
      : '';
    if (PROTEIN_FOOD_GROUPS.has(foodGroup)) return 'protein';

    const name = typeof ingredient.name === 'string'
      ? ingredient.name.normalize('NFC').trim().toLowerCase()
      : '';
    if (name && STARCH_NAME_RE.test(name)) return 'starch';
    if (foodGroup === 'vegetable' || (name && VEGETABLE_NAME_RE.test(name))) return 'vegetable';
    return 'seasoning';
  }

  function accumulatePurchaseCategories(purchase, catalogIngredients, sums) {
    if (!purchase || typeof purchase !== 'object') return;
    if (Array.isArray(purchase.storeLines) && purchase.storeLines.length > 0) {
      const itemsById = new Map();
      if (Array.isArray(purchase.items)) {
        for (const item of purchase.items) {
          if (item && item.ingredientId != null && !itemsById.has(String(item.ingredientId))) {
            itemsById.set(String(item.ingredientId), item);
          }
        }
      }
      for (const line of purchase.storeLines) {
        if (!line || !Number.isFinite(line.lineTotal) || line.lineTotal <= 0) continue;
        const catalogEntry = catalogIngredients && line.ingredientId != null
          ? catalogIngredients[String(line.ingredientId)]
          : null;
        const itemEntry = !catalogEntry && line.ingredientId != null
          ? itemsById.get(String(line.ingredientId))
          : null;
        const ingredient = catalogEntry
          || (itemEntry ? {name: itemEntry.name || line.ingredientName || '', foodGroup: itemEntry.foodGroup || 'other'} : null)
          || {name: line.ingredientName || '', foodGroup: 'other'};
        sums[classifyIngredientCategory(ingredient)] += line.lineTotal;
      }
      return;
    }

    const items = Array.isArray(purchase.items) ? purchase.items : [];
    for (const item of items) {
      if (!item) continue;
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) continue;
      if (!Number.isFinite(item.pack) || item.pack <= 0) continue;
      if (!Number.isFinite(item.price) || item.price <= 0) continue;
      const amount = Math.ceil(item.quantity / item.pack) * item.price;
      if (Number.isFinite(amount) && amount > 0) {
        sums[classifyIngredientCategory(item)] += amount;
      }
    }
  }

  /**
   * Thống kê cơ cấu chi tiêu theo 4 nhóm thực phẩm để vẽ biểu đồ Donut.
   */
  function buildCategoryBreakdown(plans, catalogIngredients) {
    const sums = {protein: 0, vegetable: 0, starch: 0, seasoning: 0};
    if (Array.isArray(plans)) {
      for (const plan of plans) {
        if (!plan || !Array.isArray(plan.purchases)) continue;
        for (const purchase of plan.purchases) {
          accumulatePurchaseCategories(purchase, catalogIngredients, sums);
        }
      }
    }

    const total = sums.protein + sums.vegetable + sums.starch + sums.seasoning;
    if (!Number.isFinite(total) || total <= 0) {
      return {status: 'empty', total: 0, segments: [], topCategory: null};
    }

    const segments = [];
    for (const key of CATEGORY_ORDER) {
      const amount = sums[key];
      if (amount > 0) {
        segments.push({
          key,
          label: CATEGORY_META[key].label,
          amount,
          percent: Math.round((amount * 100) / total),
          color: CATEGORY_META[key].color
        });
      }
    }

    segments.sort((a, b) => b.amount - a.amount);
    const percentSum = segments.reduce((sum, seg) => sum + seg.percent, 0);
    if (segments.length > 0 && percentSum !== 100) {
      segments[0].percent += 100 - percentSum;
    }

    return {
      status: 'ready',
      total,
      segments,
      topCategory: segments[0] ? {...segments[0]} : null
    };
  }

  /**
   * Tính chi phí trung bình mỗi bữa ăn (Sáng/Trưa/Tối/Phụ) từ các ngày đã diễn ra.
   */
  function buildMealCostAverages(plans) {
    if (!Array.isArray(plans) || !plans.length) {
      return {status: 'empty', items: [], maxAverage: 0, highest: null};
    }

    const mealCosts = new Map();
    for (let idx = 0; idx < plans.length; idx++) {
      const plan = plans[idx];
      if (!plan || !Array.isArray(plan.mealEntries) || !plan.mealEntries.length) continue;
      const cutoffDay = plan.completedAt
        ? plan.days
        : (Number.isInteger(plan.day) ? plan.day : plan.days);
      if (!Number.isInteger(cutoffDay) || cutoffDay < 1) continue;

      const planKey = plan.id != null ? 'id:' + String(plan.id) : 'idx:' + idx;
      for (const entry of plan.mealEntries) {
        if (!entry) continue;
        if (!Number.isInteger(entry.day) || entry.day < 1 || entry.day > cutoffDay) continue;
        if (!Number.isInteger(entry.slot) || entry.slot < 0) continue;
        if (!Number.isFinite(entry.cost) || entry.cost < 0) continue;

        const normalizedSlot = plan.meals === 2
          ? (entry.slot === 0 ? 1 : (entry.slot === 1 ? 2 : entry.slot))
          : entry.slot;
        const mealKey = `${planKey}|${entry.day}|${normalizedSlot}`;
        const existing = mealCosts.get(mealKey);
        if (existing) {
          existing.cost += entry.cost;
        } else {
          mealCosts.set(mealKey, {slot: normalizedSlot, cost: entry.cost});
        }
      }
    }

    if (mealCosts.size === 0) {
      return {status: 'empty', items: [], maxAverage: 0, highest: null};
    }

    const slotBuckets = new Map();
    for (const meal of mealCosts.values()) {
      const bucket = slotBuckets.get(meal.slot) || {sum: 0, count: 0};
      bucket.sum += meal.cost;
      bucket.count += 1;
      slotBuckets.set(meal.slot, bucket);
    }

    const items = Array.from(slotBuckets.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([slot, bucket]) => ({
        slot,
        label: MEAL_SLOT_LABELS[slot] || ('Bữa ' + (slot + 1)),
        average: Math.round(bucket.sum / bucket.count),
        mealCount: bucket.count
      }));

    const maxAverage = Math.max(1, ...items.map(i => i.average));
    const highest = items.reduce((best, cur) => (cur.average > best.average ? cur : best), items[0]);

    return {
      status: 'ready',
      items,
      maxAverage,
      highest: {...highest}
    };
  }

  function addDishCount(dishMap, rawId, rawName, rawCost, rawImage) {
    if (typeof rawName !== 'string') return;
    const name = rawName.trim();
    if (!name) return;

    const normalizedRawId = typeof rawId === 'string' ? rawId.trim() : rawId;
    const hasId = (typeof normalizedRawId === 'number' && Number.isFinite(normalizedRawId))
      || (typeof normalizedRawId === 'string' && normalizedRawId !== '');
    const dishId = hasId
      ? (Number.isFinite(Number(normalizedRawId)) ? Number(normalizedRawId) : normalizedRawId)
      : null;
    const key = dishId !== null ? 'id:' + String(dishId) : 'name:' + name.toLowerCase();
    const cost = Number.isFinite(rawCost) ? rawCost : null;
    const image = typeof rawImage === 'string' ? rawImage : '';

    const entry = dishMap.get(key);
    if (entry) {
      entry.count += 1;
      if (entry.cost === null && cost !== null) entry.cost = cost;
      if (!entry.image && image) entry.image = image;
    } else {
      dishMap.set(key, {dishId, name, count: 1, cost, image});
    }
  }

  /**
   * Xếp hạng Top N món ăn được nấu/mua nhiều nhất (mặc định Top 5).
   */
  function buildTopDishes(state, plans, limit = 5) {
    const maxItems = Number.isInteger(limit) && limit > 0 ? limit : 5;
    const dishMap = new Map();

    if (Array.isArray(state?.allDishReviews)) {
      for (const review of state.allDishReviews) {
        if (!review || review.cooked === false || !review.dishName) continue;
        addDishCount(dishMap, review.dishId, review.dishName, review.dishCost, review.dishImage);
      }
    }

    let source = 'reviews';
    if (dishMap.size === 0 && Array.isArray(plans)) {
      source = 'purchases';
      for (const plan of plans) {
        if (!plan || !Array.isArray(plan.purchases)) continue;
        for (const purchase of plan.purchases) {
          if (!purchase) continue;
          if (Array.isArray(purchase.dishes) && purchase.dishes.length > 0) {
            for (const dish of purchase.dishes) {
              if (!dish) continue;
              addDishCount(dishMap, dish.id, dish.name, dish.cost, dish.image);
            }
          } else if (Array.isArray(purchase.names)) {
            const hasMatchingIds = Array.isArray(purchase.dishIds)
              && purchase.dishIds.length === purchase.names.length;
            for (let i = 0; i < purchase.names.length; i++) {
              const maybeId = hasMatchingIds ? purchase.dishIds[i] : null;
              addDishCount(dishMap, maybeId, purchase.names[i], null, '');
            }
          }
        }
      }
    }

    if (dishMap.size === 0) {
      return {status: 'empty', source: 'reviews', items: [], maxCount: 0};
    }

    const items = Array.from(dishMap.values())
      .sort((a, b) => (b.count - a.count) || a.name.localeCompare(b.name, 'vi'))
      .slice(0, maxItems);

    return {
      status: 'ready',
      source,
      items,
      maxCount: items[0].count
    };
  }

  window.FinanceAnalytics = {
    computeBurnRate,
    buildPlannedVsActualSeries,
    buildBurnDownSeries,
    classifyIngredientCategory,
    buildCategoryBreakdown,
    buildMealCostAverages,
    buildTopDishes
  };
})();

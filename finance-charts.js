(function(){
  'use strict';

  const DEFAULT_ESC_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  function localEsc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => DEFAULT_ESC_MAP[ch]);
  }

  function esc(value) {
    const uiEsc = typeof window !== 'undefined' && window.UI && typeof window.UI.esc === 'function'
      ? window.UI.esc
      : localEsc;
    const escaped = uiEsc(value);
    // Ensure quotes in attributes are always escaped even if a host mock only escapes < and &.
    return String(escaped ?? '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function money(value) {
    if (typeof window !== 'undefined' && window.UI && typeof window.UI.money === 'function') {
      return window.UI.money(value);
    }
    return Number.isFinite(value)
      ? new Intl.NumberFormat('vi-VN').format(value) + 'đ'
      : 'Chưa xác định';
  }

  function finiteOr(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function fmt(value) {
    const safe = finiteOr(value, 0);
    return Number(safe.toFixed(2));
  }

  function renderGridY(padLeft, padTop, plotWidth, plotHeight, maxValue) {
    const baseY = padTop + plotHeight;
    const ratios = [0, 0.5, 1];
    return ratios.map(ratio => {
      const y = fmt(baseY - ratio * plotHeight);
      const tickVal = Math.round(maxValue * ratio);
      return (
        `<line class="chart-grid-line" x1="${padLeft}" y1="${y}" x2="${padLeft + plotWidth}" y2="${y}" stroke="#e5e7eb" stroke-width="1" />` +
        `<text class="chart-axis-label" x="${padLeft - 8}" y="${fmt(y + 4)}" text-anchor="end">${esc(money(tickVal))}</text>`
      );
    }).join('');
  }

  function formatDiffSummary(difference) {
    if (!Number.isFinite(difference)) return 'Chưa có dự chi';
    if (difference > 0) return 'Tiết kiệm ' + money(difference);
    if (difference < 0) return 'Vượt dự chi ' + money(-difference);
    return 'Đúng dự chi · 0đ';
  }

  /**
   * Render biểu đồ vòng tròn đồng tâm theo dõi tốc độ đốt ngân sách (Burn-rate).
   */
  function renderBurnRateBar(burnRate) {
    if (!burnRate || burnRate.status !== 'ready') {
      return '<div class="burn-rate-empty"><p class="hint">Chưa có kế hoạch để theo dõi tốc độ chi tiêu.</p></div>';
    }

    const level = burnRate.level === 'danger' || burnRate.level === 'warn' ? burnRate.level : 'safe';
    const barPercent = Math.round(clamp(finiteOr(burnRate.barPercent, 0), 0, 100));
    const timePercent = Math.round(clamp(finiteOr(burnRate.timePercent, 0), 0, 100));
    const rawSpentPct = Number.isFinite(burnRate.spentRatio) && burnRate.spentRatio > 1
      ? Math.round(burnRate.spentRatio * 100)
      : barPercent;
    const spentCap = barPercent > 0 && barPercent < 100 ? 'round' : 'butt';
    const timeCap = timePercent > 0 && timePercent < 100 ? 'round' : 'butt';
    const hasAmounts = Number.isFinite(burnRate.spent) && Number.isFinite(burnRate.budget) && burnRate.budget > 0;
    const amountDetail = hasAmounts
      ? `<span class="burn-legend-sub number">${esc(money(burnRate.spent))} / ${esc(money(burnRate.budget))}</span>`
      : '';
    const label = burnRate.label || '';
    const advice = burnRate.advice || '';
    const ringLabel = `Biểu đồ tốc độ đốt tiền: đã chi ${rawSpentPct}% ngân sách so với ${timePercent}% thời gian`;

    return (
      `<section class="panel finance-burn-card burn-level-${level}" data-burn-rate>` +
        '<div class="burn-rate-head row between wrap">' +
          '<h2>Tốc độ đốt tiền</h2>' +
          `<span class="badge burn-badge-${level}">${esc(label)}</span>` +
        '</div>' +
        '<div class="burn-rate-body">' +
          `<svg class="burn-ring-svg" viewBox="0 0 164 164" role="img" aria-label="${esc(ringLabel)}">` +
            `<title>${esc(ringLabel)}</title>` +
            '<circle class="burn-ring-track" cx="82" cy="82" r="64" fill="none" stroke-width="14" />' +
            `<circle class="burn-ring-spent" cx="82" cy="82" r="64" pathLength="100" fill="none" stroke-width="14" ` +
              `stroke-dasharray="${barPercent} ${100 - barPercent}" stroke-linecap="${spentCap}" transform="rotate(-90 82 82)">` +
              `<title>${esc(`Đã chi ${rawSpentPct}% ngân sách`)}</title>` +
            '</circle>' +
            '<circle class="burn-ring-time-track" cx="82" cy="82" r="46" fill="none" stroke-width="8" />' +
            `<circle class="burn-ring-time" cx="82" cy="82" r="46" pathLength="100" fill="none" stroke-width="8" ` +
              `stroke-dasharray="${timePercent} ${100 - timePercent}" stroke-linecap="${timeCap}" transform="rotate(-90 82 82)">` +
              `<title>${esc(`Tiến độ thời gian ${timePercent}%`)}</title>` +
            '</circle>' +
            `<text class="burn-ring-value" x="82" y="81" text-anchor="middle">${rawSpentPct}%</text>` +
            '<text class="burn-ring-caption" x="82" y="100" text-anchor="middle">đã chi</text>' +
          '</svg>' +
          '<div class="burn-rate-details">' +
            '<ul class="burn-rate-legend">' +
              '<li class="burn-legend-item">' +
                '<span class="burn-dot burn-dot-spent" aria-hidden="true"></span>' +
                '<span class="burn-legend-text">' +
                  '<span class="burn-legend-name">Ngân sách đã chi</span>' +
                  amountDetail +
                '</span>' +
                `<strong class="burn-legend-pct number">${rawSpentPct}%</strong>` +
              '</li>' +
              '<li class="burn-legend-item">' +
                '<span class="burn-dot burn-dot-time" aria-hidden="true"></span>' +
                '<span class="burn-legend-text">' +
                  '<span class="burn-legend-name">Tiến độ thời gian</span>' +
                '</span>' +
                `<strong class="burn-legend-pct number">${timePercent}%</strong>` +
              '</li>' +
            '</ul>' +
            `<p class="burn-rate-advice">${esc(advice)}</p>` +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  /**
   * Render biểu đồ cột đôi Dự chi vs Thực chi theo từng đợt mua.
   */
  function renderPlannedVsActualChart(series) {
    if (!series || series.status !== 'ready' || !Array.isArray(series.items) || !series.items.length) {
      return '<div class="chart-empty"><p>Chưa có giao dịch mua nào để so sánh dự chi và thực chi.</p></div>';
    }

    const items = series.items;
    const padLeft = 76;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 42;
    const plotWidth = 560 - padLeft - padRight;
    const plotHeight = 240 - padTop - padBottom;
    const baseY = padTop + plotHeight;

    const computedMax = Math.max(
      1,
      ...items.flatMap(item => [
        Number.isFinite(item?.planned) && item.planned > 0 ? item.planned : 0,
        Number.isFinite(item?.actual) && item.actual > 0 ? item.actual : 0
      ])
    );
    const maxValue = Number.isFinite(series.maxValue) && series.maxValue > 0 ? series.maxValue : computedMax;
    const slotW = plotWidth / items.length;
    const barW = clamp((slotW - 10) / 2, 8, 22);
    const gap = 4;

    const gridSvg = renderGridY(padLeft, padTop, plotWidth, plotHeight, maxValue);
    const barsSvg = items.map((item, idx) => {
      const safeItem = item || {};
      const itemLabel = safeItem.label || ('Lần ' + finiteOr(safeItem.number, idx + 1));
      const cx = padLeft + (idx + 0.5) * slotW;
      const xPlanned = fmt(cx - barW - gap / 2);
      const xActual = fmt(cx + gap / 2);

      const hasPlanned = safeItem.planned !== null && Number.isFinite(safeItem.planned);
      const actualVal = Math.max(0, finiteOr(safeItem.actual, 0));
      const diffText = formatDiffSummary(safeItem.difference);

      let plannedSvg;
      if (hasPlanned) {
        const plannedVal = Math.max(0, safeItem.planned);
        const hPlanned = fmt((plannedVal / maxValue) * plotHeight);
        const yPlanned = fmt(baseY - hPlanned);
        const plannedTooltip = `${itemLabel} · Dự chi: ${money(plannedVal)} (${diffText})`;
        plannedSvg =
          `<rect class="chart-bar-planned" x="${xPlanned}" y="${yPlanned}" width="${fmt(barW)}" height="${hPlanned}" fill="#286342" rx="3">` +
            `<title>${esc(plannedTooltip)}</title>` +
          '</rect>';
      } else {
        const missingTooltip = `${itemLabel} · Chưa có dự chi`;
        plannedSvg =
          `<line class="chart-bar-missing" x1="${xPlanned}" y1="${fmt(baseY - 4)}" x2="${fmt(xPlanned + barW)}" y2="${fmt(baseY - 4)}" stroke="#9ca3af" stroke-width="2" stroke-dasharray="3 2">` +
            `<title>${esc(missingTooltip)}</title>` +
          '</line>' +
          `<text class="chart-missing-label" x="${fmt(xPlanned + barW / 2)}" y="${fmt(baseY - 9)}" text-anchor="middle">—</text>`;
      }

      const isOver = hasPlanned && actualVal > safeItem.planned;
      const actualColor = isOver ? '#b9382c' : '#d97706';
      const hActual = fmt((actualVal / maxValue) * plotHeight);
      const yActual = fmt(baseY - hActual);
      const actualTooltip = `${itemLabel} · Thực chi: ${money(actualVal)} (${diffText})`;

      const actualSvg =
        `<rect class="chart-bar-actual${isOver ? ' is-over' : ''}" x="${xActual}" y="${yActual}" width="${fmt(barW)}" height="${hActual}" fill="${actualColor}" rx="3">` +
          `<title>${esc(actualTooltip)}</title>` +
        '</rect>';

      const xLabelSvg = `<text class="chart-axis-label" x="${fmt(cx)}" y="${baseY + 18}" text-anchor="middle">${esc(itemLabel)}</text>`;
      return plannedSvg + actualSvg + xLabelSvg;
    }).join('');

    const ariaLabel = `Biểu đồ so sánh dự chi và thực chi cho ${items.length} lần mua`;
    return (
      '<div class="chart-container">' +
        `<svg class="chart-svg" viewBox="0 0 560 240" role="img" aria-label="${esc(ariaLabel)}">` +
          `<title>${esc(ariaLabel)}</title>` +
          gridSvg +
          barsSvg +
        '</svg>' +
        '<div class="chart-legend">' +
          '<span class="chart-legend-item"><i class="legend-swatch" style="background:#286342"></i>Dự chi</span>' +
          '<span class="chart-legend-item"><i class="legend-swatch" style="background:#d97706"></i>Thực chi</span>' +
          '<span class="chart-legend-item"><i class="legend-swatch" style="background:#b9382c"></i>Vượt dự chi</span>' +
        '</div>' +
      '</div>'
    );
  }

  /**
   * Render biểu đồ đường Burn-down ngân sách theo ngày.
   */
  function renderBurnDownChart(series) {
    if (!series || series.status !== 'ready') {
      return '<div class="chart-empty"><p>Chưa có kế hoạch đang hoạt động để vẽ đường suy giảm ngân sách.</p></div>';
    }

    const padLeft = 76;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 40;
    const plotWidth = 560 - padLeft - padRight;
    const plotHeight = 240 - padTop - padBottom;
    const baseY = padTop + plotHeight;

    const initialBudget = Math.max(1, finiteOr(series.initialBudget, 1));
    const totalDays = Math.max(1, finiteOr(series.totalDays, 1));
    const statusFlag = series.statusFlag === 'over' ? 'over' : 'safe';

    const xForDay = day => fmt(padLeft + (clamp(finiteOr(day, 0), 0, totalDays) / totalDays) * plotWidth);
    const yForValue = value => fmt(baseY - (clamp(finiteOr(value, 0), 0, initialBudget) / initialBudget) * plotHeight);

    const gridSvg = renderGridY(padLeft, padTop, plotWidth, plotHeight, initialBudget);

    const idealStart = Array.isArray(series.idealPoints) && series.idealPoints[0]
      ? series.idealPoints[0]
      : {day: 0, value: initialBudget};
    const idealEnd = Array.isArray(series.idealPoints) && series.idealPoints[1]
      ? series.idealPoints[1]
      : {day: totalDays, value: 0};

    const idealLineSvg =
      `<line class="chart-ideal-line" x1="${xForDay(idealStart.day)}" y1="${yForValue(idealStart.value)}" ` +
      `x2="${xForDay(idealEnd.day)}" y2="${yForValue(idealEnd.value)}" ` +
      'stroke="#6b7280" stroke-width="2" stroke-dasharray="6 6">' +
      `<title>${esc(`Đường lý tưởng: ${money(initialBudget)} → ${money(0)}`)}</title>` +
      '</line>';

    const actualPoints = Array.isArray(series.actualPoints) && series.actualPoints.length
      ? series.actualPoints.filter(p => p && Number.isFinite(p.day) && Number.isFinite(p.value))
      : [{day: 0, value: initialBudget}];

    const lineColor = statusFlag === 'over' ? '#d97706' : '#286342';
    const polylinePoints = actualPoints.map(p => `${xForDay(p.day)},${yForValue(p.value)}`).join(' ');
    const polylineSvg = actualPoints.length
      ? `<polyline class="chart-actual-line" fill="none" stroke="${lineColor}" stroke-width="3" points="${polylinePoints}" />`
      : '';

    const circlesSvg = actualPoints.map(p => {
      const isNegative = p.value < 0;
      const pointColor = isNegative ? '#b9382c' : lineColor;
      const tooltip = `Ngày ${p.day}: Còn ${money(p.value)}`;
      return (
        `<circle class="${isNegative ? 'chart-point-over' : 'chart-point'}" cx="${xForDay(p.day)}" cy="${yForValue(p.value)}" r="4.5" fill="${pointColor}">` +
          `<title>${esc(tooltip)}</title>` +
        '</circle>'
      );
    }).join('');

    const xTicks = [0, ...(totalDays >= 4 ? [Math.round(totalDays / 2)] : []), totalDays];
    const xAxisSvg = xTicks.map((day, idx) => {
      const anchor = idx === 0 ? 'start' : (idx === xTicks.length - 1 ? 'end' : 'middle');
      return `<text class="chart-axis-label" x="${xForDay(day)}" y="${baseY + 18}" text-anchor="${anchor}">${esc('Ngày ' + day)}</text>`;
    }).join('');

    const ariaLabel = `Biểu đồ suy giảm ngân sách qua ${totalDays} ngày`;
    return (
      '<div class="chart-container">' +
        `<svg class="chart-svg" viewBox="0 0 560 240" role="img" aria-label="${esc(ariaLabel)}">` +
          `<title>${esc(ariaLabel)}</title>` +
          gridSvg +
          idealLineSvg +
          polylineSvg +
          circlesSvg +
          xAxisSvg +
        '</svg>' +
        `<p class="chart-status chart-status-${statusFlag}">${esc(series.summary || '')}</p>` +
        '<div class="chart-legend">' +
          '<span class="chart-legend-item"><i class="legend-swatch legend-dashed"></i>Đường lý tưởng</span>' +
          `<span class="chart-legend-item"><i class="legend-swatch" style="background:${lineColor}"></i>Thực tế còn lại</span>` +
        '</div>' +
      '</div>'
    );
  }

  /**
   * Render biểu đồ Donut cơ cấu chi tiêu theo 4 nhóm thực phẩm.
   */
  function renderCategoryDonutChart(breakdown) {
    if (!breakdown || breakdown.status !== 'ready' || !Array.isArray(breakdown.segments) || !breakdown.segments.length) {
      return '<div class="chart-empty"><p>Chưa có dữ liệu nguyên liệu mua để phân tích cơ cấu nhóm thực phẩm.</p></div>';
    }

    const total = Math.max(0, finiteOr(breakdown.total, 0));
    let offset = 0;
    const circlesSvg = breakdown.segments.map(seg => {
      const pct = clamp(finiteOr(seg?.percent, 0), 0, 100);
      const remaining = fmt(Math.max(0, 100 - pct));
      const dashOffset = fmt(offset === 0 ? 0 : -offset);
      offset += pct;
      const color = esc(seg?.color || '#286342');
      const label = seg?.label || '';
      const amount = finiteOr(seg?.amount, 0);
      const tooltip = `${label}: ${money(amount)} (${fmt(pct)}%)`;
      return (
        `<circle cx="90" cy="90" r="66" pathLength="100" fill="none" stroke="${color}" stroke-width="20" ` +
        `stroke-dasharray="${fmt(pct)} ${remaining}" stroke-dashoffset="${dashOffset}" transform="rotate(-90 90 90)">` +
          `<title>${esc(tooltip)}</title>` +
        '</circle>'
      );
    }).join('');

    const legendItems = breakdown.segments.map(seg => {
      const pct = clamp(finiteOr(seg?.percent, 0), 0, 100);
      const color = esc(seg?.color || '#286342');
      const amount = finiteOr(seg?.amount, 0);
      return (
        '<li class="donut-legend-item">' +
          `<span class="donut-dot" style="background:${color}"></span>` +
          `<span class="donut-name">${esc(seg?.label || '')}</span>` +
          `<span class="donut-amount number">${esc(money(amount))}</span>` +
          `<span class="donut-percent">${fmt(pct)}%</span>` +
        '</li>'
      );
    }).join('');

    const top = breakdown.topCategory;
    const topInsight = top
      ? `<p class="donut-insight">Nhóm chi cao nhất: <strong>${esc(top.label || '')}</strong> (${esc(money(finiteOr(top.amount, 0)))} · ${fmt(clamp(finiteOr(top.percent, 0), 0, 100))}%).</p>`
      : '';

    const ariaLabel = `Biểu đồ cơ cấu chi tiêu theo nhóm thực phẩm, tổng ${money(total)}`;
    return (
      '<div class="donut-layout">' +
        `<svg class="donut-svg" viewBox="0 0 180 180" role="img" aria-label="${esc(ariaLabel)}">` +
          `<title>${esc(ariaLabel)}</title>` +
          '<circle cx="90" cy="90" r="66" fill="none" stroke="#e5e7eb" stroke-width="20" />' +
          circlesSvg +
          '<text class="donut-center-caption" x="90" y="83" text-anchor="middle">Tổng chi</text>' +
          `<text class="donut-center-total" x="90" y="102" text-anchor="middle">${esc(money(total))}</text>` +
        '</svg>' +
        '<div class="donut-details">' +
          `<ul class="donut-legend">${legendItems}</ul>` +
          topInsight +
        '</div>' +
      '</div>'
    );
  }

  /**
   * Render biểu đồ thanh ngang chi phí trung bình theo từng bữa.
   */
  function renderMealAverageChart(averages) {
    if (!averages || averages.status !== 'ready' || !Array.isArray(averages.items) || !averages.items.length) {
      return '<div class="chart-empty"><p>Chưa có dữ liệu thực đơn để tính chi phí trung bình từng bữa.</p></div>';
    }

    const items = averages.items;
    const fallbackMax = Math.max(1, ...items.map(i => (Number.isFinite(i?.average) && i.average > 0 ? i.average : 0)));
    const maxAverage = Number.isFinite(averages.maxAverage) && averages.maxAverage > 0 ? averages.maxAverage : fallbackMax;
    const highestSlot = averages.highest ? averages.highest.slot : null;

    const rowsHtml = items.map(item => {
      const avg = Math.max(0, finiteOr(item?.average, 0));
      const mealCount = Math.max(0, finiteOr(item?.mealCount, 0));
      const pct = Math.round(clamp((avg * 100) / maxAverage, 0, 100));
      const isHighest = highestSlot !== null && item?.slot === highestSlot;
      return (
        `<div class="hbar-row${isHighest ? ' is-highest' : ''}">` +
          '<div class="hbar-meta">' +
            `<span class="hbar-label">${esc(item?.label || '')}</span>` +
            `<span class="hbar-sub muted">${mealCount} bữa</span>` +
          '</div>' +
          `<div class="hbar-track"><div class="hbar-fill" style="width:${pct}%"></div></div>` +
          `<strong class="hbar-value number">${esc(money(avg))}</strong>` +
        '</div>'
      );
    }).join('');

    return (
      `<div class="hbar-list" role="img" aria-label="${esc('Chi phí trung bình theo từng bữa ăn')}">` +
        rowsHtml +
      '</div>'
    );
  }

  /**
   * Render biểu đồ xếp hạng Top 5 món ăn được nấu/mua nhiều nhất.
   */
  function renderTopDishesChart(topDishes) {
    if (!topDishes || topDishes.status !== 'ready' || !Array.isArray(topDishes.items) || !topDishes.items.length) {
      return '<div class="chart-empty"><p>Chưa có lịch sử nấu ăn hoặc mua sắm để xếp hạng món ăn quen thuộc.</p></div>';
    }

    const items = topDishes.items.slice(0, 5);
    const fallbackMax = Math.max(1, ...items.map(i => (Number.isFinite(i?.count) && i.count > 0 ? i.count : 0)));
    const maxCount = Number.isFinite(topDishes.maxCount) && topDishes.maxCount > 0 ? topDishes.maxCount : fallbackMax;

    const rowsHtml = items.map((item, idx) => {
      const count = Math.max(0, finiteOr(item?.count, 0));
      const pct = Math.round(clamp((count * 100) / maxCount, 0, 100));
      const name = item?.name || '';
      const rawImage = typeof item?.image === 'string' ? item.image.trim() : '';
      const thumbHtml = rawImage
        ? `<img class="top-dish-thumb" src="assets/images/${esc(encodeURIComponent(rawImage))}" alt="${esc(name)}" loading="lazy">`
        : '';
      const costHtml = Number.isFinite(item?.cost)
        ? `<span class="top-dish-cost muted number">${esc(money(item.cost))}</span>`
        : '';

      return (
        '<div class="hbar-row top-dish-row">' +
          `<span class="top-dish-rank">#${idx + 1}</span>` +
          thumbHtml +
          '<div class="top-dish-main">' +
            '<div class="hbar-meta">' +
              `<span class="hbar-label">${esc(name)}</span>` +
              costHtml +
            '</div>' +
            `<div class="hbar-track"><div class="hbar-fill" style="width:${pct}%"></div></div>` +
          '</div>' +
          `<strong class="hbar-value number">${count} lần</strong>` +
        '</div>'
      );
    }).join('');

    const sourceCaption = topDishes.source === 'reviews'
      ? 'Thống kê từ các món bạn đã đánh dấu Đã nấu.'
      : 'Thống kê từ thực đơn các đợt đã mua.';

    return (
      '<div class="top-dishes-chart">' +
        `<div class="hbar-list top-dishes-list" role="img" aria-label="${esc('Xếp hạng Top 5 món ăn quen thuộc')}">` +
          rowsHtml +
        '</div>' +
        `<p class="chart-caption muted">${esc(sourceCaption)}</p>` +
      '</div>'
    );
  }

  window.FinanceCharts = {
    renderBurnRateBar,
    renderPlannedVsActualChart,
    renderBurnDownChart,
    renderCategoryDonutChart,
    renderMealAverageChart,
    renderTopDishesChart
  };
})();

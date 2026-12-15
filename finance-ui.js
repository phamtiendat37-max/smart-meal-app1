/* Budget/history presentation by Danh; SQLite facts are supplied by the API. */
(function(){
  'use strict';
  const A=window.UI,{esc,money,icon}=A;
  const title=(heading,note)=>'<div class="view-title"><div><h1>'+esc(heading)+'</h1><p>'+esc(note)+'</p></div></div>';

  function budget(){
    const b=BudgetHistory.getSummary(A.state);
    const interval=A.state.hasFridge===false?1:3,unit=interval===1?'ngày':'đợt 3 ngày';
    const heading=title('Quản lý ngân sách','Ngân sách và thực chi của kế hoạch · lưu theo tài khoản.');
    if(b.status!=='ready')return heading+financeProblem(b);
    const FA=window.FinanceAnalytics,FC=window.FinanceCharts;
    const dailyAllowance=Number.isFinite(b.daysLeft)&&b.daysLeft>0
      ?money(Math.floor(b.remaining/b.daysLeft))
      :'Đã hoàn tất';
    const metrics=[
      ['initialBudget','Ngân sách ban đầu',money(b.initialBudget),'Tổng ngân sách đang áp dụng cho kỳ này.'],
      ['remaining','Ngân sách còn lại',money(b.remaining),'Ngân sách ban đầu trừ tổng thực chi.'],
      ['daysLeft','Số ngày còn lại',b.daysLeft+' ngày','Theo ngày hiện tại của kế hoạch.'],
      ['dailyAllowance','Định mức ngày hôm nay',dailyAllowance,'Ngân sách còn lại chia đều cho số ngày còn lại.'],
      ['tripsLeft',interval===1?'Số lần mua dự kiến còn lại':'Số đợt dự kiến còn lại',b.tripsLeft+(interval===1?' lần':' đợt'),b.totalTrips+(interval===1?' lần mua':' đợt')+' dự kiến − '+b.recordedTrips+(interval===1?' lần mua':' đợt')+' đã được cấp tiền hoặc hoàn tất; tối thiểu 0.'],
      ['nextTripAllowance',interval===1?'Ngân sách cho lần mua hôm nay':'Ngân sách cho buổi đi chợ tiếp theo',b.nextTripAllowance===null?'Không còn lần mua tiếp theo':money(b.nextTripAllowance),'Phân bổ theo nhịp '+unit+'; lần cuối chỉ tính số ngày thực sự còn lại.'],
      ['spent','Tổng số tiền thực tế đã chi',money(b.spent),'Cộng tất cả lần mua đã ghi nhận trong kỳ.'],
      ['lastActual',interval===1?'Thực chi lần mua gần nhất':'Thực chi đợt gần nhất',b.lastActual===null?'Chưa ghi nhận':money(b.lastActual),'Khoản thực chi được ghi nhận sau cùng, kể cả 0đ.']
    ];
    const burnRateHtml=FA&&FC&&typeof FA.computeBurnRate==='function'&&typeof FC.renderBurnRateBar==='function'
      ?FC.renderBurnRateBar(FA.computeBurnRate(A.state))
      :'';
    return heading+`<div class="finance-grid">${metrics.map(([key,label,value,note])=>`<section class="panel finance-metric ${key==='remaining'?'finance-primary':''}"><h2>${label}</h2><strong class="number" data-budget="${key}">${value}</strong><p>${esc(note)}</p></section>`).join('')}</div>
      ${burnRateHtml}
      ${b.scheduleExceeded?`<p class="hint warn section-space">${interval===1?'Số lần mua thực tế đã vượt số lần mua dự kiến.':'Số lần mua thực tế đã vượt số đợt dự kiến.'} Tất cả khoản thực chi vẫn được giữ và tính vào tổng.</p>`:''}
      <section class="panel section-space finance-note"><h2>Cách phân bổ tiền</h2><p>Tổng số lần mua dự kiến = làm tròn lên (số ngày ÷ ${interval}). Với B là tiền còn lại, n là tổng số ngày và x là số ${unit} đã được mua: khoản tiếp theo = làm tròn xuống [B × min(${interval}, n − ${interval}x) ÷ (n − ${interval}x)]. Ngừng phân bổ khi hết lần mua hoặc kỳ đã kết thúc.</p><p>Danh sách đi chợ ${interval===1?'được tính riêng cho từng ngày, phù hợp với chế độ không có tủ lạnh.':'cộng gộp nhu cầu của cả đợt 3 ngày trước khi làm tròn gói.'} Giao dịch cũ theo ngày vẫn chỉ tính đúng những ngày đã được mua hoặc hoàn tất.</p><button class="btn" data-go="history">Xem lịch sử chi tiêu ${icon('arrow')}</button></section>`;
  }
  function financeProblem(result){return `<section class="panel empty"><h2>${result.status==='empty'?'Chưa có kỳ kế hoạch':'Chưa thể hiển thị số liệu'}</h2><p>${esc(result.message||'Hãy thiết lập kế hoạch để xem ngân sách và lịch sử.')}</p><button class="btn mt" data-go="setup">Mở thiết lập kế hoạch</button></section>`;}
  function differenceLabel(value){return value===null?'Chưa có dự chi nguyên liệu':value>0?'Tiết kiệm '+money(value):value<0?'Vượt dự chi '+money(-value):'Đúng dự chi · 0đ';}
  let historyCache=null;
  const historyKey=()=>JSON.stringify([A.account?.id||null,A.state.version??null]);
  async function mountHistory(){
    const key=historyKey();
    if(historyCache?.key===key)return;
    const entry=historyCache={key,data:null,error:'',pending:true};
    try{
      const plans=await AppApi.request('/api/plans');
      const data=BudgetHistory.getAccountHistory(plans);
      if(data.status!=='ready')throw Error(data.message);
      entry.data=data;
    }catch(error){entry.error=error.message||'Không tải được lịch sử mua.';}
    finally{
      entry.pending=false;
      if(historyCache===entry&&A.tab==='history')A.render();
    }
  }
  function retryHistory(){historyCache=null;A.render();}
  function planLabel(timestamp){
    return 'Kỳ bắt đầu '+new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(timestamp*1000));
  }

  function dishHistorySection(allDishReviews) {
    const list = Array.isArray(allDishReviews) ? allDishReviews : [];
    const count = list.length;
    const ratedItems = list.filter(x => x.rating);
    const avgRating = ratedItems.length ? (ratedItems.reduce((sum, x) => sum + x.rating, 0) / ratedItems.length).toFixed(1) : null;
    const mealNames = ['Bữa sáng', 'Bữa trưa', 'Bữa tối'];

    return `
      <section class="panel section-space cooked-dishes-history">
        <div class="panel-head">
          <div>
            <h2>Lịch sử món đã nấu &amp; Đánh giá (${count} món)</h2>
            <p>Nhật ký các món bạn đã tự nấu kèm đánh giá khẩu vị và kinh nghiệm nêm nếm.</p>
          </div>
          ${avgRating ? `<div class="badge primary">Điểm trung bình: ${avgRating} ⭐</div>` : ''}
        </div>

        ${count ? `
          <div class="cooked-history-grid mt">
            ${list.map(item => {
              const timeStr = item.cookedAt || item.createdAt ? new Intl.DateTimeFormat('vi-VN', {
                day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
              }).format(new Date((item.cookedAt || item.createdAt) * 1000)) : 'Gần đây';
              const mealLabel = mealNames[item.slot] || ('Bữa ' + (item.slot + 1));
              return `
                <article class="cooked-history-card panel">
                  <div class="cooked-history-header row between wrap">
                    <div>
                      <strong class="cooked-dish-title">🍲 ${esc(item.dishName)}</strong>
                      <span class="muted small"> · Ngày ${item.day} (${mealLabel})</span>
                    </div>
                    <small class="muted">${timeStr}</small>
                  </div>

                  <div class="cooked-history-meta row between mt">
                    <div class="cooked-rating-stars">
                      ${item.rating ? `<span class="stars" style="color:#f59e0b;font-size:16px;">${'★'.repeat(item.rating)}${'☆'.repeat(5 - item.rating)}</span> <strong class="small">${item.rating}/5</strong>` : '<span class="muted small">Chưa chấm sao</span>'}
                    </div>
                    ${item.dishCost ? `<span class="number small muted">Giá món: ${money(item.dishCost)}</span>` : ''}
                  </div>

                  ${item.comment ? `
                    <div class="cooked-comment-box mt">
                      <p class="cooked-comment-text">“${esc(item.comment)}”</p>
                    </div>
                  ` : '<p class="hint small mt">Chưa có ghi chú kinh nghiệm cho món này.</p>'}
                </article>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="panel empty mt">
            <p role="status">Chưa có món ăn nào được đánh dấu đã nấu.</p>
            <p class="caption">Hãy vào trang Thực đơn hôm nay và bấm "Đã nấu" để theo dõi và ghi nhận xét món ăn!</p>
            <button type="button" class="btn mt" data-go="menu">Mở Thực đơn hôm nay</button>
          </div>
        `}
      </section>
    `;
  }

  function renderHistoryCharts(FA, FC, h) {
    if (!FA || !FC) return '';
    const charts = [
      ['planned-vs-actual', 'So sánh Dự chi vs Thực chi', 'panel chart-card', () => FC.renderPlannedVsActualChart(FA.buildPlannedVsActualSeries(h))],
      ['category-donut', 'Cơ cấu chi phí theo nhóm thực phẩm', 'panel chart-card', () => FC.renderCategoryDonutChart(FA.buildCategoryBreakdown(h.plans, window.Demo?.ingredients))],
      ['burn-down', 'Tốc độ tiêu tiền (Burn-down)', 'panel chart-card', () => FC.renderBurnDownChart(FA.buildBurnDownSeries(A.state))],
      ['meal-averages', 'Chi phí trung bình từng bữa ăn', 'panel chart-card', () => FC.renderMealAverageChart(FA.buildMealCostAverages(h.plans))],
      ['top-dishes', 'Top 5 món ăn nấu nhiều nhất', 'panel chart-card chart-card-wide', () => FC.renderTopDishesChart(FA.buildTopDishes(A.state, h.plans))]
    ];
    return `<div class="finance-charts-grid section-space">${charts.map(([id, heading, cls, renderChart]) => `<section class="${cls}" data-chart="${id}"><h2>${esc(heading)}</h2>${renderChart()}</section>`).join('')}</div>`;
  }

  function formatQuantity(value, unit) {
    if (value === null || value === undefined || value === '') return 'Chưa xác định';
    const safeUnit = unit || '';
    if (typeof A.qty === 'function') return esc(A.qty(value, safeUnit));
    return esc(safeUnit ? `${value} ${safeUnit}` : String(value));
  }

  function renderPurchaseDishes(row) {
    const dishes = Array.isArray(row.dishes)
      ? row.dishes.filter(d => d && typeof d.name === 'string' && d.name.trim())
      : [];
    if (dishes.length) {
      return `<ul class="purchase-detail-list">${dishes.map(d => {
        const img = typeof d.image === 'string' ? d.image.trim() : '';
        const thumb = img
          ? `<img class="purchase-dish-thumb" src="assets/images/${esc(encodeURIComponent(img))}" alt="${esc(d.name)}" loading="lazy">`
          : '';
        const cost = Number.isFinite(d.cost)
          ? `<span class="number muted">${esc(money(d.cost))}</span>`
          : '';
        return `<li class="purchase-dish-item">${thumb}<div class="purchase-dish-meta"><strong>${esc(d.name)}</strong>${cost}</div></li>`;
      }).join('')}</ul>`;
    }
    const names = Array.isArray(row.names)
      ? row.names.filter(n => typeof n === 'string' && n.trim())
      : [];
    if (names.length) {
      return `<ul class="purchase-detail-list">${names.map(name => `<li class="purchase-dish-item"><strong>${esc(name)}</strong></li>`).join('')}</ul>`;
    }
    return '<p class="hint">Chưa có danh sách món ăn cho lần mua này.</p>';
  }

  function renderPurchaseIngredients(row) {
    const storeLines = Array.isArray(row.storeLines) ? row.storeLines.filter(Boolean) : [];
    if (storeLines.length) {
      return `<ul class="purchase-detail-list">${storeLines.map(line => {
        const name = line.ingredientName || line.name || (line.ingredientId != null ? 'Nguyên liệu #' + line.ingredientId : 'Nguyên liệu');
        const store = typeof line.storeName === 'string' && line.storeName.trim() ? `<small class="muted">${esc(line.storeName)}</small>` : '';
        const rawQty = line.boughtQtyExact ?? line.quantityExact ?? line.quantity ?? line.packageQtyExact;
        const qtyText = rawQty !== null && rawQty !== undefined && rawQty !== '' ? formatQuantity(rawQty, line.unit) : '';
        const totalText = Number.isFinite(line.lineTotal) ? `<strong class="number">${esc(money(line.lineTotal))}</strong>` : '';
        return `<li class="summary-line"><div><strong>${esc(name)}</strong>${store ? '<br>' + store : ''}</div><div class="purchase-ing-meta">${qtyText ? `<span class="muted">${qtyText}</span>` : ''}${qtyText && totalText ? ' · ' : ''}${totalText}</div></li>`;
      }).join('')}</ul>`;
    }
    const items = Array.isArray(row.items) ? row.items.filter(Boolean) : [];
    if (items.length) {
      return `<ul class="purchase-detail-list">${items.map(item => {
        const name = item.name || (item.ingredientId != null ? 'Nguyên liệu #' + item.ingredientId : 'Nguyên liệu');
        const qtyText = formatQuantity(item.quantityExact ?? item.quantity, item.unit);
        return `<li class="summary-line"><strong>${esc(name)}</strong><span class="muted">${qtyText}</span></li>`;
      }).join('')}</ul>`;
    }
    return '<p class="hint">Chưa có chi tiết nguyên liệu cho lần mua này.</p>';
  }

  function openPurchaseDetail(purchaseId) {
    if (purchaseId === null || purchaseId === undefined || String(purchaseId).trim() === '') return;
    const entry = historyCache?.key === historyKey() ? historyCache : null;
    const rows = entry?.data?.rows;
    if (!Array.isArray(rows)) return;
    const row = rows.find(r => r && r.id !== null && r.id !== undefined && String(r.id) === String(purchaseId));
    if (!row || typeof A.openDrawer !== 'function') return;
    const dayLabel = 'Ngày ' + row.day + (row.coverageEnd ? '–' + row.coverageEnd : '');
    const plannedLabel = row.planned === null
      ? '<span class="finance-missing">Chưa có dự chi nguyên liệu</span>'
      : `<strong class="number">${esc(money(row.planned))}</strong>`;
    const diffClass = row.difference === null ? '' : row.difference < 0 ? 'finance-over' : 'finance-within';
    const html = `
      <section class="purchase-detail-summary">
        <div class="summary-line"><span>Ngày trong kỳ</span><strong>${esc(dayLabel)}</strong></div>
        <div class="summary-line"><span>Dự chi nguyên liệu</span>${plannedLabel}</div>
        <div class="summary-line"><span>Thực chi</span><strong class="number">${esc(money(row.actual))}</strong></div>
        <div class="summary-line"><span>Chênh lệch</span><strong class="finance-difference ${diffClass}">${esc(differenceLabel(row.difference))}</strong></div>
      </section>
      <section>
        <h3>Món ăn trong đợt</h3>
        ${renderPurchaseDishes(row)}
      </section>
      <section>
        <h3>Nguyên liệu đã mua</h3>
        ${renderPurchaseIngredients(row)}
      </section>`;
    A.openDrawer('Chi tiết lần mua #' + row.number, html);
  }

  function history(){
    const heading=title('Lịch sử & Thống kê','Các lần mua đã ghi nhận của bạn · gồm kỳ hiện tại và các kỳ trước.');
    const entry=historyCache?.key===historyKey()?historyCache:null;
    if(!entry||entry.pending)return heading+'<section class="panel"><p role="status">Đang tải lịch sử mua của bạn…</p></section>';
    if(entry.error)return heading+`<section class="panel"><p role="alert">${esc(entry.error)}</p><button type="button" class="btn mt" data-history-retry>Thử lại</button></section>`;
    const h=entry.data;
    const FA=window.FinanceAnalytics,FC=window.FinanceCharts;
    const chartsHtml=renderHistoryCharts(FA,FC,h);
    const rows=h.rows.length?h.rows.map(row=>{
      const hasId=row.id!==null&&row.id!==undefined&&String(row.id).trim()!=='';
      const detailBtn=hasId?`<br><button type="button" class="text-btn small" data-purchase-detail="${esc(row.id)}">Xem chi tiết</button>`:'';
      return `<tr><th scope="row">Lần mua #${row.number}${detailBtn}</th><td>${esc('Ngày '+row.day+(row.coverageEnd&&row.coverageEnd!==row.day?'–'+row.coverageEnd:row.coverageEnd===row.day?'':' (giao dịch cũ theo ngày)'))}<br><small class="muted">${esc(planLabel(row.planCreatedAt))}</small></td><td class="number">${row.planned===null?'<span class="finance-missing">Chưa có dự chi nguyên liệu</span>':money(row.planned)}</td><td class="number">${money(row.actual)}</td><td><span class="finance-difference ${row.difference===null?'':row.difference<0?'finance-over':'finance-within'}">${differenceLabel(row.difference)}</span></td></tr>`;
    }).join('')
      :'<tr><td colspan="5"><p role="status">Chưa có lần mua nào được ghi nhận.</p><p>Cập nhật thực chi sau chuyến đi chợ đầu tiên để xem thống kê.</p><button class="btn mt" data-go="shopping">Mở danh sách đi chợ</button></td></tr>';
    return heading+`<div class="finance-grid history-summary">
      <section class="panel finance-metric"><h2>Tổng tiền thực chi</h2><strong class="number">${money(h.spent)}</strong><p>Tất cả lần mua đã lưu trong tài khoản.</p></section>
      <section class="panel finance-metric"><h2>Số lần mua đã ghi nhận</h2><strong class="number">${h.recordedTrips} lần</strong><p>Mỗi lần ghi thực chi được đếm một lần, kể cả 0đ.</p></section>
      <section class="panel finance-metric"><h2>So sánh dự chi nguyên liệu</h2><strong class="finance-difference">${differenceLabel(h.difference)}</strong><p>Dự chi: ${h.difference===null?'Chưa có':money(h.comparedPlanned)} · Thực chi cùng tập: ${h.difference===null?'Chưa có':money(h.comparedActual)}</p></section>
      </div>
      ${h.excludedCount?`<p class="hint section-space">${h.excludedCount} lần mua chưa có dự chi nguyên liệu hợp lệ, không được đưa vào tổng so sánh. Tổng thực chi vẫn bao gồm các lần mua này.</p>`:''}
      ${chartsHtml}
      <section class="panel section-space finance-history"><div class="panel-head"><div><h2>Chi tiêu từng lần mua</h2><p>Mới nhất trước · chênh lệch = dự chi nguyên liệu − thực chi.</p></div></div>
      <div class="table-wrap" role="region" aria-label="Bảng chi tiêu từng lần mua, cuộn ngang để xem đủ cột" tabindex="0"><table><thead><tr><th scope="col">Lần mua</th><th scope="col">Ngày trong kỳ</th><th scope="col">Dự chi nguyên liệu</th><th scope="col">Thực chi</th><th scope="col">Chênh lệch</th></tr></thead><tbody>${rows}</tbody></table></div></section>
      ${dishHistorySection(A.state.allDishReviews)}
      <p class="caption mt">Dự chi được chụp từ danh sách nguyên liệu trước khi cập nhật tủ lạnh. Giá món và khoản phân bổ cho buổi tiếp theo không thay thế dự chi này. Bản ghi cũ được giữ nguyên.</p>`;
  }

  A.finance={budget,history,mountHistory,retryHistory,openPurchaseDetail};
})();

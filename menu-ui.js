/* Trang thực đơn chỉ đọc: dữ liệu nghiệp vụ luôn lấy từ server. */
(function(){
  'use strict';
  const A=window.UI,D=window.Demo,{esc,money,icon}=A;
  function getMealLabels(meals){
    if(meals===4)return ['Bữa sáng','Bữa trưa','Bữa xế','Bữa tối'];
    return meals===2?['Bữa trưa','Bữa tối']:['Bữa sáng','Bữa trưa','Bữa tối'];
  }
  A.getMealLabels=getMealLabels;
  const purchaseBounds=(s,day=s.day)=>{const interval=s.hasFridge===false?1:3,start=Math.floor(((day||1)-1)/interval)*interval+1;return {start,end:Math.min(s.days||start,start+interval-1)};};
  const calendarBounds=(s,day=s.day)=>{const start=Math.floor(((day||1)-1)/3)*3+1;return {start,end:Math.min(s.days||start,start+2)};};
  function visibleDays(s){
    const current=calendarBounds(s),days=new Set();
    for(let day=current.start;day<=current.end;day++)days.add(day);
    for(const [value,meals] of Object.entries(s.dailyMenus||{})){
      const day=Number(value);
      if(Number.isInteger(day)&&day>=1&&day<=s.days&&Array.isArray(meals)&&meals.some(items=>Array.isArray(items)&&items.length))days.add(day);
    }
    return [...days].sort((a,b)=>a-b);
  }
  function canRecordDay(s,day){
    const bounds=purchaseBounds(s,day),cycle=(s.cycles||[]).find(c=>day>=c.start&&day<=c.end);
    return bounds.start<=purchaseBounds(s).start&&!cycle?.provisional&&!s.cycleRecords?.[String(bounds.start)]?.provisional;
  }
  function project(s,day=s.day){
    const days=visibleDays(s);
    day=Number.isInteger(day)&&days.includes(day)?day:s.day;
    const {start,end}=purchaseBounds(s,day);
    const cycle=(s.cycles||[]).find(c=>day>=c.start&&day<=(c.end??c.start+2));
    const record=s.cycleRecords?.[String(start)],finance=s.cycleFinance?.start===start?s.cycleFinance:null;
    const status=cycle?.status??finance?.status??(s.shoppingPolicy==='store-exact-v1'?'needs_suggestion':'legacy_unverified');
    const ready=A.catalogView?.ready()===true;
    const raw=s.dailyMenus?.[String(day)]||[];
    const count=[2,3].includes(raw.length)?raw.length:([2,3].includes(s.meals)?s.meals:3);
    const labels=getMealLabels(count);
    const historicName=id=>{for(const log of s.logs||[]){const i=(log.dishIds||[]).indexOf(id);if(i>=0&&log.names?.[i])return log.names[i];}return null;};
    const meals=labels.map((label,slot)=>({label,slot,items:(Array.isArray(raw[slot])?raw[slot]:[]).map((id,ordinal)=>{
      const portioned=s.portionedMenus?.[String(day)]?.[slot];
      const dish=(Array.isArray(portioned)?portioned.find(item=>Number(item.id)===Number(id)):null)||(ready?D.dish(id):null);
      return {id,ordinal,dish,name:dish?.name||historicName(id)||(ready?`Món không còn trong danh mục (#${id})`:`Món #${id}`),cost:Number.isFinite(dish?.cost)?dish.cost:null};
    })}));
    const known=n=>Number.isFinite(n)?n:null;
    const provisional=Boolean(cycle?.provisional||record?.provisional);
    return {day,start,end,viewStart:days[0],viewEnd:days[days.length-1],visibleDays:days,labels,meals,status,ready,provisional,readOnly:!canRecordDay(s,day),saved:Boolean(record?.proposal_id),
      purchased:(s.logs||[]).some(log=>day>=log.day&&day<=(log.coverageEnd??log.day)),
      consumed:(s.consumedDays||[]).includes(day),
      available:known(cycle?.available??finance?.available??(provisional?record?.preview_budget:null)),
      estimated:['ready','purchased','provisional'].includes(status)||provisional?known(cycle?.estimated??record?.estimated??finance?.estimated):null,
      remaining:known(s.finance?.remaining??s.summary?.remaining)};
  }

  let context=null;
  const prefix='bep-menu-view:';
  function closeDetails(){
    const origin=A.menu?.detailOrigin;
    if(origin){origin.active=false;A.menu.detailOrigin=null;A.closeDrawer();}
  }
  function current(){
    const s=A.state,{start,end}=calendarBounds(s),days=visibleDays(s);
    const key=JSON.stringify([A.account?.id,s.planId??null,start,end]);
    if(context?.key!==key){
      closeDetails();let stored=null;
      try{stored=JSON.parse(window.sessionStorage.getItem(prefix+key));}catch{}
      context={key,day:Number.isInteger(stored?.day)&&days.includes(stored.day)?stored.day:Math.min(end,Math.max(start,s.day||start)),
        scrollY:Number.isFinite(stored?.scrollY)&&stored.scrollY>=0?stored.scrollY:0};
    }
    if(!days.includes(context.day))context.day=s.day;
    return context;
  }
  function remember(){
    if(!A.state.hasPlan)return;
    const view=current();view.scrollY=Number.isFinite(window.scrollY)?Math.max(0,window.scrollY):0;
    try{window.sessionStorage.setItem(prefix+view.key,JSON.stringify({day:view.day,scrollY:view.scrollY}));}catch{}
  }
  function reset(){
    closeDetails();
    if(context)try{window.sessionStorage.removeItem(prefix+context.key);}catch{}
    context=null;
  }
  function restoreView(){if(A.tab==='menu'&&A.state.hasPlan)window.scrollTo(0,current().scrollY);}
  function selectDay(value){
    const day=Number(value),s=A.state;
    if(!Number.isInteger(day)||!visibleDays(s).includes(day))return;
    closeDetails();const view=current();view.day=day;view.scrollY=0;
    try{window.sessionStorage.setItem(prefix+view.key,JSON.stringify({day,scrollY:0}));}catch{}
    A.render();const button=document.querySelector('[data-day-tab="'+day+'"]');button?.scrollIntoView({block:'nearest',inline:'nearest'});button?.focus({preventScroll:true});
  }
  function notice(v){
    if(v.provisional){
      const active=v.start<=purchaseBounds(A.state).start;
      return '<section class="panel menu-notice" role="status" data-cycle-preview><h2>'+ (active?'Dự kiến — Cần kiểm tra lại phương án':'Phương án dự kiến')+'</h2><p>Đợt ngày '+v.start+'–'+v.end+
        ' đã được lưu trước. Tồn kho, giá và ngân sách sẽ được kiểm tra lại trước khi mua.</p>'+(active?'<button class="btn" data-go="shopping">Kiểm tra phương án đã lưu</button>':'<p class="caption">Bạn đang xem trước; ngày hiện tại của kế hoạch vẫn là ngày '+A.state.day+'.</p>')+'</section>';
    }
    const messages={pending:'Chưa đến lượt đề xuất',needs_suggestion:'Chưa có phương án cho đợt hiện tại',needs_recheck:'Cần kiểm tra lại phương án mua'};
    if(!messages[v.status])return '';
    const period=v.start===v.end?'Ngày '+v.start:'Đợt ngày '+v.start+'–'+v.end;
    return '<section class="panel menu-notice" role="status"><h2>'+messages[v.status]+'</h2><p>'+period+
      ' · Dự chi: Chưa xác định. Thực đơn đã lưu gần nhất vẫn được giữ.</p>'+
      (v.status==='pending'?'':'<button class="btn" data-go="shopping">Mở luồng đề xuất đợt này</button>')+'</section>';
  }
  function render(){
    const s=A.state;
    if(!s.hasPlan)return '<div class="menu-readonly"><section class="panel empty"><h1>Chưa có kế hoạch</h1><p>Lưu một phương án để xem thực đơn và cách nấu.</p><button class="btn primary" data-go="setup">Mở thiết lập kế hoạch</button></section></div>';
    const v=project(s,current().day);
    const saved=v.saved?'Phương án đã lưu':'Thực đơn hiện có';
    const badges=[saved,v.provisional?'Dự kiến':null,v.purchased?'Đã ghi mua':null,v.consumed?'Đã ghi dùng nguyên liệu':null].filter(Boolean);
    return '<div class="menu-readonly"><header class="menu-view-heading"><div><p class="menu-eyebrow">'+(v.start===v.end?'Lần mua ngày '+v.start:'Đợt ngày '+v.start+'–'+v.end)+'</p><h1>Thực đơn ngày '+v.day+
      '</h1><p>'+s.meals+' bữa mỗi ngày · Xem món đã lưu và chuẩn bị bữa ăn.</p></div><div class="menu-badges">'+badges.map(text=>'<span class="badge">'+text+'</span>').join('')+
      (s.completed?'<span class="badge">Kế hoạch đã hoàn tất</span>':'')+'</div></header>'+
      '<div class="menu-nav-bar"><nav class="menu-day-picker" aria-label="Chọn ngày đã lưu, cuộn ngang để xem thêm" tabindex="0">'+v.visibleDays.map(day=>
        '<button type="button" class="btn" data-day-tab="'+day+'" aria-pressed="'+(day===v.day)+'">Ngày '+day+'</button>').join('')+'</nav>'+
      (!s.completed&&!s.shoppingTrip&&v.saved&&!v.purchased&&!v.consumed&&v.day>=s.day&&v.start===purchaseBounds(s).start?'<button type="button" class="btn small" data-replace-saved-day="'+v.day+'">Đổi món ngày '+v.day+'</button>':'')+
      '<button type="button" class="btn primary small menu-batch-btn" data-action="open-batch-cooked" '+(v.readOnly?'disabled':'')+'>'+icon('check')+' Đã nấu nhiều món</button></div>'+
      notice(v)+(!v.ready?'<section class="panel menu-notice" role="status"><h2>Chưa tải được chi tiết món</h2><p>'+esc(A.catalogView?.error?.message||'Danh mục chưa khớp trạng thái hiện tại. Các món đã lưu vẫn được giữ.')+
        '</p><button type="button" class="btn" data-retry-catalog>Tải lại chi tiết món</button></section>':'')+
      '<div class="menu-metrics">'+[[v.provisional?'Hạn mức dự kiến':v.start===v.end?'Hạn mức hôm nay':'Hạn mức còn của đợt',v.available],[v.provisional?'Dự chi phương án dự kiến':v.start===v.end?'Dự chi hôm nay':'Dự chi giỏ mua cả đợt',v.estimated],['Ngân sách còn lại cả kỳ',v.remaining]].map(([label,value])=>
        '<section class="panel"><span>'+label+'</span><strong class="number">'+money(value)+'</strong></section>').join('')+'</div>'+
      '<section class="menu-day-content" aria-label="Món ăn trong ngày">'+v.meals.map(meal=>
        '<section class="panel menu-meal" aria-label="'+esc(meal.label)+'"><div class="menu-meal-heading"><h2>'+esc(meal.label)+'</h2><span>'+meal.items.length+' món</span></div>'+
        (meal.items.length?'<div class="menu-dishes">'+meal.items.map(item=>{
          const rKey=v.day+'_'+meal.slot+'_'+item.id, rev=s.dishReviews?.[rKey];
          const isCooked=Boolean(rev?.cooked), rating=rev?.rating, comment=rev?.comment;
          return '<article class="menu-dish '+(isCooked?'is-cooked':'')+'">'+photo(item.dish,item.name)+
            '<div class="menu-dish-body"><div class="row between wrap"><h3>'+esc(item.name)+'</h3>'+
            (isCooked?'<span class="badge success dish-cooked-badge">'+icon('check')+' Đã nấu</span>':'')+
            '</div><p class="menu-reference-cost">Giá món tham khảo: <span class="number">'+money(item.cost)+'</span></p>'+
            (Number(item.dish?.portion?.level)>0?'<p class="hint">'+(item.dish.portion.status==='ok'?'Khẩu phần lớn hơn khoảng '+(Number(item.dish.portion.level)===2?'50':'25')+'% · Định lượng trong Cách nấu đã được điều chỉnh.':esc(item.dish.portion.note||'Cần rà soát định lượng khẩu phần.'))+'</p>':'')+
            (rating||comment?
              '<div class="menu-dish-review-snippet">'+
              (rating?'<span class="dish-stars" aria-label="'+rating+' sao">'+'★'.repeat(rating)+'☆'.repeat(5-rating)+'</span>':'')+
              (comment?'<p class="dish-comment-text">“'+esc(comment)+'”</p>':'')+
              '</div>':'')+
            (!item.dish?'<p class="hint">'+(v.ready?'Chưa có chi tiết món trong danh mục.':'Chưa tải được chi tiết món.')+'</p>':'')+
            '<div class="menu-dish-actions">'+
              '<button type="button" class="btn small" data-recipe="'+esc(item.id)+'" data-menu-recipe data-recipe-day="'+v.day+'" data-recipe-slot="'+meal.slot+'" data-recipe-ordinal="'+item.ordinal+'">Cách nấu</button>'+
              '<button type="button" class="btn small '+(isCooked?'subtle is-cooked-btn':'primary')+'" data-action="toggle-dish-cooked" data-dish="'+esc(item.id)+'" data-day="'+v.day+'" data-slot="'+meal.slot+'" '+(v.readOnly?'disabled':'')+'>'+(isCooked?'Bỏ đánh dấu':icon('check')+' Đã nấu')+'</button>'+
              '<button type="button" class="btn small" data-action="open-dish-review" data-dish="'+esc(item.id)+'" data-day="'+v.day+'" data-slot="'+meal.slot+'" data-dish-name="'+esc(item.name)+'" '+(v.readOnly?'disabled':'')+'>'+(rating?'⭐ '+rating+'★':'⭐ Đánh giá')+'</button>'+
            '</div></div></article>';
        }).join('')+'</div>':'<p class="hint">Chưa có món đã lưu cho bữa này.</p>')+'</section>'
      ).join('')+'</section>'+
      '<footer class="panel menu-links">'+(!s.completed&&['ready','purchased','legacy_unverified'].includes(v.status)?'<button class="btn primary" data-go="shopping">Xem danh sách đi chợ</button>':'')+
      '<button class="btn" data-go="setup">Về thiết lập kế hoạch</button><p class="caption">Xem thực đơn không ghi mua hoặc dùng nguyên liệu. Các thao tác đó thực hiện ở luồng riêng.</p></footer></div>';
  }
  function photo(dish,name){
    const file=typeof dish?.image==='string'?dish.image.trim():'',valid=file&&!/[\\/]/.test(file)&&file!=='.'&&file!=='..';
    return '<figure class="menu-dish-media">'+(valid?'<img data-dish-image src="assets/images/'+esc(encodeURIComponent(file))+'" alt="Ảnh minh họa món '+esc(name)+'" loading="lazy" decoding="async"><figcaption>Ảnh minh họa</figcaption>':'<div class="menu-photo-empty" role="img" aria-label="Chưa có ảnh '+esc(name)+'">Chưa có ảnh món ăn</div>')+'</figure>';
  }

  function openProteinSelector(targetDay, context = {}) {
    return window.DishReplacement.open(targetDay, context);
  }

  function openDishReviewModal(day, slot, dishId, dishName) {
    const s = A.state;
    if(!canRecordDay(s,Number(day))){A.toast('Phương án dự kiến cần được kiểm tra lại khi tới đợt trước khi ghi nấu.');return;}
    const count = [2, 3].includes(s.meals) ? s.meals : 3;
    const labels = getMealLabels(count);
    const mealLabel = labels[slot] || ('Bữa ' + (slot + 1));
    const reviewKey = day + '_' + slot + '_' + dishId;
    const existing = s.dishReviews?.[reviewKey] || {};
    let currentRating = existing.rating || 5;
    let currentComment = existing.comment || '';
    const isFav = (s.favorites || []).includes(Number(dishId));

    let modal = document.querySelector('#dish-review-dialog');
    if (!modal) {
      modal = document.createElement('dialog');
      modal.id = 'dish-review-dialog';
      modal.className = 'protein-modal dish-review-dialog';
      document.body.appendChild(modal);
    }

    function renderStars(r) {
      return [1, 2, 3, 4, 5].map(star => `
        <button type="button" class="star-btn ${star <= r ? 'active' : ''}" data-star="${star}" aria-label="${star} sao">
          ${star <= r ? '★' : '☆'}
        </button>
      `).join('');
    }

    function renderModalContent() {
      const showFavSuggestion = currentRating === 5 && !isFav;
      return `
        <header class="protein-modal-header">
          <h2>Đánh giá &amp; Nhận xét món ăn</h2>
          <button type="button" class="icon-btn" id="dish-review-close" aria-label="Đóng">${icon('close')}</button>
        </header>
        <div class="dish-review-content">
          <div class="dish-review-target">
            <h3>🍲 ${esc(dishName)}</h3>
            <p class="caption">Ngày ${day} · ${esc(mealLabel)}</p>
          </div>

          <div class="form-section mt">
            <label class="pill-title">1. Mức độ hài lòng của bạn</label>
            <div class="star-picker-row" role="radiogroup">
              ${renderStars(currentRating)}
              <span class="rating-text-hint muted">
                ${currentRating === 5 ? 'Xuất sắc! Rất ngon' : currentRating === 4 ? 'Ngon, hợp khẩu vị' : currentRating === 3 ? 'Bình thường' : currentRating === 2 ? 'Chưa hợp vị' : 'Không thích'}
              </span>
            </div>
          </div>

          ${showFavSuggestion ? `
            <div class="fav-suggest-box panel mt">
              <label class="row" style="cursor:pointer;gap:8px;">
                <input type="checkbox" id="review-add-fav" checked>
                <span>❤️ Thêm vào <strong>Món yêu thích</strong> (AI sẽ ưu tiên đề xuất cho các đợt tiếp theo)</span>
              </label>
            </div>
          ` : ''}

          <div class="form-section mt">
            <label class="pill-title" for="dish-review-comment">2. Nhận xét &amp; Kinh nghiệm nấu lần sau</label>
            <textarea id="dish-review-comment" class="dish-review-textarea" rows="3" placeholder="Ví dụ: Vừa miệng, nấu nhanh 15p, lần sau nên nêm thêm chút tiêu...">${esc(currentComment)}</textarea>
          </div>

          <p class="hint mt">💡 <em>Lưu ý: Đánh dấu món đã nấu sẽ tự động trừ các nguyên liệu của món này có trong tủ lạnh.</em></p>

          <div class="actions mt section-space">
            <button type="button" class="btn primary full" id="btn-save-dish-review">
              ${icon('check')} Lưu đánh giá &amp; Đã nấu
            </button>
            <button type="button" class="btn subtle full mt" id="btn-cancel-dish-review">Đóng</button>
          </div>
        </div>
      `;
    }

    modal.innerHTML = renderModalContent();
    if (!modal.open) modal.showModal();

    modal.onclick = async e => {
      const starBtn = e.target.closest('[data-star]');
      if (starBtn) {
        currentRating = Number(starBtn.dataset.star);
        const commentEl = modal.querySelector('#dish-review-comment');
        if (commentEl) currentComment = commentEl.value;
        modal.innerHTML = renderModalContent();
        return;
      }
      if (e.target.closest('#dish-review-close') || e.target.closest('#btn-cancel-dish-review')) {
        modal.close();
        return;
      }
      if (e.target.closest('#btn-save-dish-review')) {
        const commentEl = modal.querySelector('#dish-review-comment');
        const commentVal = commentEl ? commentEl.value.trim() : '';
        const addFav = modal.querySelector('#review-add-fav')?.checked;

        modal.close();
        try {
          await A.command('save_dish_review', {
            day: Number(day),
            slot: Number(slot),
            dishId: Number(dishId),
            rating: currentRating,
            comment: commentVal
          });
          if (addFav && !isFav) {
            await A.command('favorite', { dish_id: Number(dishId) });
          }
          A.toast('Đã lưu đánh giá món ăn và cập nhật kho nguyên liệu!');
          A.render();
        } catch (err) {
          A.toast(err.message || 'Không thể lưu đánh giá món ăn.');
        }
      }
    };
  }

  function openBatchCookedModal() {
    const s = A.state;
    if (!s.hasPlan) return;
    const count = [2, 3].includes(s.meals) ? s.meals : 3;
    const labels = getMealLabels(count);

    let modal = document.querySelector('#batch-cooked-dialog');
    if (!modal) {
      modal = document.createElement('dialog');
      modal.id = 'batch-cooked-dialog';
      modal.className = 'protein-modal batch-cooked-dialog';
      document.body.appendChild(modal);
    }

    const daysData = [];
    for (let d = 1; d <= s.days; d++) {
      if(!canRecordDay(s,d))continue;
      const meals = s.dailyMenus?.[String(d)] || [];
      const mealItems = [];
      meals.forEach((dishIds, slot) => {
        (Array.isArray(dishIds) ? dishIds : [dishIds]).forEach(id => {
          if (!id) return;
          const dish = D.dish(id);
          const reviewKey = d + '_' + slot + '_' + id;
          const rev = s.dishReviews?.[reviewKey];
          mealItems.push({
            day: d,
            slot,
            slotName: labels[slot] || ('Bữa ' + (slot + 1)),
            dishId: id,
            dishName: dish?.name || ('Món #' + id),
            cost: dish?.cost,
            isCooked: Boolean(rev?.cooked),
            rating: rev?.rating
          });
        });
      });
      if (mealItems.length) {
        daysData.push({ day: d, items: mealItems });
      }
    }

    modal.innerHTML = `
      <header class="protein-modal-header">
        <h2>Đánh dấu đã nấu nhiều món</h2>
        <button type="button" class="icon-btn" id="batch-cooked-close" aria-label="Đóng">${icon('close')}</button>
      </header>
      <div class="batch-cooked-content">
        <p class="caption">Chọn các món bạn đã tự nấu trong các ngày kế hoạch. Hệ thống sẽ tự động trừ nguyên liệu tương ứng trong tủ lạnh.</p>
        
        <div class="batch-actions-bar row between mt">
          <button type="button" class="btn small" id="btn-select-all-uncooked">Chọn tất cả món chưa nấu</button>
          <button type="button" class="btn small subtle" id="btn-deselect-all">Bỏ chọn tất cả</button>
        </div>

        <div class="batch-days-list mt">
          ${daysData.map(dGrp => `
            <div class="batch-day-group panel mt">
              <div class="row between batch-day-header">
                <strong>Ngày ${dGrp.day}</strong>
                <button type="button" class="text-btn small select-day-all-btn" data-batch-day="${dGrp.day}">Chọn cả ngày</button>
              </div>
              <div class="batch-items-grid">
                ${dGrp.items.map(item => `
                  <label class="batch-item-row ${item.isCooked ? 'already-cooked' : ''}">
                    <input type="checkbox" class="batch-dish-check" data-day="${item.day}" data-slot="${item.slot}" data-dish="${item.dishId}" ${item.isCooked ? 'checked disabled' : ''}>
                    <div class="batch-item-info">
                      <strong>${esc(item.dishName)}</strong>
                      <span class="muted small">· ${esc(item.slotName)}${item.cost ? ' · ' + money(item.cost) : ''}</span>
                    </div>
                    ${item.isCooked ? '<span class="badge success small">✓ Đã nấu</span>' : ''}
                  </label>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>

        <div class="actions mt section-space">
          <button type="button" class="btn primary full" id="btn-submit-batch-cooked">
            ${icon('check')} Xác nhận đã nấu các món đã chọn
          </button>
          <button type="button" class="btn subtle full mt" id="btn-cancel-batch-cooked">Đóng</button>
        </div>
      </div>
    `;

    if (!modal.open) modal.showModal();

    modal.onclick = async e => {
      if (e.target.closest('#batch-cooked-close') || e.target.closest('#btn-cancel-batch-cooked')) {
        modal.close();
        return;
      }
      if (e.target.closest('#btn-select-all-uncooked')) {
        modal.querySelectorAll('.batch-dish-check:not(:disabled)').forEach(cb => { cb.checked = true; });
        return;
      }
      if (e.target.closest('#btn-deselect-all')) {
        modal.querySelectorAll('.batch-dish-check:not(:disabled)').forEach(cb => { cb.checked = false; });
        return;
      }
      const dayAllBtn = e.target.closest('.select-day-all-btn');
      if (dayAllBtn) {
        const groupEl = dayAllBtn.closest('.batch-day-group');
        if (groupEl) {
          const checks = groupEl.querySelectorAll('.batch-dish-check:not(:disabled)');
          const allChecked = Array.from(checks).every(c => c.checked);
          checks.forEach(c => { c.checked = !allChecked; });
        }
        return;
      }
      if (e.target.closest('#btn-submit-batch-cooked')) {
        const checkedList = Array.from(modal.querySelectorAll('.batch-dish-check:checked:not(:disabled)')).map(cb => ({
          day: Number(cb.dataset.day),
          slot: Number(cb.dataset.slot),
          dishId: Number(cb.dataset.dish)
        }));
        if (checkedList.length === 0) {
          A.toast('Bạn chưa chọn thêm món nào để đánh dấu.');
          return;
        }
        modal.close();
        try {
          await A.command('batch_mark_dishes_cooked', { items: checkedList });
          A.toast(`Đã đánh dấu ${checkedList.length} món đã nấu và trừ nguyên liệu thành công!`);
          A.render();
        } catch (err) {
          A.toast(err.message || 'Không thể đánh dấu các món đã chọn.');
        }
      }
    };
  }

  A.menu={project,current,remember,reset,restoreView,selectDay,closeDetails,photo,detailOrigin:null,openProteinSelector,openDishReviewModal,openBatchCookedModal};
  A.renderMenu=render;
  document.addEventListener('click',async e=>{
    if(A.tab!=='menu'||!A.loaded)return;
    const day=e.target.closest('[data-day-tab]');
    if(day)selectDay(Number(day.dataset.dayTab));

    const toggleBtn = e.target.closest('[data-action="toggle-dish-cooked"]');
    if (toggleBtn) {
      const d = Number(toggleBtn.dataset.day);
      const slot = Number(toggleBtn.dataset.slot);
      const dishId = Number(toggleBtn.dataset.dish);
      const reviewKey = d + '_' + slot + '_' + dishId;
      const isCooked = Boolean(A.state.dishReviews?.[reviewKey]?.cooked);

      if (isCooked) {
        const agreed = await A.confirm('Bỏ đánh dấu đã nấu?', 'Món này sẽ chuyển về chưa nấu và nguyên liệu đã dùng sẽ được hoàn trả lại vào tủ lạnh.');
        if (!agreed) return;
        try {
          await A.command('mark_dish_cooked', { day: d, slot, dishId, cooked: false });
          A.toast('Đã bỏ đánh dấu và hoàn lại nguyên liệu vào kho.');
          A.render();
        } catch (err) {
          A.toast(err.message || 'Không thể cập nhật trạng thái.');
        }
      } else {
        try {
          await A.command('mark_dish_cooked', { day: d, slot, dishId, cooked: true });
          A.toast('Đã đánh dấu đã nấu và trừ nguyên liệu trong tủ lạnh!');
          A.render();
        } catch (err) {
          A.toast(err.message || 'Không thể cập nhật trạng thái.');
        }
      }
      return;
    }

    const reviewBtn = e.target.closest('[data-action="open-dish-review"]');
    if (reviewBtn) {
      const d = Number(reviewBtn.dataset.day);
      const slot = Number(reviewBtn.dataset.slot);
      const dishId = Number(reviewBtn.dataset.dish);
      const dishName = reviewBtn.dataset.dishName || 'Món ăn';
      openDishReviewModal(d, slot, dishId, dishName);
      return;
    }

    const batchBtn = e.target.closest('[data-action="open-batch-cooked"]');
    if (batchBtn) {
      openBatchCookedModal();
      return;
    }
  });
  document.addEventListener('error',e=>{
    if(e.target.matches?.('[data-dish-image]')){
      const figure=e.target.closest('figure');
      if(figure)figure.innerHTML='<div class="menu-photo-empty" role="img" aria-label="'+esc(e.target.alt||'Ảnh món ăn chưa có')+'">Chưa có ảnh món ăn</div>';
    }
  },true);
})();

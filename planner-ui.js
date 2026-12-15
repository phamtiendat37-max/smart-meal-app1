(function(){
  'use strict';
  const A=window.UI,{icon,esc,money,qty}=A;
  const qtyUp=(value,unit)=>A.qtyUp?A.qtyUp(value,unit):qty(value,unit);
  const $=s=>document.querySelector(s);
  const title=(h,p,action='')=>`<div class="view-title"><div><h1>${h}</h1><p>${p}</p></div>${action}</div>`;
  const badge=(text,type='')=>`<span class="badge ${type}">${text}</span>`;
  const disabled=condition=>condition?'disabled':'';
  const photo=(d,cls='')=>{const f=typeof d?.image==='string'?d.image.trim():'';return f&&!/[\\/]/.test(f)&&f!=='.'&&f!=='..'?`<img class="${cls}" src="assets/images/${esc(encodeURIComponent(f))}" alt="Ảnh minh họa món ${esc(d?.name||'')}" loading="lazy" decoding="async">`:'';};
  function recipeIngredients(d){
    const rows=Array.isArray(d.recipeIngredients)?d.recipeIngredients:[];
    if(!rows.length)return '<p class="hint">Chưa có nguyên liệu.</p>';
    const group=(label,items)=>!items.length?'':'<h3>'+label+'</h3><div class="table-wrap"><table><thead><tr><th>Nguyên liệu</th><th>Định lượng</th></tr></thead><tbody>'+
      items.map(row=>'<tr><td>'+esc(row.name||'Chưa có tên nguyên liệu')+'</td><td>'+
        ((row.quantityExact??row.quantity)===null||(row.quantityExact??row.quantity)===undefined||(row.quantityExact??row.quantity)===''?'Chưa có định lượng':esc(qtyUp(row.quantityExact??row.quantity,row.unit||'')))+
        (!row.unit?' · Chưa có đơn vị':'')+'</td></tr>').join('')+'</tbody></table></div>';
    return group('Nguyên liệu chính',rows.filter(r=>r.role==='main'))+group('Nguyên liệu phụ',rows.filter(r=>r.role==='secondary'))+
      group('Nguyên liệu khác',rows.filter(r=>!['main','secondary'].includes(r.role)));
  }
  function recipeContent(dish,name,{withPhoto=true}={}){
    if(!dish)return '<p role="status">Chưa có chi tiết món trong danh mục.</p>';
    if(dish.available===false)return '<p role="status">Món không còn phù hợp với lựa chọn hiện tại. Công thức bị loại trừ không được dùng để nấu.</p>';
    const portion=dish.portion,level=Number(portion?.level);
    const label=level>0?(portion.status==='ok'?'Khẩu phần lớn hơn khoảng ':'Khẩu phần cần rà soát: +')+(level===2?'50':'25')+'%':
      Number.isFinite(dish.servings)&&dish.servings>0?dish.servings+' khẩu phần':'Chưa có thông tin khẩu phần';
    return (withPhoto?(A.menu?.photo?A.menu.photo(dish,name):photo(dish,'recipe-image')):'')+
      '<p class="badge">'+esc(label)+'</p>'+
      (portion?.note?'<p class="hint" role="note">'+esc(portion.note)+'</p>':'')+
      recipeIngredients(dish)+(dish.omittedIngredients?.length?'<p class="hint">Đã bỏ nguyên liệu phụ: '+dish.omittedIngredients.map(r=>esc(r.name)).join(', ')+'.</p>':'')+
      '<h3>Cách nấu</h3>'+(typeof dish.recipe==='string'&&dish.recipe.trim()?'<p class="menu-recipe-steps">'+esc(dish.recipe)+'</p>':'<p class="hint">Chưa có hướng dẫn nấu.</p>');
  }
  A.recipeContent=recipeContent;
  function openRecipe(button){
    const fromMenu=button.dataset.menuRecipe!==undefined,view=fromMenu?A.menu?.current():null;
    if(fromMenu&&button.dataset.recipeDay&&Number(button.dataset.recipeDay)!==view?.day)return;
    const day=fromMenu?view?.day:Number(button.dataset.recipeDay),slot=Number(button.dataset.recipeSlot),ordinal=Number(button.dataset.recipeOrdinal);
    const adjusted=A.state.portionedMenus?.[String(day)]?.[slot];
    const portioned=Array.isArray(adjusted)?adjusted.find(d=>String(d.id)===button.dataset.recipe):null;
    const meals=fromMenu?A.menu.project(A.state,view.day).meals:[];
    const items=Number.isInteger(slot)?meals[slot]?.items||[]:meals.flatMap(meal=>meal.items);
    const item=items.find(i=>String(i.id)===button.dataset.recipe&&(!Number.isInteger(ordinal)||i.ordinal===ordinal));
    const ready=Boolean(portioned||item?.dish?.portion)||!A.catalogView||A.catalogView.ready();
    const dish=portioned||item?.dish||(ready?Demo.dish(button.dataset.recipe):null);
    const name=item?.name||dish?.name||'Món #'+button.dataset.recipe;
    let content;
    if(!ready)content='<p role="status">Chưa tải được chi tiết món. Hãy đóng bảng và thử tải lại danh mục.</p>';
    else content=recipeContent(dish,name);
    A.menu?.closeDetails?.();
    const origin={active:true,owner:A.account?.id,planId:A.state.planId,key:view?.key,day:view?.day,opener:button,scrollY:window.scrollY||0};
    A.openDrawer(name,'<div class="menu-recipe">'+content+'</div>');
    if(fromMenu)A.menu.detailOrigin=origin;
    document.querySelector('#drawer').addEventListener('close',()=>{
      if(origin.active&&A.account?.id===origin.owner&&A.state.planId===origin.planId&&
        (!fromMenu||(A.menu.current().key===origin.key&&A.menu.current().day===origin.day))&&button.isConnected){
        button.focus({preventScroll:true});window.scrollTo(0,origin.scrollY);
      }
      if(A.menu?.detailOrigin===origin)A.menu.detailOrigin=null;
    },{once:true});
  }
  function expiry(i){const n=i.expiry-A.state.day;return n<0?['Đã hết hạn','danger']:n<=1?[n===0?'Dùng trong hôm nay':'Còn 1 ngày','warn']:['Còn '+n+' ngày',''];}
  const ingredientIcon=k=>Demo.ingredients[k]?.foodGroup==='vegetable'?'leaf':'bowl';
  const allowed=(d,s)=>Demo.allowed(d,s);

  A.render=()=>{
    if(!A.loaded)return;
    const view=$('#view');
    if(A.tab==='explore'){
      if(!view.querySelector('.explore-dashboard')) window.DishExplorer.mount(view, {dishes:Demo.dishes});
      return;
    }
    view.innerHTML=(A.state.warnings||[]).slice(0,2).map(w=>'<p class="hint warn status-banner">'+esc(w)+'</p>').join('')+(!A.storage?'<div class="hint warn storage-warning">Trình duyệt không cho lưu. Bản demo vẫn dùng được, nhưng tải lại trang sẽ mất thay đổi.</div>':'')+({overview,setup:()=>A.setupExtra.render(),menu,shopping,fridge,budget:()=>A.finance.budget(),history:()=>A.finance.history()}[A.tab])();
    if(A.tab==='setup')A.setupExtra.mount();if(A.tab==='shopping')bindShopping();
    if(A.tab==='history')A.finance.mountHistory();
  };

  function overview(){
    return A.overview?.render ? A.overview.render(A.state) : title('Chào bạn, hôm nay ăn gì?','Một bữa ăn vừa ý, một khoản chi vừa vặn.');
  }

  function menu(){return A.renderMenu();}
  function storeOption(store,s,total,index){
    const hasPrice=Number.isFinite(store.price_factor)&&store.price_factor>0;
    const price=hasPrice?Math.round(total*store.price_factor/1000)*1000:null;
    const location=Number.isFinite(store.distance)?`${store.distance}km · Điểm bán minh họa`:(store.address||'Chưa có địa chỉ');
    return `<label class="store-option"><input type="radio" name="store" value="${price===null?'':price}" ${index===0&&hasPrice?'checked':''} ${disabled(s.checkedOut||!hasPrice)}><span><strong>${esc(store.name)}</strong><small>${store.chainName?'Chuỗi: '+esc(store.chainName)+' · ':''}${esc(location)}</small></span><strong class="price number">${hasPrice?money(price):'Chưa tính tổng giá'}</strong></label>`;
  }
  function shopping(){if(['cycle','store-exact'].includes(A.state.cycleFinance?.mode))return A.cycleShopping.render();const s=A.state,list=Demo.shopping(s),total=list.reduce((n,i)=>n+i.cost,0);const area=s.area||'Chưa chọn khu vực';return title('Đi chợ có danh sách, chi tiêu có kế hoạch.','Lượng cần mua = lượng cần cho món − lượng còn dùng được trong tủ lạnh.')+`${!s.confirmed?`<div class="hint warn status-banner">Bạn đang xem danh sách tạm. <button class="text-btn" data-action="confirm-menu">Kiểm tra thực đơn trước mua</button> trước khi cập nhật mua sắm.</div>`:''}${s.checkedOut?'<div class="hint status-banner">Ngày này đã cập nhật. Giao dịch mua đã lưu. Tồn kho chỉ giảm khi bạn xác nhận đã dùng nguyên liệu; bảng phía dưới là nhu cầu tính theo kho hiện tại.</div>':''}<section class="panel"><div class="panel-head"><div><h2>Danh sách nguyên liệu</h2><p>Đã trừ đồ còn hạn · Đơn vị theo quy cách mua mẫu</p></div><div class="actions"><button class="btn small" id="copy-shopping">${icon('copy')} Copy</button><button class="btn small" id="download-shopping">${icon('download')} Tải .txt</button></div></div><div class="table-wrap"><table class="shopping-table"><caption class="sr-only">Danh sách nguyên liệu và lượng thực tế mua</caption><thead><tr><th>Nguyên liệu</th><th>Cần dùng</th><th>Có thể dùng</th><th>Cần mua thêm</th><th>Quy cách tham khảo</th><th>Dự chi</th><th>Lượng mua thực tế</th></tr></thead><tbody>${list.map(i=>`<tr><td><label class="row"><input class="shopping-check" type="checkbox" aria-label="Đã chọn mua ${esc(i.name)}"><strong>${esc(i.name)}</strong></label></td><td>${qtyUp(i.needExact??i.need,i.unit)}</td><td>${qtyUp(i.haveExact??i.have,i.unit)}</td><td class="green">${qtyUp(i.buyExact??i.buy,i.unit)}</td><td>${i.packs} × ${qty(i.pack,i.unit)}</td><td class="number">${(i.priceKnown===false?'Chưa có giá gói':money(i.cost))}</td><td><label><span class="sr-only">Lượng mua ${esc(i.name)} (${esc(i.unit)})</span><input form="checkout-form" class="quantity-input" name="qty-${i.key}" type="number" min="${i.buy}" max="1000000" step="1" value="${i.bought}" ${disabled(s.checkedOut)} required> <small>${i.unit}</small></label></td></tr>`).join('')}</tbody></table></div><div class="row between wrap mt"><small>Giá tham khảo, có thể thay đổi theo khu vực và thời điểm.</small><strong class="green number">Tổng dự chi: ${money(total)}</strong></div></section><div class="shopping-bottom section-space"><section class="panel"><div class="panel-head"><div><h2>Chọn nơi mua</h2><p>Khu vực: ${esc(area)}</p></div>${icon('pin')}</div><div class="stores">${Demo.stores.map((store,i)=>storeOption(store,s,total,i)).join('')}</div><p class="caption">Thông tin cửa hàng mang tính tham khảo. Giá so sánh chỉ hiện khi có dữ liệu tính tổng; bạn có thể nhập tiền thực chi sau mua sắm.</p></section><section class="panel"><h2>Cập nhật sau mua sắm</h2><p style="font-size:12px;margin:8px 0 20px">Nhập lượng mua ở bảng phía trên và tổng tiền thực tế.</p><form id="checkout-form"><label class="field">Tổng tiền thực chi (VNĐ)<input type="number" name="actual" id="actual-spent" min="0" step="1" max="${Demo.summary(s).remaining}" value="${s.checkedOut?s.logs.find(l=>l.day===s.day)?.actual||0:total}" required ${disabled(s.checkedOut)}></label><p class="caption">Ghi nhận tiền thực chi và nhập nguyên liệu mua vào kho. Thao tác này chưa trừ nguyên liệu nấu ăn.</p><p class="form-error" id="checkout-error" role="alert"></p><button class="btn primary full" ${disabled(s.checkedOut||!s.confirmed)}>${icon('check')} ${s.checkedOut?'Đã cập nhật hôm nay':'Cập nhật sau khi mua sắm'}</button></form><button type="button" class="btn full mt" data-action="consume-day" ${disabled(s.consumed||!s.confirmed)}>${s.consumed?'Đã ghi sử dụng hôm nay':'Xác nhận đã dùng nguyên liệu hôm nay'}</button></section></div>`;}
  const EDIT_ICON='<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const normSearch=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().trim();

  function fridge(){const s=A.state,items=s.fridge.filter(i=>A.filter==='all'||(A.filter==='expired'?i.expiry<s.day:A.filter==='expiring'?i.expiry>=s.day&&i.expiry<=s.day+1:i.expiry>s.day+1));return title('Tủ lạnh nhỏ, tận dụng hết.','Theo dõi những gì còn lại, ưu tiên nguyên liệu cần dùng sớm.',`<button class="btn primary" data-action="add-ingredient">${icon('plus')} Thêm nguyên liệu</button>`)+`<div class="filter-row" aria-label="Lọc hạn sử dụng">${[['all','Tất cả'],['fresh','Còn mới'],['expiring','Sắp hết hạn'],['expired','Đã hết hạn']].map(([id,t])=>`<button class="filter-btn ${A.filter===id?'active':''}" data-filter="${id}" aria-pressed="${A.filter===id}">${t}${id==='all'?' ('+s.fridge.length+')':''}</button>`).join('')}</div>${items.length?`<div class="inventory-grid">${items.map(i=>{const info=Demo.ingredients[i.key],[label,type]=expiry(i);return `<article class="panel inventory-item"><div class="row"><span class="ingredient-symbol ${type}">${icon(ingredientIcon(i.key))}</span><h3>${esc(info.name)}</h3></div><div class="inventory-quantity number">${qty(i.qtyExact??i.qty,info.unit)}</div>${badge(label,type)}<p class="expiry">Hạn mẫu: hết ngày ${i.expiry} của kế hoạch</p><div class="inventory-actions"><button type="button" class="text-btn inventory-edit-btn" data-edit-lot="${esc(i.id)}">${EDIT_ICON} Cập nhật số lượng</button><button type="button" class="text-btn ${type==='danger'?'danger':''}" data-remove="${esc(i.id)}">${icon('trash')} ${type==='danger'?'Loại bỏ nguyên liệu':'Báo đã dùng hết'}</button></div></article>`;}).join('')}</div>`:`<div class="panel empty">${icon('fridge')}<h2>${s.fridge.length?'Không có nguyên liệu ở bộ lọc này.':'Tủ lạnh đang trống.'}</h2><p>Thêm đồ bạn đang có hoặc cập nhật sau khi mua sắm.</p></div>`}<div class="inventory-bottom"><p style="font-size:12px">Hạn dùng là mốc mô phỏng theo ngày kế hoạch, không phải hướng dẫn bảo quản thực phẩm.</p></div>`;}
  const shoppingText=()=>{const s=A.state;return 'BẾP SINH VIÊN — DANH SÁCH ĐI CHỢ MẪU\nNgày '+s.day+' / '+s.days+'\n'+Demo.shopping(s).map(i=>'[ ] '+i.name+': cần thêm '+qtyUp(i.buyExact??i.buy,i.unit)+'; mua mẫu '+qty(i.bought,i.unit)+' — '+(i.priceKnown===false?'Chưa có giá gói':money(i.cost))).join('\n')+'\nGiá minh họa. Hãy kiểm tra giá và hạn dùng thực tế.';};
  function bindShopping(){if(['cycle','store-exact'].includes(A.state.cycleFinance?.mode))return A.cycleShopping.mount();document.querySelectorAll('input[name=store]').forEach(r=>r.onchange=()=>{$('#actual-spent').value=r.value;});$('#download-shopping').onclick=()=>A.download('danh-sach-di-cho.txt',shoppingText());$('#copy-shopping').onclick=async()=>{try{await navigator.clipboard.writeText(shoppingText());A.toast('Đã copy danh sách đi chợ.');}catch{A.openDrawer('Copy danh sách đi chợ',`<p>Trình duyệt chưa cho phép copy tự động. Chọn và sao chép nội dung dưới đây.</p><label class="field">Danh sách<textarea id="copy-fallback" rows="12" readonly>${esc(shoppingText())}</textarea></label>`);$('#copy-fallback').select();}};$('#checkout-form').onsubmit=async e=>{e.preventDefault();try{const f=new FormData(e.target),quantities={};Demo.shopping(A.state).forEach(i=>quantities[i.key]=Number(f.get('qty-'+i.key)));await A.command('purchase',{actual:Number(f.get('actual')),quantities});A.toast('Đã lưu giao dịch mua và nhập nguyên liệu vào tủ lạnh.');}catch(err){$('#checkout-error').textContent=err.message;}};}

  function addIngredient(){
    const entries=Object.entries(Demo.ingredients);
    A.openDrawer('Thêm vào tủ lạnh',`<form id="ingredient-form" novalidate>
      <div class="field">
        <span>Nguyên liệu</span>
        <div class="sx-picker" id="fridge-ing-picker">
          <div class="sx-tag-row">
            ${icon('search')}
            <input id="fridge-ing-search" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="fridge-ing-options" maxlength="100" placeholder="Tìm nguyên liệu (ví dụ: gà, thịt bò, trứng…)" autocomplete="off" aria-label="Tìm nguyên liệu">
          </div>
          <div class="sx-suggestions" id="fridge-ing-options" role="listbox" aria-label="Kết quả tìm kiếm nguyên liệu" hidden></div>
        </div>
        <div class="pill-group wrap sx-selected" id="fridge-ing-picked"></div>
        <input type="hidden" name="key" id="fridge-ing-key" value="">
        <p class="sx-msg" id="fridge-ing-msg" role="status"></p>
      </div>
      <label class="field">
        <span id="ingredient-qty-label">Số lượng (g)</span>
        <input name="qty" id="ingredient-qty-input" type="text" inputmode="decimal" required value="100">
      </label>
      <label class="field">
        <span>Còn sử dụng được trong bao nhiêu ngày?</span>
        <input name="life" id="ingredient-life-input" type="number" min="1" max="365" step="1" required value="3">
        <small>Ví dụ: nhập 1 để đánh dấu dùng trong hôm nay. Mốc do bạn nhập, không phải khuyến nghị bảo quản.</small>
      </label>
      <button class="btn primary" type="submit">${icon('plus')} Thêm nguyên liệu</button>
    </form>`);

    const searchInput=$('#fridge-ing-search'),listEl=$('#fridge-ing-options'),pickedEl=$('#fridge-ing-picked'),keyInput=$('#fridge-ing-key'),msgEl=$('#fridge-ing-msg'),qtyLabel=$('#ingredient-qty-label'),qtyInput=$('#ingredient-qty-input'),lifeInput=$('#ingredient-life-input'),formEl=$('#ingredient-form');
    let activeIdx=-1;

    function setMsg(txt){if(msgEl)msgEl.textContent=txt||'';}
    function closeList(){
      listEl.hidden=true;
      searchInput.setAttribute('aria-expanded','false');
      searchInput.removeAttribute('aria-activedescendant');
      activeIdx=-1;
    }
    function selectIngredient(key){
      const info=Demo.ingredients[key];
      if(!info)return;
      keyInput.value=String(key);
      pickedEl.innerHTML=`<button type="button" class="pill-chip sx-chip active" data-clear-ing aria-label="Bỏ chọn ${esc(info.name)}">${esc(info.name)} (${esc(info.unit)})${icon('close')}</button>`;
      qtyLabel.textContent=`Số lượng (${info.unit})`;
      if(info.pack)qtyInput.value=String(info.pack);
      if(info.life)lifeInput.value=String(info.life);
      searchInput.value='';
      setMsg('');
      closeList();
      qtyInput.focus();
      qtyInput.select();
    }
    function getMatches(raw){
      const q=normSearch(raw);
      if(!q)return entries.slice(0,8);
      const words=q.split(/\s+/).filter(Boolean);
      return entries
        .filter(([,item])=>words.every(w=>normSearch(item.name).includes(w)))
        .sort((a,b)=>Number(normSearch(b[1].name).startsWith(q))-Number(normSearch(a[1].name).startsWith(q)));
    }
    function renderOptions(){
      const raw=searchInput.value;
      if(!raw.trim()){closeList();return;}
      const matches=getMatches(raw);
      listEl.innerHTML=matches.slice(0,8).map(([k,item],idx)=>
        `<button type="button" class="sx-suggestion" id="fridge-opt-${idx}" role="option" aria-selected="false" tabindex="-1" data-pick-ing="${esc(k)}"><span>${esc(item.name)}</span><small>Nguyên liệu</small>${icon('plus')}</button>`
      ).join('')+(!matches.length?`<p class="sx-search-note">Không tìm thấy nguyên liệu phù hợp. Hãy thử từ khóa khác.</p>`:matches.length>8?`<p class="sx-search-note">Còn ${matches.length-8} kết quả. Nhập thêm để lọc chính xác hơn.</p>`:'');
      listEl.hidden=false;
      searchInput.setAttribute('aria-expanded','true');
      activeIdx=-1;
    }
    function highlightOption(nextIdx){
      const opts=[...listEl.querySelectorAll('[data-pick-ing]')];
      if(!opts.length)return;
      activeIdx=(nextIdx+opts.length)%opts.length;
      opts.forEach((btn,i)=>{
        const on=i===activeIdx;
        btn.setAttribute('aria-selected',String(on));
        if(on){searchInput.setAttribute('aria-activedescendant',btn.id);btn.scrollIntoView({block:'nearest'});}
      });
    }

    searchInput.addEventListener('input',()=>{setMsg('');renderOptions();});
    searchInput.addEventListener('keydown',e=>{
      if(e.isComposing)return;
      if(e.key==='Escape'){if(!listEl.hidden){e.preventDefault();e.stopPropagation();closeList();}return;}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();
        if(listEl.hidden)renderOptions();
        highlightOption(activeIdx+(e.key==='ArrowDown'?1:-1));
        return;
      }
      if(e.key==='Enter'){
        if(!listEl.hidden){
          e.preventDefault();
          const opts=[...listEl.querySelectorAll('[data-pick-ing]')];
          const chosen=opts[activeIdx>=0?activeIdx:0];
          if(chosen)selectIngredient(chosen.dataset.pickIng);
          return;
        }
        if(searchInput.value.trim()){
          e.preventDefault();
          const matches=getMatches(searchInput.value);
          if(matches.length===1)selectIngredient(matches[0][0]);
          else{renderOptions();setMsg(matches.length?'Hãy nhấn chọn một nguyên liệu trong danh sách bên dưới.':'Không tìm thấy nguyên liệu phù hợp.');}
        }
      }
    });

    formEl.addEventListener('click',e=>{
      const pick=e.target.closest('[data-pick-ing]');
      if(pick){selectIngredient(pick.dataset.pickIng);return;}
      if(e.target.closest('[data-clear-ing]')){
        keyInput.value='';
        pickedEl.innerHTML='';
        qtyLabel.textContent='Số lượng (g)';
        searchInput.focus();
      }
    });

    formEl.onsubmit=async e=>{
      e.preventDefault();
      if(!keyInput.value&&searchInput.value.trim()){
        const matches=getMatches(searchInput.value);
        if(matches.length===1)selectIngredient(matches[0][0]);
      }
      const key=keyInput.value,quantity=String(qtyInput.value).trim(),life=Number(lifeInput.value);
      if(!Demo.ingredients[key]){
        setMsg('Hãy nhập tên và nhấn chọn một nguyên liệu ở trên.');
        searchInput.focus();
        return;
      }
      if(!Number.isFinite(Number(quantity))||Number(quantity)<=0||Number(quantity)>1000000||!Number.isInteger(life)||life<1||life>365){
        return A.toast('Nhập số lượng và hạn dùng hợp lệ.');
      }
      try{
        await A.command('inventory_add',{key,qty:quantity,life});
        A.filter='all';
        A.closeDrawer();
        if(A.state.hasPlan)A.go('fridge');
        A.toast('Đã lưu nguyên liệu vào tủ lạnh.');
      }catch(error){A.toast(error.message);}
    };
    setTimeout(()=>searchInput.focus(),30);
  }

  function editIngredient(lot){
    const info=Demo.ingredients[lot.key];
    if(!info)return;
    const currentQty=A.decimalQuantity?A.decimalQuantity(lot.qtyExact,lot.qty):String(lot.qtyExact??lot.qty??'');
    const currentLife=Math.min(365,Math.max(1,(Number(lot.expiry)||A.state.day)-A.state.day+1));
    A.openDrawer('Cập nhật số lượng',`<form id="ingredient-edit-form" novalidate>
      <div class="field">
        <span>Nguyên liệu đang chọn</span>
        <div class="pill-group wrap"><span class="pill-chip sx-chip active">${esc(info.name)} (${esc(info.unit)})</span></div>
      </div>
      <label class="field">
        <span>Số lượng hiện còn (${esc(info.unit)})</span>
        <input name="qty" id="edit-ing-qty" type="text" inputmode="decimal" required value="${esc(currentQty)}">
        <small>Nhập số lượng còn lại sau khi dùng (nhập 0 nếu đã dùng hết lô này).</small>
      </label>
      <label class="field">
        <span>Còn sử dụng được trong bao nhiêu ngày?</span>
        <input name="life" id="edit-ing-life" type="number" min="1" max="365" step="1" required value="${esc(currentLife)}">
      </label>
      <button class="btn primary" type="submit">${icon('check')} Lưu cập nhật</button>
    </form>`);
    const qtyEl=$('#edit-ing-qty'),lifeEl=$('#edit-ing-life'),formEl=$('#ingredient-edit-form');
    formEl.onsubmit=async e=>{
      e.preventDefault();
      const rawQty=String(qtyEl.value).trim(),numQty=Number(rawQty),life=Number(lifeEl.value);
      if(!rawQty||!Number.isFinite(numQty)||numQty<0||numQty>1000000||!Number.isInteger(life)||life<1||life>365){
        return A.toast('Nhập số lượng (0 – 1.000.000) và hạn dùng hợp lệ.');
      }
      try{
        if(numQty===0){
          await A.command('inventory_remove',{id:lot.id});
          A.closeDrawer();
          A.toast('Đã bỏ nguyên liệu đã dùng hết khỏi tủ lạnh.');
        }else{
          await A.command('inventory_update',{id:lot.id,qty:rawQty,life});
          A.closeDrawer();
          A.toast('Đã cập nhật số lượng nguyên liệu.');
        }
      }catch(error){A.toast(error.message);}
    };
    setTimeout(()=>{qtyEl?.focus();qtyEl?.select();},30);
  }
  document.addEventListener('click',async e=>{
    if(!A.loaded)return;
    try{
      if(e.target.closest('[data-history-retry]'))return A.finance.retryHistory();
      const purchaseDetail=e.target.closest('[data-purchase-detail]');
      if(purchaseDetail)return A.finance.openPurchaseDetail(purchaseDetail.dataset.purchaseDetail);
      if(A.tab==='menu'&&e.target.closest('[data-action],[data-favorite],[data-swap],[data-remove],[data-filter]'))return;
      const action=e.target.closest('[data-action]')?.dataset.action;
      if(action==='add-ingredient'){addIngredient();return;}
      if(action==='confirm-menu'){await A.command('confirm');A.go('shopping');return;}
      if(action==='consume-day'){await A.command('consume_day');A.toast('Đã ghi sử dụng nguyên liệu.');return;}
      const fav=e.target.closest('[data-favorite]');if(fav){await A.command('favorite',{dish_id:Number(fav.dataset.favorite)});A.toast('Đã cập nhật món yêu thích.');return;}
      const swap=e.target.closest('[data-swap]');if(swap){const slot=Number(swap.dataset.swap);const pool=Demo.candidates(A.state,slot);const next=pool.find(d=>d.id!==A.state.selected[slot]);if(next){if(window.SuggestionUI?.isExact(A.state))await window.SuggestionUI.editMenu('menu_replace',{day:A.state.day,slot,old_id:A.state.selected[slot],dish_id:next.id});else await A.command('menu_replace',{day:A.state.day,slot,old_id:A.state.selected[slot],dish_id:next.id});}return;}
    const recipe=e.target.closest('[data-recipe]');if(recipe){openRecipe(recipe);return;}
    const filter=e.target.closest('[data-filter]');if(filter){A.filter=filter.dataset.filter;A.render();}
    const editLot=e.target.closest('[data-edit-lot]');if(editLot){const i=A.state.fridge.find(i=>i.id===editLot.dataset.editLot);if(i)editIngredient(i);return;}
    const remove=e.target.closest('[data-remove]');if(remove){const i=A.state.fridge.find(i=>i.id===remove.dataset.remove);if(i&&await A.confirm('Loại '+Demo.ingredients[i.key].name+' khỏi tủ lạnh?','Lượng nguyên liệu này sẽ không còn được trừ khi tính danh sách cần mua.')){await A.command('inventory_remove',{id:i.id});A.toast('Đã cập nhật tủ lạnh.');}}
    const log=e.target.closest('[data-log]');if(log){const l=A.state.logs.find(l=>l.day===Number(log.dataset.log));A.openDrawer('Bữa ăn ngày '+l.day,`<div class="summary-line"><span>Thực chi</span><strong class="number">${money(l.actual)}</strong></div>${l.names.map((n,i)=>`<div class="summary-line"><span>${['Bữa sáng','Bữa trưa','Bữa tối'][(l.mealSlots||[0,1,2,3])[i]||i]||'Bữa ăn'}</span><strong>${esc(n)}</strong></div>`).join('')}<small>Nhật ký kế hoạch của bạn.</small>`);}
    }catch(error){A.toast(error.message);}
  });
})();

/* Shopping progress is published only after an account-scoped server response. */
(function(){
  'use strict';
  const A=window.UI,{esc,money,qty}=A;
  const qtyUp=(value,unit)=>A.qtyUp?A.qtyUp(value,unit):qty(value,unit);
  const statusText={open:'Đang đi chợ',paused:'Đã tạm dừng · còn thiếu nguyên liệu',complete:'Đã mua đủ nguyên liệu'};
  const reasonText={BUDGET:'Số tiền còn lại chưa đủ mua toàn bộ phần thiếu theo dữ liệu hiện có.',NO_KNOWN_SUPPLY:'Chưa có nguồn mua phù hợp cho một số nguyên liệu còn thiếu sau khi loại các mặt hàng không mua được.',DISTANCE_LIMIT:'Không có cửa hàng đủ phần thiếu trong giới hạn quãng đường cho phép của phương tiện đã chọn.',OVERSIZED_FRESH_PACK:'Các cửa hàng gần đây chỉ bán gói nguyên liệu tươi sống quá lớn (> 2,5 lần nhu cầu còn thiếu).'};
  const lineLimit=(t,line)=>t.remainingIngredientBudgets?.[String(line.ingredientId)]??Math.floor(line.lineTotal*110/100);
  function quantityValue(value){
    const text=String(value??'').trim().replace(',','.');
    if(text.length>128)throw Error('Lượng mua quá dài.');
    if(/^\d+\/[1-9]\d*$/.test(text)){const [n,d]=text.split('/');return [BigInt(n),BigInt(d)];}
    if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text))throw Error('Nhập lượng mua bằng số, ví dụ 500, 0.5 hoặc 1/2.');
    const [whole,part='']=text.split('.');return [BigInt((whole||'0')+part),10n**BigInt(part.length)];
  }
  const plus=(a,b)=>[a[0]*b[1]+b[0]*a[1],a[1]*b[1]];
  const less=(a,b)=>a[0]*b[1]<b[0]*a[1];
  function convert(value,source,target,line){
    if(line?.saleMode==='weight'){
      const size=quantityValue(line.stockUnitSizeExact||'1');
      return [value[0]*size[1],value[1]*size[0]];
    }
    source=String(source).trim().toLowerCase();target=String(target).trim().toLowerCase();
    if(source===target)return value;
    const units={g:['mass',1n],kg:['mass',1000n],ml:['volume',1n],l:['volume',1000n]};
    if(!units[source]||!units[target]||units[source][0]!==units[target][0])throw Error('Đơn vị mua chưa có quy đổi phù hợp.');
    return [value[0]*units[source][1],value[1]*units[target][1]];
  }
  function lineEditor(line,t){
    const stores=new Map((window.Demo?.stores||[]).map(store=>[String(store.id),store.name||String(store.id)]));
    for(const source of t.lines)if(!stores.has(String(source.storeId)))stores.set(String(source.storeId),source.storeName);
    const initial=A.decimalQuantity(line.boughtQtyExact,line.boughtQtyExact);
    const description=line.saleMode==='weight'?`Bán cân từ ${qty(line.minQtyExact,line.unit)}, tăng từng ${qty(line.stepQtyExact,line.unit)}`:line.saleMode==='piece'?'Bán lẻ từng quả':`${line.packCount} gói × ${qty(line.packageQtyExact,line.unit)}`;
    return `<div class="tracking-line" data-tracking-line="${esc(line.lineId)}"><label class="tracking-item"><input type="checkbox" name="bought" value="${esc(line.lineId)}"><span><strong>${esc(line.ingredientName)}</strong><small>Dự kiến: ${esc(description)} · Tổng ${esc(qty(line.boughtQtyExact,line.unit))}</small><small>Dự chi dòng này ${money(line.lineTotal)}</small></span></label>
      <div class="tracking-actual-fields"><label class="field">Lượng thực mua (${esc(line.unit)})<input data-actual-quantity type="text" inputmode="decimal" maxlength="128" value="${esc(initial)}" required disabled></label><label class="field">Cửa hàng thực mua<select data-actual-store required disabled>${[...stores].map(([id,name])=>`<option value="${esc(id)}" ${id===String(line.storeId)?'selected':''}>${esc(name)}</option>`).join('')}</select></label><label class="field">Số tiền mua nguyên liệu này (VNĐ)<input data-actual-price type="number" min="0" max="100000000" step="1" inputmode="numeric" value="${line.lineTotal}" required disabled></label></div>
      <p class="caption">Giới hạn còn cho nguyên liệu này: <strong class="number">${money(lineLimit(t,line))}</strong> · Giá cả chuyến không quá dự chi nguyên liệu ban đầu +10%.</p><p class="form-error" data-line-error role="alert"></p></div>`;
  }
  function render(s){
    const t=s.shoppingTrip,done=t.status==='complete',paused=t.status==='paused';
    const groups=new Map();
    const order=(t.route||[]).map(r=>r.toStoreId);
    for(const line of t.lines){if(!groups.has(line.storeId))groups.set(line.storeId,[]);groups.get(line.storeId).push(line);}
    const stores=[...groups].sort(([a],[b])=>order.indexOf(a)-order.indexOf(b));
    return `<div class="shopping-tracking" id="shopping-tracking"><div class="view-title"><div><h1>Theo dõi việc đi chợ</h1><p>Đợt ngày ${esc(t.cycle_start)}–${esc(t.cycle_end)} · ${esc(statusText[t.status])}</p></div></div>
      ${window.Demo?.metadata?.simulatedPrices?'<p class="caption" data-simulated-prices>Giá và quy cách bán là dữ liệu giả lập dùng cho đồ án.</p>':''}
      ${window.Demo?.metadata?.storeCatalogModel==='chain-shared-v1'?'<p class="caption chain-catalog-caption" data-chain-catalog>Các chi nhánh cùng chuỗi dùng chung danh mục nền và quy cách bán; giá và tình trạng có hàng theo từng chi nhánh.</p>':''}
      <div class="finance-grid section-space"><section class="panel finance-metric"><h2>Hạn mức cho phép</h2><strong class="number">${money(t.allowance)}</strong></section><section class="panel finance-metric"><h2>Tổng đã chi</h2><strong class="number">${money(t.spent)}</strong></section><section class="panel finance-metric"><h2>Còn được chi</h2><strong class="number">${money(t.remaining)}</strong><p>Hạn mức − tổng thực chi đã xác nhận.</p></section></div>
      ${t.remaining<0?'<p class="hint warn" role="alert">Đã vượt hạn mức '+money(-t.remaining)+'. Tiến độ và thực chi đã được lưu; hãy tạm dừng mua thêm.</p>':''}
      ${done?'<section class="panel section-space"><h2>Đã hoàn tất chuyến đi</h2><p>Nguyên liệu đã nhập kho và thực chi đã được ghi nhận. Dùng nguyên liệu được ghi riêng khi nấu.</p></section>':`<section class="panel section-space"><h2>Nguyên liệu còn thiếu</h2><div class="table-wrap" role="region" aria-label="Danh sách nguyên liệu còn thiếu" tabindex="0"><table><thead><tr><th>Nguyên liệu</th><th>Cần dùng</th><th>Có thể dùng từ kho</th><th>Còn phải mua</th></tr></thead><tbody>${t.needs.filter(r=>Number(r.buy)>0).map(r=>`<tr><th scope="row">${esc(r.name)}</th><td>${esc(qtyUp(r.needExact??r.need,r.unit))}</td><td>${esc(qtyUp(r.haveExact??r.have,r.unit))}</td><td>${esc(qtyUp(r.buyExact??r.buy,r.unit))}</td></tr>`).join('')||'<tr><td colspan="4">Không còn nhu cầu mua thêm cho các ngày chưa dùng trong đợt.</td></tr>'}</tbody></table></div>${t.errors.length?'<p class="hint warn">Nhu cầu hoặc hạn dùng đã thay đổi. Hãy rà soát phần thiếu trước khi mua thêm.</p>':''}</section>`}
      ${!done&&!paused&&t.lines.length?`<form id="shopping-round" class="section-space"><h2>Kết quả mua tại các cửa hàng</h2><p>Đi hết nhóm cửa hàng rồi tick nguyên liệu đã mua. Khi tick, bạn có thể sửa lượng thực mua, cửa hàng thực mua và số tiền; không sửa thì giữ giá trị dự kiến. Mục không tick là không mua được tại cửa hàng dự kiến.</p><p class="caption">Nếu mua bù ở B cho dòng dự kiến tại A, sửa cửa hàng trên chính dòng đó. Chỉ tick thêm dòng khác khi bạn thực sự có mua thêm, để tránh ghi cùng một lần mua hai lần.</p>
        <div class="tracking-stores">${stores.map(([,lines])=>`<fieldset class="panel tracking-store"><legend>Dự kiến tại ${esc(lines[0].storeName)}</legend>${lines.map(line=>lineEditor(line,t)).join('')}</fieldset>`).join('')}</div>
        <section class="panel section-space"><h3>Xác nhận lượt mua vừa xong</h3><label class="field">Số tiền đã chi trong lượt mua vừa xong (VNĐ)<input name="actual" type="number" min="0" max="100000000" step="1" required inputmode="numeric" placeholder="Tổng tiền các nguyên liệu đã tick"></label><p class="caption">Tổng tự cộng từ tiền các nguyên liệu đã tick. Nếu sửa, tổng phải khớp các dòng thực mua. Nguyên liệu nhập kho ngay sau xác nhận; tiền chỉ ghi một lần cho lượt này.</p><button class="btn primary" type="submit">Xác nhận nguyên liệu và thực chi</button></section></form>`:''}
      ${!done&&!paused&&!t.lines.length?`<section class="panel section-space"><h2>Tìm nơi mua phần còn thiếu</h2><p>Kết quả mua đã lưu. Nhập địa chỉ bạn đang đứng để tìm tiếp với ngân sách ${money(t.available)}. Vị trí này không đổi nơi ở trong thiết lập.</p><form id="shopping-location"><label class="field">Địa chỉ bạn đang đứng<input name="address" type="text" maxlength="500" required autocomplete="off"></label><button class="btn" type="submit" ${t.remaining<0?'disabled':''}>Tra địa chỉ hiện tại</button><div id="shopping-places" class="tracking-places" role="status" aria-live="polite"></div><button type="button" class="btn primary mt" id="shopping-find" disabled>Xác nhận vị trí và tìm cửa hàng tiếp theo</button></form><p id="shopping-search-status" role="status" aria-live="polite"></p><p class="caption">Ưu tiên cửa hàng theo thuật toán hiện có. Khoảng cách là ước tính đường chim bay; danh mục chưa bảo đảm tồn kho thực tế.</p></section>`:''}
      <p id="shopping-error" class="form-error" role="alert"></p>
      <div class="actions section-space">${!done?`<button class="btn" id="shopping-toggle">${paused?'Tiếp tục đi chợ':'Tạm dừng, giữ danh sách thiếu'}</button>`:''}<button class="btn" data-go="fridge">Xem tủ lạnh</button><button class="text-btn" data-go="history">Xem lịch sử chi tiêu</button></div>
      ${t.rounds.length?`<section class="panel section-space"><h2>Các lượt đã xác nhận</h2>${t.rounds.map((r,i)=>`<details class="tracking-receipt"><summary>Lượt ${i+1} · ${money(r.actual)} · ${r.lines.length} mục đã mua</summary><ul>${r.lines.map(l=>`<li>${esc(l.actualStoreName??l.storeName)} · ${esc(l.ingredientName)}: ${esc(qty(l.actualQtyExact??l.boughtQtyExact,l.unit))}${Number.isSafeInteger(l.actualLineTotal)?' · '+money(l.actualLineTotal):''}${l.actualStoreId&&String(l.actualStoreId)!==String(l.storeId)?`<small>Dự kiến tại ${esc(l.storeName)} · ${esc(qty(l.boughtQtyExact,l.unit))}</small>`:''}</li>`).join('')||'<li>Không mua được nguyên liệu trong lượt này.</li>'}</ul></details>`).join('')}</section>`:''}</div>`;
  }
  function mount(s){
    const root=document.querySelector('#shopping-tracking');if(!root)return;
    const t=s.shoppingTrip,account=A.account?.id;
    let busy=false,pending=null,preview=null,lookup=0;
    const current=()=>root.isConnected&&A.account?.id===account&&A.state.planId===s.planId;
    const error=root.querySelector('#shopping-error');
    const show=e=>{if(current())error.textContent=e.message||String(e);};
    const publish=state=>{if(A.account?.id!==account||A.state.planId!==s.planId)return;if(state.version>=A.state.version){A.state=state;if(current()){A.header();A.render();}}};
    const lock=()=>{
      root.querySelectorAll('button,input,select').forEach(el=>el.disabled=busy);
      root.querySelectorAll('[data-tracking-line]').forEach(row=>{
        row.querySelectorAll('[data-actual-quantity],[data-actual-store],[data-actual-price]').forEach(input=>input.disabled=busy||Boolean(pending)||!row.querySelector('[name="bought"]').checked);
        row.querySelector('[name="bought"]').disabled=busy||Boolean(pending);
      });
      if(pending){const toggle=root.querySelector('#shopping-toggle');if(toggle)toggle.disabled=true;}
    };
    async function send(action,payload){
      if(busy)return;busy=true;lock();error.textContent='';
      try{
        const state=await window.AppApi.request('/api/commands','POST',pending||{version:s.version,action,payload},{commitSensitive:true});
        pending=null;publish(state);A.toast(action==='record_shopping_round'?'Đã lưu nguyên liệu, nhập kho và cập nhật thực chi.':'Đã lưu tiến độ đi chợ.');
      }catch(e){
        if(e.status===409){pending=null;try{publish(await window.AppApi.request('/api/state'));A.toast(e.message);}catch(refreshError){show(refreshError);}}
        else{show(e);if(!e.unknownCommit)pending=null;}
      }finally{
        busy=false;if(current()){lock();const find=root.querySelector('#shopping-find');if(find)find.disabled=!preview;
          if(pending){root.querySelectorAll('#shopping-round input,#shopping-round select').forEach(el=>el.disabled=true);const btn=root.querySelector('#shopping-round button[type="submit"]');if(btn)btn.textContent='Thử lại cùng xác nhận';const toggle=root.querySelector('#shopping-toggle');if(toggle)toggle.disabled=true;}}
      }
    }
    const round=root.querySelector('#shopping-round');
    const updateTotal=()=>{
      if(!round||pending)return;
      let total=0;
      root.querySelectorAll('[data-tracking-line]').forEach(row=>{if(row.querySelector('[name="bought"]').checked){const price=Number(row.querySelector('[data-actual-price]').value);if(Number.isSafeInteger(price)&&price>=0)total+=price;}});
      round.elements.actual.value=String(total);
    };
    if(round)root.querySelectorAll('[data-tracking-line]').forEach(row=>{
      row.querySelector('[name="bought"]').onchange=()=>{lock();updateTotal();row.querySelector('[data-line-error]').textContent='';};
      row.querySelectorAll('[data-actual-quantity],[data-actual-store],[data-actual-price]').forEach(input=>input.oninput=()=>{row.querySelector('[data-line-error]').textContent='';input.removeAttribute('aria-invalid');if(input.hasAttribute('data-actual-price'))updateTotal();});
    });
    if(round)round.onsubmit=event=>{event.preventDefault();if(busy)return;
      if(!pending){
        const data=new FormData(round),purchaseDetails=Object.create(null),selected=[],groups=new Map();
        try{
          for(const row of root.querySelectorAll('[data-tracking-line]')){
            row.querySelector('[data-line-error]').textContent='';
            if(!row.querySelector('[name="bought"]').checked)continue;
            const line=t.lines.find(l=>l.lineId===row.dataset.trackingLine),key=String(line.ingredientId);
            const quantity=row.querySelector('[data-actual-quantity]'),store=row.querySelector('[data-actual-store]'),price=row.querySelector('[data-actual-price]');
            const fail=(message,input)=>{row.querySelector('[data-line-error]').textContent=message;input.setAttribute('aria-invalid','true');input.focus();throw Error(line.ingredientName+': '+message);};
            let amount;try{amount=quantityValue(quantity.value);}catch(e){fail(e.message,quantity);}
            if(amount[0]<=0n||less([1000000n,1n],amount))fail('Lượng mua phải lớn hơn 0 và không quá 1.000.000 theo đơn vị trên ô.',quantity);
            if(line.saleMode==='weight'||line.saleMode==='piece'){
              const minimum=quantityValue(line.minQtyExact||'1'),step=quantityValue(line.stepQtyExact||'1');
              const delta=[amount[0]*minimum[1]-minimum[0]*amount[1],amount[1]*minimum[1]];
              if(less(amount,minimum)||(delta[0]*step[1])%(delta[1]*step[0])!==0n)fail('Lượng mua phải từ '+qty(line.minQtyExact||'1',line.unit)+', tăng từng '+qty(line.stepQtyExact||'1',line.unit)+'.',quantity);
            }
            if(!store.value)fail('Chọn cửa hàng thực mua.',store);
            const actualLineTotal=Number(price.value);
            if(price.value===''||!Number.isSafeInteger(actualLineTotal)||actualLineTotal<0||actualLineTotal>100000000)fail('Nhập số tiền nguyên không âm, tối đa 100.000.000đ.',price);
            const unit=t.needs.find(n=>String(n.ingredientId)===key)?.unit??line.unit;
            const group=groups.get(key)||{amount:[0n,1n],planned:[0n,1n],price:0,first:row,line,unit};
            group.amount=plus(group.amount,convert(amount,line.unit,unit,line));group.planned=plus(group.planned,convert(quantityValue(line.boughtQtyExact),line.unit,unit,line));group.price+=actualLineTotal;groups.set(key,group);
            purchaseDetails[line.lineId]={quantityExact:quantity.value.trim().replace(',','.'),storeId:store.value,actualLineTotal};selected.push(line.lineId);
          }
          let sum=0;
          for(const [key,group] of groups){
            const minimum=quantityValue(t.missing[key]??'0'),required=less(minimum,group.planned)?minimum:group.planned;
            if(less(group.amount,required)){
              const note='Tổng lượng đã tick cho nguyên liệu này chưa đủ nhu cầu của phần dự kiến mua.';group.first.querySelector('[data-line-error]').textContent=note;group.first.querySelector('[data-actual-quantity]').focus();throw Error(group.line.ingredientName+': '+note);
            }
            if(group.price>lineLimit(t,group.line)){
              const note='Tổng tiền cho nguyên liệu này vượt mức còn được mua '+money(lineLimit(t,group.line))+' (dự chi ban đầu +10%).';group.first.querySelector('[data-line-error]').textContent=note;group.first.querySelector('[data-actual-price]').focus();throw Error(group.line.ingredientName+': '+note);
            }
            sum+=group.price;
          }
          const actual=Number(data.get('actual'));
          if(!Number.isSafeInteger(actual)||actual!==sum)throw Error('Tổng thực chi của lượt phải bằng tổng tiền các nguyên liệu đã tick ('+money(sum)+').');
          if(actual>0&&!selected.length)throw Error('Hãy tick nguyên liệu đã mua trước khi nhập khoản chi.');
          pending={version:s.version,action:'record_shopping_round',payload:{tripId:t.id,operationId:crypto.randomUUID(),boughtLineIds:selected,actual,purchaseDetails}};
        }catch(e){show(e);return;}
      }
      return send('record_shopping_round',pending.payload);
    };
    updateTotal();
    const toggle=root.querySelector('#shopping-toggle');
    if(toggle)toggle.onclick=async()=>{if(busy||pending)return;
      if(round&&([...round.querySelectorAll('[name="bought"]')].some(i=>i.checked)||Number(round.elements.actual.value)>0)&&!await A.confirm('Tạm dừng đi chợ?','Lựa chọn chưa xác nhận sẽ chưa nhập kho hoặc ghi chi. Hãy xác nhận lượt mua trước nếu bạn đã mua hàng.'))return;
      return send(t.status==='paused'?'resume_shopping_trip':'pause_shopping_trip',{tripId:t.id});
    };
    const form=root.querySelector('#shopping-location');if(!form)return;
    const places=root.querySelector('#shopping-places'),find=root.querySelector('#shopping-find'),status=root.querySelector('#shopping-search-status');
    const invalidate=()=>{preview=null;lookup++;find.disabled=true;places.replaceChildren();status.textContent='';};
    form.elements.address.oninput=invalidate;
    form.onsubmit=async event=>{event.preventDefault();if(busy)return;invalidate();const generation=lookup,address=form.elements.address.value.trim();
      busy=true;lock();error.textContent='';places.textContent='Đang tra địa chỉ…';
      try{
        const result=await window.AppApi.request('/api/location/geocode','POST',{address,clientRequestId:crypto.randomUUID()});
        if(!current()||generation!==lookup)return;
        places.innerHTML=result.candidates.map((place,i)=>`<label class="tracking-place"><input type="radio" name="place" value="${i}"><span>${esc(place.formattedAddress)}${place.precision==='APPROXIMATE'?'<small>Vị trí gần đúng</small>':''}</span></label>`).join('');
        places.querySelectorAll('[name="place"]').forEach(r=>r.onchange=()=>{preview={intent:'replace',inputAddress:result.rawAddress,previewToken:result.previewToken,candidateId:result.candidates[Number(r.value)].candidateId,confirmed:true};find.disabled=false;});
      }catch(e){show(e);places.textContent='';}finally{busy=false;if(current()){lock();find.disabled=!preview;}}
    };
    find.onclick=async()=>{if(busy||!preview)return;busy=true;lock();error.textContent='';status.textContent='Đang tìm cửa hàng trong số tiền còn lại…';
      try{
        const data=await window.AppApi.request('/api/shopping/route','POST',{tripId:t.id,version:s.version,location:preview},{commitSensitive:true});
        if(!current())return;
        if(data.result.status==='feasible'){publish(data.state);A.toast('Đã đề xuất nơi mua phần còn thiếu.');}
        else status.textContent=data.result.status==='insufficient_data'?'Thiếu dữ liệu để xác minh giỏ mua. Tiến độ đã mua vẫn được giữ.':data.result.status==='incomplete'?'Chưa tìm xong trong giới hạn xử lý. Bạn có thể thử lại hoặc tạm dừng.':reasonText[data.result.reason]||'Chưa có phương án mua đủ phần thiếu trong dữ liệu hiện có. Bạn có thể tạm dừng và tiếp tục sau.';
      }catch(e){if(e.status===409||e.unknownCommit){try{publish(await window.AppApi.request('/api/state'));A.toast(e.message);}catch(refreshError){show(refreshError);}}else show(e);}
      finally{busy=false;if(current()){lock();find.disabled=!preview;}}
    };
  }
  window.ShoppingTracking={render,mount};
})();

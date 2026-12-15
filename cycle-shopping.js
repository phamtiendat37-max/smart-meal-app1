/* Purchase UI adapts to daily no-fridge mode or the standard three-day cycle. */
(function(){
  'use strict';
  const A=window.UI,{esc,money,qty,icon}=A;
  const qtyUp=(value,unit)=>A.qtyUp?A.qtyUp(value,unit):qty(value,unit);
  let candidateController=null;
  const period=v=>v.start===v.end?'ngày '+v.start:'đợt ngày '+v.start+'–'+v.end;
  const problems=v=>(v.errors||[]).map(item=>typeof item==='string'?item:item.message||item.code||'Cần kiểm tra lại dữ liệu.');
  const ready=v=>v.status==='ready'&&!v.purchased&&!problems(v).length;
  const priceNotice=()=>window.Demo?.metadata?.simulatedPrices?'<p class="caption" data-simulated-prices>Giá và quy cách bán là dữ liệu giả lập dùng cho đồ án.</p>':'';
  const editValue=line=>line.saleMode==='weight'?line.boughtQtyExact:line.packCount;
  function saleText(line){
    const amount=qty(line.boughtQtyExact,line.unit);
    if(line.saleMode==='weight')return amount+'; đơn giá '+money(line.priceBase)+' / '+qty(line.priceBaseQtyExact,line.unit);
    if(line.saleMode==='piece')return amount+'; đơn giá '+money(line.unitPrice)+' / quả';
    return line.packCount+' gói × '+qty(line.packageQtyExact,line.unit)+'; lượng mua '+amount+'; giá/gói '+money(line.unitPrice);
  }
  function saleEditor(line,v){
    const weighted=line.saleMode==='weight';
    const label=weighted?'Lượng mua (g), từ '+line.minQtyExact+'g, tăng '+line.stepQtyExact+'g':line.saleMode==='piece'?'Số quả':'Số gói';
    return `<label class="field">${esc(line.storeName)} · ${esc(line.ingredientName||line.ingredientId)}<small>${esc(label)}; nhập 0 để bỏ dòng</small><input class="quantity-input" data-offer-count="${esc(line.lineId)}" data-sale-mode="${esc(line.saleMode||'package')}" type="number" min="0" max="1000000" step="1" value="${esc(editValue(line))}" ${ready(v)?'':'disabled'}></label>`;
  }
  function exactRender(s,v){
    candidateController?.dispose();candidateController=null;
    if(v.tracking)return window.ShoppingTracking.render(s);
    const daily=v.start===v.end;
    const receipt=(s.logs||[]).find(row=>row.id===v.receiptId),remaining=s.finance?.remaining??s.summary?.remaining;
    return `<div class="view-title"><div><h1>Đi chợ cho ${esc(period(v))}</h1><p>${v.start===v.end?'Mua đủ nguyên liệu cho thực đơn hôm nay.':'Cộng nhu cầu cả đợt, trừ tồn theo hạn dùng rồi chọn quy cách cửa hàng.'}</p></div></div>
      ${priceNotice()}
      ${window.SuggestionUI.cycleNotice(s)}${problems(v).length?`<p class="hint warn" role="alert">${problems(v).map(esc).join('<br>')}</p>`:''}
      <div class="finance-grid section-space"><section class="panel finance-metric"><h2>${daily?'Hạn mức hôm nay':'Hạn mức còn của đợt'}</h2><strong class="number">${money(v.available)}</strong></section><section class="panel finance-metric"><h2>Dự chi giỏ đã chấp nhận</h2><strong class="number">${Number.isSafeInteger(v.estimated)?money(v.estimated):'Chưa xác định'}</strong></section><section class="panel finance-metric"><h2>Ngân sách còn lại</h2><strong class="number">${money(remaining)}</strong></section></div>
      <section class="panel section-space suggestion-panel"><div class="panel-head"><h2>Danh sách đi chợ đã xác minh</h2><div class="actions"><button type="button" class="btn small" id="cycle-copy">${icon('copy')} Copy</button><button type="button" class="btn small" id="cycle-download">${icon('download')} Tải .txt</button></div></div>
      ${Number.isSafeInteger(v.estimated)?window.SuggestionUI.tables({needs:v.rows||[],lines:v.lines||[],estimated:v.estimated,available:v.available,stores:v.stores||[],route:v.route||[]}):'<p>Chưa có giỏ mua được chấp nhận.</p>'}
      ${!v.purchased?`<details class="mt"><summary>Điều chỉnh lượng mua</summary><p>Giỏ đã chấp nhận ở trên giữ nguyên cho tới khi bạn kiểm tra và chấp nhận giỏ mới.</p><div class="form-grid two-cols">${(v.lines||[]).map(line=>saleEditor(line,v)).join('')}</div><button type="button" class="btn" id="cycle-verify-packs" ${ready(v)?'':'disabled'}>Kiểm tra lượng vừa chỉnh</button><p id="cycle-pack-note" role="status"></p></details><div id="cycle-candidate-host" class="suggestion-host"></div>`:''}</section>
      <section class="panel section-space"><h2>Ghi nhận sau mua sắm</h2><p>${v.purchased?'Đã ghi mua cho đợt này: '+money(receipt?.actual??v.actual)+'. Không cần mua lại.':'Tiền thực chi được ghi riêng. Ghi mua chỉ nhập kho; dùng nguyên liệu được ghi theo ngày.'}</p>
      ${!v.purchased?`<button type="button" class="btn" id="confirm-cycle" ${ready(v)?'':'disabled'}>${v.confirmed?'Kiểm tra lại giỏ trước mua':'Xác nhận giỏ mua cả đợt'}</button>`:''}
      <form id="cycle-checkout"><p>${v.purchased?'':'Bắt đầu theo dõi để tick từng nguyên liệu mua được tại các cửa hàng, rồi nhập thực chi sau lượt mua.'}</p><p id="cycle-error" class="form-error" role="alert"></p><button type="submit" class="btn primary" ${ready(v)&&v.confirmed?'':'disabled'}>${v.purchased?'Đã ghi nhận đợt mua':'Bắt đầu theo dõi đi chợ'}</button></form><button type="button" class="text-btn" data-go="history">Xem lịch sử chi tiêu</button></section>`;
  }
  function render(){
    const s=A.state,v=s.cycleFinance;
    if(!s.hasPlan||s.completed)return '<section class="panel empty"><h1>'+(!s.hasPlan?'Chưa có kế hoạch':'Kế hoạch đã hoàn tất')+'</h1><button class="btn" data-go="setup">Mở thiết lập kế hoạch</button></section>';
    if(v.mode==='store-exact')return exactRender(s,v);
    const daily=v.start===v.end;
    const noFridge=s.hasFridge===false;
    const receipt=s.logs.find(l=>l.id===v.receiptId);
    const count=Object.entries(s.dailyMenus).filter(([d])=>Number(d)>=s.day&&Number(d)<=v.end&&!s.consumedDays.includes(Number(d))).reduce((n,[,meals])=>n+meals.length,0);
    return `<div class="view-title"><div><h1>Đi chợ cho ${period(v)}</h1><p>${v.start===v.end?'Mua nguyên liệu cho '+count+' bữa trong ngày.':'Một lần mua cho '+count+' bữa chưa dùng trong đợt. Cộng gộp nguyên liệu trước, rồi mới trừ tồn và làm tròn gói.'}</p></div></div>
      ${priceNotice()}
      ${window.Demo?.metadata?.storeCatalogModel==='chain-shared-v1'?'<p class="caption chain-catalog-caption" data-chain-catalog>Các chi nhánh cùng chuỗi dùng chung danh mục nền và quy cách bán; giá và tình trạng có hàng theo từng chi nhánh.</p>':''}
      ${v.purchased?`<p class="hint status-banner">Đã ghi mua cho ${period({start:receipt.day,end:receipt.coverageEnd??receipt.day})}: thực chi ${money(receipt.actual)}. Không cần ghi mua lại trong ngày; xác nhận dùng nguyên liệu theo từng ngày.</p>`:''}
      ${v.errors.length?`<div class="hint warn" role="alert">${v.errors.map(esc).join('<br>')}</div>`:''}
      <div class="finance-grid section-space"><section class="panel finance-metric"><h2>Hạn mức còn ${daily?'hôm nay':'lại của đợt'}</h2><strong class="number">${money(v.available)}</strong></section><section class="panel finance-metric"><h2>${v.purchased?'Dự chi đã chụp khi mua':daily?'Dự chi hôm nay':'Tổng dự chi cả đợt'}</h2><strong class="number">${money(receipt?receipt.planned:v.estimated)}</strong></section><section class="panel finance-metric"><h2>Ngân sách còn lại</h2><strong class="number">${money(s.finance.remaining)}</strong></section></div>
      <section class="panel section-space"><div class="panel-head"><div><h2>${v.purchased?'Nhu cầu nguyên liệu chưa dùng':daily?'Danh sách nguyên liệu hôm nay':'Danh sách nguyên liệu cả đợt'}</h2><p>Đã loại nguyên liệu phụ theo bộ lọc và đối chiếu hạn dùng.</p></div><div class="actions"><button class="btn small" id="cycle-copy">${icon('copy')} Copy</button><button class="btn small" id="cycle-download">${icon('download')} Tải .txt</button></div></div>
      <div class="table-wrap" role="region" aria-label="${daily?'Nguyên liệu cho hôm nay':'Nguyên liệu cho cả đợt'}, cuộn ngang để xem đủ cột" tabindex="0"><table class="shopping-table"><thead><tr><th>Nguyên liệu</th><th>Cần dùng</th><th>Có thể dùng</th><th>Cần mua</th><th>Quy cách</th><th>Dự chi</th><th>Lượng mua thực tế</th></tr></thead><tbody>${v.rows.map(r=>`<tr><th scope="row">${esc(r.name)}</th><td>${qtyUp(r.needExact??r.need,r.unit)}</td><td>${qtyUp(r.haveExact??r.have,r.unit)}</td><td>${qtyUp(r.buyExact??r.buy,r.unit)}</td><td>${r.packs} × ${qty(r.pack,r.unit)}</td><td class="number">${r.priceKnown?money(r.cost):'Chưa có giá'}</td><td><label><span class="sr-only">Lượng mua ${esc(r.name)}</span><input class="quantity-input" form="cycle-checkout" name="qty-${r.key}" type="number" min="${r.buy}" max="1000000" step="${r.unit==='g'?'any':'1'}" value="${r.bought}" ${v.purchased?'disabled':''} required> ${esc(r.unit)}</label></td></tr>`).join('')}</tbody></table></div>
      <p class="caption">${noFridge?'Không có tủ lạnh: tồn kho cũ không được tính; giỏ mua chỉ bao phủ ngày này.':daily?'Lượng tồn được đối chiếu theo hạn dùng trong ngày.':'Lượng trong kho chỉ được tính một lần cho cả đợt, theo ngày còn dùng được.'} Khi mua xong, bảng phản ánh phần nhu cầu còn lại; số dự chi trong lịch sử không bị tính lại.</p></section>
      <div class="shopping-bottom section-space"><section class="panel"><h2>Chọn nơi mua</h2><div class="stores">${window.Demo.stores.map(store=>`<article class="store-option"><span><strong>${esc(store.name||store.store_name||'')}</strong><small>${store.chainName?'Chuỗi: '+esc(store.chainName)+' · ':''}${esc(store.address||'')}</small></span></article>`).join('')}</div><p class="caption">Mức tham khảo từ danh mục cửa hàng. Nhập lại đúng tổng thực chi ${daily?'hôm nay':'của đợt'} sau khi mua.</p></section>
      <section class="panel"><h2>${daily?'Ghi nhận mua hôm nay':'Ghi nhận mua cho cả đợt'}</h2><p>${daily?'Kiểm tra thực đơn hôm nay trước khi mua. Tiền thực chi có thể khác dự chi.':'Kiểm tra đủ thực đơn các ngày trước khi mua. Tiền thực chi có thể khác dự chi; ngân sách đợt sau sẽ tính lại theo số đã ghi.'}</p>
      ${!v.purchased?`<button class="btn" id="confirm-cycle" ${v.errors.length?'disabled':''}>${v.confirmed?'Kiểm tra lại thực đơn '+(daily?'hôm nay':'cả đợt'):'Xác nhận thực đơn '+(daily?'hôm nay':'cả đợt')}</button>`:''}
      <form id="cycle-checkout"><label class="field">Tổng thực chi ${daily?'hôm nay':'của đợt'} (VNĐ)<input name="actual" type="number" min="0" max="${s.finance.remaining}" step="1" value="${receipt?receipt.actual:v.estimated}" ${v.purchased?'disabled':''} required></label><p id="cycle-error" role="alert"></p><button type="submit" class="btn primary" ${v.purchased||!v.confirmed||v.errors.length?'disabled':''}>${v.purchased?'Đã ghi nhận lần mua':daily?'Ghi mua hôm nay':'Ghi mua cho đợt này'}</button></form>
      <p class="caption">${daily?'Nguyên liệu mua hôm nay chỉ được tính cho ngày hôm nay.':'Ghi mua chỉ nhập kho và trừ tiền thực chi.'} Bước xác nhận đã nấu/dùng nguyên liệu vẫn thực hiện theo từng ngày.</p><button class="text-btn" data-go="history">Xem lịch sử chi tiêu</button></section></div>`;
  }
  function text(){
    const v=A.state.cycleFinance;
    if(v.mode==='store-exact')return 'BẾP SINH VIÊN — GIỎ ĐÃ CHẤP NHẬN\nĐi chợ '+period(v)+'\n'+(v.rows||[]).map(row=>row.name+': cần '+qtyUp(row.needExact??row.need,row.unit)+', tồn '+qtyUp(row.haveExact??row.have,row.unit)+', thiếu '+qtyUp(row.buyExact??row.buy,row.unit)).join('\n')+'\n\n'+(v.lines||[]).map(line=>line.storeName+' — '+line.ingredientName+': '+saleText(line)+'; thành tiền '+money(line.lineTotal)).join('\n')+'\nTổng dự chi: '+money(v.estimated)+'\nKhoảng cách đường chim bay ước tính.';
    return 'Đi chợ '+period(v)+'\n'+v.rows.map(r=>r.name+': cần '+qtyUp(r.needExact??r.need,r.unit)+', mua thêm '+qty(r.bought,r.unit)).join('\n')+'\nTổng dự chi: '+money(v.estimated);
  }
  function mount(){
    const s=A.state,v=s.cycleFinance,form=document.querySelector('#cycle-checkout');
    if(v.tracking)return window.ShoppingTracking.mount(s);
    if(!form)return;
    const daily=v.start===v.end;
    if(v.mode==='store-exact')return mountExact(s,v,form);
    const confirm=document.querySelector('#confirm-cycle');
    if(confirm)confirm.onclick=async()=>{confirm.disabled=true;try{await A.command('confirm_cycle');A.toast(daily?'Đã xác nhận thực đơn hôm nay.':'Đã kiểm tra và xác nhận thực đơn cả đợt.');}catch(e){document.querySelector('#cycle-error').textContent=e.message;confirm.disabled=false;}};
    let submitting=false;
    form.onsubmit=async e=>{
      e.preventDefault();if(submitting)return;submitting=true;
      const button=form.querySelector('[type="submit"]');button.disabled=true;
      try{
        const data=new FormData(form),quantities={};
        v.rows.forEach(r=>quantities[r.key]=Number(data.get('qty-'+r.key)));
        await A.command('purchase_cycle',{actual:Number(data.get('actual')),quantities});
        A.toast(daily?'Đã lưu lần mua hôm nay.':'Đã lưu một giao dịch mua cho cả đợt.');
      }catch(e){
        const error=document.querySelector('#cycle-error');
        if(error)error.textContent=e.message+' Nếu kết nối bị ngắt, tải lại trang để kiểm tra trước khi gửi lại.';
        else A.toast(e.message);
      }finally{submitting=false;button.disabled=false;}
    };
    document.querySelectorAll('[name="cycle-store"]').forEach(r=>r.onchange=()=>{form.elements.actual.value=r.value;});
    document.querySelector('#cycle-download').onclick=()=>A.download('di-cho-dot-'+v.start+'-'+v.end+'.txt',text());
    document.querySelector('#cycle-copy').onclick=async()=>{try{await navigator.clipboard.writeText(text());A.toast(daily?'Đã copy danh sách mua hôm nay.':'Đã copy danh sách cả đợt.');}catch{A.openDrawer('Danh sách đi chợ','<textarea readonly rows="12">'+esc(text())+'</textarea>');}};
  }
  function mountExact(s,v,form){
    const daily=v.start===v.end;
    let dirty=false,submitting=false;
    const inputs=[...document.querySelectorAll('[data-offer-count]')],submit=form.querySelector('[type="submit"]'),confirm=document.querySelector('#confirm-cycle');
    const account=A.account?.id,current=()=>A.account?.id===account&&A.state.planId===s.planId&&A.state.cycleFinance?.start===v.start;
    const note=document.querySelector('#cycle-pack-note'),error=document.querySelector('#cycle-error');
    const block=()=>{submit.disabled=submitting||dirty||!ready(v)||!v.confirmed;if(confirm)confirm.disabled=submitting||dirty||!ready(v);};
    const show=problem=>{if(error)error.textContent=problem.message||String(problem);};
    inputs.forEach(input=>input.oninput=()=>{dirty=true;candidateController?.invalidate();if(note)note.textContent='Giỏ vừa chỉnh chưa được xác minh. Giỏ đã chấp nhận vẫn được giữ.';block();});
    if(confirm)confirm.onclick=async()=>{if(dirty||submitting)return;confirm.disabled=true;try{await A.command('confirm_cycle',{basketVersion:v.basketVersion});A.toast(daily?'Đã xác nhận giỏ mua hôm nay.':'Đã xác nhận giỏ mua cả đợt.');}catch(problem){show(problem);block();}};
    form.onsubmit=async event=>{
      event.preventDefault();if(submitting||dirty||!ready(v)||!v.confirmed)return;submitting=true;block();
      try{
        await A.command('start_shopping_trip',{basketVersion:v.basketVersion});A.toast('Đã mở danh sách theo dõi theo từng cửa hàng.');
      }catch(problem){show(problem);}finally{submitting=false;block();}
    };
    const verify=document.querySelector('#cycle-verify-packs');
    if(verify)verify.onclick=async()=>{
      if(submitting)return;
      try{
        const counts={},quantities={};for(const input of inputs){const count=Number(input.value);if(input.value===''||!Number.isSafeInteger(count)||count<0||count>1000000)throw Error('Lượng mua phải là số nguyên từ 0 đến 1.000.000.');const ident=input.dataset.offerCount;if(input.dataset.saleMode==='weight'){const line=v.lines.find(l=>l.lineId===ident);if(count>0&&(count<Number(line.minQtyExact)||(count-Number(line.minQtyExact))%Number(line.stepQtyExact)!==0))throw Error('Hàng cân mua từ '+line.minQtyExact+'g, tăng từng '+line.stepQtyExact+'g.');quantities[ident]=String(count);counts[ident]=count?1:0;}else counts[ident]=count;}
        dirty=true;block();candidateController?.dispose();
        const applyFlow=window.SuggestionService.createApplyFlow({accountId:String(account),isCurrent:current,onChange:()=>candidateController?.update()});
        candidateController=window.SuggestionUI.mount(document.querySelector('#cycle-candidate-host'),{isCurrent:current,applyFlow,
          onAccept:job=>applyFlow.send(window.SuggestionService.makeApplyRequest({version:A.state.version,proposalId:job.jobId,proposalRevision:job.revision,planId:s.planId,location:{intent:'reuse',inputAddress:A.state.location?.rawAddress||''}})),
          onApplied:async result=>{if(!current())return;const refreshed=await A.setupExtra.publishState(result.state,current);if(!current())return;dirty=false;A.render();A.toast(refreshed.refreshError?'Đã lưu giỏ mới; chưa tải lại được danh mục.':'Đã chấp nhận phiên bản giỏ mới.');},
          onReviewed:async state=>{await A.setupExtra.publishState(state,current);if(current())A.render();},
          onDiscard:()=>{if(applyFlow.blocked){show(Error('Hãy kiểm tra biên nhận hoặc rà soát trạng thái trước khi bỏ chỉnh sửa.'));return;}candidateController?.dispose();candidateController=null;inputs.forEach(input=>input.value=String(editValue((v.lines||[]).find(line=>line.lineId===input.dataset.offerCount)||{} )??0));dirty=false;if(note)note.textContent='Đã quay về giỏ đã chấp nhận; máy chủ vẫn kiểm tra lại trước khi mua.';document.querySelector('#cycle-candidate-host').innerHTML='';block();},onError:show});
        if(applyFlow.blocked){await candidateController.recoverApply();return;}
        await candidateController.start(window.SuggestionService.makeStartRequest({version:A.state.version,intent:'cycle-fixed',planId:s.planId,sourceBasketVersion:v.basketVersion,candidateOfferPacks:counts,candidateOfferQuantities:quantities,location:{intent:'reuse',inputAddress:A.state.location?.rawAddress||''}}));
      }catch(problem){show(problem);}
    };
    document.querySelector('#cycle-download').onclick=()=>A.download('di-cho-dot-'+v.start+'-'+v.end+'.txt',text());
    document.querySelector('#cycle-copy').onclick=async()=>{try{await navigator.clipboard.writeText(text());A.toast('Đã copy giỏ đã chấp nhận.');}catch{A.openDrawer('Giỏ đã chấp nhận','<textarea readonly rows="12">'+esc(text())+'</textarea>');}};block();
  }
  A.cycleShopping={render,mount};
})();

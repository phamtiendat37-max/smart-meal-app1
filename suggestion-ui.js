/* Trình bày kết quả đã được máy chủ kiểm chứng; không tự sinh món hoặc tính giá. */
(function(root){
  'use strict';
  const S=root.SuggestionService;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=value=>Number.isSafeInteger(value)?(root.UI?.money?root.UI.money(value):value+'đ'):'Chưa xác định';
  function quantity(value,unit,roundUp=false){
    if(value===null||value===undefined||value==='')return '—';
    const ui=root.UI;
    if(roundUp&&ui?.qtyUp)return ui.qtyUp(value,unit);
    const decimal=ui?.decimalQuantity?ui.decimalQuantity(value,value):value;
    return ui?.qty?ui.qty(decimal,unit):String(decimal)+(unit?' '+unit:'');
  }
  const cycleBounds=(state,day=state.day)=>{const interval=state.hasFridge===false?1:3,start=Math.floor((day-1)/interval)*interval+1;return {start,end:Math.min(state.days,start+interval-1)};};
  const reasons={NO_VALID_MENU:'Không có thực đơn đáp ứng điều kiện món.',NO_KNOWN_SUPPLY:'Chưa có nguồn bán đủ trong danh mục.',
    DISTANCE_LIMIT:'Không có cửa hàng nào đủ nguyên liệu nằm trong giới hạn quãng đường di chuyển cho phép của phương tiện đã chọn.',
    OVERSIZED_FRESH_PACK:'Các cửa hàng trong phạm vi chỉ bán gói nguyên liệu tươi sống quá lớn so với nhu cầu (> 2,5 lần) nên không khả dụng.',
    SHELF_LIFE:'Không đáp ứng hạn dùng cho các ngày cần nấu.',BUDGET:'Số tiền của bạn không đủ cho đợt này. Đã xét hết các phương án đáp ứng điều kiện và không tìm được giỏ mua trong hạn mức.',
    MIXED_CONSTRAINTS:'Các điều kiện món, nguồn mua và ngân sách không đồng thời đáp ứng.',RESOURCE_LIMIT:'Chưa hoàn tất do giới hạn nguồn lực.',
    SERVER_INTERRUPTED:'Chưa hoàn tất do máy chủ đã gián đoạn.',WORKER_FAILED:'Chưa hoàn tất do tiến trình tìm bị lỗi.',
    OFFER_DATA:'Chưa đủ dữ liệu giá, quy cách, đơn vị hoặc vị trí của lựa chọn còn cần xét.',LOCATION_DATA:'Cần bổ sung nơi ở hoặc tọa độ cửa hàng hợp lệ để xác minh.',
    INVENTORY_PRECISION_MISMATCH:'Lượng tồn kho không đối chiếu được. Hãy kiểm tra dữ liệu lượng trước khi tìm lại.',
    PORTION_DATA:'Chưa đủ dữ liệu khối lượng để tính khẩu phần đã chọn.',PORTION_UNATTAINABLE:'Bữa ăn chưa có thực phẩm tính bằng khối lượng để tăng khẩu phần mà vẫn giữ nguyên số quả, bó, chiếc và các đơn vị đếm. Hãy đổi món hoặc chọn khẩu phần tiêu chuẩn.',
    CANDIDATE_OVER_BUDGET:'Giỏ vừa chỉnh vượt hạn mức.',CANDIDATE_INSUFFICIENT_QUANTITY:'Giỏ vừa chỉnh chưa đủ lượng.',
    CANDIDATE_SHELF_LIFE:'Giỏ vừa chỉnh không đáp ứng hạn dùng.',CANDIDATE_CONSTRAINTS:'Giỏ vừa chỉnh không đáp ứng điều kiện hiện hành.'};
  const titles={starting:'Đang bắt đầu tìm phương án',running:'Đang tìm phương án',feasible:'Đã tìm được phương án khả thi',
    infeasible:'Không có phương án trong phạm vi đã kiểm',insufficient_data:'Chưa đủ dữ liệu để kết luận',incomplete:'Chưa hoàn tất',
    cancelled:'Đã hủy lần tìm',applied:'Đề xuất đã được chấp nhận'};
  const scopeText=scope=>({cycle_menu_search:'Thực đơn của đợt',fixed_menu_basket_search:'Giỏ mua của thực đơn cố định',candidate_pack_vector:'Chỉ giỏ vừa chỉnh'}[scope]||'Phạm vi đang kiểm');
  function outcomeDetails(job){
    if(!job||job.status==='feasible')return '';
    const result=job.result||{},missing=result.missingData||job.missingData||[],ingredients=result.missingIngredients||[];
    const labels={price:'giá',unitPrice:'giá gói',packageQty:'quy cách',packageQtyExact:'quy cách',unit:'đơn vị',units:'đơn vị',coords:'tọa độ',location:'vị trí',latitude:'vĩ độ',longitude:'kinh độ'};
    const missingRows=Array.isArray(missing)?missing:[];
    return `${missingRows.length?`<ul>${missingRows.map(row=>`<li>${row.ingredientId?'Nguyên liệu '+esc(root.Demo?.ingredients?.[String(row.ingredientId)]?.name||'#'+row.ingredientId):'Dữ liệu cần bổ sung'}${row.storeId?' · cửa hàng #'+esc(row.storeId):''}: ${esc((row.fields||[]).map(field=>labels[field]||field).join(', ')||row.code||'Cần đối chiếu dữ liệu')}</li>`).join('')}</ul>`:''}
      ${ingredients.length?`<p>Chưa có nguồn bán đã biết cho: ${ingredients.map(id=>esc(root.Demo?.ingredients?.[String(id)]?.name||'#'+id)).join(', ')}.</p>`:''}`;
  }
  function rowsOf(value){return Array.isArray(value)?value:value&&typeof value==='object'?Object.entries(value).map(([key,row])=>typeof row==='object'?{key,...row}:{key,need:row}):[];}
  function saleCells(row){
    const mode=row.saleMode||'package',unit=row.unit||'';
    const rule=mode==='weight'?`Từ ${quantity(row.minQtyExact,unit)}, tăng ${quantity(row.stepQtyExact,unit)}`:mode==='piece'?'Bán từng quả':quantity(row.packageQtyExact??row.package_qty_exact,unit)+'/gói';
    const count=mode==='weight'?'Bán cân':mode==='piece'?quantity(row.packCount,unit):(row.packCount??row.pack_count??'—')+' gói';
    const price=mode==='weight'?money(row.priceBase)+' / '+quantity(row.priceBaseQtyExact,unit):money(row.unitPrice??row.unit_price)+(mode==='piece'?' / quả':' / gói');
    return `<tr><td>${esc(row.ingredientName||row.name||root.Demo?.ingredients?.[row.ingredientId]?.name||'Nguyên liệu #'+row.ingredientId)}</td><td>${esc(rule)}</td><td>${esc(count)}</td><td>${esc(quantity(row.boughtQtyExact??row.bought_qty_exact,unit))}</td><td class="number">${esc(price)}</td><td class="number"><strong>${money(row.lineTotal??row.line_total)}</strong></td></tr>`;
  }
  function tables(result){
    if(!result)return '';
    const r=result.witness||result,needs=rowsOf(r.needs),lines=rowsOf(r.lines),menus=r.dailyMenus||{};
    const menuRows=Object.entries(menus).sort((a,b)=>Number(a[0])-Number(b[0])).map(([day,meals])=>{
      const labels=root.UI?.getMealLabels?.(meals.length)||['Bữa sáng','Bữa trưa','Bữa tối'];
      return `<li><div class="row between wrap"><strong>Ngày ${esc(day)}</strong><button type="button" class="btn primary small" data-action="open-protein-selector" data-day="${esc(day)}">Đổi món</button></div><ul>${meals.map((ids,i)=>{
        const mealIds=Array.isArray(ids)?ids:[ids],views=r.portionedMenus?.[String(day)]?.[i];
        const dishes=mealIds.map(id=>Array.isArray(views)?views.find(dish=>Number(dish.id)===Number(id)):null);
        const names=mealIds.map((id,j)=>esc(dishes[j]?.name||root.Demo?.dish(id)?.name||root.SetupService?.dish(id)?.name||'Món #'+id)).join(', ');
        return `<li>${esc(labels[i]||'Bữa '+(i+1))}: ${names}</li>`;
      }).join('')}</ul></li>`;
    }).join('');
    const conditions=r.conditions;
    const conditionText=Array.isArray(conditions)?conditions.join(' · '):typeof conditions==='string'?conditions:'';
    const stores=rowsOf(r.orderedStores||r.route?.stores||r.stores);
    const chainShared=root.Demo?.metadata?.storeCatalogModel==='chain-shared-v1'||root.SetupService?.metadata?.storeCatalogModel==='chain-shared-v1';
    return `<div class="suggestion-witness">${r.provisional?'<p class="hint warn" data-provisional-result><strong>Phương án dự kiến.</strong> Khi tới đợt này, cần kiểm tra lại tồn kho, giá và ngân sách trước khi mua.</p>':''}<p><strong class="number">Tổng dự chi${r.provisional?' dự kiến':''}: ${money(r.estimated)}</strong>${Number.isSafeInteger(r.available??r.budget)?` · Hạn mức${r.provisional?' dự kiến':''} ${money(r.available??r.budget)}`:''}</p>
      ${chainShared?'<p class="caption chain-catalog-caption" data-chain-catalog>Các chi nhánh cùng chuỗi dùng chung danh mục nền và quy cách bán; giá và tình trạng có hàng theo từng chi nhánh.</p>':''}
      ${conditionText?`<p class="hint">${esc(conditionText)}</p>`:''}
      ${menuRows?`<h3>${r.provisional?'Thực đơn dự kiến':'Thực đơn đã xác minh'}</h3><ol class="suggestion-menus">${menuRows}</ol>`:''}
      ${needs.length?`<h3>Nhu cầu nguyên liệu trong đợt</h3><p class="caption">Lượng hiển thị được làm tròn lên; ký hiệu ≈ là số gần đúng. Phép tính và lượng mua theo gói vẫn dùng định lượng chính xác.</p><div class="table-wrap"><table><caption class="sr-only">Nhu cầu, tồn dùng được và phần thiếu</caption><thead><tr><th>Nguyên liệu</th><th>Cần dùng</th><th>Tồn dùng được</th><th>Còn thiếu</th></tr></thead><tbody>${needs.map(row=>`<tr><td>${esc(row.name||row.ingredientName||root.Demo?.ingredients?.[row.key||row.ingredientId]?.name||row.key||row.ingredientId)}</td><td>${esc(quantity(row.needExact??row.need,row.unit||'',true))}</td><td>${esc(quantity(row.haveExact??row.have,row.unit||'',true))}</td><td>${esc(quantity(row.missingExact??row.buyExact??row.missing??row.buy,row.unit||'',true))}</td></tr>`).join('')}</tbody></table></div>`:''}
      <h3>Vị trí cửa hàng và nguyên liệu cần mua</h3>${lines.length?(()=>{
        const storeMap=new Map();
        for(const row of lines){
          const storeKey=String(row.storeId||row.storeName||row.store_name_snapshot||'store');
          if(!storeMap.has(storeKey)){
            storeMap.set(storeKey,{
              storeId:row.storeId,
              storeName:row.storeName||row.store_name_snapshot||('Cửa hàng #'+(row.storeId||'')),
              items:[],
              totalCost:0
            });
          }
          const group=storeMap.get(storeKey);
          group.items.push(row);
          const total=Number(row.lineTotal??row.line_total??(Number(row.packCount??1)*Number(row.unitPrice??0)));
          group.totalCost+=total;
        }
        const storeList=Array.from(storeMap.values());
        const storeRouteMap=new Map(stores.map(st=>[String(st.storeId||st.id||st.name),st]));
        return `<div class="store-grouped-list">${storeList.map(grp=>{
          const routeInfo=storeRouteMap.get(String(grp.storeId))||storeRouteMap.get(String(grp.storeName));
          const displayDist=routeInfo&&(Number.isFinite(routeInfo.estimatedRoadKm)?routeInfo.estimatedRoadKm:routeInfo.distanceKm);
          const distText=Number.isFinite(displayDist)?` · Cách ~${displayDist.toLocaleString('vi-VN',{maximumFractionDigits:2})} km`:'';
          return `<section class="panel store-group-panel mt"><div class="row between store-group-header"><div><strong>🏪 ${esc(grp.storeName)}</strong><small class="store-dist muted">${distText}</small></div><div class="store-group-sum"><span>Tổng tiền tại đây: </span><strong class="number price green">${money(grp.totalCost)}</strong></div></div><div class="table-wrap"><table><caption class="sr-only">Mặt hàng mua tại ${esc(grp.storeName)}</caption><thead><tr><th>Nguyên liệu</th><th>Quy cách bán</th><th>Hình thức / số lượng</th><th>Lượng mua thực tế</th><th>Đơn giá</th><th>Số tiền thực trả</th></tr></thead><tbody>${grp.items.map(saleCells).join('')}</tbody></table></div></section>`;
        }).join('')}<p class="caption mt">💡 <em>Tiền hàng tính theo nguyên gói ở siêu thị, theo gram tại sạp bán cân và theo quả với trứng. Tiền mỗi dòng bán cân được làm tròn lên đến đồng.</em></p></div>`;
      })():'<p>Không cần mua thêm; tồn kho còn hạn đã đáp ứng nhu cầu.</p>'}
      ${stores.length?`<h3>Thứ tự ghé dự kiến</h3><ol>${stores.map(store=>{const d=Number.isFinite(store.estimatedRoadKm)?store.estimatedRoadKm:store.distanceKm;return `<li>${esc(store.name||store.storeName||store.storeId)}${Number.isFinite(d)?' · chặng ~'+esc(d.toLocaleString('vi-VN',{maximumFractionDigits:2}))+' km':''}</li>`;}).join('')}</ol><p class="hint">Chặng đầu từ nơi ở đã xác nhận, các chặng sau từ cửa hàng trước. Khoảng cách di chuyển ước tính (×1,25 đường chim bay), không phải tuyến giao thông thời gian thực.</p>`:''}</div>`;
  }
  function mount(host,opts={}){
    let disposed=false,job=null,error=null,busy=false,dirty=false,monitor=null,sequence=0,abort=null,lastBodyKey=null;
    const account=root.UI?.account?.id;
    const current=()=>!disposed&&(!opts.isCurrent||opts.isCurrent())&&root.UI?.account?.id===account;
    const clear=()=>monitor?.pause();
    const canAccept=()=>current()&&!busy&&!dirty&&!opts.isBlocked?.()&&!opts.applyFlow?.blocked&&(!opts.canApply||opts.canApply(job))&&![404,410].includes(error?.status)&&job?.status==='feasible'&&job.applicability!=='stale';
    function render(){
      if(!current())return;
      host.setAttribute?.('aria-busy',String(busy));
      const active=job&&['starting','running'].includes(job.status);
      const reason=job?.reasonCode||job?.reason||job?.reason_code||job?.result?.reason;
      const status=job?titles[job.status]:'Tìm phương án mua trước khi đề xuất món';
      const provisional=Boolean(opts.provisional||job?.result?.provisional||job?.draft?.request?.targetCycleStart);
      const reasonMessage=provisional?({BUDGET:'Không tìm được giỏ mua trong hạn mức dự kiến của đợt này sau khi đã xét hết các phương án đáp ứng điều kiện.',CANDIDATE_OVER_BUDGET:'Giỏ vừa chỉnh vượt hạn mức dự kiến của đợt này.',MIXED_CONSTRAINTS:'Các điều kiện món, nguồn mua và hạn mức dự kiến của đợt này không đồng thời đáp ứng.'}[reason]||reasons[reason]||reason):(reasons[reason]||reason);
      const message=dirty?'Biểu mẫu đã đổi. Hãy xác minh lại trước khi chấp nhận.':job?.status==='infeasible'&&job.proofScope==='candidate_pack_vector'?(reasonMessage||'Giỏ vừa chỉnh không đáp ứng điều kiện.') :provisional&&job?.status==='feasible'?'Đã tìm được phương án dự kiến':provisional&&job?.status==='infeasible'?'Không có phương án dự kiến trong phạm vi đã kiểm':status;
      const progress=job?.progress||{};
      const scopeLine=job?`${provisional?'Phương án dự kiến · ':''}${scopeText(job.proofScope)}${job.cycleStart?` · Ngày ${job.cycleStart}–${job.cycleEnd}`:''}`:provisional?'Dùng thiết lập đã lưu để tìm đợt tiếp theo. Phương án sẽ được kiểm tra lại khi tới đợt.':'Tìm cho đợt hiện tại; nút đợt tiếp theo cho phép lưu dự kiến khi gần sang đợt mới.';
      const progressText=`Đã xét ${progress.menuLeaves??0} tổ hợp hoàn chỉnh · ${progress.packStates??0} trạng thái gói. Bạn có thể chuyển trang; lần tìm vẫn chạy khi máy chủ hoạt động.`;
      const bodyKey=JSON.stringify([job?.jobId,job?.status,job?.revision,job?.applicability,job?.locationConfirmationRequired,job?.result,message,scopeLine,reason,busy,dirty,error?.message,error?.status,opts.applyFlow?.phase,canAccept(),job&&opts.canApply?opts.canApply(job):true]);
      const focused=root.document?.activeElement,focusedAction=host.contains?.(focused)?focused?.dataset?.suggestionAction:null;
      const html=`<section class="panel suggestion-panel"><h2 data-suggestion-heading>${esc(message)}</h2><p class="sr-only" data-suggestion-live role="status" aria-live="polite">${esc(message)}</p><div data-suggestion-body><p>${esc(scopeLine)}</p>
        ${provisional?'<p class="hint" data-provisional-budget>Hạn mức dự kiến đã trừ dự chi của các đợt đã lưu nhưng chưa mua; sẽ được tính lại khi tới đợt.</p>':''}
        ${active?`<p class="hint" data-suggestion-progress>${esc(progressText)}</p>`:''}
        ${reason&&job?.status!=='feasible'?`<p>${esc(reasonMessage)}</p>`:''}
        ${outcomeDetails(job)}
        ${job?.locationConfirmationRequired?'<p class="hint warn">Hãy xác định và xác nhận lại nơi ở trước khi chấp nhận. Nháp vẫn được giữ.</p>':''}
        ${job&&opts.canApply&&!opts.canApply(job)?'<p class="hint warn">Lần tìm này thuộc ngữ cảnh khác. Bạn có thể xem hoặc hủy; không áp dụng sang đợt hiện tại.</p>':''}
        ${job?.status==='feasible'?tables(job.result):''}
        <p class="form-error" role="alert">${esc(error?.message||'')}</p><div class="actions">
          ${active?`<button type="button" class="btn" data-suggestion-action="cancel" ${busy?'disabled':''}>Hủy lần tìm</button>`:''}
          ${job?.status==='feasible'?`<button type="button" class="btn primary" data-suggestion-action="accept" ${canAccept()?'':'disabled'}>${busy?'Đang lưu…':provisional?'Chấp nhận và lưu dự kiến':'Chấp nhận và lưu phương án'}</button>`:''}
          <button type="button" class="btn small" data-suggestion-action="refresh" ${busy?'disabled':''}>Kiểm tra trạng thái</button>
          ${error?.status===429?'<button type="button" class="btn small" data-suggestion-action="owned-jobs">Xem các lần tìm của tôi</button>':''}
          ${opts.applyFlow?.blocked?'<button type="button" class="btn" data-suggestion-action="recover-save">Kiểm tra biên nhận lưu</button><button type="button" class="btn" data-suggestion-action="review-save">Rà soát trạng thái đã lưu</button>':''}
          ${opts.onDiscard?'<button type="button" class="btn small" data-suggestion-action="discard">Bỏ chỉnh sửa</button>':''}
        </div></div></section>`;
      const live=host.querySelector?.('[data-suggestion-live]'),heading=host.querySelector?.('[data-suggestion-heading]'),body=host.querySelector?.('[data-suggestion-body]');
      if(live&&heading&&body&&live!==heading&&live!==body&&heading!==body){
        if(heading.textContent!==message)heading.textContent=message;
        if(live.textContent!==message)live.textContent=message;
        if(lastBodyKey!==bodyKey){const marker='<div data-suggestion-body>';body.innerHTML=html.slice(html.indexOf(marker)+marker.length,html.lastIndexOf('</div></section>'));}
        else{const counter=host.querySelector('[data-suggestion-progress]');if(counter&&counter.textContent!==progressText)counter.textContent=progressText;}
      }else host.innerHTML=html;
      lastBodyKey=bodyKey;
      if(['accept','cancel','refresh','discard','owned-jobs','recover-save','review-save'].includes(focusedAction)){
        const button=host.querySelector?.(`[data-suggestion-action="${focusedAction}"]`);if(button&&!button.disabled&&root.document?.activeElement!==button)button.focus({preventScroll:true});
      }
    }
    function schedule(){clear();if(current()&&job&&['starting','running'].includes(job.status))monitor?.follow(job.jobId);}
    async function run(call,{restore=false}={}){
      clear();const started=++sequence;abort?.abort();abort=new AbortController();const signal=abort.signal;busy=true;error=null;render();
      try{
        const next=await call(signal);if(!current()||started!==sequence)return;
        job=next;if(restore&&!dirty&&job?.status!=='applied'&&job?.draft?.request)await opts.onDraft?.(job.draft.request,job);
        opts.onJob?.(job);return job;
      }catch(problem){
        if(signal.aborted||problem?.code==='REQUEST_ABORTED')return;
        if(current()&&started===sequence){error=problem;opts.onError?.(problem);}
        throw problem;
      }
      finally{if(current()&&started===sequence){busy=false;render();schedule();}}
    }
    const controller={
      get job(){return job;},get error(){return error;},get dirty(){return dirty;},
      replacementCurrent(){return current()&&!busy&&!dirty&&!opts.isBlocked?.()&&!opts.applyFlow?.blocked;},
      stageReplacement(accepted){
        if(!controller.replacementCurrent()||accepted?.status!=='feasible'||accepted.applicability==='stale'||
          accepted.sourceVersion!==root.UI.state.version||
          (job&&((accepted.intent!==job.intent&&!(accepted.intent?.startsWith('cycle-')&&job.intent?.startsWith('cycle-')))||accepted.planId!==job.planId||accepted.cycleStart!==job.cycleStart||accepted.cycleEnd!==job.cycleEnd))||
          (opts.canApply&&!opts.canApply(accepted)))throw Error('Bản nháp đã đổi. Hãy kiểm tra lại trước khi cập nhật.');
        clear();job=accepted;error=null;opts.onJob?.(job);render();return job;
      },
      async start(request){clear();const result=await run(signal=>S.start(request,{signal}));if(current()&&result){dirty=false;render();}return result;},
      async refresh(jobId=job?.jobId){
        if(!current())return;
        if(!jobId)return controller.recover();
        try{return await run(signal=>S.get(jobId,{signal}));}catch(problem){if(!current())return;return undefined;}
      },
      async recover(jobId){
        if(!current())return;
        try{return await run(async signal=>{
          let id=jobId;
          if(!id){
            const rows=await S.list({signal}),latest=rows.find(row=>!opts.matches||opts.matches(row));
            // The latest matching save is a boundary: never revive an older draft after it.
            id=latest?.status==='applied'?null:latest?.jobId;
          }
          if(!id)return null;
          return S.get(id,{signal});
        },{restore:true});}catch(problem){return undefined;}
      },
      invalidate(){dirty=true;if(job)render();},
      update(){render();},
      async recoverApply(){
        if(!opts.applyFlow||!current()||busy)return;busy=true;error=null;render();
        try{const result=await opts.applyFlow.recover();if(current()&&result.status==='committed'&&result.state&&result.receipt)await opts.onApplied?.(result,job);
          else if(current())error=Error('Chưa xác nhận lần lưu. Hãy kiểm tra lại hoặc rà soát trạng thái trước thao tác mới.');}
        catch(problem){if(current())error=problem;}finally{if(current()){busy=false;render();}}
      },
      async reviewApply(){
        if(!opts.applyFlow||!current()||busy)return;busy=true;render();
        try{const state=await opts.applyFlow.reviewState();if(!current())return;const agreed=await root.UI.confirm('Rà soát trạng thái đã lưu','Thao tác trước có thể đã được lưu. Xem lại trạng thái máy chủ trước lần tìm hoặc lưu mới.');
          if(agreed&&current()){opts.applyFlow.acceptReview();await opts.onReviewed?.(state);}}
        catch(problem){if(current())error=problem;}finally{if(current()){busy=false;render();}}
      },
      async cancel(){
        if(!job||!current())return;
        try{return await run(signal=>S.cancel(job.jobId,job.revision,{signal}));}
        catch(problem){if(problem.ambiguous&&current())await controller.refresh();return undefined;}
      },
      async accept(){
        if(!canAccept())return;
        busy=true;error=null;render();const accepted=job;
        try{
          const result=await opts.onAccept?.(accepted);
          if(!current()||job!==accepted)return;
          if(!result?.state||!result.receipt)throw Object.assign(Error('Chưa xác nhận được kết quả lưu. Hãy kiểm tra biên nhận.'),{code:'INVALID_RESPONSE',unknownCommit:true});
          await opts.onApplied?.(result,accepted);return result;
        }catch(problem){if(current()){error=problem;opts.onError?.(problem);}return undefined;}
        finally{if(current()){busy=false;render();}}
      },
      dispose(){disposed=true;sequence++;clear();monitor?.dispose();opts.applyFlow?.dispose();abort?.abort();abort=null;host.onclick=null;}
    };
    monitor=S.createMonitor({isCurrent:current,onJob:next=>{if(current()&&!busy){job=next;error=null;opts.onJob?.(job);render();}},onError:problem=>{if(current()){error=problem;opts.onError?.(problem);render();}}});
    host.onclick=event=>{
      const proteinBtn=event.target.closest?.('[data-action="open-protein-selector"]');
      if(proteinBtn){
        const day=Number(proteinBtn.dataset.day);
        return root.UI?.menu?.openProteinSelector?.(day,{controller,job,host});
      }
      const action=event.target.closest?.('[data-suggestion-action]')?.dataset.suggestionAction;
      if(action==='accept')return controller.accept();if(action==='cancel')return controller.cancel();
      if(action==='refresh')return controller.refresh();if(action==='discard')return opts.onDiscard?.();
      if(action==='recover-save')return controller.recoverApply();if(action==='review-save')return controller.reviewApply();if(action==='owned-jobs')return root.SuggestionUI.openOwnedJobs();
    };
    render();return controller;
  }
  function cycleNotice(state,day=state.day){
    if(!state.hasPlan||state.completed)return '';
    const fallback=cycleBounds(state,day),status=root.Demo?.cycleStatus?.(state,day),cycle=root.Demo?.cycle?.(state,day),start=cycle?.start??fallback.start,end=cycle?.end??fallback.end;
    const period=start===end?'Ngày '+esc(start):'Đợt ngày '+esc(start)+'–'+esc(end);
    if(status==='pending')return `<section class="panel suggestion-panel"><h2>Chưa đến lượt đề xuất</h2><p>${period} · Dự chi: Chưa xác định. Thực đơn và giỏ mua được đề xuất khi đến lượt.</p></section>`;
    if(status==='provisional')return `<section class="panel suggestion-panel"><h2>Phương án dự kiến đã lưu</h2><p>${period} · Khi tới đợt này, cần kiểm tra lại tồn kho, giá và ngân sách trước khi mua.</p></section>`;
    if(status==='needs_suggestion'||status==='needs_recheck')return `<section class="panel suggestion-panel"><h2>${cycle?.provisional?'Cần kiểm tra lại phương án dự kiến':status==='needs_recheck'?'Cần kiểm tra lại phương án mua':'Cần đề xuất cho '+(start===end?'hôm nay':'đợt hiện tại')}</h2><p>${period} · Dự chi: Chưa xác định. ${cycle?.provisional?'Thực đơn đã lưu được giữ để đối chiếu lại với tồn kho, giá và ngân sách hiện tại.':'Hệ thống kiểm nguyên liệu, cửa hàng và ngân sách trước khi đề xuất.'}</p>${root.UI?.tab==='menu'?'<button type="button" class="btn" data-go="shopping">Mở luồng đề xuất</button>':`<div class="actions"><button type="button" class="btn primary" data-suggest-cycle>${cycle?.provisional?'Kiểm tra lại phương án đã lưu':'Tìm phương án'}</button>${cycle?.provisional&&start<=state.day?'<button type="button" class="btn" data-suggest-cycle-auto>Tìm phương án khác</button>':''}</div>`}</section>`;
    return '';
  }
  let cycleController=null;
  const isExact=state=>state?.shoppingPolicy==='store-exact-v1'||state?.cycleFinance?.mode==='store-exact';
  async function editMenu(action,payload={}){
    const s=root.UI.state,day=Number(payload.day??s.day),{start,end}=cycleBounds(s);
    if(!s.hasPlan||s.completed||day<s.day||day<start||day>end||(s.consumedDays||[]).includes(day)||(s.logs||[]).some(log=>day>=log.day&&day<=(log.coverageEnd??log.day)))throw Error('Không thể thay thực đơn đã mua hoặc đã dùng.');
    if(action==='generate')return root.SuggestionUI.openCycle({intent:'cycle-auto'});
    const fixedMenus={};for(let d=start;d<=end;d++)fixedMenus[d]=JSON.parse(JSON.stringify(s.dailyMenus[String(d)]||Array.from({length:s.meals},()=>[])));
    if(action==='replace_day_menu')fixedMenus[day]=JSON.parse(JSON.stringify(payload.menus));
    else{
      const slot=Number(payload.slot),id=Number(payload.dish_id),meal=fixedMenus[day]?.[slot];
      if(!Array.isArray(meal)||!Number.isInteger(id))throw Error('Bữa ăn hoặc món cần đổi không hợp lệ.');
      if(action==='menu_add'){if(!meal.includes(id))meal.push(id);}
      else if(action==='menu_remove')fixedMenus[day][slot]=meal.filter(item=>item!==id);
      else if(action==='menu_replace'){const index=meal.indexOf(Number(payload.old_id));if(index>=0)meal[index]=id;else if(meal.length)meal[0]=id;else meal.push(id);}
      else throw Error('Thao tác thực đơn không hợp lệ.');
    }
    if(Object.values(fixedMenus).some(meals=>!Array.isArray(meals)||meals.length!==s.meals||meals.some(meal=>!Array.isArray(meal)||meal.length<1||meal.length>10)))throw Error('Mỗi bữa cần từ 1 đến 10 món. Hãy đổi món thay vì bỏ món duy nhất.');
    return root.SuggestionUI.openCycle({intent:'cycle-fixed',fixedMenus});
  }
  async function openCycle(options={}){
    const A=root.UI,s=A.state,account=A.account?.id,plan=s.planId,actualDay=s.day,currentStart=cycleBounds(s).start;
    const provisional=options.targetCycleStart!==undefined;
    const start=provisional?options.targetCycleStart:currentStart;
    if(!s.hasPlan||s.completed)return;
    if(provisional&&(!Number.isSafeInteger(start)||!s.nextCycle?.visible||s.nextCycle.start!==start||!s.nextCycle.enabled))throw Error(s.nextCycle?.reason||'Chưa tới thời điểm tìm phương án cho đợt này.');
    const activeCycle=(s.cycles||[]).find(cycle=>cycle.start===start);
    let intent=options.intent||'cycle-auto',fixedMenus=options.fixedMenus;
    if(!provisional&&activeCycle?.provisional&&!options.intent&&!fixedMenus){
      intent='cycle-fixed';fixedMenus={};
      const end=activeCycle.end??cycleBounds(s).end;
      for(let day=start;day<=end;day++)fixedMenus[String(day)]=JSON.parse(JSON.stringify(s.dailyMenus?.[String(day)]||[]));
    }
    cycleController?.dispose();
    const period=start===(s.nextCycle?.end??start)?'ngày '+start:'ngày '+start+'–'+s.nextCycle.end;
    A.openDrawer(provisional?'Tìm phương án dự kiến cho '+period:s.hasFridge===false?'Tìm phương án cho hôm nay':'Tìm phương án cho đợt đi chợ','<div id="cycle-suggestion-host"></div>');
    let mounted=true;const current=()=>mounted&&A.account?.id===account;
    const targetCurrent=job=>A.state.planId===plan&&(provisional?A.state.day===actualDay&&A.state.nextCycle?.start===start&&A.state.nextCycle.enabled:cycleBounds(A.state).start===start)&&(!job||job.planId===plan&&job.cycleStart===start);
    const host=root.document.querySelector('#cycle-suggestion-host');
    const applyFlow=S.createApplyFlow({accountId:String(account),isCurrent:current,onChange:()=>cycleController?.update()});
    const reviewed=async state=>{if(!current())return;await A.setupExtra.publishState(state,current);if(!current())return;A.closeDrawer();A.render();};
    cycleController=mount(host,{isCurrent:current,canApply:targetCurrent,applyFlow,provisional,matches:job=>job.planId===plan&&job.cycleStart===start,
      onAccept:job=>applyFlow.send(S.makeApplyRequest({version:A.state.version,proposalId:job.jobId,proposalRevision:job.revision,
        planId:plan,location:{intent:'reuse',inputAddress:A.state.location?.rawAddress||''}})),
      onApplied:async result=>{if(!current())return;const refreshed=await A.setupExtra.publishState(result.state,current);if(!current())return;A.closeDrawer();A.render();A.toast(refreshed.refreshError?'Đã lưu phương án; chưa tải lại được danh mục.':provisional?'Đã lưu phương án dự kiến cho '+period+'. Ngày hiện tại được giữ nguyên.':'Đã lưu thực đơn và giỏ mua đã xác minh.');},onReviewed:reviewed,
      onError:problem=>{if(problem.unknownCommit)A.toast('Chưa xác nhận lần lưu. Hãy kiểm tra biên nhận trước thao tác mới.');}
    });
    const ownController=cycleController;root.document.querySelector('#drawer')?.addEventListener('close',()=>{mounted=false;ownController.dispose();},{once:true});
    if(applyFlow.blocked){await cycleController.recoverApply();return cycleController;}
    if(options.recoverJobId){await cycleController.recover(options.recoverJobId);return cycleController;}
    const request=S.makeStartRequest({version:s.version,intent,planId:plan,
      location:{intent:'reuse',inputAddress:s.location?.rawAddress||''},...(fixedMenus?{fixedMenus}:{}),...(provisional?{targetCycleStart:start}:{})});
    try{await cycleController.start(request);}catch(problem){if(problem?.code!=='REQUEST_ABORTED')A.toast(problem.message);}
    return cycleController;
  }
  async function openOwnedJobs(){
    const A=root.UI,account=A.account?.id;cycleController?.dispose();A.openDrawer('Các lần tìm của bạn','<div id="owned-suggestion-host" role="status">Đang đọc các lần tìm…</div>');
    const host=root.document.querySelector('#owned-suggestion-host');let mounted=true;
    root.document.querySelector('#drawer')?.addEventListener('close',()=>{mounted=false;cycleController?.dispose();},{once:true});
    const current=()=>mounted&&A.account?.id===account;
    try{const jobs=await S.list();if(!current())return;host.innerHTML=jobs.length?jobs.map(item=>`<section class="panel"><h3>${esc(titles[item.status]||item.status)}</h3><p>${esc(scopeText(item.proofScope))} · Ngày ${esc(item.cycleStart)}–${esc(item.cycleEnd)}</p><button type="button" class="btn" data-owned-job="${esc(item.jobId)}">Xem trạng thái / Hủy</button></section>`).join(''):'Không còn lần tìm trong thời hạn lưu.';
      host.onclick=async event=>{const id=event.target.closest?.('[data-owned-job]')?.dataset.ownedJob;if(!id||!current())return;cycleController=mount(host,{isCurrent:current,canApply:()=>false});await cycleController.recover(id);};
    }catch(problem){if(current())host.textContent=problem.message;}
  }
  async function resumeOwned(){}
  root.SuggestionUI={mount,tables,money,scopeText,cycleNotice,openCycle,openOwnedJobs,resumeOwned,isExact,editMenu};
  root.document?.addEventListener?.('click',event=>{
    if(root.UI?.tab==='menu')return;
    if(event.target.closest?.('[data-suggest-cycle-auto]'))void openCycle({intent:'cycle-auto'});
    else if(event.target.closest?.('[data-suggest-cycle]'))void openCycle();
  });
})(typeof window==='object'?window:globalThis);

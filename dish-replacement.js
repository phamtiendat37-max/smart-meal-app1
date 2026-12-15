/* Lựa chọn chỉ ở nháp; nhu cầu, giá, cửa hàng và quyền lưu đều do server kiểm. */
(function(root){
  'use strict';
  const clone=value=>JSON.parse(JSON.stringify(value));
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pending=job=>['starting','running'].includes(job?.status);
  const reasons={BUDGET:'Phương án đã chọn vượt hạn mức. Hãy điều chỉnh món rồi kiểm tra lại.',
    NO_VALID_MENU:'Các món đã chọn chưa đáp ứng quy tắc thực đơn.',SHELF_LIFE:'Nguyên liệu không đủ hạn dùng đến ngày nấu.',
    NO_KNOWN_SUPPLY:'Chưa có cửa hàng bán đủ nguyên liệu trong danh mục.',
    DISTANCE_LIMIT:'Chưa tìm được giỏ mua trong giới hạn quãng đường của phương tiện đã chọn.',
    OVERSIZED_FRESH_PACK:'Các cửa hàng hiện chỉ bán gói nguyên liệu tươi sống quá lớn so với nhu cầu (> 2,5 lần) cho món đã chọn.',
    OFFER_DATA:'Chưa đủ dữ liệu giá, quy cách gói hoặc vị trí cửa hàng.',MISSING_DATA:'Chưa đủ dữ liệu để xác minh phương án.',
    LOCATION_DATA:'Cần xác nhận lại nơi ở hoặc bổ sung tọa độ cửa hàng.',
    RESOURCE_LIMIT:'Chưa tính xong do giới hạn xử lý. Bạn có thể kiểm tra lại.',
    SERVER_INTERRUPTED:'Quá trình tính bị gián đoạn. Hãy kiểm tra lại.',WORKER_FAILED:'Quá trình tính gặp lỗi. Hãy kiểm tra lại.',
    MIXED_CONSTRAINTS:'Phương án chưa đáp ứng đồng thời điều kiện món và nguồn mua.',
    INVENTORY_PRECISION_MISMATCH:'Chưa đối chiếu được số lượng tồn kho. Hãy kiểm tra dữ liệu nguyên liệu.'};
  let active=null;
  async function open(day,context={}){
    const A=root.UI,S=root.SuggestionService,owner=A.account?.id,version=A.state.version;
    const controller=context.controller,source=controller?.job||context.job;
    if(controller&&!controller.replacementCurrent()){A.toast('Hãy kiểm tra lại bản nháp trước khi đổi món.');return;}
    if(active&&active.close()===false)return;
    const origin=root.document.activeElement,dialog=root.document.createElement('dialog');
    dialog.className='meal-replacement';dialog.id='dish-replacement-dialog';
    dialog.setAttribute('aria-labelledby','replacement-title');
    dialog.innerHTML='<header><div class="replacement-heading"><h2 id="replacement-title">Đổi món ngày '+esc(day)+'</h2><button type="button" class="btn small" data-replacement-close aria-label="Đóng hộp đổi món">Đóng</button></div><nav data-replacement-days aria-label="Chọn ngày đổi món"></nav></header><div data-replacement-body>Đang tải món phù hợp với bản nháp…</div>';
    root.document.body.append(dialog);dialog.showModal();
    let closed=false,saving=false,starting=false,checking=false,sequence=0,details=null,menus=null,selected=[],group=null,ingredient=null,checked=null,checkedKey=null,monitor=null,requestAbort=new AbortController(),message='',blocked=false,flow=null,cancellation=Promise.resolve();
    const groupsByDay={},ingredientsByDay={};
    const current=()=>!closed&&A.account?.id===owner;
    const sameDraft=()=>current()&&A.state.version===version&&(!controller||controller.replacementCurrent());
    const key=()=>JSON.stringify(menus);
    const money=value=>Number.isSafeInteger(value)?A.money(value):'Chưa xác định';
    const body=dialog.querySelector('[data-replacement-body]');
    const session={close(){if(saving)return false;dialog.close();cleanup();return true;}};active=session;
    function cleanup(){if(closed)return;closed=true;sequence++;requestAbort.abort();stop(checked);monitor?.dispose();flow?.dispose();dialog.remove();if(active===session)active=null;if(A.account?.id===owner)origin?.focus?.({preventScroll:true});}
    dialog.addEventListener('close',cleanup,{once:true});
    dialog.addEventListener('cancel',event=>{event.preventDefault();session.close();});
    const verified=()=>sameDraft()&&!saving&&!checking&&!blocked&&checked?.status==='feasible'&&checked.applicability!=='stale'&&
      checkedKey===key()&&JSON.stringify(checked.result?.dailyMenus)===key()&&Number.isSafeInteger(checked.result?.estimated)&&checked.result.estimated<=checked.result.available;
    const complete=()=>Object.values(menus).every(meals=>meals.length===details.meals&&meals.every(meal=>Array.isArray(meal)&&meal.length>0));
    const hasIngredients=()=>Array.isArray(details.mainIngredients);
    const ingredientsForGroup=()=>hasIngredients()?details.mainIngredients.filter(item=>item.groupKey===group):[];
    function readDay(){
      selected=menus[String(day)].map(meal=>meal.length===1?meal[0]:null);
      const common=hasIngredients()?details.mainIngredients.find(item=>selected.length&&selected.every(id=>id!==null&&item.dishIds.includes(id))):null;
      group=groupsByDay[String(day)]||common?.groupKey||details.groups.find(g=>selected.every(id=>g.dishIds.includes(id)))?.key||details.groups[0]?.key;
      groupsByDay[String(day)]=group;
      ingredient=hasIngredients()?(ingredientsForGroup().find(item=>String(item.id)===ingredientsByDay[String(day)])?.id??(common?.groupKey===group?common.id:null)):null;
      ingredientsByDay[String(day)]=ingredient===null?null:String(ingredient);
    }
    function writeDay(){menus[String(day)]=selected.map(id=>id?[id]:[]);}
    function budget(){
      const result=checked?.result||{},estimate=result.estimated,available=result.available??details.available;
      const known=Number.isSafeInteger(estimate),difference=known?available-estimate:null;
      const status=checking?'Đang tính nhu cầu, cửa hàng và quy cách gói mua…':message||(!checked?'Chọn món rồi bấm Kiểm tra phương án.':
        checked.status==='feasible'?'Trong hạn mức — còn dư '+money(difference)+'.':reasons[checked.reason||result.reason]||
        (checked.status==='insufficient_data'?'Chưa đủ dữ liệu để xác minh.':checked.status==='incomplete'?'Quá trình tính chưa hoàn tất. Hãy kiểm tra lại.':'Chưa xác minh được phương án đã chọn.'));
      return `<section class="replacement-budget ${known&&difference<0?'is-over':''}" aria-live="polite"><p>${details.hasFridge?'Dự chi cả đợt':'Dự chi hôm nay'}: <strong class="number" data-replacement-estimate>${money(estimate)}</strong> / Hạn mức: <span class="number" data-replacement-limit>${money(available)}</span></p>
        ${known&&difference<0?`<p class="form-error">Vượt hạn mức <strong class="number">${money(-difference)}</strong>. Hãy điều chỉnh món đã chọn.</p>`:''}
        <p data-replacement-status>${esc(status)}</p></section>`;
    }
    function render(){
      if(!current()||!details)return;
      const focused=root.document.activeElement,focusSlot=focused?.dataset?.replacementSlot,focusDish=focused?.value,focusGroup=focused?.dataset?.replacementGroup,focusIngredient=focused?.dataset?.replacementIngredient,focusDay=focused?.dataset?.replacementDay;
      const choices=ingredientsForGroup(),chosen=choices.find(item=>String(item.id)===String(ingredient));
      const labels=A.getMealLabels(details.meals),pool=details.dishes.filter(d=>d.groups.includes(group)&&(!hasIngredients()||chosen?.dishIds.includes(d.id)));
      dialog.querySelector('#replacement-title').textContent='Đổi món ngày '+day;
      dialog.querySelector('[data-replacement-days]').innerHTML=Object.keys(menus).map(value=>{
        const locked=details.lockedDays.includes(Number(value)),changed=JSON.stringify(menus[value])!==JSON.stringify(details.dailyMenus[value]);
        return `<button type="button" class="btn small" data-replacement-day="${value}" aria-pressed="${Number(value)===day}" ${locked||saving?'disabled':''}>Ngày ${value}${locked?' · Đã khóa':changed?' · Đã chỉnh':''}</button>`;
      }).join('');
      body.innerHTML=`<p>${details.hasFridge?'Tính lại giỏ mua cả đợt':'Chỉ tính giỏ mua của ngày này'} · Ngày ${details.cycleStart}${details.cycleEnd!==details.cycleStart?'–'+details.cycleEnd:''} · ${details.hasVehicle?'Có phương tiện':'Đi bộ'}.</p>
        <p class="hint">${details.hasFridge?'Bạn có thể chuyển ngày để chỉnh nhiều ngày trong đợt. ':''}Chọn món xong, kiểm tra phương án rồi cập nhật bản nháp. Nút lưu phương án bên ngoài mới lưu chính thức.</p>
        ${(root.Demo?.metadata?.simulatedPrices||root.SetupService?.metadata?.simulatedPrices)?'<p class="caption" data-simulated-prices>Giá và quy cách bán là dữ liệu giả lập dùng cho đồ án.</p>':''}
        <section class="replacement-picker" aria-labelledby="replacement-group-title"><h3 id="replacement-group-title">${hasIngredients()?'1. Nhóm nguyên liệu':'Nguyên liệu chính'}</h3><div class="replacement-groups" role="group" aria-label="Nhóm nguyên liệu">${details.groups.map(g=>`<button type="button" class="btn" data-replacement-group="${esc(g.key)}" aria-pressed="${g.key===group}" ${saving?'disabled':''}>${esc(g.name)}</button>`).join('')}</div></section>
        ${hasIngredients()?`<section class="replacement-picker replacement-ingredient-picker" aria-labelledby="replacement-ingredient-title"><h3 id="replacement-ingredient-title">2. Nguyên liệu cụ thể</h3><p class="caption">Chọn một loại dùng chung cho các bữa trong ngày, rồi chọn món cho từng bữa.</p><div class="replacement-ingredients" role="group" aria-label="Nguyên liệu chính cụ thể">${choices.map(item=>`<button type="button" class="btn" data-replacement-ingredient="${esc(item.id)}" aria-pressed="${String(item.id)===String(ingredient)}" ${saving?'disabled':''}>${esc(item.name)}</button>`).join('')||'<p>Nhóm này chưa có nguyên liệu phù hợp với bản nháp.</p>'}</div></section>`:''}
        ${pool.length?labels.map((label,slot)=>`<fieldset ${saving?'disabled':''}><legend>${esc(label)}</legend><div class="replacement-dishes">${pool.map(d=>{
          const img=typeof d?.image==='string'?d.image.trim():'',validImg=img&&!/[\\/]/.test(img)&&img!=='.'&&img!=='..';
          return `<label class="replacement-dish ${selected[slot]===d.id?'is-selected':''}"><input type="radio" name="replacement-slot-${slot}" data-replacement-slot="${slot}" value="${d.id}" ${selected[slot]===d.id?'checked':''}>${validImg?`<img src="assets/images/${esc(encodeURIComponent(img))}" alt="Ảnh minh họa món ${esc(d.name)}" loading="lazy" decoding="async">`:''}<span>${esc(d.name)}</span></label>`;
        }).join('')}</div></fieldset>`).join(''):`<p class="hint" data-replacement-empty>${hasIngredients()&&!chosen?'Chọn nguyên liệu cụ thể để xem các món cho từng bữa.':'Không có món phù hợp với điều kiện của bản nháp.'}</p>`}
        ${budget()}<p class="form-error" data-replacement-error role="alert"></p>
        ${!complete()?'<p class="hint warn">Hãy chọn đủ món cho các bữa của mọi ngày đang chỉnh trước khi kiểm tra.</p>':''}
        <div class="actions"><button type="button" class="btn ${verified()?'':'primary'}" data-replacement-check ${saving||starting||checking||!complete()||blocked?'disabled':''}>${starting?'Đang gửi yêu cầu…':checking?'Đang kiểm tra…':'Kiểm tra phương án'}</button>
        <button type="button" class="btn ${verified()?'primary':''}" data-replacement-stage ${verified()?'':'disabled'}>${saving?'Đang cập nhật…':'Cập nhật bản nháp'}</button></div>
        ${blocked&&!controller?'<button type="button" class="btn" data-replacement-recover>Kiểm tra biên nhận lưu</button>':''}
        ${checked?.result?.lines?.length?`<details><summary>Xem giỏ mua đã tính</summary>${root.SuggestionUI.tables({...checked.result,dailyMenus:{}})}</details>`:''}`;
      if(focusSlot!==undefined)body.querySelector(`[data-replacement-slot="${Number(focusSlot)}"][value="${Number(focusDish)}"]`)?.focus({preventScroll:true});
      else if(focusGroup)Array.from(body.querySelectorAll('[data-replacement-group]')).find(b=>b.dataset.replacementGroup===focusGroup)?.focus({preventScroll:true});
      else if(focusIngredient)Array.from(body.querySelectorAll('[data-replacement-ingredient]')).find(b=>b.dataset.replacementIngredient===focusIngredient)?.focus({preventScroll:true});
      else if(focusDay)dialog.querySelector(`[data-replacement-day="${Number(focusDay)}"]`)?.focus({preventScroll:true});
      dialog.querySelector('[data-replacement-close]').disabled=saving;
    }
    function stop(job){if(pending(job))cancellation=Promise.allSettled([cancellation,S.cancel(job.jobId,job.revision)]);return cancellation;}
    function invalidate(){sequence++;monitor?.pause();stop(checked);checking=false;checked=null;checkedKey=null;message='';}
    function receive(job,signature){
      if(!current()||key()!==signature)return;
      checked=job;checkedKey=signature;checking=pending(job);message='';render();
    }
    async function check(){
      if(starting||checking||saving||blocked||!complete())return;
      if(!sameDraft()){message='Dữ liệu hoặc thiết lập đã thay đổi. Hãy đóng hộp này và mở lại từ bản nháp mới.';checked=null;render();return;}
      invalidate();const started=++sequence,signature=key();starting=true;checking=true;render();
      const fixedMenus=clone(menus);
      try{
        await cancellation;if(!sameDraft()||sequence!==started||key()!==signature){checking=false;return;}
        const job=await S.start(S.makeStartRequest({...clone(details.request),fixedMenus}));
        if(!current()||sequence!==started||key()!==signature){await stop(job);return;}
        receive(job,signature);monitor?.dispose();
        monitor=S.createMonitor({isCurrent:()=>current()&&sequence===started&&key()===signature,
          onJob:next=>receive(next,signature),onError:error=>{checking=false;checked=null;message=error.message;render();}});
        if(pending(job))monitor.follow(job.jobId);
      }catch(error){if(current()&&sequence===started){checking=false;checked=null;message=error.message;}}
      finally{starting=false;render();}
    }
    async function stage(){
      if(!verified()){if(!sameDraft()){checked=null;message='Dữ liệu hoặc thiết lập đã thay đổi. Hãy đóng hộp này và mở lại từ bản nháp mới.';render();}return;}
      const accepted=checked;saving=true;render();
      try{
        if(controller){controller.stageReplacement(accepted);A.toast('Đã cập nhật bản nháp. Bạn có thể đổi ngày khác rồi lưu phương án sau.');}
        else{
          dialog.close();cleanup();
          await root.SuggestionUI.openCycle({recoverJobId:accepted.jobId});
          A.toast('Bản nháp đã được kiểm tra. Bạn có thể đổi ngày khác trước khi chấp nhận và lưu.');
        }
        if(current()){dialog.close();cleanup();}
      }catch(error){if(current()){blocked=Boolean(error.unknownCommit||flow?.blocked);message=error.message;
        if(blocked)message+=' Hãy đóng hộp này và kiểm tra biên nhận lưu trước thao tác mới.';
        if(error.status===409)checked=null;
      }}finally{saving=false;render();}
    }
    dialog.onclick=event=>{
      if(event.target.closest('[data-replacement-close]')){session.close();return;}
      const groupButton=event.target.closest('[data-replacement-group]');
      if(groupButton&&!saving&&!groupButton.disabled){if(group===groupButton.dataset.replacementGroup)return;group=groupButton.dataset.replacementGroup;groupsByDay[String(day)]=group;ingredient=null;ingredientsByDay[String(day)]=null;invalidate();selected=Array(details.meals).fill(null);writeDay();render();return;}
      const ingredientButton=event.target.closest('[data-replacement-ingredient]');
      if(ingredientButton&&!saving&&!ingredientButton.disabled){
        const next=ingredientsForGroup().find(item=>String(item.id)===ingredientButton.dataset.replacementIngredient);
        if(!next||String(ingredient)===String(next.id))return;
        ingredient=next.id;ingredientsByDay[String(day)]=String(ingredient);invalidate();selected=Array(details.meals).fill(null);writeDay();render();return;
      }
      const dayButton=event.target.closest('[data-replacement-day]');
      if(dayButton&&!saving&&!dayButton.disabled){day=Number(dayButton.dataset.replacementDay);readDay();render();dialog.scrollTop=0;return;}
      if(event.target.closest('[data-replacement-recover]')){const jobId=checked?.jobId;session.close();void root.SuggestionUI.openCycle({recoverJobId:jobId});return;}
      if(event.target.closest('[data-replacement-check]'))void check();
      if(event.target.closest('[data-replacement-stage]'))void stage();
    };
    dialog.onchange=event=>{const input=event.target.closest('[data-replacement-slot]');if(!input||saving)return;
      invalidate();selected[Number(input.dataset.replacementSlot)]=Number(input.value);writeDay();render();};
    try{
      details=await S.replacementContext({version,day,...(source?{sourceJobId:source.jobId}:{})},{signal:requestAbort.signal});
      if(!current())return;
      menus=clone(details.dailyMenus);readDay();
      if(!controller)flow=S.createApplyFlow({accountId:String(owner),isCurrent:current});
      blocked=Boolean(flow?.blocked);if(blocked)message='Có lần lưu chưa xác nhận. Hãy kiểm tra biên nhận trong luồng đề xuất.';
      render();
    }catch(error){if(current())body.textContent=error.message;}
    return dialog;
  }
  root.DishReplacement={open};
  root.document.addEventListener('click',event=>{const button=event.target.closest('[data-replace-saved-day]');if(button)void open(Number(button.dataset.replaceSavedDay));});
})(window);

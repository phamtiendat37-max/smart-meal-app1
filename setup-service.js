/* Vi's planning model. The API supplies catalog data and persists the result. */
(function(){
  'use strict';
  let catalog={ingredients:{},dishes:[],stores:[]},ready=false,pending=null;
  const P=window.SetupService={
    get ingredients(){return catalog.ingredients;},get dishes(){return catalog.dishes;},
    get metadata(){return catalog.metadata||{};},
    get ready(){return ready;},
    async prepare(force=false){
      if(ready&&!force)return;
      if(!pending)pending=AppApi.request('/api/catalog/base').then(data=>{catalog=data;ready=true;}).finally(()=>pending=null);
      await pending;
    },
    dish:id=>catalog.dishes.find(d=>d.id===Number(id)),
    slots:s=>s.mealSlots||Array.from({length:s.meals||3},(_,i)=>i),
    ensureDayMenu:(s,day)=>s.dailyMenus[day]||Array.from({length:s.meals},()=>[]),
    hasFoodGroup:(d,g)=>Object.keys(d.needs).some(k=>P.ingredientGroups(catalog.ingredients[k]).includes(g)),
    summary:s=>{const spent=(s.logs||[]).reduce((n,l)=>n+l.actual,0),daysLeft=s.days-s.day+1;
      return {spent,remaining:s.budget-spent,daysLeft,allowance:daysLeft>0?Math.floor((s.budget-spent)/daysLeft):0};},
    newPlan(budget,days,meals,nutrition,preferences){
      if(!Number.isSafeInteger(budget)||!Number.isSafeInteger(days)||days<1||days>365||budget<1||budget>100000000||![2,3].includes(meals))
        throw Error('Nhập ngân sách là số nguyên từ 1–100.000.000đ, thời gian từ 1–365 ngày và 2 hoặc 3 bữa/ngày.');
      return {budget,days,meals,nutrition,preferences:(preferences||[]).includes('Ăn chay')?['Ăn chay']:[],day:1,logs:[],fridge:[],hasFridge:true,dailyMenus:{},favorites:[],
        confirmed:false,checkedOut:false,consumed:false,completed:false,confirmedDays:[],consumedDays:[],
        allergies:[],excluded:[],mealSlots:Array.from({length:meals},(_,i)=>i),hasVehicle:true};
    },
    async save(s,mode,version,options){return (await P.sendSave(P.makeSaveRequest(s,mode,version,options))).state;},
    saveDay:(s,day,menus)=>window.SuggestionUI?.isExact(s)?window.SuggestionUI.editMenu('replace_day_menu',{day,menus}):AppApi.request('/api/commands','POST',{
      version:s.version,action:'replace_day_menu',payload:{day,menus}}),
    accountCatalog:()=>AppApi.request('/api/catalog')
  };
  const error=(code,message,extra={})=>Object.assign(Error(message),{code},extra);
  const clone=value=>JSON.parse(JSON.stringify(value));
  const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
  const setValues=values=>[...new Set(Array.from(values||[],value=>String(value)))].sort();
  P.projectForm=value=>({budget:Number(value.budget),days:Number(value.days),meals:Number(value.meals),nutritionLevel:Number(value.nutritionLevel||0),
    hasVehicle:value.hasVehicle!==false,
    preferences:(value.preferences||[]).includes('Ăn chay')?['Ăn chay']:[],favoriteNames:setValues(value.favoriteNames),allergies:setValues(value.allergies),
    allergyNotes:setValues(value.allergyNotes),hasFridge:value.hasFridge!==false,
    fridge:(value.fridge||[]).map(row=>({key:String(row.key||''),qty:String(row.qty),life:Number(row.life),
      ...(!row.qtyEdited&&row.qtyExact?{qtyExact:String(row.qtyExact)}:{}),...(!row.qtyEdited&&row.id?{id:String(row.id)}:{})}))
      .sort((a,b)=>a.key.localeCompare(b.key)||a.life-b.life||a.qty.localeCompare(b.qty))});
  P.choosePlanIntent=(mode,hasPlan,baseline,current,requiresMenuReview=false)=>mode==='edit'&&hasPlan&&!requiresMenuReview&&JSON.stringify(baseline)===JSON.stringify(current)?'unchanged':'apply';
  P.newOperationId=()=>window.crypto.randomUUID();
  P.makeSaveRequest=(s,mode,version,options={})=>{
    const planIntent=options.planIntent||'apply';
    if(!options.location)throw error('LOCATION_REQUIRED','Hãy hoàn tất nơi ở trước khi lưu kế hoạch.');
    if(!['new','edit'].includes(mode)||!['apply','unchanged'].includes(planIntent))throw error('REQUEST_INVALID','Cách lưu kế hoạch không hợp lệ.');
    const payload={operationId:options.operationId||P.newOperationId(),mode,planIntent,location:clone(options.location)};
    if(planIntent==='unchanged'){
      if(mode!=='edit'||!s.hasPlan||!s.planId)throw error('PLAN_INVALID','Không có kế hoạch hiện tại để cập nhật nơi ở.');
      payload.planId=options.planId||s.planId;
    }else{
      if(!options.proposalId||!Number.isSafeInteger(options.proposalRevision))throw error('SUGGESTION_REQUIRED','Hãy tìm và chấp nhận phương án đã được xác minh trước khi lưu.');
      Object.assign(payload,{proposalId:options.proposalId,proposalRevision:options.proposalRevision});
      if(mode==='edit')payload.planId=options.planId||s.planId;
    }
    return freeze(clone({version,action:'setup_plan',payload}));
  };
  const validSave=(result,operationId)=>result&&result.state&&Number.isInteger(result.state.version)&&result.receipt&&
    result.receipt.operationId===operationId&&Number.isInteger(result.receipt.appliedVersion)&&typeof result.receipt.planId==='string';
  P.sendSave=async(request,options={})=>{
    const result=await AppApi.request('/api/commands','POST',request,{...options,commitSensitive:true});
    if(!validSave(result,request.payload.operationId))throw error('INVALID_RESPONSE','Chưa xác nhận được kết quả lưu. Hãy kiểm tra biên nhận.',{unknownCommit:true});
    return result;
  };
  P.createSaveFlow=options=>{
    const recovery=options.recovery||window.LocationForm.recovery,accountId=options.accountId;
    const initialMarkers=recovery.list(accountId),expired=()=>Boolean(recovery.requiresReview?.(accountId));
    let disposed=false,phase=expired()?'review':initialMarkers.length?'unknown':'idle',original=null,saveAbort=null,reviewedState=null,lastError=null;
    const current=()=>!disposed&&(!options.isCurrent||options.isCurrent());
    const check=()=>{if(!current())throw error('SAVE_CONTEXT_CHANGED','Phiên hoặc biểu mẫu đã thay đổi.',{unknownCommit:true});};
    const syncExpiry=()=>{if(!disposed&&expired()&&!['sending','blocked','review'].includes(phase)){phase='review';reviewedState=null;lastError=error('RECOVERY_EXPIRED','Mã phục hồi đã hết hạn. Hãy tải trạng thái và rà soát trước thao tác mới.');}};
    const changed=()=>{if(current()&&options.onChange)options.onChange({phase,blocked:phase!=='idle',error:lastError});};
    const flow={
      get phase(){syncExpiry();return phase;},get blocked(){syncExpiry();return phase!=='idle';},get error(){return lastError;},
      async send(request){
        check();syncExpiry();if(phase!=='idle')throw error('SAVE_REVIEW_REQUIRED','Hãy kiểm tra kết quả hoặc rà soát trạng thái trước lần lưu mới.');
        recovery.remember(accountId,request.payload.operationId);original=request;phase='sending';lastError=null;changed();
        saveAbort=new AbortController();
        try{
          const result=await P.sendSave(request,{signal:saveAbort.signal});check();
          recovery.remove(accountId,request.payload.operationId);original=null;
          const pending=recovery.list(accountId);phase=expired()?'review':pending.length?'unknown':'idle';changed();return result;
        }catch(problem){
          if(!current())throw problem;
          lastError=problem;
          if(problem.unknownCommit)phase='unknown';
          else if(problem.status===409){phase=problem.code==='STORAGE_RECONCILIATION_REQUIRED'?'blocked':'conflict';if(problem.code!=='OPERATION_CONFLICT'&&phase!=='blocked')recovery.remove(accountId,request.payload.operationId);}
          else{recovery.remove(accountId,request.payload.operationId);original=null;phase='idle';}
          changed();throw problem;
        }finally{saveAbort=null;}
      },
      async recover(){
        check();syncExpiry();let latest=null,unresolved=false;
        const markers=recovery.list(accountId);
        if(!markers.length){
          if(phase==='blocked')return {status:'unknown'};
          phase='review';changed();return {status:'review',state:await flow.reviewState()};
        }
        for(const marker of markers.slice(0,10)){
          let result;
          try{result=await AppApi.request((options.receiptPath||'/api/location/saves/')+encodeURIComponent(marker.operationId));check();}
          catch(problem){if(current()){lastError=problem;phase=problem.code==='STORAGE_RECONCILIATION_REQUIRED'?'blocked':'unknown';changed();}throw problem;}
          if(result?.status==='committed'&&validSave(result,marker.operationId)){
            recovery.remove(accountId,marker.operationId);if(original?.payload.operationId===marker.operationId)original=null;
            if(!latest||result.state.version>=latest.state.version)latest=result;
          }else unresolved=true;
        }
        const pending=recovery.list(accountId);phase=expired()?'review':unresolved||pending.length?'unknown':'idle';lastError=null;changed();
        if(phase==='review')return {status:'review',state:await flow.reviewState()};
        return latest?{...latest,status:phase==='idle'?'committed':'unknown'}:{status:'unknown'};
      },
      async reviewState(){check();const result=await AppApi.request('/api/state');check();reviewedState=result;return result;},
      acceptReview(){
        check();syncExpiry();if(phase==='blocked')throw error('STORAGE_RECONCILIATION_REQUIRED','Cần đối chiếu dữ liệu phía máy chủ trước khi lưu tiếp.');
        if(!reviewedState)throw error('SAVE_REVIEW_REQUIRED','Hãy tải trạng thái và rà soát trước.');
        recovery.list(accountId).forEach(marker=>recovery.remove(accountId,marker.operationId));recovery.acknowledgeReview?.(accountId);original=null;phase='idle';lastError=null;changed();return reviewedState;
      },
      requireReview(problem){if(current()){if(!['blocked','unknown','sending'].includes(phase)){phase='conflict';lastError=problem||error('STATE_CONFLICT','Dữ liệu đã thay đổi. Hãy rà soát trước khi lưu.');}changed();}},
      dispose(){disposed=true;original=null;reviewedState=null;if(saveAbort)saveAbort.abort();saveAbort=null;}
    };
    return flow;
  };
  const normalize=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  P.ingredientGroups=info=>[info?.foodGroup,...(info?.allergenGroups||[])].filter(Boolean);
  P.allowed=(dish,s)=>{
    if(!dish)return false;
    const selected=(s.allergies||[]).map(String),proteins=new Set(['egg','chicken','pork','beef','shrimp','fish','seafood','tofu','poultry']);
    const groups=new Set(selected.map(k=>P.ingredients[k]?.foodGroup).filter(g=>proteins.has(g)));
    const allergyIds=new Set([...selected,...Object.entries(P.ingredients)
      .filter(([,ingredient])=>P.ingredientGroups(ingredient).some(group=>groups.has(group))).map(([key])=>key)]);
    const rows=dish.recipeIngredients||[];
    const mainIds=rows.filter(row=>row.role==='main').map(row=>String(row.ingredientId));
    const checkIds=mainIds.length?mainIds:Object.keys(dish.needs||{});
    if(checkIds.some(k=>allergyIds.has(String(k))))return false;
    if((s.preferences||[]).includes('Ăn chay')&&dish.vegetarian?.allowed!==true)return false;
    return true;
  };
  P.getMainIngredient=d=>{
    if(P.metadata.mainIngredientPolicy==='specific-v1'){
      const ids=d.mainIngredientIds||(d.recipeIngredients||[]).filter(row=>row.role==='main').map(row=>row.ingredientId);
      return ids.length?'ingredient:'+String(ids[0]):'other';
    }
    return ['beef','chicken','pork','shrimp','fish','seafood','tofu','egg','vegetable'].find(g=>P.hasFoodGroup(d,g))||'other';
  };
  const rotationGroup=d=>{
    const main=P.getMainIngredient(d);
    if(P.metadata.mainIngredientPolicy!=='specific-v1'||P.metadata.rotationMode==='ingredient')return main;
    const key=main.startsWith('ingredient:')?main.slice(11):null;
    return P.ingredients[key]?.parentGroup||P.ingredients[key]?.foodGroup||main;
  };
  P.stockMatch=(s,d)=>{
    let score=0,boost=0;const have=[],missing=[],keys=Object.keys(d.needs);
    for(const k of keys){
      const qty=s.fridge.filter(l=>l.key===k&&l.expiry>=s.day).reduce((n,l)=>n+l.qty,0),need=d.needs[k];
      if(qty>0){have.push({key:k,qty:Math.min(qty,need)});score+=Math.min(qty,need)/need;
        boost+=s.fridge.some(l=>l.key===k&&l.expiry>=s.day&&l.expiry<=s.day+1)?3:.8;}
      if(qty<need)missing.push({key:k,qty:need-qty});
    }
    return {have,missing,score:(keys.length?score/keys.length:0)+boost};
  };
  P.candidates=(s,slot,query='',stockOnly=false,targetDay,allowSide=false)=>{
    const day=targetDay||s.day,previous=new Set((s.dailyMenus[day-1]||[]).flat());
    (s.logs||[]).filter(l=>l.day===day-1).forEach(l=>(l.dishIds||[]).forEach(id=>previous.add(id)));
    const recent=new Set();
    for(let d=Math.max(1,day-2);d<day;d++)for(const id of (s.dailyMenus[d]||[]).flat()){
      const dish=P.dish(id);if(dish)recent.add(rotationGroup(dish));
    }
    const terms=normalize(query).trim().split(/\s+/);
    return P.dishes.filter(d=>{
      if(!P.allowed(d,s)||previous.has(d.id))return false;
      // Existing SQLite dishes are not tied to a meal. Honor classification if supplied.
      if(d.meal&&slot===0&&d.meal!=='Bữa sáng')return false;
      if(d.meal&&slot!==0&&d.meal==='Bữa sáng')return false;
      if(!allowSide&&d.meal==='Món phụ')return false;
      if(stockOnly&&!P.stockMatch(s,d).have.length)return false;
      return !query||terms.every(t=>normalize(d.name+' '+Object.keys(d.needs).map(k=>P.ingredients[k]?.name||'').join(' ')).includes(t));
    }).sort((a,b)=>{
      const aRecent=recent.has(rotationGroup(a)),bRecent=recent.has(rotationGroup(b));
      if(aRecent!==bRecent)return aRecent?1:-1;
      const stock=P.stockMatch(s,b).score-P.stockMatch(s,a).score;if(Math.abs(stock)>.05)return stock;
      return a.cost-b.cost;
    });
  };
  P.suggestMenu=(s,day=s.day)=>{
    if((s.checkedOut||s.consumed)&&day===s.day)return s.dailyMenus[day];
    if(P.metadata.mainIngredientPolicy==='specific-v1'){
      const slots=P.slots(s),pools=slots.map(slot=>P.candidates(s,slot,'',false,day));
      for(const first of pools[0]||[]){
        const main=P.getMainIngredient(first),used=new Set(),result=[];
        for(const [index,slot] of slots.entries()){
          const dish=pools[index].find(item=>!used.has(item.id)&&P.getMainIngredient(item)===main);
          if(!dish)break;
          used.add(dish.id);result[slot]=[dish.id];
        }
        if(result.filter(Boolean).length===slots.length){s.dailyMenus[day]=result;return result;}
      }
      s.dailyMenus[day]=slots.map(()=>[]);return s.dailyMenus[day];
    }
    const used=new Set(),result=[],generous=Math.floor(s.budget/s.days)>=60000;
    for(const slot of P.slots(s)){
      const main=P.candidates(s,slot,'',false,day).find(d=>!used.has(d.id));
      result[slot]=[];
      if(!main)continue;
      used.add(main.id);result[slot].push(main.id);
      if(generous&&slot>0){
        const side=P.dishes.filter(d=>(d.meal==='Món phụ'||['canh','rau'].includes(d.category))&&P.allowed(d,s)&&!used.has(d.id)&&P.getMainIngredient(d)!==P.getMainIngredient(main))
          .sort((a,b)=>P.stockMatch(s,b).score-P.stockMatch(s,a).score)[0];
        if(side){result[slot].push(side.id);used.add(side.id);}
      }
    }
    s.dailyMenus[day]=result;
    return result;
  };
  P.generateMultiDayPlan=s=>{
    if(window.SuggestionUI?.isExact(s))throw error('SUGGESTION_REQUIRED','Thực đơn mới phải được máy chủ xác minh theo cửa hàng trước khi chấp nhận.');
    for(let day=1;day<=s.days;day++)P.suggestMenu(s,day);
    s.selected=P.slots(s).map(slot=>s.dailyMenus[s.day]?.[slot]?.[0]||'');
  };
})();

/* API đề xuất chạy nền. Phản hồi job luôn tách khỏi trạng thái kế hoạch. */
(function(root){
  'use strict';
  const statuses=new Set(['starting','running','feasible','infeasible','insufficient_data','incomplete','cancelled','applied']);
  const scopes=new Set(['cycle_menu_search','fixed_menu_basket_search','candidate_pack_vector']);
  const intents=new Set(['setup-new','setup-edit','cycle-auto','cycle-fixed']);
  const object=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
  const problem=(code,message,extra={})=>Object.assign(Error(message),{code},extra);
  const invalid=extra=>problem('INVALID_RESPONSE','Máy chủ trả kết quả đề xuất không hợp lệ.',extra);
  const clone=value=>JSON.parse(JSON.stringify(value));
  const freeze=value=>{if(object(value)||Array.isArray(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
  const identifier=value=>typeof value==='string'&&value.length>0&&value.length<=128;
  const integer=value=>Number.isSafeInteger(value)&&value>=0;
  const options=value=>value?.signal?{signal:value.signal}:{};
  function api(path,method,body,opts){
    if(!root.AppApi?.request)throw problem('SUGGESTION_UNAVAILABLE','Chưa kết nối được dịch vụ đề xuất.');
    return root.AppApi.request(path,method,body,opts);
  }
  function checkedJob(value){
    if(!object(value)||!identifier(value.jobId)||!integer(value.revision)||!statuses.has(value.status)||!scopes.has(value.proofScope))throw invalid();
    return value;
  }
  function pathFor(jobId){
    if(!identifier(jobId))throw problem('REQUEST_INVALID','Mã lần tìm không hợp lệ.');
    return '/api/suggestions/'+encodeURIComponent(jobId);
  }
  const S=root.SuggestionService={
    newRequestId(){return root.crypto.randomUUID();},
    makeStartRequest(value){
      if(!object(value)||!integer(value.version)||!intents.has(value.intent))throw problem('REQUEST_INVALID','Yêu cầu tìm phương án không hợp lệ.');
      if(value.targetCycleStart!==undefined&&(!integer(value.targetCycleStart)||value.targetCycleStart<1||!['cycle-auto','cycle-fixed'].includes(value.intent)))throw problem('REQUEST_INVALID','Đợt cần đề xuất không hợp lệ.');
      const request=clone(value);
      request.clientRequestId=request.clientRequestId||S.newRequestId();
      if(!identifier(request.clientRequestId))throw problem('REQUEST_INVALID','Mã yêu cầu không hợp lệ.');
      return freeze(request);
    },
    async start(request,opts={}){
      if(!object(request)||!identifier(request.clientRequestId))throw problem('REQUEST_INVALID','Hãy tạo định danh ổn định trước khi tìm.');
      return checkedJob(await api('/api/suggestions','POST',request,options(opts)));
    },
    async list(opts={}){
      const result=await api('/api/suggestions','GET',undefined,options(opts));
      const rows=Array.isArray(result)?result:result?.jobs;
      if(!Array.isArray(rows))throw invalid();
      return rows.map(checkedJob);
    },
    async get(jobId,opts={}){return checkedJob(await api(pathFor(jobId),'GET',undefined,options(opts)));},
    async replacementContext(request,opts={}){
      const value=await api('/api/suggestions/replacement-context','POST',request,options(opts));
      if(!object(value)||!integer(value.version)||!integer(value.available)||!Array.isArray(value.groups)||
        !Array.isArray(value.dishes)||!object(value.dailyMenus)||!object(value.request)||![2,3].includes(value.meals))throw invalid();
      return value;
    },
    async cancel(jobId,expectedRevision,opts={}){
      if(!integer(expectedRevision))throw problem('REQUEST_INVALID','Phiên bản lần tìm không hợp lệ.');
      return checkedJob(await api(pathFor(jobId)+'/cancel','POST',{expectedRevision},options(opts)));
    },
    async receipt(operationId,opts={}){
      if(!identifier(operationId))throw problem('REQUEST_INVALID','Mã biên nhận không hợp lệ.');
      const result=await api('/api/suggestions/saves/'+encodeURIComponent(operationId),'GET',undefined,options(opts));
      if(!object(result))throw invalid();
      return result;
    },
    makeApplyRequest(value){
      if(!object(value)||!integer(value.version)||!identifier(value.proposalId)||!integer(value.proposalRevision)||!object(value.location))
        throw problem('REQUEST_INVALID','Hãy chọn đề xuất và hoàn tất nơi ở trước khi chấp nhận.');
      const operationId=value.operationId||S.newRequestId();
      if(!identifier(operationId))throw problem('REQUEST_INVALID','Mã lần lưu không hợp lệ.');
      const payload={operationId,proposalId:value.proposalId,proposalRevision:value.proposalRevision,location:clone(value.location)};
      let action;
      if(value.mode){
        if(!['new','edit'].includes(value.mode))throw problem('REQUEST_INVALID','Cách lưu kế hoạch không hợp lệ.');
        action='setup_plan';payload.mode=value.mode;payload.planIntent='apply';
        if(value.mode==='edit'){
          if(!identifier(value.planId))throw problem('REQUEST_INVALID','Kế hoạch cần cập nhật không hợp lệ.');
          payload.planId=value.planId;
        }
      }else{
        if(!identifier(value.planId))throw problem('REQUEST_INVALID','Kế hoạch cần cập nhật không hợp lệ.');
        action='apply_cycle_suggestion';payload.planId=value.planId;
      }
      return freeze({version:value.version,action,payload});
    },
    async sendApply(request,opts={}){
      const operationId=request?.payload?.operationId;
      if(!identifier(operationId)||!['setup_plan','apply_cycle_suggestion'].includes(request.action))throw problem('REQUEST_INVALID','Yêu cầu áp dụng không hợp lệ.');
      const result=await api('/api/commands','POST',request,{...options(opts),commitSensitive:true});
      if(!object(result)||!object(result.state)||!integer(result.state.version)||!object(result.receipt)||
        result.receipt.operationId!==operationId||!identifier(result.receipt.planId)||!integer(result.receipt.appliedVersion))
        throw invalid({unknownCommit:true});
      return result;
    },
    createApplyFlow(opts={}){
      if(!root.SetupService?.createSaveFlow)throw problem('SUGGESTION_UNAVAILABLE','Chưa tải được luồng phục hồi lần lưu.');
      const flow=root.SetupService.createSaveFlow({...opts,receiptPath:'/api/suggestions/saves/'}),send=flow.send;
      flow.send=async request=>{if(root.UI?.busy)throw problem('REQUEST_BUSY','Đang lưu thay đổi khác. Hãy đợi một chút.');
        if(root.UI)root.UI.busy=true;try{return await send(request);}finally{if(root.UI)root.UI.busy=false;}};
      return flow;
    },
    createMonitor(opts={}){
      const owner=root.UI?.account?.id;let disposed=false,active=false,target=null,timer=null,revision=0,abort=null;
      const current=()=>!disposed&&root.UI?.account?.id===owner&&(!opts.isCurrent||opts.isCurrent());
      const clear=()=>{if(timer!==null)root.clearTimeout(timer);timer=null;};
      const schedule=()=>{clear();if(active&&current())timer=root.setTimeout(()=>{timer=null;void monitor.refresh().catch(()=>{});},1000);};
      const monitor={
        follow(jobId){monitor.pause();if(!current())return;target=jobId;active=true;schedule();},
        async refresh(jobId=target){
          if(!current()||!jobId)return;target=jobId;active=true;clear();abort?.abort();abort=new AbortController();const started=++revision;
          try{const result=await S.get(jobId,{signal:abort.signal});if(!current()||revision!==started||target!==jobId)return;
            active=['starting','running'].includes(result.status);opts.onJob?.(result);return result;
          }catch(error){if(current()&&revision===started){if([404,410].includes(error.status))active=false;opts.onError?.(error);}throw error;}
          finally{if(current()&&revision===started)schedule();}
        },
        pause(){revision++;active=false;clear();abort?.abort();abort=null;},
        dispose(){monitor.pause();disposed=true;}
      };return monitor;
    }
  };
})(typeof window==='object'?window:globalThis);

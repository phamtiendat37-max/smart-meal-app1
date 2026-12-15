'use strict';
(function(){
  let context=null,generation=0,invalidated=false;
  const changedMessage='Phiên đăng nhập đã thay đổi. Đang tải lại tài khoản hiện tại.';
  function invalidate(login=false){
    if(invalidated)return;
    invalidated=true;generation++;context=null;
    const ui=window.UI;
    ui?.setupExtra?.dispose();
    if(ui){ui.loaded=false;ui.account=null;if(ui.state)ui.state.location=null;}
    if(login)location.replace('login.html');
    else if(location.pathname.endsWith('/dashboard.html')&&typeof location.reload==='function')location.reload();
    else location.replace('dashboard.html'+(location.hash||''));
  }
  window.BepAuthEvents?.subscribe(()=>invalidate());
  window.AppApi={
    async request(path,method='GET',body,options={}){
      const sensitive=Boolean(options.commitSensitive)&&!['GET','HEAD'].includes(method.toUpperCase());
      const problem=(message,details={})=>Object.assign(Error(message),details,sensitive&&details.ambiguous?{unknownCommit:true}:{});
      const sessionProblem=(ambiguous=false)=>problem(changedMessage,{code:'SESSION_CONTEXT_CHANGED',status:409,ambiguous});
      if(invalidated)throw sessionProblem();
      const expected=context,started=generation;
      if(expected&&window.UI?.account?.id!=null&&String(window.UI.account.id)!==expected.accountId){invalidate();throw sessionProblem();}
      const headers={'Content-Type':'application/json','X-Bep-Request':'1',...(expected?{'X-Bep-Account':expected.accountId,'X-Bep-Session-Context':expected.sessionContext}:{})};
      let response;
      try{response=await fetch(path,{method,credentials:'same-origin',headers,...(body!==undefined?{body:JSON.stringify(body)}:{}),...(options.signal?{signal:options.signal}:{})});}
      catch(err){
        if(options.signal?.aborted||err?.name==='AbortError')throw problem('Yêu cầu đã được hủy.',{code:'REQUEST_ABORTED',ambiguous:false});
        throw problem(sensitive?'Chưa xác nhận được kết quả lưu. Hãy kiểm tra kết quả trước thao tác mới.':'Không kết nối được máy chủ. Hãy thử lại.',{code:'NETWORK_ERROR',ambiguous:true});
      }
      let result;
      try{result=await response.json();}
      catch{throw problem(sensitive?'Chưa xác nhận được kết quả lưu. Máy chủ trả phản hồi không hợp lệ.':'Máy chủ trả dữ liệu không hợp lệ.',{code:'INVALID_RESPONSE',status:response.status,ambiguous:true});}
      if(!result||typeof result!=='object'||Array.isArray(result))throw problem('Máy chủ trả dữ liệu không hợp lệ.',{code:'INVALID_RESPONSE',status:response.status,ambiguous:true});
      // Another tab can replace the HttpOnly cookie while this tab still shows the old account.
      // Never publish that response or dispatch another write using the old form.
      if(started!==generation||invalidated)throw sessionProblem(sensitive&&response.ok);
      const accountId=response.headers?.get('X-Bep-Account'),sessionContext=response.headers?.get('X-Bep-Session-Context');
      const explicitlyRejected=!response.ok&&result.code==='SESSION_CONTEXT_CHANGED';
      const mismatch=expected&&((accountId&&accountId!==expected.accountId)||(sessionContext&&sessionContext!==expected.sessionContext));
      if(explicitlyRejected||mismatch){invalidate();throw sessionProblem(!explicitlyRejected&&sensitive);}
      const isAccount=Boolean(options.accountEnvelope);
      if(response.ok&&(expected||isAccount)&&(!accountId||!sessionContext)){
        invalidate();throw sessionProblem(sensitive);
      }
      if(response.ok&&isAccount&&result.account&&String(result.account.id)!==accountId){invalidate();throw sessionProblem(sensitive);}
      if(!response.ok){
        const message=sensitive&&response.status>=500?'Chưa xác nhận được kết quả lưu. Hãy kiểm tra biên nhận trước thao tác mới.':result.error||'Không thực hiện được yêu cầu.';
        const error=problem(message,{status:response.status,code:result.code||'REQUEST_FAILED',ambiguous:response.status>=500});
        if(response.status===401)invalidate(true);
        throw error;
      }
      if(isAccount){
        if(!context&&result.account)context={accountId,sessionContext};
        return result.account!==undefined?result.account:result;
      }
      if(!result||!Object.prototype.hasOwnProperty.call(result,'data'))throw problem('Máy chủ trả dữ liệu không hợp lệ.',{code:'INVALID_RESPONSE',status:response.status,ambiguous:true});
      return result.data;
    }
  };
})();

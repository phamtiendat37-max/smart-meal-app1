'use strict';
// Account data comes from the server; the session is an HttpOnly cookie.
(function(){
  const listeners=new Set();let channel;
  try{if(window.BroadcastChannel)channel=new window.BroadcastChannel('bep-auth-events-v1');}catch{}
  if(channel)channel.onmessage=event=>{if(event.data==='session-changed')for(const listener of listeners)listener();};
  window.BepAuthEvents={
    subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
    publish(){try{channel?.postMessage('session-changed');}catch{}}
  };
})();
window.AccountApi = {
  async request(method = 'GET', body, path = '/api/account') {
    if (location.protocol === 'file:') throw new Error('Chưa kết nối được dịch vụ đăng nhập. Hãy mở website qua địa chỉ máy chủ.');
    if (window.AppApi && location.pathname.endsWith('/dashboard.html')) {
      const data=await window.AppApi.request(path, method, body, {accountEnvelope: true});
      if(method==='DELETE'||(method==='POST'&&data?.id!=null))window.BepAuthEvents.publish();
      return data;
    }
    let response;
    try {
      response = await fetch(path, {
        method, credentials: 'same-origin',
        headers: {'Content-Type': 'application/json', 'X-Bep-Request': '1'},
        ...(body ? {body: JSON.stringify(body)} : {})
      });
    } catch { throw new Error('Không kết nối được máy chủ. Hãy thử lại sau.'); }
    let data;
    try { data = await response.json(); }
    catch { throw new Error('Dịch vụ đăng nhập chưa sẵn sàng. Hãy thử lại sau.'); }
    if (!response.ok) {
      const error = new Error(data.error || 'Yêu cầu không thành công.');
      error.status = response.status;
      if (response.status === 401 && location.pathname.endsWith('/dashboard.html')) location.replace('login.html');
      throw error;
    }
    if(method==='DELETE'||(method==='POST'&&data.account))window.BepAuthEvents.publish();
    return data.account !== undefined ? data.account : data;
  }
};

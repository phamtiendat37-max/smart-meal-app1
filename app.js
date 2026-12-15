(function(){
  'use strict';
  const paths={
    bowl:'M3 11h18c-1 6-4 9-9 9s-8-3-9-9ZM6 7h12M9 3v2m6-2v2',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    plan:'M8 4H5v17h14V4h-3M8 2h8v5H8zM8 12h8m-8 4h5',
    utensils:'M4 3v6c0 2 4 2 4 0V3M6 3v18m12-18c-5 5-5 10 0 10V3Zm0 10v8',
    cart:'M2 3h3l3 12h11l3-9H6M9 20h.01M18 20h.01',
    fridge:'M5 2h14v20H5zM5 10h14M8 5v2m0 6v4',
    chart:'M4 3v18h17M9 17v-5m5 5V8m5 9V4',
    leaf:'M20 3c-9-2-16 1-16 8 0 5 5 8 9 5 4-2 6-6 7-13ZM4 21l11-12',
    arrow:'M4 12h16m-6-6 6 6-6 6',
    external:'M14 3h7v7M10 14 21 3M10 3H3v18h18v-7',
    menu:'M4 6h16M4 12h16M4 18h16',
    bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
    settings:'m10 2-.7 3-2 .9-2.8-.9-2 3.5 2.2 2.1v2.8L2.5 16l2 3.5 2.8-.9 2 .9.7 3h4l.7-3 2-.9 2.8.9 2-3.5-2.2-2.1v-2.8L21.5 8l-2-3.5-2.8.9-2-.9L14 2Zm2 7a3 3 0 1 1 0 6 3 3 0 0 1 0-6',
    chevron:'m7 10 5 5 5-5',
    calendar:'M4 5h16v16H4zM8 2v6m8-6v6M4 11h16m-11 4h.01m4 0h.01m-4 3h.01',
    wallet:'M20 7H4V4h15v3M4 7v14h17V7Zm12 5h5v5h-5z',
    clock:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2',
    help:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9 8c0-4 7-3 6 1-.3 2-3 2-3 5m0 3h.01',
    chat:'M21 11a9 9 0 0 1-9 9H4l-2 2V11a9 9 0 0 1 19 0ZM7 11h.01m5 0h.01m5 0h.01',
    chef:'M7 15a5 5 0 1 1 1-9 5 5 0 0 1 8 0 5 5 0 1 1 1 9v6H7Zm0 2h10',
    close:'m6 6 12 12M6 18 18 6',
    send:'m22 2-7 20-4-9L2 9l20-7ZM11 13l6-6',
    plus:'M12 4v16M4 12h16',
    search:'M21 21l-5-5M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16',
    check:'m5 12 4 4L19 6',
    heart:'M20 5c-3-3-6-1-8 1-2-2-5-4-8-1-4 4 1 9 8 15 7-6 12-11 8-15Z',
    swap:'M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4',
    copy:'M8 8h13v13H8zM16 8V3H3v13h5',
    pin:'M19 9c0 6-7 13-7 13S5 15 5 9a7 7 0 0 1 14 0Zm-7-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    info:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-11v6m0-10h.01',
    trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
    user:'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM3 22v-3c0-7 18-7 18 0v3',
    logout:'M9 3H3v18h6m5-14 5 5-5 5M8 12h13',
    sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    box:'m3 6 9-4 9 4v13l-9 3-9-3V6Zm0 0 9 4 9-4M12 10v12'
  };
  const icon=(name,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]||paths.bowl}"/></svg>`;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=n=>Number.isFinite(n)?new Intl.NumberFormat('vi-VN').format(n)+'đ':'Chưa xác định';
  function rational(value){
    if(typeof value!=='string'||value.length>10000||!/^[-]?\d+(?:\/\d+)?$/.test(value))return null;
    const [n,d='1']=value.split('/');const denominator=BigInt(d);return denominator>0n?[BigInt(n),denominator]:null;
  }
  const gcd=(a,b)=>{a=a<0n?-a:a;while(b){const rest=a%b;a=b;b=rest;}return a||1n;};
  const qty=(value,unit)=>{
    const exact=rational(value);
    if(exact){let [n,d]=exact;if(unit==='g'&&window.UI?.state.unit==='kg'){d*=1000n;unit='kg';}const divisor=gcd(n,d);n/=divisor;d/=divisor;return (d===1n?n.toLocaleString('vi-VN'):n+'/'+d)+' '+unit;}
    const n=Number(value);if(!Number.isFinite(n))return 'Chưa xác định';
    return unit==='g'&&window.UI?.state.unit==='kg'?(Number((n/1000).toFixed(3)).toLocaleString('vi-VN')+' kg'):(n.toLocaleString('vi-VN')+' '+unit);
  };
  function decimalQuantity(exact,fallback){
    const parsed=rational(exact);if(!parsed)return String(fallback??'');
    let [n,d]=parsed,two=0,five=0;while(d%2n===0n){two++;d/=2n;}while(d%5n===0n){five++;d/=5n;}
    const places=Math.max(two,five);if(d!==1n||places>1000)return exact;
    const negative=n<0n;n=n<0n?-n:n;n*=2n**BigInt(places-two)*5n**BigInt(places-five);
    let digits=n.toString().padStart(places+1,'0'),text=places?digits.slice(0,-places)+'.'+digits.slice(-places):digits;
    if(places)text=text.replace(/0+$/,'').replace(/\.$/,'');return (negative?'-':'')+text;
  }
  function quantityFraction(value){
    if(value===null||value===undefined||typeof value==='boolean')return null;
    const text=String(value).trim(),exact=rational(text);if(exact)return exact;
    if(text.length>10000)return null;
    const match=/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text);
    if(!match||(!match[2]&&!match[3]))return null;
    const exponent=Number(match[4]||0);if(!Number.isInteger(exponent)||Math.abs(exponent)>1000)return null;
    const places=(match[3]||'').length-exponent;
    let n=BigInt((match[2]||'0')+(match[3]||'')),d=1n;
    if(places>=0)d=10n**BigInt(places);else n*=10n**BigInt(-places);
    return [match[1]==='-'?-n:n,d];
  }
  function qtyUp(value,unit){
    const exact=quantityFraction(value);if(!exact)return 'Chưa xác định';
    let [n,d]=exact,displayUnit=String(unit||'');
    const normalized=displayUnit.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/\s+/)[0];
    const kilo=['kg','kilogram','kilogam','kilograms'].includes(normalized),litre=['l','lit','litre','liter'].includes(normalized);
    const asKg=['g','gam','gram','grams'].includes(normalized)&&window.UI?.state.unit==='kg';
    // Mass is rounded upward to one gram, including when displayed in kg.
    // This avoids turning a small fraction of a kilogram into a whole kg.
    if(kilo||litre)n*=1000n;
    const rounded=n>=0n?(n+d-1n)/d:n/d,changed=rounded*d!==n;
    let text;
    if(kilo||litre||asKg){
      const negative=rounded<0n,amount=negative?-rounded:rounded;
      const fraction=(amount%1000n).toString().padStart(3,'0').replace(/0+$/,'');
      text=(negative?'-':'')+(amount/1000n).toLocaleString('vi-VN')+(fraction?','+fraction:'');
      if(asKg)displayUnit='kg';
    }else text=rounded.toLocaleString('vi-VN');
    return (changed?'≈ ':'')+text+(displayUnit?' '+displayUnit:'');
  }
  const state={theme:'light',preferences:[],fridge:[],hasFridge:true,favorites:[],logs:[],area:'',day:1,days:0,meals:3};
  const tabs=[['overview','grid','Tổng quan'],['explore','bowl','Khám phá món ăn'],['setup','plan','Thiết lập kế hoạch'],['menu','utensils','Thực đơn hôm nay'],['shopping','cart','Đi chợ & Cửa hàng'],['fridge','fridge','Tủ lạnh tồn kho'],['budget','wallet','Quản lý ngân sách'],['history','chart','Lịch sử & Thống kê']];
  const UI=window.UI={state,tab:'overview',tabs,icon,esc,money,qty,qtyUp,decimalQuantity,storage:true,loaded:false,filter:'all'};
  UI.visibleTabs=()=>tabs.filter(([id])=>id!=='fridge'||UI.state.hasFridge!==false);
  UI.syncNavigation=()=>{const nav=document.querySelector('#main-nav');if(!nav)return;nav.innerHTML=UI.visibleTabs().map(([id,ic,label])=>`<button class="nav-item ${UI.tab===id?'active':''}" data-tab="${id}" ${UI.tab===id?'aria-current="page"':''}>${icon(ic)}<span>${label}</span></button>`).join('');};
  const filterIds=values=>[...new Set((values||[]).map(String))].sort();
  const catalogKey=(snapshot=UI.state)=>JSON.stringify([UI.account?.id,snapshot.planId??null,filterIds(snapshot.excluded),filterIds(snapshot.allergies)]);
  let catalogGeneration=0;
  UI.catalogView={
    status:'idle',key:null,error:null,
    ready(){return this.status==='ready'&&this.key===catalogKey();},
    invalidate(){catalogGeneration++;this.status='idle';this.error=null;UI.menu?.closeDetails?.();},
    async load(isCurrent=()=>true){
      const generation=++catalogGeneration,owner=UI.account?.id;
      const current=()=>generation===catalogGeneration&&owner===UI.account?.id&&isCurrent();
      this.status='loading';this.error=null;
      UI.menu?.closeDetails?.();
      try{
        const before=await AppApi.request('/api/state');if(!current())return {cancelled:true};
        const beforeKey=catalogKey(before);
        const catalog=await AppApi.request('/api/catalog');if(!current())return {cancelled:true};
        const after=await AppApi.request('/api/state');if(!current())return {cancelled:true};
        if(!Number.isSafeInteger(before.version)||before.version!==after.version||beforeKey!==catalogKey(after)||
          (Number.isSafeInteger(UI.state.version)&&UI.state.version>after.version)){
          if(!Number.isSafeInteger(UI.state.version)||after.version>=UI.state.version)UI.state=after;
          throw Object.assign(Error('Dữ liệu đã thay đổi khi tải danh mục. Hãy thử tải lại chi tiết món.'),{code:'CATALOG_STALE'});
        }
        UI.state=after;UI.syncNavigation();Demo.hydrate(catalog);this.key=beforeKey;this.status='ready';
        return {state:after};
      }catch(error){if(!current())return {cancelled:true};this.status='error';this.error=error;throw error;}
    }
  };
  UI.icons=(root=document)=>root.querySelectorAll('[data-icon]').forEach(el=>{el.outerHTML=icon(el.dataset.icon);});
  UI.command=async(action,payload={})=>{
    if(UI.busy)throw Error('Đang lưu thay đổi. Hãy đợi một chút.');
    UI.busy=true;
    try{UI.state=await AppApi.request('/api/commands','POST',{version:UI.state.version,action,payload});UI.syncNavigation();
      UI.catalogView.invalidate();try{await UI.catalogView.load();}catch{UI.toast('Đã lưu thay đổi; chưa tải được chi tiết món. Hãy thử tải lại.');}
      document.documentElement.dataset.theme=UI.state.theme;UI.header();if(UI.tab!=='setup'||!UI.setupExtra?.onServerState(UI.state))UI.render();return UI.state;}
    catch(error){if(error.status===409){UI.state=await AppApi.request('/api/state');UI.syncNavigation();UI.catalogView.invalidate();try{await UI.catalogView.load();}catch{}
      if(UI.tab!=='setup'||!UI.setupExtra?.onServerState(UI.state))UI.render();}throw error;}
    finally{UI.busy=false;}
  };

  const EYE_OPEN_SVG='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_CLOSED_SVG='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
  function guestRemaining(expiresAtSec){
    const remainingSec=Math.max(0,Number(expiresAtSec||0)-Math.floor(Date.now()/1000));
    const urgent=remainingSec<7200;
    const hoursText=remainingSec>=3600?(remainingSec>=7200?Math.round(remainingSec/3600):1)+' giờ':Math.max(1,Math.ceil(remainingSec/60))+' phút';
    return {urgent,text:'Chưa lưu · còn '+hoursText};
  }
  function formatGuestDeadline(expiresAtSec){
    const d=new Date(Number(expiresAtSec||0)*1000);
    const pad=n=>String(n).padStart(2,'0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())} ngày ${pad(d.getDate())}/${pad(d.getMonth()+1)}`;
  }
  async function accountTransition(method,body){
    let response;
    try{
      response=await fetch('/api/account',{
        method,credentials:'same-origin',
        headers:{'Content-Type':'application/json','X-Bep-Request':'1'},
        ...(body?{body:JSON.stringify(body)}:{})
      });
    }catch{
      throw new Error('Chưa kết nối được dịch vụ tài khoản. Hãy thử lại.');
    }
    let data;
    try{data=await response.json();}
    catch{throw new Error('Dịch vụ tài khoản trả dữ liệu không hợp lệ.');}
    if(!response.ok){
      const err=new Error(data.error||'Yêu cầu không thành công.');
      err.status=response.status;
      err.code=data.code||'';
      throw err;
    }
    return data.account!==undefined?data.account:data;
  }

  let toastTimer;UI.toast=message=>{const el=document.querySelector('#toast');el.textContent=message;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,5000);};
  UI.header=()=>{
    const s=UI.state;
    const nameEl=document.querySelector('#header-name');
    const avatarEl=document.querySelector('#header-avatar');
    const subEl=document.querySelector('.account-button .account-label small');
    const supportBtn=document.querySelector('#support-btn');
    if(UI.account?.isGuest){
      const info=guestRemaining(UI.account.guestExpiresAt);
      nameEl.textContent='Khách';
      avatarEl.textContent='K';
      avatarEl.classList.add('guest-avatar-badge');
      if(subEl){
        subEl.textContent=info.text;
        subEl.classList.toggle('guest-sub-warn',!info.urgent);
        subEl.classList.toggle('guest-sub-urgent',info.urgent);
      }
      if(supportBtn){
        supportBtn.classList.add('guest-support-locked');
        supportBtn.setAttribute('title','Gửi phản hồi chỉ dành cho tài khoản chính thức');
      }
    }else{
      nameEl.textContent=UI.account?.display_name||'Bếp của bạn';
      avatarEl.textContent=(UI.account?.display_name||'').trim().split(/\s+/).slice(-2).map(n=>n[0]).join('').toUpperCase()||'SV';
      avatarEl.classList.remove('guest-avatar-badge');
      if(subEl){
        subEl.textContent='Tài khoản của bạn';
        subEl.classList.remove('guest-sub-warn','guest-sub-urgent');
      }
      if(supportBtn){
        supportBtn.classList.remove('guest-support-locked');
        supportBtn.removeAttribute('title');
      }
    }
    if(UI.notifications?.updateBadge){UI.notifications.updateBadge(s,typeof Demo!=='undefined'?Demo.ingredients:undefined);}
    else{document.querySelector('#notification-dot').hidden=!!s.readNotifications||!s.reminders;}
  };
  UI.closeMenu=()=>{document.querySelector('#sidebar').classList.remove('open');document.querySelector('#sidebar-overlay').hidden=true;document.querySelector('#menu-toggle').setAttribute('aria-expanded','false');};
  UI.go=(tab,focus=false)=>{if(!UI.loaded)return;if(!UI.state.hasPlan&&!['overview','setup','history','explore','menu'].includes(tab))tab='setup';if(!UI.visibleTabs().some(t=>t[0]===tab))tab=tab==='fridge'?'setup':'overview';const changed=UI.tab!==tab;if(UI.tab==='menu'){UI.menu?.remember?.();UI.menu?.closeDetails?.();}if(UI.tab==='setup')UI.setupExtra?.dispose();UI.tab=tab;try{history.replaceState(null,'','#'+tab);}catch{}UI.syncNavigation();const label=UI.visibleTabs().find(t=>t[0]===tab)[2];document.querySelector('#breadcrumb-current').textContent=label;document.title=label+' · Bếp Sinh Viên';UI.closeMenu();UI.render();if(changed)window.scrollTo(0,0);if(tab==='menu')UI.menu?.restoreView?.();if(focus)document.querySelector('#main').focus({preventScroll:true});};
  UI.confirm=(title,message)=>new Promise(resolve=>{const d=document.querySelector('#confirm-dialog');document.querySelector('#confirm-title').textContent=title;document.querySelector('#confirm-message').textContent=message;document.querySelector('#confirm-ok').onclick=()=>d.close('yes');document.querySelector('#confirm-cancel').onclick=()=>d.close('no');d.onclose=()=>resolve(d.returnValue==='yes');d.returnValue='';d.showModal();});
  let activeSettingsCleanup=null;
  function syncDrawerTriggerState(activeType){
    document.querySelectorAll('[data-drawer]').forEach(btn=>{
      btn.setAttribute('aria-expanded',String(Boolean(activeType)&&btn.dataset.drawer===activeType));
    });
  }
  UI.openDrawer=(title,html)=>{activeSettingsCleanup?.();activeSettingsCleanup=null;document.querySelector('#drawer-title').textContent=title;document.querySelector('#drawer-content').innerHTML=html;const d=document.querySelector('#drawer');if(!d.open)d.showModal();};
  UI.closeDrawer=()=>document.querySelector('#drawer').close();
  UI.download=(filename,text)=>{const url=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  UI.settings=()=>{const s=UI.state;const hasView=Boolean(UI.settingsView?.renderDrawerHtml&&UI.settingsView?.bindAutoSave);const bodyHtml=hasView?UI.settingsView.renderDrawerHtml(s):`<form id="settings-form"><label class="field">Giao diện<select name="theme"><option value="light" ${s.theme==='light'?'selected':''}>Sáng</option><option value="dark" ${s.theme==='dark'?'selected':''}>Tối</option></select></label><label class="field">Hiển thị khối lượng<select name="unit"><option value="g" ${s.unit==='g'?'selected':''}>Gram (g)</option><option value="kg" ${s.unit==='kg'?'selected':''}>Kilogram (kg)</option></select></label><label class="toggle-row"><span>Nhắc nhở nguyên liệu</span><input name="reminders" type="checkbox" ${s.reminders?'checked':''}></label><button class="btn primary">Lưu cài đặt</button><p id="settings-error" role="status"></p></form>${s.hasPlan?'<button class="btn danger mt" id="archive-plan">Kết thúc kế hoạch hiện tại</button>':''}`;UI.openDrawer('Cài đặt của bạn',bodyHtml);syncDrawerTriggerState('settings');const contentEl=document.querySelector('#drawer-content');if(hasView){const ctrl=UI.settingsView.bindAutoSave(contentEl,s,payload=>UI.command('settings',payload));activeSettingsCleanup=ctrl?.cleanup||null;}else{document.querySelector('#settings-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await UI.command('settings',{theme:f.get('theme'),unit:f.get('unit'),reminders:f.has('reminders')});UI.closeDrawer();UI.toast('Đã lưu cài đặt.');}catch(error){document.querySelector('#settings-error').textContent=error.message;}};}const end=document.querySelector('#archive-plan');if(end)end.onclick=async()=>{UI.closeDrawer();if(await UI.confirm('Kết thúc kế hoạch?','Kế hoạch hiện tại sẽ được lưu vào kho lưu trữ. Tủ lạnh và món yêu thích được giữ lại.'))try{await UI.command('clear_plan');UI.go('setup');}catch(error){UI.toast(error.message);}};};

  function bindDrawerPasswordToggles(root){
    root.querySelectorAll('.toggle-pwd-btn').forEach(btn=>{
      btn.onclick=()=>{
        const input=root.querySelector('#'+btn.getAttribute('data-target'));
        if(!input)return;
        const show=input.type==='password';
        input.type=show?'text':'password';
        btn.innerHTML=show?EYE_CLOSED_SVG:EYE_OPEN_SVG;
        btn.setAttribute('aria-pressed',String(show));
        btn.setAttribute('aria-label',show?'Ẩn mật khẩu':'Hiện mật khẩu');
      };
    });
  }

  function openGuestProfileDrawer(){
    const deadline=formatGuestDeadline(UI.account.guestExpiresAt);
    UI.openDrawer('Chế độ khách',`<div class="guest-drawer-wrap">
      <div class="guest-warning-box" role="note">
        Kế hoạch của bạn chỉ được giữ đến <strong>${esc(deadline)}</strong>. Tạo tài khoản để lưu lại toàn bộ thực đơn, tủ lạnh và ngân sách.
      </div>
      <div class="guest-drawer-tabs" role="tablist" aria-label="Lựa chọn tài khoản">
        <button type="button" class="guest-drawer-tab" role="tab" id="guest-tab-signup" aria-selected="true" tabindex="0">Tạo tài khoản</button>
        <button type="button" class="guest-drawer-tab" role="tab" id="guest-tab-login" aria-selected="false" tabindex="-1">Đã có tài khoản</button>
      </div>
      <div id="guest-panel-signup" role="tabpanel" aria-labelledby="guest-tab-signup">
        <div class="guest-tabpanel-inner">
          <form id="guest-upgrade-form" novalidate>
            <div>
              <label class="field" for="guest-up-name">Tên hiển thị
                <input id="guest-up-name" name="name" type="text" autocomplete="name" maxlength="60" placeholder="Nguyễn Văn A" required aria-describedby="guest-err-name">
              </label>
              <small class="guest-field-error" id="guest-err-name" role="alert" hidden></small>
            </div>
            <div>
              <label class="field" for="guest-up-email">Email
                <input id="guest-up-email" name="email" type="email" autocomplete="username" spellcheck="false" maxlength="254" placeholder="Email của bạn" required aria-describedby="guest-err-email">
              </label>
              <small class="guest-field-error" id="guest-err-email" role="alert" hidden></small>
            </div>
            <div>
              <label class="field" for="guest-up-password">Mật khẩu
                <div class="password-field-wrapper">
                  <input id="guest-up-password" name="password" type="password" autocomplete="new-password" maxlength="128" placeholder="Tối thiểu 6 ký tự" required aria-describedby="guest-err-password">
                  <button type="button" class="toggle-pwd-btn" data-target="guest-up-password" aria-pressed="false" aria-label="Hiện mật khẩu">${EYE_OPEN_SVG}</button>
                </div>
              </label>
              <small class="guest-field-error" id="guest-err-password" role="alert" hidden></small>
            </div>
            <div>
              <label class="field" for="guest-up-confirm">Nhập lại mật khẩu
                <div class="password-field-wrapper">
                  <input id="guest-up-confirm" name="confirm" type="password" autocomplete="new-password" maxlength="128" placeholder="Nhập lại mật khẩu" required aria-describedby="guest-err-confirm">
                  <button type="button" class="toggle-pwd-btn" data-target="guest-up-confirm" aria-pressed="false" aria-label="Hiện mật khẩu">${EYE_OPEN_SVG}</button>
                </div>
              </label>
              <small class="guest-field-error" id="guest-err-confirm" role="alert" hidden></small>
            </div>
            <p class="guest-form-status" id="guest-upgrade-status" role="status" hidden></p>
            <button type="submit" class="btn primary guest-submit-btn" id="guest-upgrade-submit">Tạo tài khoản &amp; lưu kế hoạch</button>
          </form>
          <p class="guest-lock-caption">Đổi tên hồ sơ riêng, đổi mật khẩu và khôi phục OTP chỉ mở cho tài khoản chính thức.</p>
        </div>
      </div>
      <div id="guest-panel-login" role="tabpanel" aria-labelledby="guest-tab-login" hidden>
        <div class="guest-tabpanel-inner">
          <p class="guest-keep-hint">Muốn giữ kế hoạch này? Hãy dùng 'Tạo tài khoản' với email mới.</p>
          <form id="guest-existing-form" novalidate>
            <div>
              <label class="field" for="guest-ex-email">Email
                <input id="guest-ex-email" name="email" type="email" autocomplete="username" spellcheck="false" maxlength="254" placeholder="Email tài khoản đã có" required aria-describedby="guest-err-ex-email">
              </label>
              <small class="guest-field-error" id="guest-err-ex-email" role="alert" hidden></small>
            </div>
            <div>
              <label class="field" for="guest-ex-password">Mật khẩu
                <div class="password-field-wrapper">
                  <input id="guest-ex-password" name="password" type="password" autocomplete="current-password" maxlength="128" placeholder="Nhập mật khẩu" required aria-describedby="guest-err-ex-password">
                  <button type="button" class="toggle-pwd-btn" data-target="guest-ex-password" aria-pressed="false" aria-label="Hiện mật khẩu">${EYE_OPEN_SVG}</button>
                </div>
              </label>
              <small class="guest-field-error" id="guest-err-ex-password" role="alert" hidden></small>
            </div>
            <p class="guest-form-status" id="guest-existing-status" role="status" hidden></p>
            <button type="submit" class="btn primary guest-submit-btn" id="guest-existing-submit">Đăng nhập</button>
          </form>
        </div>
      </div>
      <div class="guest-drawer-footer">
        <button type="button" class="btn danger guest-logout-btn" id="logout-guest">${icon('logout')} Thoát chế độ khách</button>
      </div>
    </div>`);
    const root=document.querySelector('#drawer-content');
    bindDrawerPasswordToggles(root);
    const tabSignup=root.querySelector('#guest-tab-signup');
    const tabLogin=root.querySelector('#guest-tab-login');
    const panelSignup=root.querySelector('#guest-panel-signup');
    const panelLogin=root.querySelector('#guest-panel-login');
    const tabButtons=[tabSignup,tabLogin];
    function selectGuestTab(which,moveFocus=false){
      const isSignup=which==='signup';
      tabSignup.setAttribute('aria-selected',String(isSignup));
      tabSignup.tabIndex=isSignup?0:-1;
      tabLogin.setAttribute('aria-selected',String(!isSignup));
      tabLogin.tabIndex=!isSignup?0:-1;
      panelSignup.hidden=!isSignup;
      panelLogin.hidden=isSignup;
      if(moveFocus)(isSignup?tabSignup:tabLogin).focus();
    }
    tabSignup.onclick=()=>selectGuestTab('signup');
    tabLogin.onclick=()=>selectGuestTab('login');
    root.querySelector('.guest-drawer-tabs').addEventListener('keydown',e=>{
      const idx=tabButtons.indexOf(document.activeElement);
      if(idx<0)return;
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();
        selectGuestTab(idx===0?'login':'signup',true);
      }else if(e.key==='Home'){
        e.preventDefault();
        selectGuestTab('signup',true);
      }else if(e.key==='End'){
        e.preventDefault();
        selectGuestTab('login',true);
      }
    });
    function setFieldErr(inputEl,errEl,htmlMsg,isHtml=false){
      if(!errEl)return;
      if(!htmlMsg){
        inputEl?.removeAttribute('aria-invalid');
        errEl.hidden=true;
        errEl.textContent='';
        return;
      }
      inputEl?.setAttribute('aria-invalid','true');
      if(isHtml)errEl.innerHTML=htmlMsg;
      else errEl.textContent=htmlMsg;
      errEl.hidden=false;
    }
    [['#guest-up-name','#guest-err-name'],['#guest-up-email','#guest-err-email'],['#guest-up-password','#guest-err-password'],
     ['#guest-up-confirm','#guest-err-confirm'],['#guest-ex-email','#guest-err-ex-email'],['#guest-ex-password','#guest-err-ex-password']
    ].forEach(([inSel,errSel])=>{
      const inp=root.querySelector(inSel),err=root.querySelector(errSel);
      inp?.addEventListener('input',()=>setFieldErr(inp,err,''));
    });

    root.querySelector('#guest-upgrade-form').onsubmit=async e=>{
      e.preventDefault();
      const nameIn=root.querySelector('#guest-up-name');
      const emailIn=root.querySelector('#guest-up-email');
      const passIn=root.querySelector('#guest-up-password');
      const confIn=root.querySelector('#guest-up-confirm');
      const statusEl=root.querySelector('#guest-upgrade-status');
      statusEl.hidden=true;statusEl.textContent='';
      const name=nameIn.value.trim();
      const email=emailIn.value.trim();
      const password=passIn.value;
      const confirm=confIn.value;
      if(!name||name.length>60){setFieldErr(nameIn,root.querySelector('#guest-err-name'),'Tên phải có từ 1 đến 60 ký tự.');nameIn.focus();return;}
      if(email.length<3||email.length>254||email.split('@').length!==2||/\s/.test(email)){
        setFieldErr(emailIn,root.querySelector('#guest-err-email'),'Email không hợp lệ.');emailIn.focus();return;
      }
      if(password.length<6||password.length>128){
        setFieldErr(passIn,root.querySelector('#guest-err-password'),'Mật khẩu phải có từ 6 đến 128 ký tự.');passIn.focus();return;
      }
      if(password!==confirm){
        setFieldErr(confIn,root.querySelector('#guest-err-confirm'),'Mật khẩu nhập lại không khớp.');confIn.focus();return;
      }
      const submitBtn=root.querySelector('#guest-upgrade-submit');
      submitBtn.disabled=true;
      const oldText=submitBtn.textContent;
      submitBtn.textContent='Đang lưu tài khoản…';
      try{
        const upgraded=await accountTransition('POST',{action:'upgrade_guest',name,email,password});
        UI.account=upgraded;
        UI.header();
        UI.closeDrawer();
        UI.toast('Đã lưu kế hoạch vào tài khoản');
        try{window.sessionStorage.setItem('bep-guest-upgraded-toast','Đã lưu kế hoạch vào tài khoản');}catch{}
        window.BepAuthEvents?.publish();
        if(typeof location.reload==='function')location.reload();
        else location.replace('dashboard.html'+(location.hash||''));
      }catch(error){
        if(error.code==='EMAIL_EXISTS'||/đã được sử dụng/i.test(error.message)){
          setFieldErr(
            emailIn,
            root.querySelector('#guest-err-email'),
            `${esc(error.message)} <button type="button" class="guest-switch-tab-link" id="guest-goto-existing">Chuyển sang "Đã có tài khoản"</button>`,
            true
          );
          root.querySelector('#guest-goto-existing')?.addEventListener('click',()=>{
            const exEmail=root.querySelector('#guest-ex-email');
            if(exEmail)exEmail.value=email;
            selectGuestTab('login');
            root.querySelector('#guest-ex-password')?.focus();
          });
          emailIn.focus();
        }else if(/tên/i.test(error.message)){
          setFieldErr(nameIn,root.querySelector('#guest-err-name'),error.message);nameIn.focus();
        }else if(/mật khẩu/i.test(error.message)){
          setFieldErr(passIn,root.querySelector('#guest-err-password'),error.message);passIn.focus();
        }else if(/email/i.test(error.message)){
          setFieldErr(emailIn,root.querySelector('#guest-err-email'),error.message);emailIn.focus();
        }else{
          statusEl.textContent=error.message;
          statusEl.hidden=false;
        }
      }finally{
        submitBtn.disabled=false;
        submitBtn.textContent=oldText;
      }
    };

    root.querySelector('#guest-existing-form').onsubmit=async e=>{
      e.preventDefault();
      const emailIn=root.querySelector('#guest-ex-email');
      const passIn=root.querySelector('#guest-ex-password');
      const statusEl=root.querySelector('#guest-existing-status');
      statusEl.hidden=true;statusEl.textContent='';
      const email=emailIn.value.trim();
      const password=passIn.value;
      if(!email||email.split('@').length!==2||/\s/.test(email)){
        setFieldErr(emailIn,root.querySelector('#guest-err-ex-email'),'Hãy nhập email hợp lệ.');emailIn.focus();return;
      }
      if(!password){
        setFieldErr(passIn,root.querySelector('#guest-err-ex-password'),'Hãy nhập mật khẩu.');passIn.focus();return;
      }
      const confirmed=await UI.confirm('Đăng nhập tài khoản cũ?','Kế hoạch đang thử ở chế độ khách sẽ bị xóa. Tiếp tục đăng nhập?');
      if(!confirmed)return;
      const submitBtn=root.querySelector('#guest-existing-submit');
      submitBtn.disabled=true;
      const oldText=submitBtn.textContent;
      submitBtn.textContent='Đang đăng nhập…';
      try{
        const loggedIn=await accountTransition('POST',{email,password});
        UI.account=loggedIn;
        UI.setupExtra?.dispose();
        UI.header();
        UI.closeDrawer();
        window.BepAuthEvents?.publish();
        try{history.replaceState(null,'','#overview');}catch{}
        if(typeof location.reload==='function')location.reload();
        else location.replace('dashboard.html');
      }catch(error){
        passIn.value='';
        if(error.status===401){
          setFieldErr(passIn,root.querySelector('#guest-err-ex-password'),error.message);
          passIn.focus();
        }else{
          statusEl.textContent=error.message;
          statusEl.hidden=false;
        }
      }finally{
        submitBtn.disabled=false;
        submitBtn.textContent=oldText;
      }
    };

    root.querySelector('#logout-guest').onclick=async e=>{
      const btn=e.currentTarget;
      const confirmed=await UI.confirm('Thoát chế độ khách?','Toàn bộ dữ liệu khách sẽ bị xóa vĩnh viễn');
      if(!confirmed)return;
      btn.disabled=true;
      UI.setupExtra?.dispose();
      try{
        await accountTransition('DELETE');
        window.BepAuthEvents?.publish();
        UI.menu?.reset?.();
        UI.catalogView.invalidate();
        UI.account=null;
        location.href='login.html';
      }catch(error){
        UI.toast(error.message);
        btn.disabled=false;
      }
    };
  }

  UI.profile=()=>{
    syncDrawerTriggerState('profile');
    if(!UI.account){UI.openDrawer('Tài khoản cá nhân',`<p>Chưa tải được hồ sơ từ máy chủ.</p><button class="btn primary" id="retry-account">Thử lại</button><p id="account-error" role="status"></p>`);document.querySelector('#retry-account').onclick=async()=>{try{await UI.loadAccount();UI.profile();}catch(error){document.querySelector('#account-error').textContent=error.message;}};return;}
    if(UI.account.isGuest){openGuestProfileDrawer();return;}
    const profileHtml=UI.accountView?.renderDrawerHtml?UI.accountView.renderDrawerHtml(UI.account,UI.state,{settings:icon('settings'),history:icon('chart'),logout:icon('logout')}):`<form id="profile-form"><label class="field">Tên hiển thị<input name="name" value="${esc(UI.account.display_name)}" required maxlength="60"></label><label class="field">Email<input value="${esc(UI.account.email)}" readonly autocomplete="username"></label><button class="btn primary">Lưu tên hiển thị</button><p id="profile-status" role="status"></p></form><button class="btn danger" id="logout-account">${icon('logout')} Thoát tài khoản</button>`;
    UI.openDrawer('Tài khoản cá nhân',profileHtml);
    UI.accountView?.bindEnhancements?.(document.querySelector('#drawer-content'),{
      onOpenSettings:()=>UI.settings(),
      onGo:tab=>{UI.closeDrawer();UI.go(tab,true);}
    });
    document.querySelector('#profile-form').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button[type="submit"]')||e.target.querySelector('button');button.disabled=true;try{UI.account=await AccountApi.request('PATCH',{display_name:new FormData(e.target).get('name').trim()});UI.header();UI.closeDrawer();UI.sound?.play?.('success');UI.toast('Đã lưu tên hiển thị.');}catch(error){document.querySelector('#profile-status').textContent=error.message;}finally{button.disabled=false;}};
    document.querySelector('#logout-account').onclick=async e=>{e.currentTarget.disabled=true;UI.setupExtra?.dispose();try{await AccountApi.request('DELETE');UI.menu?.reset?.();UI.catalogView.invalidate();UI.account=null;location.href='login.html';}catch(error){UI.toast(error.message);document.querySelector('#logout-account').disabled=false;if(UI.tab==='setup')UI.render();}};
  };
  UI.loadAccount=async()=>{const account=await AccountApi.request();if(UI.account?.id!==account.id){UI.setupExtra?.dispose();UI.menu?.reset?.();UI.catalogView.invalidate();Demo.hydrate({ingredients:{},dishes:[],stores:[]});}UI.account=account;UI.header();};

  UI.support=()=>{
    if(UI.account?.isGuest){
      UI.openDrawer('Phản hồi',`<div class="guest-drawer-wrap"><p class="guest-warning-box" role="note">Chế độ khách không hỗ trợ gửi phản hồi. Hãy tạo tài khoản để lưu kế hoạch và gửi góp ý cho Bếp.</p><label class="field">Nội dung<textarea name="message" disabled placeholder="Tạo tài khoản chính thức để mở gửi phản hồi…"></textarea></label><button class="btn" type="button" disabled>Gửi phản hồi (Khóa ở chế độ khách)</button><button class="btn primary guest-submit-btn" type="button" id="feedback-open-guest-signup">Tạo tài khoản ngay</button></div>`);
      document.querySelector('#feedback-open-guest-signup').onclick=()=>UI.profile();
      return;
    }
    UI.openDrawer('Phản hồi',`<form id="feedback-form"><label class="field">Nội dung<textarea name="message" maxlength="1000" required placeholder="Chia sẻ vấn đề bạn gặp…"></textarea></label><button class="btn primary">Gửi phản hồi</button><p id="feedback-status" role="status"></p></form>`);
    document.querySelector('#feedback-form').onsubmit=async e=>{e.preventDefault();try{await AppApi.request('/api/feedback','POST',{message:new FormData(e.target).get('message')});UI.closeDrawer();UI.toast('Đã lưu phản hồi của bạn.');}catch(error){document.querySelector('#feedback-status').textContent=error.message;}};
  };

  document.addEventListener('click',async e=>{
    const retry=e.target.closest('[data-retry-catalog]');
    if(retry){
      const owner=UI.account?.id,tab=UI.tab,current=()=>UI.account?.id===owner&&UI.tab===tab;
      retry.disabled=true;
      try{await UI.catalogView.load(current);if(!current())return;UI.header();document.documentElement.dataset.theme=UI.state.theme;
        if(tab==='setup'){UI.setupExtra?.catalogRefreshed?.();if(!UI.setupExtra?.onServerState(UI.state))UI.render();}else UI.render();
      }catch(error){if(current()){UI.toast(error.message);if(tab!=='setup')UI.render();}}
      finally{if(current())retry.disabled=false;}
      return;
    }
    const go=e.target.closest('[data-go]');if(go)UI.go(go.dataset.go,true);
    const tab=e.target.closest('[data-tab]');if(tab)UI.go(tab.dataset.tab,true);
    const drawer=e.target.closest('[data-drawer]');if(drawer)({settings:UI.settings,profile:UI.profile}[drawer.dataset.drawer])();
    if(e.target.closest('#support-download')){const text=document.querySelector('#support-note').value.trim();if(!text)return UI.toast('Hãy nhập nội dung phản hồi.');UI.download('phan-hoi-cua-hang.txt',text);UI.toast('Đã tạo file phản hồi, chưa gửi đi.');}
    if(!e.target.closest('#notifications')&&!e.target.closest('#notifications-btn')){document.querySelector('#notifications').hidden=true;document.querySelector('#notifications-btn').setAttribute('aria-expanded','false');}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){UI.closeMenu();document.querySelector('#notifications').hidden=true;document.querySelector('#notifications-btn').setAttribute('aria-expanded','false');}});
  document.addEventListener('DOMContentLoaded',async()=>{
    document.documentElement.dataset.theme=state.theme;
    UI.syncNavigation();UI.icons();UI.header();UI.sound?.bindGlobalInteractions?.(document);
    const menuClose=document.createElement('button');menuClose.className='icon-btn sidebar-close';menuClose.setAttribute('aria-label','Đóng menu');menuClose.innerHTML=icon('close');menuClose.onclick=()=>{UI.closeMenu();document.querySelector('#menu-toggle').focus();};document.querySelector('#sidebar').prepend(menuClose);
    document.querySelector('#menu-toggle').onclick=()=>{const open=document.querySelector('#sidebar').classList.toggle('open');document.querySelector('#sidebar-overlay').hidden=!open;document.querySelector('#menu-toggle').setAttribute('aria-expanded',open);if(open)document.querySelector('.nav-item.active').focus();};
    document.querySelector('#sidebar-overlay').onclick=UI.closeMenu;
    document.querySelector('#drawer-close').onclick=UI.closeDrawer;
    document.querySelector('#drawer')?.addEventListener('close',()=>{syncDrawerTriggerState(null);activeSettingsCleanup?.();activeSettingsCleanup=null;});
    for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target!==d)return;const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close();});
    document.querySelector('#support-btn').onclick=UI.support;
    document.querySelector('#notifications-btn').onclick=()=>{const btn=document.querySelector('#notifications-btn');const el=document.querySelector('#notifications');el.hidden=!el.hidden;btn.setAttribute('aria-expanded',String(!el.hidden));if(!el.hidden){UI.command('notifications_read').catch(error=>UI.toast(error.message));if(UI.notifications?.renderPopover){const notifModel=UI.notifications.renderPopover(el,{...UI.state,fridge:UI.state.hasFridge===false?[]:UI.state.fridge},typeof Demo!=='undefined'?Demo.ingredients:undefined,{onClose:()=>{el.hidden=true;btn.setAttribute('aria-expanded','false');},onOpenSettings:()=>UI.settings(),onGo:tab=>UI.go(tab,true)});UI.sound?.play?.(notifModel?.urgentCount>0?'notify':'click');}else{UI.sound?.play?.('notify');el.innerHTML=`<h3>Thông báo của Bếp</h3>${!UI.state.reminders?'<p class="mt">Bạn đã tắt nhắc nhở. Bật lại trong Cài đặt.</p>':(UI.state.hasFridge===false?[]:UI.state.fridge).filter(i=>i.expiry<=UI.state.day+1).map(i=>`<div class="notification-item"><strong>${esc(Demo.ingredients[i.key].name)} ${i.expiry<UI.state.day?'đã hết hạn':'nên dùng sớm'}</strong><p>${i.expiry<UI.state.day?'Loại khỏi nguyên liệu có thể dùng.':'Ưu tiên sử dụng trong thực đơn.'}</p></div>`).join('')+`<div class="notification-item"><strong>${UI.state.checkedOut?'Đã cập nhật chi tiêu':'Đừng quên cập nhật thực chi'}</strong><p>Ngày ${UI.state.day} của kế hoạch.</p></div>`}`;}}else{UI.sound?.play?.('click');}};
    document.querySelector('#view').textContent='Đang tải dữ liệu của bạn…';
    try{await UI.loadAccount();UI.state=await AppApi.request('/api/state');try{await UI.catalogView.load();}catch{UI.toast('Chưa tải được chi tiết món. Bạn có thể thử tải lại.');}UI.loaded=true;document.documentElement.dataset.theme=UI.state.theme;UI.header();UI.go(location.hash.slice(1)||'overview');document.dispatchEvent(new Event('app-ready'));}
    catch(error){document.querySelector('#view').textContent=error.message;}

    if(UI.loaded){
      try{
        const upgradedToast=window.sessionStorage.getItem('bep-guest-upgraded-toast');
        if(upgradedToast){window.sessionStorage.removeItem('bep-guest-upgraded-toast');UI.toast(upgradedToast);}
      }catch{}
      UI.recordDashboardVisit();
      scheduleCalendarRefresh();
      setInterval(()=>{if(UI.account?.isGuest)UI.header();},60000);
    }
  });
  let calendarTimer;
  function scheduleCalendarRefresh(delay=UI.state.overview?.calendarRefreshInMs) {
    clearTimeout(calendarTimer);
    if(Number.isFinite(delay)) calendarTimer=setTimeout(refreshCalendar,Math.max(1000,delay+250));
  }

  async function refreshCalendar() {
    if(UI.busy) return scheduleCalendarRefresh(1000);
    const previous=UI.state;
    try {
      const snapshot=await AppApi.request('/api/state');
      if(UI.busy||UI.state!==previous) return scheduleCalendarRefresh(1000);
      UI.state=snapshot;
      if(!UI.catalogView.ready())try{await UI.catalogView.load();}catch{}
      UI.header();
      if(UI.tab!=='setup'||!UI.setupExtra?.onServerState(snapshot))UI.render();
      scheduleCalendarRefresh();
    }catch{
      scheduleCalendarRefresh(30000);
    }
  }
  window.addEventListener('hashchange',()=>UI.go(location.hash.slice(1),true));
})();

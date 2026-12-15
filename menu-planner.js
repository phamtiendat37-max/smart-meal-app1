/* Quy tắc chọn món dùng chung cho tìm kiếm, gợi ý và xác nhận. */
(function(){
  'use strict';
  const D=window.Demo;
  const normalize=text=>String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  const slots=s=>s.mealSlots||Array.from({length:s.meals},(_,i)=>i);

  function getMainIngredient(d){
    if(D.metadata?.mainIngredientPolicy==='specific-v1'){
      const ids=d.mainIngredientIds||(d.recipeIngredients||[]).filter(row=>row.role==='main').map(row=>row.ingredientId);
      return ids.length?'ingredient:'+String(ids[0]):'other';
    }
    if(!d.needs) return 'other';
    if(D.hasFoodGroup(d,'beef')) return 'beef';
    if(D.hasFoodGroup(d,'chicken')) return 'chicken';
    if(D.hasFoodGroup(d,'pork')) return 'pork';
    if((D.hasFoodGroup(d,'shrimp')||D.hasFoodGroup(d,'fish')||D.hasFoodGroup(d,'seafood'))) return 'shrimp';
    if(D.hasFoodGroup(d,'tofu')) return 'tofu';
    if(D.hasFoodGroup(d,'egg')) return 'egg';
    if(D.hasFoodGroup(d,'vegetable')) return 'greens';
    return 'other';
  }

  function rotationGroup(d){
    const main=getMainIngredient(d);
    if(D.metadata?.mainIngredientPolicy!=='specific-v1'||D.metadata.rotationMode==='ingredient')return main;
    const key=main.startsWith('ingredient:')?main.slice(11):null;
    return D.ingredients[key]?.parentGroup||D.ingredients[key]?.foodGroup||main;
  }

  function allowed(d,s){
    if(!d || d.available===false) return false;
    const excluded=(s.excluded||[]).map(String);
    // Nếu dị ứng / loại trừ NGUYÊN LIỆU CHÍNH -> Bỏ món
    const mainKeys=(d.recipeIngredients||[])
      .filter(r=>r.role==='main')
      .map(r=>String(r.ingredientId));
    const checkKeys=mainKeys.length?mainKeys:Object.keys(d.needs||{});
    if(checkKeys.some(k=>excluded.includes(k))) return false;
    const allergies=(s.allergies||[]).map(String),proteins=new Set(['egg','chicken','pork','beef','shrimp','fish','seafood','tofu','poultry']);
    const groupsOf=info=>[info?.foodGroup,...(info?.allergenGroups||[])].filter(Boolean);
    const allergyGroups=new Set(allergies.map(k=>D.ingredients[k]?.foodGroup).filter(group=>proteins.has(group)));
    if(checkKeys.some(k=>allergies.includes(String(k))||groupsOf(D.ingredients[k]).some(group=>allergyGroups.has(group))))return false;

    const prefs=s.preferences||[];
    if(prefs.includes('Ăn chay') && d.vegetarian?.allowed!==true) return false;
    if(prefs.includes('Không trứng') && D.hasFoodGroup(d,'egg')) return false;
    if(prefs.includes('Không hải sản') && (D.hasFoodGroup(d,'shrimp')||D.hasFoodGroup(d,'fish')||D.hasFoodGroup(d,'seafood'))) return false;
    if(prefs.includes('Không thịt bò') && D.hasFoodGroup(d,'beef')) return false;
    if(prefs.includes('Không thịt heo') && D.hasFoodGroup(d,'pork')) return false;
    if(prefs.includes('Không thịt gà') && D.hasFoodGroup(d,'chicken')) return false;
    return true;
  }

  function yesterday(d,s,dayOffset){
    const targetDay=(dayOffset!==undefined?dayOffset:s.day)-1;
    if(targetDay<1) return false;
    const foundLog=s.logs.filter(l=>l.day===targetDay).some(l=>(l.dishIds||[]).includes(d.id)||l.names.some(n=>normalize(n)===normalize(d.name)));
    if(foundLog) return true;
    if(s.dailyMenus&&s.dailyMenus[targetDay]){
      const raw = s.dailyMenus[targetDay];
      const dayDishes = Array.isArray(raw) ? raw.flat() : Object.values(raw).flat();
      if(dayDishes.includes(d.id)) return true;
    }
    return false;
  }

  function getRecentMainIngredients(s, targetDay, lookback = 2){
    const recent = new Set();
    const curDay = targetDay !== undefined ? targetDay : s.day;
    const startDay = Math.max(1, curDay - lookback);
    for(let d = startDay; d < curDay; d++){
      if(s.dailyMenus && s.dailyMenus[d]){
        const raw = s.dailyMenus[d];
        const ids = Array.isArray(raw) ? raw.flat() : Object.values(raw).flat();
        const dayDishes = ids.map(id => D.dish(id)).filter(Boolean);
        dayDishes.forEach(dish => {
          const main = rotationGroup(dish);
          if(main !== 'other' && main !== 'greens') recent.add(main);
        });
      } else {
        const log = s.logs.find(l => l.day === d);
        if(log && log.dishIds){
          log.dishIds.map(id => D.dish(id)).filter(Boolean).forEach(dish => {
            const main = rotationGroup(dish);
            if(main !== 'other' && main !== 'greens') recent.add(main);
          });
        }
      }
    }
    return recent;
  }

  function stockMatch(s,d){
    if(!d || !d.needs) return {have:[],missing:[],score:0};
    const have=[],missing=[];let matchScore=0;let expiringBoost=0;
    const keys=Object.keys(d.needs);
    keys.forEach(k=>{
      const available=D.usable(s,k);
      const need=d.needs[k];
      if(available>0){
        const usedQty=Math.min(available,need);
        have.push({key:k,qty:usedQty});
        matchScore+=usedQty/need;
        const isExpiring=s.hasFridge!==false&&D.usableLots(s).some(i=>i.key===k&&i.expiry<=s.day+1);
        if(isExpiring) expiringBoost+=3.0; // Ưu tiên rất cao cho nguyên liệu sắp hết hạn trong tủ
        else expiringBoost+=0.8;
      }
      if(available<need){
        missing.push({key:k,qty:need-available});
      }
    });
    const score=(keys.length ? (matchScore/keys.length) : 0) + expiringBoost;
    return {have,missing,score};
  }

  function candidates(s,slot,query='',stockOnly=false,targetDay,allowSide=false){
    const terms=normalize(query).trim().split(/\s+/);
    const recentMains = (targetDay && targetDay > 1) ? getRecentMainIngredients(s, targetDay, 2) : new Set();

    return D.dishes.filter(d=>{
      if(!allowed(d,s)) return false;

      if(stockOnly && stockMatch(s,d).have.length===0) return false;
      if(query && !terms.every(t=>normalize(d.name+' '+Object.keys(d.needs).map(k=>(D.ingredients[k]&&D.ingredients[k].name)||'').join(' ')).includes(t))) return false;
      return true;
    }).sort((a,b)=>{
      const aRepeated=yesterday(a,s,targetDay),bRepeated=yesterday(b,s,targetDay);
      if(aRepeated!==bRepeated)return aRepeated?1:-1;
      // Quy tắc 1: Không ăn cùng 1 nguyên liệu chính trong 2 - 3 ngày liên tiếp
      const aMainRecent = recentMains.has(rotationGroup(a));
      const bMainRecent = recentMains.has(rotationGroup(b));
      if(aMainRecent !== bMainRecent) return aMainRecent ? 1 : -1;

      // Quy tắc 2: Ưu tiên nguyên liệu có sẵn trong tủ lạnh (nhất là sắp hết hạn)
      const stockDiff = stockMatch(s,b).score - stockMatch(s,a).score;
      if(Math.abs(stockDiff) > 0.05) return stockDiff;

      return a.cost - b.cost;
    });
  }

  Object.assign(D,{allowed,yesterday,stockMatch,candidates,getMainIngredient,getRecentMainIngredients});
})();

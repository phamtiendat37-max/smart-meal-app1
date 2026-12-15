/* Read-only views of API data. No bundled recipes, personal records, or writes. */
(function(){
  'use strict';
  const D=window.Demo={ingredients:{},dishes:[],stores:[],metadata:{}};
  D.hydrate=c=>{D.ingredients=c.ingredients;D.dishes=c.dishes;D.stores=c.stores;D.metadata=c.metadata||{};};
  D.dish=id=>D.dishes.find(d=>d.id===Number(id));
  D.hasIngredient=(d,id)=>Object.prototype.hasOwnProperty.call(d.needs,String(id));
  D.ingredientGroups=info=>[info?.foodGroup,...(info?.allergenGroups||[])].filter(Boolean);
  D.hasFoodGroup=(d,group)=>Object.keys(d.needs).some(k=>D.ingredientGroups(D.ingredients[k]).includes(group));
  D.slots=s=>s.mealSlots||[0,1,2];
  D.getDayMealDishes=(s,day,slot)=>(s.dailyMenus[String(day||s.day)]?.[slot]||[]).map(D.dish).filter(Boolean);
  D.menu=(s,day)=>D.slots(s).flatMap(slot=>D.getDayMealDishes(s,day||s.day,slot));
  D.summary=(s,day)=>{
    const summary={...s.summary};if(!day)return summary;
    const cycle=(s.cycles||[]).find(c=>day>=c.start&&day<=(c.end??c.start+(s.hasFridge===false?0:2)));
    summary.estimated=cycle?.days?.[String(day)]??cycle?.estimated??null;return summary;
  };
  D.shopping=s=>s.shopping||[];
  D.cycle=(s,day=s.day)=>(s.cycles||[]).find(c=>day>=c.start&&day<=(c.end??c.start+(s.hasFridge===false?0:2)));
  D.cycleStatus=(s,day=s.day)=>D.cycle(s,day)?.status||(s.shoppingPolicy==='store-exact-v1'?(day>s.day?'pending':'needs_suggestion'):'legacy_unverified');
  D.usableLots=(s,day=s.day)=>{
    if(s.hasFridge!==false)return s.fridge.filter(i=>i.expiry>=day&&!String(i.origin||'').startsWith('purchase-daily:'));
    const active=new Set((s.logs||[]).filter(log=>log.day<=day&&day<=(log.coverageEnd??log.day))
      .map(log=>`purchase-daily:${s.planId}:${log.day}`));
    return s.fridge.filter(i=>i.expiry>=day&&active.has(i.origin));
  };
  D.usable=(s,key)=>D.usableLots(s).filter(i=>i.key===key).reduce((sum,i)=>sum+i.qty,0);
})();

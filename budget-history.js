(function(){
  'use strict';
  const amount=n=>Number.isSafeInteger(n)&&n>=0;
  function validate(s){
    if(s==null||s.hasPlan===false)return {status:'empty',message:'Chưa có kế hoạch để xem số liệu.'};
    if(!amount(s.budget)||s.budget<1||s.budget>100000000||!Number.isInteger(s.days)||s.days<1||s.days>365||
      !Number.isInteger(s.day)||s.day<1||s.day>s.days||!Array.isArray(s.logs)||
      !s.logs.every(l=>l&&Number.isInteger(l.day)&&l.day>=1&&l.day<=s.day&&amount(l.actual))||
      !amount(s.logs.reduce((n,l)=>n+l.actual,0)))
      return {status:'error',message:'Dữ liệu ngân sách hoặc thực chi không hợp lệ. Hãy kiểm tra kế hoạch đã lưu.'};
    return null;
  }
  function getSummary(s){
    const problem=validate(s);if(problem)return problem;
    if(s.finance)return {...s.finance};
    return {status:'error',message:'Chưa nhận được dữ liệu chu kỳ từ máy chủ. Hãy tải lại trang.'};
  }

  function getHistory(s){
    const problem=validate(s);if(problem)return problem;
    let comparedPlanned=0,comparedActual=0,excludedCount=0;
    const rows=s.logs.map((log,index)=>{
      const planned=log.plannedSource==='ingredients'&&amount(log.plannedPurchaseCost)?log.plannedPurchaseCost:null;
      if(planned===null)excludedCount++;else{comparedPlanned+=planned;comparedActual+=log.actual;}
      return {
        number:index+1,id:log.id,day:log.day,coverageEnd:log.coverageEnd,actual:log.actual,planned,
        difference:planned===null?null:planned-log.actual,
        dishes:log.dishes||null,items:log.items||null,storeLines:log.storeLines||null,
        names:log.names||null,dishIds:log.dishIds||null
      };
    }).reverse();
    return {status:'ready',rows,recordedTrips:rows.length,spent:s.logs.reduce((n,l)=>n+l.actual,0),
      comparedPlanned,comparedActual,difference:rows.length===excludedCount?null:comparedPlanned-comparedActual,excludedCount};
  }
  function getAccountHistory(plans){
    const invalid=()=>({status:'error',message:'Dữ liệu lịch sử mua không hợp lệ. Hãy tải lại trang.'});
    if(!Array.isArray(plans))return invalid();
    const rows=[];
    let spent=0,comparedPlanned=0,comparedActual=0,excludedCount=0;
    for(const plan of [...plans].reverse()){
      if(!plan||typeof plan.id!=='string'||!plan.id.trim()||!amount(plan.created_at))return invalid();
      const history=getHistory({hasPlan:true,budget:plan.budget,days:plan.days,day:plan.days,logs:plan.purchases});
      if(history.status!=='ready')return history;
      spent+=history.spent;comparedPlanned+=history.comparedPlanned;
      comparedActual+=history.comparedActual;excludedCount+=history.excludedCount;
      if(![spent,comparedPlanned,comparedActual,excludedCount].every(amount))return invalid();
      for(const row of [...history.rows].reverse())rows.push({...row,number:rows.length+1,
        planId:plan.id,planCreatedAt:plan.created_at,planDays:plan.days});
    }
    return {status:'ready',rows:rows.reverse(),plans:[...plans],recordedTrips:rows.length,spent,comparedPlanned,comparedActual,
      difference:rows.length===excludedCount?null:comparedPlanned-comparedActual,excludedCount};
  }
  function getPurchaseEstimate(list){
    if(!Array.isArray(list)||!list.every(i=>i&&amount(i.cost)))throw Error('Dự chi nguyên liệu không hợp lệ.');
    const total=list.reduce((n,i)=>n+i.cost,0);
    if(!amount(total))throw Error('Tổng dự chi nguyên liệu không hợp lệ.');
    return total;
  }
  window.BudgetHistory={getSummary,getHistory,getAccountHistory,getPurchaseEstimate};
})();

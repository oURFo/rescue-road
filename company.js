// Employer orders are tracked separately from voluntary work.
function hasEmployer() {
  return state.cert>0&&state.role>=1&&state.role<=3&&state.faction>=0&&state.faction<FACTIONS.length;
}
function companyPlan() {
  if (!hasEmployer()) return null;
  const month=Math.ceil(state.week/4);
  if (state.companyPlan?.faction!==state.faction) {
    state.companyPlan={faction:state.faction,month,weeks:[],warnings:0,lastReview:null};
  }
  const plan=state.companyPlan;
  if (plan.month!==month) {plan.month=month;plan.weeks=[];}
  return plan;
}
function issueCompanyOrder() {
  if (state.ending!==null) return null;
  const plan=companyPlan();
  if (!plan) return null;
  const existing=plan.weeks.find(order=>order.week===state.week);
  if (existing) return existing;
  const group=FACTIONS[state.faction][5];
  const eligible=CASES.slice(0,normalCaseCount).map((c,id)=>({c,id})).filter(({c})=>c[2]===group&&dutyRequirement(c)<=state.cert);
  const unplayed=eligible.filter(({id})=>!state.completed.some(([w,caseId])=>w===state.week&&id===caseId));
  const pool=unplayed.length?unplayed:eligible;
  const selected=pool[(state.week-1)%pool.length];
  const order={week:state.week,id:selected.id,status:state.ap===0?'excused':'pending'};
  plan.weeks.push(order);
  return order;
}
function currentCompanyOrder() {
  return hasEmployer()?state.companyPlan?.weeks.find(order=>order.week===state.week)??null:null;
}
function creditCompanyOrder(caseId,successful) {
  const order=currentCompanyOrder();
  if (order?.id!==caseId||order.status!=='pending') return;
  order.status=successful?'complete':'failed';
  log('公司指派'+(successful?'已完成':'未達勤務品質要求')+'：'+CASES[caseId][0]+'。');
}
function companyProgress(plan) {
  const closed=plan.weeks.filter(order=>order.status!=='excused');
  const remaining=plan.month*4-state.week;
  const all=closed.length+remaining;
  return {all,goal:Math.ceil(all*.75),complete:closed.filter(order=>order.status==='complete').length};
}
function closeCompanyWeek() {
  const order=currentCompanyOrder();
  if (order?.status==='pending') {
    order.status='missed';
    log('本週未完成公司指派：'+CASES[order.id][0]+'。');
  }
}
function reviewCompanyMonth(base) {
  const plan=companyPlan();
  if (!plan) return 0;
  const progress=companyProgress(plan);
  if (!progress.all) {
    plan.lastReview={label:'本月免考核',complete:0,goal:0,bonus:0};
    return 0;
  }
  const full=progress.complete===progress.all;
  const passed=progress.complete>=progress.goal;
  const bonus=Math.floor(base*(full?.20:passed?.08:0));
  const previousMerit=state.merit;
  state.merit=Math.max(0,state.merit+(full?10:passed?4:-10));
  const merit=state.merit-previousMerit;
  plan.warnings=passed?0:plan.warnings+1;
  const label=full?'超標':passed?'達標':'未達標';
  plan.lastReview={label,complete:progress.complete,goal:progress.goal,bonus};
  log('公司月考核 '+label+' · 完成 '+progress.complete+' / 目標 '+progress.goal+
      ' · 績效獎金 '+money(bonus)+' · 功績 '+(merit>0?'+':'')+merit+
      (passed?'':' · 暫停晉升資格'));
  return bonus;
}
function companyWarning() {
  return hasEmployer()&&(state.companyPlan?.warnings??0)>0;
}
function orderStatus(order) {
  return {pending:'待完成',complete:'已完成',failed:'未達品質要求',missed:'已逾期',excused:'本週免派單'}[order.status];
}
function companyScorecard() {
  const plan=companyPlan();
  const order=currentCompanyOrder();
  if (!plan||!order) return '';
  const progress=companyProgress(plan);
  const result=plan.lastReview;
  return '<section class="company-scorecard"><h3>本週公司指派</h3><div class="company-order-line"><b>'+
    (order.status==='excused'?'本週無需出勤':CASES[order.id][0])+'</b><span class="badge">'+orderStatus(order)+'</span></div>'+
    '<p>本週結束前，取得「完美出勤」或「小失誤」才算達成。</p>'+
    '<div class="company-order-line"><b>本月績效</b><strong>'+progress.complete+' / '+progress.goal+' 件</strong></div>'+
    meter(progress.goal?progress.complete/progress.goal*100:100)+
    '<p>達標獎金為底薪 8%，全數完成為 20%。未達標會扣功績，並暫停晉升資格。</p>'+
    (result?'<p>上月考核：'+result.label+' · 獎金 '+money(result.bonus)+'</p>':'')+
    (companyWarning()?'<p class="yellow">考核改善中。達成本月目標後恢復晉升資格。</p>':'')+'</section>';
}

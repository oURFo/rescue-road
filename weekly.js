const CITY_DUTIES = [
  ['完成跨院重症轉送','港區醫療大樓接收了永泰車組護送的個案，兩院完成交班。','完成夜間跨院接駁','東灣聯合醫院已簽收轉送紀錄，永泰車組返回駐地。','transfer'],
  ['完成河濱路跑駐點','迅捷隊在最後一名跑者抵達後撤收醫護站，清點器材並交還場地。','完成展演館醫護駐點','演出散場後，迅捷隊與場館確認勤務結束並回收備用器材。','event'],
  ['完成溪谷巡迴接送','仁心車組把最後一名乘客送回松巒里，並與在地衛生所核對下週班次。','完成偏鄉長照護送','仁心完成山城沿線的預約接送，照護站已接收回報。','rural'],
  ['完成園區工安支援','廠方解除隔離後，奧丁車組與園區醫護站完成交班。','完成工安聯合演練','奧丁與園區工安人員完成聯合演練，車組進入待命。','industry']
];

const CITY_ALERTS = [
  ['東灣大道發生追撞','民間派遣台收到轉運支援請求，請附近待命車組回報可出勤狀態。','道路事故支援已接手','值勤車組抵達東灣大道，接收端確認交接窗口。','transfer'],
  ['北渠橋周邊積水','部分接駁路線中斷，安置中心請求備援車組支援。','北渠啟用替代路線','調度中心已將接駁車組改派至西側入口。','disaster'],
  ['山城公路傳出擦撞','松巒里聯絡站請求支援，兩端接收點正在核對道路資訊。','山城接駁恢復','支援車組已交班，松巒里接駁恢復原有班次。','rural'],
  ['展演館外發出支援通報','活動散場時動線擁塞，館方加派人員協助疏導。','展演館完成撤收','場館與駐點醫護站核對紀錄，備援車組解除待命。','event'],
  ['臨海工業區請求工安支援','廠區已管制裝卸通道，園區救護站要求鄰近車組回報。','廠區完成支援交接','工安人員引導支援車組返站，裝卸通道重新開放。','industry'],
  ['港灣路口發生汽機車事故','轉運車組收到支援請求，調度員正在確認接收醫院。','港灣路口支援告一段落','交接完成後，接收單位回報備援車組可以返站。','handoff'],
  ['溪谷衛生所臨時請求接駁','雨勢改變原定路線，地方聯絡站請求增援車輛。','溪谷完成替代接駁','衛生所確認接送名冊與抵達狀態。','rural'],
  ['北渠安置中心通知增援待命','夜間撤離名冊更新，派遣台通知車組確認可支援時段。','安置中心更新待命安排','當晚接駁已結束，備援車組恢復一般排程。','disaster']
];

const CITY_STAMPS = ['週三 16:20','週六 19:45','週日 08:10'];
let weeklyTimer;

function makeWeekBulletin(week,factionId) {
  const companies=FACTIONS.map((_,id)=>id).filter(id=>id!==factionId);
  const companyId=companies[(week-1)%companies.length];
  const duty=CITY_DUTIES[companyId];
  const dutyVariant=(Math.floor((week-1)/companies.length)%2)*2;
  const [alert,message,update,followUp,image]=CITY_ALERTS[(week-1)%CITY_ALERTS.length];
  const offer=cityOpportunityForWeek(week+1);
  const upcoming=CITY_OPPORTUNITIES.find(item=>item.key===offer?.key);
  return {week,index:0,offer,events:[
    {kind:'勤務回報',title:FACTIONS[companyId][0]+duty[dutyVariant],detail:duty[dutyVariant+1],image:duty[4]},
    opportunityFeedback()??{kind:'支援通報',title:alert,detail:message,image},
    upcoming?{kind:'下週限時機會',title:upcoming.title,detail:upcoming.notice+' 下週開放 · '+upcoming.benefit+'。',image:upcoming.image}:
      {kind:'調度更新',title:update,detail:followUp,image}
  ]};
}
function startWeekBulletin() {
  if (state.weeklyBulletin||state.active||state.pendingMove||state.incident||tutorial) return;
  if (maybeIncident('week')) return;
  closeDrawer();
  state.weeklyBulletin=makeWeekBulletin(state.week,state.faction);
  playWeekBulletin();
}
function playWeekBulletin() {
  const bulletin=state.weeklyBulletin;
  if (!bulletin) return;
  clearTimeout(weeklyTimer);
  const {index,events,week}=bulletin;
  const current=events[index];
  const stamp=CITY_STAMPS[index];
  const status=events.slice(0,index+1).map((event,i)=>'<li'+(i===index?' aria-current="step"':'')+'>'+
    '<time>'+CITY_STAMPS[i]+'</time><span>'+esc(event.title)+'</span></li>').join('');
  view('week-bulletin','東灣市勤務通報',
    '<p class="bulletin-week">'+weekLabel(week)+' · 城市動態 <b>'+ (index+1)+' / '+events.length+'</b></p>'+
    '<article class="bulletin-card" role="status"><img src="'+sceneUrl('scenes/'+current.image+'.webp')+'" alt="">'+
    '<div class="bulletin-story"><p><time>'+stamp+'</time><span>'+current.kind+'</span></p><h3>'+esc(current.title)+'</h3>'+
    '<p>'+esc(current.detail)+'</p></div></article>'+
    '<ol class="bulletin-list" aria-label="本週已播報事件">'+status+'</ol>'+
    '<div class="bulletin-controls"><button data-bulletin="previous"'+(index?'':' disabled')+'>上一則</button>'+
    '<button data-bulletin="pause">'+(bulletin.paused?'繼續自動播放':'暫停')+'</button>'+
    '<button data-bulletin="next" class="primary">'+(index+1<events.length?'下一則':'進入下週')+'</button></div>');
  save();
  if (!bulletin.paused) {
    weeklyTimer=setTimeout(()=>{
      if (state.weeklyBulletin===bulletin&&drawer==='week-bulletin') bulletinControl('next');
    },Math.max(5500,current.detail.length*95));
  }
}
function bulletinControl(action) {
  const bulletin=state.weeklyBulletin;
  if (!bulletin||drawer!=='week-bulletin') return;
  if (action==='pause') bulletin.paused=!bulletin.paused;
  if (action==='previous') bulletin.index=Math.max(0,bulletin.index-1);
  if (action==='next') {
    if (bulletin.index+1===bulletin.events.length) {
      clearTimeout(weeklyTimer);
      bulletin.events.forEach((event,i)=>log('[城市通報] '+CITY_STAMPS[i]+' '+event.title+'。'+event.detail));
      state.cityOpportunity=bulletin.offer??cityOpportunityForWeek(bulletin.week+1);
      state.weeklyBulletin=null;
      advanceWeek();
      return;
    }
    bulletin.index++;
  }
  playWeekBulletin();
}

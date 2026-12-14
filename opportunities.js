const CITY_OPPORTUNITIES = [
  {key:'store-rush',title:'622 散場加班',image:'store-0',kind:'job',extra:1000,
    notice:'展演館散場客流增加，622 徵求一名支援晚班。',benefit:'一班薪資 NT$ 3,200'},
  {key:'training-visit',title:'救護站公開觀摩',image:'training-class',kind:'visit',stat:0,skill:0,
    notice:'東灣訓練中心安排旁聽名額，教官將帶領見習者觀察初評演練。',benefit:'免學費 · 專業 +2 · 創傷初評熟練度'},
  {key:'stretcher-visit',title:'器材室搬運觀摩',image:'training-lift',kind:'visit',stat:2,skill:20,
    notice:'仁心救護站開放擔架示範旁聽，見習者可跟著教官觀察分工。',benefit:'免學費 · 體魄 +2 · 搬運熟練度'},
  {key:'bridge',title:'北渠橋改道接駁',image:'disaster',kind:'duty',benefit:'成功追加公益聲望 +8',rep:8,
    notice:'北渠橋週末封閉，安置中心徵求另外一組合格車組，接手改道接駁。',
    mission:['北渠橋改道接駁','北渠安置中心',4,0,1,19,'臨時接收點已確認，原路段尚未開通。','與接收點核對名冊，依公告走替代路線。',[80,98,'120/80'],13]},
  {key:'race',title:'河濱夜跑備援',image:'event',kind:'duty',benefit:'成功發放加班津貼 NT$ 1,500',extra:1500,
    notice:'河濱夜跑報名超出預期，主辦方增設醫護站並徵召備援車組。',
    mission:['河濱夜跑備援','河濱公園',1,0,1,7,'主辦方已設妥加開的備援醫護站。','查核站點通訊與交班紀錄。',[88,98,'119/79'],12]},
  {key:'clinic',title:'溪谷巡迴接送',image:'rural',kind:'duty',benefit:'成功追加聲望 +5，累積搬運熟練度',rep:5,skill:20,
    notice:'溪谷衛生所加開巡迴門診，需要熟悉山區動線的車組協助接送。',
    mission:['溪谷巡迴接送','溪谷衛生所',2,0,1,20,'衛生所已備妥沿線三個接送點。','與搭檔核對接送順序及行車動線。',[83,97,'125/81'],15]},
  {key:'factory',title:'臨海工安聯合演練',image:'industry',kind:'duty',benefit:'成功追加創傷初評熟練度',skill:0,
    notice:'臨海工業區進行夜班安全演練，廠方邀請持證車組加入。',
    mission:['臨海工安聯合演練','臨海工業區',3,0,1,0,'廠區規劃了隔離動線與器材集結地。','完成演練分工，回報各組待命狀況。',[79,99,'120/80'],18]}
];
const normalCaseCount=CASES.length;
for (const opportunity of CITY_OPPORTUNITIES) {
  if (opportunity.mission) opportunity.caseId=CASES.push(opportunity.mission)-1;
}
function cityOpportunityForWeek(week) {
  if (week>240) return null;
  const candidates=CITY_OPPORTUNITIES.filter(item=>state.cert?item.kind==='duty':item.kind!=='duty');
  const item=candidates[(week-2)%candidates.length];
  return {key:item.key,week,status:'open'};
}
function currentOpportunity() {
  const offer=state.cityOpportunity;
  if (!offer||offer.week!==state.week) return null;
  const item=CITY_OPPORTUNITIES.find(candidate=>candidate.key===offer.key);
  return item?{...item,status:offer.status}:null;
}
function settleOpportunity(item,success) {
  if (currentOpportunity()?.key!==item.key||state.cityOpportunity.status!=='open') return '';
  state.cityOpportunity.status=success?'completed':'attempted';
  if (!success) return '限時支援已出勤，未取得額外獎勵。';
  if (item.extra) state.cash+=item.extra;
  if (item.rep) state.rep+=item.rep;
  if (item.skill!==undefined) gainSkill(item.skill,4);
  const equipment=grantGear(item.key);
  const result=item.title+' · '+item.benefit;
  log(result);
  return result+(equipment.length?' · 取得 '+equipment.join('、'):'');
}
function opportunityFeedback() {
  const item=currentOpportunity();
  if (!item) return null;
  const detail=item.status==='completed'?'你的參與已獲主辦方確認，這項活動完成。':
    item.status==='attempted'?'你已出勤，主辦方另安排支援車組處理未完成的部分。':
    item.kind==='duty'?'本週招募已截止，調度中心另派備援車組。':'本週招募已截止，名額由其他報名者遞補。';
  return {kind:'機會追蹤',title:item.title+' · 進度回報',detail,image:item.image};
}
function opportunityLink() {
  const item=currentOpportunity();
  return !tutorial&&item?.status==='open'?openButton('本週限時機會','city-opportunity'):'';
}
function opportunityView() {
  const item=currentOpportunity();
  if (!item) return view('city-opportunity','本週限時機會','<p>本週沒有可參與的限時項目。下次週播報會說明新的安排。</p>');
  const gearReward=GEAR.filter((gear,id)=>gear[3]===item.key&&!state.gearOwned?.includes(id)).map(gear=>gear[0]);
  const ready=available()&&!tutorial&&item.status==='open'&&(item.kind!=='duty'||state.cert>0);
  const action=item.kind==='duty'?button('查看支援勤務','prepare',item.caseId,!ready,'primary'):
    item.kind==='job'?button('開始支援晚班','city-job','',!ready,'primary'):
    button('參加觀摩','city-visit','',!ready,'primary');
  view('city-opportunity',item.title, '<figure class="playback-visual"><img src="'+sceneUrl('scenes/'+item.image+'.webp')+'" alt=""></figure>'+
    '<p>'+item.notice+'</p>'+row('本週限定 · 行動力 1 點',item.benefit)+
    (gearReward.length?'<p>首次成功另可取得 '+esc(gearReward.join('、'))+'。</p>':'')+
    (item.status==='open'?'':'<p>本週已處理此機會。</p>')+'<div class="action-line">'+action+'</div>');
}
function finishCityVisit() {
  const item=currentOpportunity();
  if (!item||item.kind!=='visit'||item.status!=='open'||!available()||tutorial) return;
  consume(1,5);
  state.stats[item.stat]=Math.min(100,state.stats[item.stat]+2);
  settleOpportunity(item,true);
  meetAfterAction('training',item.stat);
  opportunityView();
}

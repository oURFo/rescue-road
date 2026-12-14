// Automatic duty and part-time job playback, with checkpoints saved after each check.
const DUTY_STAGES = ['現場初評','處置與轉運','交班與結案'];
const JOB_STAGES = [
  ['到店交班','確認今日班表與待辦工作。'],
  ['補貨理架','補齊貨架，整理新到商品。'],
  ['結帳交班','結清本班帳務，領取打工薪資。']
];
const DUTY_OUTCOMES = [
  {label:'完美出勤',percent:100,merit:8,tone:'green'},
  {label:'小失誤',percent:75,merit:4,tone:'yellow'},
  {label:'無法勝任',percent:10,merit:-3,tone:'red'}
];
const JOB_WAGE = 2200;
const JOB_ENERGY = 10;
const difficultyLabels = ['簡單','中等','有點困難','艱難','無法完成'];
let playbackTimer;

function selectedPartner() {
  if (hasEmployer()) return NPCS[state.companyTeam?.captain]??null;
  const npc=NPCS[state.selectedPartner];
  return npc&&eligiblePartner(npc)?npc:null;
}
function dutyBase(c) {
  if (state.role>=3) return pay(c);
  const share=state.role===0?(state.rep>=150?1:.92):state.role===1?(state.faction===1?.56:.45):.68;
  return Math.floor(pay(c)*share);
}
function dutyRequirement(c) {
  return Math.max(c[4],SKILLS[c[5]][1]);
}
function dutyBag(c) {
  return SKILLS[c[5]][3];
}
function canRefill(bag) {
  return state.refill&&state.cash>=supplyCost(bag);
}

function dutyChecks(id,partner,hasSupply) {
  const c=CASES[id];
  const skill=c[5];
  const aptitude=SKILLS[skill][2];
  const stats=[[0,1],[aptitude,[1,0,1,1][aptitude]],[3,0]];
  const primary=[c[2]===2?7:0,skill,state.cert?21:7];
  const extraCrew=hasEmployer()?(state.companyTeam?.members??[]).filter(id=>id!==partner?.id).map(id=>NPCS[id]):[];
  return stats.map(([first,second],stage)=>{
    const id=primary[stage];
    const aptitude=(effectiveStat(first)*2+effectiveStat(second))/3;
    const penalty=(state.energy<20?24:state.energy<40?8:0)+(stage===1&&!hasSupply?36:0);
    const support=(partner?3+npcCert(partner)+(partner.skill===id?4:0):0)+
      extraCrew.reduce((total,npc)=>total+2+(npc.skill===id?2:0),0);
    const gear=state.equipment&&state.role>=2?5:0;
    const score=clamp(58+(aptitude-25)*.82+effectiveSkill(id)*4+support+gear-penalty-c[3]*10-c[4]*2+(c[9]??0),0,100);
    return {
      stats:STATS[first]+' '+effectiveStat(first)+'／'+STATS[second]+' '+effectiveStat(second),
      skill:SKILLS[id][0],level:effectiveSkill(id),skillId:id,score,missingSupply:stage===1&&!hasSupply,
      partner:[...(partner?[partner]:[]),...extraCrew].map(npc=>npc.name).join('、')
    };
  });
}
function dutyAverage(scores) {
  return (scores[0]+2*scores[1]+scores[2])/4;
}
function dutyDifficulty(c,id,partner) {
  if (state.cert<dutyRequirement(c)) return 4;
  const bag=dutyBag(c);
  const supply=bag<0||state.stock[bag]>0||canRefill(bag);
  const scores=dutyChecks(id,partner,supply).map(check=>check.score);
  const average=dutyAverage(scores);
  if (average+7<54||scores[1]+7<35) return 4;
  if (average>=88&&scores[1]>=74) return 0;
  if (average>=73&&scores[1]>=60) return 1;
  if (average>=60&&scores[1]>=45) return 2;
  return 3;
}
function difficultyBadge(index) {
  return '<span class="difficulty difficulty-'+index+'">'+difficultyLabels[index]+'</span>';
}
function dutyOutcome(scores) {
  const average=dutyAverage(scores);
  if (average>=81&&Math.min(...scores)>=60) return DUTY_OUTCOMES[0];
  if (average>=54&&scores[1]>=35) return DUTY_OUTCOMES[1];
  return DUTY_OUTCOMES[2];
}
function startDuty(id) {
  const c=CASES[id];
  if (!c||!state.cert||!available()||!duties().includes(id)||state.cert<dutyRequirement(c)||
      state.completed.some(([week,caseId])=>week===state.week&&caseId===id)) return;
  if (maybeIncident('duty',[id])) return;
  const bag=dutyBag(c);
  if (bag>=0&&!state.stock[bag]&&canRefill(bag)) {
    state.cash-=supplyCost(bag);
    state.stock[bag]=3;
  }
  const partner=selectedPartner();
  consume();
  state.active={kind:'mission',id,stage:0,partner:partner?.id??-1};
  openPlayback();
}
function partTimeView() {
  if (state.active) return dispatch();
  view('job','622 便利商店打工','<figure class="playback-visual"><img src="'+sceneUrl('scenes/store-0.webp')+'" alt="傍晚的 622 便利商店"></figure>'+
    '<p>'+(!state.cert?'取得 EMT-1 前，救護派遣尚未開放。可在便利商店領取薪資。':'整理貨架、支援結帳，再交班領薪。')+'</p>'+
    row('固定薪資',money(JOB_WAGE)+' · 行動力 1 點 · 精力 '+JOB_ENERGY+' 點')+
    '<div class="action-line">'+button('開始打工','start-job','',!available()||Boolean(tutorial&&tutorial.step!==0),'primary')+
    (state.cert?openButton('查看派遣','dispatch'):'')+opportunityLink()+'</div>');
}
function startJob(cityShift=false) {
  if (!available()||tutorial&&tutorial.step!==0) return;
  const item=cityShift?currentOpportunity():null;
  if (cityShift&&(tutorial||item?.kind!=='job'||item.status!=='open')) return;
  if (maybeIncident('job',[cityShift])) return;
  consume();
  state.active={kind:'job',stage:0,checks:[],cityKey:item?.key};
  teach(0);
  openPlayback();
}
function sceneUrl(path) {
  return EMBEDDED_SCENES[path]??path;
}
function missionFrames(c) {
  return ['scenes/'+EVENT_SCENES[c[2]]+'.webp','scenes/transit.webp','scenes/handoff.webp'];
}
function initMissionPlayback(a) {
  if (a.checks) return;
  const c=CASES[a.id];
  const bag=dutyBag(c);
  const checks=dutyChecks(a.id,NPCS[a.partner],bag<0||state.stock[bag]>0||a.stage>=2);
  a.checks=checks.map(check=>({...check,score:Math.round(clamp(check.score+Math.random()*14-7,0,100))}));
  // Earlier saves stored one cumulative score for the decision steps already completed.
  if (a.stage>0&&Number.isFinite(a.points)) {
    const previous=Math.round(clamp(a.points/(42*a.stage)*100,0,100));
    for (let i=0;i<a.stage;i++) a.checks[i].score=previous;
  }
}
function ticketLog(checks,count,isJob=false) {
  const heading='<h3 class="playback-log-heading">'+(isJob?'班次紀錄':'處理檢定')+'</h3>';
  if (!count) return heading+'<p class="storage-note">等待第一階段結果。</p>';
  return heading+'<ol class="playback-log" aria-label="階段紀錄">'+checks.slice(0,count).map((check,i)=>{
    const tone=isJob||check.score>=74?'green':check.score>=48?'yellow':'red';
    const result=isJob?'完成':check.score+'／100';
    const title=isJob?JOB_STAGES[i][0]:DUTY_STAGES[i];
    const factors=isJob?JOB_STAGES[i][1]:check.stats+' · '+check.skill+' Lv.'+check.level+(check.partner?' · 搭檔 '+check.partner:'')+(check.missingSupply?' · 補給不足':'');
    return '<li><div><b>'+title+'</b><small>'+factors+'</small></div><strong class="'+tone+'">'+result+'</strong></li>';
  }).join('')+'</ol>';
}
function playbackMarkup(a,title,frame,caption,detail,stages,finished=false) {
  const stage=finished?3:a.stage;
  const start=Math.round(stage/3*100);
  const end=Math.round(Math.min(stage+1,3)/3*100);
  const isJob=a.kind==='job';
  const indicator=isJob?'▣':'🚑';
  const duration=finished?0:playbackDuration();
  return '<figure class="playback-visual"><img src="'+sceneUrl(frame)+'" alt="'+esc(title)+'"><figcaption>'+caption+'</figcaption></figure>'+
    '<div class="playback-progress" role="progressbar" aria-label="'+(isJob?'打工進度':'救護車處理進度')+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+start+'">'+
    '<div class="playback-track" style="--from:'+start+'%;--to:'+end+'%;--duration:'+duration+'ms"><div class="playback-fill"><span aria-hidden="true">'+indicator+'</span></div></div>'+
    '<div class="playback-milestones">'+stages.map((name,i)=>'<span class="'+(i<=Math.min(stage,2)?'reached':'')+'">'+name+'</span>').join('')+'</div></div>'+
    (detail?'<p class="playback-detail">'+detail+'</p>':'');
}
function playbackDuration() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches?500:1350;
}
function stopPlayback() {
  clearTimeout(playbackTimer);
}
function openPlayback() {
  const a=state.active;
  if (!a||!['mission','job'].includes(a.kind)) return;
  stopPlayback();
  const isJob=a.kind==='job';
  const c=isJob?null:CASES[a.id];
  const suffix=isJob?'job-playing':'mission';
  if (!isJob) initMissionPlayback(a);
  const stages=isJob?JOB_STAGES.map(stage=>stage[0]):DUTY_STAGES;
  const frames=isJob?['scenes/store-0.webp','scenes/store-1.webp','scenes/store-2.webp']:missionFrames(c);
  const detail=isJob?JOB_STAGES[a.stage][1]:[c[6],c[7],'向接收端回報處理及監測紀錄。'][a.stage];
  const label=stages[a.stage];
  view(suffix,isJob?'622 便利商店打工':c[0],
    playbackMarkup(a,label,frames[a.stage],label,detail,stages)+ticketLog(a.checks,a.stage,isJob));
  save();
  playbackTimer=setTimeout(()=>{
    if (state.active!==a||drawer!==suffix||!dialog.open) return;
    if (isJob) a.checks.push({});
    else applyDutyCheck(a);
    if (a.stage===2) {
      if (isJob) finishJob(a);
      else finishDuty(a);
      return;
    }
    a.stage++;
    openPlayback();
  },playbackDuration());
}
function applyDutyCheck(a) {
  const check=a.checks[a.stage];
  const bag=dutyBag(CASES[a.id]);
  if (a.stage===1&&bag>=0&&state.stock[bag]>0) state.stock[bag]--;
  if (SKILLS[check.skillId][1]<=state.cert) gainSkill(check.skillId,check.score>=74?3:1);
}
function finishJob(a) {
  if (state.active!==a) return;
  state.active=null;
  consume(0,JOB_ENERGY);
  state.cash+=JOB_WAGE;
  const item=currentOpportunity();
  const bonus=item?.key===a.cityKey&&a.cityKey&&settleOpportunity(item,true)?item.extra:0;
  teach(1);
  log('622 便利商店打工 · 領取 '+money(JOB_WAGE));
  const encounter=meetAfterAction('job');
  save();
  const stages=JOB_STAGES.map(stage=>stage[0]);
  view('job-report','打工結算',
    playbackMarkup(a,'打工結算','scenes/store-3.webp','班次完成','',stages,true)+
    '<div class="playback-reward"><strong>領取薪資</strong><b>'+money(JOB_WAGE+bonus)+'</b></div>'+
    (encounter?'<p class="good" role="status">'+esc(encounter)+'</p>':'')+
    ticketLog(a.checks,3,true)+'<div class="action-line">'+button('回到勤務站','close','',false,'primary')+'</div>');
}

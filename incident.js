// Fictional disaster simulation. Colors, skill choices and outcomes are game mechanics.
const INCIDENTS=[
  {name:'東灣快速道路連環事故',scene:'mass-road',kind:'道路事故',desc:'快速道路多車事故。救護車組在封鎖線外集結。',aid:3,count:9,spots:[[17,20],[32,24],[49,17],[70,26],[85,34],[23,52],[47,60],[68,69],[83,75]]},
  {name:'海港展演館人群推擠事故',scene:'mass-arena',kind:'場館事故',desc:'散場通道壅塞，主辦方已開放廣場供救援。',aid:2,count:7,spots:[[18,54],[29,27],[43,44],[52,18],[64,62],[73,32],[87,57]]},
  {name:'臨海工業區裝卸平台事故',scene:'mass-industry',kind:'工安事故',desc:'裝卸平台局部倒塌，工安已隔離危險區。',aid:1,count:5,spots:[[21,29],[37,25],[49,53],[69,37],[82,64]]},
  {name:'北渠轉運站淹水撤離事故',scene:'mass-flood',kind:'撤離事故',desc:'積水阻斷轉運站出口，救護隊在可通行區接應。',aid:3,count:10,spots:[[18,20],[35,18],[53,19],[79,26],[29,40],[57,42],[80,48],[18,67],[43,73],[71,70]]},
  {name:'西堤高架遊覽車追撞',scene:'mass-road',kind:'道路事故',desc:'遊覽車乘客分散在匝道出口，幾名乘客仍困在車旁。救護車由下匝道接應。',aid:3,count:10,
    spots:[[14,23],[30,18],[59,21],[80,22],[85,43],[21,50],[40,54],[59,58],[73,70],[30,75]],
    profiles:[9,3,7,6,4,1,2,8,5,0],hp:[38,52,32,62,80,72,40,75,54,46]},
  {name:'濱海運動會觀眾席坍塌',scene:'mass-arena',kind:'場館事故',desc:'臨時看台倒塌，傷患分散在看台出口和廣場中央。救護車在廣場入口集結。',aid:2,count:8,
    spots:[[20,20],[36,31],[65,19],[83,32],[21,50],[48,48],[70,61],[35,69]],
    profiles:[6,4,0,1,3,8,5,7],hp:[56,65,33,78,60,72,44,38]},
  {name:'東港冷鏈倉庫貨架倒塌',scene:'mass-industry',kind:'工安事故',desc:'冷鏈倉庫內的貨架倒塌，工安人員已清出通道。多名作業員有外傷或受困。',aid:2,count:6,
    spots:[[19,23],[42,23],[73,26],[22,60],[61,48],[77,67]],
    profiles:[3,4,0,6,2,9],hp:[50,69,34,65,43,51]},
  {name:'南岸渡船碼頭撤離事故',scene:'mass-flood',kind:'撤離事故',desc:'暴雨淹進候船區。撤離時多名旅客滑倒或受困，救護車由碼頭聯外道路進場。',aid:3,count:9,
    spots:[[13,24],[33,19],[52,27],[83,28],[19,48],[43,50],[63,45],[32,71],[73,66]],
    profiles:[9,5,4,7,8,3,0,1,6],hp:[47,39,70,37,82,55,44,65,68]}
];
const FIELD_PROBLEMS={
  abdomen:{label:'左腹部出血',skills:[1],risk:.24},
  leg:{label:'右小腿出血',skills:[2,1],risk:.20},
  breath:{label:'呼吸微弱',skills:[10,14,15],risk:.24},
  trapped:{label:'右腳受困，無法自行移動',skills:[20,4],risk:.08},
  neck:{label:'後頸疼痛，轉頭受限',skills:[3],risk:.06},
  weak:{label:'皮膚冰冷、冒汗',skills:[13],risk:.12}
};
const FIELD_PROFILES=[
  {problems:['abdomen','breath'],response:'無反應',complaint:''},
  {problems:['leg','neck'],response:'有回應',complaint:'右小腿很痛，後頸也痛。'},
  {problems:['breath','abdomen','weak'],response:'反應遲緩',complaint:'我喘不過氣，左邊肚子很痛。'},
  {problems:['neck','trapped'],response:'有回應',complaint:'我的腳卡住了，脖子一動就痛。'},
  {problems:['leg','trapped'],response:'有回應',complaint:'小腿好痛，腳抽不出來。'},
  {problems:['breath','leg'],response:'反應遲緩',complaint:'胸口很悶，右腿也痛。'},
  {problems:['trapped','neck'],response:'有回應',complaint:'我的腳卡住了，後頸很痛。'},
  {problems:['abdomen','breath','neck'],response:'無反應',complaint:''},
  {problems:['neck','leg'],response:'有回應',complaint:'右腿在流血，後頸也痛。'},
  {problems:['breath','trapped'],response:'反應遲緩',complaint:'我呼吸很吃力，右腳卡住了。'}
];
const FIELD_TIME=78;
// Simulation values use real seconds for movement and balance. The incident clock displays game time.
const FIELD_CLOCK_RATE=10;
const FIELD_INTERACTION_SECONDS=2;
const FIELD_ARRIVAL_SPACING=6;
const FIELD_POST_ARRIVAL_GRACE=5;
const FIELD_SUPPORT_WAIT=6;
const FIELD_WEEK_CHANCE=.35;
const FIELD_INITIAL_HP=[46,72,27,58,85,38,67,32,74,42];
const FIELD_AMBULANCE={x:50,y:89};
const FIELD_LOADING_RANGE=6;
const FIELD_SKILL_SECONDS={1:4,2:3,3:5,4:7,10:3,13:6,14:5,15:7,20:5};
const FIELD_COLORS=['green','yellow','red','black'];
const FIELD_LABELS=['綠牌 · 可等候','黃牌 · 需關注','紅牌 · 需優先','黑牌 · 無生命反應'];
const FIELD_SIGNS=['可自行移動，能清楚回答。','無法自行走動，仍有回應。','呼喚反應微弱，狀態急速下滑。','無生命反應。'];
const FIELD_VITALS=[
  {label:'心跳',keys:['abdomen','leg','weak','breath']},
  {label:'血壓',keys:['abdomen','leg','weak']},
  {label:'血氧',keys:['breath']},
  {label:'呼吸頻率',keys:['breath']}
];
let fieldTimer;
let fieldLast=0;
let fieldPaint=0;
let fieldInput={};
let fieldStick={x:0,y:0};
let fieldPrompt=null;
let fieldSelection=null;
let skipIncident=false;

function maybeIncident(action,args=[]) {
  if (action!=='week'||skipIncident||screen!=='game'||tutorial||state.cert<1||state.active||state.incident||state.ending!==null||
      state.weeklyBulletin||state.pendingMove||state.hospital||state.week>=240) return false;
  const first=state.incidentCount===0;
  const nextWeek=state.incidentNextWeek??0;
  if (state.week<nextWeek||Math.random()>=FIELD_WEEK_CHANCE) return false;
  const template=drawIncidentTemplate(first);
  const plan=INCIDENTS[template];
  const fixed=state.companyTeam?.members??[];
  const pool=[...new Set([...fixed,...NPCS.filter(n=>!n.chief&&npcCert(n)>=1).map(n=>n.id)])];
  const randomPool=pool.filter(id=>!fixed.includes(id)).sort((a,b)=>((a+state.week*7)%NPCS.length)-((b+state.week*7)%NPCS.length));
  const members=[...fixed,...randomPool].slice(0,plan.aid);
  state.incidentCount++;
  state.incidentNextWeek=state.week+3;
  state.incident={
    template, status:'brief', role:'aid', practice:first?1:0, resume:{action,args}, time:FIELD_TIME,elapsed:0, player:{...FIELD_AMBULANCE},
    patients:plan.spots.map(([x,y],i)=>({x,y,hp:plan.hp?.[i]??FIELD_INITIAL_HP[i],
      marked:null,done:false,dead:false})),
    npcs:members.map((id,i)=>({id,x:FIELD_AMBULANCE.x+(i-1)*8,y:FIELD_AMBULANCE.y-6,target:null})),
    saves:0,deaths:0,correct:0,errors:0,contributions:0,score:0,message:'等待部署。'
  };
  assignFieldDeployment(state.incident);
  closeDrawer();save();showIncident();
  return true;
}
function assignFieldDeployment(e) {
  e.role=state.cert>=2&&Math.random()<.5?'triage':'aid';
  e.triageStarted=e.role==='triage';
  e.deploymentAssigned=true;
  e.npcs.forEach((n,i)=>{n.arrivalAt=(e.triageStarted?5:0)+i*FIELD_ARRIVAL_SPACING;});
  e.reinforcementsAt=e.npcs.at(-1)?.arrivalAt??0;
  e.time=FIELD_TIME+e.reinforcementsAt;
}
function fieldDeteriorationAt(e) {
  return e.deploymentAssigned?e.reinforcementsAt+FIELD_POST_ARRIVAL_GRACE:0;
}
function fieldProblemCert(problem) {
  return Math.min(...FIELD_PROBLEMS[problem.key].skills.map(id=>SKILLS[id][1]));
}
function fieldSupportOption(e) {
  if (e.practice||e.supportRequested||distance(e.player,FIELD_AMBULANCE)>FIELD_LOADING_RANGE) return null;
  const teamCert=Math.max(state.cert,...e.npcs.map(n=>npcCert(NPCS[n.id])));
  const required=Math.max(teamCert,...e.patients.filter(p=>!p.dead&&!p.done).flatMap(p=>openProblems(p).map(fieldProblemCert)));
  if (required<=teamCert) return null;
  const responder=NPCS.filter(n=>npcCert(n)>=required&&!e.npcs.some(member=>member.id===n.id))
    .sort((a,b)=>Number(a.chief)-Number(b.chief)||npcCert(a)-npcCert(b))[0];
  return responder?{responder,teamCert,required}:null;
}
function requestFieldSupport(e) {
  const option=fieldSupportOption(e);
  if (!option) return;
  const {responder,teamCert,required}=option;
  e.supportRequested=true;
  e.npcs.push({id:responder.id,...FIELD_AMBULANCE,target:null,arrivalAt:e.elapsed+FIELD_SUPPORT_WAIT,supportCertGap:teamCert});
  e.message='已請求 '+CERT[required]+' 高級支援，預計 '+fieldGameSeconds(FIELD_SUPPORT_WAIT)+' 秒後抵達。';
  save();showIncident();
}
function drawIncidentTemplate(first) {
  const last=state.lastIncidentTemplate??INCIDENTS.findIndex(plan=>plan.name===state.incidentArchive?.[0]?.name);
  if (!state.incidentDeck?.length) {
    state.incidentDeck=INCIDENTS.map((_,index)=>index).filter(index=>!first||index!==0);
  }
  const available=state.incidentDeck.filter(index=>index!==last);
  const template=first?0:available.length?available[Math.floor(Math.random()*available.length)]:state.incidentDeck[0];
  if (!first) state.incidentDeck.splice(state.incidentDeck.indexOf(template),1);
  state.lastIncidentTemplate=template;
  return template;
}
function distance(a,b) {
  return Math.hypot(a.x-b.x,(a.y-b.y)*.65);
}
function fieldSeverity(p) {
  return p.dead?3:p.hp<40?2:p.hp<68?1:0;
}
function fieldProfile(e,index) {
  const profile=INCIDENTS[e.template].profiles?.[index]??(index===6?6:(index+e.template*2)%FIELD_PROFILES.length);
  return FIELD_PROFILES[profile];
}
function openProblems(p) {
  return p.problems.filter(problem=>!problem.resolved);
}
function fieldResponse(p,profile) {
  if (p.dead||p.hp<18||profile.response==='無反應'&&openProblems(p).some(problem=>problem.key==='breath')) return '無反應';
  return p.hp<40?'反應遲緩':profile.response==='無反應'?'反應遲緩':profile.response;
}
function fieldVitals(p) {
  if (p.dead) return FIELD_VITALS.map(()=>({value:'—',abnormal:false}));
  const keys=new Set(openProblems(p).map(problem=>problem.key));
  const bleeding=keys.has('abdomen')||keys.has('leg');
  const breathing=keys.has('breath');
  const deficit=100-p.hp;
  const systolic=Math.round(124-deficit*.43-(bleeding?12:0));
  const pulse=Math.round(75+deficit*.43+(bleeding?13:0));
  const oxygen=Math.round(99-deficit*.09-(breathing?10:0));
  const respiration=Math.round(breathing?Math.max(5,13-deficit*.07):16+deficit*.08);
  return [
    {value:pulse+' bpm',abnormal:!p.done&&pulse>100},
    {value:systolic+'/'+Math.round(systolic*.64)+' mmHg',abnormal:!p.done&&systolic<100},
    {value:oxygen+'%',abnormal:!p.done&&oxygen<94},
    {value:respiration+' 次／分',abnormal:!p.done&&(respiration<12||respiration>23)}
  ];
}
const fieldGameSeconds=seconds=>seconds*FIELD_CLOCK_RATE;
function fieldTime(seconds) {
  const gameSeconds=fieldGameSeconds(Math.floor(seconds));
  return Math.floor(gameSeconds/60)+':'+String(gameSeconds%60).padStart(2,'0');
}
function initFieldHistory(e) {
  e.patients.forEach((p,i)=>{
    const profile=fieldProfile(e,i);
    p.problems??=profile.problems.map(key=>({key,resolved:p.done}));
    if (p.initial) return;
    const initial={hp:INCIDENTS[e.template].hp?.[i]??FIELD_INITIAL_HP[i],problems:profile.problems.map(key=>({key,resolved:false}))};
    p.initial={response:fieldResponse(initial,profile),vitals:fieldVitals(initial).map(v=>v.value),
      problems:profile.problems.map(key=>FIELD_PROBLEMS[key].label)};
    p.historyPartial=e.elapsed>0||p.marked!=null||p.done||p.dead;
  });
}
function recordFieldEvent(e,p,actor,message) {
  if (e.practice) return;
  (p.history??=[]).push({at:Math.floor(e.elapsed),actor,message});
}
function archiveFieldIncident(e) {
  const archive=state.incidentArchive??=[];
  const existing=archive.find(record=>record.id===state.incidentCount);
  if (existing) return existing;
  const record={id:state.incidentCount,name:INCIDENTS[e.template].name,week:state.week,elapsed:e.elapsed,rating:e.rating,reward:e.reward,
    patients:e.patients.map(p=>({initial:p.initial,events:p.history??[],partial:p.historyPartial,complaint:p.complaint,
      marked:p.marked,outcome:p.evacuated?'已後送':p.dead?'死亡':p.done?'穩定待後送':'未穩定',
      pending:p.problems.filter(problem=>!problem.resolved).map(problem=>FIELD_PROBLEMS[problem.key].label)}))};
  archive.unshift(record);
  return record;
}
function fieldRecordDetails(record) {
  return '<div class="field-record-patients">'+record.patients.map((p,i)=>{
    const vitals=FIELD_VITALS.map(({label},j)=>label+' '+p.initial.vitals[j]).join(' · ');
    const sequence=p.events.map(event=>'<li><time>'+fieldTime(event.at)+'</time> '+esc(event.actor)+' · '+esc(event.message)+'</li>').join('');
    return '<details class="field-record"><summary>傷患 '+(i+1)+' · '+esc(p.outcome)+'</summary>'+
      '<p><b>初始狀況</b> · '+esc(p.initial.response)+' · '+esc(p.initial.problems.join('、'))+'</p><p>'+esc(vitals)+'</p>'+
      (p.complaint?'<p><b>主訴</b> · '+esc(p.complaint)+'</p>':'')+
      (p.marked!=null?'<p><b>檢傷牌色</b> · '+FIELD_LABELS[p.marked]+'</p>':'')+
      (p.pending.length?'<p><b>未處理問題</b> · '+esc(p.pending.join('、'))+'</p>':'')+
      '<p><b>處置紀錄</b></p>'+(sequence?'<ol class="field-record-timeline">'+sequence+'</ol>':'<p>沒有處置紀錄。</p>')+
      (p.partial?'<p>此事故在更新前已開始，部分處置只有結案狀態。</p>':'')+'</details>';
  }).join('')+'</div>';
}
function fieldIncidentArchive() {
  const archive=state.incidentArchive??[];
  if (!archive.length) return '';
  return '<section class="field-archive"><h3>突發事件詳情</h3>'+archive.map(record=>
    '<details class="field-record"><summary>第 '+record.week+' 週 · '+esc(record.name)+' · '+fieldTime(record.elapsed)+
    '</summary>'+(record.rating?'<p>救援表現優秀'+(record.reward?' · 獲得 '+esc(record.reward):'')+'</p>':'')+
    fieldRecordDetails(record)+'</details>').join('')+'</section>';
}
const fieldJobTime=job=>Math.max(0,job.duration-job.elapsed);
const fieldJobLabel=job=>({ask:'詢問主訴',mark:'判定檢傷分類',lift:'抬上擔架',handoff:'上車後送'}[job.action]??SKILLS[job.skill][0]);
function fieldCarrier(e,index) {
  if (e.carry===index) return e.player;
  return e.npcs.find(n=>n.carry===index);
}
function fieldCanLift(e,index) {
  const p=e.patients[index];
  return p?.done&&!p.dead&&!p.evacuated&&!fieldCarrier(e,index)&&
    ![e.job,...e.npcs.map(n=>n.job)].some(job=>job?.action==='lift'&&job.index===index);
}
function makeFieldTransfer(action,index) {
  return {action,index,elapsed:0,duration:FIELD_INTERACTION_SECONDS};
}
function fieldJobProgress(job) {
  return '<progress max="'+job.duration+'" value="'+job.elapsed+'" aria-label="'+fieldJobLabel(job)+'進度"></progress>';
}
function fieldNodes(e) {
  const patients=e.patients.map((p,i)=>'<button type="button" class="patient" data-patient="'+i+'" aria-label="傷患 '+(i+1)+'"><span>'+(i+1)+'</span></button>').join('');
  const teammates=e.npcs.map((n,i)=>'<span class="field-responder field-npc" data-npc="'+i+'" title="'+esc(NPCS[n.id].name)+'" aria-hidden="true">'+(i+1)+'</span>').join('');
  return '<span class="field-ambulance" id="field-ambulance"><b aria-hidden="true">✚</b> 救護車 · 後送點</span>'+
    patients+teammates+'<span class="field-responder field-player" aria-label="玩家">你</span>';
}
const fieldButton=(label,action,value='',disabled=false)=>'<button type="button" data-field="'+action+'" data-value="'+value+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
function fieldObservation(label,index,code,selected,content=label) {
  return '<button type="button" class="field-observation" data-field="observe" data-value="'+(index*100+code)+
    '" aria-pressed="'+Boolean(selected)+'">'+content+'</button>';
}
function fieldTreatmentMenu(e,p,index,code) {
  const vital=FIELD_VITALS[code-10];
  const label=vital?.label??(code===20?'意識狀態':FIELD_PROBLEMS[p.problems[code].key].label);
  const title='<div class="field-selection-title"><b>'+label+'</b>'+fieldButton('收合','dismiss')+'</div>';
  if (e.role==='triage'&&p.marked===null&&!p.done) {
    return title+FIELD_LABELS.map((item,i)=>fieldButton(item,'mark',index*100+i)).join('');
  }
  if (e.role!=='aid'||p.dead||p.done) return title;
  const keys=vital?.keys??(code===20?['breath','weak','abdomen','leg']:null);
  const choices=p.problems.map((problem,slot)=>{
    if (problem.resolved||(keys?!keys.includes(problem.key):slot!==code)) return '';
    const definition=FIELD_PROBLEMS[problem.key];
    const assigned=e.npcs.some(n=>n.job?.index===index&&n.job.slot===slot);
    return '<div class="field-treatment-group">'+(keys||assigned?'<span class="field-assigned">'+definition.label+
      (assigned?' · NPC 處置中':'')+'</span>':'')+definition.skills.map(id=>{
      const [name,cert]=SKILLS[id];
      const requirement=cert>state.cert?' · 需 '+CERT[cert]:'';
      return fieldButton(name+' · '+fieldGameSeconds(FIELD_SKILL_SECONDS[id])+' 秒'+requirement,'treat',index*1000+slot*100+id,assigned||Boolean(requirement));
    }).join('')+'</div>';
  }).join('');
  return title+(choices||'<p class="field-assigned">目前沒有對應的處置。</p>');
}
function showIncident() {
  const e=state.incident;
  if (!e) return;
  fieldSelection=null;
  initFieldHistory(e);
  if (e.status==='brief'&&!e.deploymentAssigned) {assignFieldDeployment(e);save();}
  e.triageStarted??=e.role==='triage';
  if (e.job?.action==='mark') {
    const {index,color}=e.job;
    e.job=null;
    fieldMarkPatient(e,e.patients[index],color);
    save();
  }
  cancelAnimationFrame(fieldTimer);
  const plan=INCIDENTS[e.template];
  const overlay=$('incident-screen');
  overlay.dataset.phase=e.status;
  if (!overlay.open) overlay.showModal();
  document.body.dataset.incident='yes';
  const title='<div class="field-head"><div><span class="field-overline">緊急徵召 · '+plan.kind+'</span><h2>'+plan.name+'</h2></div><div class="field-clock" id="field-clock"></div></div>';
  if (e.status==='brief') {
    overlay.innerHTML=title+'<div class="field-map field-preview" style="background-image:url(\''+sceneUrl('scenes/'+plan.scene+'.webp')+'\')">'+
      '<svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M8 55 L8 15 L20 7 L84 7 L93 19 L93 49 L80 55 Z"/></svg></div>'+
      '<div class="field-panel"><p>'+plan.desc+'</p><p>'+e.patients.length+' 名傷患 · '+(e.npcs.length+1)+' 名救護員（含你）</p>'+
      '<p><b>分派 '+(e.role==='triage'?'檢傷員':'現場急救員')+'</b> · '+(e.role==='triage'?'你是第一位到場的救護員。':'你與首批車組一起到場。')+
      (e.reinforcementsAt?' 支援車組會陸續抵達。':'')+'</p>'+
      (e.practice?'<p>首次徵召將先在現場練習。正式救援開始後，其餘車組才會抵達。</p>':
      '<p>全隊從救護車旁出發。靠近傷患處置，穩定後用擔架搬回救護車後送。</p>')+
      '<p>現實 1 秒等於遊戲內 10 秒。</p><div class="field-actions">'+fieldButton('以'+(e.role==='triage'?'檢傷員':'急救人員')+'進場','begin')+'</div></div>';
  } else if (e.status==='report') {
    const record=archiveFieldIncident(e);
    save();
    const alive=e.patients.length-e.deaths;
    const pending=e.patients.filter(p=>!p.done&&!p.dead).length;
    const evacuated=e.patients.filter(p=>p.evacuated).length;
    overlay.innerHTML=title+'<div class="field-panel"><h3>現場任務結算</h3><p>救援耗時 '+fieldTime(e.elapsed)+'</p><p>存活 '+alive+'／'+e.patients.length+' · 死亡 '+e.deaths+
      ' · 已後送 '+evacuated+' · 穩定待後送 '+(e.saves-evacuated)+' · 未穩定 '+pending+(e.triageStarted?' · 正確檢傷 '+e.correct:'')+'</p>'+
      '<p>聲望 '+(e.score>=0?'+':'')+e.score+' · 個人有效行動 '+(e.contributions??0)+' 次。救援紀錄已寫入勤務紀錄。</p>'+
      (e.rating?'<p><b>救援表現優秀</b>'+(e.reward?' · 獲得 '+esc(e.reward):'')+'</p>':'')+fieldButton('繼續原行程','resume')+
      '<details class="field-record"><summary>查看逐名傷患詳情</summary>'+fieldRecordDetails(record)+'</details></div>';
  } else {
    overlay.innerHTML=title+'<div class="field-legend"><b id="field-role"></b><span>□ 傷患　● 救護員</span><span id="field-count"></span></div>'+
      '<p id="field-arrivals" class="field-arrivals" aria-live="polite"></p>'+
      '<div class="field-layout"><div class="field-map" id="field-map" aria-label="大量傷患現場圖" style="background-image:url(\''+sceneUrl('scenes/'+plan.scene+'.webp')+'\')">'+
      '<svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M8 55 L8 15 L20 7 L84 7 L93 19 L93 49 L80 55 Z"/><path class="field-route" d="M50 55 V37 L28 22 M50 37 L75 20"/></svg>'+
      fieldNodes(e)+'</div><div class="field-panel field-live"><div id="field-coach" class="field-coach" aria-live="polite" hidden></div>'+
      '<p id="field-tip"></p><div id="field-monitor"></div><div id="field-work" hidden></div><p id="field-message" aria-live="polite"></p>'+
      '<div class="field-actions" id="field-options"></div></div>'+
      '<div class="field-bottom"><div class="field-joystick" aria-label="移動搖桿" role="img"><span></span></div></div></div>';
    fieldLast=performance.now();
    fieldPaint=0;
    fieldTimer=requestAnimationFrame(tickIncident);
    updateField();
  }
}
function updateField() {
  const e=state.incident;
  if (!e||e.status!=='live') return;
  $('field-clock').textContent='已經過 '+fieldTime(e.elapsed)+' · '+(e.practice?'教學中':'剩餘 '+fieldTime(Math.ceil(e.time)));
  $('field-role').textContent=e.role==='triage'?'檢傷員 · 已掛牌 '+e.patients.filter(p=>p.marked!=null).length+'／'+e.patients.length:'現場急救員';
  $('field-count').textContent='已後送 '+e.patients.filter(p=>p.evacuated).length+'／'+e.patients.length+' · 死亡 '+e.deaths;
  const waiting=e.npcs.filter(n=>(n.arrivalAt??0)>e.elapsed);
  const arrivalText='到場 '+(e.npcs.length+1-waiting.length)+'／'+(e.npcs.length+1)+(waiting.length?
    ' · 下一組支援 '+fieldGameSeconds(Math.ceil(Math.min(...waiting.map(n=>n.arrivalAt))-e.elapsed))+' 秒後抵達'+(e.practice?'（教學暫停）':''):
    e.elapsed<fieldDeteriorationAt(e)?' · 全員到齊，傷況將在 '+fieldGameSeconds(Math.ceil(fieldDeteriorationAt(e)-e.elapsed))+' 秒後開始變化':' · 全員到齊');
  const arrivalLine=$('field-arrivals');
  if (arrivalLine.textContent!==arrivalText) arrivalLine.textContent=arrivalText;
  const map=$('field-map');
  const place=(selector,point)=>{const node=map.querySelector(selector);node.style.left=point.x+'%';node.style.top=point.y+'%';return node;};
  const near=nearestPatient(e);
  e.patients.forEach((p,i)=>{
    const carrier=fieldCarrier(e,i);
    const node=place('[data-patient="'+i+'"]',carrier?{x:carrier.x+1.4,y:carrier.y-4}:p);
    node.hidden=Boolean(p.evacuated);
    node.dataset.carried=String(Boolean(carrier));
    const category=e.role==='triage'?p.marked:fieldSeverity(p);
    node.dataset.tone=p.done?'stable':category===null?'unknown':FIELD_COLORS[category];
    node.dataset.near=String(near===i);
    node.dataset.guide=String(Boolean(e.practice&&e.practice<4&&i===6));
    node.setAttribute('aria-label','傷患 '+(i+1)+(p.dead?'，死亡':carrier?'，搬運中':p.done?'，已穩定待後送':''));
  });
  place('#field-ambulance',FIELD_AMBULANCE).dataset.ready=String(e.carry!=null&&distance(e.player,FIELD_AMBULANCE)<=FIELD_LOADING_RANGE);
  paintResponders(e);
  paintFieldJobs(e,map);
  if ($('field-message').textContent!==e.message) $('field-message').textContent=e.message;
  if (fieldPrompt!==null&&(e.patients[fieldPrompt].evacuated||distance(e.player,e.patients[fieldPrompt])>11)) fieldPrompt=null;
  const index=e.job?.index??e.carry??fieldPrompt??near;
  const p=e.patients[index];
  const profile=p?fieldProfile(e,index):null;
  const response=p?fieldResponse(p,profile):'';
  $('field-tip').textContent=p?'傷患 '+(index+1)+' · '+(p.dead?'已死亡':fieldCarrier(e,index)?'搬運中':p.done?'已穩定，待後送':'監測已連接'):'移動到傷患旁，監測面板會自動開啟。';
  const monitor=$('field-monitor');
  const patientKey=String(index??'');
  if (monitor.dataset.patientKey!==patientKey) {
    monitor.dataset.patientKey=patientKey;
    monitor.parentElement.scrollTop=0;
  }
  const values=p?fieldVitals(p):[];
  if (fieldSelection?.index!==index) fieldSelection=null;
  const canObserve=p&&!e.job&&e.practice!==4&&!p.done&&(e.role==='triage'?p.marked===null:!p.dead);
  const code=fieldSelection?.code;
  const markup=p?'<dl class="field-vitals">'+FIELD_VITALS.map(({label},i)=>{
    const value='<span data-vital="'+i+'"></span>';
    const interactive=canObserve&&values[i].abnormal;
    return '<div data-abnormal="'+values[i].abnormal+'"><dt'+(interactive?' class="field-vital-heading"':'')+'>'+label+'</dt><dd>'+
      (interactive?fieldObservation(label,index,10+i,code===10+i,
        '<span class="field-vital-label">'+label+'</span>'+value):value)+'</dd></div>';
  }).join('')+'</dl>'+
    '<p class="field-response">'+(canObserve&&response!=='有回應'?
      fieldObservation('意識狀態 · '+response,index,20,code===20):'意識狀態 · '+response)+'</p>'+
    (e.role==='triage'?'<p>'+FIELD_SIGNS[fieldSeverity(p)]+'</p>':'')+
    '<ul class="field-problems">'+p.problems.map((problem,slot)=>{
      const label=FIELD_PROBLEMS[problem.key].label;
      return '<li data-resolved="'+problem.resolved+'">'+
        (canObserve&&!p.dead&&!problem.resolved?fieldObservation(label,index,slot,code===slot):
          label+(problem.resolved?' · 已處理':''))+'</li>';
    }).join('')+'</ul>'+
    '<dl class="field-complaint"><dt>主訴</dt><dd>'+esc(p.complaint??'')+'</dd></dl>':'';
  if (monitor.dataset.markup!==markup) {monitor.dataset.markup=markup;monitor.innerHTML=markup;}
  values.forEach(({value},i)=>{
    const node=monitor.querySelector('[data-vital="'+i+'"]');
    if (node.textContent!==value) node.textContent=value;
  });
  const work=$('field-work');
  const jobs=[...(e.job?[['你',e.job]]:[]),
    ...e.npcs.filter(n=>n.job?.index===index).map(n=>[NPCS[n.id].name,n.job])];
  work.hidden=!jobs.length;
  work.innerHTML=jobs.map(([name,job])=>'<div class="field-job"><span>'+esc(name)+' · '+fieldJobLabel(job)+'</span><span>'+
    Math.ceil(fieldGameSeconds(fieldJobTime(job)))+' 秒</span>'+fieldJobProgress(job)+'</div>').join('');
  let choices='';
  if (e.job) {
    choices=fieldButton('中止'+fieldJobLabel(e.job),'interrupt');
  } else if (e.carry!=null) {
    const atAmbulance=distance(e.player,FIELD_AMBULANCE)<=FIELD_LOADING_RANGE;
    choices=atAmbulance?fieldButton('上車後送 · '+fieldGameSeconds(FIELD_INTERACTION_SECONDS)+' 秒','handoff',e.carry):
      '<p class="field-assigned">沿地圖移動到救護車後送點。</p>';
    choices+=fieldButton('放下擔架','drop');
  } else if (p) {
    if (!p.dead&&!p.asked&&!fieldCarrier(e,index)&&e.practice!==4) choices=fieldButton('詢問主訴 · '+fieldGameSeconds(FIELD_INTERACTION_SECONDS)+' 秒','ask',index);
    if (!e.practice&&fieldCanLift(e,index)) choices+=fieldButton('搬運傷患 · '+fieldGameSeconds(FIELD_INTERACTION_SECONDS)+' 秒準備','lift',index);
    if (canObserve&&code!==undefined) choices+='<section class="field-selection">'+fieldTreatmentMenu(e,p,index,code)+'</section>';
  }
  const support=e.job?null:fieldSupportOption(e);
  if (support) choices+=fieldButton('請求高級支援 · '+CERT[support.required],'support');
  const options=$('field-options');
  if (e.practice===4) choices=fieldButton('開始正式救援','deploy');
  options.dataset.guide=String(Boolean(e.practice&&e.practice>=2));
  if (options.dataset.markup!==choices) {options.dataset.markup=choices;options.innerHTML=choices;}
  const coach=$('field-coach');
  coach.hidden=!e.practice;
  const instruction=[
    '',
    '① 用 WASD、方向鍵或搖桿，往發光的 7 號傷患移動。靠近會自動開啟生命徵象與傷情。',
    e.role==='triage'?'② 點選傷患的異常，展開檢傷選項。這位傷患無法自行移動，但仍有回應，試著選黃牌。':
      '② 點選傷情或紅色生命數值才會展開處置。試著點選「右腳受困，無法自行移動」。',
    '依傷患狀態選擇一項操作完成練習。',
    '練習完成。正式救援從救護車旁出發。傷患穩定後，選「搬運傷患」，回到救護車再選「上車後送」。'
  ][e.practice]??'';
  if (coach.textContent!==instruction) coach.textContent=instruction;
}
function nearestPatient(e) {
  if (e.practice) return e.practice<4&&distance(e.patients[6],e.player)<=10.5?6:null;
  let chosen=null,best=10.5;
  e.patients.forEach((p,i)=>{
    if (p.evacuated||fieldCarrier(e,i)) return;
    const range=distance(p,e.player);
    if (range<=best) {best=range;chosen=i;}
  });
  return chosen;
}
function paintResponders(e) {
  const map=$('field-map');
  const place=(selector,point)=>{
    const node=map.querySelector(selector);
    node.style.left=point.x+'%';
    node.style.top=point.y+'%';
  };
  e.npcs.forEach((n,i)=>{
    const node=map.querySelector('[data-npc="'+i+'"]');
    const pending=(n.arrivalAt??0)>e.elapsed;
    if (node.hidden!==pending) node.hidden=pending;
    if (!pending) {node.style.left=n.x+'%';node.style.top=n.y+'%';}
  });
  place('.field-player',e.player);
  const carriers=[{...e.player,carry:e.carry},...e.npcs];
  carriers.forEach(({carry,x,y})=>{
    if (carry!=null) place('[data-patient="'+carry+'"]',{x:x+1.4,y:y-4});
  });
}
function paintFieldJobs(e,map) {
  const place=(node,job)=>{
    node.classList.toggle('field-working',Boolean(job));
    if (job) node.style.setProperty('--field-progress',(100*job.elapsed/job.duration)+'%');
  };
  e.npcs.forEach((n,i)=>place(map.querySelector('[data-npc="'+i+'"]'),n.job));
  place(map.querySelector('.field-player'),e.job);
}
function fieldStep(p,x,y,seconds,speed) {
  p.x=clamp(p.x+x*seconds*speed,5,95);
  p.y=clamp(p.y+y*seconds*speed*1.45,7,94);
}
function moveFieldToward(responder,destination,range,seconds,speed) {
  const remaining=distance(responder,destination);
  if (remaining<=range) return true;
  fieldStep(responder,(destination.x-responder.x)/remaining,(destination.y-responder.y)*.65/remaining,seconds,speed);
  return false;
}
function finishFieldTransfer(e,responder,job) {
  const p=e.patients[job.index];
  const player=responder===e;
  recordFieldEvent(e,p,player?state.name:NPCS[responder.id].name,job.action==='lift'?'抬上擔架，開始搬運':'送上救護車，完成後送');
  if (job.action==='lift') {
    responder.carry=job.index;
    if (player) e.message='擔架已就位。把傷患帶回救護車。';
  } else {
    p.evacuated=true;
    responder.carry=null;
    if (player) {
      e.contributions=(e.contributions??0)+1;
      fieldPrompt=null;
      e.message='傷患 '+(job.index+1)+' 已上車後送。';
    } else responder.target=null;
  }
}
function stabilizePatient(e,p) {
  if (p.done||p.dead) return;
  p.done=true;e.saves++;
}
function fieldNpcOption(e,n,index,advancedOnly=false) {
  const cert=npcCert(NPCS[n.id]);
  const p=e.patients[index];
  if (!p||p.dead||p.evacuated) return null;
  if (p.done) return !advancedOnly&&fieldCanLift(e,index)&&e.elapsed>=(p.npcLiftAfter??0)?{index,action:'lift'}:null;
  if (e.role==='triage'&&(p.marked===null||p.marked===3)) return null;
  let best=null;
  p.problems.forEach((problem,slot)=>{
    if (problem.resolved||advancedOnly&&fieldProblemCert(problem)<=n.supportCertGap||
        [e.job,...e.npcs.filter(other=>other!==n).map(other=>other.job)].some(job=>job?.action==='treat'&&job.index===index&&job.slot===slot)) return;
    const definition=FIELD_PROBLEMS[problem.key];
    const skill=definition.skills.find(id=>SKILLS[id][1]<=cert);
    if (skill!==undefined&&(!best||definition.risk>best.risk)) best={index,slot,skill,risk:definition.risk,action:'treat'};
  });
  return best;
}
function advanceFieldNpc(e,n,seconds) {
  if ((n.arrivalAt??0)>e.elapsed) return;
  if (n.job) {
    const {index,slot}=n.job;
    const p=e.patients[index];
    if (p.dead||p.evacuated||p.problems[slot]?.resolved) {
      recordFieldEvent(e,p,NPCS[n.id].name,fieldJobLabel(n.job)+' · 中止');
      n.job=null;return;
    }
    n.job.elapsed+=seconds;
    if (fieldJobTime(n.job)>0) return;
    if (n.job.action==='treat') {
      p.problems[slot].resolved=true;p.hp=Math.min(100,p.hp+12);
      if (!openProblems(p).length) stabilizePatient(e,p);
      recordFieldEvent(e,p,NPCS[n.id].name,fieldJobLabel(n.job)+' · '+FIELD_PROBLEMS[p.problems[slot].key].label+' · 成功');
    } else finishFieldTransfer(e,n,n.job);
    n.job=null;
    return;
  }
  if (n.carry!=null) {
    if (moveFieldToward(n,FIELD_AMBULANCE,FIELD_LOADING_RANGE,seconds,8)) {
      n.job=makeFieldTransfer('handoff',n.carry);
    }
    return;
  }
  const advanced=n.supportCertGap==null?[]:e.patients.map((_,index)=>fieldNpcOption(e,n,index,true)).filter(Boolean);
  advanced.sort((a,b)=>fieldSeverity(e.patients[b.index])-fieldSeverity(e.patients[a.index])||
    distance(n,e.patients[a.index])-distance(n,e.patients[b.index]));
  let option=advanced[0]??fieldNpcOption(e,n,n.target);
  if (option) n.target=option.index;
  if (!option) {
    const occupied=new Set(e.npcs.filter(other=>other!==n).map(other=>other.target));
    const choices=e.patients.map((_,i)=>occupied.has(i)?null:fieldNpcOption(e,n,i)).filter(Boolean);
    choices.sort((a,b)=>{
      const first=e.patients[a.index],second=e.patients[b.index];
      const priority=e.role==='triage'?second.marked-first.marked:fieldSeverity(second)-fieldSeverity(first);
      return priority||distance(n,first)-distance(n,second);
    });
    option=choices[0];
    n.target=option?.index??null;
  }
  if (!option) return;
  if (!moveFieldToward(n,e.patients[option.index],4,seconds,11)) return;
  const {index,slot,skill,action}=option;
  n.job=action==='lift'?makeFieldTransfer(action,index):{index,slot,skill,action,elapsed:0,duration:FIELD_SKILL_SECONDS[skill]};
  recordFieldEvent(e,e.patients[index],NPCS[n.id].name,'開始'+fieldJobLabel(n.job));
}
function advanceFieldPlayer(e,seconds) {
  const job=e.job;
  if (!job) return;
  const p=e.patients[job.index];
  if (p.dead&&!job.deadAtStart) {
    recordFieldEvent(e,p,state.name,fieldJobLabel(job)+' · 傷患死亡，中止');
    e.job=null;
    e.message='傷患 '+(job.index+1)+' 已死亡，'+fieldJobLabel(job)+'中止。';
    save();
    return;
  }
  job.elapsed+=seconds;
  if (fieldJobTime(job)>0) return;
  e.job=null;
  finishFieldAction(e,p,job);
  save();
}
function tickIncident(now) {
  const e=state.incident;
  if (!e||e.status!=='live') return;
  const elapsed=Math.min(.05,Math.max(0,(now-fieldLast)/1000));
  fieldLast=now;
  const x=Number(Boolean(fieldInput.d||fieldInput.arrowright))-Number(Boolean(fieldInput.a||fieldInput.arrowleft))+fieldStick.x;
  const y=Number(Boolean(fieldInput.s||fieldInput.arrowdown))-Number(Boolean(fieldInput.w||fieldInput.arrowup))+fieldStick.y;
  const norm=Math.max(1,Math.hypot(x,y));
  if (e.practice!==4&&!e.job) fieldStep(e.player,x/norm,y/norm,elapsed,e.carry!=null?15:28);
  if (e.practice) {
    advanceFieldPlayer(e,elapsed);
    if (e.practice===1&&nearestPatient(e)===6) {e.practice=2;save();updateField();}
    paintFieldFrame(e,now);return;
  }
  const previousElapsed=e.elapsed;
  const previousSecond=Math.floor(previousElapsed);
  const seconds=Math.min(elapsed,e.time);
  e.elapsed+=seconds;e.time=Math.max(0,FIELD_TIME+(e.reinforcementsAt??0)-e.elapsed);
  e.npcs.forEach(n=>{
    if (n.arrivalAt>previousElapsed&&n.arrivalAt<=e.elapsed) e.message=NPCS[n.id].name+' 已抵達救護車後送點。';
  });
  const deterioration=Math.max(0,e.elapsed-Math.max(previousElapsed,fieldDeteriorationAt(e)));
  for (const [i,p] of e.patients.entries()) {
    if (p.dead||p.done||!deterioration) continue;
    const risk=openProblems(p).reduce((sum,problem)=>sum+FIELD_PROBLEMS[problem.key].risk,0);
    p.hp-=deterioration*(risk+(fieldSeverity(p)===2?.82:fieldSeverity(p)===1?.48:.17))*.8;
    if (p.hp<=0) {
      p.hp=0;p.dead=true;e.deaths++;e.message='傷患 '+(i+1)+' 已無生命反應。';
      recordFieldEvent(e,p,'現場','傷況惡化，死亡');
    }
  }
  advanceFieldPlayer(e,seconds);
  e.npcs.forEach(n=>advanceFieldNpc(e,n,seconds));
  switchFieldRole(e);
  if (!e.time||e.role!=='triage'&&e.patients.every(p=>p.evacuated||p.dead)) {completeIncident();return;}
  if (Math.floor(e.elapsed)!==previousSecond) save();
  paintFieldFrame(e,now);
}
function paintFieldFrame(e,now) {
  paintResponders(e);
  if (now-fieldPaint>=150) {fieldPaint=now;updateField();}
  fieldTimer=requestAnimationFrame(tickIncident);
}
function attemptFieldAction(action,value) {
  const e=state.incident;
  if (!e||e.status!=='live') return;
  if (action==='deploy'&&e.practice===4) {
    e.practice=0;e.player={...FIELD_AMBULANCE};e.message='正式救援開始。';fieldPrompt=null;fieldSelection=null;fieldLast=performance.now();save();updateField();return;
  }
  if (action==='interrupt'&&e.job) {
    recordFieldEvent(e,e.patients[e.job.index],state.name,fieldJobLabel(e.job)+' · 中止');
    e.message='已中止'+fieldJobLabel(e.job)+'，可移動或選擇其他處置。';
    e.job=null;save();updateField();return;
  }
  if (e.job) return;
  if (e.practice===4) return;
  if (action==='support') {requestFieldSupport(e);return;}
  if (e.carry!=null) {
    if (action==='handoff'&&distance(e.player,FIELD_AMBULANCE)<=FIELD_LOADING_RANGE) {
      e.job=makeFieldTransfer('handoff',e.carry);e.message='傷患正在送上救護車。';
    } else if (action==='drop') {
      recordFieldEvent(e,e.patients[e.carry],state.name,'放下擔架，暫停搬運');
      Object.assign(e.patients[e.carry],e.player);
      e.carry=null;fieldPrompt=null;e.message='擔架已放下。';
    } else return;
    save();updateField();return;
  }
  if (action==='dismiss') {fieldSelection=null;updateField();return;}
  const index=action==='treat'?Math.floor(value/1000):action==='mark'||action==='observe'?Math.floor(value/100):value;
  const p=e.patients[index];
  if (e.practice&&index!==6) return;
  if (!p||p.evacuated||fieldCarrier(e,index)||distance(e.player,p)>11) {e.message='請先靠近仍在現場的傷患。';updateField();return;}
  fieldPrompt=index;
  if (action==='observe') {
    const code=value%100;
    if (p.done||(e.role==='triage'?p.marked!==null:p.dead)) return;
    const valid=code===20?fieldResponse(p,fieldProfile(e,index))!=='有回應':
      FIELD_VITALS[code-10]?fieldVitals(p)[code-10].abnormal:!p.dead&&p.problems[code]&&!p.problems[code].resolved;
    if (!valid) return;
    fieldSelection=fieldSelection?.index===index&&fieldSelection?.code===code?null:{index,code};
    updateField();return;
  }
  if (action==='inspect') {
    updateField();return;
  }
  if (action==='mark'&&e.role==='triage'&&p.marked===null&&!p.done&&FIELD_LABELS[value%100]) {
    fieldMarkPatient(e,p,value%100);
    fieldSelection=null;
    save();updateField();return;
  }
  let job;
  if (action==='lift'&&!e.practice&&fieldCanLift(e,index)) {
    job=makeFieldTransfer(action,index);
  } else if (action==='ask'&&!p.dead&&!p.asked) {
    job={duration:FIELD_INTERACTION_SECONDS};
  } else if (action==='treat'&&e.role==='aid'&&!p.dead&&!p.done) {
    const slot=Math.floor(value%1000/100);
    const skill=value%100;
    const problem=p.problems[slot];
    if (!problem||problem.resolved||!FIELD_PROBLEMS[problem.key].skills.includes(skill)||SKILLS[skill][1]>state.cert||
        e.npcs.some(n=>n.job?.index===index&&n.job.slot===slot)) return;
    job={slot,skill,duration:FIELD_SKILL_SECONDS[skill]};
  }
  if (!job) return;
  if (action!=='ask') fieldSelection=null;
  e.job={...job,index,action,elapsed:0};
  recordFieldEvent(e,p,state.name,'開始'+fieldJobLabel(e.job));
  e.message='開始'+fieldJobLabel(e.job)+'。';
  save();updateField();
}
function switchFieldRole(e) {
  if (e.role!=='triage'||e.practice||!e.patients.every(p=>p.marked!=null)) return;
  e.role='aid';
  e.message+=' 全部傷患已掛牌，你已轉任急救員，可開始處置與搬運。';
  fieldSelection=null;
}
function fieldMarkPatient(e,p,color) {
  const correct=color===fieldSeverity(p);
  if (e.practice) {
    finishFieldPractice(e,correct?'練習正確。正式救援時，掛牌會立即完成，全部掛牌後會轉任急救員。':
      '練習提示 · 這位傷患應標黃牌。正式救援時，掛牌會立即完成。');
    return;
  }
  p.marked=color;
  recordFieldEvent(e,p,state.name,'掛'+FIELD_LABELS[color]+' · '+(correct?'符合當時傷況':'與當時傷況不符'));
  if (correct) {
    e.correct++;e.contributions=(e.contributions??0)+1;
    e.message='檢傷正確，已通知車組依優先序處理。';
  }
  else {e.errors++;e.message='檢傷標記與當前狀態不符，可能延誤支援。';}
  switchFieldRole(e);
}
function finishFieldAction(e,p,job) {
  const {action,index,slot,skill}=job;
  if (action==='lift'||action==='handoff') {finishFieldTransfer(e,e,job);return;}
  if (action==='ask') {
    const profile=fieldProfile(e,index);
    p.asked=true;
    p.complaint=fieldResponse(p,profile)==='無反應'?'':profile.complaint;
    e.message=p.complaint?'已記錄傷患主訴。':'傷患目前無法提供主訴。';
    recordFieldEvent(e,p,state.name,p.complaint?'已詢問並記錄主訴':'已詢問主訴，傷患無法回應');
    return;
  }
  const problem=p.problems[slot];
  const definition=FIELD_PROBLEMS[problem.key];
  if (e.practice) {finishFieldPractice(e,'練習完成。正式救援時，每項處置只會改善對應問題。');return;}
  const chance=clamp(.66+effectiveStat(0)*.0025+effectiveSkill(skill)*.011,.15,.98);
  if (Math.random()<chance) {
    problem.resolved=true;p.hp=Math.min(100,p.hp+16);gainSkill(skill,3);
    e.contributions=(e.contributions??0)+1;
    if (!openProblems(p).length) {
      stabilizePatient(e,p);
      p.npcLiftAfter=e.elapsed+3;
    }
    e.message='處置成功 · '+definition.label+'。'+(p.done?'傷患已穩定，可搬運後送。':'仍有其他問題待處理。');
    recordFieldEvent(e,p,state.name,fieldJobLabel(job)+' · '+definition.label+' · 成功');
  }
  else {
    const minimum=e.elapsed<fieldDeteriorationAt(e)?Math.min(1,p.hp):0;
    e.errors++;p.hp=Math.max(minimum,p.hp-9);gainSkill(skill,1);e.message='處置失敗 · '+definition.label+'。生命徵象惡化。';
    recordFieldEvent(e,p,state.name,fieldJobLabel(job)+' · '+definition.label+' · 失敗，傷況惡化');
    if (!p.hp) {
      p.dead=true;e.deaths++;e.message='處置失敗，傷患已無生命反應。';
      recordFieldEvent(e,p,'現場','傷況惡化，死亡');
    }
  }
}
function finishFieldPractice(e,message) {
  delete e.patients[6].asked;
  delete e.patients[6].complaint;
  e.message=message;e.practice=4;fieldPrompt=null;fieldSelection=null;
}
function completeIncident() {
  const e=state.incident;
  if (!e||e.status!=='live') return;
  cancelAnimationFrame(fieldTimer);
  fieldInput={};fieldStick={x:0,y:0};fieldPrompt=null;fieldSelection=null;
  if (e.job) recordFieldEvent(e,e.patients[e.job.index],state.name,fieldJobLabel(e.job)+' · 結案時尚未完成');
  e.npcs.forEach(n=>{
    if (n.job) recordFieldEvent(e,e.patients[n.job.index],NPCS[n.id].name,fieldJobLabel(n.job)+' · 結案時尚未完成');
  });
  e.job=null;
  e.npcs.forEach(n=>{n.job=null;});
  e.status='report';
  const evacuated=e.patients.filter(p=>p.evacuated).length;
  e.score=e.saves*2+evacuated*2+e.correct-e.deaths*3-e.errors;
  e.rating=evacuated>=Math.ceil(e.patients.length*2/3)&&e.deaths<=1&&(e.contributions??0)>=2?'excellent':null;
  if (e.rating&&state.cert>=1) e.reward=grantIncidentGear();
  state.rep=Math.max(0,state.rep+e.score);
  log('突發事件｜'+INCIDENTS[e.template].name+' · 穩定 '+e.saves+' · 已後送 '+evacuated+' · 死亡 '+e.deaths+' · 正確檢傷 '+e.correct+' · 聲望 '+e.score);
  archiveFieldIncident(e);
  save();showIncident();
}
function resumeAfterIncident() {
  const e=state.incident;
  if (e?.status!=='report') return;
  const {action,args}=e.resume;
  state.incident=null;
  $('incident-screen').close();
  delete document.body.dataset.incident;
  skipIncident=true;
  try {
    if (action==='week') startWeekBulletin();
    else if (action==='duty') startDuty(...args);
    else if (action==='job') startJob(...args);
    else if (action==='move') queuePlayerMove(...args);
  } finally {skipIncident=false;save();render();}
}
function mountIncidentControls() {
  const overlay=$('incident-screen');
  overlay.addEventListener('cancel',event=>event.preventDefault());
  overlay.addEventListener('click',event=>{
    const target=event.target.closest('button');
    if (!target||target.disabled||!state.incident) return;
    const action=target.dataset.field;
    if (action==='begin'&&state.incident.status==='brief') {
      state.incident.status='live';save();showIncident();
    } else if (action==='resume') resumeAfterIncident();
    else if (target.dataset.patient!==undefined) attemptFieldAction('inspect',Number(target.dataset.patient));
    else if (action) attemptFieldAction(action,Number(target.dataset.value));
  });
  const movement=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
  document.addEventListener('keydown',event=>{
    if (state.incident?.status!=='live') return;
    const key=event.key.toLowerCase();
    if (movement.includes(key)) {event.preventDefault();fieldInput[key]=true;}
    if (key==='e'&&!event.repeat) {
      const patient=nearestPatient(state.incident);
      if (patient!==null) attemptFieldAction('inspect',patient);
    }
  });
  document.addEventListener('keyup',event=>{delete fieldInput[event.key.toLowerCase()];});
  window.addEventListener('blur',()=>{fieldInput={};fieldStick={x:0,y:0};});
  const moveStick=event=>{
    const stick=event.target.closest('.field-joystick');
    if (!stick||!stick.hasPointerCapture(event.pointerId)) return;
    const r=stick.getBoundingClientRect();
    fieldStick={x:clamp((event.clientX-r.left-r.width/2)/(r.width*.32),-1,1),y:clamp((event.clientY-r.top-r.height/2)/(r.height*.32),-1,1)};
    stick.style.setProperty('--jx',fieldStick.x*15+'px');stick.style.setProperty('--jy',fieldStick.y*15+'px');
  };
  overlay.addEventListener('pointerdown',event=>{
    const stick=event.target.closest('.field-joystick');
    if (!stick) return;
    event.preventDefault();stick.setPointerCapture(event.pointerId);moveStick(event);
  });
  overlay.addEventListener('pointermove',moveStick);
  overlay.addEventListener('lostpointercapture',event=>{
    fieldStick={x:0,y:0};event.target.style.removeProperty('--jx');event.target.style.removeProperty('--jy');
  });
}

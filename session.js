// Title screen, manual saves, the practice session, and the full-screen scene.
const RECOVERY_KEY = 'rescue-road-recovery-v2';
const SLOT_KEYS = Array.from({length:5},(_,i)=>'rescue-road-slot-'+(i+1));
const EVENT_SCENES = ['transfer','event','rural','industry','disaster'];
const COMPANY_SCENES = ['yongtai','swift','charity','odin','founder'];
const EMBEDDED_SCENES = {};
const BASE_STATS = [25,28,32,26];
const PLAYER_AVATARS = [68,69,70,71];
const TUTORIAL = [
  ['在 622 便利商店打工','見習生須取得 EMT-1 才能接救護勤務。先按「打工」，用一點行動力賺取學費。','打工','job'],
  ['等候打工結算','補貨、結帳與交班會自動進行。班次結束後，薪資會存入帳戶。','繼續打工','job'],
  ['練習補強屬性','按下「進修」，選一項屬性鍛鍊。專業影響初評，冷靜影響壓力情境，體魄影響搬運，交涉影響溝通。','進修','train'],
  ['讓精力回升','打工與進修會消耗精力。按下「休養」補充精力。','休養','rest'],
  ['查看考照條件','從底部「其他」開啟「政府考選」，查看升上 EMT-1 的屬性、技能與報名費。','政府考選','exam'],
  ['準備開始職涯','每週有 3 點行動力。先打工籌措學費與報名費，再進修並考取 EMT-1。正式遊戲可從右上角存檔。','完成教學',null]
];
let screen = 'home';
let drawer = '';
let tutorial = null;
let activeSlot = -1;
let confirmationSlot = -1;
let saveReturn = '';
let creator = null;

function readProgress(storageKey) {
  try {
    const data=JSON.parse(localStorage.getItem(storageKey));
    const run=data?.state??data;
    if (!Number.isInteger(run?.week)||run.week<1||!Array.isArray(run.stats)||run.stats.length!==4) return null;
    return {state:{...fresh(),...run},time:data.time??null,slot:data.slot??-1};
  } catch { return null; }
}
function save() {
  if (screen!=='game'||tutorial) return;
  try {
    localStorage.setItem(RECOVERY_KEY,JSON.stringify({state,time:Date.now(),slot:activeSlot}));
  } catch {
    $('top-tools').title='無法寫入瀏覽器自動存檔';
  }
}
function closeDrawer() {
  if (drawer==='new-run') creator=null;
  stopPlayback();
  releaseMobilePanel();
  drawer='';
  if (dialog.open) dialog.close();
  render();
}
function showHome() {
  save();
  tutorial=null;
  screen='home';
  activeSlot=-1;
  saveReturn='';
  closeDrawer();
}
function enterGame(name,run=null,slot=-1) {
  state=run??{...fresh(),name};
  if (!state.cert&&state.active?.kind==='mission') {
    state.active=null;
    if (!state.hospital) state.ap=Math.min(3,state.ap+1);
    log('見習階段的未完成勤務已取消，已退還出勤行動力。取得 EMT-1 後可重新接案。');
  }
  npcFilter={name:'',faction:'all'};
  gearTab='owned';
  screen='game';
  activeSlot=slot;
  migrateContacts();
  if (state.pendingMove?.action==='social'&&!knowsNpc(NPCS[Math.floor(state.pendingMove.value/3)])) state.pendingMove=null;
  if (state.pendingMove?.action==='gear-buy') state.pendingMove=null;
  if (hasEmployer()&&['squad','unsquad'].includes(state.pendingMove?.action)) state.pendingMove=null;
  if (!tutorial) grantCareerGear();
  issueCompanyOrder();
  ensureCompanyTeam();
  closeDrawer();
  if (state.incident) showIncident();
  else if (state.weeklyBulletin) playWeekBulletin();
  else if (state.pendingMove) playPlayerMove();
  else save();
}
function newRun() {
  if (screen==='game') showHome();
  creator={name:'',avatar:PLAYER_AVATARS[0],stats:null};
  creatorView();
}
function creatorView(focusSelector) {
  const avatarChoices=PLAYER_AVATARS.map((avatar,index)=>{
    const selected=avatar===creator.avatar;
    return '<button class="avatar-choice" data-action="select-avatar" data-value="'+avatar+'" aria-pressed="'+selected+'">'+
      portrait(avatar)+'<span>頭像 '+(index+1)+'</span></button>';
  }).join('');
  const stats=STATS.map((label,id)=>{
    const score=creator.stats?.[id];
    const delta=score===undefined?0:score-BASE_STATS[id];
    return '<div class="creation-stat"><span>'+label+'</span><strong>'+(score??'·')+'</strong>'+
      '<small>'+(score===undefined?'基準 '+BASE_STATS[id]:(delta>0?'+':'')+delta+' ／ 基準 '+BASE_STATS[id])+'</small></div>';
  }).join('');
  view('new-run','創建救護員','<div class="creator-form">'+
    '<label class="creator-name" for="new-player">角色名稱<input id="new-player" maxlength="16" autocomplete="off" placeholder="輸入你的角色名稱" value="'+esc(creator.name)+'"></label>'+
    '<section aria-label="選擇頭像"><h3>選擇頭像</h3><div class="avatar-grid">'+avatarChoices+'</div></section>'+
    '<section aria-label="初始能力"><h3>初始能力</h3><p class="muted">每項能力在基準值上下浮動 1–2 點，四項總和固定。入職後可透過進修提升。</p>'+
    '<div class="creation-stats" aria-live="polite">'+stats+'</div>'+
    '<div class="roll-controls">'+button(creator.stats?'重擲能力':'擲骰決定能力','roll-stats')+
    '<span>可不限次數重擲</span></div></section>'+
    button('完成創角，進入教學','confirm-creator','',!creator.name.trim()||!creator.stats,'primary creator-confirm')+'</div>');
  if (focusSelector) dialog.querySelector(focusSelector)?.focus();
}
function rollCreationStats() {
  if (!creator) return;
  const modifiers=[-2,-1,1,2];
  for (let i=modifiers.length-1;i>0;i--) {
    const swap=Math.floor(Math.random()*(i+1));
    [modifiers[i],modifiers[swap]]=[modifiers[swap],modifiers[i]];
  }
  creator.stats=BASE_STATS.map((base,id)=>base+modifiers[id]);
  creatorView('[data-action="roll-stats"]');
}
function creationRun(character) {
  return {...fresh(),name:character.name,avatar:character.avatar,stats:[...character.stats]};
}
function beginTutorial(from) {
  const character=from==='new'&&creator?.stats&&creator.name.trim()?
    {name:creator.name.trim(),avatar:creator.avatar,stats:[...creator.stats]}:null;
  if (from==='new'&&!character) return;
  tutorial={step:0,from,original:state,originalSlot:activeSlot,character};
  const practice=character?creationRun(character):{...fresh(),name:state.name,avatar:state.avatar};
  enterGame(practice.name,practice);
  creator=null;
  $('duty-button').focus();
}
function teach(step) {
  if (tutorial?.step===step) tutorial.step++;
}
function endTutorial() {
  if (!tutorial) return;
  const {from,original,originalSlot,character}=tutorial;
  tutorial=null;
  if (from==='game') {
    enterGame(original.name,original,originalSlot);
  } else {
    enterGame(character.name,creationRun(character));
  }
}
function leaveTutorial() {
  if (!tutorial) return;
  const {from,original,originalSlot}=tutorial;
  tutorial=null;
  if (from==='game') enterGame(original.name,original,originalSlot);
  else showHome();
}
function tutorialNote(compact=false) {
  if (!tutorial) return '';
  const {step}=tutorial;
  const [headline,text,label,target]=TUTORIAL[step];
  const closing=drawer==='job-report'?'班次完成。確認薪資後，按箭頭標示的關閉按鈕。':
    drawer==='train'&&step===3?'訓練完成。按箭頭標示的關閉按鈕，再選擇休養。':
    drawer==='rest'&&step===4?'休養完成。關閉面板，再從「其他」查看政府考選。':
    drawer==='exam'&&step===5?'查看證照門檻後，按箭頭標示的關閉按鈕，回到總覽完成教學。':'';
  if (compact) return '<section class="tutorial-inline"><small>教學 '+(step+1)+' / '+TUTORIAL.length+'</small><p>'+(closing||text)+'</p></section>';
  const openTarget=target?openButton(label,target,'primary'):button(label,'tutorial-finish','',false,'primary');
  return '<small class="overline">新手教學　'+(step+1)+' / '+TUTORIAL.length+'</small><h2>'+headline+'</h2><p>'+text+'</p>'+
    '<div class="action-line">'+openTarget+button('退出練習','tutorial-exit')+'</div>';
}
const saveDate = time => time?new Date(time).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'舊版紀錄';
function slots(mode,returnTo='') {
  const writing=mode==='save';
  if (writing && tutorial) {
    return view('practice-save','練習模式','<p>教學使用獨立練習角色。完成教學進入正式生涯後，即可使用五個存檔欄位。</p>'+button('返回練習','return-practice'));
  }
  if (writing && returnTo && returnTo!=='save-slots' && returnTo!=='save-confirm') saveReturn=returnTo;
  const rows=SLOT_KEYS.map((slot,i)=>{
    const record=readProgress(i===0?RECOVERY_KEY:slot);
    const run=record?.state;
    const current=writing&&i===activeSlot?'　<span class="badge">目前欄位</span>':'';
    const info=run?'<div class="slot-player">'+portrait(run.avatar)+'<div><strong>'+esc(run.name)+'</strong>'+current+'<p>'+weekLabel(run.week)+' · '+CERT[run.cert]+' · '+saveDate(record.time)+'</p></div></div>':'<span class="muted">空白</span>';
    return '<div class="slot-line"><span class="slot-id">'+String(i+1).padStart(2,'0')+'</span><div>'+
      (i===0?'<strong class="auto-slot-title">自動存檔</strong>':'')+info+'</div>'+
      (writing&&i===0?'<span class="badge">自動</span>':button(writing?'存檔':'讀取',writing?'write-slot':'read-slot',i,!writing&&!record))+'</div>';
  }).join('');
  let recovery='';
  if (!writing) {
    const oldSlot=readProgress(SLOT_KEYS[0]);
    const legacy=readProgress('rescue-road-v1');
    if (oldSlot || legacy) recovery='<details class="recovery"><summary>舊版存檔</summary><div class="list">'+
      (oldSlot?row('舊版第一格',esc(oldSlot.state.name)+' · '+weekLabel(oldSlot.state.week),button('讀取舊第一格','read-recovery',2)):'')+
      (legacy?row('舊版自動存檔',esc(legacy.state.name)+' · '+weekLabel(legacy.state.week),button('讀取舊版','read-recovery',1)):'')+'</div></details>';
  }
  view(writing?'save-slots':'load-slots',writing?'存檔':'讀取存檔','<p class="storage-note">第 1 格保存最新進度，第 2–5 格可手動存檔。所有進度儲存在目前的瀏覽器。</p>'+
    '<div class="slot-list">'+rows+'</div>'+recovery+(writing?button('返回','save-back'):''));
}
function writeSlot(id) {
  if (id<1||!SLOT_KEYS[id]||tutorial||screen!=='game') return;
  try {
    localStorage.setItem(SLOT_KEYS[id],JSON.stringify({state,time:Date.now(),slot:id}));
  } catch {
    toast('無法寫入存檔。請檢查瀏覽器儲存權限或可用空間。');
    return;
  }
  activeSlot=id;
  confirmationSlot=-1;
  save();
  toast('已儲存至欄位 '+(id+1));
  slots('save');
}
function requestSlot(id) {
  if (id<1||!SLOT_KEYS[id]) return;
  const record=readProgress(SLOT_KEYS[id]);
  if (!record) return writeSlot(id);
  confirmationSlot=id;
  view('save-confirm','覆寫存檔','<p>欄位 '+(id+1)+' 目前是「'+esc(record.state.name)+'」的進度，'+weekLabel(record.state.week)+'。</p>'+
    '<div class="action-line">'+button('確認覆寫','confirm-slot','',false,'primary')+button('返回選擇','save-slots')+'</div>');
}
function loadSlot(id) {
  const record=readProgress(id===0?RECOVERY_KEY:SLOT_KEYS[id]);
  if (!record) return;
  enterGame(record.state.name,record.state,id===0?(record.slot>=1?record.slot:-1):id);
  toast(id===0?'已讀取自動存檔':'已讀取欄位 '+(id+1));
}
function resumeRecovery(id) {
  const record=readProgress(id===2?SLOT_KEYS[0]:'rescue-road-v1');
  if (record) enterGame(record.state.name,record.state);
}
function returnFromSave() {
  const previous=saveReturn;
  saveReturn='';
  closeDrawer();
  if (previous==='mission'||previous==='quiz'||previous==='job-playing') open('dispatch');
  else if (previous && !state.active) open(previous);
}
function currentScene() {
  if (screen==='home') return {image:'hero.webp'};
  if (state.pendingMove) {
    const move=playerMoveScene(state.pendingMove);
    return {image:'scenes/'+move.images[state.pendingMove.step]+'.webp',label:'行動進行中',title:move.title,detail:move.steps[state.pendingMove.step]};
  }
  if (state.active?.kind==='job'||drawer==='job'||drawer==='job-report') {
    const step=drawer==='job-report'?3:state.active?.stage??0;
    return {image:'scenes/store-'+step+'.webp',label:'臨時打工',title:'622 便利商店',
      detail:step===3?'班次完成':state.active?JOB_STAGES[step][0]:'補貨、結帳與交班'};
  }
  const missionId=state.active?.kind==='mission'?state.active.id:drawer==='report'?state.lastDuty:null;
  if (missionId!=null && CASES[missionId]) {
    const c=CASES[missionId];
    return {image:drawer==='report'?'scenes/depot.webp':missionFrames(c)[state.active.stage],label:GROUPS[c[2]],title:c[1],detail:c[0]};
  }
  if (state.active?.kind==='exam'||drawer==='exam') return {image:'scenes/exam.webp',label:'政府考選',title:'東灣考選中心',detail:state.active?'情境模擬考進行中':'查看證照與報名資格'};
  if (drawer==='train') return {image:'scenes/training.webp',label:'進修鍛鍊',title:'救護訓練中心',detail:'屬性訓練與專項進修'};
  if (drawer==='rest') return {image:'scenes/rest.webp',label:'休養調整',title:'勤務站休息室',detail:'下一班出勤前，先恢復精力。'};
  if (state.faction>=0) {
    const headquarters=state.role>=3&&drawer==='career';
    const order=currentCompanyOrder();
    return {image:'scenes/'+(headquarters?'operations':COMPANY_SCENES[state.faction])+'.webp',label:title(),
      title:state.faction===4?state.company:FACTIONS[state.faction][0],
      detail:!state.cert?'取得 EMT-1 後才開始領薪與出勤。':order&&order.status!=='excused'?'本週指派 · '+orderStatus(order)+' · '+CASES[order.id][0]:
        headquarters?'車隊營運與人力調度':FACTIONS[state.faction]?.[2]??'民間救護車隊'};
  }
  return {image:'hero.webp',label:tutorial?'新手教學':'民間救護職涯',title:'東灣市勤務站',detail:state.hospital?'住院休養 · 剩 '+state.hospital+' 週':!state.cert?'見習階段 · 打工、進修與考照':'在野接案 · '+state.completed.length+' 次出勤'};
}
function playerAdvice() {
  if (tutorial||state.ending!==null||state.pendingMove||state.weeklyBulletin||state.incident) return null;
  if (state.active) return ['繼續目前行動','目前還有一項行動進行中。',state.active.kind==='job'?'job':'dispatch'];
  if (state.hospital) return ['結束本週','住院休養還剩 '+state.hospital+' 週。'];
  if (state.ap<=0) return ['結束本週','本週行動力已用完。'];
  if (state.energy<30) return ['先休養','目前精力 '+state.energy+'／100。休養可恢復 42 點。','rest'];
  const order=currentCompanyOrder();
  if (order?.status==='pending') return ['完成公司指派',CASES[order.id][0]+'仍待出勤。','dispatch'];

  const qualification=state.cert<3?exam():null;
  if (qualification?.ready) return ['報考 '+CERT[qualification.step],'能力、技能與報名費均已達標。','exam'];
  const focus=qualification?.conditions.find(([met,,type])=>!met&&type);
  const fee=trainingFee(focus?.[2]==='skill'?0:null);
  const canTakeDuty=state.cert>0&&duties().some(id=>!state.completed.some(([week,caseId])=>week===state.week&&caseId===id));
  const income=canTakeDuty?['接一件勤務','dispatch']:['去 622 打工','job'];
  if (qualification&&state.cash<qualification.fee&&(!state.cert||qualification.conditions.every(([met])=>met))) {
    return [income[0],'報名費還差 '+money(qualification.fee-state.cash)+'。',income[1]];
  }
  if (focus) {
    const budget=fee+(!state.cert?qualification.fee:0);
    if (state.cash<budget) return [income[0],'準備進修'+(!state.cert?'與考照':'')+'還差 '+money(budget-state.cash)+'。',income[1]];
    return [focus[2]==='skill'?'安排專項進修':'補強能力值','尚未達成考照條件 '+focus[1]+'。','train'];
  }
  if (!state.cert) return ['查看考照資格','確認下一次報名可用的時間。','exam'];
  if (canTakeDuty) return ['接一件勤務','目前精力 '+state.energy+'，可累積救護職涯經驗。','dispatch'];
  if (state.energy<65) return ['安排休養','本週可接勤務已完成，適合補充精力。','rest'];
  return ['去 622 打工','本週可接勤務已完成，可用剩餘行動力增加收入。','job'];
}
function renderPlayerAdvice() {
  const box=$('player-advice');
  const recommendation=playerAdvice();
  box.hidden=!recommendation;
  if (!recommendation) return;
  const [label,reason,panel]=recommendation;
  const content='<span class="player-advice-label">目前建議</span>'+
    (panel?openButton(esc(label),panel,'player-advice-action'):button(esc(label),'next','',false,'player-advice-action'))+
    '<p>'+esc(reason)+'</p>';
  if (box.innerHTML!==content) box.innerHTML=content;
}
function render() {
  document.body.dataset.screen=screen;
  document.body.dataset.cert=screen==='game'?state.cert:0;
  document.body.dataset.role=screen==='game'?state.role:0;
  $('home-screen').hidden=screen!=='home';
  $('play-screen').hidden=screen!=='game';
  $('top-tools').hidden=screen!=='game';
  $('home-brand').hidden=screen!=='home';
  const scene=currentScene();
  const image=EMBEDDED_SCENES[scene.image]??scene.image;
  const fallback=EMBEDDED_SCENES['hero.webp']??'hero.webp';
  document.body.style.setProperty('--scene-fallback','url("'+fallback+'")');
  $('scene').style.backgroundImage=image===fallback?'var(--scene-fallback)':'url("'+image+'"), var(--scene-fallback)';
  if (screen!=='game') {placeTutorialArrow();return;}
  $('scene-label').textContent=scene.label;
  $('scene-title').textContent=scene.title;
  $('scene-detail').textContent=scene.detail;
  $('profile').innerHTML='<span class="status-name">'+portrait(state.avatar)+'<strong>'+esc(state.name)+'</strong><small>'+CERT[state.cert]+' · '+title()+'</small></span>'+
    '<span class="status-values">'+STATS.map((name,i)=>'<span>'+name+' <b>'+effectiveStat(i)+'</b></span>').join('')+'</span>'+
    '<span class="status-energy"><span>'+(state.energy<20?'過勞':'精力')+'</span><span class="meter'+(state.energy<20?' danger':'')+'"><span style="display:block;height:100%;width:'+state.energy+'%;background:'+(state.energy<20?'#ff8798':'var(--hud-accent)')+'"></span></span><b>'+state.energy+'</b></span>'+
    '<span class="status-details"><span><b>'+money(state.cash)+'</b></span><span>聲望 <b>'+state.rep+'</b></span></span>';
  renderPlayerAdvice();
  $('calendar').innerHTML=weekLabel(state.week)+'<small>行動力 <b>'+state.ap+' / 3</b></small>';
  $('duty-button').textContent=state.ending!==null?'生涯結局':state.active?'繼續':!state.cert?'打工':hasEmployer()?'公司派單':'出勤';
  $('duty-button').dataset.open=state.ending!==null?'ending':!state.cert&&!state.active?'job':state.active?.kind==='job'?'job':'dispatch';
  $('duty-button').disabled=Boolean(tutorial&&tutorial.step>1);
  $('train-button').disabled=Boolean(state.active)||state.ending!==null||Boolean(tutorial&&tutorial.step!==2);
  $('rest-button').disabled=Boolean(state.active)||state.ending!==null||Boolean(tutorial&&tutorial.step!==3);
  $('next-button').disabled=Boolean(state.active)||Boolean(tutorial)||Boolean(state.weeklyBulletin)||Boolean(state.pendingMove);
  $('next-button').textContent=state.ending!==null?'查看結局':'結束本週';
  $('exam-button').classList.toggle('ready',state.cert<3&&exam().ready);
  $('coach').hidden=!tutorial;
  const note=tutorialNote();
  if ($('coach').innerHTML!==note) $('coach').innerHTML=note;
  placeTutorialArrow();
}

let lastGuideTarget;
function guideTarget() {
  if (!tutorial) return null;
  if (dialog.open) {
    const selectors={
      job:'[data-action="start-job"]',
      'job-report':'[data-action="close"]',
      train:tutorial.step===2?'[data-action="train"]:not(:disabled)':'[data-action="close"]',
      rest:tutorial.step===3?'[data-action="rest"]:not(:disabled)':'[data-action="close"]',
      exam:'[data-action="close"]',
      'practice-save':'[data-action="return-practice"]'
    };
    const selector=selectors[drawer];
    return selector?dialog.querySelector(selector):drawer==='job-playing'?null:dialog.querySelector('[data-action="close"]');
  }
  const dock=['duty-button','duty-button','train-button','rest-button',$('more').open?'exam-button':'more-label'];
  return tutorial.step===5?$('coach').querySelector('[data-action="tutorial-finish"]'):$(dock[tutorial.step]);
}
function placeTutorialArrow() {
  const candidate=guideTarget();
  const target=candidate&&!candidate.closest('[hidden]')?candidate:null;
  const arrow=$('tutorial-arrow');
  if (lastGuideTarget!==target) {
    lastGuideTarget?.classList.remove('guide-target');
    target?.classList.add('guide-target');
    lastGuideTarget=target;
    if (target&&dialog.open) {
      const rect=target.getBoundingClientRect();
      const box=dialog.getBoundingClientRect();
      if (rect.bottom>box.bottom||rect.top<box.top) target.scrollIntoView({block:'nearest'});
    }
  }
  arrow.hidden=!target;
  if (!target) return;
  const rect=target.getBoundingClientRect();
  const right=rect.left<42;
  arrow.dataset.side=right?'right':'left';
  arrow.style.left=(right?rect.right+3:rect.left-37)+'px';
  arrow.style.top=(rect.top+rect.height/2-18)+'px';
}

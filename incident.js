// Fictional disaster simulation. Colors, skill choices and outcomes are game mechanics.
const INCIDENTS=[
  {name:'東灣快速道路連環事故',scene:'mass-road',kind:'道路事故',desc:'快速道路多車事故。救護車組在封鎖線外集結。',aid:3,count:9,spots:[[17,20],[32,24],[49,17],[70,26],[85,34],[23,52],[47,60],[68,69],[83,75]]},
  {name:'海港展演館人群推擠事故',scene:'mass-arena',kind:'場館事故',desc:'散場通道壅塞，主辦方已開放廣場供救援。',aid:2,count:7,spots:[[18,54],[29,27],[43,44],[52,18],[64,62],[73,32],[87,57]]},
  {name:'臨海工業區裝卸平台事故',scene:'mass-industry',kind:'工安事故',desc:'裝卸平台局部倒塌，工安已隔離危險區。',aid:1,count:5,spots:[[21,29],[37,25],[49,53],[69,37],[82,64]]},
  {name:'北渠轉運站淹水撤離事故',scene:'mass-flood',kind:'撤離事故',desc:'積水阻斷轉運站出口，救護隊在可通行區接應。',aid:3,count:10,spots:[[18,20],[35,18],[53,19],[79,26],[29,40],[57,42],[80,48],[18,67],[43,73],[71,70]]}
];
const FIELD_INJURIES=[
  {name:'肢體外傷',hint:'肢體出血，回應開始變慢。',skills:[1,2,0],best:2},
  {name:'呼吸不穩',hint:'呼吸急促，生命徵象不穩定。',skills:[7,10,0],best:10},
  {name:'搬運受阻',hint:'無法自行移動，需要車組協助脫離。',skills:[0,20,3],best:20},
  {name:'意識變化',hint:'呼叫時反應遲緩，需優先確認狀態。',skills:[10,0,7],best:7}
];
const FIELD_TIME=78;
const FIELD_COLORS=['green','yellow','red','black'];
const FIELD_LABELS=['綠牌 · 可等候','黃牌 · 需關注','紅牌 · 需優先','黑牌 · 無生命反應'];
const FIELD_SIGNS=['可自行移動，能清楚回答。','無法自行走動，仍有回應。','呼喚反應微弱，狀態急速下滑。','無生命反應。'];
let fieldTimer;
let fieldLast=0;
let fieldInput={};
let fieldStick={x:0,y:0};
let fieldPrompt=null;
let skipIncident=false;

function maybeIncident(action,args=[]) {
  if (skipIncident||screen!=='game'||tutorial||state.cert<1||state.active||state.incident||state.ending!==null||
      state.weeklyBulletin||state.pendingMove||state.hospital||state.week>=240) return false;
  const first=state.incidentCount===0;
  if (state.week<(state.incidentNextWeek??0)||(!(first&&action==='week')&&Math.random()>=.1)) return false;
  const template=state.incidentCount%INCIDENTS.length;
  const plan=INCIDENTS[template];
  const fixed=state.companyTeam?.members??[];
  const pool=[...new Set([...fixed,...NPCS.filter(n=>!n.chief&&npcCert(n)>=1).map(n=>n.id)])];
  const randomPool=pool.filter(id=>!fixed.includes(id)).sort((a,b)=>((a+state.week*7)%NPCS.length)-((b+state.week*7)%NPCS.length));
  const members=[...fixed,...randomPool].slice(0,plan.aid);
  state.incidentCount++;
  state.incidentNextWeek=state.week+3;
  state.incident={
    template, status:'brief', role:'aid', practice:first?1:0, resume:{action,args}, time:FIELD_TIME,elapsed:0, player:{x:50,y:89},
    patients:plan.spots.map(([x,y],i)=>({x,y,injury:(i+template)%FIELD_INJURIES.length,
      hp:[46,72,27,58,85,38,67,32,74,42][i],marked:null,done:false,dead:false,guard:0})),
    npcs:members.map((id,i)=>({id,x:35+i*12,y:87,target:null,work:0})),
    saves:0,deaths:0,correct:0,errors:0,score:0,message:'等待部署。'
  };
  closeDrawer();save();showIncident();
  return true;
}
function distance(a,b) {
  return Math.hypot(a.x-b.x,(a.y-b.y)*.65);
}
function fieldSeverity(p) {
  return p.dead?3:p.hp<40?2:p.hp<68?1:0;
}
function fieldNodes(e) {
  const patients=e.patients.map((p,i)=>'<button type="button" class="patient" data-patient="'+i+'" aria-label="傷患 '+(i+1)+'"><span>'+(i+1)+'</span></button>').join('');
  const teammates=e.npcs.map((n,i)=>'<span class="field-responder field-npc" data-npc="'+i+'" title="'+esc(NPCS[n.id].name)+'" aria-hidden="true">'+(i+1)+'</span>').join('');
  return patients+teammates+'<span class="field-responder field-player" aria-label="玩家">你</span>';
}
const fieldButton=(label,action,value='')=>'<button type="button" data-field="'+action+'" data-value="'+value+'">'+label+'</button>';
function showIncident() {
  const e=state.incident;
  if (!e) return;
  const plan=INCIDENTS[e.template];
  const overlay=$('incident-screen');
  if (!overlay.open) overlay.showModal();
  document.body.dataset.incident='yes';
  const title='<div class="field-head"><div><span class="field-overline">緊急徵召 · '+plan.kind+'</span><h2>'+plan.name+'</h2></div><div class="field-clock" id="field-clock"></div></div>';
  if (e.status==='brief') {
    overlay.innerHTML=title+'<div class="field-map field-preview" style="background-image:url(\''+sceneUrl('scenes/'+plan.scene+'.webp')+'\')">'+
      '<svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M8 55 L8 15 L20 7 L84 7 L93 19 L93 49 L80 55 Z"/></svg></div>'+
      '<div class="field-panel"><p>'+plan.desc+'</p><p>'+e.patients.length+' 名傷患 · '+(e.npcs.length+1)+' 名救護員（含你）</p>'+
      (e.practice?'<p>首次徵召將先在現場練習。完成教學後，傷患才會開始惡化，救援倒數也會同時啟動。</p>':
        '<p>可用 WASD、方向鍵或觸控搖桿移動。靠近方框後點擊傷患，或按 E。</p>')+
      '<div class="field-actions">'+fieldButton('以急救人員進場','begin','aid')+
      (state.cert>=2?fieldButton('以檢傷員進場','begin','triage'):'')+'</div></div>';
  } else if (e.status==='report') {
    const alive=e.patients.length-e.deaths;
    const pending=e.patients.filter(p=>!p.done&&!p.dead).length;
    overlay.innerHTML=title+'<div class="field-panel"><h3>現場任務結算</h3><p>存活 '+alive+'／'+e.patients.length+' · 死亡 '+e.deaths+
      ' · 穩定 '+e.saves+' · 未穩定 '+pending+(e.role==='triage'?' · 正確檢傷 '+e.correct:'')+'</p>'+
      '<p>聲望 '+(e.score>=0?'+':'')+e.score+'。救援紀錄已寫入勤務紀錄。</p>'+fieldButton('繼續原行程','resume')+'</div>';
  } else {
    overlay.innerHTML=title+'<div class="field-legend"><b id="field-role"></b><span>□ 傷患　● 救護員</span><span id="field-count"></span></div>'+
      '<div class="field-map" id="field-map" aria-label="大量傷患現場圖" style="background-image:url(\''+sceneUrl('scenes/'+plan.scene+'.webp')+'\')">'+
      '<svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M8 55 L8 15 L20 7 L84 7 L93 19 L93 49 L80 55 Z"/><path class="field-route" d="M50 55 V37 L28 22 M50 37 L75 20"/></svg>'+
      fieldNodes(e)+'</div><div id="field-coach" class="field-coach" aria-live="polite" hidden></div>'+
      '<div class="field-bottom"><div class="field-joystick" aria-label="移動搖桿" role="img"><span></span></div>'+
      '<div class="field-panel field-live"><p id="field-tip"></p><div class="field-actions" id="field-options"></div><p id="field-message" aria-live="polite"></p></div></div>';
    fieldLast=Date.now();
    clearInterval(fieldTimer);
    fieldTimer=setInterval(tickIncident,100);
    updateField();
  }
}
function updateField() {
  const e=state.incident;
  if (!e||e.status!=='live') return;
  $('field-clock').textContent=e.practice?'教學 · 計時暫停':Math.ceil(e.time)+' 秒';
  $('field-role').textContent=e.role==='triage'?'檢傷員':'現場急救員';
  $('field-count').textContent='穩定 '+e.patients.filter(p=>p.done).length+' · 死亡 '+e.deaths;
  const map=$('field-map');
  const place=(selector,point)=>{const node=map.querySelector(selector);node.style.left=point.x+'%';node.style.top=point.y+'%';return node;};
  const near=nearestPatient(e);
  e.patients.forEach((p,i)=>{
    const node=place('[data-patient="'+i+'"]',p);
    const category=e.role==='triage'?p.marked:fieldSeverity(p);
    node.dataset.tone=p.done?'stable':category===null?'unknown':FIELD_COLORS[category];
    node.dataset.near=String(near===i);
    node.dataset.guide=String(Boolean(e.practice&&e.practice<4&&i===6));
    node.setAttribute('aria-label','傷患 '+(i+1)+(p.dead?'，死亡':p.done?'，已穩定':''));
  });
  e.npcs.forEach((n,i)=>place('[data-npc="'+i+'"]',n));
  place('.field-player',e.player);
  $('field-message').textContent=e.message;
  if (fieldPrompt!==null&&distance(e.player,e.patients[fieldPrompt])>11) fieldPrompt=null;
  const p=e.patients[fieldPrompt??near];
  const tip=p?fieldPrompt!==null?'傷患 '+(fieldPrompt+1)+' · '+FIELD_SIGNS[fieldSeverity(p)]+(p.dead?'':FIELD_INJURIES[p.injury].hint):
    '附近傷患 '+(near+1)+' · '+(p.dead?'已死亡':p.done?'已穩定':FIELD_INJURIES[p.injury].hint):
    '靠近傷患後，點擊方框或按 E 檢視。';
  $('field-tip').textContent=tip;
  let choices='';
  if (p&&fieldPrompt!==null) {
    if (e.role==='triage'&&p.marked===null&&!p.done) {
      choices=FIELD_LABELS.map((label,i)=>fieldButton(label,'mark',i)).join('');
    } else if (e.role==='aid'&&!p.dead&&!p.done) {
      const injury=FIELD_INJURIES[p.injury];
      choices=injury.skills.filter(id=>SKILLS[id][1]<=state.cert).map(id=>fieldButton(SKILLS[id][0],'treat',id)).join('');
    }
  } else if (p&&(e.role==='triage'?p.marked===null&&!p.done:!p.dead&&!p.done)) {
    choices=fieldButton('檢視傷患','inspect',near);
  }
  const options=$('field-options');
  if (e.practice===4) choices=fieldButton('開始正式救援','deploy');
  options.dataset.guide=String(Boolean(e.practice&&e.practice>=2));
  if (options.dataset.markup!==choices) {options.dataset.markup=choices;options.innerHTML=choices;}
  const coach=$('field-coach');
  coach.hidden=!e.practice;
  const instruction=[
    '',
    '① 圓形「你」是玩家，方框是傷患。用 WASD、方向鍵或下方搖桿，往發光的 7 號傷患移動。',
    '② 點擊發光的傷患或「檢視傷患」，也能按 E 查看目前狀態。',
    e.role==='triage'?'③ 依提示選擇檢傷牌色。這位傷患無法自行移動，但仍有回應，試著選黃牌。':
      '③ 依傷患狀態選擇技能。這位傷患需要協助脫離，看看哪個選項最符合。',
    '練習完成。正式救援會開始倒數，傷患可能惡化或死亡。留意現場回報，並與車組分頭行動。'
  ][e.practice]??'';
  if (coach.textContent!==instruction) coach.textContent=instruction;
}
function nearestPatient(e) {
  if (e.practice) return e.practice<4&&distance(e.patients[6],e.player)<=10.5?6:null;
  let chosen=null,best=10.5;
  e.patients.forEach((p,i)=>{
    if (p.done||e.role==='triage'&&p.marked!==null||e.role==='aid'&&p.dead) return;
    const range=distance(p,e.player);
    if (range<=best) {best=range;chosen=i;}
  });
  return chosen;
}
function fieldStep(p,x,y,seconds,speed) {
  p.x=clamp(p.x+x*seconds*speed,5,95);
  p.y=clamp(p.y+y*seconds*speed*1.45,7,94);
}
function stabilizePatient(e,p) {
  if (p.done||p.dead) return;
  p.done=true;e.saves++;
}
function tickIncident() {
  const e=state.incident;
  if (!e||e.status!=='live') {clearInterval(fieldTimer);return;}
  const now=Date.now();
  const elapsed=Math.min(.35,Math.max(0,(now-fieldLast)/1000));
  fieldLast=now;
  const x=Number(Boolean(fieldInput.d||fieldInput.arrowright))-Number(Boolean(fieldInput.a||fieldInput.arrowleft))+fieldStick.x;
  const y=Number(Boolean(fieldInput.s||fieldInput.arrowdown))-Number(Boolean(fieldInput.w||fieldInput.arrowup))+fieldStick.y;
  const norm=Math.max(1,Math.hypot(x,y));
  if (e.practice!==4) fieldStep(e.player,x/norm,y/norm,elapsed,28);
  if (e.practice) {
    if (e.practice===1&&nearestPatient(e)===6) {e.practice=2;save();}
    updateField();return;
  }
  const previousSecond=Math.floor(e.elapsed);
  e.elapsed+=elapsed;e.time=Math.max(0,FIELD_TIME-e.elapsed);
  e.npcs.forEach(n=>{
    const assigned=e.patients[n.target];
    if (!assigned||assigned.dead||assigned.done) {
      const blocked=e.npcs.filter(other=>other!==n).map(other=>other.target);
      const choices=e.patients.map((p,i)=>({p,i})).filter(({p,i})=>!p.dead&&!p.done&&!blocked.includes(i)&&
        (e.role==='aid'||p.marked!==null&&p.marked<3));
      choices.sort((a,b)=>{
        const priority=e.role==='triage'?b.p.marked-a.p.marked:0;
        return priority||distance(n,a.p)-distance(n,b.p);
      });
      n.target=choices[0]?.i??null;n.work=0;
    }
    const p=e.patients[n.target];
    if (!p) return;
    if (distance(n,p)>4) {
      const dx=p.x-n.x,dy=(p.y-n.y)*.65,range=Math.hypot(dx,dy);
      fieldStep(n,dx/range,dy/range,elapsed,11);
    } else {
      n.work+=elapsed;
      p.guard=Math.max(p.guard,1);
      if (n.work>=Math.max(4,9-npcCert(NPCS[n.id]))) {
        stabilizePatient(e,p);
        e.message=NPCS[n.id].name+' 已完成傷患 '+(n.target+1)+' 的支援。';
      }
    }
  });
  for (const [i,p] of e.patients.entries()) {
    if (p.dead||p.done) continue;
    p.guard=Math.max(0,p.guard-elapsed);
    p.hp-=elapsed*(p.guard>0?.25:fieldSeverity(p)===2?1.32:fieldSeverity(p)===1?.87:.53);
    if (p.hp<=0) {p.hp=0;p.dead=true;e.deaths++;e.message='傷患 '+(i+1)+' 已無生命反應。';}
  }
  if (!e.time||e.patients.every(p=>p.done||p.dead)) {completeIncident();return;}
  if (Math.floor(e.elapsed)!==previousSecond) save();
  updateField();
}
function attemptFieldAction(action,value) {
  const e=state.incident;
  if (!e||e.status!=='live') return;
  if (action==='deploy'&&e.practice===4) {
    e.practice=0;e.message='正式救援開始。';fieldPrompt=null;fieldLast=Date.now();save();updateField();return;
  }
  if (e.practice===4||e.practice&&action==='inspect'&&value!==6) return;
  if (action==='inspect') {
    const p=e.patients[value];
    if (!p||distance(e.player,p)>11) {e.message='請先移動到傷患旁。';updateField();return;}
    fieldPrompt=value;
    if (e.practice===2) {e.practice=3;save();}
    updateField();return;
  }
  const p=e.patients[fieldPrompt];
  if (!p||distance(e.player,p)>11||p.done) return;
  if (e.practice===3) {
    const injury=FIELD_INJURIES[p.injury];
    if (e.role==='triage'&&action==='mark'&&FIELD_LABELS[value]) {
      e.message=value===fieldSeverity(p)?'練習正確：黃牌會加入 NPC 的處理優先序。':'練習提示：這位傷患應標黃牌，NPC 會依牌色安排支援。';
    } else if (e.role==='aid'&&action==='treat'&&injury.skills.includes(value)&&SKILLS[value][1]<=state.cert) {
      e.message=value===injury.best?'練習正確：這項技能符合傷患狀態。':'練習提示：這位傷患適合用「'+SKILLS[injury.best][0]+'」。正式處置會依技能與能力判定。';
    } else return;
    e.practice=4;fieldPrompt=null;save();updateField();return;
  }
  if (action==='mark'&&e.role==='triage'&&p.marked===null&&FIELD_LABELS[value]) {
    p.marked=value;
    if (value===fieldSeverity(p)) {e.correct++;e.message='檢傷正確，已通知車組依優先序處理。';}
    else {e.errors++;e.message='檢傷標記與當前狀態不符，可能延誤支援。';}
  } else if (action==='treat'&&e.role==='aid'&&!p.dead) {
    const injury=FIELD_INJURIES[p.injury];
    if (!injury.skills.includes(value)||SKILLS[value][1]>state.cert) return;
    const expected=value===injury.best;
    const chance=clamp((expected?.68:.26)+effectiveStat(0)*.0025+effectiveSkill(value)*.011,.15,.98);
    if (Math.random()<chance) {stabilizePatient(e,p);gainSkill(value,3);e.message='處置成功，傷患狀態已穩定。';}
    else {
      e.errors++;p.hp=Math.max(0,p.hp-(expected?7:15));gainSkill(value,1);e.message='處置失敗，傷患狀態惡化。';
      if (!p.hp) {p.dead=true;e.deaths++;e.message='處置失敗，傷患已無生命反應。';}
    }
  } else return;
  fieldPrompt=null;
  if (e.patients.every(patient=>patient.done||patient.dead)) {completeIncident();return;}
  save();updateField();
}
function completeIncident() {
  const e=state.incident;
  if (!e||e.status!=='live') return;
  clearInterval(fieldTimer);
  fieldInput={};fieldStick={x:0,y:0};fieldPrompt=null;
  e.status='report';
  e.score=e.saves*2+e.correct-e.deaths*3-e.errors;
  state.rep=Math.max(0,state.rep+e.score);
  log('突發事件｜'+INCIDENTS[e.template].name+' · 穩定 '+e.saves+' · 死亡 '+e.deaths+' · 正確檢傷 '+e.correct+' · 聲望 '+e.score);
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
    if (!target||!state.incident) return;
    const action=target.dataset.field;
    if (action==='begin'&&state.incident.status==='brief') {
      state.incident.role=target.dataset.value==='triage'&&state.cert>=2?'triage':'aid';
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

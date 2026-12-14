const $ = id => document.getElementById(id);
const money = n => 'NT$ ' + n.toLocaleString('zh-TW');
const clamp = (n,min,max) => Math.max(min,Math.min(n,max));
const esc = n => String(n).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fresh = () => ({
  name:'玩家角色',avatar:PLAYER_AVATARS[0],week:1,ap:3,energy:100,stats:[...BASE_STATS],cert:0,certWeek:1,
  cash:25000,rep:10,hours:0,critical:0,goodwill:0,swift:0,faction:-1,role:0,merit:0,
  skills:{0:1,7:1},xp:{},links:{},partnerXP:{},partnerCert:{},graduates:0,
  stock:[4,0,0],refill:true,equipment:false,gearOwned:[],equippedGear:[],contacts:null,companyTeam:null,squad:[],fleet:0,employees:0,policy:0,
  company:'東灣救護',season:0,streak:0,revenue:0,freelance:0,negative:0,errors:0,deaths:0,
  hospital:0,bind:0,attempt:null,active:null,weeklyBulletin:null,pendingMove:null,companyPlan:null,cityOpportunity:null,ending:null,completed:[],result:'',injury:0,
  incident:null,incidentCount:0,incidentNextWeek:0,incidentArchive:[],incidentDeck:[],
  logs:[[1,'踏入民間救護圈。取得 EMT-1 前，可在 622 便利商店打工籌措學費。']]
});
let state = fresh();
let notice = 0;
let npcFilter = {name:'',faction:'all'};
const dialog = $('dialog');
function log(message) {
  state.logs.unshift([state.week,message]);
  state.logs.length = Math.min(state.logs.length,120);
}
function toast(message) {
  $('toast').textContent = message;
  $('toast').style.display = 'block';
  clearTimeout(notice);
  notice = setTimeout(()=>$('toast').style.display='none',2600);
}
function button(label,action,value='',disabled=false,style='') {
  return '<button class="'+style+'" data-action="'+action+'" data-value="'+value+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
}
const openButton = (label,target,style='') => '<button class="'+style+'" data-open="'+target+'">'+label+'</button>';
const row = (title,note='',right='') => '<div class="row"><div><strong>'+title+'</strong>'+(note?'<p>'+note+'</p>':'')+'</div>'+right+'</div>';
const item = (title,note,buttons='') => '<article class="item"><h3>'+title+'</h3><p>'+note+'</p>'+(buttons?'<div class="buttons">'+buttons+'</div>':'')+'</article>';
const metric = (name,value) => '<div class="metric"><span>'+name+'</span><b>'+value+'</b></div>';
const meter = (value,danger=false) => '<div class="meter'+(danger?' danger':'')+'"><div style="width:'+clamp(value,0,100)+'%"></div></div>';
const portrait = id => '<span class="portrait" aria-hidden="true" style="background-position:'+((id%8)*100/7)+'% '+(Math.floor(id/8)*100/8)+'%"></span>';
const rel = id => state.links[id]||0;
const level = id => state.skills[id]||0;
const isWork = () => state.role>0&&state.cert>0;
const available = () => state.ap>0 && !state.active && !state.incident && !state.weeklyBulletin && !state.pendingMove && state.ending===null;
const factionName = () => state.faction===4?esc(state.company):FACTIONS[state.faction]?.[0]||'在野';
const title = () => ['在野'+(state.cert?'救護員':'見習生'),'一般隊員','車組長','分部長','創辦人'][state.role];
const npcCert = npc => state.partnerCert[npc.id]??npc.cert;
const tier = index => ['<span class="triage green">綠牌</span>','<span class="triage yellow">黃牌</span>','<span class="triage red">紅牌</span>'][index];
const pay = c => [3300,8600,19500][c[3]] + c[4]*3100 + (c[2]===1?1400:0);
const assets = () => state.cash+state.fleet*1100000+(state.equipment?180000:0);
const packed = () => Math.min(state.fleet,Math.floor((state.employees+state.squad.length+1)/3));
const weekLabel = w => '第 '+(Math.floor((w-1)/48)+1)+' 年 · 第 '+((w-1)%48+1)+' 週';
function skillDifficulty(id) {
  return SKILL_DIFFICULTIES[SKILLS[id][5]];
}
function skillXpRequired(id,currentLevel=level(id)) {
  return Math.ceil((currentLevel?4+currentLevel*2:2)*skillDifficulty(id)[1]);
}
function skillProgress(id) {
  return level(id)>=SKILL_MAX_LEVEL?'已達上限':'熟練度 '+(state.xp[id]||0)+' / '+skillXpRequired(id);
}
function gainSkill(id,amount) {
  if (level(id)>=SKILL_MAX_LEVEL) return;
  state.xp[id]=(state.xp[id]||0)+amount;
  while (level(id)<SKILL_MAX_LEVEL && state.xp[id]>=skillXpRequired(id)) {
    state.xp[id]-=skillXpRequired(id);
    state.skills[id]=level(id)+1;
  }
  if (level(id)===SKILL_MAX_LEVEL) state.xp[id]=0;
}
function consume(ap=1,energy=0) {
  state.ap-=ap;
  state.energy=clamp(state.energy-energy,0,100);
  if (state.energy===0 && !state.hospital) {
    state.hospital=2;
    state.ap=0;
    log('精力耗盡，接下來需住院休養兩週。');
  }
}
function addRel(id,n) {state.links[id]=clamp(rel(id)+n,0,100);}
function logLines(count) {
  return state.logs.slice(0,count).map(([w,message])=>'<div class="logline"><span>'+esc(message)+'</span><time>第 '+w+' 週</time></div>').join('');
}
function view(name,heading,content) {
  const sameDrawer=drawer===name;
  const locked=name==='week-bulletin'||name==='action-playing';
  stopPlayback();
  drawer=name;
  dialog.dataset.view=name;
  dialog.setAttribute('aria-label',heading);
  const saveButton=screen==='game'&&!tutorial&&!locked&&name!=='save-slots'&&name!=='save-confirm'?
    button('存檔','drawer-save','',false,'drawer-save'):'';
  const coach=tutorial&&['job','job-playing','job-report','train','rest','exam'].includes(name)?tutorialNote(true):'';
  $('dialog-inner').innerHTML='<div class="dialog-title"><h2 tabindex="-1">'+heading+'</h2><div>'+saveButton+(locked?'':button('×','close'))+'</div></div>'+coach+content;
  if (!locked) $('dialog-inner').querySelector('[data-action="close"]').ariaLabel='關閉面板';
  if (!dialog.open) {
    if (screen==='home'||locked) dialog.showModal();
    else dialog.show();
  }
  if (!sameDrawer) {
    dialog.scrollTop=0;
    $('dialog-inner').querySelector('h2').focus({preventScroll:true});
  }
  layoutMobilePanel(sameDrawer);
  render();
}
function duties() {
  if (!state.cert) return [];
  const order=currentCompanyOrder();
  const chosen = order&&order.status!=='excused'?[order.id]:[];
  const city=currentOpportunity();
  if (city?.kind==='duty'&&dutyRequirement(CASES[city.caseId])<=state.cert) chosen.push(city.caseId);
  for (let category=0;category<GROUPS.length;category++) {
    const entries=CASES.slice(0,normalCaseCount).map((c,id)=>({c,id})).filter(({c})=>c[2]===category && c[4]<=state.cert);
    const index=(state.week+category-1)%entries.length;
    chosen.push(entries[index].id);
    const urgent=entries.find(({c})=>c[3]===2 && c[4]===state.cert);
    if (urgent && urgent.id!==entries[index].id) chosen.push(urgent.id);
  }
  return [...new Set(chosen)];
}
function eligiblePartner(npc) {
  if (npc.chief||hasEmployer()||!knowsNpc(npc)||npcCert(npc)<1) return false;
  if (state.squad.includes(npc.id)) return true;
  return state.faction>=0 && state.faction===npc.faction || npc.faction<0 && rel(npc.id)>=30;
}
function dispatch() {
  if (state.active) return state.active.kind==='exam'?quiz():openPlayback();
  if (!state.cert) return partTimeView();
  const partners=NPCS.filter(eligiblePartner);
  const picked=state.selectedPartner;
  const options=hasEmployer()?companyTeamSummary():!partners.length?row('勤務搭檔','由派遣站輪值安排。'):
    '<label>勤務搭檔 <select id="partner"><option value="-1">派遣站輪值搭檔</option>'+
    partners.map(n=>'<option value="'+n.id+'"'+(picked===n.id?' selected':'')+'>'+n.name+' · '+CERT[npcCert(n)]+'</option>').join('')+'</select></label>';
  const order=currentCompanyOrder();
  const city=currentOpportunity();
  const cases=duties().sort((a,b)=>Number(b===order?.id)-Number(a===order?.id)||
    Number(CASES[b][2]===FACTIONS[state.faction]?.[5])-Number(CASES[a][2]===FACTIONS[state.faction]?.[5]));
  const partner=selectedPartner();
  const locked=GROUPS.map((_,category)=>CASES.find(c=>c[2]===category&&dutyRequirement(c)>state.cert)).filter(Boolean);
  view('dispatch',isWork()?'公司派單板':'兼職外包板',companyScorecard()+
    '<p class="muted">'+(order?'優先完成公司指派。加派勤務可另外承接。':'確認後自動處理勤務。')+
    '難度依屬性、技能、精力、搭檔與補給估算。</p>'+options+'<div class="list">'+
    cases.map(id=>{
      const c=CASES[id];
      const done=state.completed.some(([w,cid])=>w===state.week&&cid===id);
      const label=order&&order.status!=='excused'&&order.id===id?' <span class="badge company-required">公司指派</span>':
        city?.caseId===id?' <span class="badge company-required">本週限定</span>':'';
      return row(c[0]+label+'　'+tier(c[3])+' '+difficultyBadge(dutyDifficulty(c,id,partner)),
        GROUPS[c[2]]+' · '+c[1]+' · 基準 '+money(dutyBase(c)),button(done?'已出勤':'選擇勤務','prepare',id,done||!available()||state.cert<dutyRequirement(c)));
    }).join('')+'</div>'+
    (locked.length?'<details class="recovery"><summary>需更高證照的勤務</summary><div class="list">'+
      locked.map(c=>row(c[0]+'　'+difficultyBadge(4),'需 '+CERT[dutyRequirement(c)]+' 證照')).join('')+'</div></details>':'')+
    (tutorial?'':'<div class="action-line">'+opportunityLink()+openButton('622 便利商店打工','job')+'</div>'));
}
function prepare(id) {
  if (!state.cert) return partTimeView();
  if (!duties().includes(id)) return dispatch();
  const c=CASES[id];
  const partner=selectedPartner();
  const bag=dutyBag(c);
  const restock=bag>=0&&state.stock[bag]===0;
  const refill=restock&&canRefill(bag);
  view('prepare',c[0],'<p>'+tier(c[3])+'　'+difficultyBadge(dutyDifficulty(c,id,partner))+'　'+c[1]+'</p>'+
    (currentCompanyOrder()?.id===id?row('公司指派','須於本週內完成，勤務品質將列入月底考核。'):'')+
    (currentOpportunity()?.caseId===id?row('限時支援',currentOpportunity().benefit):'')+
    (hasEmployer()?companyTeamSummary():row('勤務搭檔',partner?partner.name+' · '+CERT[npcCert(partner)]:'派遣站輪值搭檔'))+
    row('勤務補給',bag<0?'常備器材':BAGS[bag]+' · '+(restock?(refill?'出勤時補貨 '+money(supplyCost(bag)):'庫存不足，處置檢定會扣分'):'庫存 '+state.stock[bag]))+
    row('基準報酬',money(dutyBase(c))+' · 依結果發放 100%、75% 或 10%')+
    '<div class="action-line">'+button('確認出勤','start-duty',id,!available()||state.cert<dutyRequirement(c),'primary')+openButton('返回派遣板','dispatch')+'</div>');
}
function finishDuty(a) {
  if (state.active!==a) return;
  const c=CASES[a.id];
  const partner=NPCS[a.partner];
  const result=dutyOutcome(a.checks.map(check=>check.score));
  const successful=result.percent!==10;
  const amount=Math.floor(dutyBase(c)*result.percent/100);
  const reputation=Math.round((successful?3+c[3]*4:1)*(state.faction===2?1.5:1));
  state.active=null;
  if (state.role<3) state.cash+=amount;
  state.rep+=reputation;
  state.hours+=5+c[3]*2;
  state.critical+=Number(c[3]===2);
  state.goodwill+=Number(successful&&(c[2]===2||c[2]===4));
  state.swift+=Number(successful&&c[2]===1&&state.faction<0);
  state.injury+=Number(!successful&&c[2]===2);
  if (!successful&&c[3]===2) {state.errors++;state.deaths++;}
  if (isWork()) {
    state.merit+=result.merit;
    state.revenue+=Math.floor(pay(c)*result.percent/100);
    if (successful&&knowsNpc(NPCS[state.faction])) addRel(state.faction,2);
  }
  let promotion='';
  if (partner) {
    const current=npcCert(partner);
    addRel(partner.id,successful?8:3);
    state.partnerXP[partner.id]=(state.partnerXP[partner.id]||0)+Number(successful);
    if (current<2&&state.partnerXP[partner.id]>=(current?7:4)) {
      state.partnerCert[partner.id]=current+1;
      state.partnerXP[partner.id]=0;
      state.graduates+=Number(current===1);
      promotion=partner.name+' 通過夥伴考選，取得 '+CERT[current+1]+'。';
      log(promotion);
    }
  }
  consume(0,Math.max(8,18+c[3]*6-Math.floor((effectiveStat(2)+effectiveSkill(20)*3)/8)));
  state.completed.push([state.week,a.id,result.label]);
  creditCompanyOrder(a.id,successful);
  const city=currentOpportunity();
  const cityResult=city?.caseId===a.id?settleOpportunity(city,successful):'';
  const report=c[0]+' · '+result.label+' · '+(state.role>=3?'分部認列 ':'收入 ')+money(amount)+' · 聲望 +'+reputation;
  state.result=report;
  state.lastDuty=a.id;
  teach(1);
  log(report);
  const encounter=meetAfterAction('duty');
  if (state.errors>=3) {finish(7);save();return;}
  save();
  view('report','勤務結算',
    playbackMarkup(a,'勤務結算','scenes/depot.webp','勤務結算','',DUTY_STAGES,true)+
    '<div class="playback-reward"><strong class="'+result.tone+'">'+result.label+' · '+result.percent+'%</strong><b>'+money(amount)+'</b></div>'+
    '<p class="storage-note">'+(state.role>=3?'分部認列 · ':'')+'聲望 +'+reputation+' · 剩餘行動力 '+state.ap+' / 3</p>'+
    (encounter?'<p class="good" role="status">'+esc(encounter)+'</p>':'')+
    ticketLog(a.checks,3)+(cityResult?'<p>'+esc(cityResult)+'</p>':'')+(promotion?'<p>'+promotion+'</p>':'')+'<div class="action-line">'+
    (tutorial?'':openButton('返回派遣板','dispatch'))+button('回到總覽','close','',false,'primary')+'</div>');
}
function trainView() {
  const canTrain=available()&&(!tutorial||tutorial.step===2);
  const fee=trainingFee(),skillFee=trainingFee(0);
  view('train','進修鍛鍊','<p class="muted">每次消耗 1 點行動力與 9 精力。可鍛鍊屬性或指定技能進修。</p>'+
    '<div class="training-fees"><span>基礎訓練 '+money(fee)+'</span><span>專項進修 '+money(skillFee)+'</span><span>存款 '+money(state.cash)+'</span></div>'+
    (tutorial?'<p class="muted">教學練習免學費。</p>':state.cash<fee?'<p class="yellow">存款不足，暫時無法進修。</p>':state.cash<skillFee?'<p class="yellow">存款可支付基礎訓練，專項進修費用不足。</p>':'')+'<div class="commands">'+
    STATS.map((name,id)=>button('練'+name+'<small>'+state.stats[id]+' / 100</small>','train',id,!canTrain||state.cash<fee,'command')).join('')+
    '</div><div class="filters"><select id="skill-select" aria-label="選擇進修技能">'+SKILLS.map(([name,cert],i)=>cert<=state.cert||(state.cert===0&&i===8)?
      '<option value="'+i+'">'+name+' · '+skillDifficulty(i)[0]+' · Lv.'+level(i)+'/'+SKILL_MAX_LEVEL+' · '+skillProgress(i)+'</option>':'').join('')+'</select>'+
    button('專項進修','skill','',!canTrain||state.cash<skillFee)+'</div>');
}
function train(id,skill=null) {
  if (!available()||tutorial&&tutorial.step!==2) return;
  const fee=trainingFee(skill);
  if (state.cash<fee) return;
  state.cash-=fee;
  const gain=(state.faction===3?6:4)-(state.energy<20?2:0);
  state.stats[id]=clamp(state.stats[id]+(skill===null?gain:Math.ceil(gain/2)),0,100);
  if (skill===null) {
    SKILLS.forEach((s,i)=>{
      if (s[2]===id&&(s[1]<=state.cert||state.cert===0&&i===8)) gainSkill(i,state.faction===3||state.cert===0?3:2);
    });
  } else gainSkill(skill,state.faction===3?9:6);
  consume(1,9);
  const message=skill===null?'完成'+STATS[id]+'訓練。':'完成專項進修：'+SKILLS[skill][0]+' Lv.'+level(skill)+'。';
  log(message+(fee?' 學費 '+money(fee)+'。':''));
  meetAfterAction('training',id);
  teach(2); trainView();
}
function restView() {
  view('rest','休養調整',row('目前精力',state.energy+' / 100'+(state.energy<20?' · 過勞':''))+
    '<p>消耗 1 點行動力，恢復 42 點精力。</p>'+button('安排休養','rest','',!available()||state.energy===100||Boolean(tutorial&&tutorial.step!==3),'primary'));
}
function rest() {
  if (!available()||state.energy===100) return;
  consume();
  state.energy=clamp(state.energy+42,0,100);
  let event='整理勤務筆記並充分休息。';
  if (state.week%7===0&&!state.logs.some(([w,m])=>w===state.week&&m.includes('街坊'))) {
    state.rep+=3;
    event='街坊認出你是上回執勤的救護員，特地前來道謝。聲望 +3。';
  }
  log(event);teach(3);restView();
}
function people(preserve=false) {
  const match=npc=>npc.name.includes(npcFilter.name.trim())&&(npcFilter.faction==='all'||String(npc.faction)===npcFilter.faction);
  const known=NPCS.filter(knowsNpc);
  const list=known.filter(match).sort((a,b)=>rel(b.id)-rel(a.id)||a.id-b.id);
  const markup=list.map(n=>{
    const affinity=rel(n.id);
    const mentor=npcCert(n)>=SKILLS[n.skill][1]&&SKILLS[n.skill][1]<=state.cert;
    return '<article class="item"><div class="identity">'+portrait(n.id)+'<div><h3>'+n.name+'　<span class="badge">'+CERT[npcCert(n)]+'</span></h3><p>'+ (FACTIONS[n.faction]?.[0]||'在野')+' · '+n.place+' · 好感 '+affinity+'</p></div></div>'+
      '<p>'+n.bio+'。專長 '+SKILLS[n.skill][0]+'。</p><div class="buttons">'+button('閒聊','social',n.id*3,!available())+
      button('請客 · $800','social',n.id*3+1,!available()||state.cash<800)+
      button('請教專長','social',n.id*3+2,!available()||affinity<60||!mentor)+
      (affinity>=80?button('搭檔往事','story',n.id):'')+'</div></article>';
  }).join('')||'<p>'+(known.length?'目前沒有符合搜尋條件的聯絡人。':'目前還沒有聯絡人。打工、進修或執勤結束後，有機會遇見新朋友。')+'</p>';
  if (preserve) {
    $('npc-list').innerHTML=markup;
    layoutMobilePanel();
    return;
  }
  view('people','同業交際','<div class="filters"><input id="npc-name" aria-label="搜尋角色" placeholder="搜尋姓名" value="'+esc(npcFilter.name)+'"><select id="npc-faction" aria-label="篩選勢力">'+
    [['all','全部勢力'],['-1','在野'],...FACTIONS.map((f,i)=>[String(i),f[0]])].map(([id,label])=>
      '<option value="'+id+'"'+(id===npcFilter.faction?' selected':'')+'>'+label+'</option>').join('')+
    '</select></div><div class="list" id="npc-list">'+markup+'</div>'+
    '<details class="recovery"><summary>好感度門檻</summary><p>好感 30 可邀請在野持證者搭檔，60 可請教符合資格的專長，80 可聽搭檔往事。受僱期間依公司編制出勤。</p></details>');
}
function social(value) {
  if (!available()) return;
  const n=NPCS[Math.floor(value/3)],type=value%3;
  if (!knowsNpc(n)) return;
  if (type===1 && state.cash<800 || type===2 && (rel(n.id)<60||SKILLS[n.skill][1]>state.cert||npcCert(n)<SKILLS[n.skill][1])) return;
  consume();
  const gain=[12,24,5][type]+Math.floor(effectiveStat(3)/18);
  addRel(n.id,gain);
  if (type===1) state.cash-=800;
  if (type===2) gainSkill(n.skill,10);
  const message=n.name+' · '+['同業交流','餐敘','專長指導'][type]+' · 好感 '+rel(n.id);
  log(message);people();
}
function exam() {
  const step=state.cert+1,age=state.week-state.certWeek;
  const [tec,cal,phy,cha]=state.stats;
  const conditions=[
    [],
    [[tec>=30,'專業 ≥ 30','stat'],[phy>=35,'體魄 ≥ 35','stat'],[level(0)>=2&&level(8)>=1,'創傷初評 Lv.2、CPR 入門 Lv.1','skill']],
    [[age>=24,'持有 EMT-1 滿 24 週（目前 '+age+' 週）'],[state.hours>=120,'有效出勤 ≥ 120 小時'],[tec>=60&&cal>=55,'專業 ≥ 60、冷靜 ≥ 55','stat'],[level(0)>=3&&level(8)>=3,'創傷初評與 CPR 均達 Lv.3','skill']],
    [[age>=48,'持有 EMT-2 滿 48 週（目前 '+age+' 週）'],[state.critical>=25,'紅牌勤務 ≥ 25'],[tec>=80&&cal>=78&&cha>=65,'專業 ≥ 80、冷靜 ≥ 78、交涉 ≥ 65','stat'],[state.rep>=300&&state.errors===0,'聲望 ≥ 300 且無重大疏失'],[level(13)>=4&&level(14)>=3&&level(23)>=3,'靜脈輸液 Lv.4、聲門上呼吸道與檢傷 Lv.3','skill']]
  ][step]||[];
  const referred = isWork() && (state.faction===0?state.merit>=48:state.faction===1?state.merit>=35&&rel(1)>=45:state.faction===2?state.goodwill>=10:tec>=78&&cal>=72);
  const fee=step===1?(isWork()?0:6000):step===2?(referred?6600:22000):referred?0:58000;
  const retry=state.attempt?.cert===step;
  const finalFee=retry?Math.min(fee,step*1000):fee;
  return {step,conditions,fee:finalFee,ready:conditions.every(([yes])=>yes)&&state.cash>=finalFee&&(!retry||state.attempt.week!==state.week),referred,binding:step===3&&referred,pass:[0,70,75,80][step]};
}
const QUESTIONS=[
 [],
 [
  ['出勤現場尚未確認安全，你應先回報哪一項？','現場風險與接近動線','每位組員的考績','下一班的排班紀錄'],
  ['技術站要求完成基礎創傷處置，哪一項符合新進救護員分工？','依技能核可範圍備妥創傷包並複評','跳過核對，改用高階藥組','由旁人自行操作器材'],
  ['家屬焦急地詢問交接安排，你怎麼回應？','說明現在能提供的資訊與接下來的交接流程','保證所有情況都不會改變','請家屬自行向不同單位確認']
 ],
 [
  ['監視器趨勢與派遣單描述不一致，何者最適合列為後續評估依據？','現場複評及具時間標記的監測變化','原始派遣摘要','只保留單次最低數值'],
  ['進階技術站的器材包封條破損，下一步如何安排？','更換合格備品，確認分工與監測後再進站','使用原包完成考試以節省時間','請搭檔略過器材紀錄'],
  ['臨時搭檔對任務優先序有不同理解，你如何協調？','當場確認共同目標、分工與回報節點','各做各的，交班再討論','將兩套方案混用']
 ],
 [
  ['高階筆試要求根據連續監測安排轉送，你優先核對什麼？','趨勢、現況與接收端既定交接條件','單一歷史讀值','同行車隊的速度'],
  ['高階處置站中，手上的資料和指揮醫師指令不一致，你如何應對？','先回讀核對並依團隊流程重新確認','以記憶取代指令紀錄','暫停所有監測，等待書面回覆'],
  ['大型災害中，多家醫院容量變動，誰應收到分流更新？','統一指揮站與相關接收端','只通知首位抵達的同業','等待勤務全部完成再回報']
 ]
];
function examView() {
  if (state.active) return dispatch();
  teach(4);
  if (state.cert===3) return view('exam','政府考選','<p>已持有最高證照 EMTP。</p>');
  const e=exam();
  view('exam','政府考選','<p>目標證照 <span class="badge">'+CERT[e.step]+'</span>　及格 '+e.pass+' 分</p>'+
    '<div class="list">'+e.conditions.map(([yes,label])=>row(label,'','<span class="'+(yes?'good':'muted')+'">'+(yes?'達標':'待達標')+'</span>')).join('')+
    row('報名費',e.binding?'接受公司補助後，需履行 48 週服務約定。':e.referred?'已獲公司薦送。':'')+
    row('應付金額','',money(e.fee))+'</div>'+button('報名並開始考試','start-exam','',!available()||!e.ready,'primary'));
}
function startExam() {
  const e=exam();
  if (!available()||!e.ready||state.cert===3) return;
  state.cash-=e.fee;
  consume();
  state.active={kind:'exam',stage:0,score:0,binding:e.binding,referred:e.referred};
  quiz();
}
function quiz() {
  const a=state.active,s=a.stage,step=state.cert+1;
  const [prompt,...answers]=QUESTIONS[step][s];
  const offset=(state.week+step+s)%3;
  const removed=s===0&&state.stats[0]>=[0,42,72,90][step];
  view('quiz',CERT[step]+' 情境模擬考','<p class="muted">第 '+(s+1)+' / 3 題 · '+['學科觀念','技術考站','現場協作'][s]+' · '+[30,40,30][s]+' 分</p>'+
    '<p>'+prompt+'</p><div class="options">'+answers.map((_,i)=>{
      const j=(i+offset)%3;
      return j===2&&removed?'':button(answers[j],'exam-choice',j);
    }).join('')+'</div>');
}
function gradeExam(choice) {
  const a=state.active,e=exam(),s=a.stage;
  const competency=[state.stats[0],(state.stats[0]+state.stats[2])/2,(state.stats[1]+state.stats[3])/2][s];
  a.score+=choice===0?[30,40,30][s]:Math.floor(competency*.08);
  if (s<2) { a.stage++; quiz(); return; }
  const score=Math.min(100,a.score+(e.step===3&&state.faction===2&&a.referred?5:0));
  const passed=score>=e.pass;
  const certificate=CERT[e.step];
  let issuedGear=[];
  if (passed) {
    state.cert=e.step;
    issuedGear=grantCareerGear();
    state.certWeek=state.week;
    if (a.binding) state.bind=state.week+48;
    SKILLS.forEach((sk,i)=>{if (sk[1]===state.cert) state.skills[i]=Math.max(level(i),1);});
    state.rep+=12*state.cert;
    state.attempt=null;
  } else state.attempt={cert:e.step,week:state.week};
  state.active=null;
  log(certificate+' 考選 '+score+' 分 · '+(passed?'通過':'下週可優惠補考'));
  view('exam-result','考選結果','<p class="'+(passed?'good':'danger-text')+'">'+score+' 分 · '+(passed?'取得 '+certificate:'未達及格線')+'</p>'+
    (issuedGear.length?'<p>配發裝備：'+esc(issuedGear.join('、'))+'</p>':'')+
    '<p class="muted">'+(passed?(e.step===1?'救護派遣已開放，可開始接案或申請救護公司職務。':'新證照與對應技能當週生效。'):'保留累積進度，下週可使用補考優惠。')+'</p>'+button('回到總覽','close','',false,'primary'));
}
function hireOK(id) {
  if (!state.cert) return false;
  const [tec,cal,,cha]=state.stats;
  return [state.cert>=1&&tec>=45,state.swift>=5||cha>=50,state.rep>=50&&!state.injury,(state.cert>=2||Object.values(state.skills).some(l=>l>=4))&&tec>=70&&cal>=65][id];
}
function canFound() { return state.role===0&&state.cert===3&&state.rep>=400&&state.cash>=1500000; }
function career() {
  const locked=Boolean(state.active)||state.ending!==null;
  let content='<p>'+title()+'　<span class="badge">'+CERT[state.cert]+'</span>　'+factionName()+'</p>'+companyTeamSummary()+companyScorecard();
  if (!state.role) {
    content+=(!state.cert?'<p class="muted">取得 EMT-1 後才可申請救護公司職務。</p>':'')+
      '<div class="list">'+FACTIONS.map((f,i)=>row(f[0],f[1]+' · '+f[2]+' · 月薪 '+money(f[4])+' 起<br>'+f[3],
      button('投遞履歷','hire',i,locked||!hireOK(i)))).join('')+
      item('創辦民間救護品牌','EMTP · 聲望 400 · 資金 150 萬。',
        button('申請成立公司','found-form','',locked||!canFound()))+'</div>';
  } else {
    content+='<div class="list">'+row('公司功績',String(state.merit),button('辭職下野','quit-form','',locked||state.bind>state.week))+
    (state.bind>state.week?row('進修服務約定','至第 '+state.bind+' 週'):'' )+
    (state.role===1?row('申請車組長','EMT-2 以上、公司功績 70、考核無待改善',button('申請晉升','promote','',locked||companyWarning()||state.cert<2||state.merit<70)):
      state.role===2?row('申請分部長','EMTP、公司功績 180、總部首領好感 60、考核無待改善',button('申請拔擢','promote','',locked||companyWarning()||state.cert<3||state.merit<180||rel(state.faction)<60)):'')+
    '</div>';
  }
  content+='<div class="list">'+row('一鍵自動補給',BAGS.map((b,i)=>b+' '+state.stock[i]).join(' · '),
    button(state.refill?'已啟用':'已關閉','refill','',locked))+
    item('補給庫存','每次補充 3 份。職員的基礎創傷包由公司提供。',
      BAGS.map((bag,i)=>button(bag+' · '+money(supplyCost(i)),'supply',i,locked||state.cert<i+1||state.cash<supplyCost(i)||state.stock[i]>=9)).join(''))+'</div>';
  if(state.role>=2) {
    const candidates=NPCS.filter(n=>knowsNpc(n)&&!n.chief&&npcCert(n)>=1&&!state.squad.includes(n.id)&&rel(n.id)>=(n.faction<0?60:80));
    content+='<div class="list">'+(state.role===4?item('自營車組',state.squad.length+' / 2 名隊員',
      state.squad.map(id=>button('移出 '+NPCS[id].name,'unsquad',id,locked)).join('')+
      (candidates.length&&state.squad.length<2?'<select id="crew-choice" aria-label="新增車組成員">'+
        candidates.map(n=>'<option value="'+n.id+'">'+n.name+' · '+CERT[npcCert(n)]+'</option>').join('')+'</select>'+button('編入','squad','',locked):'')):'')+
      row('車載重裝設備',state.equipment?'已裝設自動心肺復甦機及重症監護套件':'完成後提高勤務評價。'+money(180000),button('改裝','equipment','',locked||state.equipment||state.cash<180000))+
      '</div>';
  }
  if (state.role>=3) {
    const policy=['重利潤','重口碑','重技術'];
    const contracts=contractPool();
    content+='<div class="list">'+row('分部車隊',state.fleet+' 台 · '+packed()+' 台滿編 · 總資產 '+money(assets()),
      button('擴編 · $680,000','fleet','',locked||state.cash<680000||state.fleet>=6))+
      row('營運方針','連續 S 級季度 '+state.streak+' 季 · 本季認列 '+money(state.season+state.revenue),
      '<select id="policy" aria-label="營運方針"'+(locked?' disabled':'')+'>'+policy.map((p,i)=>'<option value="'+i+'"'+(i===state.policy?' selected':'')+'>'+p+'</option>').join('')+'</select>')+
      item('合約人力池',state.employees+' 名在職 · 每台車組需 3 人。每週更新候選人。',
      contracts.map((n,i)=>button(n.name+' · '+CERT[n.cert]+' · $12,000','contract',i,locked||state.cash<12000||state.employees>=state.fleet*3||state.hiredWeek?.includes(i))).join(''))+
      (state.role===4&&state.cert===3?row('政府委託標案','聲望 500、2 台滿編車組。每月最多承接 1 次。',
        button('投標','tender','',locked||state.rep<500||packed()<2||state.tenderMonth===Math.ceil(state.week/4))):'')+'</div>';
  }
  view('career','職涯／經營',content);
}
function contractPool() {
  const lasts=['連','溫','夏','鍾','蘇','白','潘','程','林','石','尤'];
  const firsts=['柏廷','若宜','君晴','博洋','以真','知遠','昕柔','廷萱','凱新','玄同','至文','均琪','盈潔'];
  return [0,1,2].map(i=>({name:lasts[(state.week*5+i*3)%lasts.length]+firsts[(state.week*7+i*5)%firsts.length],cert:i===2?2:1}));
}
function foundForm() {
  view('found','成立公司','<p>申請及整備需 150 萬，完成後取得 1 台救護車。</p><div class="filters"><input id="company-name" maxlength="18" value="東灣救護" aria-label="公司名稱">'+button('確認成立','found','',false,'primary')+'</div>');
}
function supplyCost(id) {
  return isWork()&&id===0?0:Math.round([450,1650,3400][id]*(1-effectiveSkill(24)*.05));
}
function careerAction(action,id) {
  if (state.active||state.ending!==null) return;
  switch(action) {
    case 'hire':
      if (state.role||!hireOK(id)) return;
      state.faction=id;state.role=1;state.merit=0;state.streak=0;state.season=0;state.revenue=0;
      state.companyPlan=null;issueCompanyOrder();
      log('加入'+FACTIONS[id][0]+'，成為一般隊員。');ensureCompanyTeam();break;
    case 'quit':
      if (!state.role||state.role===4||state.bind>state.week) return;
      state.faction=-1;state.role=0;state.fleet=0;state.employees=0;state.squad=[];state.equipment=false;state.selectedPartner=-1;
      state.revenue=0;state.merit=0;state.season=0;state.streak=0;
      state.companyPlan=null;state.companyTeam=null;
      log('辭去公司職務，回到在野接案。');break;
    case 'leave-founder':
      if (state.role!==4||state.bind>state.week) return;
      state.cash+=Math.round((assets()-state.cash)*.4);
      state.role=3;careerAction('quit');return;
    case 'promote':
      if (companyWarning()) return;
      if (state.role===1&&state.cert>=2&&state.merit>=70) {state.role=2;state.fleet=1;}
      else if (state.role===2&&state.cert===3&&state.merit>=180&&rel(state.faction)>=60) {
        state.role=3;state.fleet=3;state.employees=8;state.season=0;state.streak=0;state.revenue=0;
      } else return;
      log('晉升為'+title()+'。');break;
    case 'found': {
      if (!canFound()) return;
      state.company=id;
      state.cash-=1500000;state.faction=4;state.role=4;state.fleet=1;state.employees=0;state.revenue=0;
      log('創立'+state.company+'。');break;
    }
    case 'refill':state.refill=!state.refill;log(state.refill?'已啟用自動補給。':'已停用自動補給。');break;
    case 'supply':
      if (state.cert<id+1||state.stock[id]>=9||state.cash<supplyCost(id)) return;
      state.cash-=supplyCost(id);state.stock[id]+=3;log('補充 '+BAGS[id]+' 3 份。');break;
    case 'equipment':
      if (state.role<2||state.equipment||state.cash<180000) return;
      state.equipment=true;state.cash-=180000;log('完成車載設備改裝。');break;
    case 'fleet':
      if (state.role<3||state.fleet>=6||state.cash<680000) return;
      state.fleet++;state.cash-=680000;log('增加一台救護車。');break;
    case 'contract':
      if (state.role<3||state.cash<12000||state.employees>=state.fleet*3||state.hiredWeek?.includes(id)) return;
      state.employees++;state.cash-=12000;state.hiredWeek=[...(state.hiredWeek||[]),id];
      log('簽約合約救護員 '+contractPool()[id].name+'。');break;
    case 'tender':
      if (state.role!==4||packed()<2||state.rep<500||state.tenderMonth===Math.ceil(state.week/4)) return;
      state.tenderMonth=Math.ceil(state.week/4);
      state.revenue+=240000;state.rep+=15;state.goodwill+=2;
      log('取得政府委託支援標案，認列收入 NT$ 240,000。');break;
    case 'squad': {
      if (state.role!==4||state.squad.length>=2||!knowsNpc(NPCS[id])||NPCS[id].chief||
          npcCert(NPCS[id])<1||rel(id)<(NPCS[id].faction<0?60:80)) return;
      if (!state.squad.includes(id)) {state.squad.push(id);log(NPCS[id].name+'加入勤務車組。');}
      break;
    }
    case 'unsquad':
      if (state.role!==4||!state.squad.includes(id)) return;
      state.squad=state.squad.filter(who=>who!==id);log(NPCS[id].name+'已移出勤務車組。');break;
    case 'policy':
      if (state.role<3||!Number.isInteger(id)||id<0||id>2) return;
      state.policy=id;log('已更新分部營運方針。');break;
    default:return;
  }
  career();
}
function endingCheck() {
  if (state.errors>=3||state.negative>=2) return 7;
  const [tec,cal,,cha]=state.stats;
  const checks=[
    state.role===4&&packed()>=4&&assets()>=8000000&&state.rep>=700,
    state.cert===3&&tec>=90&&cal>=90&&Object.values(state.skills).filter(l=>l>=5).length>=5&&!state.deaths,
    state.rep>=850&&state.goodwill>=40&&cha>=80,
    state.freelance/240>=.8&&state.cert===3&&state.cash>=3000000&&state.rep>=500,
    state.role===3&&state.streak>=4&&rel(state.faction)>=85,
    Object.values(state.links).filter(s=>s>=80).length>=10&&state.graduates>=3,
    state.cert>=1&&state.errors===0,true
  ];
  return checks.indexOf(true);
}
function finish(id) {
  state.ending=id;
  log('生涯結局：'+ENDINGS[id][0]);
  showEnding();
}
function showEnding() {
  const ending=ENDINGS[state.ending];
  const friends=NPCS.filter(n=>knowsNpc(n)&&rel(n.id)>=60).sort((a,b)=>rel(b.id)-rel(a.id)).slice(0,2);
  view('ending','生涯結算','<h3 class="good">'+ending[0]+'</h3><p>'+ending[1]+'</p>'+
    '<div class="list">'+row('最終證照',CERT[state.cert],esc(state.name))+row('生涯勤務',state.completed.length+' 件 · '+state.hours+' 小時')+row('存款與聲望',money(state.cash)+' · 聲望 '+state.rep)+
    friends.map(n=>'<article class="item identity">'+portrait(n.id)+'<div><h3>'+n.name+'</h3><p>「'+['那一班我一直記得。有你在，大家都能安心交班。','下次路過派遣站，記得來喝杯茶。','我會把你教我的事留給下一班。','我們跑過的路，總有人會接著走。'][n.id%4]+'」</p></div></article>').join('')+'</div>'+
    openButton('開始新生涯','new-run','primary'));
}
function nextWeek() {
  if (state.ending!==null) return showEnding();
  const order=currentCompanyOrder();
  if (!state.weeklyBulletin&&!state.pendingMove&&!state.active&&order?.status==='pending') {
    return view('company-deadline','本週公司指派尚未完成',
      row(CASES[order.id][0],'結束本週後會列為未完成，並計入月底績效。')+
      '<div class="action-line">'+openButton('返回公司派單','dispatch','primary')+button('仍要結束本週','end-assigned-week')+'</div>');
  }
  startWeekBulletin();
}
function advanceWeek() {
  if (state.active||state.weeklyBulletin||state.ending!==null) return;
  const week=state.week;
  closeCompanyWeek();
  state.freelance+=Number(!isWork());
  if (week%4===0) {
    const base=isWork()?(FACTIONS[state.faction]?.[4]||0)+state.cert*4500:0;
    let delta=base+(isWork()&&state.role===2?18000+Math.round(state.revenue*.18):0)-18000;
    if (isWork()&&state.role>=3) {
      const gross=packed()*[310000,265000,278000][state.policy]+Math.round(state.revenue*.65);
      state.season+=gross;
      delta=gross-state.fleet*42000-state.employees*39000-52000-18000;
      if (state.policy===1) state.rep+=packed()*4;
      if (state.policy===2) gainSkill(24,packed()*4);
      if (week%12===0) {
        const s=state.season>=1900000;
        state.streak=s?state.streak+1:0;
        log('季度分部評核 · '+(s?'S 級':'A 級')+' · 營收 '+money(state.season));
        state.season=0;
      }
    }
    delta+=reviewCompanyMonth(base);
    state.revenue=0;
    state.cash+=delta;
    state.negative=state.cash<0?state.negative+1:0;
    log('月底結算 '+(delta>=0?'+':'−')+money(Math.abs(delta))+'，已含生活費。');
  }
  if (state.negative>=2||week>=240) {
    closeDrawer();
    finish(endingCheck());
    save();
    return;
  }
  state.week++;
  state.hiredWeek=[];
  state.ap=3;
  if (state.hospital) {
    state.hospital--;
    state.energy=state.hospital?25:75;
    state.ap=0;
  } else state.energy=clamp(state.energy+20,0,100);
  const order=issueCompanyOrder();
  closeDrawer();
  save();
  toast('已進入'+weekLabel(state.week)+(currentOpportunity()?' · 限時機會：'+currentOpportunity().title:
    order?.status==='pending'?' · 新指派：'+CASES[order.id][0]:''));
}
function manual() {
  view('manual','急救手冊','<p class="muted">遊戲內技能圖鑑。勤務請依角色證照、可用補給與現場分工選擇。</p>'+
    (state.active?openButton('返回進行中的勤務','dispatch','primary'):'')+
    '<div class="list">'+SKILLS.filter((s,i)=>s[1]<=state.cert||level(i)).map(s=>{
      const id=SKILLS.indexOf(s);
      const bonus=effectiveSkill(id)-level(id);
      return row(s[0],s[4]+(s[3]>=0?'　'+BAGS[s[3]]:'')+'<br>學習難度：'+skillDifficulty(id)[0]+' · '+skillProgress(id)+
        (bonus?' · 裝備加成 +'+bonus:''),
        '<span class="badge">Lv.'+level(id)+' / '+SKILL_MAX_LEVEL+'</span>');
    }).join('')+'</div>');
}
function profile() {
  view('profile','救護員檔案','<div class="identity">'+portrait(state.avatar)+'<strong>'+esc(state.name)+'</strong></div>'+
    '<div class="filters"><input id="player-name" maxlength="16" value="'+esc(state.name)+'" aria-label="救護員姓名">'+button('儲存姓名','rename','',false,'primary')+'</div>'+
    '<div class="list">'+row('現職與證照',title()+' · '+CERT[state.cert])+row('執勤時數',state.hours+' 小時 · 紅牌 '+state.critical+' 件')+row('夥伴培訓','協助 '+state.graduates+' 位隊員考取 EMT-2')+row('重大處置疏失',state.errors+' 次')+'</div>');
}
function open(name) {
  if (tutorial&&['job','dispatch','train','rest','exam','people','career'].includes(name)&&name!==TUTORIAL[tutorial.step][3]) {
    toast('請先完成目前的教學步驟。');
    return;
  }
  const views={
    'company-roster':companyRoster,
    'city-opportunity':opportunityView,
    gear:gearView,
    dispatch,job:partTimeView,train:trainView,people,rest:restView,exam:examView,career,manual,profile,ending:showEnding,
    'new-run':newRun,'load-slots':()=>slots('load'),'save-slots':()=>slots('save',drawer),
    logs:()=>view('logs','勤務紀錄',fieldIncidentArchive()+'<div class="list">'+logLines(120)+'</div>')
  };
  views[name]?.();
}
document.addEventListener('click',event=>{
  const target=event.target.closest('button');
  if (state.weeklyBulletin&&target?.dataset.bulletin&&!target.disabled) {
    bulletinControl(target.dataset.bulletin);return;
  }
  if (!target||target.disabled||state.incident||state.weeklyBulletin||state.pendingMove) return;
  if (!target.closest('#more') || target.dataset.open || target.dataset.action) $('more').open=false;
  if (target.dataset.open) {open(target.dataset.open);return;}
  const action=target.dataset.action,id=Number(target.dataset.value);
  switch(action) {
    case 'close':
      if (drawer==='save-slots'||drawer==='save-confirm') returnFromSave();
      else closeDrawer();
      return;
    case 'home':if (tutorial) leaveTutorial();showHome();return;
    case 'home-tutorial':newRun();return;
    case 'select-avatar':
      if (creator&&PLAYER_AVATARS.includes(id)) {
        creator.avatar=id;
        creatorView('[data-action="select-avatar"][data-value="'+id+'"]');
      }
      return;
    case 'roll-stats':rollCreationStats();return;
    case 'confirm-creator':beginTutorial('new');return;
    case 'game-tutorial':if (!tutorial) beginTutorial('game');return;
    case 'tutorial-finish':endTutorial();return;
    case 'tutorial-exit':leaveTutorial();return;
    case 'return-practice':closeDrawer();return;
    case 'drawer-save':slots('save',drawer);return;
    case 'write-slot':requestSlot(id);return;
    case 'confirm-slot':writeSlot(confirmationSlot);return;
    case 'save-slots':slots('save');return;
    case 'save-back':returnFromSave();return;
    case 'read-slot':loadSlot(id);return;
    case 'read-recovery':resumeRecovery(id);return;
    case 'next':nextWeek();break;
    case 'end-assigned-week':startWeekBulletin();break;
    case 'prepare':prepare(id);return;
    case 'start-duty':startDuty(id);break;
    case 'start-job':startJob();break;
    case 'city-job':startJob(true);break;
    case 'city-visit':
      if (!tutorial&&available()&&currentOpportunity()?.kind==='visit'&&currentOpportunity().status==='open') queuePlayerMove('city-visit');
      return;
    case 'gear-catalog':case 'gear-owned':
      gearTab=action==='gear-catalog'?'catalog':'owned';gearView();return;
    case 'gear-best':case 'gear-equip':case 'gear-remove':
      applyGearMove(action,id);return;
    case 'start-exam':case 'exam-choice':case 'train':case 'social':case 'rest':
      queuePlayerMove(action,id);return;
    case 'skill':queuePlayerMove(action,Number($('skill-select').value));return;
    case 'story': {
      const npc=NPCS[id];
      if (!knowsNpc(npc)||rel(id)<80) return;
      const place=npc.place;
      const subject=SKILLS[npc.skill][0];
      const text=[
        '那天收班後，'+npc.name+'在'+place+'翻出第一本勤務筆記。最早的一頁寫的正是'+subject+'。對方說，這些年唯一沒變的習慣，就是把難答的問題記給下一班。',
        '你們在'+place+'交換彼此的第一班勤務。'+npc.name+'說，當初最難的是'+subject+'，後來有一位搭檔願意在每次收班後多留十分鐘。',
        npc.name+'請你到'+place+'幫忙整理訓練器材。忙完後，對方把自己早年整理的'+subject+'筆記交給你，希望你有機會也能帶帶新人。',
        '過了交班時間，'+npc.name+'還在'+place+'等你。對方提起最近一回'+subject+'演練，謝謝你曾在最忙的一班願意停下來聽意見。'
      ][id%4];
      view('story',npc.name+'的往事','<div class="identity">'+portrait(id)+'<p>'+text+'</p></div>'+openButton('返回同業名冊','people'));
      return;
    }
    case 'rename':state.name=$('player-name').value.trim()||'玩家角色';profile();break;
    case 'found-form':foundForm();return;
    case 'quit-form':
      if (state.role===4) {
        view('quit','交接公司','<p>離任後會結清設備與車隊，按總資產的 40% 接收車輛與設備款項。</p>'+button('結清並下野','leave-founder'));
      } else view('quit','確認辭職','<p>公司職務、功績和車組指揮權會在離職時結束，證照仍有效。</p>'+button('確認辭職','quit'));
      return;
    case 'found':queuePlayerMove(action,$('company-name').value.trim()||'東灣救護');return;
    case 'squad':if (state.role===4) queuePlayerMove(action,Number($('crew-choice').value));return;
    case 'speak': {
      const quote=target.closest('.row').querySelector('p').textContent;
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const utterance=new SpeechSynthesisUtterance(quote);
        utterance.lang='zh-TW';
        window.speechSynthesis.speak(utterance);
      }
      return;
    }
    default:
      if (Object.hasOwn(CAREER_MOVES,action)) queuePlayerMove(action,id);
      return;
  }
  save();render();
});
document.addEventListener('input',event=>{
  if (event.target.id==='new-player'&&creator) {
    creator.name=event.target.value;
    dialog.querySelector('[data-action="confirm-creator"]').disabled=!creator.name.trim()||!creator.stats;
  }
  if (event.target.id==='npc-name') {npcFilter.name=event.target.value;people(true);}
});
document.addEventListener('change',event=>{
  const {id,value}=event.target;
  if (id==='npc-faction') {npcFilter.faction=value;people(true);}
  if (id==='partner'&&!hasEmployer()) {state.selectedPartner=Number(value);save();dispatch();$('partner')?.focus();}
  if (id==='policy'&&state.role>=3&&!state.active&&state.ending===null) queuePlayerMove('policy',Number(value));
});
document.addEventListener('keydown',event=>{
  if (event.key==='Escape'&&dialog.open) {
    event.preventDefault();
    if (state.weeklyBulletin||state.pendingMove) return;
    if (drawer==='save-slots'||drawer==='save-confirm') returnFromSave();
    else closeDrawer();
  }
});
$('more').addEventListener('toggle',()=>{
  if ($('more').open&&dialog.open) closeDrawer();
  placeTutorialArrow();
});
window.addEventListener('resize',placeTutorialArrow);
dialog.addEventListener('scroll',placeTutorialArrow);
dialog.addEventListener('cancel',event=>{
  if (state.weeklyBulletin||state.pendingMove) event.preventDefault();
});
watchMobilePanel();
mountIncidentControls();
render();

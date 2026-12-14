// Shared timed playback for player actions that do not have a dedicated scene.
const CAREER_MOVES = {
  hire:['投遞履歷','審核資格','確認入職'],
  quit:['提交離職','移交勤務','完成離任'],
  'leave-founder':['核對資產','交接車隊','辦理離任'],
  promote:['審核勤務紀錄','核對任職資格','更新職務'],
  found:['送出公司申請','盤點車隊設備','完成設立'],
  refill:['核對補給設定','更新補給設定'],
  supply:['確認庫存','備妥器材','入庫完成'],
  equipment:['準備器材','安裝與檢查','更新車載設備'],
  fleet:['確認採購','檢查車輛','車隊入列'],
  contract:['核對證照','簽署合約','完成入職'],
  tender:['備妥投標資料','審核資格','確認委託'],
  squad:['核對成員資格','更新車組名單'],
  unsquad:['辦理成員交接','更新車組名單'],
  policy:['整理營運項目','更新營運方針']
};
let playerMoveTimer;

function trainingFee(skill=null) {
  return tutorial?0:skill===null?1800:3600;
}

function playerMoveScene(move) {
  if (move.action.startsWith('gear-')) {
    const gear=GEAR[move.value];
    const purchase=move.action==='gear-buy';
    const stage=purchase?'核對商品與付款':move.action==='gear-equip'?'調整穿戴位置':'收回個人裝備';
    return {title:gear[0],steps:[stage],images:[purchase?'operations':'depot'],cost:purchase?gear[3]:0};
  }
  if (move.action==='city-visit') {
    const item=currentOpportunity();
    return {title:item.title,steps:['赴約報到','觀摩演練','整理筆記'],images:['training-class',item.image,'training-review']};
  }
  if (move.action==='train'||move.action==='skill') {
    const skill=move.action==='skill'?move.value:null;
    const attribute=skill===null?move.value:SKILLS[skill][2];
    const practice=attribute===2?'training-lift':'training-drill';
    const exercise=skill===null?STATS[move.value]+'訓練':SKILLS[skill][0]+'專項進修';
    return {title:exercise,steps:['課前說明','實作演練','教官講評'],
      images:['training-class',practice,'training-review'],cost:trainingFee(skill)};
  }
  if (move.action==='rest') return {title:'休養調整',steps:['卸下勤務裝備','休息補充體力','確認精力'],images:['depot','rest','rest']};
  if (move.action==='social') {
    const npc=NPCS[Math.floor(move.value/3)];
    const type=move.value%3;
    return {title:npc.name+'・'+['同業交流','餐敘','專長指導'][type],steps:[['與同業碰面','交流勤務經驗'],['前往餐敘','用餐與交談'],['確認學習重點','前輩示範與指導']][type],
      images:[type===1?'rest':'operations',type===2?'training-drill':'rest'],cost:type===1?800:0};
  }
  if (move.action==='start-exam') return {title:'政府考選報到',steps:['核對報名資格','進入考場'],images:['operations','exam'],cost:exam().fee};
  if (move.action==='exam-choice') return {title:'情境模擬考',steps:[state.active?.stage===2?'閱卷與核算成績':'提交這一題答案'],images:['exam']};
  const steps=CAREER_MOVES[move.action];
  const company=move.action==='hire'?COMPANY_SCENES[move.value]:move.action==='found'?'founder':COMPANY_SCENES[state.faction]??'depot';
  const costs={found:1500000,equipment:180000,fleet:680000,contract:12000,supply:move.action==='supply'?supplyCost(move.value):0};
  return {title:'職涯／經營',steps,images:[company,'operations',company],cost:costs[move.action]};
}

function queuePlayerMove(action,value=null) {
  if (state.pendingMove||state.weeklyBulletin||state.ending!==null) return;
  const move={action,value,step:0};
  closeDrawer();
  state.pendingMove=move;
  playPlayerMove();
}

function playPlayerMove() {
  const move=state.pendingMove;
  const scene=playerMoveScene(move);
  clearTimeout(playerMoveTimer);
  const frames=scene.images;
  const image='scenes/'+frames[move.step]+'.webp';
  const stages=scene.steps;
  const percent=Math.round((move.step+1)*100/stages.length);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration=reduced?280:stages.length===1?620:520;
  view('action-playing',esc(scene.title),
    '<figure class="playback-visual move-scene"><img src="'+sceneUrl(image)+'" alt=""><figcaption role="status">'+stages[move.step]+'</figcaption></figure>'+
    '<div class="move-progress" role="progressbar" aria-label="行動進度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percent+'">'+
    '<div class="playback-track" style="--from:'+Math.round(move.step*100/stages.length)+'%;--to:'+percent+'%;--duration:'+duration+'ms"><div class="playback-fill"></div></div>'+
    '<div class="playback-milestones">'+stages.map((step,i)=>'<span class="'+(i<=move.step?'reached':'')+'">'+step+'</span>').join('')+'</div></div>'+
    (scene.cost?'<p class="move-cost">完成後支付 <b>'+money(scene.cost)+'</b></p>':''));
  save();
  playerMoveTimer=setTimeout(()=>{
    if (state.pendingMove!==move||drawer!=='action-playing') return;
    if (move.step+1<stages.length) {move.step++;playPlayerMove();return;}
    settlePlayerMove(move);
  },duration);
}

function settlePlayerMove(move) {
  if (state.pendingMove!==move) return;
  const {action,value}=move;
  const before={cash:state.cash,energy:state.energy,ap:state.ap,stats:[...state.stats],log:state.logs[0]};
  state.pendingMove=null;
  closeDrawer();
  if (action==='train') train(value);
  else if (action==='skill') train(SKILLS[value][2],value);
  else if (action==='rest') rest();
  else if (action==='city-visit') finishCityVisit();
  else if (action.startsWith('gear-')) applyGearMove(action,value);
  else if (action==='social') social(value);
  else if (action==='start-exam') startExam();
  else if (action==='exam-choice') gradeExam(value);
  else careerAction(action,value);
  save();
  if (!dialog.open||action==='exam-choice') return;
  const deltas=[];
  if (before.cash!==state.cash) deltas.push('存款 '+(state.cash-before.cash>0?'+':'−')+money(Math.abs(state.cash-before.cash)));
  if (before.ap!==state.ap) deltas.push('行動力 '+signedDelta(state.ap-before.ap));
  if (before.energy!==state.energy) deltas.push('精力 '+signedDelta(state.energy-before.energy));
  state.stats.forEach((number,id)=>{if (number!==before.stats[id]) deltas.push(STATS[id]+' '+signedDelta(number-before.stats[id]));});
  const note=before.log!==state.logs[0]?state.logs[0][1]:'';
  if (deltas.length||note) {
    $('dialog-inner').querySelector('.dialog-title').insertAdjacentHTML('afterend',
      '<aside class="move-receipt" role="status"><strong>行動完成</strong>'+(note?'<p>'+esc(note)+'</p>':'')+
      (deltas.length?'<p>'+deltas.join(' · ')+'</p>':'')+'</aside>');
    layoutMobilePanel(true);
    placeTutorialArrow();
  }
}
function signedDelta(value) {
  return (value>0?'+':'')+value;
}

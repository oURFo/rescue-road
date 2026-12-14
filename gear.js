const GEAR_SLOTS=['制服','鞋具','工具','通訊'];
// Name, slot, required certificate, unlock source, stat bonuses, optional skill and provenance.
const GEAR=[
 ['耐磨見習背心',0,0,0,[0,1,2,0]],
 ['反光勤務外套',0,1,1,[0,3,2,1]],
 ['周明哲的「穩班」指揮背心',0,2,2,[1,4,0,3],null,'永泰領隊用來帶夜班的輕量款。'],
 ['防滑工作鞋',1,0,0,[0,0,3,0]],
 ['抗疲勞救護靴',1,1,1,[0,1,5,0]],
 ['余子晴的「翻嶺」勤務靴',1,2,2,[0,2,7,0],null,'仁心車組走山路時常備的一雙靴。'],
 ['勤務筆記板',2,0,0,[1,0,0,2]],
 ['口袋檢視組',2,1,1,[4,1,0,0]],
 ['沈硯的「精準」整備箱',2,2,2,[5,2,1,0],null,'奧丁教官依值勤順序重排了工具格。'],
 ['清晰耳掛麥克風',3,0,0,[0,1,0,2]],
 ['抗噪勤務耳機',3,1,1,[0,3,0,3]],
 ['「守望天使」多頻指揮終端',3,3,3,[2,3,0,5],null,'為多車組聯合勤務設計的通訊終端。'],
 ['沈硯的「第一眼」初評套組',2,1,'factory',[0,0,0,0],0,'沿用沈硯帶新人時的初評筆記。'],
 ['「負重天使」搬運腰帶',0,1,'clinic',[0,0,0,0],20,'為狹窄樓梯與長距離搬運設計。'],
 ['林雅筑的「一句到位」交班終端',3,1,'race',[0,0,0,0],21,'收錄林雅筑整理的交班摘要格式。'],
 ['「引路天使」檢傷圖板',2,2,'bridge',[0,0,0,0],23,'大型演練時用來標記分流與車組位置。'],
 ['林雅筑的「逆風」救援外套',0,1,'incident',[1,4,3,0],null,'她在多車事故支援勤務常穿的外套。'],
 ['余子晴的「踏浪」救援靴',1,1,'incident',[0,2,6,0],null,'潮濕月台和積水道路值勤時的常備鞋具。'],
 ['沈硯的「止流」創傷工具組',2,2,'incident',[0,0,0,0],1,'沈硯為大量傷患勤務整理的創傷工具組。'],
 ['「回聲天使」多組通訊耳機',3,2,'incident',[1,3,0,5],null,'協助現場救護員、檢傷員與後送點保持聯繫。']
];
let gearTab='owned';
function equippedGear() {
  return (state.equippedGear??[]).map(id=>GEAR[id]).filter(Boolean);
}
function gearStatBonus(id) {
  return equippedGear().reduce((sum,gear)=>sum+gear[4][id],0);
}
function effectiveStat(id) {
  return Math.min(100,state.stats[id]+gearStatBonus(id));
}
function effectiveSkill(id) {
  return Math.min(SKILL_MAX_LEVEL,level(id)+(level(id)>0?equippedGear().filter(gear=>gear[5]===id).length:0));
}
function gearEffect(gear) {
  if (Number.isInteger(gear[5])) return SKILLS[gear[5]][0]+' 實戰 Lv.+1';
  return gear[4].map((gain,id)=>gain?STATS[id]+' +'+gain:'').filter(Boolean).join(' · ');
}
function grantGear(source) {
  return awardGear(GEAR.flatMap((gear,id)=>gear[3]===source?[id]:[]));
}
function awardGear(ids) {
  const owned=(state.gearOwned ??= []);
  const rewards=[];
  ids.forEach(id=>{
    if (!owned.includes(id)) {
      owned.push(id);
      rewards.push(GEAR[id][0]);
    }
  });
  if (rewards.length) log('取得裝備：'+rewards.join('、')+'。');
  return rewards;
}
function grantIncidentGear() {
  const candidates=GEAR.flatMap((gear,id)=>gear[3]==='incident'&&gear[2]<=state.cert&&!state.gearOwned?.includes(id)?[id]:[]);
  if (!candidates.length||Math.random()>=.08) return null;
  const [reward]=awardGear([candidates[Math.floor(Math.random()*candidates.length)]]);
  return reward;
}
function grantCareerGear() {
  return Array.from({length:state.cert+1},(_,cert)=>grantGear(cert)).flat();
}
function gearSource(gear) {
  const source=gear[3];
  if (source===0) return '見習配發';
  if (source==='incident') return '突發事件表現優秀時低機率獲得';
  if (Number.isInteger(source)) return CERT[source]+' 取得後配發';
  return '完成限時勤務：'+CITY_OPPORTUNITIES.find(item=>item.key===source).title;
}
function gearChangeLocked() {
  return Boolean(state.active||state.pendingMove||state.weeklyBulletin||state.incident||tutorial)||state.ending!==null;
}
function gearRank(gear) {
  const [, ,cert,source,stats]=gear;
  const tier=source==='incident'?2:gear[6]?1:0;
  return cert*1000+tier*100+stats.reduce((sum,value)=>sum+value,0);
}
function bestOwnedGear() {
  const best=GEAR_SLOTS.map(()=>null);
  for (const id of state.gearOwned??[]) {
    const gear=GEAR[id];
    if (!gear||gear[2]>state.cert) continue;
    const slot=gear[1];
    const current=GEAR[best[slot]];
    if (!current||gearRank(gear)>gearRank(current)) best[slot]=id;
  }
  return best;
}
function gearView() {
  const equipped=state.equippedGear??[];
  const owned=state.gearOwned??[];
  const locked=gearChangeLocked();
  const catalog=gearTab==='catalog';
  const stock=catalog?GEAR.map((_,i)=>i):owned;
  const loadout=GEAR_SLOTS.map((slot,i)=>slot+' '+(GEAR[equipped[i]]?.[0]??'空')).join(' ／ ');
  view('gear','個人裝備',
    '<p>裝備由職涯進度、限時勤務與突發事件發放。每類可穿戴一件。</p>'+
    '<p class="muted">'+loadout+'</p>'+
    '<p class="muted">'+STATS.map((name,i)=>name+' '+state.stats[i]+(gearStatBonus(i)?' → '+effectiveStat(i):'')).join(' ／ ')+'</p>'+
    '<div class="action-line">'+button('一鍵裝備','gear-best','',locked||!bestOwnedGear().some(id=>id!==null),'primary')+
    button('我的裝備','gear-owned','',!catalog)+button('取得方式','gear-catalog','',catalog)+'</div>'+
    '<div class="list">'+(stock.length?stock.map(id=>{
      const gear=GEAR[id];
      const [,slot,cert]=gear;
      const wearing=equipped[slot]===id;
      const obtained=owned.includes(id);
      const end=!obtained?'<span class="badge">未取得</span>':wearing?
        button('卸下','gear-remove',id,locked):button('穿戴','gear-equip',id,locked||state.cert<cert);
      return row(gear[0]+(gear[6]?'　<span class="badge company-required">冠名</span>':'')+(wearing?'　<span class="badge">已裝備</span>':''),
        GEAR_SLOTS[slot]+' · '+(cert?CERT[cert]:'無證照要求')+' · '+gearEffect(gear)+'<br>'+gearSource(gear)+
        (gear[6]?'<br>'+gear[6]:''),end);
    }).join(''):'<p>尚未取得裝備。</p>')+'</div>');
}
function applyGearMove(action,id) {
  if (gearChangeLocked()) return;
  if (action==='gear-best') {
    const best=bestOwnedGear();
    if (best.every(item=>item===null)) return;
    const equipped=state.equippedGear??[];
    const changed=best.some((item,slot)=>item!==(equipped[slot]??null));
    state.equippedGear=best;
    finishGearChange(changed?'已裝備各欄最高階裝備':'已穿戴各欄最高階裝備');
    return;
  }
  const gear=GEAR[id];
  if (!gear||state.cert<gear[2]) return;
  const [,slot]=gear;
  const equipped=(state.equippedGear ??= []);
  if (action==='gear-equip'&&state.gearOwned?.includes(id)) {
    equipped[slot]=id;
    finishGearChange('已裝備');
  } else if (action==='gear-remove'&&equipped[slot]===id) {
    equipped[slot]=null;
    finishGearChange('已卸下');
  }
}
function finishGearChange(message) {
  gearView();
  save();
  toast(message);
}

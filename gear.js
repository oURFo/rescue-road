const GEAR_SLOTS=['制服','鞋具','工具','通訊'];
// Name, slot, required certificate, price, stat bonuses, optional skill and provenance.
const GEAR=[
 ['耐磨見習背心',0,0,1500,[0,1,2,0]],
 ['反光勤務外套',0,1,5200,[0,3,2,1]],
 ['周明哲的「穩班」指揮背心',0,2,10500,[1,4,0,3],null,'永泰領隊用來帶夜班的輕量款。'],
 ['防滑工作鞋',1,0,1800,[0,0,3,0]],
 ['抗疲勞救護靴',1,1,6500,[0,1,5,0]],
 ['余子晴的「翻嶺」勤務靴',1,2,12500,[0,2,7,0],null,'仁心車組走山路時常備的一雙靴。'],
 ['勤務筆記板',2,0,1200,[1,0,0,2]],
 ['口袋檢視組',2,1,6200,[4,1,0,0]],
 ['沈硯的「精準」整備箱',2,2,12800,[5,2,1,0],null,'奧丁教官依值勤順序重排了工具格。'],
 ['清晰耳掛麥克風',3,0,1600,[0,1,0,2]],
 ['抗噪勤務耳機',3,1,5700,[0,3,0,3]],
 ['「守望天使」多頻指揮終端',3,3,19000,[2,3,0,5],null,'為多車組聯合勤務設計的通訊終端。'],
 ['沈硯的「第一眼」初評套組',2,1,9500,[0,0,0,0],0,'沿用沈硯帶新人時的初評筆記。'],
 ['「負重天使」搬運腰帶',0,1,8700,[0,0,0,0],20,'為狹窄樓梯與長距離搬運設計。'],
 ['林雅筑的「一句到位」交班終端',3,1,11200,[0,0,0,0],21,'收錄林雅筑整理的交班摘要格式。'],
 ['「引路天使」檢傷圖板',2,2,15800,[0,0,0,0],23,'大型演練時用來標記分流與車組位置。']
];
let gearTab='shop';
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
function gearView() {
  const equipped=(state.equippedGear??[]);
  const owned=state.gearOwned??[];
  const locked=Boolean(state.active)||state.ending!==null||Boolean(tutorial);
  const stock=gearTab==='owned'?owned:GEAR.map((_,i)=>i);
  const selected=gearTab==='shop';
  const loadout=GEAR_SLOTS.map((slot,i)=>slot+' '+(GEAR[equipped[i]]?.[0]??'空')).join(' ／ ');
  view('gear','個人裝備',
    '<p>存款 '+money(state.cash)+'。每類可穿戴一件，買下的裝備可隨時更換。裝備加成用於實戰與交際。</p>'+
    '<p class="muted">'+loadout+'</p>'+
    '<p class="muted">'+STATS.map((name,i)=>name+' '+state.stats[i]+(gearStatBonus(i)?' → '+effectiveStat(i):'')).join(' ／ ')+'</p>'+
    '<div class="action-line">'+button('裝備商店','gear-shop','',selected)+button('我的裝備','gear-owned','',!selected)+'</div>'+
    '<div class="list">'+(stock.length?stock.map(id=>{
      const gear=GEAR[id];
      const [,slot,cert,price]=gear;
      const wearing=equipped[slot]===id;
      const purchase=!owned.includes(id);
      const unavailable=locked||state.cert<cert||(purchase&&state.cash<price);
      return row(gear[0]+(gear[6]?'　<span class="badge company-required">冠名</span>':'')+(wearing?'　<span class="badge">已裝備</span>':''),
        GEAR_SLOTS[slot]+' · '+(cert?CERT[cert]:'無證照要求')+' · '+gearEffect(gear)+(purchase?' · '+money(price):'')+
        (gear[6]?'<br>'+gear[6]:''),
        wearing?button('卸下','gear-remove',id,locked):purchase?button('購買','gear-buy',id,unavailable):button('穿戴','gear-equip',id,unavailable));
    }).join(''):'<p>尚未購買裝備。</p>')+'</div>');
}
function applyGearMove(action,id) {
  const gear=GEAR[id];
  if (!gear||state.active||state.ending!==null||tutorial||state.cert<gear[2]) return;
  const [,slot,,price]=gear;
  const owned=(state.gearOwned ??= []);
  const equipped=(state.equippedGear ??= []);
  if (action==='gear-buy') {
    if (owned.includes(id)||state.cash<price) return;
    owned.push(id);
    state.cash-=price;
    log('購買 '+gear[0]+' · '+money(price));
  } else if (action==='gear-equip'&&owned.includes(id)) {
    equipped[slot]=id;
    log('已穿戴 '+gear[0]+' · '+gearEffect(gear));
  } else if (action==='gear-remove'&&equipped[slot]===id) {
    equipped[slot]=null;
    log('已卸下 '+gear[0]);
  }
  gearView();
}

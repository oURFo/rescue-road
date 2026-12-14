// Personal contacts reflect who the player has actually met.
function knowsNpc(npc) {
  return Boolean(npc&&state.contacts?.includes(npc.id));
}
function recordContact(npc) {
  if (!npc||knowsNpc(npc)) return false;
  (state.contacts ??= []).push(npc.id);
  return true;
}
function migrateContacts() {
  if (Array.isArray(state.contacts)) return;
  state.contacts=NPCS.filter(n=>!n.chief&&rel(n.id)>0).map(n=>n.id);
}
function meetAfterAction(kind,attribute) {
  if (tutorial) return '';
  const chance={training:.18,duty:.22,job:.16}[kind];
  const chief=kind==='duty'&&hasEmployer()&&state.merit>=40?NPCS[state.faction]:null;
  if (chief&&!knowsNpc(chief)) {
    recordContact(chief);
    const message='勤務回報後，公司負責人 '+chief.name+' 邀你正式面談，已加入聯絡人。';
    log(message);
    toast(message);
    return message;
  }
  if (Math.random()>=chance) return '';
  const candidates=NPCS.filter(n=>{
    if (n.chief||knowsNpc(n)) return false;
    if (kind==='job') return n.faction<0&&npcCert(n)===0;
    if (kind==='duty') return hasEmployer()?state.companyTeam?.members.includes(n.id):npcCert(n)>=1&&npcCert(n)<=state.cert+1;
    return npcCert(n)<=Math.max(1,state.cert)&&SKILLS[n.skill][2]===attribute;
  });
  if (!candidates.length) return '';
  const npc=candidates[Math.floor(Math.random()*candidates.length)];
  recordContact(npc);
  if (rel(npc.id)<10) state.links[npc.id]=10;
  const places={training:'在訓練中心演練時',duty:'在這次勤務交班時',job:'在 622 便利商店交班時'};
  const message=places[kind]+'認識了 '+npc.name+'（'+CERT[npcCert(npc)]+'），已加入聯絡人。';
  log(message);
  toast(message);
  return message;
}
function companyGroups(faction) {
  const licensed=NPCS.filter(n=>n.faction===faction&&!n.chief&&n.cert>=1)
    .sort((a,b)=>b.cert-a.cert||a.id-b.id);
  if (!licensed.length) return [];
  const count=Math.ceil((licensed.length+1)/3);
  const heads=licensed.slice(0,count);
  const groups=heads.map((n,index)=>({name:'第 '+(index+1)+' 小組',captain:n.id,members:[n.id]}));
  licensed.slice(count).forEach(n=>{
    const group=groups.find((g,i)=>g.members.length<(i===0?2:3));
    group?.members.push(n.id);
  });
  return groups;
}
function ensureCompanyTeam() {
  if (!hasEmployer()) return;
  if (state.companyTeam?.faction===state.faction) return;
  const group=companyGroups(state.faction)[0];
  if (!group) return;
  state.companyTeam={...group,faction:state.faction};
  state.squad=[...group.members];
  state.selectedPartner=-1;
  log('公司安排你加入'+group.name+'，由 '+NPCS[group.captain].name+'（'+CERT[npcCert(NPCS[group.captain])]+ '）帶隊。');
}
function companyTeamSummary() {
  if (!hasEmployer()||!state.companyTeam) return '';
  const group=state.companyTeam;
  const leader=state.role===2?esc(state.name)+'（'+CERT[state.cert]+'）':crewName(group.captain);
  const members=group.members.map(crewName).join('、');
  return row('固定編制 · '+group.name+'（'+(group.members.length+1)+' 人）',
    '組長 '+leader+'<br>同組 '+members,openButton('公司編制','company-roster'));
}
function crewName(id) {
  const n=NPCS[id];
  return n.name+'（'+CERT[npcCert(n)]+'）';
}
function companyRoster() {
  if (!hasEmployer()) return career();
  const chief=NPCS[state.faction];
  const groups=companyGroups(state.faction).map((group,index)=>{
    const joined=index===0&&state.companyTeam;
    const members=joined?state.companyTeam.members:group.members;
    const playerLeads=joined&&state.role===2;
    const captain=playerLeads?esc(state.name)+'（'+CERT[state.cert]+'）':crewName(group.captain);
    const teammates=members.filter(id=>playerLeads||id!==group.captain).map(crewName);
    if (joined&&!playerLeads) teammates.push(esc(state.name)+'（'+CERT[state.cert]+'）');
    return row(group.name+' · '+(members.length+Number(Boolean(joined)))+' 人'+(joined?' · 你的組別':''),
      '組長 '+captain+(teammates.length?'<br>隊員 '+teammates.join('、'):''));
  });
  view('company-roster','公司編制',row('公司負責人',crewName(chief.id))+
    '<div class="list">'+groups.join('')+'</div><div class="action-line">'+openButton('返回公司派單','dispatch')+'</div>');
}

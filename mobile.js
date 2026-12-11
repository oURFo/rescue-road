// Fit game panels into a phone viewport. Preserve the live controls while paging
// the content, so names, filters, and task selections survive page changes.
const phoneLayout=window.matchMedia('(max-width: 650px)');
let mobilePanel=null;

function releaseMobilePanel() {
  if (!mobilePanel) return;
  mobilePanel.pager.remove();
  for (const node of mobilePanel.nodes) node.hidden=false;
  mobilePanel=null;
  delete dialog.dataset.mobilePaged;
}
function layoutMobilePanel(preservePage=false) {
  const previous=preservePage&&mobilePanel?.view===drawer?mobilePanel.index:0;
  releaseMobilePanel();
  if (!phoneLayout.matches||!dialog.open||['new-run','week-bulletin','action-playing','mission','job-playing'].includes(drawer)) return;
  const inner=$('dialog-inner');
  const pageUnits=[];
  const groups=[];
  for (const child of inner.children) {
    if (child.matches('.dialog-title,.action-line,.tutorial-inline,[data-action="save-back"]')||
        drawer==='people'&&child.matches('.filters')) continue;
    if (child.matches('.list,.slot-list,.options,.playback-log')&&child.children.length) {
      const entries=[...child.children];
      groups.push({container:child,entries});
      pageUnits.push(...entries.map(node=>({node,container:child})));
    } else if (child.matches('details[open]')&&child.querySelector('.list')?.children.length) {
      const entries=[...child.querySelector('.list').children];
      groups.push({container:child,entries});
      pageUnits.push(...entries.map(node=>({node,container:child})));
    } else {
      pageUnits.push({node:child});
    }
  }
  if (inner.offsetHeight<=dialog.clientHeight+2||pageUnits.length<2) return;
  const pager=document.createElement('nav');
  pager.className='phone-pager';
  pager.setAttribute('aria-label','面板分頁');
  pager.innerHTML='<button type="button" data-page="-1">上一頁</button><span aria-live="polite">1 / 1</span><button type="button" data-page="1">下一頁</button>';
  inner.append(pager);
  dialog.dataset.mobilePaged='true';
  const nodes=[...pageUnits.map(unit=>unit.node),...groups.map(group=>group.container)];
  nodes.forEach(node=>{node.hidden=true;});
  const limit=parseFloat(getComputedStyle(dialog).maxHeight)-
    (dialog.offsetHeight-dialog.clientHeight);
  const pages=[];
  let page=[];
  function showUnit(unit) {
    if (unit.container) unit.container.hidden=false;
    unit.node.hidden=false;
  }
  function hidePage(units) {
    for (const unit of units) unit.node.hidden=true;
    for (const {container,entries} of groups) {
      container.hidden=entries.every(node=>node.hidden);
    }
  }
  for (const unit of pageUnits) {
    showUnit(unit);
    if (page.length&&inner.offsetHeight>limit+1) {
      hidePage([...page,unit]);
      pages.push(page);
      page=[];
      showUnit(unit);
    }
    page.push(unit);
  }
  pages.push(page);
  hidePage(page);
  mobilePanel={view:drawer,nodes,groups,pages,pager,index:0};
  const target=tutorial?guideTarget():null;
  const guided=target?pages.findIndex(items=>items.some(({node})=>node.contains(target))):-1;
  showMobilePage(guided>=0?guided:Math.min(previous,pages.length-1));
  pager.addEventListener('click',event=>{
    const direction=Number(event.target.closest('[data-page]')?.dataset.page);
    if (direction&&mobilePanel?.pager===pager) showMobilePage(mobilePanel.index+direction,true);
  });
}
function showMobilePage(index,announce=false) {
  const panel=mobilePanel;
  if (!panel?.pages[index]) return;
  panel.index=index;
  panel.nodes.forEach(node=>{node.hidden=true;});
  for (const {node,container} of panel.pages[index]) {
    node.hidden=false;
    if (container) container.hidden=false;
  }
  panel.pager.querySelector('span').textContent=(index+1)+' / '+panel.pages.length;
  panel.pager.querySelector('[data-page="-1"]').disabled=index===0;
  panel.pager.querySelector('[data-page="1"]').disabled=index===panel.pages.length-1;
  dialog.scrollTop=0;
  if (announce) {
    const focus=panel.pager.querySelector('[data-page="1"]:not(:disabled), [data-page="-1"]:not(:disabled)');
    focus?.focus({preventScroll:true});
    placeTutorialArrow();
  }
}
function watchMobilePanel() {
  const reflow=()=>{if (dialog.open) {layoutMobilePanel(true);placeTutorialArrow();}};
  window.addEventListener('resize',reflow);
  dialog.addEventListener('toggle',event=>{
    if (event.target instanceof HTMLDetailsElement) reflow();
  },true);
}

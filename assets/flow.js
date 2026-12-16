'use strict';

// A flow links to existing articles. Linking across projects does not move an article.
function mountFlow(host, folder, byId) {
  const {flow}=folder;
  const overview=el('div','flow-overview');
  overview.append(el('b','','조사 목적'));
  for (const text of folder.intro||[]) overview.append(el('p','',text));
  overview.append(el('small','','단계를 선택하면 위로 관련 문서가 펼쳐집니다.'));
  host.append(overview);
  const icons = {
    signal: '<path d="M3 20h4l3-9 4 14 3-5h2m8 0h6M20 9l-2 5m7 8-2 5"/><path d="M22 12v5m0 3v.2" stroke-width="2.4"/>',
    probe: '<path d="M4 19a14 14 0 0 0 28 0h-7a7 7 0 0 1-14 0ZM4 16a14 14 0 0 1 28 0h-7a7 7 0 0 0-14 0ZM1 17.5h34M8 11l5 3m-3-6 5 4m-2-6 4 5m0-7 2 6"/>',
    bench: '<rect x="3" y="7" width="30" height="22" rx="3"/><rect x="7" y="11" width="16" height="13" rx="1"/><path d="M8 19l4-4 5 5 5-3m5 4h2m-2 3h2"/><circle cx="28" cy="14" r="2"/>',
    wave: '<path d="M2 19h6l3-7 4 14 4-21 4 25 3-15 3 4h5"/><path d="M3 7h5M29 29h4"/>',
    check: '<path d="M12 6H8a2 2 0 0 0-2 2v22a2 2 0 0 0 2 2h20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-4"/><rect x="12" y="3" width="12" height="6" rx="2"/><path d="M11 15h2m4 0h8m-14 5h2m4 0h8m-14 5h2m4 0h5"/>',
    pc: '<rect x="3" y="5" width="30" height="21" rx="3"/><path d="M12 31h12m-6-5v5M7 15h5m8 0h1m2 0h1m2 0h2"/>'
  };
  function icon(name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 36 36');
    svg.setAttribute('aria-hidden','true');
    svg.innerHTML=icons[name] || icons.signal;
    return svg;
  }
  const controller=new AbortController();
  const options={signal:controller.signal};
  let active=null;
  function close(returnFocus=false) {
    if (!active) return;
    const {button,panel}=active;
    active=null;
    button.setAttribute('aria-expanded','false');
    panel.hidden=true;
    overview.hidden=false;
    if (returnFocus) button.focus({preventScroll:true});
  }
  function docLink(entry) {
    const doc=byId.get(entry.id);
    const target=reportPath(doc.path)+(entry.anchor?'#'+encodeURIComponent(entry.anchor):'');
    const ref=link(target,undefined,'flow-doc');
    const cover=el('img');
    cover.src=reportPath(doc.cover);
    cover.alt='';
    const kind=doc.planned ? '시험 예정' : entry.anchor ? '관련 절' : doc.kind==='resource' ? '자료' : '메인';
    if(doc.planned) ref.classList.add('planned');
    ref.append(cover,el('b','',entry.title),el('small','',entry.caption));
    ref.append(el('span','flow-type'+(kind==='메인'?' main-type':''),kind));
    ref.setAttribute('aria-label',entry.title+' · '+kind+' · '+doc.title+' · '+entry.caption);
    return ref;
  }
  const board=el('div','flow-board');
  board.setAttribute('role','group');
  board.setAttribute('aria-label','조사 흐름');
  board.style.setProperty('--stages',flow.steps.length);
  flow.steps.forEach((step,i)=>{
    const slot=el('div','flow-slot');
    slot.style.gridColumn=i+1;
    if (flow.steps[i+1]?.planned) slot.classList.add('to-plan');
    const node=el(step.planned?'div':'button','flow-node');
    const label=el('b');
    step.name.split(' ').forEach((word,j)=>{
      if (j) label.append(' ');
      label.append(el('span','',word));
    });
    node.append(icon(step.icon),label);
    slot.append(node);
    board.append(slot);
    if (step.planned) {
      node.classList.add('planned');
      return;
    }
    const entries=step.entries;
    const panel=el('div','flow-panel');
    panel.id='step-docs-'+i;
    panel.setAttribute('role','group');
    panel.setAttribute('aria-label',step.name+' 문서');
    panel.hidden=true;
    node.type='button';
    node.setAttribute('aria-controls',panel.id);
    node.setAttribute('aria-expanded','false');
    node.setAttribute('aria-label',step.name+' · 문서 '+entries.length+'개');
    const count=el('span','flow-count',entries.length);
    count.setAttribute('aria-hidden','true');
    node.append(count);
    // A stage can have more documents than there are stages on the map.
    panel.style.setProperty('--leaves',entries.length);
    for (const [prefix,columns] of [['',1],['compact-',2]]) {
      const span=Math.min(flow.steps.length,entries.length*columns);
      const start=Math.max(0,Math.min(i+0.5-span/2,flow.steps.length-span));
      panel.style.setProperty('--'+prefix+'width',span*100+'%');
      panel.style.setProperty('--'+prefix+'start',(start-i)*100+'%');
      panel.style.setProperty('--'+prefix+'root',((i-start+0.5)/span)*100+'%');
    }
    for (const entry of entries) panel.append(docLink(entry));
    slot.append(panel);
    node.onclick=()=>{
      const opened=active?.button===node;
      close();
      if (opened) return;
      active={button:node,panel};
      overview.hidden=true;
      panel.hidden=false;
      node.setAttribute('aria-expanded','true');
    };
  });
  if (flow.branch) {
    const branch=flow.branch;
    const side=link(reportPath(byId.get(branch.id).path),undefined,'flow-side');
    side.style.gridColumn=branch.after+' / span 2';
    side.append(icon('pc'),el('small','','별도 조사'),el('b','',branch.name+' ↗'));
    board.append(side);
  }
  const key=el('div','flow-key');
  for (const k of ['조사 흐름','별도 조사']) key.append(el('span','',k));
  if (flow.steps.some(step=>step.planned)) key.append(el('span','','예정'));
  board.append(key);
  host.append(board);
  // Keep native link navigation and Tab order. Empty space, focus outside or Esc closes the branch.
  function outside(e) {
    if (!active || active.button.contains(e.target)) return;
    if (!active.panel.contains(e.target) || !e.target.closest('a')) close();
  }
  document.addEventListener('click',outside,options);
  document.addEventListener('focusin',outside,options);
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && active) close(true);
  },options);
  return ()=>controller.abort();
}

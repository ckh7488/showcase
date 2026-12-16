'use strict';
const grid = document.querySelector('#report-grid');
const query = document.querySelector('#query');
const statusText = document.querySelector('#status');
const views = document.querySelectorAll('[data-view]');
const trail = document.querySelector('#trail');
const intro = document.querySelector('#intro');
const shortcuts = document.querySelector('#shortcuts');

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function link(url, label, cls) {
  const a = el('a',cls,label);
  a.href = url;
  return a;
}
function reportPath(value) {
  if (typeof value !== 'string' || !/^reports\/[a-z0-9-]+\//.test(value) || value.includes('..') || value.includes('\\')) throw new Error('잘못된 경로');
  return value;
}
function folderPath(ids) {
  const params = new URLSearchParams({project:ids[0]});
  if (ids.length>1) params.set('folder',ids.slice(1).join('/'));
  return '?'+params.toString();
}
const newest = (a,b)=>b.date.localeCompare(a.date);
function collect(folder, parents, byId, grouped) {
  const ids = [...parents,folder.id];
  const folders = (folder.folders||[]).map(f=>collect(f,ids,byId,grouped));
  const reports = (folder.members||[]).map(id=>{
    grouped.add(id);
    return byId.get(id);
  });
  const children = [...folders,...reports];
  const documents = children.flatMap(item=>item.documents || [item]).sort(newest);
  const {cover,coverAlt} = children[0];
  return {...folder, cover, coverAlt, children, documents, href:folderPath(ids),
    date:documents[0].date};
}
function card(item,timeline) {
  const a = link(item.children ? item.href : reportPath(item.path),undefined,'report-card');
  const cover = el('div','cover');
  const img = el('img');
  img.src = reportPath(item.cover);
  img.alt = item.coverAlt;
  img.loading = 'lazy';
  cover.append(img);
  if (item.children) {
    const n = item.folders?.length;
    cover.append(el('span','',(n ? '폴더 '+n+' · ' : '')+'문서 '+item.documents.length));
  }
  const body = el('div','body');
  const time = el('time','',(timeline ? item.date.slice(5) : item.date).replaceAll('-','.'));
  time.dateTime = item.date;
  if (timeline) a.append(time);
  else {
    const meta = el('div','meta');
    meta.append(el('b','',item.category),time);
    body.append(meta);
  }
  if (item.kind==='resource') body.append(el('span','resource-label',item.planned?'시험 예정':'내부 자료'));
  body.append(el('h3','',item.title),el('p','',item.summary));
  a.append(cover,body);
  return a;
}
function folderCard(folder) {
  const tile = el('article','folder');
  const a = link(folder.href,undefined,'folder-open');
  const label = el('div','folder-label');
  label.append(el('span','folder-icon'),el('h3','',folder.title),el('span','folder-count','문서 '+folder.documents.length+'개'),el('span','folder-arrow','→'));
  a.append(label,el('p','',folder.summary));
  tile.append(a);
  const entries = el('div','entries');
  for (const child of folder.children) {
    const ref = link(child.children ? child.href : reportPath(child.path),child.title);
    if (child.kind==='resource') ref.prepend(el('span','resource-label',child.planned?'시험 예정':'내부 자료'));
    if (child.children) ref.prepend(el('span','folder-icon'));
    entries.append(ref);
  }
  tile.append(entries);
  return tile;
}
function searchText(item) {
  return [item.title,item.summary,item.category,...(item.tags||[])].join(' ').toLowerCase();
}
// Search includes resources. Date view filters to the main articles after matching.
function filterTree(items,words,parents='') {
  return items.flatMap(item=>{
    if (!item.children) {
      const content = parents+searchText(item);
      return words.every(w=>content.includes(w)) ? [item] : [];
    }
    const children = filterTree(item.children,words,parents+item.title.toLowerCase()+' ');
    const documents = children.flatMap(child=>child.documents || [child]).sort(newest);
    if (!documents.length) return [];
    const {cover,coverAlt} = children[0];
    return [{...item,children,documents,cover,coverAlt,date:documents[0].date}];
  });
}
function pathFromUrl(groups,params) {
  const folder = params.get('folder');
  const keys = [params.get('project'),...(folder ? folder.split('/') : [])];
  const path = [];
  for (const id of keys) {
    const next = groups.find(g=>g.children && g.id===id);
    if (!next) break;
    path.push(next);
    groups = next.children;
  }
  return path;
}
function catalog({version,reports,projects=[]}) {
  if (version!==1 || !Array.isArray(reports)) throw new Error('목록 형식 오류');
  const byId = new Map(reports.map(r=>[r.id,r]));
  const dated = reports.filter(r=>r.kind!=='resource').sort(newest);
  const grouped = new Set();
  const groups = projects.map(p=>collect(p,[],byId,grouped));
  const cards = [...groups,...reports.filter(r=>!grouped.has(r.id))].sort(newest);
  let disposeFlow;
  function draw() {
    disposeFlow?.();
    disposeFlow=null;
    const params = new URLSearchParams(location.search);
    const timeline = params.get('view')==='date';
    const path = pathFromUrl(groups,params);
    const folder = path.at(-1);
    const words = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    // Show the enclosing project map without losing the child folder or its search.
    const project = path.slice().reverse().find(f=>f.flow);
    const canMap = !!project;
    const map = canMap && (params.get('view')==='flow' ||
      (folder===project && !timeline && !words.length && params.get('view')!=='list'));
    const view = timeline ? 'date' : map ? 'flow' : 'projects';
    document.querySelector('[data-view=flow]').hidden=!canMap;
    document.querySelector('[data-view=projects] span').textContent=canMap?'자료 목록':'컬렉션별';
    const items = folder?.children || cards;
    const parents = path.map(f=>f.title.toLowerCase()+' ').join('');
    const tree = words.length ? filterTree(items,words,parents) : items;
    const docs = new Set(tree.flatMap(item=>item.documents || [item]));
    const rows = timeline ? dated.filter(report=>docs.has(report)) : tree;
    const jumps = timeline || map ? [] : (folder?.shortcuts||[]).filter(s=>words.every(w=>searchText(s).includes(w)));
    const title = map ? project.title : folder?.title || 'Collections';
    document.title = folder ? title+' | ATLAS' : 'ATLAS · Interactive Library';
    document.querySelector('#title').textContent=title;
    document.querySelector('#count').textContent=timeline ? '메인 글 '+rows.length+'개' :
      map ? project.flow.steps.length+'단계' : '문서 '+docs.size+'개';
    trail.hidden = !folder;
    trail.replaceChildren(link(timeline ? './?view=date' : './','Collections'));
    for (const f of path) {
      trail.append(el('span','divider','/'));
      if (f===folder) {
        const here = el('span','',f.title);
        here.setAttribute('aria-current','page');
        trail.append(here);
      } else trail.append(link(timeline ? f.href+'&view=date' : f.href,f.title));
    }
    intro.replaceChildren(...(folder?.intro||[]).map(text=>el('p','',text)));
    intro.hidden = timeline || map || !intro.childElementCount;
    shortcuts.hidden = !jumps.length;
    shortcuts.replaceChildren(el('h3','','바로가기'),...jumps.map(s=>link(reportPath(s.path),s.title)));
    views.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
    if (map) {
      grid.replaceChildren();
      grid.hidden=false;
      grid.className='flow';
      statusText.textContent='';
      disposeFlow=mountFlow(grid,project,byId);
      return;
    }
    grid.className = timeline ? 'date' : folder?.folders?.length ? 'folders' :
      folder?.shortcuts?.length ? 'documents' : 'projects';
    const list = document.createDocumentFragment();
    let month='';
    for (const row of rows) {
      if (timeline && month!==row.date.slice(0,7)) {
        month=row.date.slice(0,7);
        list.append(el('div','month',month.replace('-','년 ')+'월'));
      }
      list.append(folder && row.children ? folderCard(row) : card(row,timeline));
    }
    grid.replaceChildren(list);
    statusText.textContent=rows.length || jumps.length ? '' :
      timeline && docs.size ? '내부 자료는 컬렉션별 보기나 자료 목록에서 확인할 수 있습니다.' :
      '검색 결과가 없습니다. 다른 단어로 찾아보세요.';
    grid.hidden=!rows.length;
  }
  function restore() {
    const params=new URLSearchParams(location.search);
    query.value=params.get('view')==='flow' ? '' : params.get('q')||'';
    draw();
  }
  views.forEach(b=>b.onclick=()=>{
    const url=new URL(location.href);
    if (b.dataset.view==='date') url.searchParams.set('view','date');
    else if (b.dataset.view==='projects' && !document.querySelector('[data-view=flow]').hidden) url.searchParams.set('view','list');
    else if(b.dataset.view==='flow' && (url.searchParams.has('folder') || url.searchParams.has('q'))) url.searchParams.set('view','flow');
    else url.searchParams.delete('view');
    if(url.href===location.href) return;
    history.pushState(null,'',url);
    restore();
  });
  query.oninput=()=>{
    const url=new URL(location.href);
    if(url.searchParams.get('view')==='flow') url.searchParams.delete('view');
    if(query.value) url.searchParams.set('q',query.value);
    else url.searchParams.delete('q');
    history.replaceState(null,'',url);
    draw();
  };
  addEventListener('popstate',restore);
  restore();
}
statusText.textContent='보고서를 불러오는 중입니다.';
fetch('reports.json',{cache:'no-cache'}).then(r=>{
  if(!r.ok) throw new Error('목록 요청 실패');
  return r.json();
}).then(catalog).catch(error=>{
  statusText.textContent='목록을 불러오지 못했습니다. 웹 서버에서 ATLAS를 열어 주세요.';
  console.error(error);
});

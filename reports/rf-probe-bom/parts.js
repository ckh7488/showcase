'use strict';
{
  const root = document.getElementById('bom');
  const input = root.querySelector('input');
  const info = root.querySelector('#partInfo');
  const tabs = root.querySelector('#groups');
  const body = root.querySelector('tbody');
  const groups = {all:'전체',E:'코어·전자',F:'체결품',R:'측정 연결',T:'납땜용품',P:'출력물'};
  const start = 'all';
  let group = start;
  fetch('parts.json?v=20261215-4',{cache:'no-cache'}).then(r=>r.json()).then(({items})=>{
    function render() {
      const term=input.value.trim().toLowerCase();
      const selected=items.filter(p=>(group==='all'||p.group===group) &&
        [p.id,p.label,p.spec,p.note,p.group==='T'?'T04':''].join(' ').toLowerCase().includes(term));
      for(const tab of tabs.children) tab.setAttribute('aria-pressed',String(group===tab.dataset.group));
      const fragment=document.createDocumentFragment();
      for(const part of selected){
        const row=document.createElement('tr');
        row.id=part.id;
        const quantity=part.unit==='반쪽'?'반쪽 '+part.quantity+'개':part.quantity+part.unit;
        for(const value of [part.id.replace('+',' · '),part.label,quantity,part.note]){
          const td=document.createElement('td');
          td.textContent=value;
          row.append(td);
        }
        const spec=document.createElement('small');
        spec.textContent=part.spec;
        row.cells[1].append(spec);
        if(part.file){
          const link=document.createElement('a');
          link.textContent='STL ↓';
          link.href=part.file;
          link.download='';
          link.setAttribute('aria-label',part.label+' STL 다운로드');
          row.lastChild.append(link);
        }
        fragment.append(row);
      }
      body.replaceChildren(fragment);
      const summary=group==='P'&&!term?' · 총 20개':group==='F'?' · 같은 품번은 한 줄로 합쳤습니다.':'';
      info.textContent=selected.length ? (term?'검색 결과':groups[group])+' · '+selected.length+'종'+summary:
        '일치하는 부품이 없습니다.';
      root.querySelector('table').hidden=!selected.length;
    }
    for (const [id,label] of Object.entries(groups)){
      const button=document.createElement('button');
      button.textContent=label;
      button.dataset.group=id;
      button.onclick=()=>{group=id;input.value='';render()};
      tabs.append(button);
    }
    function jump(){
      const id=location.hash.slice(1).replace(/%2b/ig,'+');
      const previous = {'group-0':'P','group-1':'E','group-2':'F','group-3':'R','group-4':'T','downloads':'P',T04:'T'};
      if(Object.hasOwn(previous,id)){
        group=previous[id]; input.value=''; render();
        tabs.scrollIntoView({block:'center'});
        return;
      }
      const part=items.find(p=>p.id===id || p.id.split('+').includes(id));
      if(!part) return;
      input.value='';
      group=part.group;
      render();
      document.getElementById(part.id).scrollIntoView();
    }
    input.oninput=()=>{group=input.value?'all':start;render()};
    render();
    jump();
    addEventListener('hashchange',jump);
  }).catch(()=>{info.textContent='부품표를 불러오지 못했습니다. 전체 CSV를 열어 주세요.'});
}

'use strict';
{
  const $=id=>document.getElementById(id);
  const buttons=[...$('models').querySelectorAll('button')];
  const descriptions=[
    '고리 안으로 케이블을 통과시킵니다. 주황색 권선의 양 끝은 아래 기판에 연결됩니다.',
    '조립 설계 전체입니다. 양 끝의 클램프는 유격이 있어 사용을 보류했습니다.',
    '노란 신호는 IN에서 코어 안을 지나 OUT으로 갑니다. 남색 화살표는 코어 밖 양쪽으로 돌아오는 전류입니다.',
    '파란 구동축(F15)과 주황색 어깨볼트(F12) 주변에서 흔들림이 보고됐습니다. 바깥 틀은 숨겼습니다.',
    '실물 사진입니다. 케이블 대신 초록색 교정지그를 물렸습니다.'
  ];
  const angles=[[285,265,570],[-385,355,490],[-470,600,235],[260,200,620]];
  function style(i,name){
    if(i===1)return {};
    if(i===0&&/^(FixedCore|MovingCore|Winding|PCB|SMAEnvelope)$/.test(name))return {};
    if(i===2&&name==='ReturnCopper')return {tint:0x98cdbd};
    if(i===2&&name==='FlatPCB')return {tint:0xd0ece3};
    if(i===2&&name==='SMAInput')return {label:'IN'};
    if(i===2&&name==='SMAOutput')return {label:'OUT'};
    if(i===2&&/^(FixedCore|MovingCore|SignalCopper)$/.test(name))return {};
    if(i===3){
      if(name.startsWith('Cable 2: standard M6x100'))return {tint:0x2364bd};
      if(name.startsWith('Cable2_')&&name!=='Cable2_Frame')return {tint:/Follower[12]$/.test(name)?0xe26d19:0x94a9af};
    }
  }
  const anatomy={tags:[
    {title:'분할 코어',point:[16,20,12.7],side:'right'},
    {title:'권선',point:[-2,-24,13.5],side:'left'},
    {title:'헤드 출력',point:[0,-49,15.95],side:'right'}
  ]};
  // The assembly guide still uses the original mesh. Only the manual loads it in parts.
  const sets=new Map();
  function meshes(group){
    if(!sets.has(group)){
      const task=fetch('views/a19-'+group+'.json.gz').then(async response=>{
        if(!response.ok)throw new Error('A19 '+group);
        const bytes=new Uint8Array(await response.arrayBuffer());
        // Some static servers already decode .gz files.
        if(bytes[0]!==0x1f||bytes[1]!==0x8b)return JSON.parse(new TextDecoder().decode(bytes));
        const data=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Response(data).json();
      });
      sets.set(group,task);
      task.catch(()=>sets.delete(group));
    }
    return sets.get(group);
  }
  let model,paths,view,revision=0;
  const added=new Set(['head']);
  function loadHead(){
    if(!view){
      view=meshes('head').then(head=>probeCAD($('scene'),(_,scene)=>{
        paths=fixturePaths(scene);
        paths.visible=false;
      },head));
      view.catch(()=>{view=null});
    }
    return view;
  }
  const groups=[[],['jig','frame'],['jig'],['frame']];
  async function select(i){
    const current=++revision;
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    $('photo').hidden=i!==4;
    $('resetCamera').hidden=true;
    model?.hide(true);
    $('poster').hidden=i===4;
    $('modelNote').textContent=descriptions[i];
    if(i===4){$('scene').setAttribute('aria-busy','false');return;}
    $('poster').src='views/model-'+[1,0,2,3][i]+'.png';
    $('poster').alt=descriptions[i];
    $('scene').setAttribute('aria-busy','true');
    try{
      const [ready,...extras]=await Promise.all([loadHead(),...groups[i].map(meshes)]);
      model=ready;
      if(current!==revision){ if(!$('photo').hidden)model.hide(true); return; }
      groups[i].forEach((group,j)=>{
        if(!added.has(group)){
          model.addParts(extras[j]);
          added.add(group);
        }
      });
      paths.visible=i===2;
      model.hide(false);
      model.show(name=>style(i,name),angles[i],0,i===0?anatomy:null);
      $('poster').hidden=true;
      $('resetCamera').hidden=false;
    }catch{
      if(current===revision){
        model?.hide(true);
        $('modelNote').textContent='정지 화면 · '+descriptions[i];
      }
    }finally{
      if(current===revision)$('scene').setAttribute('aria-busy','false');
    }
  }
  buttons.forEach((b,i)=>b.onclick=()=>select(i));
  $('resetCamera').onclick=()=>model.reset();
  $('showClamp').onclick=()=>select(3);
  const renderDiagram=diagramControls();
  async function renderSection(mode){
    try{
      const head=await meshes('head');
      renderDiagram(mode,mode==='cal'?head.concat(await meshes('jig')):head);
    }catch{
      // The controls also switch the static views when WebGL or decompression is unavailable.
    }
  }
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries)if(isIntersecting){
      observer.unobserve(target);
      renderSection(target.id==='calScene'?'cal':'use');
    }
  },{rootMargin:'100px'});
  observer.observe($('calScene'));
  observer.observe($('useScene'));
  select(0);

  const cases=[
    [304,10,'10 mA','돌아오는 선은 밖에 있습니다. 코어 안에는 오는 전류 10 mA만 남습니다.'],
    [199,10,'10 − 10 = 0 mA','같은 크기의 전류가 반대 방향으로 흐르면 상쇄됩니다. 두 선 모두에 전류는 흐릅니다.'],
    [199,9,'10 − 9 = 1 mA',$('reason').textContent]
  ];
  const choices=[...$('cases').querySelectorAll('button')];
  choices.forEach((button,i)=>button.onclick=()=>{
    choices.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    const [x,current,math,reason]=cases[i];
    $('returnWire').setAttribute('transform','translate('+x+',98)');
    $('backValue').textContent=current+' mA';
    $('sum').textContent=math;
    $('reason').textContent=reason;
  });
}

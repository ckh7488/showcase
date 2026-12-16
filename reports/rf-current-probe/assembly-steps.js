'use strict';
{
  const $=id=>document.getElementById(id);
  const sections=['헤드와 권선','아래 몸체','뚜껑','바닥과 지그'];
  const shell=/^Lower(Arm|Center|Joint)/;
  const ring=/^(Winding|FixedCore)$/;
  const pcb=/^(PCB|SMAEnvelope)/;
  const lower=[shell,ring,pcb,/^LowerKeeper/];
  const lid=[/^Upper/,/^MovingCore$/];
  const closing=/^Head( closure|Closure|Square)/;
  const foot=/^Base/;
  const mounted=[...lower,/^HeadSquare/,foot,/^Mount(Screw|Nut)[01]$/];
  const plate=/^(FlatPCB|SignalCopper|ReturnCopper|SMAInput|SMAOutput)$/;
  const front=[.38,.55,1];
  // The direction of a separation is illustrative. Only the assembled end uses CAD coordinates.
  const jointOffset=name=>/Screw|RearWasher/.test(name)?[0,0,-19]:[0,0,14];
  const bar=name=>/Nuts/.test(name)?[0,0,-15]:[0,0,19];
  const steps=[
    {
      chapter:0,title:'헤드 기판에 SMA 납땜',
      task:'권선을 연결하기 전에 검사합니다',
      action:'작은 기판 앞에서 SMA를 끼우고 뒤에서 중심핀 1곳과 접지 4곳을 납땜하세요. 권선은 6단계에서 연결합니다.',
      check:'중심핀과 S+, 외피와 S−는 각각 통해야 합니다. 중심핀과 외피 사이는 아직 통하면 안 됩니다.',
      parts:'E02 A04 기판|E04 SMA 1개',
      tip:'전체 3D는 커넥터가 있는 앞면, 확대도는 핀이 나온 뒷면입니다. 6단계에서 S+와 S− 위치를 볼 수 있습니다. 기판을 몸체에 넣기 전에 도통을 검사합니다.',
      show:[/^PCB$/,/^SMAEnvelope$/],hot:/^SMAEnvelope$/,shift:[0,0,12],angle:[.66,.68,1],joint:'head',key:'앞면 · SMA 삽입'
    },
    {
      chapter:0,title:'아래 코어에 5턴 감기',
      task:'아래 코어에만 선을 감습니다',
      action:'가운데 감을 자리에 절연 테이프를 한 겹 대고 0.3 mm 에나멜선을 다섯 바퀴 감으세요.',
      check:'양쪽 맞댐면에는 테이프나 선이 없어야 합니다. 시작과 끝을 표시하세요.',
      parts:'E01 코어 반쪽|E05 에나멜선|E06 절연 테이프',
      tip:'코어 단면을 한 바퀴 감싸면 1턴입니다. 감은 방향과 실제 턴 수를 사진으로 남기세요. 기본은 5턴입니다. 3턴으로 바꾸면 교정 기록도 따로 둡니다.',
      show:[ring],hot:/^Winding$/,angle:[.22,.8,1],key:'권선 위치'
    },
    {
      chapter:1,title:'아래 몸체 세 조각 연결',
      task:'양팔을 중앙 몸체에 맞춥니다',
      action:'좌우 두 곳씩 M4×30을 뒤에서 앞으로 넣습니다. 머리와 너트 아래에 와셔를 하나씩 대세요.',
      check:'네 곳 모두 나일론 육각너트로 조이고 세 조각이 들뜨지 않는지 봅니다.',
      parts:'P11 왼팔|P01 가운데|P12 오른팔|F19 나사 4개|F21 와셔 8개|F20 육각너트 4개',
      tip:'헤드의 SMA가 나온 쪽을 앞이라 부릅니다. 나사 머리가 뒤, 너트가 앞입니다. 개폐용 금속 사각너트는 10단계에서 씁니다.',
      show:[shell],hot:/^LowerJoint/,shift:jointOffset,angle:[-.22,.53,-1],key:'뒤쪽 나사 네 곳'
    },
    {
      chapter:1,title:'권선한 코어 올리기',
      task:'끝선 두 가닥을 기판 쪽으로 뺍니다',
      action:'아래 코어를 홈에 앉히고 두 끝선을 앞쪽으로 빼 두세요. 기판을 넣을 자리는 비워 둡니다.',
      check:'선이 홈에 눌리거나 양쪽 맞댐면 위로 올라오지 않아야 합니다.',
      parts:'P01 아래 중앙 몸체|E01 감은 코어',
      tip:'기판을 고정하기 전에는 끝선을 납땜하지 않습니다. 코어가 뜨면 권선 외경과 홈의 여유를 먼저 확인하세요.',
      show:[/^LowerCenter$/,ring],hot:ring,shift:[0,29,0],angle:front
    },
    {
      chapter:1,title:'헤드 기판 고정',
      task:'뒤에서 너트를 받치고 앞에서 조입니다',
      action:'끝선을 피하고 기판 아랫변을 앞으로 약 45° 기울이세요. 제자리보다 약 4 mm 아래에서 넣고 올려 세운 뒤 M2×12 두 개를 거세요.',
      check:'기판이 평평하고 나사산이 너트를 통과해야 합니다. 나사 끝이 다른 부품에 닿지 않는지 보세요.',
      parts:'E02 헤드 기판|F01 M2×12 2개|F02 M2 너트 2개',
      tip:'뒤 너트는 얇은 평팁 공구로 잡습니다. 분리 그림에는 기울이는 동작을 생략했습니다.',
      show:[/^LowerCenter$/,ring,pcb],hot:pcb,shift:n=>/Nuts/.test(n)?[0,0,-18]:[0,0,/Screws/.test(n)?42:22],angle:[.75,.44,1]
    },
    {
      chapter:1,title:'권선 끝을 S+와 S−에 연결',
      task:'끝선을 한 패드에 하나씩 납땜합니다',
      action:'기판을 고정한 다음 선 끝의 피복만 벗기세요. 앞면 왼쪽 S+와 오른쪽 S−에 한 가닥씩 납땜합니다.',
      check:'이제 중심핀과 외피가 권선을 통해 통할 수 있습니다. 두 패드를 납이 직접 잇지 않았는지 확대해 보세요.',
      parts:'E05 권선|E02 헤드 기판',
      tip:'코어를 당기지 않을 만큼 짧게 두고 어느 끝을 어느 패드에 연결했는지 기록하세요. 연결 후에는 낮은 직류 저항만으로 납땜 단락을 판별할 수 없습니다.',
      show:[ring,pcb],hot:/^Winding$/,angle:front,joint:'coil',key:'권선과 기판'
    },
    {
      chapter:1,title:'아래 고정바 체결',
      task:'고정바가 권선을 누르지 않게 합니다',
      action:'아래 고정바를 앞에 놓습니다. 뒤에서 너트를 잡고 앞에서 M3×35 두 개를 번갈아 조이세요.',
      check:'고정바는 권선 양옆을 누르고, 코어와 끝선은 움직이지 않아야 합니다.',
      parts:'P03 아래 고정바|F03 M3×35 2개|F04 M3 너트 2개',
      tip:'고정바를 덮기 전에 납땜 상태를 확인하세요. 기판의 M2 나사와 구분합니다. 양쪽을 고르게 물리고 코어가 기울면 다시 맞춥니다.',
      show:[/^LowerCenter$/,ring,pcb,/^LowerKeeper/],hot:/^LowerKeeper/,shift:bar,angle:front
    },
    {
      chapter:2,title:'뚜껑 두 조각 연결',
      task:'뚜껑 가운데 두 곳을 연결합니다',
      action:'양쪽을 맞대고 M4×30 두 개를 뒤에서 앞으로 넣으세요. 머리와 너트 밑에 와셔를 하나씩 댑니다.',
      check:'아래 몸체와 같은 길이입니다. M4×25는 쓰지 않습니다.',
      parts:'P02 왼쪽|P13 오른쪽|F19 나사 2개|F21 와셔 4개|F20 육각너트 2개',
      tip:'두 조각의 받침면이 들뜨지 않게 맞추세요. 바닥을 잇는 M4×20 나사는 따로 둡니다.',
      show:[/^Upper(Left|Right|Joint)/],hot:/^UpperJoint/,shift:jointOffset,angle:[.53,.42,1]
    },
    {
      chapter:2,title:'위 코어와 고정바 장착',
      task:'위 코어를 뚜껑에 끼웁니다',
      action:'코어를 받치고 앞에서 위 고정바를 댑니다. 뒤 너트를 잡고 M3×35 두 개를 고르게 조이세요.',
      check:'뚜껑을 받친 채 기울여 봅니다. 코어가 밀리거나 흔들리지 않아야 합니다.',
      parts:'E01 위 코어|P04 위 고정바|F03 M3×35 2개|F04 M3 너트 2개',
      tip:'위아래 고정바를 바꿔 끼우지 마세요. 코어 두 반쪽이 한 쌍입니다. 닫기 전에 맞댐면의 이물이나 깨짐을 확인합니다.',
      show:lid,hot:/^(UpperKeeper|MovingCore)/,shift:n=>n==='MovingCore'?[0,-23,0]:bar(n),angle:[.28,-.58,1]
    },
    {
      chapter:2,title:'양끝 사각너트 삽입',
      task:'아래 몸체 양끝의 홈을 찾습니다',
      action:'양끝 기둥 앞쪽의 열린 홈으로 M4 사각너트를 하나씩 넣으세요.',
      check:'위에서 내려올 개폐 볼트와 사각너트 구멍이 일치해야 합니다.',
      parts:'F07 M4 사각너트 2개',
      tip:'나일론 육각너트와 구분합니다. 볼트가 비스듬히 물리면 풀고 너트 위치를 다시 맞추세요.',
      show:[...lower,/^HeadSquare/],hot:/^HeadSquare/,shift:[0,0,39],angle:[.12,.72,1],key:'사각너트 두 곳'
    },
    {
      chapter:2,title:'뚜껑 닫기와 개폐 확인',
      task:'양끝에 M4×60을 하나씩 겁니다',
      action:'맞댐면을 맞춰 뚜껑을 내리고 볼트 머리 밑에 나일론 와셔를 하나씩 끼웁니다. 양끝을 번갈아 조이세요.',
      check:'코어가 양쪽 모두 맞닿아야 합니다. 틈이 보이면 풀고 이물이나 끼인 선부터 찾으세요.',
      parts:'F05 M4×60 2개|F24 나일론 와셔 2개',more:'공구와 헤드 단독 검사(S11)',
      tip:'3 mm 육각렌치를 씁니다. 개폐부의 노브와 잼너트는 빠졌습니다. 별도 측정에서는 지그 없이 닫힌 헤드의 S11을 기록합니다. 헤드로 보낸 신호가 주파수별로 얼마나 반사되는지 보여 주는 값입니다. 지그 장착 전후를 비교할 때 씁니다.',
      show:[...lower,...lid,closing],hot:/^Head( closure|Closure)/,shift:n=>[0,/ closure/.test(n)?55:32,0],angle:front
    },
    {
      chapter:3,title:'바닥 세 조각 연결',
      task:'중앙 A19에 앞뒤 A18을 맞춥니다',
      action:'네 곳에 M4×20 나일론 나사를 아래에서 위로 넣습니다. 위아래에 와셔를 대고 위쪽에서 너트를 거세요.',
      check:'네 곳이 평평하게 맞아야 합니다. 앞뒤 받침의 빈자리는 클램프 자리입니다.',
      parts:'P14 앞 A18|P05 중앙 A19|P15 뒤 A18|F18 나사 4개|F21 와셔 8개|F20 육각너트 4개',
      tip:'중앙부의 지그 받침 네 곳을 위로 둡니다. 프레임 C10은 사용 보류 중이므로 장착하지 않습니다. 앞뒤는 부품표의 출력 형상과 대조하세요.',
      show:[foot],hot:/^BaseJoint/,shift:n=>[0,/Screw|RearWasher/.test(n)?-26:20,0],angle:[1,1,.42]
    },
    {
      chapter:3,title:'프로브를 바닥에 고정',
      task:'프로브 발 두 곳만 고정합니다',
      action:'발을 중앙 받침에 맞춥니다. 위에서 손나사를 넣고 아래에서 사각너트를 받쳐 한쪽씩 거세요.',
      check:'프로브 발이 뜨지 않아야 합니다. 바닥 조각을 이은 나일론 나사와 구분하세요.',
      parts:'F06 M4×20 손나사 2개|F07 사각너트 2개',
      tip:'프로브에 쓰는 손나사는 두 개입니다. 클램프까지 장착하는 설계에서 바닥용 나사는 총 여섯 개입니다. 받침 아래에 손이 들어갈 공간을 확보하세요.',
      show:[...mounted,...lid,closing],hot:/^Mount/,shift:n=>[0,/Nut/.test(n)?-20:42,0],angle:[-.38,1,1]
    },
    {
      chapter:3,title:'지그의 SMA 두 개 검사',
      task:'기판 양쪽에 SMA를 납땜합니다',
      action:'A03 지그를 분리한 채 두 커넥터의 방향과 핀 맞춤을 확인하세요. 중심핀과 접지 다리를 납땜합니다.',
      check:'중심핀끼리, 외피끼리는 통하고 중심핀과 외피 사이는 통하지 않아야 합니다.',
      parts:'E03 A03 기판|E04 설계 SMA 2개',
      tip:'설계는 GCT 수직형입니다. 10월 27일 시험에는 Samtec 직각형 두 개를 선정했습니다. 실제 장착품과 방향을 기록하고 홀에 맞지 않으면 중단하세요.',
      show:[plate],hot:/^SMA(Input|Output)/,shift:[0,16,0],angle:[.85,1,.45],ports:true,joint:'input'
    },
    {
      chapter:3,title:'지그를 올리고 네 모서리 고정',
      task:'뚜껑을 열고 지그를 내려놓습니다',
      action:'가운데 신호선만 코어 안에 둡니다. 옆에서 M3 육각너트를 잡고 위에서 M3×12 네 개를 넣으세요.',
      check:'양쪽 귀환 경로가 코어 밖에 있고, 기판이 코어나 권선을 누르지 않아야 합니다.',
      parts:'E03 A03 지그|F13 M3×12 4개|F14 M3 육각너트 4개',
      tip:'지그 아래에는 날개너트 대신 일반 나일론 육각너트를 씁니다. 얇은 5.5 mm 스패너가 들어가는지, 네 곳의 나사산이 충분히 물리는지 확인하세요.',
      show:[...mounted,plate,/^Calibration/],hot:/^Calibration/,shift:n=>[0,/Screws/.test(n)?35:-4,0],angle:[.4,1,.72]
    },
    {
      chapter:3,title:'지그를 넣은 상태에서 닫기',
      task:'맞댐면과 세 단자를 확인합니다',
      action:'뚜껑을 닫고 양끝의 M4×60을 다시 겁니다. 지그에 인쇄된 IN이 입력, OUT이 출력입니다(정방향).',
      check:'기판은 코어에 닿지 않고 두 코어는 서로 맞닿아야 합니다. 작은 기판의 단자가 헤드 출력입니다.',
      parts:'F05 개폐 볼트 재사용|F24 와셔 재사용',
      tip:'교정지그는 특성 확인용입니다. 실제 케이블 측정 때는 지그를 빼고 같은 자리에 케이블을 넣습니다. 조립만으로 전류 환산 정확도가 확인되지는 않습니다.',
      show:[...mounted,...lid,closing,plate,/^Calibration/],hot:/^SMA/,shift:n=>/^(Upper|MovingCore|Head closure|HeadClosure)/.test(n)?[0,60,0]:[0,0,0],angle:[.69,1,.76],key:'SMA 세 곳',ports:true,overview:true
    }
  ];

  let index,model,failed=false,ports=false,joint,finish;
  const solderLabels={head:'헤드 뒷면',coil:'헤드 앞면',input:'지그 IN 뒷면',output:'지그 OUT 뒷면'};
  const pad=n=>String(n).padStart(2,'0');
  const range=$('spread');
  const chapters=sections.map((name,i)=>{
    const button=document.createElement('button');
    button.textContent=name;
    button.onclick=()=>go(steps.findIndex(s=>s.chapter===i));
    document.querySelector('.chapters').append(button);
    return button;
  });
  steps.forEach((s,i)=>$('pick').add(new Option(pad(i+1)+'　'+s.title,String(i))));
  function draw(){
    const step=steps[index];
    const detail=joint&&finish!==null;
    $('togglePorts').hidden=!step.overview;
    $('togglePorts').textContent=ports?'조립 전체':'단자 위치';
    $('loading').hidden=failed||!!model;
    $('solderTools').hidden=!joint;
    $('connector').hidden=step.joint!=='input'||!detail;
    for(const [id,pressed] of Object.entries({layout:!detail,bare:finish===false,joined:finish===true,inPin:joint==='input',outPin:joint==='output'})){
      $(id).setAttribute('aria-pressed',String(pressed));
    }
    $('resetCamera').hidden=!model;
    $('explode').hidden=detail||!model||!step.shift||ports;
    $('key').classList.toggle('highlight',!detail);
    $('key').textContent=detail?jointCaption():
      ports?'단자 위치 · 기구 생략':(step.key||'이번 단계의 부품');
    $('still').hidden=!failed;
    if(failed){
      $('still').src=detail?'views/'+joint+(finish?'-joined.png':'-bare.png'):
        ports?'views/ports.png':'views/step-'+pad(index+1)+'.png';
      $('still').alt=detail?step.title+' · '+$('key').textContent:
        ports?'지그 IN, OUT과 헤드 출력 위치':step.title+' 조립도';
      $('key').textContent+=' · 정지 화면';
      return;
    }
    if(!model) return;
    if(detail){
      const focus=jointView(joint,finish);
      model.show(name=>{
        if(!step.show.some(pattern=>pattern.test(name)))return null;
        if(name==='Winding')return {tint:0xed7829};
        if(/^SMA/.test(name))return {tint:0xd59c3c};
        if(/Copper$/.test(name))return {tint:0x297659};
        return {};
      },focus.eye,0,focus);
      return;
    }
    const labels={SMAInput:'IN',SMAOutput:'OUT',SMAEnvelope:'헤드 출력'};
    if(ports){
      model.show(name=>{
        if(labels[name])return {label:labels[name],tint:0xef7527};
        if(plate.test(name)||ring.test(name)||name==='MovingCore'||name==='PCB')return {};
      },[1,.36,.78]);
      return;
    }
    model.show(name=>{
      if(!step.show.some(pattern=>pattern.test(name)))return null;
      const hot=step.hot.test(name);
      const shift=step.shift&&(hot||step.overview) ?
        (typeof step.shift==='function'?step.shift(name):step.shift) : undefined;
      return {shift,label:step.ports&&!step.overview?labels[name]:null,tint:hot?0xef7527:name==='Winding'||/^SMA/.test(name)?0x7094a1:undefined};
    },step.angle,range.value/100,
      joint==='head'||joint==='coil'?{tags:jointView('coil',false).tags}:null);
  }
  function go(i){
    if(i<0||i>=steps.length)return;
    const step=steps[i];
    const work=document.querySelector('.work');
    if(index!==undefined&&work.getBoundingClientRect().top<50)work.scrollIntoView({block:'start'});
    index=i;
    const url=new URL(location.href);
    url.searchParams.set('step',i+1);
    history.replaceState(null,'',url);
    $('pick').value=String(i);
    $('counter').textContent=pad(i+1)+' / '+steps.length;
    $('prev').disabled=i===0;
    $('next').hidden=i===steps.length-1;
    $('finish').hidden=i!==steps.length-1;
    chapters.forEach((b,j)=>b.setAttribute('aria-pressed',String(step.chapter===j)));
    for(const id of ['task','action','check','tip'])$(id).textContent=step[id];
    $('more').open=false;
    const links=step.parts.split('|').map(item=>{
      const a=document.createElement('a');
      a.href='../rf-probe-bom/#'+item.split(' ')[0];
      a.textContent=item;
      return a;
    });
    $('hardware').replaceChildren(...links);
    $('more').querySelector('summary').textContent=step.more||'작업 요령';
    ports=!!step.overview;
    joint=step.joint;
    finish=null;
    range.value=i===steps.length-1?0:65;
    draw();
  }
  $('pick').onchange=e=>go(Number(e.target.value));
  $('prev').onclick=()=>go(index-1);
  $('next').onclick=()=>go(index+1);
  $('resetCamera').onclick=()=>model.reset();
  $('togglePorts').onclick=()=>{ports=!ports;draw()};
  $('layout').onclick=()=>{finish=null;draw()};
  function jointCaption(){
    return solderLabels[joint]+(finish?' · 은색은 납 예시':' · 금색 고리는 패드');
  }
  function solderState(done){
    const keepCamera=model&&finish!==null;
    finish=done;
    if(!keepCamera){draw();return}
    model.solder(done);
    $('joined').setAttribute('aria-pressed',String(done));
    $('bare').setAttribute('aria-pressed',String(!done));
    $('key').textContent=jointCaption();
  }
  $('bare').onclick=()=>solderState(false);
  $('joined').onclick=()=>solderState(true);
  $('inPin').onclick=()=>{joint='input';draw()};
  $('outPin').onclick=()=>{joint='output';draw()};
  range.oninput=()=>model.move(range.value/100);
  const requested=Number(new URLSearchParams(location.search).get('step'));
  go(steps[requested-1]?requested-1:0);
  probeCAD($('scene'),solderOverlay).then(view=>{
    model=view;
    draw();
  }).catch(()=>{failed=true;draw()});
}

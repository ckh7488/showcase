'use strict';

const id = key => document.getElementById(key);
const routes = {
  farF:'M112 150C145 150 125 28 200 28H500Q538 28 538 68V138Q538 159 519 159',
  nearF:'M112 150C144 150 116 211 157 211H246Q270 211 270 182V76Q270 28 312 28H500Q538 28 538 68V138Q538 159 519 159',
  farR:'M112 150C145 150 125 28 200 28H228Q272 28 272 77V116Q272 159 321 159',
  nearR:'M112 150C144 150 116 211 157 211H247C285 211 273 159 321 159'
};
const instructions = [
  '두 선을 떨어뜨리고 위치를 표시한다. 결선별 사진을 남기고 각 결선에서 3회 연속 저장한다.',
  'P1의 중간 부분을 P2와 나란히 놓는다. 간격과 나란한 길이를 기록한다.',
  'P1을 01의 표시선으로 되돌린다. 01과 03의 차이를 고정 3회 폭과 비교한다.',
  '구동을 J2로 바꾼다. 두 선을 떨어뜨리고 위치를 표시한다. 각 결선에서 3회 연속 저장한다.',
  '02와 같은 간격과 길이로 나란히 놓는다. 일치하지 않는 단자 주변은 사진에 남긴다.',
  '04의 표시선으로 되돌린다. 복귀 차이를 확인한 뒤 01과 04, 02와 05를 비교한다.'
];
const shells = {
  U:'두 SMA 외피 사이에 납선을 달지 않는다. 두 동축 모두 페라이트를 뺀다.',
  J:'구동 단자와 헤드 출력의 SMA 외피를 코어 밖에서 납선으로 잇는다. ①과 ②에서 납선을 고정한다. 페라이트는 뺀다.',
  C:'납선 없이 두 동축의 지그 쪽 끝에 페라이트를 하나씩 단다. P2를 옮길 때 함께 옮긴다. 품번과 끝에서의 거리를 기록한다.'
};
const selection = {run:'0', receive:'through', shell:'U'};
function renderRig() {
  const i=Number(selection.run), reverse=i>=3, near=i%3===1;
  const through=selection.receive==='through', shell=selection.shell;
  const source=reverse?'J2':'J1', exit=reverse?'J1':'J2';
  const receiver=through?exit:'헤드', load=through?'헤드':exit;
  const where=['멀리','나란히','원위치'][i%3];
  const key=shell+'_'+(reverse?'R':'F')+'_0'+(i+1)+(i%3===0?'a~c':'');
  id('p1').setAttribute('d',routes[(near?'near':'far')+(reverse?'R':'F')]);
  const viaExit=reverse
    ? 'M112 233H279Q302 233 315 266Q328 287 393 287H530Q557 287 557 260V181Q557 159 521 159'
    : 'M112 233H259Q290 233 290 196V176Q290 159 321 159';
  id('p2').setAttribute('d',through?viaExit:'M112 233H271Q302 233 324 257Q341 276 377 276H390Q421 276 421 245V202');
  id('terminator').setAttribute('transform',through?'translate(403 222)':'translate('+(reverse?510:290)+' 159)');
  id('direction').setAttribute('d',reverse?'M353 159H388':'M488 159H454');
  id('drive-caption').textContent=source+'에서 '+exit+'로';
  id('guide').setAttribute('d',near?'M198 211V233':'M198 41V220');
  id('spacing').setAttribute('transform',near?'translate(0 51)':'translate(0 0)');
  id('spacing').querySelector('text').textContent=where;

  id('outer-bridge').style.display=shell==='J'?'':'none';
  id('shell-start').setAttribute('cx',reverse?321:521);
  id('shell-path').setAttribute('d',reverse?'M321 159V214L346 233L421 206':'M521 159V214L496 233L421 206');
  id('ferrites').style.display=shell==='C'?'':'none';
  id('choke-1').setAttribute('transform',reverse?(near?'translate(294 168) rotate(60)':'translate(272 104)'):'translate(538 115)');
  id('choke-2').setAttribute('transform',through?(reverse?'translate(557 204)':'translate(290 195)'):'translate(421 245)');
  id('shield-note').textContent=shells[shell];
  id('p2-key').textContent=through?'P2 · 지그 출구 수신':'P2 · 헤드 출력 수신';
  id('p2-label').textContent='P2 · '+receiver;
  id('measure-note').textContent=through
    ? '① '+exit+'에서 지그 통과 신호를 받는다. 헤드에 외장 50 Ω을 달고 S21과 S22를 저장한다.'
    : '② 헤드에서 권선 출력을 받는다. 같은 외장 50 Ω을 '+exit+'에 달고 S21을 저장한다.';
  id('run-title').textContent=key+'　P2 → '+receiver+' · 50 Ω → '+load;
  id('rig-label').textContent=source+' 구동 · P1 동축 '+where+' · '+id('measure-note').textContent+' '+shells[shell];
  id('run-copy').textContent=instructions[i];
}
for(const name of Object.keys(selection)){
  const buttons=Array.from(document.querySelectorAll('[data-'+name+']'));
  buttons.forEach(btn=>btn.addEventListener('click',()=>{
    selection[name]=btn.dataset[name];
    buttons.forEach(other=>other.setAttribute('aria-pressed',String(other===btn)));
    renderRig();
  }));
}
renderRig();

const inputs=Array.from(document.querySelectorAll('#calc input'));
const measurement=RF_DATA.repeat;
const sample=measurement.hz.indexOf(75500625);
const example=[measurement.base,...measurement.first].map(values=>values[sample]);
let savedInputs=null;
const roundDb=n=>Math.round(n*1e9)/1e9;
const signed=n=>(n>0?'+':'')+Number(n.toFixed(4)).toString().replace('-','−');
function calculate() {
  const output=id('result');
  id('variation').hidden=true;
  output.classList.remove('outside');
  if(inputs.some(input=>!Number.isFinite(input.valueAsNumber))) {
    output.textContent='기준과 5개 값을 입력하면 최대 편차와 전체 폭이 표시된다.';
    return;
  }
  const [ref,...runs]=inputs.map(input=>input.valueAsNumber);
  const delta=runs.map(db=>roundDb(db-ref));
  const peak=Math.max(...delta.map(Math.abs));
  const span=roundDb(Math.max(...runs)-Math.min(...runs));
  if(!Number.isFinite(peak)||!Number.isFinite(span)) {
    output.textContent='입력값의 단위와 크기를 확인한다.';
    return;
  }
  const limit=Math.max(1.4,Math.ceil(peak*11)/10);
  const axis=id('variation').querySelectorAll('.scale span');
  axis[0].textContent='−'+limit+' dB';
  axis[2].textContent='+'+limit+' dB';
  id('variation').style.setProperty('--step',50/limit+'%');
  const bars=delta.map((value,i)=>{
    const row=document.createElement('div');
    row.className='trial';
    const key=document.createElement('span');
    key.textContent=(i+1)+'회';
    const plot=document.createElement('div');
    plot.className='trial-line';
    const marker=document.createElement('i');
    marker.style.left=(50+value/limit*50)+'%';
    plot.append(marker);
    const reading=document.createElement('span');
    const missed=Math.abs(value)>1;
    if(missed)row.classList.add('outside');
    reading.textContent=signed(value)+' dB'+(missed?' 초과':'');
    row.append(key,plot,reading);
    return row;
  });
  id('variation').querySelector('.tracks').replaceChildren(...bars);
  id('variation').hidden=false;
  output.classList.toggle('outside',peak>1);
  const original=savedInputs && inputs.every((input,i)=>input.valueAsNumber===example[i]);
  output.textContent=(original?'10월 29일 실측 · 75.500625 MHz':'입력값 계산')+'  /  최대 편차 '+signed(peak).replace('+','')+' dB  ·  5회 전체 폭 '+signed(span).replace('+','')+' dB  ·  이 점의 반복성 목표 '+(peak>1?'초과':'이내');
}
inputs.forEach(input=>input.addEventListener('input',calculate));
id('example').addEventListener('click',()=>{
  if(savedInputs) {
    inputs.forEach((input,i)=>input.value=savedInputs[i]);
    savedInputs=null;
  } else {
    savedInputs=inputs.map(input=>input.value);
    inputs.forEach((input,i)=>input.value=example[i]);
  }
  id('example').textContent=savedInputs?'내 입력 복귀':'10월 29일 실측 불러오기';
  id('clear').disabled=!!savedInputs;
  calculate();
});
id('clear').addEventListener('click',()=>{
  inputs.forEach(input=>input.value='');
  calculate();
  inputs[0].focus();
});
id('print').addEventListener('click',()=>window.print());

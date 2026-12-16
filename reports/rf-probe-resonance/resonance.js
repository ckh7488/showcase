'use strict';

const byId = id => document.getElementById(id);
const ink = 'var(--sc-ink)', rust = 'var(--f)', teal = 'var(--r)';
const colors = {
  R1:teal, F1:rust, F0:'#925b00', R2:'#3766ab', F3:'#82469c',
  opened:rust, closed:teal, off:rust, one:'#7250af', both:teal, parallel:rust, u:teal
};
const dash = {R2:'6 4', F3:'7 3', F0:'3 3', closed:'6 3', one:'5 3', u:'5 3'};
const fixed = (x, n=2) => x.toFixed(n).replace('-', '−');
const mhz = hz => String(hz / 1e6);

const badges = (keys, label) => keys.map(k => `<span class="swatch ${dash[k]?'dashed':''}" style="color:${colors[k]}">${label(k)}</span>`).join('');
function linePath(k, x, y, series=sweeps) {
  return series[k].map(([hz,v],i) => (i?'L':'M')+x(hz/1e6).toFixed(2)+' '+y(v).toFixed(2)).join('');
}

// All axes use the actual frequency column. The cursor snaps to a recorded point.
function graph(el, opt) {
  const width = Math.max(210, el.clientWidth);
  const {keys,xt,yt,title,band,marks=[],cursor=false} = opt;
  const height = cursor ? (width < 500 ? 225 : 243) : 204;
  const x0 = 34, x1 = width-15, y0 = 17, y1 = height-36;
  const x = f => x0+(f-xt[0])*(x1-x0)/(xt.at(-1)-xt[0]);
  const y = v => y1-(v-yt[0])*(y1-y0)/(yt.at(-1)-yt[0]);
  let svg = `<svg viewBox="0 0 ${width} ${height}" aria-label="${title}" role="img" style="font-size:12px">`;
  if (band) svg += `<rect x="${x(band[0])}" y="${y0}" width="${x(band[1])-x(band[0])}" height="${y1-y0}" fill="var(--sc-accent-soft)"/>`;
  svg += '<g fill="var(--sc-muted)" text-anchor="end">';
  for (const v of yt) svg += `<path d="M${x0} ${y(v)}H${x1}" stroke="var(--sc-line)"/><text x="${x0-7}" y="${y(v)+4}">${fixed(v,0)}</text>`;
  for (const f of xt) svg += `<path d="M${x(f)} ${y0}V${y1}" stroke="var(--sc-line)" opacity=".5"/><text x="${x(f)}" y="${y1+16}" text-anchor="middle">${f}</text>`;
  svg += `<text x="${(x0+x1)/2}" y="${height-1}" text-anchor="middle">주파수 (MHz)</text></g>`;
  for (const k of keys) svg += `<path fill="none" stroke="${colors[k]}" stroke-width="${keys.length>3?2:2.5}" stroke-linejoin="round" stroke-dasharray="${dash[k]||'none'}" d="${linePath(k,x,y,opt.series)}"/>`;
  for (const [k,side] of marks) {
    const [hz,v] = sweeps[k].reduce((a,b) => a[1]<b[1]?a:b);
    const cx=x(hz/1e6), cy=y(v);
    const labelY = cy + (cy>y1-12?-4:8);
    svg += `<circle cx="${cx}" cy="${cy}" r="4" fill="${colors[k]}" stroke="white" stroke-width="1.5"/>
      <text x="${cx+side*9}" y="${labelY}" text-anchor="${side<0?'end':'start'}" font-weight="700" stroke="white" stroke-width="4" paint-order="stroke" fill="${colors[k]}">${fixed(hz/1e6)}</text>`;
  }
  el.innerHTML = svg+'<g class="cursor"></g></svg>';
  return {x0,x1,y0,y1,x,y};
}

const modes = {
  pair: {keys:['R1','F1'], note:'79.225 MHz에서 F1은 R1보다 6.06 dB 낮았다. P2가 받은 전압은 약 절반이었다.'},
  all: {keys:['F0','R1','F1','R2','F3'], note:'F로 기록한 세 회차에 모두 골이 있다. 바닥의 위치는 F1, F0, F3 순으로 오른쪽으로 이동한다.'},
  shift: {keys:['F1','F3']},
  r: {keys:['R1','R2'], note:'1~150 MHz의 1,601점 중 두 회차의 차이가 가장 큰 지점은 73.638 MHz였다. 여기서도 차이는 0.848 dB였다.'},
  return: {keys:['F0','F1'], note:'둘 다 J1을 썼다. 중간에 프로브가 조금 움직였고, 골은 80.063 MHz에서 79.225 MHz로 옮겨갔다.'},
  f: {keys:['F0','F1','F3'], note:'F 세 번에서 최저점은 79.225~80.529 MHz에 걸쳐 있다. 79.225 MHz 한 점만 보면 F3의 골을 놓친다.'}
};
const phaseSeries = {}, wide = {};
for (const [name,trace] of Object.entries(december.traces)) {
  wide[name] = trace.s21.map(([re,im],i) =>
    [december.startHz+i*december.stepHz, 20*Math.log10(Math.hypot(re,im))]);
  phaseSeries[name] = trace.s21.map(([re,im])=>Math.atan2(im,re)*180/Math.PI);
  sweeps[name] = wide[name].filter(([hz])=>hz>=72e6 && hz<=86e6);
}
const plot = byId('direction-plot'), slider = byId('frequency');
const scale=byId('scale'), mode=byId('mode');
const indexAt = hz=>Math.round((hz-december.startHz)/december.stepHz);
const nearStart=indexAt(sweeps.F1[0][0]), nearEnd=indexAt(sweeps.F1.at(-1)[0]);
const signed = (n, digits=3)=>(n>0?'+':'')+fixed(n,digits);
let full=false, axis;
const stops=[
  [10033125,'저주파','pair'], [73637500,'R 차이 최대','r'], [79225000,'F1 최저'], [80528750,'F3 최저','shift'], [150000000,'끝점']
];
const jump=stops.map(([hz,name,scenario])=>{
  const btn=document.createElement('button');
  btn.type='button';
  btn.textContent=name+' '+Number((hz/1e6).toFixed(3));
  btn.title=mhz(hz)+' MHz';
  btn.addEventListener('click',()=>{
    if (scenario) mode.value=scenario;
    if (hz===79225000 && mode.value==='r') mode.value='pair';
    redraw(indexAt(hz),hz<72e6||hz>86e6);
  });
  document.querySelector('.points').append(btn);
  return btn;
});
function cursor() {
  const keys=modes[mode.value].keys, i=Number(slider.value);
  const hz=wide.F1[i][0], text=mhz(hz)+' MHz';
  const cx=axis.x(hz/1e6);
  byId('freq').textContent=text;
  byId('values').innerHTML=badges(keys,k=>k+' '+fixed(wide[k][i][1],3)+' dB');
  const [a,b]=keys, diff=wide[b][i][1]-wide[a][i][1];
  const angle=(phaseSeries[b][i]-phaseSeries[a][i]+540)%360-180;
  const delta=keys.length===2 ? b+' − '+a+' = '+signed(diff)+' dB  ·  두 회차의 위상차 '+signed(angle,2)+'°' : '';
  byId('delta').textContent=delta;
  const used=modes[mode.value];
  let finding=used.note;
  if(keys.length===2) {
    if(mode.value==='pair' && hz===10033125) {
      finding='10.033 MHz에서 두 회차의 신호 크기는 0.056 dB 차이다. 위상은 거의 180° 뒤집혔다.';
    } else if(mode.value==='pair' && hz===79225000) {
      finding=used.note;
    } else if (mode.value==='shift' && [79225000,80528750].includes(hz)) {
      finding=hz===79225000 ? 'F1의 골에서는 F3가 6.763 dB 높다. 옆의 F3 최저점을 고르면 두 곡선의 높낮이가 뒤바뀐다.' :
        'F3의 골에서는 F3가 F1보다 1.247 dB 낮다. 골의 위치가 1.304 MHz 옮겨갔다.';
    } else if((mode.value!=='r'||hz!==73637500) && (mode.value!=='return'||hz!==79225000)) {
      finding=Number((hz/1e6).toFixed(3))+' MHz에서 '+(diff>=0?b:a)+'의 신호가 '+(diff>=0?a:b)+'보다 '+fixed(Math.abs(diff),3)+' dB 높다.';
    }
  }
  byId('finding').textContent=finding;
  slider.setAttribute('aria-valuetext',text+' '+keys.map(k=>k+' '+fixed(wide[k][i][1],3)+' dB').join(', ')+' '+delta);
  jump.forEach((button,j)=>{
    const [freq,,scenario]=stops[j];
    const active=freq===hz && (!scenario||scenario===mode.value) && (freq!==79225000||keys.includes('F1'));
    button.setAttribute('aria-pressed',String(active));
  });
  plot.querySelector('.cursor').innerHTML=`<path d="M${cx} ${axis.y0}V${axis.y1}" stroke="#526675" stroke-dasharray="4 3"/>`+
    keys.map(k=>`<circle cx="${cx}" cy="${axis.y(wide[k][i][1])}" r="4.5" stroke="white" stroke-width="1.5" fill="${colors[k]}"/>`).join('');
}
function redraw(i=Number(slider.value),showFull=full) {
  full=showFull;
  slider.min=full?0:nearStart;
  slider.max=full?wide.F1.length-1:nearEnd;
  slider.value=i<Number(slider.min)||i>Number(slider.max)?indexAt(79225000):i;
  const xt=full ? (plot.clientWidth<440?[1,50,100,150]:[1,25,50,75,100,125,150]) : [72,74,76,78,80,82,84,86];
  const cfg=modes[mode.value];
  axis=graph(plot,{keys:cfg.keys,xt,yt:[-25,-23,-21,-19,-17,-15],cursor:true,
    series:full?wide:sweeps,band:full?[72,86]:null,
    title:xt[0]+'~'+xt.at(-1)+' MHz '+cfg.keys.join(', ')+' 전달 크기. 슬라이더로 실측값 확인'});
  scale.textContent=full?'72~86 MHz 확대':'전체 1~150 MHz';
  scale.setAttribute('aria-pressed',String(full));
  cursor();
}
mode.addEventListener('change',()=>redraw(indexAt(mode.value==='r'?73637500:79225000),mode.value==='r'));
scale.addEventListener('click',()=>redraw(Number(slider.value),!full));
function point(e) {
  const fraction=(e.clientX-plot.getBoundingClientRect().left-axis.x0)/(axis.x1-axis.x0);
  const hz=(full?1+149*fraction:72+14*fraction)*1e6;
  slider.value=indexAt(hz);
  cursor();
}
plot.addEventListener('pointerdown',point);
plot.addEventListener('pointermove',e=>{if(e.buttons===1) point(e)});
slider.addEventListener('input',cursor);

const times=['15:23','15:27','15:33','17:42','17:56'];
byId('runs').innerHTML=modes.all.keys.map((k,i)=>{
  const values=sweeps[k].map(d=>d[1]);
  const span=Math.max(...values)-Math.min(...values);
  const shape=linePath(k,f=>2+(f-72)*9,v=>4+(-15-v)*4.8);
  return `<div class="run"><b class="${k[0].toLowerCase()}">${k}</b><span>${times[i]}</span><svg viewBox="0 0 130 55" aria-hidden="true"><path d="M2 27H128" stroke="var(--sc-line)" stroke-dasharray="3 3"/><path d="${shape}" stroke="${k[0]==='F'?rust:teal}" stroke-width="2.3" fill="none"/></svg><div>변화량 ${fixed(span,3)} dB</div></div>`;
}).join('');

const cases = {
  'core-plot': {
    title:'코어를 여닫았을 때', keys:['closed','opened'], labels:['닫힘','열림'],
    xt:[1,25,50,75,100],yt:[-40,-33,-26,-19,-12],band:[75,83],
    marks:[['closed',-1],['opened',-1]],
    note:'코어를 열자 골이 79.48에서 80.60 MHz로 움직였다. 닫힌 자기 경로가 없어도 골은 생겼다.'
  },
  'wire-plot': {
    title:'납선을 단계별로 떼었을 때', keys:['both','one','off'], labels:['양쪽 연결','한쪽 연결','제거'],
    xt:[60,65,70,75,80,85,90],yt:[-24,-22,-20,-18,-16,-14],band:[72,86],
    marks:[['one',1],['off',1]],
    note:'72~86 MHz 협대역 첫 실측의 최대−최소 폭은 양끝 연결 0.429 dB, 한쪽 연결 0.231 dB, 제거 6.417 dB였다.'
  },
  'route-plot': {
    title:'같은 동축의 배치를 바꿨을 때',keys:['u','parallel'],labels:['큰 U자','나란히 복귀'],
    xt:[72,74,76,78,80,82,84,86],yt:[-24,-22,-20,-18,-16,-14],
    marks:[['u',-1],['parallel',1]],
    note:'두 번씩 반복했다. 큰 U자에서는 78.05~78.13 MHz, 나란히 되돌리면 79.06~79.21 MHz에 골이 있었다.'
  }
};
const resize = new ResizeObserver(()=>redraw());
resize.observe(plot);
redraw(indexAt(79225000));
for (const [id,opt] of Object.entries(cases)) {
  const el = byId(id);
  el.innerHTML=`<figcaption>${opt.title} <small>|S12| · dB</small></figcaption>
    <div class="legend">${badges(opt.keys,k=>opt.labels[opt.keys.indexOf(k)])}</div><div class="plot"></div><p class="plot-note">${opt.note}</p>`;
  const chart=el.querySelector('.plot');
  graph(chart,opt);
  new ResizeObserver(()=>graph(chart,opt)).observe(chart);
}

const phase=byId('phase');
function wave() {
  const phi=Number(phase.value)*Math.PI/180;
  const a=t=>Math.sin(t), b=t=>.5*Math.sin(t+phi);
  const trace=fn=>Array.from({length:321},(_,i)=>
    (i?'L':'M')+(i+10)+' '+(71-39*fn(i*Math.PI/160)).toFixed(2)).join('');
  byId('waves').innerHTML=`<path d="M10 71H330M90 10V132M250 10V132" fill="none" stroke="var(--sc-line)"/>
    <path d="${trace(a)}" stroke="${teal}" stroke-width="2" stroke-dasharray="7 3" fill="none"/>
    <path d="${trace(b)}" stroke="${rust}" stroke-width="2" stroke-dasharray="3 3" fill="none"/>
    <path d="${trace(t=>a(t)+b(t))}" stroke="${ink}" stroke-width="3" fill="none"/>`;
  byId('amp').textContent=fixed(Math.sqrt(1.25+Math.cos(phi)));
  byId('degrees').textContent=phase.value+'°';
}
phase.addEventListener('input',wave);
wave();

const modal=byId('zoom');
document.querySelectorAll('.photos button, .bench-photo, .cutaway').forEach(btn=>btn.addEventListener('click',()=>{
  const image=btn.querySelector('img');
  const zoom=modal.querySelector('img');
  zoom.src=image.src;
  zoom.alt=image.alt;
  modal.querySelector('p').textContent=image.alt;
  modal.showModal();
}));
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});

const chapters=Array.from(document.querySelectorAll('nav a'));
function locate() {
  const active=chapters.filter(a=>document.querySelector(a.hash).getBoundingClientRect().top<120).at(-1)||chapters[0];
  for (const a of chapters) {
    if (a===active) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',locate,{passive:true});
locate();

// Open the archived 3D viewer and individual experiment figures in place.
const details=byId('detail');
const frame=details.querySelector('iframe');
function openDetail(hash,label) {
  byId('detail-title').textContent=label.replace('↗','').trim();
  details.showModal();
  frame.src='evidence.html?figure'+hash;
}
for(const link of document.querySelectorAll('a[href^="evidence.html#"]')) {
  link.addEventListener('click',event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
    event.preventDefault();
    openDetail(link.hash,link.textContent);
  });
}
details.addEventListener('close',()=>frame.removeAttribute('src'));
function legacyFigure(){
  if (/^#(fig-|rig-|src-|hardware-spec|adapter-detail|gnd-bridge-svg|bridge-stage-detail|return-compare|scope-details)/.test(location.hash)) {
    openDetail(location.hash,'실험 세부 자료');
  }
}
window.addEventListener('hashchange',legacyFigure);
legacyFigure();

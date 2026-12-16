'use strict';

const $ = key => document.getElementById(key);
const {field, repeat, steps, setup} = RF_DATA;
const fmt = (x, digits=3) => x.toFixed(digits).replace('-', '−');
const signed = (x, digits=3) => (x > 0 ? '+' : '') + fmt(x, digits);
const db = (a, b) => 20 * Math.log10(b / a);
const MHz = hz => String(hz / 1e6);
const text = (x, y, label, anchor='middle', cls='') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${label}</text>`;
const line = (x, y, x2, y2, cls='grid') =>
  `<line x1="${x}" x2="${x2}" y1="${y}" y2="${y2}" class="${cls}"/>`;
const dot = (x, y, r, cls) => `<circle cx="${x}" cy="${y}" r="${r}" class="${cls}"/>`;
const path = (points, cls) =>
  `<path fill="none" d="M${points.map(pair => pair.map(n => n.toFixed(2)).join(',')).join('L')}" class="trace ${cls}"/>`;
function frame(svg, height) {
  const width = Math.max(200, Math.floor(svg.clientWidth));
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  svg.setAttribute('height', height);
  return width;
}
function switcher(name, pick) {
  const buttons = [...$(name).querySelectorAll('button')];
  buttons.forEach(b => b.addEventListener('click', () => {
    buttons.forEach(other => other.setAttribute('aria-pressed', String(b === other)));
    pick(b.value);
  }));
}

let band = 'all';
const regions = {all:[[1,150]], low:[[1,3]], peak:[[70,86]], skip:[[1,70],[86,150]]};
const names = {sensor:['꺼짐','켜짐'], motor:['약 36 rpm','정지']};
const notes = {
  all: `<b>회전에서 정지로 바뀌자 대역 전체의 대표 전압이 ${fmt(-field.motor.bands.all[2],2)} dB 줄었다.</b> 회전 최솟값과 정지 최댓값도 ${fmt(field.motor.gap,2)} dB 떨어져 있었다.`,
  low: `<b>정지할 때 줄어든 신호의 ${fmt(field.motor.bands.low[3],1)}%가 이 좁은 구간에 모였다.</b> 1~150 MHz 전체의 평균제곱 전압 감소량을 기준으로 계산했다.`,
  peak: `<b>70~86 MHz에서는 모터를 멈춰도 ${fmt(-field.motor.bands.peak[2],2)} dB만 줄었다.</b> 이 구간만 보면 회전에 따른 차이가 작다.`,
  skip: `<b>79 MHz 주변을 빼도 두 변화의 방향은 같다.</b> 1~70 MHz와 86~150 MHz를 합쳐 계산했다.`
};
function spectrum(key) {
  const svg = $(key).querySelector('svg');
  const {density, stepMHz} = field[key];
  const w = frame(svg, 170);
  const left = 29, right = w - 13;
  const x = f => left + (right - left) * Math.log(f) / Math.log(150);
  const y = level => 10 + (5 - level) * 2.12;
  let html = '';
  for (const [lo, hi] of regions[band]) {
    html += `<rect x="${x(lo)}" y="10" width="${x(hi)-x(lo)}" height="117" class="selected-band"/>`;
  }
  for (const level of [0,-20,-40]) {
    html += line(left, y(level), right, y(level)) + text(left-5, y(level)+4, fmt(level,0), 'end');
  }
  for (const f of [1,3,10,30,150]) {
    html += line(x(f), 10, x(f), 127) + text(x(f), 145, f);
  }
  html += text((left+right)/2,163,'주파수 (MHz)');
  density.forEach((series,i) => {
    html += path(series.map((v,j)=>[x(1+j*stepMHz), y(v)]), i ? 'green' : 'blue');
  });
  svg.innerHTML = html;
}
function showBand(code) {
  band = code;
  for (const key of ['sensor','motor']) {
    const data = field[key].bands[code];
    $(key).querySelector('strong').textContent = signed(data[2], 2) + ' dB';
    $(key).querySelector('.bars').innerHTML = names[key].map((label, i) =>
      `<div class="row"><span>${label}</span><span class="rail"><i style="width:${data[i]*100}%"></i></span><b>${fmt(data[i])} mV</b></div>`).join('');
    spectrum(key);
  }
  $('bandNote').innerHTML = notes[code];
}
$('samples').innerHTML = field.motor.points.map((data,i) => `<div><b>${names.motor[i]}</b>` +
  data.map(v=>`<span>${fmt(v,5)}</span>`).join('') + '</div>').join('') + '<small>측정 순서대로 표시 · mV RMS</small>';
switcher('bands', showBand);

function drawGap() {
  if (!$('records').open) return;
  const svg = $('gap');
  const w = frame(svg, 148);
  const x = v => 58+(w-76)*(v-.4)/.7;
  const [running,stopped] = field.motor.points;
  const l = x(Math.max(...stopped)), r = x(Math.min(...running));
  let html = line(l,23,r,23,'limit') + line(l,18,l,105,'cursor-line') +
    line(r,18,r,105,'cursor-line') + text((l+r)/2,14,fmt(field.motor.gap,2)+' dB','middle','label');
  for (const [i,values] of field.motor.points.entries()) {
    const y = 50 + i*40;
    html += line(x(.4),y,x(1.1),y) + text(0,y+4,i?'정지':'회전','start');
    values.forEach((v,j)=>{html+=dot(x(v),y+(j-1)*10,4.8,i?'green':'blue');});
  }
  for (const v of [.4,.6,.8,1,1.1]) html += text(x(v),123,v);
  svg.innerHTML = html + text((58+w-18)/2,144,'전압 (mV RMS)');
}
$('records').addEventListener('toggle',drawGap);

// Each point uses the same saved pre-remount reference, including after alignment.
const grid = repeat.hz;
const errors = [repeat.first, repeat.aligned].map(group =>
  repeat.base.map((ref,i) => Math.max(...group.map(run => Math.abs(run[i] - ref)))));
const windows = {all:[1,150], zoom:[72,80], low:[1,3]};
const range = $('frequency');
let windowKey = 'all';
let worst = 0;
let position;
function viewWindow(key) {
  windowKey = key;
  const [f0,f1] = windows[key];
  const start = grid.findIndex(f => f >= f0*1e6);
  const end = grid.findLastIndex(f => f <= f1*1e6);
  range.min = start;
  range.max = end;
  const parts = errors.map(s => s.slice(start,end+1));
  worst = start + parts[0].indexOf(Math.max(...parts[0]));
  range.value = worst;
  const counts = parts.map(s => s.filter(e => e > 1).length);
  $('count').textContent = `${(end-start+1).toLocaleString('ko-KR')}점 중 목표 초과　처음 ${counts[0]}점 · 정렬 후 ${counts[1]}점`;
  drawCurve();
}
function showPoint() {
  const i = range.valueAsNumber;
  const {x,y,floor} = position;
  const u = x(grid[i]/1e6);
  $('cursor').innerHTML = line(u,10,u,floor,'cursor-line') +
    dot(u,y(errors[0][i]),4.6,'orange') + dot(u,y(errors[1][i]),4.6,'green');
  $('point').textContent = MHz(grid[i]) + ' MHz';
  range.setAttribute('aria-valuetext', $('point').textContent);
  $('beforeVal').textContent = '처음 ' + fmt(errors[0][i]) + ' dB';
  $('afterVal').textContent = '정렬 후 ' + fmt(errors[1][i]) + ' dB';
}
function drawCurve() {
  const svg = $('curve');
  const w = frame(svg, 262);
  const left = 34, right = w-16, floor = 217;
  const [lo, hi] = windows[windowKey];
  const start = Number(range.min), end = Number(range.max);
  const x = f => left + (right-left)*(f-lo)/(hi-lo);
  const ceiling = windowKey === 'low' ? 1.2 : 4;
  const y = v => floor - (floor - 13)*v/ceiling;
  position = {x,y,floor,left,right,lo,hi};
  let html = `<rect x="${left}" y="${y(1)}" width="${right-left}" height="${floor-y(1)}" class="selected-band"/>`;
  for (const v of ceiling===4 ? [0,1,2,3,4] : [0,0.5,1]) {
    html += line(left,y(v),right,y(v),v===1 ? 'limit' : 'grid') + text(left-8,y(v)+4,v,'end');
  }
  const ticks = windowKey==='all' ? (w<480 ? [1,50,100,150] : [1,25,50,75,100,125,150]) :
    windowKey==='low' ? [1,1.5,2,2.5,3] : [72,74,76,78,80];
  for (const f of ticks) {
    html += line(x(f),floor,x(f),floor+4) + text(x(f),floor+20,f);
  }
  html += text(right-3,y(1)-8,'1 dB','end','label') + text((left+right)/2,256,'주파수 (MHz)');
  errors.forEach((series,j)=>{
    const points = series.slice(start,end+1).map((val,i)=>[x(grid[start+i]/1e6), y(val)]);
    const color = j ? 'green' : 'orange';
    html += path(points,color);
    if (windowKey!=='all') html += points.map(([a,b])=>dot(a,b,w<500 ? 1.35 : 2.05,color)).join('');
  });
  svg.innerHTML = html + '<g id="cursor"></g>';
  showPoint();
}
$('curve').addEventListener('click', event => {
  const {lo,hi,left,right} = position;
  const px = event.clientX - $('curve').getBoundingClientRect().left;
  const hz = 1e6*(lo + (px-left)/(right-left)*(hi-lo));
  // The measured S21 grid is uniformly spaced. The slider clamps to the visible samples.
  range.value = Math.round((hz-grid[0])/(grid[1]-grid[0]));
  showPoint();
});
range.addEventListener('input', showPoint);
$('worst').addEventListener('click', () => { range.value=worst; showPoint(); });
switcher('ranges', viewWindow);

let hit = [];
const frequencies = [...new Set(steps.map(row=>row[0]))];
const select = $('step');
steps.forEach(([f,a,b],i) => select.add(new Option(`${f} MHz · ${fmt(a,0)} → ${fmt(b,0)} dBm`, i)));
select.selectedIndex = steps.length-1;
function drawSteps() {
  const svg = $('dots');
  const w = svg.clientWidth;
  const narrow = w < 655;
  frame(svg, narrow ? 258 : 234);
  const left = 30, right = w-4, width = (right-left)/frequencies.length;
  const x = i => left + width*(i+.5);
  const y = v => 185-(v-9)*74;
  const index = select.selectedIndex;
  let html = `<rect x="${left}" y="${y(11)}" width="${right-left}" height="148" class="selected-band"/>`;
  for (const v of [9,10,11]) {
    html += line(left,y(v),right,y(v),v===10 ? 'limit':'grid') + text(left-7,y(v)+4,v,'end');
  }
  html += text(left,21,'증가량 (dB)','start') + text(right-14,y(10)-7,'설정 변화 +10 dB','end','label') +
    text((left+right)/2,narrow?251:227,'주파수 (MHz) · 시험한 값만 표시');
  frequencies.forEach((f,i)=>{
    const label = narrow ? `<text transform="translate(${x(i)+3} 196) rotate(-64)" text-anchor="end">${f}</text>` : text(x(i),206,f);
    html += label;
  });
  const r = narrow ? 4.1 : 5.5;
  hit = steps.map(([f,a,,,,rise],i)=>{
    const px = x(frequencies.indexOf(f)) + (f<=10 ? Math.min(8,width*.2)*(a===-30 ? -1:1) : 0);
    const py = y(rise);
    if (i===index) html += line(px,py,px,y(9),'cursor-line') + dot(px,py,r+3,'ring');
    html += dot(px,py,r,a===-30 ? 'blue':'green');
    return [px,py];
  });
  svg.innerHTML = html;
  const [freq,a,b,v0,v1,change] = steps[index];
  $('levelVal').innerHTML = `<b>${freq} MHz</b><span>${fmt(a,0)} → ${fmt(b,0)} dBm</span><span>${fmt(v0,4)} → ${fmt(v1,4)} mV RMS</span><strong>${signed(change)} dB</strong>`;
}
select.addEventListener('change',drawSteps);
$('dots').addEventListener('click', event=>{
  const {left, top} = $('dots').getBoundingClientRect();
  const distance = hit.map(([x,y]) => Math.hypot(event.clientX-left-x,event.clientY-top-y));
  select.selectedIndex = distance.indexOf(Math.min(...distance));
  drawSteps();
});
const {vna,scope} = repeat.pair;
function comparison(label, points, unit, change) {
  return `<div class="compare"><b>${label}</b><span>${fmt(points[0], unit==='dB' ? 2:4)} → ${fmt(points[1], unit==='dB' ? 2:4)} ${unit}</span><strong>${signed(change)} dB</strong></div>`;
}
$('paths').innerHTML = comparison('VNA', vna, 'dB', vna[1]-vna[0]) +
  comparison('스코프',scope,'mV',db(...scope));
$('connections').innerHTML = ['F1','R1'].map((name,i) => {
  const v = setup.dec[name];
  return `<div class="compare"><b>${name}</b><span>지그 J${i+1}에서 입력</span><strong>${fmt(v)} dB</strong></div>`;
}).join('');
function showTest(index) {
  const [name,date,goal,observed,result,next] = RF_DATA.tests[index];
  [...$('tests').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  const title = document.createElement('h3');
  title.textContent = name + ' · ' + (date==='미확인' ? '기록 미확인' : date);
  const dl = document.createElement('dl');
  for (const [label,value] of [['목표',goal],['기록',observed],['판정',result],['다음',next]]) {
    const term = document.createElement('dt');
    const desc = document.createElement('dd');
    term.textContent = label;
    desc.textContent = value;
    dl.append(term,desc);
  }
  $('facts').replaceChildren(title,dl);
}
RF_DATA.tests.forEach(([name],i)=>{
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.addEventListener('click',()=>showTest(i));
  $('tests').append(button);
});
showTest(RF_DATA.tests.findIndex(([name])=>name.startsWith('T05')));
function redraw() {
  spectrum('sensor');
  spectrum('motor');
  drawGap();
  drawCurve();
  drawSteps();
}
showBand('all');
viewWindow('all');
drawSteps();
new ResizeObserver(redraw).observe($('article'));
$('print').addEventListener('click', () => window.print());
window.addEventListener('beforeprint', redraw);
window.addEventListener('afterprint', redraw);
function followPlanBookmark() {
  if (['#calc','#bench'].includes(location.hash)) location.replace('plan.html' + location.search + location.hash);
}
window.addEventListener('hashchange',followPlanBookmark);
followPlanBookmark();

'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (name, attrs = {}, text) => {
    const n = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, String(v)));
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const setPressed = (selector, selected, key) =>
    $$(selector).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[key] === String(selected))));


  const data = window.A03_SIM_CURVES;
  if (!data) {
    $('#s2r-caption').textContent = '그래프 데이터를 읽을 수 없습니다.';
    return;
  }
  const {openems: sim, measured_empty: readings} = data;
  const state = {freq:150, vertical:false};
  const band = 150;

  // The saved model has 60.439 MHz near the 60 MHz measurement. Keep their coordinates distinct.
  const points = $$('[data-freq]').map(button => {
    const f = Number(button.dataset.freq);
    const idx = sim.f_mhz.reduce((best, v, i, a) =>
      Math.abs(v-f) < Math.abs(a[best]-f) ? i : best, 0);
    return {f, idx, modelF:sim.f_mhz[idx], measured:readings.anchors.find(a=>a.f_mhz===f)};
  });
  const samples = new Map(readings.s21_db);
  for (const {f_mhz,meas_s21} of readings.anchors) {
    if (!samples.has(f_mhz)) samples.set(f_mhz,meas_s21);
  }
  const curve = [...samples].sort((a,b)=>a[0]-b[0]);
  const format = (v, digits) => v.toFixed(digits).replace('-', '−');
  const color = {meas:'var(--sc-accent)',ra:'var(--sc-focus)',vt:'var(--sc-phy)'};
  function addValue(name, value, cls) {
    const row = document.createElement('div');
    const term = document.createElement('dt'), val = document.createElement('dd');
    row.className = cls;
    term.textContent = name;
    val.textContent = value;
    row.append(term,val);
    $('#values').append(row);
  }
  function readPoint({f,idx,modelF,measured}) {
    const same = f === modelF;
    const ra = sim.ra_s21_db[idx];
    const display = v => format(v,3)+' dB';
    const modelLabel = same ? '' : ' · '+modelF+' MHz';
    $('#point').textContent = f+' MHz';
    $('#values').replaceChildren();
    addValue('실측', display(measured.meas_s21),'meas');
    addValue('직각형 해석'+modelLabel,display(ra),'ra');
    if (state.vertical) addValue('수직형 해석'+modelLabel,display(sim.vt_s21_db[idx]),'vt');
    if (same) addValue('실측과 직각형 차이',display(Math.abs(measured.meas_s21-ra)),'delta');
    $('#param-desc').textContent = same
      ? '0 dB에 가까울수록 입력 신호가 거의 그대로 출구에 도달합니다.'
      : '실측과 해석의 주파수가 달라 차이는 계산하지 않습니다.';
  }

  function draw() {
    const plot = $('#s2r-plot');
    const chosen = points.find(p=>p.f===state.freq);
    const width = Math.max(254,Math.floor(plot.getBoundingClientRect().width));
    const small = width < 480;
    const height = small?234:286;
    const l=small?39:54, r=width-(small?16:24), t=36, b=height-31;
    const ticks=[-.4,-.3,-.2,-.1,0,.1];
    const x = f => l+(f-1)/(band-1)*(r-l);
    const y = v => b-(v-ticks[0])/(ticks[ticks.length-1]-ticks[0])*(b-t);
    const line=(x1,y1,x2,y2,attrs={})=>plot.append(svgEl('line',{x1,y1,x2,y2,stroke:'var(--sc-line)',...attrs}));
    const label=(x,y,text,anchor='middle',extra={})=>plot.append(svgEl('text',{x,y,'text-anchor':anchor,...extra},text));
    plot.setAttribute('viewBox',`0 0 ${width} ${height}`);
    plot.setAttribute('aria-label','전달 크기 |S21| (dB), 1~150 MHz');
    plot.replaceChildren(svgEl('title',{},'전달 크기 |S21| (dB)'));
    for (const tick of ticks) {
      line(l,y(tick),r,y(tick),tick===0?{stroke:'var(--sc-muted)','stroke-opacity':.6}:{});
      label(l-7,y(tick)+4,String(tick).replace('-','−'),'end');
    }
    label(l-6,t-17,'dB','end');
    const grid = small?[1,30,60,100,150]:[1,30,60,90,120,150];
    for (const f of grid) {
      line(x(f),t,x(f),b);
      label(x(f),height-10,f);
    }
    const xf = x(chosen.modelF);
    line(xf,t,xf,b,{stroke:'var(--sc-accent)','stroke-width':1.3,'stroke-dasharray':'4 3'});
    label(Math.min(r-30,Math.max(l+34,xf)),t-15,chosen.f===60?'≈60 MHz':chosen.f+' MHz','middle',{class:'selected'});
    const legend = $('#s2r-legend');
    legend.replaceChildren();
    const series = (key,name,xy,dash)=>{
      const e = document.createElement('span');
      e.className=key;
      e.textContent=name;
      legend.append(e);
      const coords=xy.filter(([f])=>f<=band).map(([f,v])=>x(f).toFixed(2)+','+y(v).toFixed(2));
      plot.append(svgEl('polyline',{points:coords.join(' '),stroke:color[key],
        'stroke-width':2.4,'stroke-linejoin':'round','stroke-dasharray':dash,fill:'none'}));
    };
    const fromSim = key => sim.f_mhz.map((f,i)=>[f,sim[key+'_s21_db'][i]]);
    series('meas','실측',curve,'none');
    series('ra','직각형 해석',fromSim('ra'),'7 4');
    if(state.vertical) series('vt','수직형 해석',fromSim('vt'),'2 3');
    for (const [i,p] of points.entries()) {
      const sel=p.f===state.freq;
      const group=svgEl('g',{role:'button',tabindex:0,'aria-label':p.modelF+' MHz 해석 선택',
        'data-point':p.f,'aria-pressed':sel});
      const left=i?(x(points[i-1].modelF)+x(p.modelF))/2:l;
      const right=i===points.length-1?r+10:(x(points[i+1].modelF)+x(p.modelF))/2;
      group.append(svgEl('rect',{x:left,y:t,width:right-left,height:b-t,fill:'transparent'}));
      const dot=(f,v,c)=>group.append(svgEl('circle',{cx:x(f),cy:y(v),r:sel?5:3,
        fill:sel?color[c]:'white',stroke:color[c],'stroke-width':1.9}));
      if(state.vertical) dot(p.modelF,sim.vt_s21_db[p.idx],'vt');
      dot(p.modelF,sim.ra_s21_db[p.idx],'ra');
      dot(p.f,p.measured.meas_s21,'meas');
      const choose = () => {state.freq=p.f;render();};
      group.addEventListener('click',choose);
      group.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' ') {
          e.preventDefault();choose();
          plot.querySelector('[data-point="'+p.f+'"]').focus({preventScroll:true});
        }
      });
      plot.append(group);
    }
  }

  function render() {
    setPressed('[data-freq]',state.freq,'freq');
    readPoint(points.find(p=>p.f===state.freq));
    draw();
  }
  $$('[data-freq]').forEach(button=>button.addEventListener('click',()=>{
    state.freq=Number(button.dataset.freq);
    render();
  }));
  $('#show-vertical').addEventListener('change',e=>{state.vertical=e.target.checked;render();});
  render();
  new ResizeObserver(entries=>{
    const plot=$('#s2r-plot');
    if (Math.max(254,Math.floor(entries[0].contentRect.width))!==plot.viewBox.baseVal.width) draw();
  }).observe($('#s2r-plot'));
})();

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


  const sim=window.A03_MODELS;
  const state={param:'k_db',band:500,freq:150};
  const params = {
    s21_db:{
      title:'전달 크기 |S21|', unit:'dB', digits:3,
      guide:'0 dB에 가까울수록 입력 신호가 거의 그대로 출구에 도달합니다.',
      ticks:[[-.4,-.3,-.2,-.1,0,.1], [-7,-6,-5,-4,-3,-2,-1,0]]
    },
    s11_db:{
      title:'입구 반사 |S11|', unit:'dB', digits:2,
      guide:'0 dB에 가까울수록 더 많은 신호가 입구로 되돌아옵니다.',
      ticks:[[-60,-50,-40,-30,-20,-10], [-60,-50,-40,-30,-20,-10,0]]
    },
    s21_deg:{
      title:'전달 위상 ∠S21', unit:'°', digits:1,
      guide:'입구에 비해 출구의 신호가 얼마나 늦어지는지 각도로 표시합니다.',
      ticks:[[-60,-45,-30,-15,0], [-200,-150,-100,-50,0]]
    },
    k_db:{
      title:'전류비 K', unit:'dB', digits:3,
      guide:'코어를 놓을 자리의 전류를 지그 출구 전류로 나눈 값입니다. 두 전류의 크기가 같으면 0 dB입니다.',
      ticks:[[-.05,0,.05,.1,.15,.2,.25], [-.1,0,.5,1,1.5,2]]
    }
  };

  const points = $$('[data-freq]').map(b=>{
    const f=Number(b.dataset.freq);
    const idx=sim.f_mhz.reduce((best,v,i,a)=>Math.abs(v-f)<Math.abs(a[best]-f)?i:best,0);
    return {f,idx,modelF:sim.f_mhz[idx]};
  });
  const format = (v, digits) => v.toFixed(digits).replace('-', '−');
  const color = {ra:'var(--sc-accent)',vt:'var(--sc-phy)'};
  function addValue(name, value, cls) {
    const row = document.createElement('div');
    const term = document.createElement('dt'), val = document.createElement('dd');
    row.className = cls;
    term.textContent = name;
    val.textContent = value;
    row.append(term,val);
    $('#values').append(row);
  }
  function readPoint(meta, {idx,modelF}) {
    const ra=sim['ra_'+state.param][idx], vt=sim['vt_'+state.param][idx];
    const display=v=>format(v,meta.digits)+(meta.unit==='°'?'°':' dB');
    $('#point').textContent=modelF+' MHz';
    $('#values').replaceChildren();
    addValue('직각형 SMA',display(ra),'ra');
    addValue('수직형 SMA',display(vt),'vt');
    if(state.param==='k_db') {
      const pct=(10**(ra/20)-1)*100;
      $('#param-desc').textContent='직각형 SMA를 쓰면 중앙의 전류가 출구보다 '+pct.toFixed(2)+'% 큽니다.';
    } else {
      $('#param-desc').textContent=meta.guide;
    }
    $('#s2r-caption').textContent='기판과 도체의 손실을 생략한 모델입니다. ' + (state.band===500 ? '150 MHz를 넘는 회색 구간은 참고용입니다.' : '수치 검토 범위는 1~150 MHz입니다.');
  }
  function draw() {
    const plot = $('#s2r-plot');
    const meta = params[state.param], wide = state.band===500;
    const active = points.filter(p=>p.f<=state.band);
    const chosen = active.find(p=>p.f===state.freq);
    const width = Math.max(254,Math.floor(plot.getBoundingClientRect().width));
    const small = width < 480;
    const height = small?234:286;
    const l=small?39:54, r=width-(small?16:24), t=36, b=height-31;
    const ticks=meta.ticks[wide?1:0];
    const x = f => l+(f-1)/(state.band-1)*(r-l);
    const y = v => b-(v-ticks[0])/(ticks[ticks.length-1]-ticks[0])*(b-t);
    const line=(x1,y1,x2,y2,attrs={})=>plot.append(svgEl('line',{x1,y1,x2,y2,stroke:'var(--sc-line)',...attrs}));
    const label=(x,y,text,anchor='middle',extra={})=>plot.append(svgEl('text',{x,y,'text-anchor':anchor,...extra},text));
    plot.setAttribute('viewBox',`0 0 ${width} ${height}`);
    plot.setAttribute('aria-label',meta.title+' ('+meta.unit+'), 1~'+state.band+' MHz');
    plot.replaceChildren(svgEl('title',{},meta.title+' ('+meta.unit+')'));
    if (wide) plot.append(svgEl('rect',{x:x(150),y:t,width:r-x(150),height:b-t,fill:'var(--sc-page)'}));
    for (const tick of ticks) {
      line(l,y(tick),r,y(tick),tick===0?{stroke:'var(--sc-muted)','stroke-opacity':.6}:{});
      if (!(wide && state.param==='k_db' && tick===-.1)) label(l-7,y(tick)+4,String(tick).replace('-','−'),'end');
    }
    label(l-6,t-17,meta.unit,'end');
    const grid = wide ? (small?[1,150,300,500]:[1,100,150,200,300,400,500]) : (small?[1,30,60,100,150]:[1,30,60,90,120,150]);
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
      const coords=xy.filter(([f])=>f<=state.band).map(([f,v])=>x(f).toFixed(2)+','+y(v).toFixed(2));
      plot.append(svgEl('polyline',{points:coords.join(' '),stroke:color[key],
        'stroke-width':2.4,'stroke-linejoin':'round','stroke-dasharray':dash,fill:'none'}));
    };
    const fromSim = key => sim.f_mhz.map((f,i)=>[f,sim[key+'_'+state.param][i]]);
    series('ra','직각형 SMA',fromSim('ra'),'none');
    series('vt','수직형 SMA',fromSim('vt'),'5 4');
    for (const [i,p] of active.entries()) {
      const sel=p.f===state.freq;
      const group=svgEl('g',{role:'button',tabindex:0,'aria-label':p.modelF+' MHz 해석 선택',
        'data-point':p.f,'aria-pressed':sel});
      const left=i?(x(active[i-1].modelF)+x(p.modelF))/2:l;
      const right=i===active.length-1?r+10:(x(active[i+1].modelF)+x(p.modelF))/2;
      group.append(svgEl('rect',{x:left,y:t,width:right-left,height:b-t,fill:'transparent'}));
      const dot=(f,v,c)=>group.append(svgEl('circle',{cx:x(f),cy:y(v),r:sel?5:3,
        fill:sel?color[c]:'white',stroke:color[c],'stroke-width':1.9}));
      dot(p.modelF,sim['vt_'+state.param][p.idx],'vt');
      dot(p.modelF,sim['ra_'+state.param][p.idx],'ra');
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
    setPressed('[data-param]',state.param,'param');
    setPressed('[data-band]',state.band,'band');
    setPressed('[data-freq]',state.freq,'freq');
    for (const b of $$('[data-freq]')) b.hidden=Number(b.dataset.freq)>state.band;
    const selected=points.find(p=>p.f===state.freq);
    readPoint(params[state.param],selected);
    draw();
  }
  for (const key of ['param','band','freq']) {
    $$('[data-'+key+']').forEach(button=>button.addEventListener('click',()=>{
      state[key]=key==='param'?button.dataset[key]:Number(button.dataset[key]);
      state.freq=Math.min(state.freq,state.band);
      render();
    }));
  }
  render();
  new ResizeObserver(entries=>{
    const plot=$('#s2r-plot');
    if (Math.max(254,Math.floor(entries[0].contentRect.width))!==plot.viewBox.baseVal.width) draw();
  }).observe($('#s2r-plot'));
})();

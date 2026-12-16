(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {september:sep,october} = window.PROBE_RUNS;
  const samples = sep.mhz;
  let board = 'A03', fit = 'loaded', index = samples.indexOf(100);
  const fixed = (x,n=3) => Number(x.toFixed(n)).toFixed(n).replace('-','−');
  const signed = (x,n=3) => (Number(x.toFixed(n))>0 ? '+' : '') + fixed(x,n);
  const mhz = () => +samples[index].toFixed(3) + ' MHz';
  const db = x => Math.abs(x)<.0005 ? '≈0' : signed(x);
  const press = (key,value) => document.querySelectorAll('[data-'+key+']').forEach(el =>
    el.setAttribute('aria-pressed',el.dataset[key]===String(value)));
  function buttons(id,values) {
    $(id).innerHTML = values.map(x => '<button data-hz="'+x+'" aria-label="'+x+' MHz">'+x+'</button>').join('');
  }
  buttons('freq',[100,150,300,500]);
  buttons('presets',[1,30,100,150,300,500]);

  function example(run) {
    const k = run.k[index];
    const pct = 100*(k-1);
    $('at-freq').textContent = mhz();
    $('multiply').textContent = '10 mA × ' + fixed(k,5);
    $('core').textContent = '≈ ' + fixed(k*10) + ' mA';
    $('ratio-note').textContent = Math.abs(pct)<.001 ? '두 전류의 크기 차이가 0.001% 미만입니다.' :
      '중앙 전류가 출구보다 ' + fixed(Math.abs(pct)) + '% ' + (pct>0 ? '큽니다.' : '작습니다.');
    $('ratio-db').textContent = db(run.db[index]) + ' dB';
    $('phase').textContent = signed(run.phase[index],2) + '°';
  }

  const plots = [
    {id:'through',key:'s21',name:'전달',ticks:() => [-8,-6,-4,-2,0]},
    {id:'current',key:'db',name:'전류비',ticks:() => board==='A03' ?
      [0,.2,.4,.6,.8] : [-.8,-.6,-.4,-.2,0]}
  ];
  function draw(plot,empty,loaded) {
    const {id,key,name} = plot, svg = $(id);
    const a = empty[key], b = loaded[key];
    const ticks = plot.ticks();
    const w = Math.max(270,svg.clientWidth), h = Math.min(270,w*.45+50);
    const l=42, r=w-17, t=27, bottom=h-31;
    const x = f => l + (r-l)*(f-1)/499;
    const y = v => bottom - (bottom-t)*(v-ticks[0])/(ticks[4]-ticks[0]);
    const points = vals => samples.map((f,i) => x(f).toFixed(2)+','+y(vals[i]).toFixed(2)).join(' ');
    const grid = ticks.map(v => '<path class="grid" d="M'+l+','+y(v)+'H'+r+'"/>' +
      '<text x="'+(l-8)+'" y="'+(y(v)+4)+'" text-anchor="end">'+String(v).replace('-','−')+'</text>').join('');
    const labels = (w<380 ? [1,100,300,500] : [1,100,200,300,400,500]).map(f =>
      '<text x="'+x(f)+'" y="'+(bottom+20)+'" text-anchor="middle">'+f+'</text>').join('');
    const px = x(samples[index]);
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.setAttribute('aria-label',name+' 크기, 1~500 MHz. '+mhz()+'에서 빈 지그 '+db(a[index])+
      ' dB, 프로브 장착 '+db(b[index])+' dB');
    svg.innerHTML = '<text x="8" y="15">dB</text><text x="'+r+'" y="15" text-anchor="end">MHz</text>' +
      grid + labels + '<path class="grid" d="M'+l+','+t+'V'+bottom+'"/>' +
      '<polyline class="curve" points="'+points(b)+'"/><polyline class="empty curve" points="'+points(a)+'"/>' +
      '<path class="marker" d="M'+px+','+t+'V'+bottom+'"/>' +
      '<circle cx="'+px+'" cy="'+y(a[index])+'" r="5" fill="white" stroke="var(--sc-phy)" stroke-width="2"/>' +
      '<circle cx="'+px+'" cy="'+y(b[index])+'" r="3.7" fill="var(--sc-accent)" stroke="white"/>';
    $(id+'-value').innerHTML = '빈 지그 '+db(a[index])+'　→　<b>장착 '+db(b[index])+' dB</b>';
    svg.onclick = e => {
      const rect = svg.getBoundingClientRect();
      const f = 1 + 499*((e.clientX-rect.left)*w/rect.width-l)/(r-l);
      pick(f);
    };
  }
  function graphs() {
    const a = sep[board+'_empty'], b = sep[board+'_loaded'];
    plots.forEach(plot => draw(plot,a,b));
    const change = (key,subject) => {
      const delta = b[key][index] - a[key][index];
      if (Math.abs(delta)<.001) return subject+' 변화는 <b>0.001 dB 미만</b>이었습니다.';
      return subject+'는 <b>'+fixed(Math.abs(delta))+' dB</b> '+(delta<0 ? '줄' : '늘')+'었습니다.';
    };
    $('difference').innerHTML = board+'에 프로브를 장착하자 '+mhz()+'에서 '+change('s21','전달 크기')+
      ' '+change('db','전류비 크기');
    $('zt').textContent = board+' 장착 모델의 '+mhz()+' 권선 출력은 중앙 전류 1 mA당 '+fixed(b.zt[index],2)+' mV입니다.';
  }
  function update() {
    press('board',board);
    press('fit',fit);
    press('hz',samples[index]);
    $('sample').value = samples[index];
    $('sample').setAttribute('aria-valuetext',mhz());
    $('mhz').textContent = mhz();
    example(sep[board+'_'+fit]);
    graphs();
  }
  function pick(f) {
    // Use the nearest saved frequency for both charts and the current example.
    index = samples.reduce((best,x,i) => Math.abs(x-f)<Math.abs(samples[best]-f) ? i : best,0);
    update();
  }
  function sma(f) {
    press('sma',f);
    const a = october.ra[f], b = october.vt[f];
    $('sma-example').innerHTML = '직각형 SMA를 단 빈 지그는 ' + f + ' MHz에서 <b>|K| = ' + fixed(a.k,5) +
      '</b>입니다. 출구가 10 mA라면 중앙은 <b>' + fixed(10*a.k) + ' mA</b>입니다.';
    $('sma-results').innerHTML = [['|K| (dB)','db'],['∠K (°)','phase'],['|S21| (dB)','s21']].map(([title,key]) => {
      const digit = key==='phase' ? 2 : 3;
      return '<tr><th scope="row">'+title+'</th><td>'+signed(a[key],digit)+'</td><td>'+signed(b[key],digit)+'</td></tr>';
    }).join('');
  }
  $('choices').innerHTML = [100,300,500].map(f => {
    const i = samples.indexOf(f);
    return '<tr><th scope="row">'+f+' MHz</th><td>'+db(sep.A03_loaded.db[i])+'</td><td>'+db(sep.B01_loaded.db[i])+'</td></tr>';
  }).join('');
  $('sample').oninput = e => pick(+e.target.value);
  $('sample').onkeydown = e => {
    const move = {ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1,PageDown:-10,PageUp:10}[e.key];
    if (!move) return;
    e.preventDefault();
    index = Math.min(samples.length-1,Math.max(0,index+move));
    update();
  };
  document.querySelectorAll('button[data-board],button[data-fit],button[data-hz],button[data-sma]').forEach(btn => {
    btn.onclick = () => {
      const d = btn.dataset;
      if (d.sma) return sma(+d.sma);
      if (d.hz) return pick(+d.hz);
      board = d.board || board;
      fit = d.fit || fit;
      window.simView(board,fit);
      update();
    };
  });
  sma(150);
  window.simView(board,fit);
  update();
  new ResizeObserver(graphs).observe(document.querySelector('.plots'));
})();

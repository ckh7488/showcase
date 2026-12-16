(() => {
  'use strict';
  const { hz, a, b, values } = window.OCTOBER_PAIR;
  const el = id => document.getElementById('oct-' + id);
  const thr = el('thr'), tr = el('tr'), cursor = el('cursor');
  cursor.max = hz.length - 1;
  cursor.value = b;
  const freq = i => (hz[i]/1e6).toFixed(6).replace(/0+$/,'');
  const db = value => {
    const v = Number(value.toFixed(3));
    return (v>0 ? '+' : '') + v.toFixed(3).replace('-', '−') + ' dB';
  };
  const colors = ['#466c88','#b44721','#167369'];
  const delta = series => series[b] - series[a];
  const relative = series => series.map(v => v-series[0]);

  function plot(svg, series, index) {
    const width = svg.clientWidth;
    if (!width) return;
    const mini = width < 510, left = 36, right = width-16, top = 15, bottom = mini ? 145 : 160;
    const x = f => left + (f-68)*(right-left)/16;
    const px = i => x(hz[i]/1e6);
    const y = d => bottom - (d+1.6)*(bottom-top)/4.9;
    const label = (a,b,text,align='middle') =>
      '<text x="'+a+'" y="'+b+'" text-anchor="'+align+'">'+text+'</text>';
    const ticks = mini ? [68,72,76,80,84] : [68,70,72,74,76,78,80,82,84];
    let drawing = '<rect fill="#f9eedf" x="'+px(a)+'" y="'+top+'" width="'+(px(b)-px(a))+'" height="'+(bottom-top)+'"/>';
    drawing += label(3,top,'dB','start');
    drawing += label(right,top-2,'MHz','end');
    for (const v of [-1,0,1,2,3]) {
      drawing += '<path d="M'+left+','+y(v)+'H'+right+'" stroke="'+(v===0?'#a5b7bc':'#dce4e6')+'"/>';
      drawing += label(left-7,y(v)+4,String(v).replace('-','−'),'end');
    }
    ticks.forEach(v=>{drawing += label(x(v),bottom+17,v);});
    drawing += '<path d="M'+px(index)+','+top+'V'+bottom+'" stroke="#765239" stroke-dasharray="3 3"/>';
    for (const [s,n] of series) {
      const coords=s.map((d,i)=>px(i).toFixed(2)+','+y(d).toFixed(2)).join(' ');
      drawing += '<polyline points="'+coords+'" stroke="'+colors[n]+'" fill="none" stroke-linejoin="round" stroke-width="2.5"'+
        (n===0?' stroke-dasharray="6 4"':'')+'/>';
      for (const i of new Set([a,b,index])) {
        const active=i===index;
        drawing += '<circle cx="'+px(i)+'" cy="'+y(s[i])+'" r="'+(active?4.4:3.5)+'" stroke-width="1.7" stroke="'+colors[n]+'" fill="'+(active?colors[n]:'#fff')+'"/>';
      }
    }
    svg.setAttribute('viewBox','0 0 '+width+' '+(bottom+26));
    svg.setAttribute('aria-label',(series.length===2?'① 통과와 ② 전달':'②÷① 변화')+' 68~84 MHz. '+freq(index)+' MHz에서 '+series.map(([s])=>db(s[index])).join(', '));
    svg.innerHTML=drawing;
    svg.onclick=e=>{
      const point = e.clientX - svg.getBoundingClientRect().left;
      const i = hz.reduce((best,_,i)=> Math.abs(px(i)-point)<Math.abs(px(best)-point)?i:best,0);
      cursor.value=i;
      render();
    };
  }

  function render(){
    const i = Number(cursor.value);
    const through = relative(values[Number(thr.value)]);
    const transfer = relative(values[Number(tr.value)]);
    // Difference of relative dB traces equals the normalized magnitude ratio.
    const ratio = transfer.map((v,i)=>v-through[i]);
    const traces = [through,transfer,ratio];
    ['d1','d2','dq'].forEach((key,j)=>{ el(key).textContent=db(delta(traces[j])); });
    el('freq').textContent=freq(i)+' MHz';
    cursor.setAttribute('aria-valuetext',el('freq').textContent);
    el('reading').textContent='선택점의 기준 대비 변화　① '+db(through[i])+'　② '+db(transfer[i])+'　②÷① '+db(ratio[i]);
    const lo=ratio.indexOf(Math.min(...ratio)), hi=ratio.indexOf(Math.max(...ratio));
    const mhz=j=>(hz[j]/1e6).toFixed(2)+' MHz';
    el('result').textContent='68~84 MHz에서 ②÷①의 최저점은 '+mhz(lo)+', 최고점은 '+mhz(hi)+
      '다. 두 점의 높이 차이는 '+(ratio[hi]-ratio[lo]).toFixed(3)+' dB다.';
    document.querySelectorAll('[data-oct]').forEach(btn=>btn.setAttribute('aria-pressed',i===(btn.dataset.oct==='a'?a:b)));
    plot(el('original'),[[through,0],[transfer,1]],i);
    plot(el('quotient'),[[ratio,2]],i);
  }

  document.querySelectorAll('[data-oct]').forEach(btn=>btn.onclick=()=>{
    cursor.value=btn.dataset.oct==='a'?a:b;
    render();
  });
  cursor.oninput=render;
  thr.onchange=tr.onchange=render;
  new ResizeObserver(render).observe(document.querySelector('.oct-panel'));
  render();
})();

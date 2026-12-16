'use strict';
(() => {
  const {traces, startHz, stepHz} = window.BRJ2_SWEEPS;
  const $ = id => document.getElementById(id);
  const cases = {
    solder: {
      rows: [['D_01','재납땜 전 1차'],['D_02','재납땜 전 2차'],['D_03','재납땜 전 3차'],['D_04','재납땜 후']],
      initial: 3, baseline: 2, scale: 35,
      note: '재납땜 전에는 세 번 모두 손실이 30 dB를 넘었습니다. 두 보드 중 어느 쪽의 어떤 접점을 고쳤는지는 기록에 없습니다.'
    },
    cable: {
      rows: [['A_03','랜선 1'],['A_04','교체한 랜선'],['A_05','교체 후 재측정'],['A_06','랜선 1 복귀'],['A_07','체결 의심'],['A_09','랜선 1 재연결']],
      initial: 1, baseline: 0, scale: 50,
      note: '원래 랜선으로 돌아오자 손실이 1 dB대로 줄었습니다. 단자도 다시 꽂아 랜선만의 영향은 알 수 없습니다. 46.300 dB가 나온 회차는 체결 상태가 의심됩니다.'
    },
    pairs: {
      rows: [['B_01','B쌍 · J3'],['C_01','C쌍 · J4']],
      initial: 0, baseline: 1, scale: 2,
      note: '재납땜 전에도 랜선 1의 B쌍과 C쌍은 모두 100 MHz에서 손실이 1.4 dB 안팎이었습니다.'
    },
    fext: {
      rows: [['FEXT_D_C_01','D → C']],
      initial: 0, scale: 50,
      note: 'D쌍에 넣은 신호가 반대편 C쌍에 얼마나 새는지 봤습니다. 감쇠량이 클수록 덜 샙니다. 보드와 계측기 자체의 누설도 포함됩니다.'
    }
  };
  const controls = [...document.querySelectorAll('[data-case]')];
  let mode, active;
  const tone = i => i === active ? 'var(--sc-accent)' : i === reference() ? '#b9571f' : '#9caeb6';
  const reference = () => {
    const {initial, baseline} = cases[mode];
    return active === baseline ? initial : baseline;
  };

  function plot(){
    const svg = $('plot');
    const w = svg.clientWidth, h = svg.clientHeight;
    if (!w) return;
    const {rows} = cases[mode];
    const series = [active, reference()].filter(i => i !== undefined);
    const step = Math.max(...series.map(i => Math.max(...traces[rows[i][0]].loss))) / 4;
    const tick = [0.5,1,2,5,10,15,20,25].find(t => t >= step);
    const x = mhz => 35 + (w - 53) * (mhz - 1) / 199;
    const y = db => h - 32 - (h - 58) * db / (4 * tick);
    const ink = 'var(--sc-muted)';
    const label = (tx,ty,t,anchor = 'middle',fill = ink) =>
      `<text x="${tx}" y="${ty}" fill="${fill}" text-anchor="${anchor}" font-size="12">${t}</text>`;
    let lines = label(6,13,'dB','start') + label(w-1,13,'MHz','end');
    for(let i=0; i<=4; i++){
      const row = y(i*tick);
      lines += `<path d="M35,${row}H${w-18}" stroke="var(--sc-line)"/>` + label(27,row+4,i*tick,'end');
    }
    for(const f of [1,50,100,150,200]) lines += label(x(f),h-10,f,'middle',f===100 ? 'var(--sc-accent)' : ink);
    lines += `<path d="M${x(100)},19V${h-32}" stroke="var(--sc-phy)" stroke-dasharray="3 3"/>`;
    $('legend').innerHTML = series.map(i => `<span style="--tone:${tone(i)}">${rows[i][1]}</span>`).join('');
    svg.setAttribute('aria-label', '1~200 MHz의 ' + $('metric').textContent.split(' · ')[1] + ' 그래프. ' +
      series.map(i => rows[i][1] + ' 100 MHz에서 ' + traces[rows[i][0]].at100.toFixed(3) + ' dB').join(', '));
    for(const i of series.reverse()){
      const {loss,at100} = traces[rows[i][0]];
      const points = loss.map((v,j) => x((startHz+j*stepHz)/1e6).toFixed(2)+','+y(v).toFixed(2)).join(' ');
      lines += `<polyline fill="none" stroke="${tone(i)}" stroke-width="2" ${i===active ? '' : 'stroke-dasharray="6 4"'} points="${points}"/>
        <circle cx="${x(100)}" cy="${y(at100)}" r="4" fill="${tone(i)}" stroke="white"/>`;
    }
    svg.innerHTML = lines;
  }

  function select(i){
    active = i;
    const {rows} = cases[mode];
    const pair = {A:'J2',B:'J3',C:'J4',D:'J5'};
    const input = mode === 'fext' ? 'D' : rows[i][0][0];
    const output = mode === 'fext' ? 'C' : input;
    $('path').innerHTML = `<b>P1 <em>보드 1 · ${pair[input]}</em></b><span>랜선 ${input===output ? input+'쌍' : 'D → C'}</span><b><em>보드 2 · ${pair[output]}</em> P2</b>`;
    [...$('runs').children].forEach((btn,j) => {
      btn.setAttribute('aria-pressed', j === i);
      btn.style.setProperty('--tone',tone(j));
    });
    plot();
  }
  function render(){
    mode = controls.find(btn => btn.dataset.case === location.hash.slice(1))?.dataset.case || 'solder';
    const {rows,initial,scale,note} = cases[mode];
    controls.forEach(btn => btn.setAttribute('aria-pressed',btn.dataset.case === mode));
    $('metric').textContent = '100 MHz · ' + (mode === 'fext' ? '쌍 간 감쇠량' : '전달 손실') + ' (dB)';
    $('scale').textContent = `막대 범위 0~${scale} dB · S21이 −1 dB이면 1 dB로 표시`;
    $('result').textContent = note;
    $('runs').replaceChildren(...rows.map(([key,label],i) => {
      const db = traces[key].at100;
      const btn = document.createElement('button');
      btn.innerHTML = `<span>${label}</span><i style="--value:${100*db/scale}%"></i><b>${db.toFixed(3)}</b>`;
      btn.addEventListener('click', () => select(i));
      return btn;
    }));
    select(initial);
  }
  controls.forEach(btn => btn.addEventListener('click', () => {location.hash = btn.dataset.case;}));
  window.addEventListener('hashchange',render);
  render();
  new ResizeObserver(plot).observe($('plot'));
})();

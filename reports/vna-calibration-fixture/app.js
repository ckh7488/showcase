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

  // 1. Real A03 PCB viewer
  const palette = { SIG: 'var(--sc-tx)', GND: 'var(--sc-ground)' };
  const boardState = { layer: 'F.Cu', net: 'all', zoom: false };

  function renderBoard() {
    const d = window.A03_BOARD, s = $('#board');
    if (!d) { $('#board-status').textContent = 'PCB 데이터를 읽지 못했습니다.'; return; }
    s.replaceChildren(
      svgEl('title', { id: 'board-title' }, 'A03 실제 PCB와 전류 경로'),
      svgEl('desc', { id: 'board-desc' }, '중앙 SIG와 창 바깥 GND 동박.')
    );
    s.setAttribute('viewBox', boardState.zoom ? '46 25 53 43' : '-6 -5 156 104');
    const opacity = net => boardState.net === 'all' || boardState.net === net ? 1 : .1;
    s.append(svgEl('path', {
      d: d.boardOutlinePath, 'fill-rule': 'evenodd', fill: 'var(--sc-phy)',
      'fill-opacity': .27, stroke: 'var(--sc-stage-ink)', 'stroke-width': .35
    }));
    for (const z of d.zones.filter(z => z.layer === boardState.layer)) {
      const path = 'M ' + z.points.map(p => p.join(' ')).join(' L ') + ' Z';
      s.append(svgEl('path', {
        d: path, 'fill-rule': z.fillRule || 'evenodd', fill: palette[z.net],
        opacity: opacity(z.net) * .8, 'data-zone-net': z.net
      }));
    }
    for (const v of [...d.vias, ...d.pads]) {
      const g = svgEl('g', { opacity: v.net ? opacity(v.net) : 1 });
      const size = Array.isArray(v.size) ? v.size[0] : v.size;
      if (v.type !== 'np_thru_hole') {
        g.append(svgEl('circle', {
          cx: v.xy[0], cy: v.xy[1], r: size / 2,
          fill: palette[v.net] || 'var(--sc-stage-ink)',
          stroke: 'var(--sc-stage-ink)', 'stroke-width': .12
        }));
      }
      g.append(svgEl('circle', {
        cx: v.xy[0], cy: v.xy[1], r: v.drill / 2,
        fill: 'var(--sc-stage)', stroke: 'var(--sc-stage-ink)', 'stroke-width': .12
      }));
      if (v.ref) g.append(svgEl('title', {}, `${v.ref} ${v.pin || ''} · ${v.net || '고정 홀'} · Ø${v.drill} mm`));
      s.append(g);
    }
    const labels = boardState.zoom
      ? [[72, 29, '중앙 SIG'], [54, 58, '창'], [89, 58, '창']]
      : [[84, 13, 'J1 · IN'], [90, 82, 'J2 · OUT'], [10, 46, 'GND'], [132, 46, 'GND'], [45, 49, '창'], [100, 49, '창']];
    labels.forEach(([x, y, t]) => s.append(svgEl('text', {
      x, y, fill: 'var(--sc-stage-ink)', 'font-family': 'var(--sc-font)',
      'font-size': boardState.zoom ? 2.4 : 3.2, 'text-anchor': 'middle', 'font-weight': 650
    }, t)));
    const core = svgEl('g', { 'aria-label': '설명용 코어 위치 표시' });
    core.append(svgEl('rect', {
      x: 54, y: 39.5, width: 36, height: 13.7, rx: 2, fill: 'none',
      stroke: 'var(--sc-stage-ink)', 'stroke-dasharray': '1.8 1.4', 'stroke-width': .55
    }));
    core.append(svgEl('text', {
      x: 72, y: boardState.zoom ? 64 : 61, fill: 'var(--sc-stage-ink)',
      'font-family': 'var(--sc-font)', 'font-size': boardState.zoom ? 2.3 : 3, 'text-anchor': 'middle'
    }, '점선: 코어 위치'));
    s.append(core);
    const dir = svgEl('g', { opacity: opacity('SIG'), fill: palette.SIG });
    dir.append(svgEl('path', { d: 'M 70.7 33 L 73.3 33 L 72 36 Z' }));
    s.append(dir);

    const netText = {
      all: '중앙 SIG + 바깥 GND',
      SIG: 'SIG 강조 (코어 내부 통과)',
      GND: 'GND 강조 (창 바깥 귀환)'
    };
    $('#board-status').textContent = `${boardState.layer === 'F.Cu' ? '앞면' : '뒷면 (앞면 투시)'} · ${netText[boardState.net]}`;
    setPressed('[data-layer]', boardState.layer, 'layer');
    setPressed('[data-net]', boardState.net, 'net');
    $('#zoom-board').setAttribute('aria-pressed', String(boardState.zoom));
  }

  $$('[data-layer]').forEach(b => b.addEventListener('click', () => { boardState.layer = b.dataset.layer; renderBoard(); }));
  $$('[data-net]').forEach(b => b.addEventListener('click', () => { boardState.net = b.dataset.net; renderBoard(); }));
  $('#zoom-board').addEventListener('click', () => { boardState.zoom = !boardState.zoom; renderBoard(); });
  $('#reset-board').addEventListener('click', () => { Object.assign(boardState, { layer: 'F.Cu', net: 'all', zoom: false }); renderBoard(); });

  // 2. Empty Fixture Sim -> Real Explorer (1-150 / 1-500 MHz)
  const state = { param: 's21_db', band: 150, freq: 100, showVertical: false };
  const paramMeta = {
    s21_db: {
      raKey: 'ra_s21_db', vtKey: 'vt_s21_db', unit: 'dB', digits: 3,
      heading: '빈 지그 전달 크기 |S21|',
      desc: '지그 양끝을 통과하는 신호 감쇠입니다. 1–150 MHz에서 실측과 openEMS 직각 SMA 모델의 차이는 최대 0.13 dB에 그칩니다.',
      statusTitle: '실측 대조 상태',
      statusText: '1–150 MHz 실측(fixture_through_empty.s2p) 반영 완료 · 150–500 MHz 재측정 예정',
      limits150: [-0.4, 0.1], ticks150: [-0.4, -0.3, -0.2, -0.1, 0, 0.1],
      limits500: [-7, 0], ticks500: [-6, -4, -2, 0]
    },
    s11_db: {
      raKey: 'ra_s11_db', vtKey: 'vt_s11_db', unit: 'dB', digits: 2,
      heading: '입구 반사 크기 |S11|',
      desc: '중앙 브리지에서 GND가 멀어지며 생기는 임피던스 불연속으로 주파수가 오를수록 반사가 커집니다(100 MHz −18.3 dB → 500 MHz −1.3 dB).',
      statusTitle: '재측정 비교 항목',
      statusText: '현재 openEMS 기준선 표시 중 · 풀 2포트 .s2p 재측정 시 S11/S22 실측 겹쳐 보기 추가 예정',
      limits150: [-45, -10], ticks150: [-40, -30, -20, -10],
      limits500: [-45, 0], ticks500: [-40, -30, -20, -10, 0]
    },
    s21_deg: {
      raKey: 'ra_s21_deg', vtKey: 'vt_s21_deg', unit: '°', digits: 1,
      heading: '전달 위상 ∠S21 (언랩)',
      desc: '지그와 양끝 SMA의 전기적 길이를 보여줍니다. 직각 SMA가 수직 SMA보다 경로가 길어 150 MHz에서 약 −4.1°, 500 MHz에서 약 −14.2° 더 지연됩니다.',
      statusTitle: '위상 차이 메모',
      statusText: '기존 1–150 MHz 대조에서 위상 차이는 어댑터·기준면 포함 최대 약 14°였습니다. 재측정 시 기준면과 함께 분리 비교 예정.',
      limits150: [-65, 0], ticks150: [-60, -45, -30, -15, 0],
      limits500: [-200, 0], ticks500: [-180, -120, -60, 0]
    },
    k_db: {
      raKey: 'ra_k_db', vtKey: 'vt_k_db', unit: 'dB', digits: 3,
      heading: '전류 환산비 K = Icore / Iout',
      desc: '지그 출구 전류 대비 코어 중앙 위치 전류의 비입니다. 150 MHz 이하에서는 약 0.21 dB 이내이며, 500 MHz에서 약 1.60 dB까지 커집니다.',
      statusTitle: '시뮬레이션 전용 파생항',
      statusText: 'K는 포트 전류와 중앙 도체 전류의 비로 openEMS에서 직접 추출한 보정 기준량(잔여 오차 아님)입니다.',
      limits150: [-0.05, 0.3], ticks150: [0, 0.1, 0.2, 0.3],
      limits500: [0, 2.0], ticks500: [0, 0.5, 1.0, 1.5, 2.0]
    }
  };

  const fmtVal = (v, digits) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(digits);
  const nearestIdx = (arr, target) => {
    let best = 0, dist = Infinity;
    for (let i = 0; i < arr.length; i++) {
      const d = Math.abs(arr[i] - target);
      if (d < dist) { dist = d; best = i; }
    }
    return best;
  };

  function renderS2R() {
    const data = window.A03_SIM_CURVES;
    if (!data) return;
    const meta = paramMeta[state.param];
    const ems = data.openems;
    const meas = data.measured_empty;
    const hasMeas = state.param === 's21_db' && Array.isArray(meas.s21_db);

    // Ensure selected anchor fits current band
    if (state.band === 150 && state.freq > 150) state.freq = 150;

    setPressed('[data-param]', state.param, 'param');
    setPressed('[data-band]', state.band, 'band');
    setPressed('[data-freq]', state.freq, 'freq');
    $$('[data-freq]').forEach(b => {
      const f = Number(b.dataset.freq);
      b.disabled = state.band === 150 && f > 150;
      b.style.opacity = b.disabled ? '.4' : '1';
    });

    // Metric cards at selected anchor frequency
    const idx = nearestIdx(ems.f_mhz, state.freq);
    const raVal = ems[meta.raKey][idx];
    const vtVal = ems[meta.vtKey][idx];
    const anchorMeas = hasMeas ? meas.anchors.find(a => a.f_mhz === state.freq) : null;

    const cards = $('#s2r-metrics');
    cards.replaceChildren();
    const cardRows = [
      ['openEMS · 직각 SMA', `${fmtVal(raVal, meta.digits)} ${meta.unit}`, `${state.freq} MHz · PEC/무손실`]
    ];
    if (anchorMeas) {
      const diff = Math.abs(anchorMeas.meas_s21 - raVal);
      cardRows.unshift(['실측 · 빈 A03 지그', `${fmtVal(anchorMeas.meas_s21, 3)} dB`, `${state.freq} MHz · LibreVNA`]);
      cardRows.push(['Sim→Real 차이 |Δ|', `${diff.toFixed(3)} dB`, state.freq === 150 ? '1–150 MHz 최대 차' : '실물 손실·어댑터 포함']);
    } else {
      const smaDiff = raVal - vtVal;
      cardRows.push(['실측 · 빈 A03 지그', '재측정 예정', state.param === 'k_db' ? '직접 측정 불가 (EM 파생)' : '1–500 MHz 풀 .s2p 대기']);
      cardRows.push(['직각 − 수직 SMA (openEMS)', `${smaDiff >= 0 ? '+' : '−'}${Math.abs(smaDiff).toFixed(meta.digits)} ${meta.unit}`, `${state.freq} MHz · 커넥터 형상 차`]);
    }
    for (const [lbl, val, sub] of cardRows) {
      const c = document.createElement('div'); c.className = 'metric';
      const s = document.createElement('small'); s.textContent = lbl;
      const b = document.createElement('b'); b.textContent = val;
      const sp = document.createElement('span'); sp.textContent = sub;
      c.append(s, b, sp); cards.append(c);
    }

    // Legend
    const legend = $('#s2r-legend');
    legend.replaceChildren();
    const addLeg = (cls, text) => {
      const sp = document.createElement('span');
      const i = document.createElement('i'); i.className = `line-swatch ${cls}`;
      sp.append(i, document.createTextNode(text));
      legend.append(sp);
    };
    if (hasMeas) addLeg('', '실측 · 빈 A03 |S21| (1–150 MHz)');
    addLeg('sim', 'openEMS · 직각 SMA');
    if (state.showVertical) addLeg('vt', 'openEMS · 수직 SMA');

    // Aside text
    $('#param-heading').textContent = meta.heading;
    $('#param-desc').textContent = meta.desc;
    const stBox = $('#param-status');
    stBox.replaceChildren();
    const stb = document.createElement('b'); stb.textContent = meta.statusTitle;
    stBox.append(stb, document.createTextNode(meta.statusText));

    // Plot SVG
    const plot = $('#s2r-plot');
    const maxF = state.band;
    const limits = maxF === 150 ? meta.limits150 : meta.limits500;
    const ticks = maxF === 150 ? meta.ticks150 : meta.ticks500;
    const fTicks = maxF === 150 ? [1, 30, 60, 90, 120, 150] : [1, 100, 200, 300, 400, 500];

    plot.replaceChildren(svgEl('title', {}, `${meta.heading} (1–${maxF} MHz)`));
    const top = 26, bottom = 228, left = 64, right = 652;
    const x = f => left + (f - 1) / (maxF - 1) * (right - left);
    const y = v => bottom - (v - limits[0]) / (limits[1] - limits[0]) * (bottom - top);

    for (const t of ticks) {
      const yt = y(t);
      plot.append(svgEl('line', {
        x1: left, y1: yt, x2: right, y2: yt,
        stroke: t === 0 ? 'var(--sc-muted)' : 'var(--sc-line)',
        'stroke-opacity': t === 0 ? .5 : 1
      }));
      const lbl = t === 0 ? '0' : (t < 0 ? `−${Math.abs(t)}` : String(t));
      plot.append(svgEl('text', { x: 54, y: yt + 4, 'text-anchor': 'end' }, lbl));
    }
    plot.append(svgEl('text', { x: 18, y: 16 }, meta.unit));

    for (const ft of fTicks) {
      const xf = x(ft);
      plot.append(svgEl('line', { x1: xf, y1: top, x2: xf, y2: bottom, stroke: 'var(--sc-line)' }));
      plot.append(svgEl('text', { x: xf, y: 252, 'text-anchor': 'middle' }, String(ft)));
    }
    plot.append(svgEl('text', { x: 696, y: 252, 'text-anchor': 'end' }, 'MHz'));

    // Selected frequency guide
    const xs = x(state.freq);
    plot.append(svgEl('line', { x1: xs, y1: top, x2: xs, y2: bottom, stroke: 'var(--sc-accent)', 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }));

    // Filter points within current band & clip safely
    const clampY = v => Math.max(top, Math.min(bottom, y(v)));
    const makePts = (fArr, vArr) => {
      const out = [];
      for (let i = 0; i < fArr.length; i++) {
        if (fArr[i] <= maxF + 0.5) out.push(`${x(fArr[i]).toFixed(1)},${clampY(vArr[i]).toFixed(1)}`);
      }
      return out.join(' ');
    };

    if (state.showVertical) {
      plot.append(svgEl('polyline', {
        points: makePts(ems.f_mhz, ems[meta.vtKey]),
        fill: 'none', stroke: 'var(--sc-phy)', 'stroke-width': 2.2, 'stroke-dasharray': '2 4'
      }));
    }
    plot.append(svgEl('polyline', {
      points: makePts(ems.f_mhz, ems[meta.raKey]),
      fill: 'none', stroke: 'var(--sc-focus)', 'stroke-width': 2.5, 'stroke-dasharray': '6 4'
    }));
    if (hasMeas) {
      const mPts = meas.s21_db
        .filter(([f]) => f <= maxF + 0.5)
        .map(([f, v]) => `${x(f).toFixed(1)},${clampY(v).toFixed(1)}`)
        .join(' ');
      plot.append(svgEl('polyline', {
        points: mPts, fill: 'none', stroke: 'var(--sc-accent)', 'stroke-width': 2.6, 'stroke-linejoin': 'round'
      }));
    }

    // Clickable anchor dots
    const anchorFreqs = maxF === 150 ? [30, 60, 100, 150] : [30, 100, 150, 300, 500];
    anchorFreqs.forEach(f => {
      const i = nearestIdx(ems.f_mhz, f);
      const xf = x(f), sel = f === state.freq;
      const g = svgEl('g', { class: 'plot-col', role: 'button', tabindex: '0', 'aria-label': `${f} MHz 선택` });
      g.append(svgEl('rect', { x: xf - 20, y: top, width: 40, height: bottom - top, fill: 'transparent' }));
      g.append(svgEl('circle', {
        cx: xf, cy: clampY(ems[meta.raKey][i]), r: sel ? 5 : 3.5,
        fill: 'var(--sc-surface)', stroke: 'var(--sc-focus)', 'stroke-width': 2
      }));
      const am = hasMeas ? meas.anchors.find(a => a.f_mhz === f) : null;
      if (am) {
        g.append(svgEl('circle', {
          cx: xf, cy: clampY(am.meas_s21), r: sel ? 5.5 : 3.5,
          fill: sel ? 'var(--sc-accent)' : 'var(--sc-surface)', stroke: 'var(--sc-accent)', 'stroke-width': 2
        }));
      }
      if (sel) {
        plot.append(svgEl('text', { x: xf, y: top - 7, 'text-anchor': 'middle', class: 'plot-selected' }, `${f} MHz`));
      }
      const pick = () => { state.freq = f; renderS2R(); };
      g.addEventListener('click', pick);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      plot.append(g);
    });

    $('#s2r-caption').textContent = hasMeas
      ? `실측은 A03 SMA R2(Samtec 직각 SMA) 빈 지그의 1–150 MHz |S21|이며, openEMS는 PEC/무손실 도면 근사 모델입니다.`
      : `현재 1–${maxF} MHz openEMS 기준선을 표시합니다. 빈 지그 풀 2포트(.s2p) 재측정 후 실측 곡선을 같은 축에 겹쳐 표시합니다.`;
  }

  $$('[data-param]').forEach(b => b.addEventListener('click', () => { state.param = b.dataset.param; renderS2R(); }));
  $$('[data-band]').forEach(b => b.addEventListener('click', () => { state.band = Number(b.dataset.band); renderS2R(); }));
  $$('[data-freq]').forEach(b => b.addEventListener('click', () => { state.freq = Number(b.dataset.freq); renderS2R(); }));
  $('#show-vertical').addEventListener('change', e => { state.showVertical = e.target.checked; renderS2R(); });

  renderBoard();
  renderS2R();
})();

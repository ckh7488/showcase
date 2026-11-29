'use strict';

(function () {
  // ---------- Theme & Canvas Helpers ----------
  function getTheme() {
    const s = getComputedStyle(document.documentElement);
    const v = (name, fallback) => s.getPropertyValue(name).trim() || fallback;
    return {
      page: v('--sc-page', '#f4f6f7'),
      surface: v('--sc-surface', '#ffffff'),
      ink: v('--sc-ink', '#172e33'),
      muted: v('--sc-muted', '#5f737b'),
      line: v('--sc-line', '#d9e1e4'),
      accent: v('--sc-accent', '#197d71'),
      accentSoft: v('--sc-accent-soft', '#eaf4f1'),
      focus: v('--sc-focus', '#cf752d'),
      phy: v('--sc-phy', '#577c96'),
      error: '#b43d2c',
      font: v('--sc-font', 'sans-serif'),
    };
  }

  function setupCanvas(canvas, heightPx) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(240, Math.round(rect.width || (canvas.parentElement ? canvas.parentElement.clientWidth - 28 : 480)));
    const dpr = window.devicePixelRatio || 1;
    canvas.style.height = heightPx + 'px';
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(heightPx * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: width, h: heightPx };
  }

  // ==================== 01. WINDOW AVERAGE ====================
  const S1_X = [13, 8, 15, 10, 17, 12, 19, 14, 21, 16, 23, 18];
  const S1_TRUE = S1_X.map((_, i) => 10 + i);
  const s1State = { m: 3, t: 5 };

  function s1Bounds() {
    return {
      minT: s1State.m - 1,
      maxT: S1_X.length - 1,
    };
  }

  function drawWindow() {
    const { minT, maxT } = s1Bounds();
    if (s1State.t < minT) s1State.t = minT;
    if (s1State.t > maxT) s1State.t = maxT;

    const slider = document.getElementById('s1-t-slider');
    slider.min = String(minT);
    slider.max = String(maxT);
    slider.value = String(s1State.t);

    document.getElementById('s1-m3').setAttribute('aria-pressed', String(s1State.m === 3));
    document.getElementById('s1-m5').setAttribute('aria-pressed', String(s1State.m === 5));
    document.getElementById('s1-prev').disabled = s1State.t <= minT;
    document.getElementById('s1-next').disabled = s1State.t >= maxT;
    document.getElementById('s1-t-label').textContent = `현재 시점 t = ${s1State.t}`;

    const wStart = s1State.t - s1State.m + 1;
    const wEnd = s1State.t;

    const strip = document.getElementById('s1-array-strip');
    strip.innerHTML = '';
    for (let i = 0; i < S1_X.length; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const inWin = i >= wStart && i <= wEnd;
      const isCur = i === s1State.t;
      const valid = i >= minT && i <= maxT;
      let cls = 'array-cell';
      if (isCur) cls += ' is-current';
      else if (inWin) cls += ' in-causal';
      btn.className = cls;
      btn.disabled = !valid;
      btn.setAttribute('aria-label', `시점 t=${i}, 입력값 ${S1_X[i]}`);
      btn.innerHTML = `<span class="cell-idx">x[${i}]</span><span class="cell-val">${S1_X[i]}</span>`;
      if (valid) {
        btn.addEventListener('click', () => {
          s1State.t = i;
          drawWindow();
        });
      }
      strip.appendChild(btn);
    }

    const slice = S1_X.slice(wStart, wEnd + 1);
    const avg = slice.reduce((acc, val) => acc + val, 0) / s1State.m;

    document.getElementById('s1-formula').textContent =
      `y[${s1State.t}] = (${slice.join(' + ')}) ÷ ${s1State.m} = ${avg.toFixed(1)}`;
    document.getElementById('s1-true-pill').textContent =
      `진짜 추세 ${S1_TRUE[s1State.t].toFixed(1)}`;
    document.getElementById('s1-out-pill').textContent =
      `평균 출력 ${avg.toFixed(1)}`;

    const c = getTheme();
    const { ctx, w, h } = setupCanvas(document.getElementById('s1-canvas'), 220);
    ctx.clearRect(0, 0, w, h);

    const pad = { l: 38, r: 16, t: 18, b: 28 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const xMap = (i) => pad.l + (i / (S1_X.length - 1)) * pw;
    const yMap = (val) => pad.t + ((26 - val) / 20) * ph;

    // Horizontal grid lines
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    [10, 17, 24].forEach((val) => {
      const y = yMap(val);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
    });

    // Shaded active window
    ctx.save();
    ctx.fillStyle = c.focus;
    ctx.globalAlpha = 0.12;
    const rx0 = xMap(wStart) - 6;
    const rx1 = xMap(wEnd) + 6;
    ctx.fillRect(rx0, pad.t, rx1 - rx0, ph);
    ctx.restore();

    // True trend (dashed accent)
    ctx.save();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    S1_TRUE.forEach((val, i) => {
      if (i === 0) ctx.moveTo(xMap(i), yMap(val));
      else ctx.lineTo(xMap(i), yMap(val));
    });
    ctx.stroke();
    ctx.restore();

    // Raw x[i]
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    S1_X.forEach((val, i) => {
      if (i === 0) ctx.moveTo(xMap(i), yMap(val));
      else ctx.lineTo(xMap(i), yMap(val));
    });
    ctx.stroke();

    S1_X.forEach((val, i) => {
      const inWin = i >= wStart && i <= wEnd;
      ctx.fillStyle = inWin ? c.focus : c.muted;
      ctx.beginPath();
      ctx.arc(xMap(i), yMap(val), inWin ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Filtered y[i] up to t
    ctx.strokeStyle = c.focus;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    let started = false;
    for (let i = minT; i <= s1State.t; i++) {
      let sum = 0;
      const ws = i - s1State.m + 1;
      for (let k = 0; k < s1State.m; k++) sum += S1_X[ws + k];
      const yv = sum / s1State.m;
      if (!started) {
        ctx.moveTo(xMap(i), yMap(yv));
        started = true;
      } else {
        ctx.lineTo(xMap(i), yMap(yv));
      }
    }
    ctx.stroke();

    // Active output dot
    ctx.fillStyle = c.focus;
    ctx.beginPath();
    ctx.arc(xMap(s1State.t), yMap(avg), 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Axis labels
    ctx.fillStyle = c.muted;
    ctx.font = '12px ' + c.font;
    const step = w < 380 ? 3 : 2;
    for (let i = 0; i < S1_X.length; i += step) {
      ctx.fillText(`t=${i}`, Math.max(pad.l, Math.min(w - pad.r - 24, xMap(i) - 10)), h - 7);
    }
    ctx.fillText('24', 8, yMap(24) + 4);
    ctx.fillText('17', 8, yMap(17) + 4);
    ctx.fillText('10', 8, yMap(10) + 4);
  }

  // ==================== 02. LATENCY TRADEOFF ====================
  const s2tState = { centered: false, m: 3, fs: 100 };

  function drawTradeoff() {
    const { centered, m, fs } = s2tState;
    const dtMs = 1000 / fs;
    const half = (m - 1) / 2;
    const lagSteps = centered ? 0 : half;
    const lagMs = lagSteps * dtMs;
    const ratio = 1 / Math.sqrt(m);
    const noisePct = (ratio * 100).toFixed(1);

    document.getElementById('s2t-mode-causal').setAttribute('aria-pressed', String(!centered));
    document.getElementById('s2t-mode-centered').setAttribute('aria-pressed', String(centered));
    document.querySelectorAll('.s2t-m-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.m) === m));
    });
    document.querySelectorAll('.s2t-fs-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.fs) === fs));
    });

    const lagKpi = document.getElementById('s2t-kpi-lag');
    lagKpi.className = centered ? 'kpi kpi-accent' : 'kpi kpi-focus';
    document.getElementById('s2t-lag-val').textContent = `${lagSteps} 스텝 (${lagMs} ms)`;
    document.getElementById('s2t-noise-val').textContent = `${noisePct}% (${ratio.toFixed(2)}배)`;
    document.getElementById('s2t-future-val').textContent = centered
      ? `+${half}개 필요 (오프라인)`
      : '불가 (실시간)';

    const c = getTheme();

    // --- Canvas A: Window Balance & Center of Mass ---
    const { ctx: ctxB, w: wb, h: hb } = setupCanvas(document.getElementById('s2t-canvas-balance'), 210);
    ctxB.clearRect(0, 0, wb, hb);

    const padB = { l: 14, r: 14, t: 28, b: 36 };
    const pwb = wb - padB.l - padB.r;
    // Slots from offset -8 to +4 (13 slots total)
    const minOff = -8;
    const maxOff = 4;
    const totalSlots = maxOff - minOff + 1;
    const cellW = pwb / totalSlots;
    const slotX = (off) => padB.l + (off - minOff) * cellW;
    const slotCenter = (off) => slotX(off) + cellW * 0.5;

    // Future shaded region (off >= +1)
    const futX = slotX(1);
    ctxB.save();
    ctxB.fillStyle = centered ? c.accentSoft : '#f1ece7';
    ctxB.fillRect(futX, padB.t - 6, wb - padB.r - futX, hb - padB.t - padB.b + 12);
    ctxB.restore();

    ctxB.fillStyle = centered ? c.accent : c.muted;
    ctxB.font = '11px ' + c.font;
    ctxB.fillText(centered ? '미래 (오프라인)' : '미래 (관측 불가)', futX + 4, padB.t - 10);
    ctxB.fillStyle = c.muted;
    ctxB.fillText('과거', padB.l + 2, padB.t - 10);

    // Active window range
    const wStart = centered ? -half : -(m - 1);
    const wEnd = centered ? half : 0;
    const comOff = centered ? 0 : -half;
    const activeCol = centered ? c.accent : c.focus;

    const barY = 74;
    const barH = 38;

    for (let off = minOff; off <= maxOff; off++) {
      const x = slotX(off) + 2;
      const cw = Math.max(cellW - 4, 8);
      const inWin = off >= wStart && off <= wEnd;
      const isNow = off === 0;

      ctxB.fillStyle = isNow
        ? c.accent
        : inWin
          ? (centered ? c.accentSoft : '#fdf4eb')
          : c.page;
      ctxB.strokeStyle = isNow ? c.accent : inWin ? activeCol : c.line;
      ctxB.lineWidth = inWin || isNow ? 1.8 : 1;
      ctxB.fillRect(x, barY, cw, barH);
      ctxB.strokeRect(x, barY, cw, barH);

      // Slot label inside/below
      ctxB.fillStyle = isNow ? '#ffffff' : inWin ? c.ink : c.muted;
      ctxB.font = (isNow ? 'bold ' : '') + '11px ' + c.font;
      const lbl = off === 0 ? 't' : (off > 0 ? `+${off}` : String(off));
      const tw = ctxB.measureText(lbl).width;
      ctxB.fillText(lbl, x + (cw - tw) / 2, barY + 23);
    }

    // Vertical reference line at current t (off = 0)
    const nowCx = slotCenter(0);
    ctxB.save();
    ctxB.strokeStyle = c.accent;
    ctxB.lineWidth = 1.4;
    ctxB.setLineDash([3, 3]);
    ctxB.beginPath();
    ctxB.moveTo(nowCx, padB.t - 4);
    ctxB.lineTo(nowCx, barY);
    ctxB.stroke();
    ctxB.restore();

    // Center-of-mass triangle below bar
    const comCx = slotCenter(comOff);
    const triTop = barY + barH + 8;
    ctxB.fillStyle = activeCol;
    ctxB.beginPath();
    ctxB.moveTo(comCx, triTop);
    ctxB.lineTo(comCx - 7, triTop + 12);
    ctxB.lineTo(comCx + 7, triTop + 12);
    ctxB.closePath();
    ctxB.fill();

    // Lag arrow between t and center of mass
    if (!centered && lagSteps > 0) {
      const arrowY = triTop + 26;
      ctxB.strokeStyle = c.focus;
      ctxB.lineWidth = 2;
      ctxB.beginPath();
      ctxB.moveTo(nowCx, arrowY);
      ctxB.lineTo(comCx + 6, arrowY);
      ctxB.stroke();

      ctxB.fillStyle = c.focus;
      ctxB.beginPath();
      ctxB.moveTo(comCx, arrowY);
      ctxB.lineTo(comCx + 7, arrowY - 4);
      ctxB.lineTo(comCx + 7, arrowY + 4);
      ctxB.closePath();
      ctxB.fill();

      ctxB.font = 'bold 12px ' + c.font;
      const txt = `무게중심: 과거 ${lagSteps}스텝 (${lagMs} ms) 지연`;
      const tw = ctxB.measureText(txt).width;
      const midX = Math.max(padB.l + 2, Math.min(wb - padB.r - tw, (comCx + nowCx) / 2 - tw / 2));
      ctxB.fillText(txt, midX, arrowY + 18);
    } else {
      ctxB.fillStyle = c.accent;
      ctxB.font = 'bold 12px ' + c.font;
      const txt = '무게중심 = 현재 t (지연 0 ms)';
      const tw = ctxB.measureText(txt).width;
      const tx = Math.max(padB.l + 2, Math.min(wb - padB.r - tw, comCx - tw / 2));
      ctxB.fillText(txt, tx, triTop + 28);
    }

    // --- Canvas B: Noise vs Lag Tradeoff Curve (M = 1..11) ---
    const { ctx: ctxT, w: wt, h: ht } = setupCanvas(document.getElementById('s2t-canvas-tradeoff'), 210);
    ctxT.clearRect(0, 0, wt, ht);

    const padT = { l: 42, r: 48, t: 22, b: 28 };
    const pwt = wt - padT.l - padT.r;
    const pht = ht - padT.t - padT.b;
    const mVals = [1, 3, 5, 7, 9, 11];
    const tx = (mv) => padT.l + ((mv - 1) / 10) * pwt;
    const tyNoise = (pct) => padT.t + (1 - pct / 100) * pht;
    const tyLag = (st) => padT.t + (1 - st / 5) * pht;

    // Grid
    ctxT.strokeStyle = c.line;
    ctxT.lineWidth = 1;
    [0, 50, 100].forEach((p) => {
      const y = tyNoise(p);
      ctxT.beginPath();
      ctxT.moveTo(padT.l, y);
      ctxT.lineTo(wt - padT.r, y);
      ctxT.stroke();
    });

    // Noise reduction curve 1/sqrt(M)
    ctxT.strokeStyle = c.accent;
    ctxT.lineWidth = 2.4;
    ctxT.beginPath();
    mVals.forEach((mv, idx) => {
      const x = tx(mv);
      const y = tyNoise(100 / Math.sqrt(mv));
      if (idx === 0) ctxT.moveTo(x, y);
      else ctxT.lineTo(x, y);
    });
    ctxT.stroke();

    // Lag line
    ctxT.save();
    ctxT.strokeStyle = c.focus;
    ctxT.lineWidth = 2.4;
    if (centered) ctxT.setLineDash([5, 4]);
    ctxT.beginPath();
    mVals.forEach((mv, idx) => {
      const x = tx(mv);
      const y = tyLag(centered ? 0 : (mv - 1) / 2);
      if (idx === 0) ctxT.moveTo(x, y);
      else ctxT.lineTo(x, y);
    });
    ctxT.stroke();
    ctxT.restore();

    // Vertical marker at current M
    ctxT.save();
    ctxT.strokeStyle = c.muted;
    ctxT.lineWidth = 1.2;
    ctxT.setLineDash([3, 3]);
    ctxT.beginPath();
    ctxT.moveTo(tx(m), padT.t);
    ctxT.lineTo(tx(m), padT.t + pht);
    ctxT.stroke();
    ctxT.restore();

    // Active dots & crisp non-overlapping callouts
    const curX = tx(m);
    const curNoiseY = tyNoise(100 / Math.sqrt(m));
    const curLagY = tyLag(lagSteps);

    ctxT.fillStyle = c.accent;
    ctxT.beginPath();
    ctxT.arc(curX, curNoiseY, 5, 0, Math.PI * 2);
    ctxT.fill();

    ctxT.fillStyle = c.focus;
    ctxT.beginPath();
    ctxT.arc(curX, curLagY, 5, 0, Math.PI * 2);
    ctxT.fill();

    ctxT.font = 'bold 11px ' + c.font;
    const noiseLbl = `${noisePct}%`;
    const lagLbl = `${lagSteps}스텝·${lagMs}ms`;
    const nw = ctxT.measureText(noiseLbl).width;
    const lw = ctxT.measureText(lagLbl).width;
    const noiseX = Math.max(padT.l + 4, Math.min(wt - padT.r - nw - 4, curX + 8));
    const lagX = Math.max(padT.l + 4, Math.min(wt - padT.r - lw - 4, curX + 8));

    // Place labels cleanly away from each other
    const noiseAbove = curNoiseY <= curLagY;
    ctxT.fillStyle = c.accent;
    ctxT.fillText(noiseLbl, noiseX, noiseAbove ? Math.max(padT.t + 10, curNoiseY - 8) : Math.min(padT.t + pht - 4, curNoiseY + 15));

    ctxT.fillStyle = c.focus;
    ctxT.fillText(lagLbl, lagX, noiseAbove ? Math.min(padT.t + pht - 4, curLagY + 15) : Math.max(padT.t + 10, curLagY - 8));

    // Axes labels
    ctxT.fillStyle = c.accent;
    ctxT.font = '11px ' + c.font;
    ctxT.fillText('100%', 4, tyNoise(100) + 4);
    ctxT.fillText('50%', 10, tyNoise(50) + 4);
    ctxT.fillText('0%', 16, tyNoise(0) + 4);

    ctxT.fillStyle = c.focus;
    ctxT.fillText(`${5 * dtMs}ms`, wt - padT.r + 5, tyLag(5) + 4);
    ctxT.fillText(`${2.5 * dtMs}ms`, wt - padT.r + 5, tyLag(2.5) + 4);
    ctxT.fillText('0ms', wt - padT.r + 5, tyLag(0) + 4);

    ctxT.fillStyle = c.muted;
    mVals.forEach((mv) => {
      const lbl = `M=${mv}`;
      const tw = ctxT.measureText(lbl).width;
      ctxT.fillText(lbl, tx(mv) - tw / 2, ht - 7);
    });
  }

  // ==================== 03. FREQUENCY RESPONSE ====================
  const S2_WIN_T = 0.020;

  function sincGain(f, T = S2_WIN_T) {
    if (f < 1e-6) return 1.0;
    const x = Math.PI * f * T;
    return Math.abs(Math.sin(x) / x);
  }

  function drawFrequency() {
    const f = Number(document.getElementById('s2-freq').value);
    const gain = sincGain(f);
    const cycles = f * S2_WIN_T;

    document.getElementById('s2-freq-val').textContent = `${f} Hz`;
    document.getElementById('s2-out-amp').textContent = `${gain.toFixed(2)} (${(gain * 100).toFixed(1)}%)`;
    document.getElementById('s2-cycles').textContent = `${cycles.toFixed(2)} 바퀴`;

    document.querySelectorAll('.s2-preset').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.qfreq) === f));
    });

    const c = getTheme();

    // Canvas A: Waveforms
    const { ctx: ctxW, w: ww, h: hw } = setupCanvas(document.getElementById('s2-canvas-wave'), 200);
    ctxW.clearRect(0, 0, ww, hw);

    const padW = { l: 40, r: 14, t: 16, b: 26 };
    const pww = ww - padW.l - padW.r;
    const phw = hw - padW.t - padW.b;
    const maxMs = 120;
    const wx = (ms) => padW.l + (ms / maxMs) * pww;
    const wy = (val) => padW.t + phw * 0.5 - val * (phw * 0.43);

    ctxW.strokeStyle = c.line;
    ctxW.lineWidth = 1;
    ctxW.beginPath();
    ctxW.moveTo(padW.l, wy(0));
    ctxW.lineTo(ww - padW.r, wy(0));
    ctxW.stroke();

    // 20 ms example window [40..60 ms]
    ctxW.save();
    ctxW.fillStyle = c.focus;
    ctxW.globalAlpha = 0.12;
    ctxW.fillRect(wx(40), padW.t, wx(60) - wx(40), phw);
    ctxW.restore();

    // Input sine (dashed)
    ctxW.save();
    ctxW.strokeStyle = c.phy;
    ctxW.lineWidth = 1.6;
    ctxW.setLineDash([5, 4]);
    ctxW.beginPath();
    for (let ms = 0; ms <= maxMs; ms += 0.3) {
      const val = Math.sin(2 * Math.PI * f * (ms / 1000));
      if (ms === 0) ctxW.moveTo(wx(ms), wy(val));
      else ctxW.lineTo(wx(ms), wy(val));
    }
    ctxW.stroke();
    ctxW.restore();

    // Output sine (analytical causal moving average)
    const wRad = 2 * Math.PI * f;
    const signedGain = Math.sin(wRad * S2_WIN_T * 0.5) / (wRad * S2_WIN_T * 0.5);
    const outCol = gain < 0.05 ? c.accent : (gain > 0.15 && f >= 50 ? c.error : c.focus);

    ctxW.strokeStyle = outCol;
    ctxW.lineWidth = 2.6;
    ctxW.beginPath();
    for (let ms = 0; ms <= maxMs; ms += 0.3) {
      const t = ms / 1000;
      const val = signedGain * Math.sin(wRad * (t - S2_WIN_T * 0.5));
      if (ms === 0) ctxW.moveTo(wx(ms), wy(val));
      else ctxW.lineTo(wx(ms), wy(val));
    }
    ctxW.stroke();

    ctxW.fillStyle = c.muted;
    ctxW.font = '12px ' + c.font;
    ctxW.fillText('+1.0', 4, wy(1) + 4);
    ctxW.fillText('0', 22, wy(0) + 4);
    ctxW.fillText('-1.0', 4, wy(-1) + 4);
    ctxW.fillText('0 ms', padW.l, hw - 6);
    ctxW.fillText('60 ms', wx(60) - 16, hw - 6);
    ctxW.fillText('120 ms', ww - padW.r - 40, hw - 6);
    ctxW.fillStyle = c.focus;
    ctxW.fillText('20 ms 창', wx(40) + 4, padW.t + 13);

    // Canvas B: |H(f)|
    const { ctx: ctxR, w: wr, h: hr } = setupCanvas(document.getElementById('s2-canvas-resp'), 180);
    ctxR.clearRect(0, 0, wr, hr);

    const padR = { l: 40, r: 16, t: 16, b: 26 };
    const pwr = wr - padR.l - padR.r;
    const phr = hr - padR.t - padR.b;
    const rx = (hz) => padR.l + (hz / 200) * pwr;
    const ry = (m) => padR.t + (1 - m) * phr;

    ctxR.strokeStyle = c.line;
    ctxR.lineWidth = 1;
    [0, 0.5, 1].forEach((m) => {
      ctxR.beginPath();
      ctxR.moveTo(padR.l, ry(m));
      ctxR.lineTo(wr - padR.r, ry(m));
      ctxR.stroke();
    });

    ctxR.strokeStyle = c.accent;
    ctxR.lineWidth = 2.4;
    ctxR.beginPath();
    for (let hz = 0; hz <= 200; hz += 1) {
      const px = rx(hz);
      const py = ry(sincGain(hz));
      if (hz === 0) ctxR.moveTo(px, py);
      else ctxR.lineTo(px, py);
    }
    ctxR.stroke();

    // Live vertical cursor & dot
    ctxR.save();
    ctxR.strokeStyle = c.focus;
    ctxR.lineWidth = 1.5;
    ctxR.setLineDash([4, 3]);
    ctxR.beginPath();
    ctxR.moveTo(rx(f), padR.t);
    ctxR.lineTo(rx(f), hr - padR.b);
    ctxR.stroke();
    ctxR.restore();

    ctxR.fillStyle = c.focus;
    ctxR.beginPath();
    ctxR.arc(rx(f), ry(gain), 5.5, 0, Math.PI * 2);
    ctxR.fill();

    ctxR.fillStyle = c.muted;
    ctxR.font = '12px ' + c.font;
    ctxR.fillText('1.0', 10, ry(1) + 4);
    ctxR.fillText('0.5', 10, ry(0.5) + 4);
    ctxR.fillText('0.0', 10, ry(0) + 4);
    ctxR.fillText('0 Hz', padR.l, hr - 6);
    ctxR.fillText('50', rx(50) - 7, hr - 6);
    ctxR.fillText('75', rx(75) - 7, hr - 6);
    ctxR.fillText('100', rx(100) - 10, hr - 6);
    ctxR.fillText('200 Hz', wr - padR.r - 40, hr - 6);
  }

  // ==================== 04. EMA & HW RC ====================
  function drawRcEma() {
    const a = Number(document.getElementById('s3-alpha').value);
    const b = 1 - a;
    const dt = 0.001;
    const tauSec = (dt * (1 - a)) / a;
    const tauMs = tauSec * 1000;
    const fc = 1 / (2 * Math.PI * tauSec);
    const lagMs = (1 - a) / a;

    document.getElementById('s3-alpha-val').textContent = `α = ${a.toFixed(2)}`;
    document.getElementById('s3-tau').textContent = `${tauMs.toFixed(1)} ms`;
    document.getElementById('s3-fc').textContent = `${fc.toFixed(1)} Hz`;
    document.getElementById('s3-lag').textContent = `${lagMs.toFixed(1)} ms`;
    const svgLive = document.getElementById('rc-svg-live');
    if (svgLive) {
      svgLive.textContent = `RC = ${tauMs.toFixed(1)} ms · α = ${a.toFixed(2)}`;
    }

    const terms = [];
    for (let k = 0; k < 5; k++) {
      const wk = a * Math.pow(b, k);
      terms.push(`${wk.toFixed(3)}·x[t${k === 0 ? '' : '−' + k}]`);
    }
    document.getElementById('s3-unfold').textContent = `= ${terms.join(' + ')} + …`;

    const c = getTheme();

    // Canvas A: Exponential weights
    const { ctx: ctxW, w: ww, h: hw } = setupCanvas(document.getElementById('s3-canvas-weights'), 210);
    ctxW.clearRect(0, 0, ww, hw);

    const padW = { l: 38, r: 14, t: 20, b: 26 };
    const pww = ww - padW.l - padW.r;
    const phw = hw - padW.t - padW.b;
    const K = 20;
    const maxW = Math.max(0.25, a * 1.15);
    const slot = pww / K;

    ctxW.strokeStyle = c.line;
    ctxW.lineWidth = 1;
    ctxW.beginPath();
    ctxW.moveTo(padW.l, padW.t + phw);
    ctxW.lineTo(ww - padW.r, padW.t + phw);
    ctxW.stroke();

    // Flat 20-tap reference line (0.05)
    const yBox = padW.t + phw - (0.05 / maxW) * phw;
    ctxW.save();
    ctxW.strokeStyle = c.muted;
    ctxW.setLineDash([4, 4]);
    ctxW.beginPath();
    ctxW.moveTo(padW.l, yBox);
    ctxW.lineTo(ww - padW.r, yBox);
    ctxW.stroke();
    ctxW.restore();

    for (let k = 0; k < K; k++) {
      const wk = a * Math.pow(b, k);
      const bh = (wk / maxW) * phw;
      const bx = padW.l + k * slot + 2;
      const by = padW.t + phw - bh;
      ctxW.fillStyle = k === 0 ? c.ink : c.accent;
      ctxW.fillRect(bx, by, Math.max(slot - 4, 2), bh);
    }

    if (lagMs < K) {
      const cx = padW.l + (lagMs + 0.5) * slot;
      ctxW.save();
      ctxW.strokeStyle = c.focus;
      ctxW.lineWidth = 1.8;
      ctxW.setLineDash([3, 3]);
      ctxW.beginPath();
      ctxW.moveTo(cx, padW.t);
      ctxW.lineTo(cx, padW.t + phw);
      ctxW.stroke();
      ctxW.restore();

      ctxW.fillStyle = c.focus;
      ctxW.font = '12px ' + c.font;
      const label = `무게중심 ${lagMs.toFixed(1)} ms`;
      const lx = Math.min(cx + 4, ww - padW.r - 102);
      ctxW.fillText(label, Math.max(padW.l + 2, lx), padW.t + 12);
    }

    ctxW.fillStyle = c.muted;
    ctxW.font = '12px ' + c.font;
    ctxW.fillText(maxW.toFixed(2), 4, padW.t + 8);
    ctxW.fillText('0.00', 4, padW.t + phw + 4);
    ctxW.fillText('x[t]', padW.l, hw - 6);
    ctxW.fillText('x[t-10]', padW.l + 10 * slot - 18, hw - 6);
    ctxW.fillText('x[t-19]', ww - padW.r - 42, hw - 6);

    // Canvas B: Frequency comparison
    const { ctx: ctxC, w: wc, h: hc } = setupCanvas(document.getElementById('s3-canvas-cmp'), 210);
    ctxC.clearRect(0, 0, wc, hc);

    const padC = { l: 42, r: 14, t: 20, b: 26 };
    const pwc = wc - padC.l - padC.r;
    const phc = hc - padC.t - padC.b;
    const fx = (hz) => padC.l + (hz / 200) * pwc;
    const fy = (m) => padC.t + (1 - m) * phc;

    ctxC.strokeStyle = c.line;
    ctxC.lineWidth = 1;
    [0, 0.5, 1].forEach((m) => {
      ctxC.beginPath();
      ctxC.moveTo(padC.l, fy(m));
      ctxC.lineTo(wc - padC.r, fy(m));
      ctxC.stroke();
    });

    // Boxcar 20 ms (dashed muted)
    ctxC.save();
    ctxC.strokeStyle = c.muted;
    ctxC.lineWidth = 1.6;
    ctxC.setLineDash([5, 4]);
    ctxC.beginPath();
    for (let hz = 0; hz <= 200; hz += 1) {
      const px = fx(hz);
      const py = fy(sincGain(hz, 0.020));
      if (hz === 0) ctxC.moveTo(px, py);
      else ctxC.lineTo(px, py);
    }
    ctxC.stroke();
    ctxC.restore();

    // Discrete EMA |H(e^jw)|
    ctxC.strokeStyle = c.accent;
    ctxC.lineWidth = 2.6;
    ctxC.beginPath();
    for (let hz = 0; hz <= 200; hz += 1) {
      const wRad = 2 * Math.PI * hz * dt;
      const dr = 1 - b * Math.cos(wRad);
      const di = b * Math.sin(wRad);
      const mag = a / Math.hypot(dr, di);
      const px = fx(hz);
      const py = fy(mag);
      if (hz === 0) ctxC.moveTo(px, py);
      else ctxC.lineTo(px, py);
    }
    ctxC.stroke();

    // 75 Hz reference marker on boxcar hump
    const humpY = fy(sincGain(75, 0.020));
    ctxC.fillStyle = c.focus;
    ctxC.beginPath();
    ctxC.arc(fx(75), humpY, 4, 0, Math.PI * 2);
    ctxC.fill();
    ctxC.font = '12px ' + c.font;
    ctxC.fillText('75 Hz (21%)', Math.max(padC.l + 4, fx(75) - 24), humpY - 9);

    ctxC.fillStyle = c.muted;
    ctxC.fillText('100%', 4, fy(1) + 4);
    ctxC.fillText('50%', 10, fy(0.5) + 4);
    ctxC.fillText('0%', 18, fy(0) + 4);
    ctxC.fillText('0 Hz', padC.l, hc - 6);
    ctxC.fillText('75 Hz', fx(75) - 16, hc - 6);
    ctxC.fillText('200 Hz', wc - padC.r - 40, hc - 6);
  }

  // ==================== 05. QUIZ ====================
  const QUIZZES = [
    {
      id: 1,
      tag: '1칸 메모리 = 과거 창',
      question: 'y[t] = 0.2·x[t] + 0.8·y[t−1]은 변수 하나만 쓰는데도 왜 "과거 창 가중 평균"일까?',
      options: [
        {
          text: 'y[t−1] 안에 이전 입력들이 누적돼 있어, 전개하면 과거로 갈수록 줄어드는 가중 평균이 된다.',
          correct: true,
          why: '정답. 커패시터도 현재 전압 1칸으로 같은 지수 꼬리 가중 평균을 수행한다.',
        },
        {
          text: '컴파일러가 뒤에서 자동으로 과거 배열 100개를 만들어 저장해 준다.',
          correct: false,
          why: '오답. 별도 배열이 아니라 단순 대입 전개만으로 과거 입력이 압축돼 들어간다.',
        },
        {
          text: '실제로는 직전 값 1개만 보는 식이라 평균이 아니다.',
          correct: false,
          why: '오답. y[t−1] 자체가 이전 입력들의 합이므로 모든 과거가 지수 무게로 반영된다.',
        },
      ],
    },
    {
      id: 2,
      tag: '주파수 응답 |H(f)|',
      question: '어떤 LPF의 주파수 그래프에서 100 Hz 높이가 0.30(30%)이라면 무엇을 뜻할까?',
      options: [
        {
          text: '진폭 1.0인 100 Hz 사인파를 넣으면 출력 사인파의 진폭이 0.30으로 줄어든다.',
          correct: true,
          why: '정답. |H(f)|는 주파수별 사인파를 넣었을 때 살아남는 진폭 비율을 기록한 표다.',
        },
        {
          text: '전체 시간 중 30% 구간만 출력되고 나머지 70%는 0이 된다.',
          correct: false,
          why: '오답. 시간을 잘라내는 것이 아니라 사인파 전체의 진폭이 0.3배가 된다.',
        },
        {
          text: '필터의 샘플링 속도가 30 Hz라는 뜻이다.',
          correct: false,
          why: '오답. 샘플링 속도와 무관하게 100 Hz 성분의 진폭 통과 비율을 뜻한다.',
        },
      ],
    },
    {
      id: 3,
      tag: 'α (RC) 트레이드오프',
      question: 'EMA에서 α를 0.30에서 0.05로 줄이면(HW R·C를 키우면) 동시에 일어나는 변화는?',
      options: [
        {
          text: '과거 꼬리가 짧아져 잡음은 덜 깎이고 지연도 줄어든다.',
          correct: false,
          why: '오답. α가 작아지면 직전 값 비중 (1−α)가 커져 과거 꼬리가 길어진다.',
        },
        {
          text: '과거 꼬리가 길어져 고주파 잡음은 더 강하게 깎이지만, 무게중심이 뒤로 밀려 지연도 커진다.',
          correct: true,
          why: '정답. 4절 막대그래프에서 α를 줄일수록 꼬리와 무게중심 지연이 함께 커진다.',
        },
        {
          text: '고주파 잡음만 더 강하게 깎이고 시간 지연은 변하지 않는다.',
          correct: false,
          why: '오답. 실시간 필터에서 과거 꼬리를 늘리면 무게중심이 과거로 이동해 지연이 늘어난다.',
        },
      ],
    },
  ];

  const quizAnswers = new Map();

  function renderQuiz() {
    const container = document.getElementById('quiz-container');
    container.innerHTML = '';

    QUIZZES.forEach((q, qi) => {
      const chosen = quizAnswers.get(q.id);
      const card = document.createElement('div');
      card.className = 'quiz-card';

      const statusText =
        chosen === undefined ? '미응답' : q.options[chosen].correct ? '정답' : '오답';
      const statusCls =
        chosen === undefined ? '' : q.options[chosen].correct ? ' is-correct' : ' is-wrong';

      const top = document.createElement('div');
      top.className = 'quiz-card-top';
      top.innerHTML = `<span class="quiz-tag">Q${qi + 1} · ${q.tag}</span><span class="quiz-status${statusCls}">${statusText}</span>`;
      card.appendChild(top);

      const qEl = document.createElement('p');
      qEl.className = 'quiz-question';
      qEl.textContent = q.question;
      card.appendChild(qEl);

      const opts = document.createElement('div');
      opts.className = 'quiz-options';

      q.options.forEach((opt, oi) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        let cls = 'quiz-opt';
        if (chosen !== undefined) {
          if (oi === chosen) cls += opt.correct ? ' is-correct' : ' is-wrong';
          else if (opt.correct) cls += ' is-correct';
          else cls += ' is-dim';
        }
        btn.className = cls;
        btn.textContent = `${oi + 1}. ${opt.text}`;
        btn.setAttribute('data-quiz', String(q.id));
        btn.setAttribute('data-opt', String(oi));
        btn.addEventListener('click', () => {
          quizAnswers.set(q.id, oi);
          renderQuiz();
        });
        opts.appendChild(btn);
      });
      card.appendChild(opts);

      if (chosen !== undefined) {
        const picked = q.options[chosen];
        const fb = document.createElement('div');
        fb.className = 'quiz-feedback ' + (picked.correct ? 'is-correct' : 'is-wrong');
        fb.textContent = picked.why;
        card.appendChild(fb);
      }

      container.appendChild(card);
    });

    let correctCount = 0;
    QUIZZES.forEach((q) => {
      const idx = quizAnswers.get(q.id);
      if (idx !== undefined && q.options[idx].correct) correctCount++;
    });
    document.getElementById('quiz-score-badge').textContent =
      `진행 ${quizAnswers.size} / ${QUIZZES.length} · 정답 ${correctCount}개`;
  }

  // ==================== TOC Active Highlight ====================
  function initTocHighlight() {
    const links = Array.from(document.querySelectorAll('.toc a'));
    const sections = links
      .map((a) => document.querySelector(a.getAttribute('href')))
      .filter(Boolean);
    if (!('IntersectionObserver' in window) || !sections.length) return;

    const setActive = (id) => {
      links.forEach((a) => {
        if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    };
    setActive(sections[0].id);

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) setActive(visible[0].target.id);
      },
      { rootMargin: '-15% 0px -65% 0px', threshold: 0 }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  // ==================== Wire Up Events ====================
  function drawAll() {
    drawWindow();
    drawTradeoff();
    drawFrequency();
    drawRcEma();
  }

  // Step 1
  document.getElementById('s1-m3').addEventListener('click', () => {
    s1State.m = 3;
    drawWindow();
  });
  document.getElementById('s1-m5').addEventListener('click', () => {
    s1State.m = 5;
    drawWindow();
  });
  document.getElementById('s1-prev').addEventListener('click', () => {
    s1State.t = Math.max(s1Bounds().minT, s1State.t - 1);
    drawWindow();
  });
  document.getElementById('s1-next').addEventListener('click', () => {
    s1State.t = Math.min(s1Bounds().maxT, s1State.t + 1);
    drawWindow();
  });
  document.getElementById('s1-t-slider').addEventListener('input', (e) => {
    s1State.t = Number(e.target.value);
    drawWindow();
  });
  document.getElementById('s1-reset').addEventListener('click', () => {
    s1State.m = 3;
    s1State.t = 5;
    drawWindow();
  });

  // Step 2 (Tradeoff)
  document.getElementById('s2t-mode-causal').addEventListener('click', () => {
    s2tState.centered = false;
    drawTradeoff();
  });
  document.getElementById('s2t-mode-centered').addEventListener('click', () => {
    s2tState.centered = true;
    drawTradeoff();
  });
  document.querySelectorAll('.s2t-m-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      s2tState.m = Number(btn.dataset.m);
      drawTradeoff();
    });
  });
  document.querySelectorAll('.s2t-fs-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      s2tState.fs = Number(btn.dataset.fs);
      drawTradeoff();
    });
  });
  document.getElementById('s2t-reset').addEventListener('click', () => {
    s2tState.centered = false;
    s2tState.m = 3;
    s2tState.fs = 100;
    drawTradeoff();
  });

  // Step 3 (Frequency)
  document.getElementById('s2-freq').addEventListener('input', drawFrequency);
  document.querySelectorAll('.s2-preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('s2-freq').value = btn.dataset.qfreq;
      drawFrequency();
    });
  });
  document.getElementById('s2-reset').addEventListener('click', () => {
    document.getElementById('s2-freq').value = '10';
    drawFrequency();
  });

  // Step 4 (RC / EMA)
  document.getElementById('s3-alpha').addEventListener('input', drawRcEma);
  document.getElementById('s3-reset').addEventListener('click', () => {
    document.getElementById('s3-alpha').value = '0.20';
    drawRcEma();
  });

  // Step 5 (Quiz)
  document.getElementById('quiz-reset-btn').addEventListener('click', () => {
    quizAnswers.clear();
    renderQuiz();
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(drawAll, 60);
  });

  // Lightweight state hook for automated verification
  window.__filterReport = {
    ready: false,
    getState() {
      const f = Number(document.getElementById('s2-freq').value);
      const a = Number(document.getElementById('s3-alpha').value);
      const lagSteps = s2tState.centered ? 0 : (s2tState.m - 1) / 2;
      const lagMs = lagSteps * (1000 / s2tState.fs);
      return {
        s1: { ...s1State },
        s2t: { ...s2tState, lagSteps, lagMs },
        s2: { f, gain: sincGain(f), cycles: f * S2_WIN_T },
        s3: { a, lagMs: (1 - a) / a },
        quizCount: quizAnswers.size,
      };
    },
  };

  renderQuiz();
  drawAll();
  initTocHighlight();
  window.__filterReport.ready = true;
})();

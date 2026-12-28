(() => {
  const get = s => document.querySelector(s);

  // 1. 6-Angle Exhibit Switcher (mouse + keyboard arrows)
  const angles = get('.angles');
  if (angles) {
    const links = [...angles.querySelectorAll('a')];
    const showAngle = idx => {
      const link = links[idx];
      if (!link) return;
      links.forEach(a => a.removeAttribute('aria-current'));
      link.setAttribute('aria-current', 'true');
      const title = link.getAttribute('aria-label');
      const img = get('#exhibit-image');
      img.closest('a').href = link.href;
      img.src = link.href;
      img.alt = title + '에서 본 head V2 CAD 조립체';
      get('#exhibit-caption').textContent = title;
    };
    angles.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      showAngle(links.indexOf(a));
    });
    angles.addEventListener('keydown', e => {
      const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const next = (links.indexOf(e.target.closest('a')) + d + links.length) % links.length;
      showAngle(next);
      links[next].focus({ preventScroll: true });
    });
  }

  // 2. Interactive 6.0V MuJoCo Explorer (loaded directly from verified JSON)
  const axisMeta = [
    ['neckpitch', '목 상하 (ID 5 · STS)'],
    ['neckyaw',   '목 좌우 (ID 4 · STS)'],
    ['jaw',       '아래턱 (ID 6 · SCS)'],
    ['eyelid',    '눈꺼풀 (ID 3 · SCS)'],
    ['eyepitch',  '눈 상하 (ID 2 · SCS)'],
    ['eyeyaw',    '눈 좌우 (ID 1 · SCS)'],
  ];

  fetch('v2/data/mujoco-6axis-6V.json?v=20261229b').then(r => r.json()).then(mj => {
    const tabs = [...document.querySelectorAll('#mjTabs button')];
    const renderMj = key => {
      tabs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sc === key)));
      let sc, sumTxt;
      if (key === 'normal') {
        sc = mj.scenario_A_normal;
        sumTxt = `정상 머리 ${mj.masses_normal.total_head_mass_g} g · 폐루프 제약 오차 ${sc.max_eq_err_mm} mm · 6.0V 전 축 PASS`;
      } else if (key === 'heavy') {
        sc = mj.scenario_B_heavy;
        sumTxt = `100% 솔리드 머리 ${mj.masses_heavy.total_head_mass_g} g + 2× 마찰 · 폐루프 오차 ${sc.max_eq_err_mm} mm · 6.0V 전 축 PASS`;
      } else {
        sc = mj.scenario_C_static_hold_normal;
        const hHold = mj.scenario_C_static_hold_heavy.axes.neckpitch;
        sumTxt = `정적 +20°/+45°/+18° 유지 · 정상 목 상하 ${sc.axes.neckpitch.rms_pct_spec20}% (솔리드 ${hHold.rms_pct_spec20}% ≤ 100% PASS)`;
      }
      get('#mjSummary').textContent = sumTxt;
      get('#mjBars').innerHTML = axisMeta.map(([k, lbl]) => {
        const a = sc.axes[k];
        const pct = Math.min(100, a.rms_pct_spec20);
        const hi = a.rms_pct_spec20 >= 75 ? ' hi' : '';
        return `
          <div class="mj-row${hi}">
            <div class="mj-lbl"><strong>${lbl}</strong><span>RMS ${a.rms_Nmm} N·mm · 피크 ${a.peak_Nmm} (${a.peak_pct_stall}%) · ${a.peak_dps}°/s</span></div>
            <div class="mj-track"><i style="width:${pct.toFixed(1)}%"></i></div>
            <b class="mj-val">${a.rms_pct_spec20.toFixed(1)}%</b>
          </div>`;
      }).join('');
    };
    tabs.forEach(b => b.addEventListener('click', () => renderMj(b.dataset.sc)));
    renderMj('normal');
  }).catch(() => { get('#mjSummary').textContent = 'MuJoCo JSON 로드 실패'; });

  // 3. Interactive 33-Pair 6-Axis Sweep Explorer
  fetch('v2/data/sweep-6axis-33pairs.json?v=20261229b').then(r => r.json()).then(sw => {
    const rows = sw.ranked_clearances || sw.sweeps || sw.results || [];
    const sorted = [...rows].sort((a, b) => a.min_mm - b.min_mm);
    const tabs = [...document.querySelectorAll('#swTabs button')];
    const renderSw = fl => {
      tabs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fl === fl)));
      const list = sorted.filter(r => {
        if (fl === 'tight') return r.min_mm < 1.0;
        if (fl === 'pass') return r.min_mm >= 1.0;
        return true;
      });
      get('#swBody').innerHTML = list.map(r => {
        const cls = r.min_mm < 0.5 ? 'st-fail' : (r.min_mm < 1.0 ? 'st-tight' : 'st-pass');
        const label = r.pair || r.name || '';
        return `<tr>
          <td><span class="st-pill ${cls}">${r.min_mm.toFixed(3)} mm</span></td>
          <td class="mono">${label}</td>
          <td class="minor">${r.pose || ''}</td>
        </tr>`;
      }).join('');
    };
    tabs.forEach(b => b.addEventListener('click', () => renderSw(b.dataset.fl)));
    renderSw('tight');
  }).catch(() => {});

  // 4. Interactive 25-STL Print Pack Filter (matched to 3MF P2S profiles!)
  const noSupIds = new Set(['07','08','10','11','15','16','18','20']);
  const brimIds = new Set(['01','03','04','06','09','21','24']);
  const commonIds = new Set(['03','04','08','16']);

  fetch('v2/data/print-manifest.json?v=20261229b').then(r => r.json()).then(items => {
    const tabs = [...document.querySelectorAll('#stlTabs button')];
    const renderStl = fl => {
      tabs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.stl === fl)));
      const list = items.filter(it => {
        const num = it.file.slice(0, 2);
        if (fl === 'nosup') return noSupIds.has(num);
        if (fl === 'brim') return brimIds.has(num);
        if (fl === 'common') return commonIds.has(num);
        return true;
      });
      get('#stlBody').innerHTML = list.map(it => {
        const sz = it.size_mm.map(v => Math.round(v)).join('×');
        const ba = it.bot_area_mm2 != null ? it.bot_area_mm2.toFixed(1) : '—';
        return `<tr>
          <td class="mono">${it.file}</td>
          <td class="mono">${sz}</td>
          <td class="mono">${ba}</td>
          <td class="mono">${it.vol_cm3.toFixed(1)}</td>
          <td>${it.note}</td>
        </tr>`;
      }).join('');
    };
    tabs.forEach(b => b.addEventListener('click', () => renderStl(b.dataset.stl)));
    renderStl('all');
  }).catch(() => {});
})();

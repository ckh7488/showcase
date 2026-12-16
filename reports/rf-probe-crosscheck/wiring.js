'use strict';
(() => {
  const holder = document.getElementById('diagram');
  const figure = holder.closest('figure');
  const notes = {
    both:'신호선만 코어 안으로 통과시킨다. 귀환선은 밖으로 돌린다.',
    one:'헤드 출력에 10 dB 감쇠기를 넣고 동축으로 CH1에 연결한다. CH1은 프로브가 낸 전압을 읽는다.',
    two:'신호선은 CH2 중심 핀에, 귀환선은 외피에 연결한다. CH2 내부 50 Ω이 부하이므로 외장 종단을 더하지 않는다.'
  };
  document.querySelectorAll('[data-path]').forEach(button => {
    button.onclick = () => {
      const focus = button.dataset.path;
      document.querySelectorAll('[data-path]').forEach(b => b.setAttribute('aria-pressed', String(b===button)));
      figure.dataset.focus = focus;
      document.getElementById('wiringNote').textContent = notes[focus];
    };
  });
  const labels = (x,y,t,cls='') => '<text x="'+x+'" y="'+y+'" class="'+cls+'">'+t+'</text>';
  const drawWave = (y,amp,period) => Array.from({length:157},(_,i)=> (i?'L':'M')+(i+19)+' '+(y-amp*Math.sin(i*2*Math.PI/period)).toFixed(2)).join('');
  const paths = (d,c,w=7) => '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>';
  const place = (id,x,y,s=1) => '<use href="#'+id+'" transform="translate('+x+' '+y+') scale('+s+')"/>';
  // These faces locate electrical endpoints and do not reproduce instrument panel layouts.
  const defs = `<defs>
    <pattern id="dots" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".8" fill="var(--sc-line)"/></pattern>
    <pattern id="graticule" width="19" height="15" patternUnits="userSpaceOnUse"><path d="M19 0H0V15" fill="none" stroke="#55727b" stroke-width=".9"/></pattern>
    <linearGradient id="metal" x2="0" y2="1"><stop stop-color="#9cadb5"/><stop offset=".3" stop-color="#f8fcff"/><stop offset=".78" stop-color="#afc1ca"/><stop offset="1" stop-color="#6b828c"/></linearGradient>
    <linearGradient id="gold" x2="0" y2="1"><stop stop-color="#a97629"/><stop offset=".35" stop-color="#ffde85"/><stop offset=".7" stop-color="#e6a443"/><stop offset="1" stop-color="#945920"/></linearGradient>
    <g id="jack">
      <rect x="0" y="-10" width="29" height="20" rx="3" fill="url(#metal)" stroke="#667984"/>
      <rect x="2" y="-12" width="6" height="24" rx="1" fill="#627680"/>
      <rect x="11" y="-12" width="13" height="24" rx="1.8" fill="url(#gold)" stroke="#936127"/>
      <path d="M14-9V9M17-9V9M20-9V9" stroke="#885f1e" opacity=".52"/>
      <path d="M28-8h9l5 3V5l-5 3h-9Z" fill="#3a505c"/>
    </g>
    <g id="source">
      <rect x="0" y="5" width="164" height="116" rx="11" fill="#647e87"/>
      <rect width="162" height="115" rx="10" fill="#25444d"/>
      <rect x="8" y="7" width="146" height="101" rx="6" fill="#324f59" stroke="#516c76"/>
      <g fill="#d0dce1">${[[15,15],[146,15],[15,99],[146,99]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.6"/>').join('')}</g>
      <text x="66" y="36" class="white instr">LibreVNA</text>
      <path d="${drawWave(58,16,68)}" transform="translate(11 7) scale(.55 .8)" stroke="var(--sc-tx)" fill="none" stroke-width="3"/>
      <text x="56" y="89" class="white small">CW</text>
      <text x="129" y="63" class="white">P1</text>
      <circle cx="89" cy="84" r="3" fill="var(--sc-tx)"/>
      ${place('jack',158,58)}
    </g>
    <g id="scope">
      <rect x="14" y="180" width="40" height="16" rx="5" fill="#566c76"/><rect x="194" y="180" width="40" height="16" rx="5" fill="#566c76"/>
      <rect y="5" width="250" height="184" rx="15" fill="#829aa4"/>
      <rect width="250" height="182" rx="14" fill="#dce6eb" stroke="#98adb6" stroke-width="1.5"/>
      <rect x="10" y="11" width="173" height="116" rx="6" fill="var(--sc-stage)"/>
      <rect x="15" y="17" width="162" height="105" rx="2" fill="url(#graticule)"/>
      <g class="one">${paths(drawWave(45,13,64),'var(--sc-tx)',2.6)}</g>
      <g class="two">${paths(drawWave(95,19,64),'var(--sc-rx)',2.6)}</g>
      ${[32,80].map(y=>'<circle cx="216" cy="'+y+'" r="17" fill="#9bafb8"/><circle cx="215" cy="'+(y-2)+'" r="15" stroke="#708690" fill="#f4f8f9"/><path d="M215 '+(y-9)+'l-4 -6" stroke="#475f69" stroke-width="3"/>').join('')}
      ${[112,130,148].map(y=>[194,219].map(x=>'<rect x="'+x+'" y="'+y+'" width="20" height="11" rx="3" fill="#8ea4ae"/>').join('')).join('')}
      <text x="40" y="160" class="two hot">CH2</text><text x="147" y="160" class="one cool">CH1</text>
      <text x="94" y="159" class="small">50 Ω</text>
      <g class="two" transform="translate(1 153) rotate(180)">${place('jack',0,0)}</g>
      <g class="one" transform="translate(147 176) rotate(90)">${place('jack',0,0)}</g>
    </g>
    <g id="rear">
      <rect x="-40" y="62" width="86" height="68" rx="6" fill="#135b54" stroke="#124843" stroke-width="2"/>
      <rect x="-36" y="62" width="77" height="62" rx="5" fill="#208576"/>
      <path d="M-10 67v25l10 9v13M11 69v34" stroke="#9dd2ad" stroke-width="3" fill="none"/>
      <circle cx="-27" cy="114" r="4.5" fill="#e4ede8"/><circle cx="32" cy="114" r="4.5" fill="#e4ede8"/>
      <ellipse cx="-13" cy="0" rx="42" ry="69" stroke="#142d39" fill="none" stroke-width="26"/>
      <ellipse cx="2" cy="0" rx="42" ry="69" stroke="#354d59" fill="none" stroke-width="26"/>
      <path d="M32 0h26" stroke="#cedbdf" stroke-width="2.5"/>
      <g transform="translate(0 117) rotate(90)">${place('jack',0,0)}</g>
    </g>
    <g id="front">
      <path d="M-13-69 A42 69 0 0 0 -13 69" stroke="#142d39" fill="none" stroke-width="26"/>
      <path d="M2-69 A42 69 0 0 0 2 69" stroke="#354d59" fill="none" stroke-width="26"/>
      <path d="M0-78 A50 78 0 0 0 -50 -10" stroke="#5a717d" fill="none" stroke-width="2"/>
      <path d="M-69 0h42" stroke="#d4dfe2" stroke-width="2.6"/>
      ${[-14,-7,0,7,14].map(x=>'<path d="M'+(x-10)+' 54q-3 9 7 24t9 5" fill="none" stroke="#9a461e" stroke-width="7"/><path d="M'+(x-10)+' 54q-3 9 7 24t9 5" fill="none" stroke="#fd9950" stroke-width="4.8"/>').join('')}
    </g>
    <g id="pad">
      <rect x="0" y="-8" width="100" height="16" fill="url(#metal)"/>
      <rect x="7" y="-13" width="86" height="26" rx="3" fill="url(#gold)" stroke="#83592b"/>
      <rect x="21" y="-16" width="58" height="32" rx="3" fill="#233e48"/>
      <text x="50" y="5" text-anchor="middle" fill="white" font-size="15" font-weight="700">10 dB</text>
    </g>
  </defs>`;
  function render(){
    const slim = holder.clientWidth<645;
    const W=slim?360:1080, H=slim?516:388;
    let drawing;
    if(!slim) {
      drawing=`
       ${place('source',26,108)}${labels(107,92,'신호원')}
       ${place('scope',798,13)}${labels(866,247,'오실로스코프')}
       <g class="two">
         ${paths('M223 166h29M728 166h32','#435665',13)}
         ${paths('M240 153v-85q0-23 23-23h453q24 0 24 23v85','var(--return)')}
         <path d="M424 45l18-10v20Z" fill="var(--return)"/>
         ${labels(489,29,'귀환선 · 코어 밖','purple')}
         ${labels(670,205,'CH2 중심 핀','hot')}
         ${labels(337,144,'신호선','hot')}
       </g>
       ${place('rear',487,166)}
       <g class="two">
         ${paths('M249 166H732','var(--signal)',8)}
         <path d="M380 166l-19-11v22ZM630 166l-19-11v22Z" fill="var(--signal)"/>
         <path d="M240 150v11M740 150v11" stroke="#435665" stroke-width="13"/>
         <path d="M240 154v7M740 154v7" stroke="var(--return)" stroke-width="6"/>
         ${paths('M685 188l18-18','var(--signal)',1.5)}
       </g>
       ${place('front',487,166)}
       ${paths('M410 239h-48l-13 13','var(--sc-muted)',1.4)}
       ${labels(324,274,'전류 프로브')}
       <g class="one">
        ${paths('M487 324q0 19 25 19h408q25 0 25-25v-90','var(--sc-accent)',9)}
        ${place('pad',551,343)}
        ${labels(600,309,'감쇠기','cool')}${labels(794,322,'동축 · CH1','cool')}
        <path d="M750 343l-18-11v22Z" fill="var(--sc-accent)"/>
       </g>
      `;
    }else{
      drawing=`
       ${place('source',12,14,.8)}${labels(226,92,'신호원')}
       ${place('scope',128,315,.78)}
       <g class="two">
         ${paths('M183 55h105q25 0 25 25v117h-13','var(--return)',5)}
         ${paths('M180 66v37q0 14-15 14H52q-23 0-23 24v46h270','var(--signal)',6)}
         ${paths('M299 187v61q0 11-10 11H101q-13 0-13 13v162h10','#435665',9)}
         ${paths('M171 60h10M299 186v14','#435665',13)}
         ${labels(251,36,'귀환선','purple')}${labels(67,172,'신호선','hot')}
         <path d="M94 187l-13-8v16ZM244 187l-13-8v16Z" fill="var(--signal)"/>
         <path d="M246 55l14-8v16Z" fill="var(--return)"/>
         ${labels(63,425,'CH2','hot')}
       </g>
       ${place('rear',166,187,.65)}
       <g class="two">${paths('M105 187H219','var(--signal)',6)}</g>
       ${place('front',166,187,.65)}
       <g class="one">
         ${paths('M76 289h24','white',12)}
         ${paths('M166 289H48q-18 0-18 17v170q0 16 16 16h196v-8','var(--sc-accent)',6)}
         <g transform="translate(30 310) rotate(90)">${place('pad',0,0,.9)}</g>
         ${labels(63,477,'CH1','cool')}
       </g>
       ${labels(233,300,'오실로스코프')}
      `;
    }
    holder.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" class="rig" role="img" aria-label="신호원 P1에서 신호선만 코어를 지나 CH2 중심에 닿고 귀환선은 외피끼리 연결된다. 프로브 출력은 감쇠기를 거쳐 CH1으로 간다.">'+defs+'<rect width="100%" height="100%" fill="url(#dots)"/>'+drawing+'</svg>';
    // Inlined instrument groups inherit the selected channel emphasis.
    for (const node of holder.querySelectorAll('svg > use')) {
      const part=holder.querySelector(node.getAttribute('href')).cloneNode(true);
      part.removeAttribute('id');
      part.setAttribute('transform',node.getAttribute('transform'));
      node.replaceWith(part);
    }
  }
  new ResizeObserver(render).observe(holder);
  render();
})();

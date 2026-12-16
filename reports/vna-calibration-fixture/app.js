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

  const followOldLink = () => {
    if (['#sim2real', '#gap', '#s2r-plot', '#s2r-metrics'].includes(location.hash)) {
      location.replace('../vna-fixture-check/' + location.hash);
    }
  };
  followOldLink();
  window.addEventListener('hashchange', followOldLink);

  const palette = { SIG: 'var(--sc-tx)', GND: 'var(--sc-ground)' };
  const d = window.A03_BOARD;
  const s = $('#board'), viewer = $('#viewer');
  if (!d) { $('#layer-note').textContent = '기판 데이터를 읽지 못했습니다.'; return; }
  const state = {mode:'overview', layer:'F.Cu', net:'all', angle:24};
  const allHoles = [...d.vias, ...d.pads];
  const copperPath = z => 'M' + z.points.map(p => p.join(' ')).join('L') + 'Z';
  const outline = { d:d.boardOutlinePath, 'fill-rule':'evenodd' };
  const dark = 'var(--sc-stage)', light = 'var(--sc-stage-ink)';

  function describe(title,description,box) {
    s.setAttribute('viewBox',box);
    s.replaceChildren(svgEl('title',{id:'board-title'},title),svgEl('desc',{id:'board-desc'},description));
    $('#board-status').textContent = title;
  }

  function plan() {
    const layers = state.mode === 'layers';
    const back = layers && state.layer === 'B.Cu';
    const net = layers ? 'all' : state.net;
    const face = back ? 'L2 · 뒷면 동박' : 'L1 · 앞면 동박';
    describe(layers ? face : 'A03 SMA R2 기판과 전류 경로',
      '중앙의 신호선과 창 바깥의 귀환 동박. ' + (back ? 'J2가 위로 오도록 뒤집은 모습.' : '위쪽 J1, 아래쪽 J2.'),
      '-6 -5 156 104');
    const plane = svgEl('g',back ? {transform:'translate(0 92.7) scale(1 -1)'} : {});
    s.append(plane);
    plane.append(svgEl('path',{...outline,fill:'var(--sc-phy)','fill-opacity':.27,stroke:light,'stroke-width':.35}));
    const opacity = name => net === 'all' || name === net ? 1 : .1;
    for (const z of d.zones.filter(z => z.layer === (back ? 'B.Cu' : 'F.Cu'))) {
      plane.append(svgEl('path',{d:copperPath(z),'fill-rule':'evenodd',fill:palette[z.net],
        opacity:opacity(z.net)*(z.net==='SIG' ? .96 : .65),'data-zone-net':z.net}));
    }
    for (const v of allHoles) {
      const [cx,cy] = v.xy;
      const size = Array.isArray(v.size) ? v.size[0] : v.size;
      const via = !v.ref;
      const g = svgEl('g',{opacity:v.net ? opacity(v.net) : 1});
      const name = v.net === 'SIG' ? '신호' : '귀환';
      g.append(svgEl('title',{},(via ? name+' 비아' : v.ref+' '+(v.net ? name : '고정 홀'))+' · Ø'+v.drill+' mm'));
      if (v.net) {
        g.append(svgEl('circle',{cx,cy,r:via&&layers ? .97 : size/2,fill:palette[v.net],
          stroke:via&&layers ? dark : light,'stroke-width':via&&layers ? .27 : .12}));
      }
      g.append(svgEl('circle',{cx,cy,r:via&&layers ? .39 : v.drill/2,fill:dark,stroke:light,'stroke-width':.12}));
      plane.append(g);
    }
    const label = (x,y,value,size=3.8) => s.append(svgEl('text',{
      class:'board-label',x,y,fill:light,'font-size':size,'text-anchor':'middle','font-weight':700,
      'paint-order':'stroke',stroke:dark,'stroke-width':.85,'stroke-linejoin':'round'
    },value));
    const leader = path => s.append(svgEl('path',{d:path,fill:'none',stroke:light,'stroke-width':.42}));
    if (layers) {
      label(72,5.8,back?'J2':'J1');
      label(72,89.6,back?'J1':'J2');
      const yy = back ? 44.7 : 48;
      const gy = back ? 37.7 : 45;
      leader('M73.3 '+yy+'h14');
      label(101,yy+1.4,'신호 비아');
      leader('M17.4 '+gy+'h8');
      label(39,gy+1.4,'귀환 비아');
      $('#layer-title').textContent = face + (back ? ' (B.Cu)' : ' (F.Cu)');
      $('#layer-note').textContent = (back?'위아래로 뒤집은 모습':'앞에서 본 모습')+' · 비아는 확대 표시';
      return;
    }
    // Arrows show the current path, not the magnitude of the current.
    label(72, 5.8, 'J1 · 지그 입구');
    label(72, 89.6, 'J2 · 지그 출구');
    if (net !== 'SIG') {
      for (const flip of [false, true]) {
        const path = svgEl('g',{transform:flip ? 'translate(144 0) scale(-1 1)' : ''});
        path.append(svgEl('path', {
          d:'M64 80.7H27Q11 80.7 11 65V28Q11 12 27 12H64',
          stroke:'var(--sc-stage)', 'stroke-width':1.2, fill:'none','stroke-linecap':'round'
        }));
        path.append(svgEl('path',{d:'M11 40l-3 6h6z M64 12l-5 -2.4v4.8z',fill:'var(--sc-stage)'}));
        s.append(path);
      }
      label(39,21,'귀환');
      label(105,21,'귀환');
    }
    label(37,48,'창');
    label(107,48,'창');

    if (net !== 'GND') {
      s.append(svgEl('path',{d:'M72 28V63M69.8 36L72 39l2.2-3M69.8 56L72 59l2.2-3',
        stroke:dark,'stroke-width':.95,fill:'none','stroke-linejoin':'round'}));
      leader('M75 34H80');
      label(86,35.5,'신호');
    }
    s.append(svgEl('rect',{x:54,y:39.5,width:36,height:13.7,rx:2,fill:'none',
      stroke:light,'stroke-dasharray':'1.8 1.4','stroke-width':.55}));
    leader('M82 53.2V56');
    label(86,59,'코어');
    $('#layer-note').textContent = 'A03 SMA R2 · 점선은 코어 위치, 화살표는 전류 방향';
    $('#explain').textContent = {
      all:'두 창 사이로 보내고, 양쪽 가장자리로 돌려보냅니다.',
      SIG:'J1과 J2의 중심 핀을 잇는 좁은 동박이 코어를 통과합니다.',
      GND:'두 단자의 바깥 핀은 보라색 동박으로 이어집니다. 가운데 신호선 바로 밑에도 귀환 동박이 없습니다.'
    }[net];
  }

  const colors = {
    SolderMask:['#77ddbd','#26947c','#15564d'],
    Copper:['#ffcf93','#cb7840','#8a4728'],
    Dielectric:['#fff4cf','#dcc898','#a28a55']
  };
  const captions = ['앞면 보호막','L1 · 앞면 동박','FR-4 절연판','L2 · 뒷면 동박','뒷면 보호막'];
  const tags = ['보호막','L1 동박','FR-4','L2 동박','보호막'];
  const thickness = mm => mm<1 ? Math.round(mm*1000)+' µm' : mm.toFixed(2)+' mm';
  for (const [i,layer] of d.stack.entries()) {
    const row = document.createElement('div');
    row.style.setProperty('--tone',colors[layer.Type][1]);
    row.className = layer.Type.toLowerCase();
    const name = document.createElement('dt'), value = document.createElement('dd');
    name.textContent = captions[i];
    value.textContent = thickness(layer.Thickness);
    row.append(name,value);
    $('.stack-list').append(row);
  }
  for (const n of ['SIG','GND']) {
    $('#'+n.toLowerCase()+'-count').textContent = d.vias.filter(v=>v.net===n).length+'개';
  }

  // The five surfaces share the board outline. Only the two copper foils use filled KiCad zones.
  function stack() {
    describe('A03 적층 분해도','위에서부터 앞면 보호막, L1 동박, FR-4, L2 동박, 뒷면 보호막. 좌우 방향키로 회전합니다.','0 0 660 440');
    const defs = svgEl('defs',{});
    s.append(defs);
    for (const [kind,[bright,mid]] of Object.entries(colors)) {
      const grad=svgEl('linearGradient',{id:kind,x1:0,x2:1,y1:0,y2:1});
      for (const [offset,color] of [[0,mid],[.56,bright],[1,mid]]) {
        grad.append(svgEl('stop',{offset,'stop-color':color}));
      }
      defs.append(grad);
    }
    const holes = svgEl('mask',{id:'holes',maskUnits:'userSpaceOnUse',x:-1,y:-1,width:146,height:95});
    holes.append(svgEl('path',{...outline,fill:'white'}));
    for (const v of allHoles) {
      holes.append(svgEl('circle',{cx:v.xy[0],cy:v.xy[1],r:v.drill/2,fill:'black'}));
    }
    defs.append(holes);
    for (let i=d.stack.length-1;i>=0;i--) {
      const layer=d.stack[i], type=layer.Type, isCopper=type==='Copper';
      const [bright,,shade]=colors[type];
      const z= i===2 ? 12 : 3;
      const plate=svgEl('g',{id:'plate-'+i});
      const face=svgEl('g',{mask:'url(#holes)'});
      if (isCopper) {
        for (const zone of d.zones.filter(item=>item.layer===layer.Name)) {
          face.append(svgEl('path',{d:copperPath(zone),fill:zone.net==='SIG'?bright:'url(#Copper)','fill-rule':'evenodd'}));
        }
      } else {
        face.append(svgEl('path',{...outline,fill:'url(#'+type+')',stroke:bright,'stroke-width':.75}));
      }
      for (const v of d.pads.filter(v=>v.net)) {
        face.append(svgEl('circle',{cx:v.xy[0],cy:v.xy[1],r:v.size[0]/2,fill:type==='SolderMask'?shade:bright}));
      }
      const assembly = svgEl('g',{opacity:type==='SolderMask' ? .88 : 1});
      const profile = svgEl('g',{id:'profile-'+i});
      for (let offset=z;offset>0;offset--) {
        const edge=svgEl('g',{transform:'translate(0 '+offset+')'});
        edge.append(svgEl('use',{href:'#profile-'+i,fill:shade}));
        assembly.append(edge);
      }
      const shapes=isCopper ? d.zones.filter(item=>item.layer===layer.Name).map(z=>copperPath(z)) : [outline.d];
      for (const path of shapes) profile.append(svgEl('path',{d:path,'fill-rule':'evenodd'}));
      defs.append(profile);
      const top=svgEl('g',{id:'face-'+i});
      top.append(face);
      assembly.append(top);
      plate.append(assembly);
      s.append(plate);
      s.append(svgEl('path',{id:'pointer-'+i,fill:'none',stroke:bright,'stroke-width':1.6}));
      s.append(svgEl('text',{class:'stack-label',x:537,y:85+i*71,'font-size':19,'font-weight':700,fill:bright},tags[i]));
    }
    $('#layer-note').textContent = '좌우로 드래그해 회전 · 층 간격은 설명용';
    project();
  }
  function project() {
    const t=state.angle*Math.PI/180, k=2.65, pitch=.32;
    const a=k*Math.cos(t), c=k*Math.sin(t), b=-c*pitch, e=a*pitch;
    const tx=248-72*a-46.35*c, ty=-72*b-46.35*e;
    const matrix='matrix('+[a,b,c,e,tx,ty].join(' ')+')';
    // Follow the right silhouette, even when the far corner rotates out of sight.
    const cornerX=248+72*Math.abs(a)+46.35*Math.abs(c);
    const offset=Math.sign(a)*72*b + Math.sign(c)*46.35*e;
    for(let i=0;i<d.stack.length;i++){
      const y=77+i*71;
      $('#plate-'+i).setAttribute('transform','translate(0 '+y+')');
      $('#face-'+i).setAttribute('transform',matrix);
      $('#profile-'+i).setAttribute('transform',matrix);
      $('#pointer-'+i).setAttribute('d','M'+(cornerX+4)+' '+(y+offset)+' L496 '+(y+2)+' H524');
    }
  }

  function render(){
    const showStack=state.mode==='stack';
    viewer.dataset.mode=state.mode;
    viewer.dataset.net=state.net;
    viewer.dataset.layerView=state.layer;
    for(const el of $$('[data-panel]')) el.hidden=el.dataset.panel!==state.mode;
    $('.layer-picker').hidden=state.mode!=='layers';
    for(const key of ['mode','layer','net']) setPressed('button[data-'+key+']',state[key],key);
    if(showStack) {
      s.setAttribute('tabindex','0');
      stack();
    } else {
      s.removeAttribute('tabindex');
      plan();
    }
  }
  for(const key of ['mode','layer','net']) {
    for(const button of $$('button[data-'+key+']')) {
      button.addEventListener('click',()=>{
        state[key]=button.dataset[key];
        if(key==='mode') history.replaceState(null,'','#'+button.id);
        render();
      });
    }
  }
  let drag;
  const turn = angle => {state.angle=(angle%360+360)%360;project();};
  s.addEventListener('pointerdown',ev=>{
    if (state.mode!=='stack'||!ev.isPrimary||ev.button!==0) return;
    s.setPointerCapture(ev.pointerId);
    drag={x:ev.clientX,angle:state.angle,id:ev.pointerId};
  });
  s.addEventListener('pointermove',ev=>{
    if(state.mode==='stack' && drag?.id===ev.pointerId) turn(drag.angle+(ev.clientX-drag.x)*200/s.clientWidth);
  });
  s.addEventListener('lostpointercapture',()=>{drag=null;});
  s.addEventListener('keydown',ev=>{
    if(state.mode!=='stack'||!['ArrowLeft','ArrowRight'].includes(ev.key)) return;
    ev.preventDefault();
    turn(state.angle+(ev.key==='ArrowLeft' ? -5 : 5));
  });
  function showLinkedView(){
    const button=$$('button[data-mode]').find(b=>b.id===location.hash.slice(1));
    if(button) state.mode=button.dataset.mode;
    render();
  }
  window.addEventListener('hashchange',showLinkedView);
  showLinkedView();
})();

(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const geo = window.PROBE_GEOMETRY;
  const host = $('view');
  const T = window.THREE;

  // Keep both drawings in the same coordinate system and at the same scale.
  function plan(board) {
    const g = geo[board];
    return ['base', 'topGND', 'topSIG'].map(layer => g[layer].map(poly => {
      const d = poly.map(ring => 'M' + ring.map(([x,y]) => x + ',' + -y).join('L') + 'Z').join('');
      return '<path class="' + layer + '" fill-rule="evenodd" d="' + d + '"/>';
    }).join('')).join('');
  }
  for (const board of ['A03','B01']) {
    $(board).setAttribute('viewBox','-49 -75 98 150');
    $(board).innerHTML = plan(board);
  }

  const labels = ['input','middle','exit','coil'];
  $('leaders').innerHTML = labels.map(id =>
    '<g class="'+id+'"><path/><circle r="3.6"/></g>').join('');
  function leaders(anchors,loaded,detail) {
    const width = host.clientWidth, height = host.clientHeight;
    const root = $('stage').getBoundingClientRect();
    labels.forEach((id,i) => {
      const point = anchors[i];
      const pin = $(id), line = $('leaders').children[i];
      const show = point && (i!==3 || loaded) && Math.abs(point.x)<1 && Math.abs(point.y)<1 && (!detail || i===3);
      pin.hidden = !show;
      line.style.display = show ? '' : 'none';
      if (!show) return;
      const rect = pin.getBoundingClientRect();
      const x = (1+point.x)*width/2, y = (1-point.y)*height/2;
      const a = rect.left-root.left + rect.width/2, b = rect.top-root.top + rect.height/2;
      line.firstChild.setAttribute('d','M'+a+','+b+' L'+x+','+y);
      line.lastChild.setAttribute('cx',x);
      line.lastChild.setAttribute('cy',y);
    });
  }

  let renderer;
  try {
    renderer = new T.WebGLRenderer({alpha:true, antialias:true});
  } catch {
    $('home').hidden = $('winding').hidden = true;
    $('view-hint').textContent = '평면도 · 금색 선이 중앙 도체입니다.';
    host.removeAttribute('tabindex');
    host.setAttribute('aria-label','위에서 본 지그');
    let current = 'A03';
    function projectPlan() {
      const dx = Math.min(host.clientWidth/170,host.clientHeight/150) * 2 / host.clientWidth;
      leaders([geo[current].ports[0][0],0,geo[current].ports[1][0]].map(x => ({x:x*dx,y:0})),false,false);
    }
    new ResizeObserver(projectPlan).observe(host);
    window.simView = (board,fit) => {
      current = board;
      const ring = fit === 'loaded' ? '<rect x="-6.35" y="-30" width="12.7" height="60" rx="3" fill="#60737b" stroke="#b5c8ca"/>' : '';
      host.innerHTML = '<svg viewBox="-85 -75 170 150">' + plan(board) + ring + '</svg>';
      $('coil').hidden = true;
      $('middle').textContent = fit === 'loaded' ? '중앙 · 코어' : '중앙';
      projectPlan();
    };
    return;
  }

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,0.1,950);
  camera.up.set(0,0,1);
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
  host.appendChild(renderer.domElement);
  const controls = new T.OrbitControls(camera,renderer.domElement);
  controls.enablePan = false;
  controls.maxZoom = 5;
  controls.minZoom = .75;
  controls.zoomSpeed = .75;
  controls.rotateSpeed = .72;
  const vec = (x,y,z) => new T.Vector3(x,y,z);
  scene.add(new T.HemisphereLight(0xffffff,0xd3e2fa,.66));
  function light(x,y,z,power) {
    const source = new T.DirectionalLight(0xfff9ee,power);
    source.position.set(x,y,z);
    scene.add(source);
  }
  light(-45,-90,125,.7);
  light(23,75,-90,.55);
  light(95,30,54,.34);
  function material(color, sheen=0x101315) {
    return new T.MeshPhongMaterial({color, specular:sheen, shininess:23, side:T.DoubleSide});
  }
  const fr4 = material(0xc5ac76);
  const copper = material(0xe49432,0x543920);
  const ground = material(0x126752,0x12251b);
  const ferrite = material(0x414d59,0x182327);
  const winding = material(0xf69543,0xffcf96);
  const silver = material(0xbfc6cd);
  function add(group,geometry,mat,pos) {
    const mesh = new T.Mesh(geometry,mat);
    if (pos) mesh.position.copy(pos);
    group.add(mesh);
    return mesh;
  }
  function block(group,mat,x,y,z,w,d,h) {
    return add(group,new T.BoxGeometry(w,d,h),mat,vec(x,y,z));
  }
  function polygon([outline,...holes]) {
    const path = points => points.map(([x,y]) => new T.Vector2(x,y));
    const shape = new T.Shape(path(outline));
    shape.holes = holes.map(ring => new T.Path(path(ring)));
    return shape;
  }
  function solid(shape,depth) {
    return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
  }
  function makeBoard(g) {
    const group = new T.Group();
    for (const base of g.base) add(group,solid(polygon(base),g.height),fr4);
    for (const side of ['top','bottom']) {
      const z = side === 'top' ? g.height+.035 : -.035;
      for (const net of ['GND','SIG']) {
        for (const poly of g[side+net]) {
          add(group,new T.ShapeGeometry(polygon(poly)),net === 'SIG' ? copper : ground,vec(0,0,z));
        }
      }
    }
    for (const [x,y] of g.ports) {
      block(group,copper,x,y,4.2,.9,.9,5.2);
      block(group,copper,x,y+.45,6,.9,.9,1);
      block(group,silver,x,y+4,4.2,6.4,1.2,5.2);
    }
    scene.add(group);
    return group;
  }
  const boards = {A03:makeBoard(geo.A03), B01:makeBoard(geo.B01)};
  const probe = new T.Group();
  scene.add(probe);
  // The source sections are in the y-z plane. Mirror at the PCB mid-plane.
  for (const [x0,x1,profile] of geo.core) {
    for (const sign of [-1,1]) {
      const section = polygon([profile.map(([y,z]) => [y,sign*z])]);
      const slab = solid(section,x1-x0);
      slab.applyMatrix4(new T.Matrix4().set(0,0,1,x0, 1,0,0,0, 0,1,0,.8, 0,0,0,1));
      add(probe,slab,ferrite);
    }
  }
  const points = geo.wire.map(p => vec(...p));
  const join = new T.SphereGeometry(.24,10,8);
  points.forEach((end,i) => {
    add(probe,join,winding,end);
    if (!i) return;
    const start = points[i-1];
    const delta = end.clone().sub(start);
    const bar = add(probe,new T.CylinderGeometry(.24,.24,delta.length(),12),winding,
                    start.clone().lerp(end,.5));
    bar.quaternion.setFromUnitVectors(vec(0,1,0),delta.normalize());
  });
  block(probe,silver,0,0,-34,1.6,2,1.4);
  let board = 'A03', width = 1, height = 1, detail = false;
  function render() {
    renderer.render(scene,camera);
    const pads = geo[board].ports;
    const anchors = [vec(...pads[0],6.8), vec(0,0,1.65), vec(...pads[1],6.8), vec(7,1,-29)];
    leaders(anchors.map(point => point.project(camera)),probe.visible,detail);
  }
  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    const size = board === 'A03' ? 1 : .81;
    const half = size*Math.max(62,97*height/width);
    const wide = half*width/height;
    Object.assign(camera,{left:-wide,right:wide,top:half,bottom:-half});
    renderer.setSize(width,height);
    camera.updateProjectionMatrix();
    render();
  }
  function reset(close) {
    detail = close && probe.visible;
    camera.position.copy(detail ? vec(160,-70,-212) : vec(182,-164,121));
    controls.target.set(0,0,detail ? -23 : 0);
    camera.zoom = detail ? (board==='A03' ? 3.5 : 2.9) : 1;
    $('coil').textContent = detail ? '5턴 권선 · 50 Ω 부하' : '5턴 권선 · 전압 출력';
    camera.updateProjectionMatrix();
    controls.update();
    render();
  }
  $('home').onclick = () => reset(false);
  $('winding').onclick = () => reset(true);
  host.onkeydown = e => {
    if (e.key==='Home') return reset(false);
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const axis = e.key==='ArrowUp' || e.key==='ArrowDown' ? vec(1,0,0).applyQuaternion(camera.quaternion) : camera.up;
    const delta = e.key==='ArrowUp' || e.key==='ArrowRight' ? .15 : -.15;
    camera.position.sub(controls.target).applyAxisAngle(axis,delta).add(controls.target);
    controls.update();
  };
  controls.addEventListener('change',render);
  new ResizeObserver(resize).observe(host);
  window.simView = (tag,fit) => {
    const changed = board !== tag;
    board = tag;
    boards.A03.visible = board==='A03';
    boards.B01.visible = board==='B01';
    probe.visible = fit==='loaded';
    $('winding').hidden = !probe.visible;
    $('middle').textContent = probe.visible ? '중앙 신호선' : '중앙 · 코어를 끼울 자리';
    if (changed || (detail && !probe.visible)) reset(false);
    resize();
  };
  reset(false);
})();

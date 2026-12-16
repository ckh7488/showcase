'use strict';

// Both views use the same A03 coordinates and current directions at a single instant.
function fixturePaths(parent){
  const lines=new THREE.Group();
  parent.add(lines);
  function segment(a,b,r,material,segments=28,end=r){
    const d=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(end,r,d.length(),segments),material);
    mesh.position.set(...a).addScaledVector(d,.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
    lines.add(mesh);
  }
  // Show direction at one instant, not a time-domain simulation.
  const forward=new THREE.MeshBasicMaterial({color:0xffbf26});
  const back=new THREE.MeshBasicMaterial({color:0x1b578d});
  function arrow(x,z,sign,material){
    segment([x,1.5,z],[x,1.5,z+sign*5.5],2.55,material,24,.06);
  }
  segment([0,1,-24],[0,1,37],1.18,forward);
  for(const z of [-16,24])arrow(0,z,1,forward);
  for(const s of [-1,1]){
    const rail=56*s;
    const points=[[4*s,.9,42],[rail,.9,42],[rail,.9,-29],[4*s,.9,-29]];
    for(let i=1;i<points.length;i++)segment(points[i-1],points[i],.95,back);
    for(const z of [-4,19])arrow(rail,z,-1,back);
  }
  return lines;
}

// The core, winding, boards and SMA bodies are selected from the A19 mesh.
// Coax, load, harness, attenuator and oscilloscope are illustrative geometry.
function probeDiagram(objects,mode){
  const calibration=mode==='cal';
  const box=document.getElementById(calibration?'calScene':'useScene');
  const placeholder=box.querySelector('img');
  const reset=box.parentElement.querySelector('.reset');
  const V=(...p)=>new THREE.Vector3(...p);
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.5,1800);
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',placeholder.alt+' 방향키로 회전, +와 −로 확대와 축소, Home으로 초기화합니다.');
  const orbit=new THREE.OrbitControls(camera,canvas);
  orbit.enablePan=false;
  orbit.minZoom=.65;
  orbit.maxZoom=5;
  const tags=[];
  const body=new THREE.Group();
  scene.add(body);
  scene.add(new THREE.HemisphereLight(0xffffff,0xc4d9e5,.82));
  for(const [x,y,z,k] of [[-4,8,4,.75],[2,3,-2,.22],[3,-1,2,.24]]){
    const light=new THREE.DirectionalLight(0xffffff,k);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const colors={
    FixedCore:0x243544,MovingCore:0x344d61,Winding:0xeb7220,PCB:0x187868,SMAEnvelope:0xd59839,
    FlatPCB:0x367868,SignalCopper:0xfab326,ReturnCopper:0x418d7d,SMAInput:0xe2a546,SMAOutput:0xe2a546
  };
  function add(parent,geo,color,metal=false){
    const mat=color.isMaterial?color:new THREE.MeshStandardMaterial({color,roughness:metal ? .33:.73,metalness:metal ? .28:.03,side:THREE.DoubleSide});
    const m=new THREE.Mesh(geo,mat);
    parent.add(m);
    return m;
  }
  const cad={};
  for(const [name,vertices,faces] of objects){
    if(!(name in colors)||(!calibration&&['FlatPCB','SignalCopper','ReturnCopper','SMAInput','SMAOutput'].includes(name)))continue;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices.flat(),3));
    geo.setIndex(faces.flat());
    geo.computeVertexNormals();
    cad[name]=add(body,geo,colors[name]);
    cad[name].material.flatShading=true;
  }
  function tag(parent,p,text,side='',color=''){
    const el=document.createElement('span');
    el.className='pointer '+side+' '+color;
    el.textContent=text;
    tags.push({parent,p:V(...p),el});
    box.append(el);
  }
  function group(parent=scene){
    const g=new THREE.Group();
    parent.add(g);
    return g;
  }
  function cylinder(parent,a,b,r,tint,segments=28,r2=r){
    const d=V(...b).sub(V(...a));
    const mesh=add(parent,new THREE.CylinderGeometry(r2,r,d.length(),segments),tint,true);
    mesh.position.copy(V(...a)).addScaledVector(d,.5);
    mesh.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());
    return mesh;
  }
  function lead(parent,points,r,color){
    const path=new THREE.CatmullRomCurve3(points.map(p=>V(...p)));
    return add(parent,new THREE.TubeGeometry(path,72,r,18,false),color);
  }
  function cuboid(parent,p,d,tint){
    const m=add(parent,new THREE.BoxGeometry(...d),tint);
    m.position.set(...p);
    return m;
  }
  const metal=0xb8c5ce,gold=0xf3b149,dark=0x1d334b,teal=0x058b86;
  function connector(parent,p,axis,length,r,color,sides=32,end=r){
    return cylinder(parent,p,p.map((v,i)=>v+axis[i]*length),r,color,sides,end);
  }
  function boot(parent,point,axis,load){
    const segment=(from,len,r,tint,sides=30,end=r)=>connector(parent,point.map((v,i)=>v+axis[i]*from),axis,len,r,tint,sides,end);
    segment(0,5,5,metal,6);
    segment(5,2,4.4,gold);
    if(load){
      segment(7,8,4.7,dark);
      segment(15,1.2,4.6,metal);
    }else{
      segment(7,5,3.7,0x466074,30,2);
    }
  }
  let update;
  if(calibration){
    fixturePaths(body);
    const up=[0,1,0],face=[0,0,1];
    boot(body,[0,8,-28],up,false);
    lead(body,[[0,20,-28],[0,31,-30],[0,39,-46],[0,39,-78]],2.05,dark);
    tag(body,[0,38,-57],'IN · P1','','driven');
    const through=group(body),probe=group(body);
    for(const [parent,readHead] of [[through,false],[probe,true]]){
      boot(parent,[0,8,40.7],up,readHead);
      boot(parent,[0,-49,15],face,!readHead);
    }
    lead(through,[[0,20,40.7],[0,32,43],[0,39,56],[0,39,88]],2.15,teal);
    lead(probe,[[0,-49,27],[0,-49,53],[0,-46,72],[0,-28,91]],2.15,teal);
    tag(through,[0,37,61],'OUT · P2','','rx');
    tag(probe,[0,24,40.7],'OUT · 50 Ω');
    tag(through,[0,-49,31],'헤드 · 50 Ω','under');
    tag(probe,[0,-49,46],'헤드 · P2','under','rx');
    update=second=>{through.visible=!second;probe.visible=second};
  }else{
    body.position.set(-91,0,0);
    body.rotation.y=1.03;
    const face=[0,0,1];
    // The jacket is continuous through the aperture. Only the end face exposes the bundle.
    cylinder(body,[0,0,-101],[0,0,91],9.25,0x215679);
    cylinder(body,[0,0,91],[0,0,91.5],8.45,0xe1e7e4);
    for(let j=0;j<7;j++){
      const a=j*Math.PI/3;
      const x=j===6?0:5.35*Math.cos(a),y=j===6?0:5.35*Math.sin(a);
      cylinder(body,[x,y,91.45],[x,y,92],2.31,[0xc43330,0x166e4f,0xd6a125,0x516475,0x2975c3,0xe7e6e2,0x242f42][j]);
      cylinder(body,[x,y,92],[x,y,92.12],1.15,0xe68d46);
    }
    tag(body,[0,-8,-69],'케이블 묶음','under');
    tag(cad.MovingCore,[0,27,5],'분할 코어');
    connector(body,[0,-49,14],face,6,5,metal,6);
    connector(body,[0,-49,20],face,25,5.15,gold);
    for(const z of [20,23,39,42])connector(body,[0,-49,z],face,2,5.8,0x926629);
    connector(body,[0,-49,26],face,12,5.45,0x293c51);
    boot(body,[0,-49,45],face,false);
    tag(body,[0,-52.4,31],'10 dB 감쇠기','under');
    const scope=group();
    scope.position.set(105,-11,-8);
    const shell=0x94a7b6,white=0xbecfda;
    cuboid(scope,[0,0,-13],[146,90,27],shell);
    cuboid(scope,[0,0,1.6],[142,86,3],white);
    cuboid(scope,[-20,6,3.5],[95,66,3],0x253e4b);
    for(const x of [-58,58])cuboid(scope,[x,-47,-12],[15,5,21],dark);
    // The drawing on the display has no numerical scale or measurement data.
    const faceplate=document.createElement('canvas');
    faceplate.width=640;faceplate.height=420;
    const ctx=faceplate.getContext('2d');
    ctx.fillStyle='#112734';ctx.fillRect(0,0,640,420);
    ctx.strokeStyle='#416477';ctx.lineWidth=2;ctx.beginPath();
    for(let x=0;x<=640;x+=64){ctx.moveTo(x,0);ctx.lineTo(x,420)}
    for(let y=10;y<=420;y+=50){ctx.moveTo(0,y);ctx.lineTo(640,y)}
    ctx.stroke();
    ctx.strokeStyle='#ffd356';ctx.lineWidth=5;ctx.beginPath();
    for(let x=0;x<640;x++){
      const amplitude=11+139*Math.exp(-Math.pow((x-310)/92,2));
      ctx.lineTo(x,212+Math.sin(x*.17)*amplitude+Math.sin(x*.49)*amplitude*.12);
    }
    ctx.stroke();
    const display=add(scope,new THREE.PlaneGeometry(89,60),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(faceplate)}));
    display.position.set(-20,6,5.4);
    for(const x of [40,58]){
      for(const y of [28,8,-12]){
        connector(scope,[x,y,3],face,6,6.5,dark);
        connector(scope,[x,y,9],face,1,5.5,y===28?teal:metal);
        cuboid(scope,[x+1,y+3,10],[1.3,4,1],white);
      }
      for(const y of [-26,-34])cuboid(scope,[x,y,4],[11,5,2],0x758e9a);
    }
    for(const x of [-50,-31,-12,7]){
      connector(scope,[x,-35,3],face,5,4.25,metal);
      connector(scope,[x,-35,8],face,1,2.8,x===-50?gold:dark);
    }
    connector(scope,[-50,-35,9],face,8,4.5,metal);
    connector(scope,[-50,-35,17],face,7,3.6,dark,32,2.3);
    body.updateMatrixWorld(true);
    const from=body.localToWorld(V(0,-49,56.5)).toArray();
    lead(scene,[from,[-23,-49,41],[9,-52,53],[39,-51,54],[54,-48,37],[55,-46,15]],2.45,teal);
    tag(scope,[0,42,0],'오실로스코프');
    tag(scope,[-50,-34,19],'50 Ω 입력','under','rx');
    update=open=>{cad.MovingCore.position.y=open?27:0};
  }
  const draw=()=>{
    renderer.render(scene,camera);
    const w=box.clientWidth,h=box.clientHeight;
    for(const {parent,p,el} of tags){
      const q=parent.localToWorld(p.clone()).project(camera);
      el.hidden=!parent.visible||Math.abs(q.x)>1||Math.abs(q.y)>1;
      if(el.hidden)continue;
      const x=(q.x+1)*w/2,y=(1-q.y)*h/2;
      el.style.left=Math.max(el.offsetWidth/2+2,Math.min(w-el.offsetWidth/2-2,x))+'px';
      el.style.top=y+'px';
      el.classList.toggle('down',y<40||(el.classList.contains('under')&&y<h-40));
    }
  };
  function resize(){
    const w=box.clientWidth,h=box.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);
    const unit=calibration?Math.max(205/w,176/h):Math.max(403/w,199/h);
    camera.right=w*unit*.5;camera.left=-camera.right;
    camera.top=h*unit*.5;camera.bottom=-camera.top;
    camera.updateProjectionMatrix();draw();
  }
  function home(){
    orbit.target.copy(calibration?V(0,-6,5):V(0,-12,0));
    camera.position.copy(orbit.target).add(calibration?V(-470,336,235):V(64,152,610));
    camera.zoom=1;
    orbit.update();resize();
  }
  canvas.onkeydown=e=>{
    const axis={ArrowLeft:[0,1,0],ArrowRight:[0,-1,0],ArrowUp:[1,0,0],ArrowDown:[-1,0,0]}[e.key];
    if(axis)camera.position.sub(orbit.target).applyAxisAngle(V(...axis),.14).add(orbit.target);
    else if(['+','=','-'].includes(e.key))camera.zoom=THREE.MathUtils.clamp(camera.zoom*(e.key==='-' ? .86:1.16),.65,5);
    else if(e.key==='Home')home();
    else return;
    e.preventDefault();camera.updateProjectionMatrix();orbit.update();draw();
  };
  reset.hidden=false;
  reset.onclick=home;
  orbit.addEventListener('change',draw);
  placeholder.hidden=true;
  box.prepend(canvas);
  update(false);
  home();
  new ResizeObserver(resize).observe(box);
  return value=>{update(value);draw()};
}

function diagramControls(){
  const options=[...document.querySelectorAll('.choices button')];
  const open=document.getElementById('openCore');
  const defaults={cal:false,use:false};
  const figures={};
  function set(mode,value){
    defaults[mode]=value;
    if(figures[mode])figures[mode](value);
    else document.querySelector('#'+mode+'Scene img').src='views/'+mode+'-'+Number(value)+'.png';
  }
  options.forEach((b,i)=>b.onclick=()=>{
    options.forEach((o,j)=>o.setAttribute('aria-pressed',String(i===j)));
    set('cal',!!i);
  });
  open.onclick=()=>{
    const next=!defaults.use;
    set('use',next);
    open.setAttribute('aria-pressed',String(next));
    open.textContent=next?'코어 닫기':'코어 열기';
  };
  return (mode,objects)=>{
    figures[mode]=probeDiagram(objects,mode);
    set(mode,defaults[mode]);
  };
}

'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const states = {
    center:[0,43,'중앙에서 기준값 기록','전류를 비교한 뒤 코어를 완전히 열고 같은 자리에 다시 닫는다. 5회 이상 반복한다.'],
    edge:[8,43,'위치에 따른 차이','신호선을 가장자리로 옮겼다가 중앙으로 돌려놓는다. 각 위치에서 CH2 기준으로 CH1의 변화를 비교한다.'],
    outside:[43,56,'직접 유입 확인','두 선 모두 밖에 둔다. 신호를 켠 상태의 잔류 출력과 끈 상태의 잡음을 따로 기록한다.'],
    pair:[-4.5,4.5,'왕복 전류 상쇄','두 선을 함께 통과시킨다. 두 전류의 크기가 같고 방향이 반대라면 프로브 출력은 작아진다.']
  };
  const area = $('model');
  const photo = area.querySelector('img');
  let setModel;
  function choose(mode){
    const [a,b,title,copy] = states[mode];
    document.querySelectorAll('button[data-mode]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode)));
    $('testTitle').textContent=title;
    $('testText').textContent=copy;
    $('go').setAttribute('transform','translate(125 '+(a>30?18:87-a*2.46)+')');
    $('back').setAttribute('transform',b>50?'translate(90 15)':'translate(125 '+(b>30?13:87-b*2.46)+')');
    area.dataset.mode=mode;
    photo.alt=title+' · 코어와 두 전선의 위치를 보여 주는 설계 모형';
    if(setModel)setModel(mode);
    else photo.src=mode+'.png';
  }
  document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>choose(btn.dataset.mode));
  choose('center');
  try{
    const R=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    const V=(...args)=>new THREE.Vector3(...args);
    R.setPixelRatio(Math.min(2,devicePixelRatio));
    const world=new THREE.Scene();
    const cam=new THREE.OrthographicCamera(-1,1,1,-1,1,1900);
    const ctl=new THREE.OrbitControls(cam,R.domElement);
    ctl.enablePan=false;
    ctl.minZoom=.65;ctl.maxZoom=5;
    const canvas=R.domElement;
    canvas.tabIndex=0;
    canvas.setAttribute('aria-label','코어와 전선 3D. 방향키로 회전, 더하기와 빼기로 확대와 축소, Home 키로 시점 초기화');
    const paint={FixedCore:0x263d49,MovingCore:0x374f5a,Winding:0xf28737,PCB:0x178676,SMAEnvelope:0xe3a140};
    world.add(new THREE.HemisphereLight(0xffffff,0xd8e4ef,.77));
    for(const [x,y,z,k] of [[-4,7,5,.78],[3,7,-2,.48],[5,-2,3,.21]]){
      const light=new THREE.DirectionalLight(0xfffcf6,k);
      light.position.set(x,y,z);world.add(light);
    }
    function mesh(geo,color,metal=false){
      const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:metal ? .38 : .7,metalness:metal ? .22 : .04,side:THREE.DoubleSide}));
      world.add(m);return m;
    }
    for(const [name,pts,tri] of headCAD.objects){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pts.flat(),3));
      geo.setIndex(tri.flat());geo.computeVertexNormals();
      mesh(geo,paint[name],name==='SMAEnvelope').material.flatShading=true;
    }
    const tube=(pts,r,c)=>mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),60,r,18,false),c);
    const cableTip=(z,len,r,color,n=24)=>{
      const m=mesh(new THREE.CylinderGeometry(r,r,len,n),color,true);
      m.rotation.x=Math.PI/2;m.position.set(0,-49,z+len/2);
    };
    cableTip(15,6,5,0xc2ccd1,6);
    cableTip(21,24,4.5,0xe0a146);
    cableTip(25,14,5,0x233f4a);
    cableTip(45,5,5,0xc2ccd1,6);
    tube([[0,-49,50],[0,-49,63],[9,-49,76],[26,-49,85]],2.4,0x14806e);
    const wires=[];
    const draw=()=>R.render(world,cam);
    setModel=mode=>{
      while(wires.length){
        const w=wires.pop();
        world.remove(w);w.geometry.dispose();w.material.dispose();
      }
      const [a,b]=states[mode];
      for (const [y,sign,color] of [[a,1,0xe2731c],[b,-1,0x8052b2]]){
        const rest=sign===1?0:26;
        const z=6.35;
        const wire=tube([[0,rest,z-86],[0,rest,z-78],[0,y,z-40],[0,y,z-19],[0,y,z+19],[0,y,z+40],[0,rest,z+78],[0,rest,z+86]],1.8,color);
        wires.push(wire);
        for (const dz of [-24,24]){
          const arrow=mesh(new THREE.ConeGeometry(4.3,10,24),color);
          arrow.position.set(0,y,z+dz);arrow.rotation.x=sign*Math.PI/2;
          wires.push(arrow);
        }
      }
      draw();
    };
    const resize=()=>{
      const w=area.clientWidth,h=area.clientHeight;
      if(w<1||h<1)return;
      R.setSize(w,h,false);
      const sy=Math.max(72,86*h/w),sx=sy*w/h;
      Object.assign(cam,{left:-sx,right:sx,top:sy,bottom:-sy});
      cam.updateProjectionMatrix();draw();
    };
    const home=()=>{
      ctl.target.set(0,-5,6.35);
      cam.position.set(-220,88,172);cam.zoom=1;
      cam.updateProjectionMatrix();ctl.update();draw();
    };
    canvas.onkeydown=e=>{
      const axis={ArrowLeft:[0,1,0],ArrowRight:[0,-1,0],ArrowUp:[1,0,0],ArrowDown:[-1,0,0]}[e.key];
      if(axis)cam.position.sub(ctl.target).applyAxisAngle(V(...axis),.14).add(ctl.target);
      else if(['+','=','-'].includes(e.key))cam.zoom=THREE.MathUtils.clamp(cam.zoom*(e.key==='-' ? .86 : 1.16),.65,5);
      else if(e.key==='Home')home();
      else return;
      e.preventDefault();cam.updateProjectionMatrix();ctl.update();draw();
    };
    area.append(canvas);
    $('home').hidden=false;$('home').onclick=home;
    photo.hidden=true;
    ctl.addEventListener('change',draw);
    resize();home();setModel(area.dataset.mode);
    new ResizeObserver(resize).observe(area);
    $('how').textContent='설계 3D · 드래그로 회전';
  }catch(error){
    setModel=null;photo.hidden=false;
    $('how').textContent='설계 모형 · 고정 시점';
    $('home').hidden=true;
    area.querySelector('canvas')?.remove();
  }
})();

'use strict';

// One A19 mesh set for the manual and the step viewer. XYZ is in mm, Y is up.
async function probeCAD(stage,prepare,objects){
  if(!objects){
    const response=await fetch('assembly-a19.json');
    if(!response.ok) throw new Error('A19 CAD');
    objects=(await response.json()).objects;
  }
  const scene=new THREE.Scene();
  const overlay=prepare?.(objects,scene);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const canvas=renderer.domElement;

  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','조립 CAD. 방향키로 회전, 더하기와 빼기로 확대 및 축소, Home으로 초기화');
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,1,2400);
  const controls=new THREE.OrbitControls(camera,canvas);
  controls.enablePan=false;controls.minZoom=.55;controls.maxZoom=6;
  const ambient=new THREE.HemisphereLight(0xffffff,0xc6d4dc,.57);
  scene.add(ambient);
  for(const [x,y,z,strength] of [[-2,5,3,.71],[2,3,-3,.36]]){
    const light=new THREE.DirectionalLight(0xffffff,strength);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const core=['FixedCore','MovingCore'];
  function color(name){
    if(core.includes(name)) return 0x273846;
    if(name==='Winding')return 0xe67123;
    if(name==='ReturnCopper')return 0x328963;
    if(name==='SignalCopper')return 0xffb136;
    if(/SMA/.test(name))return 0xd8a647;
    if(/^(FlatPCB|PCB)$/.test(name))return 0x328059;
    if(/Screw|Nut|Washer|Closure|Follower|bolt|screw|nut/.test(name))return 0xa4b6bf;
    if(/Jaw|DriveYoke/.test(name))return 0xe0a355;
    if(/Keeper|Lower|Upper/.test(name))return 0x568b97;
    return 0x16776f;
  }
  const parts=[];
  function addParts(rows){
    for(const [name,points,triangles] of rows){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
      geo.setIndex(triangles.flat());
      geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:color(name),roughness:.72,metalness:.11,side:THREE.DoubleSide,flatShading:true}));
      mesh.name=name;
      geo.computeBoundingBox();
      mesh.visible=false;
      scene.add(mesh);
      parts.push(mesh);
    }
  }
  addParts(objects);

  stage.append(canvas);
  let width=1,height=1,reset;
  const labels=[];
  function draw(){
    renderer.render(scene,camera);
    for(const {part,anchor,label} of labels){
      const v=anchor.clone().add(part.position).project(camera);
      label.hidden=Math.abs(v.x)>1||Math.abs(v.y)>1||canvas.hidden;
      label.style.left=(v.x+1)*50+'%';
      label.style.top=(1-v.y)*50+'%';
      label.classList.toggle('below',v.y>.52);
    }
  }
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h) return;
    renderer.setSize(w,h,false);
    const span=Math.max(width/w,height/h);
    camera.left=-w*span/2; camera.right=-camera.left;
    camera.top=h*span/2; camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    draw();
  }
  new ResizeObserver(resize).observe(stage);
  controls.addEventListener('change',draw);
  canvas.onkeydown=e=>{
    const axis={ArrowLeft:[0,1,0],ArrowRight:[0,-1,0],ArrowUp:[1,0,0],ArrowDown:[-1,0,0]}[e.key];
    if(axis) camera.position.sub(controls.target).applyAxisAngle(new THREE.Vector3(...axis),.13).add(controls.target);
    else if(['+','=','-'].includes(e.key))camera.zoom=THREE.MathUtils.clamp(camera.zoom*(e.key==='-' ? .87 : 1.15),.55,6);
    else if(e.key==='Home') reset();
    else return;
    e.preventDefault();
    camera.updateProjectionMatrix();controls.update();draw();
  };

  function move(fraction){
    for(const part of parts) if(part.visible) part.position.copy(part.userData.shift).multiplyScalar(fraction);
    draw();
  }
  // Fit both ends of the exploded view once so the camera stays put during slider input.
  function show(style,direction,fraction=0,focus=null){
    const eye=new THREE.Vector3(...direction).normalize();
    const right=new THREE.Vector3().crossVectors(camera.up,eye).normalize();
    const up=new THREE.Vector3().crossVectors(eye,right);
    const bounds=new THREE.Box3();
    for(const tag of labels) tag.label.remove();
    labels.length=0;
    let count=0;
    for(const part of parts){
      const group=style(part.name);
      part.visible=!!group;
      if(!group) continue;
      count++;
      const shift=new THREE.Vector3(...(group.shift||[0,0,0]));
      part.userData.shift=shift;
      part.position.copy(shift).multiplyScalar(fraction);
      part.material.color.setHex(group.tint??color(part.name));
      const {min,max}=part.geometry.boundingBox;
      if(group.label){
        const label=document.createElement('span');
        label.className='cad-tag';
        label.textContent=group.label;
        const anchor=part.geometry.boundingBox.getCenter(new THREE.Vector3());
        if(part.name==='SMAEnvelope') anchor.z=max.z;
        else anchor.y=max.y;
        stage.append(label);
        labels.push({part,anchor,label});
      }
      for(const x of [min.x,max.x]) for(const y of [min.y,max.y]) for(const z of [min.z,max.z]){
        const v=new THREE.Vector3(x,y,z);
        for(const q of [v,v.clone().add(shift)]) {
          bounds.expandByPoint(new THREE.Vector3(q.dot(right),q.dot(up),q.dot(eye)));
        }
      }
    }
    if(!count) throw new Error('Empty assembly');
    const c=bounds.getCenter(new THREE.Vector3());
    const center=right.multiplyScalar(c.x).addScaledVector(up,c.y).addScaledVector(eye,c.z);
    const size=bounds.getSize(new THREE.Vector3());
    width=size.x*1.09; height=size.y*1.09;
    overlay?.select(parts,focus);
    if(focus){
      if(focus.center){
        center.set(...focus.center);
        width=focus.width;
        height=focus.height;
      }
      for(const {title,point,side} of focus.tags){
        const label=document.createElement('span');
        label.className='cad-tag joint '+side;
        label.textContent=title;
        stage.append(label);
        labels.push({part:scene,anchor:new THREE.Vector3(...point),label});
      }
    }
    reset=()=>{
      controls.target.copy(center);
      camera.position.copy(center).addScaledVector(eye,850);
      camera.zoom=1;
      controls.update();
      resize();
    };
    reset();
  }
  function hide(hidden){
    canvas.hidden=hidden;
    for(const tag of labels) tag.label.hidden=hidden;
  }
  function solder(done){
    overlay.finish(done);
    draw();
  }
  return {show,move,canvas,hide,solder,addParts,reset:()=>reset()};
}

'use strict';

// Coordinates in the A19 assembly frame. Finished drills and pad diameters
// follow the A04 / A03 SMA R2 PCB footprints. Fillets are illustrations.
const joints={
  head:{origin:[0,-49,4.75],axis:[0,0,-1],eye:[-.16,.36,-1]},
  coil:{origin:[0,-38.5,6.35],axis:[0,0,1],eye:[.08,-.36,1]},
  input:{origin:[0,-1.99,-28],axis:[0,-1,0],eye:[.12,-1,.43]},
  output:{origin:[0,-1.99,40.7],axis:[0,-1,0],eye:[.12,-1,.43]}
};

function jointView(id,done){
  const {origin:[x,y,z],axis,eye}=joints[id];
  const point=(dx,dy,h)=>[x+dx,y+axis[1]*h+(axis[2]?dy:0),z+axis[2]*h+(axis[1]?dy:0)];
  const coil=id==='coil';
  return {
    id,done,eye,center:point(0,0,coil ? .3:1),width:coil?8.3:16.5,height:coil?5:10.8,
    tags:coil?[
      {title:'S+',point:point(-1.27,0,.32),side:'left'},
      {title:'S−',point:point(1.27,0,.32),side:'right'}
    ]:[
      {title:'중심핀',point:point(0,0,2.3),side:'left'},
      {title:'접지 ×4',point:point(id==='head'?-2.54:2.54,2.54,2.3),side:'right'}
    ]
  };
}

function solderOverlay(objects,scene){
  const offsets=[[0,0],[-2.54,-2.54],[2.54,-2.54],[-2.54,2.54],[2.54,2.54]];
  // Replace only the drill loops in this viewer's in-memory copy. A19 used
  // 1.50/1.70 mm clearances. The fixture also has a 0.025 mm barrel wall.
  for(const [name,points] of objects){
    const head=name==='PCB';
    if(!head&&!['FlatPCB','SignalCopper','ReturnCopper'].includes(name)) continue;
    const v=head?1:2;
    for(const p of points){
      const center=head?-49:p[2]<0?-28:40.7;
      for(const [x,y] of offsets){
        const dx=p[0]-x,dy=p[v]-center-y;
        const r=Math.hypot(dx,dy);
        const ref=x ? .85:.75;
        if(Math.abs(r-ref)>.001&&(head||Math.abs(r-ref+.025)>.001)) continue;
        // Leave room under the plated sleeve to avoid coplanar faces.
        const scale=1+(.225+.006)/r;
        p[0]=x+dx*scale;p[v]=center+y+dy*scale;
        break;
      }
    }
  }

  const land=new THREE.MeshStandardMaterial({color:0xf0b442,metalness:.17,roughness:.47,side:THREE.DoubleSide});
  const tin=new THREE.MeshPhongMaterial({color:0xdae3eb,specular:0xffffff,shininess:32,side:THREE.DoubleSide});
  const boards={};
  const fills={};
  function turn(parent,profile,material,x,dy,tilt){
    const path=profile.map(([r,h])=>new THREE.Vector2(r,h));
    const item=new THREE.Mesh(new THREE.LatheGeometry(path,64),material);
    item.rotation.x=tilt;
    item.position.set(x,tilt===Math.PI?0:dy,tilt===Math.PI?dy:0);
    parent.add(item);
  }
  for(const [id,{origin,axis}] of Object.entries(joints)){
    const coil=id==='coil';
    const tilt=axis[2]?axis[2]*Math.PI/2:Math.PI;
    const board=boards[id]=new THREE.Group();
    const fill=fills[id]=new THREE.Group();
    board.position.set(...origin);
    board.add(fill);
    scene.add(board);
    for(const [x,y] of coil?[[-1.27,0],[1.27,0]]:offsets){
      const hole=coil ? .4:x?1.05:.95;
      const radius=coil ? .9:x?1.55:1.4;
      const depth=axis[2]?1.6:1.58;
      turn(board,[[radius,0],[radius,.026],[hole,.026],[hole,-depth-.026],[radius,-depth-.026],[radius,-depth]],land,x,y,tilt);
      const pin=coil ? .193:x ? .65:.635;
      const rim=radius*.93, rise=coil ? .59:1.08;
      const profile=[[pin,0],[rim,0],[rim,.033]];
      for(let i=1;i<=18;i++){
        const t=i/18;
        profile.push([pin+(rim-pin)*(1-t)**2,.033+rise*t*t]);
      }
      turn(fill,profile,tin,x,y,tilt);
    }
  }
  let selected;
  function finish(done){
    if(selected) fills[selected].visible=done;
  }
  function select(parts,focus){
    selected=focus?.id;
    const visible=new Set(parts.filter(p=>p.visible).map(p=>p.name));
    for(const [id,board] of Object.entries(boards)){
      board.visible=visible.has(id==='coil'||id==='head'?'PCB':'FlatPCB');
      fills[id].visible=false;
    }
    finish(focus?.done);
  }
  return {select,finish};
}

// Original town kit. Shared atlases cover plaster, timber, roofs and joinery.
import {damagedGeometry} from './ruins.js';
import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';

import {elevations,rises,lotPoint,localPoint,districts,sectorKey} from './city-plan.js';
import {frontages} from './frontages.js';
import {buildInteriors} from './interiors.js';
import {viewDistances} from './graphics.js';
export {EXTENT,lots,districtAt,lotPoint,localPoint} from './city-plan.js';
export const UPPER_FLOOR=3.26;
const W=10,D=11,door=2.6;
export function stairLevel(b,x,z){
 if(!b.upper)return null;
 const {x:lx,z:lz}=localPoint(b,x,z);
 if(lx< -4.65||lx> -2.9||lz< -3.9||lz>3.45)return null;
 return UPPER_FLOOR*T.MathUtils.clamp((lz+3.9)/6.65,0,1);
}
function atlasUV(geometry,tile){
 const uv=geometry.getAttribute('uv');const col=tile%4,row=Math.floor(tile/4);
 for(let i=0;i<uv.count;i++)uv.setXY(i,(col+.010+.980*uv.getX(i))/4,(3-row+.010+.980*uv.getY(i))/4);
 return geometry;
}
function prototype(kind,detail){
 const geos=[],hulls=[],transform=new T.Object3D(),h=elevations[kind],rh=rises[kind],upper=kind%3===1,balcony=kind%3!==0;
 function add(g,t,x,y,z,rx=0,ry=0,rz=0,solid=false){
  if(g.index)g=g.toNonIndexed();
  transform.position.set(x,y,z);transform.rotation.set(rx,ry,rz);transform.updateMatrix();
  g.applyMatrix4(transform.matrix);atlasUV(g,t);geos.push(g);if(solid)hulls.push(g);
 }
 function box(t,x,y,z,w,ht,d,solid=false,ry=0){add(new T.BoxGeometry(w,ht,d),t,x,y,z,0,ry,0,solid);}
 function beam(a,b,size,t=10){
  const av=new T.Vector3(...a),bv=new T.Vector3(...b),vec=bv.clone().sub(av);
  const g=new T.BoxGeometry(size,vec.length(),size);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),vec.normalize()));
  const p=av.lerp(bv,.5);add(g,t,p.x,p.y,p.z);
 }
 function tri(points,t,uvs=[0,0,1,0,.5,1]){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeVertexNormals();add(g,t,0,0,0,0,0,0,true);
 }
 const gableT=kind===3||kind===5?9:kind===7?4:11,roofT=kind%2?13:8;
 const shaftBottom=h+rh*.55-.20,shaftTop=h+rh+1.20;
 const shaft=(shaftBottom+shaftTop)*.5;
 function windowFront(x,y,z,w,ht,side,arched){
  if(detail===1){box(13,x,y,z,w,ht,.044);box(9,x,y-ht*.5-.045,z+side*.10,w+.19,.14,.24);return;}
  if(arched){
   const outline=new T.Shape();
   outline.moveTo(-w/2,-ht*.5);outline.lineTo(w/2,-ht*.5);
   outline.lineTo(w/2,ht*.5-w*.45);
   outline.absellipse(0,ht*.5-w*.45,w/2,w*.45,0,Math.PI,false);
   outline.lineTo(-w/2,-ht*.5);
   add(new T.ShapeGeometry(outline,5),13,x,y,z);
  }else box(13,x,y,z,w,ht,.038);
  box(9,x,y-ht*.5-.06,z+side*.11,w+.23,.14,.26);
  for(const sign of [-1,1])box(10,x+sign*w*.5,y-(arched?.12:0),z+side*.026,.093,ht-(arched?w*.32:0),.09);
  if(!arched)box(10,x,y+ht*.5,z+side*.026,w+.1,.098,.09);
  box(10,x,y-(arched?.08:0),z+side*.032,.055,ht-(arched?.22:0),.075);
  box(10,x,y-ht*.17,z+side*.033,w,.056,.075);
 }
 function elevation(sign){
  const z=sign*5.56,ornate=kind===1||kind===7,stone=kind===3||kind===5;
  const floors=Math.floor((h-4.1)/3.1);
  for(let floor=1;floor<=floors;floor++){
   const height=4.62+floor*2.7;
   if(height+.48>=h)break;
   const sill=height-.58;
   box(stone?9:10,0,sill-.19,z,10.26,.14,.21);
   for(const x of (kind%3===0?[-3.29,0,3.29]:[-3.32,-1.30,1.30,3.32])){
    windowFront(x,height,z+sign*.16,kind===4?.72:1.04,.93,sign,ornate);
   }
  }
  if(kind%2===0){
   const y=3.28;
   for(const side of [-1,1])for(const x of [1.71,3.8]){
    const xx=side*x;
    box(10,xx,y+.92,z,.20,2.1,.20);
    const start=xx-side*.86;
    if(kind===0||kind===4)beam([start,y+.13,z],[xx,y+1.79,z],.145);
   }
  }else{
   const tile=stone?9:10;
   box(tile,0,3.32,z,10.36,.27,.25);
   box(tile,0,h-.19,z,10.34,.22,.21);
   for(const x of [-4.78,4.78])box(tile,x,(h+3.45)*.5,z,.27,h-3.45,.29);
  }
  for(const x of (kind===4||kind===7?[-3.14,-1.69,1.69,3.14]:[-3.26,3.26])){
   if(h>4.25)windowFront(x,Math.min(h-.63,4.53),z+sign*.16,kind===4?.72:1.04,kind===7?1.31:.98,sign,ornate||stone);
  }
  if(kind===2||kind===6){
   for(const side of [-1,1])beam([side*1.35,h+.21,z],[side*3.90,h-.91,z],.15);
  }else if(kind===3||kind===7)windowFront(0,h+rh*.36,z+sign*.025,.79,.78,sign,true);
  if(detail<2)return;
  for(const x of [-1.62,1.62]){
   box(stone?9:10,x,1.34,z+sign*.13,.19,2.68,.22);
   box(9,x,.16,z+sign*.16,.34,.33,.31);
  }
  for(const x of [-3.34,3.34]){
   if(kind===1||kind===2||kind===6){
    box(10,x,3.57,z+sign*.26,1.41,.22,.45);
    for(let i=0;i<5;i++){
     const flower=new T.IcosahedronGeometry(.13+i%2*.03,0);
     add(flower,i%2?14:15,x+i*.24-.48,3.75+i%2*.07,z+sign*.29,0,i);
    }
   }else if(stone){
    for(let j=0;j<4;j++)box(9,x,.43+j*.58,z+sign*.045,.65-j*.05,.21,.08);
   }
  }
  if(kind===1||kind===7){
   for(const x of [-2.4,2.4])beam([x,3.29,z],[x,3.29,z+sign*.63],.16);
  }
 }
 if(detail===0){
  box(gableT,0,h/2,0,W,h,D);
  for(const sign of [-1,1]){
   const edge=sign*5.55;
   tri([0,h+rh,-6,edge,h,-6,edge,h,6],roofT);
   tri([0,h+rh,-6,edge,h,6,0,h+rh,6],roofT);
   tri([-5,h,sign*5.5,5,h,sign*5.5,0,h+rh,sign*5.5],11);
   const gz=sign*5.53;
   box(10,0,h-.15,gz,10.2,.22,.16);
   box(10,0,h+rh*.35,gz,.18,rh*.70,.15);
    for(const x of [-3.23,3.23])box(13,x,Math.min(h-.62,4.53),gz,1.18,.97,.16);
  }
  box(9,kind%2?2:-2,shaft,-2,.84,shaftTop-shaftBottom,.76);
  return {visible:mergeGeometries(geos,false)};
 }
 for(const sign of [-1,1]){
  const z=sign*(D/2-.15);
  for(const half of [-1,1])box(9,half*(W+door)/4,1.6,z,(W-door)/2,3.2,.3,true);
  // Actual window apertures on both long walls.
  const sideX=sign*(W/2-.15);
  box(9,sideX,.54,0,.3,1.08,D,true);box(9,sideX,2.77,0,.3,.86,D,true);
  let windowEdge=-D/2;
  for(const mid of [-3.65,0,3.65,6.12]){
   const end=Math.min(D/2,mid-.62);
   if(end>windowEdge)box(9,sideX,1.71,(end+windowEdge)/2,.3,1.26,end-windowEdge,true);
   windowEdge=mid+.62;
  }
  if(upper&&sign===1){
   for(const half of [-1,1])box(gableT,half*(W+door)/4,4.52,z,(W-door)/2,2.68,.34,true);
   box(gableT,0,(h+5.85)/2,z,W+.24,h-5.85,.34,true);
  }else box(gableT,0,(h+3.18)/2,z,W+.24,h-3.18,.34,true);
  box(kind%3===0?kind:(kind+4)%8,sign*(W/2-.02),(h+3.18)/2,0,.34,h-3.18,D+.1,true);
  tri([-5,h,z,5,h,z,0,h+rh,z],11);
  const edge=sign*5.55,za=-6,zb=6;
  tri([0,h+rh,za,edge,h-.10,za,edge,h-.10,zb],roofT,[0,0,1,0,1,1]);
  tri([0,h+rh,za,edge,h-.10,zb,0,h+rh,zb],roofT,[0,0,1,1,0,1]);
  if(detail>0){
   box(10,0,3.2,sign*5.52,10.4,.25,.27,true);
   box(10,sign*5.13,3.2,0,.24,.26,11.3,true);
   box(10,sign*5.52,h-.13,0,.2,.22,12.1,true);
   beam([-5.45,h-.08,sign*5.75],[0,h+rh,sign*5.75],.22);
   beam([0,h+rh,sign*5.75],[5.45,h-.08,sign*5.75],.22);
   for(const dx of [-2.4,0,2.4])box(10,dx,h+rh*(1-Math.abs(dx)/5)*.49,sign*5.58,.13,rh*(1-Math.abs(dx)/5),.13);
   // Door leaves are animated independently of the static building shell.
   for(const dx of [-1.42,1.42])box(10,dx,1.5,sign*5.64,.17,3,.21);
   box(10,0,2.87,sign*5.64,3,.29,.22);
   elevation(sign);
  }
 }
 if(kind===5){
  box(10,1.56,.025,0,6.83,.05,10.96,true);
  box(10,-3.39,.025,4.87,3.10,.05,1.24,true);
  box(10,-3.39,.025,-4.75,3.10,.05,1.45,true);
  box(9,0,-3.12,0,9.94,.18,10.95,true);
  for(const s of [-1,1]){box(9,s*4.85,-1.5,0,.30,3.1,11,true);box(9,0,-1.51,s*5.36,9.9,3.1,.28,true);}
  if(detail===2){for(let i=0;i<18;i++)box(9,-3.35,-(i+.5)*3.05/18-.10,4.05-i*.39,3.05,.2,.41);
   for(const dx of [1.15,3.2])add(new T.CylinderGeometry(.56,.56,1.07,12),10,dx,-2.53,-2.4);}
 }else box(10,0,.025,0,9.9,.05,10.96);
 if(kind===1){
  const loft=h-.7;
  box(10,-1.18,loft-.12,0,7.53,.24,10.73,true);
  box(10,3.67,loft-.12,-4.89,2.13,.24,.99,true);
  if(detail===2){for(let i=0;i<28;i++)box(10,3.65,UPPER_FLOOR+(i+1)*(loft-UPPER_FLOOR)/28-.11,3.86-i*.282,1.98,.22,.33);
   box(14,-2,loft+.4,1.8,1.14,.8,1.2);box(10,-2.7,loft+.27,3,1.22,.54,1.1);}
 }
 if(upper){
  box(10,1.04,UPPER_FLOOR-.1,0,7.86,.2,10.7,true);
  box(10,-3.92,UPPER_FLOOR-.1,4.42,2.14,.2,1.85,true);
  if(detail===2){
   for(let i=0;i<16;i++)box(10,-3.78,(i+1)*UPPER_FLOOR/16-.09,-3.73+i*.416,1.62,.18,.45);
   beam([-2.91,1,-3.9],[-2.91,4.2,2.8],.085);
  }
 }else if(detail>0)box(10,0,3.22,0,9.92,.16,10.9,true);
 box(9,kind%2?2:-2,shaft,-2,.84,shaftTop-shaftBottom,.76,true);
 box(15,kind%2?2:-2,h+rh+1.19,-2,1.04,.22,.94,true);
 if(balcony){
  const by=UPPER_FLOOR,bz=6.12;
  box(10,.7,by-.12,bz,4.2,.25,1.7,true);
  if(detail){
   box(10,.7,by+.9,bz+.79,4.35,.13,.13,true);
   for(let k=0;k<8;k++)box(10,-1.32+k*.575,by+.43,bz+.79,.09,.93,.09);
   for(const x of [-1.15,2.55])beam([x,by-1.1,5.5],[x,by-.18,6.8],.19);
  }
 }
 if(detail===2){
  // These trim pieces are decorative and never enter the aiming or collision hull.
  for(const sign of [-1,1]){
   for(const z of [-3.65,0,3.65]){
    box(9,sign*5.15,.98,z,.48,.16,1.58);
    box(10,sign*5.14,2.4,z,.25,.18,1.57);
   }
   for(const x of [-3.95,3.95])box(15,x,.25,sign*5.54,1.45,.44,.28);
   for(const z of [-3.8,3.8])beam([sign*5.04,h-.62,z],[sign*5.54,h-.24,z],.18);
  }
  // Shutters, gutters, projecting bays, trade signs, joinery and interior furniture.
  for(const sign of [-1,1]){
   box(13,sign*5.58,h-.17,0,.17,.17,12.2);
   box(13,sign*5.19,h*.5,4.94,.13,h,.13);
   for(const z of [-3.65,0,3.65]){
    box(12,sign*5.13,1.68,z-.82,.13,1.43,.37);box(12,sign*5.13,1.68,z+.82,.13,1.43,.37);
    box(10,sign*5.07,1.69,z,.10,.08,1.25);box(10,sign*5.07,1.69,z,.10,1.34,.075);
   }
  }
  if(kind===1||kind===3||kind===7){
   const bay=new T.CylinderGeometry(1.13,.88,2.6,8);add(bay,kind,5.1,h-1.3,1.7,0,.2);
   add(new T.ConeGeometry(1.45,1.55,8),roofT,5.1,h+.62,1.7);
  }else{
   for(const x of [-2.65,2.65]){box(11,x,h+rh*.54,0,1.46,1.6,1.4);
    const g=new T.ConeGeometry(1.33,1.42,4);add(g,roofT,x,h+rh*.54+1.32,0,0,Math.PI/4);}
  }
  beam([2.8,3.05,5.58],[2.8,3.05,7.1],.11);box(14,2.8,2.56,6.65,.11,.72,.91);
  box(10,2.85,.88,-.75,1.78,.16,2.2);
  for(const x of [2.18,3.52])for(const z of [-1.63,.14])box(10,x,.4,z,.12,.8,.12);
  box(14,.4,.068,0,2.1,.03,6.95);box(10,4.33,1.18,-2.5,.7,.16,3.05);
  box(14,3.92,1.54,-2.6,.42,.65,.59);box(12,-3.3,.77,4.35,1.25,1.5,.61);
  // Ceramic ware and work supplies vary by the trade of the house.
  const pot=(x,y,z,size,t=9)=>{const points=[[.12,0],[.27,.08],[.31,.33],[.20,.49],[.14,.54],[.17,.6]].map(([r,h])=>new T.Vector2(r*size,h*size));add(new T.LatheGeometry(points,12),t,x,y,z);};
  pot(2.75,.968,-.9,.83);pot(3.32,.968,-.35,.49,13);
  box(10,3.2,.53,1.18,1.16,.12,.76);for(const x of [2.76,3.64])for(const z of [.93,1.43])box(10,x,.24,z,.11,.48,.1);
  box(10,3.2,1.01,1.52,1.13,.66,.09);
  for(let i=0;i<4;i++)box(12,2.83+i*.245,1.02,1.58,.079,.51,.035);
  for(const side of [-1,1])for(let i=0;i<5;i++)box(10,-2.16+i*.18,.092,side*3.11,.065,.028,.22);box(10,4.33,1.95,-2.5,.7,.12,3.05);
  if(kind%3===0){for(let i=0;i<5;i++)pot(4.26,1.31,-3.55+i*.5,.56,i%2?9:13);}
  else if(kind%3===1){for(let i=0;i<6;i++)box(i%2?14:10,4.3,1.54,-3.4+i*.19,.41,.52+i%3*.06,.13);}
  else{for(let i=0;i<3;i++){const roll=new T.CylinderGeometry(.19,.19,.64,12);add(roll,i%2?14:11,4.27,1.48,-3.28+i*.51,0,0,Math.PI/2);}}
  box(9,-3.7,.66,-4.55,1.3,1.32,.65);box(10,-3.7,1.4,-4.55,1.55,.16,.78);
  box(15,1.65,2.2,4.93,.27,.48,.27);box(10,1.65,2.49,4.93,.36,.10,.36);
  if(upper){box(14,2.6,3.63,-2.8,1.4,.62,2.45);box(10,3.03,4.49,2.6,2.0,.13,1.25);}
 }
 return {visible:mergeGeometries(geos,false),hull:mergeGeometries(hulls,false)};
}

export function buildBoroughs(scene,map,lots){
 const material=new T.MeshStandardMaterial({map,roughness:.92,normalScale:new T.Vector2(.75,.75),side:T.DoubleSide});
 const economical=new T.MeshLambertMaterial({map,side:T.DoubleSide});
 const hullMaterial=new T.MeshBasicMaterial({side:T.DoubleSide});
 const families=elevations.map((_,kind)=>[0,1,2].map(lod=>prototype(kind,lod)));
 const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=64;
 const ctx=shadeCanvas.getContext('2d'),pix=ctx.createImageData(64,64);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const d=Math.hypot(Math.max(0,Math.abs(x-31.5)-20),Math.max(0,Math.abs(y-31.5)-20));
  const i=(y*64+x)*4;
  pix.data[i]=28;pix.data[i+1]=27;pix.data[i+2]=21;pix.data[i+3]=Math.round(128*Math.max(0,1-d/10.5)**1.65);
 }
 ctx.putImageData(pix,0,0);const contactMap=new T.CanvasTexture(shadeCanvas);
 contactMap.colorSpace=T.SRGBColorSpace;
 const contact=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),lots.length);
 contact.frustumCulled=false;contact.count=0;contact.renderOrder=1;scene.add(contact);
 const pose=new T.Object3D();
 for(const b of lots){
  pose.position.set(b.x,b.base+.027,b.z);pose.rotation.y=b.angle;
  pose.scale.set(b.lw*1.48,1,b.ld*1.48);pose.updateMatrix();b.contactMatrix=pose.matrix.clone();
 }
 const groups=[],proxies=[],matrix=new T.Matrix4(),scale=new T.Vector3(),q=new T.Quaternion(),p=new T.Vector3();
 for(let k=0;k<families.length;k++){
  const members=lots.filter(b=>b.kind===k);
  const levels=families[k].map((asset,lod)=>{
   const batch=new T.InstancedMesh(asset.visible,material,members.length);
   batch.name='Quartier-'+k+'-LOD'+lod;batch.count=0;batch.frustumCulled=false;batch.receiveShadow=true;batch.castShadow=lod===2;
   scene.add(batch);return batch;
  });
  for(const b of members){
   q.setFromAxisAngle(new T.Vector3(0,1,0),b.angle);matrix.compose(p.set(b.x,b.base,b.z),q,scale.set(b.lw/W,b.heightScale,b.ld/D));b.matrix=matrix.clone();
   const proxy=new T.Mesh(families[k][2].hull,hullMaterial);proxy.matrixAutoUpdate=false;
   b.hull=proxy;b.shell=families[k][2];proxy.userData.house=b;proxy.matrix.copy(matrix);proxy.updateMatrixWorld(true);proxies.push(proxy);
  }
  const chunks=new Map();
  for(const b of members){const key=sectorKey(b.x,b.z,48);if(!chunks.has(key))chunks.set(key,{members:[],bounds:new T.Box3()});
   const chunk=chunks.get(key);chunk.members.push(b);
   chunk.bounds.expandByPoint(new T.Vector3(b.x-b.w*.7,b.base-1,b.z-b.d*.7));
   chunk.bounds.expandByPoint(new T.Vector3(b.x+b.w*.7,b.base+b.h+b.rh+2,b.z+b.d*.7));
   b.colour=new T.Color([0xffe6bf,0xeac9b8,0xd4c0a3,0xf2eee2,0xc6c2a9,0xdfd39b,0xc8d1cf][districts.indexOf(b.district)]).lerp(new T.Color(0xffffff),b.tint*.83);
  }
  groups.push({chunks:[...chunks.values()],levels});
 }
 const doorGeo=atlasUV(new T.BoxGeometry(2.52,2.76,.12).translate(1.26,1.38,0),12);
 const doors=new T.InstancedMesh(doorGeo,material,lots.length*2);doors.frustumCulled=false;doors.name='Portes en chêne';scene.add(doors);
 const hinge=new T.Object3D(),doorPose=new T.Matrix4();const doorStates=lots.map(()=>[0,0]);
 const doorHulls=lots.map(b=>[-1,1].map(side=>{
  hinge.position.set(-1.28,.055,side*5.56);hinge.rotation.set(0,0,0);hinge.updateMatrix();
  const mesh=new T.Mesh(doorGeo,hullMaterial);mesh.matrixAutoUpdate=false;mesh.matrix.multiplyMatrices(b.matrix,hinge.matrix);mesh.updateMatrixWorld(true);
  const broad=new T.Box3().setFromObject(mesh);broad.expandByScalar(3.5);mesh.userData.house=b;mesh.userData.door=true;mesh.userData.sweptBounds=broad;proxies.push(mesh);return mesh;
 }));
 const frustum=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere();
 const shops=frontages(scene,map,lots);
 const interiors=buildInteriors(scene,material,atlasUV,lots);
 function refresh(camera,quality,player=camera.position,dt=.016,visitors=[],graphics){
  const doorTraffic=new Map();
  for(const person of [player,...visitors]){
   for(const dx of [-8,8])for(const dz of [-9,9]){
    const key=sectorKey(person.x+dx,person.z+dz,24);if(!doorTraffic.has(key))doorTraffic.set(key,new Set());doorTraffic.get(key).add(person);
   }
  }
  camera.updateMatrixWorld();vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(vp);
  const {close,mid,town,shops:shopDistance}=viewDistances[graphics?.distance??'normal'];
  const surface=graphics?.textures==='low'?economical:material;
  doors.material=surface;doors.count=0;contact.count=0;
  shops.begin();interiors.begin();
  for(const {chunks,levels} of groups){
   for(const mesh of levels){mesh.count=0;mesh.material=surface;}
   for(const chunk of chunks){
    if(!frustum.intersectsBox(chunk.bounds))continue;
    if(chunk.bounds.distanceToPoint(camera.position)>town+(camera.position.y>33?135:0))continue;
    for(const b of chunk.members){
    if(b.damage)continue;
    sphere.center.set(b.x,b.base+b.h/2,b.z);sphere.radius=18;
    if(!frustum.intersectsSphere(sphere))continue;
    const d=sphere.center.distanceTo(camera.position),mesh=levels[d<close?2:d<mid?1:0];
    mesh.setColorAt(mesh.count,b.colour);mesh.setMatrixAt(mesh.count++,b.matrix);
    if(d<85)contact.setMatrixAt(contact.count++,b.contactMatrix);
    if(d<close&&Math.min(Math.hypot(b.x-player.x,b.z-player.z),Math.hypot(b.x-camera.position.x,b.z-camera.position.z))<19)interiors.show(b);
    if(d<shopDistance)shops.show(b);
    if(d<85){
     const people=doorTraffic.get(sectorKey(b.x,b.z,24));
     for(const [i,side] of [[0,-1],[1,1]]){
      let near=false;if(people)for(const person of people){const local=localPoint(b,person.x,person.z);
       if(person.y<b.base+3&&Math.abs(local.x)<3.4&&Math.abs(local.z-side*5.56)<4.9){near=true;break;}}

      const open=b.manualDoors?.[i]??near;
      const angle=doorStates[b.id][i]=T.MathUtils.damp(doorStates[b.id][i],open?1.54:0,open?13:6,dt);
      hinge.position.set(-1.28,.055,side*5.56);hinge.rotation.y=-side*angle;hinge.updateMatrix();
      doors.setMatrixAt(doors.count++,doorPose.multiplyMatrices(b.matrix,hinge.matrix));
      const leaf=doorHulls[b.id][i];leaf.matrix.copy(doorPose);leaf.updateMatrixWorld(true);
     }
    }
   }
   }
   for(const mesh of levels){if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.visible=mesh.count>0;if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;}
  }
  shops.end();interiors.end(surface);doors.instanceMatrix.needsUpdate=true;contact.instanceMatrix.needsUpdate=true;
 }
 const broken=new Map();
 function damage(b,stage){
  if(b.ruin){scene.remove(b.ruin);b.ruin=null;}
  b.damage=stage;b.hull.geometry=b.shell.hull;
  if(!stage)return;
  const key=b.kind+'-'+stage;
  if(!broken.has(key))broken.set(key,[damagedGeometry(b.shell.visible,stage,elevations[b.kind]),damagedGeometry(b.shell.hull,stage,elevations[b.kind])]);
  const [visible,hull]=broken.get(key);b.hull.geometry=hull;
  b.ruin=new T.Group();const shell=new T.Mesh(visible,material);b.ruin.add(shell);
  for(let i=0;i<stage*4;i++){
   const rock=new T.Mesh(rubble,stone);rock.position.set(Math.sin(i*15.7+1)*4,.16+(i%3)*.15,3.8+Math.cos(i*2)*1.8);
   rock.rotation.set(i,i*3,i*.2);rock.scale.set(.4+i%3*.27,.3,.55);b.ruin.add(rock);
  }
  b.ruin.matrixAutoUpdate=false;b.ruin.matrix.copy(b.matrix);scene.add(b.ruin);
 }
 const rubble=new T.DodecahedronGeometry(1),stone=new T.MeshLambertMaterial({color:0x796a59});
 return {proxies,refresh,damage,setSurfaces(normal,surface){
  material.normalMap=normal??null;material.roughnessMap=material.aoMap=surface??null;
  material.aoMapIntensity=.75;material.needsUpdate=true;
 }};
}

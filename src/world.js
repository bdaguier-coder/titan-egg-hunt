import {dressStreets} from './street-details.js';
import * as THREE from '../vendor/three.module.js';
import {resolveRect} from './physics.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';

import {EXTENT,UPPER_FLOOR,lots,buildBoroughs,stairLevel,lotPoint,localPoint} from './boroughs.js';

export const MAP_RADIUS=EXTENT;
import {STABLE,terrain,terrainMeshHeight,cellarStair,loftStair,spatialIndex,rampLevel,sectorKey} from './city-plan.js';
import {interiorPlan} from './interiors.js';
import {buildFort,APPROACH_HALF,OUTER_LIMIT} from './fort.js';
import {makeSurfaces,paintGround} from './surfaces.js';
import {viewDistances} from './graphics.js';
export const buildings=[],solids=[],eggSites=[];
export const DOOR_WIDTH=2.5,ROOM_HEIGHT=3.2;
const WALL=.32;
let nearbyBuildings=()=>buildings,nearbySolids=()=>solids,breached=false;
const usableRamp=(x,z)=>breached&&z<0?null:rampLevel(x,z);
const inPhase=phase=>!phase||phase===(breached?'open':'closed');
const rand=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
const floorHeight=b=>UPPER_FLOOR*(b.heightScale??1);
function rectAt(b,u,v,w,d,h,bottom=0){
 const point=lotPoint(b,u,v),rw=w*(b.lw??b.w)/10,rd=d*(b.ld??b.d)/11,c=b.c??(b.turn?0:1),s=b.s??(b.turn?1:0);
 return {...point,c,s,rw,rd,w:Math.abs(c)*rw+Math.abs(s)*rd,d:Math.abs(c)*rd+Math.abs(s)*rw,
  h:(b.base??0)+h*(b.heightScale??1),bottom:(b.base??0)+bottom*(b.heightScale??1),house:b};
}
function resolveShape(p,b,r){
 if(!b.s)return resolveRect(p,b,r);
 const dx=p.x-b.x,dz=p.z-b.z,q={x:dx*b.c-dz*b.s,z:dx*b.s+dz*b.c};
 resolveRect(q,{x:0,z:0,w:b.rw,d:b.rd},r);
 p.x=b.x+q.x*b.c+q.z*b.s;p.z=b.z-q.x*b.s+q.z*b.c;
}
export function houseWalls(b){
 const walls=[];
 for(const sign of [-1,1]){
  walls.push(rectAt(b,sign*4.84,0,.32,11,3.2));
  for(const half of [-1,1])walls.push(rectAt(b,half*3.15,sign*5.34,3.7,.32,3.2));
 }return walls;
}
export function ceilingAt(b,p){
 const base=b.base??0,scale=b.heightScale??1;
 if(b.kind===5&&p.y<base-.32){const q=localPoint(b,p.x,p.z);return cellarStair(q)!==null?base+3.1:base-.08;}
 if(b.kind===1&&p.y>base+floorHeight(b)+.03)return base+b.h+b.rh*.9;
 if(!b.upper)return base+ROOM_HEIGHT*scale;
 const lx=localPoint(b,p.x,p.z).x;
 return lx< -2.8||p.y>base+1.58*scale?base+b.h:base+floorHeight(b)-.2;
}
export function shelterAt(pos){
 return nearbyBuildings(pos.x,pos.z).find(b=>{
  if(b.damage>=3||!b.walls||pos.y<(b.base??0)-(b.kind===5?3.7:1)||pos.y>=(b.base??0)+(b.upper?b.h:ROOM_HEIGHT*(b.heightScale??1))-.5)return false;
  const p=localPoint(b,pos.x,pos.z);return Math.abs(p.x)<4.75&&Math.abs(p.z)<5.22;
 });
}
export async function createWorld(scene,progress=()=>{},textureQuality='medium',maxAnisotropy=4){
 const surfaces=await makeSurfaces(textureQuality,maxAnisotropy);
 const {cob,plaster,roof:tile,wood,stone,atlas,earth}=surfaces.maps;
 const mats={
  cob:new THREE.MeshStandardMaterial({map:cob,roughness:.93,normalScale:new THREE.Vector2(.8,.8)}),
  plaster:new THREE.MeshStandardMaterial({map:plaster,color:0xf3dfc1,roughness:.94}),
  ochre:new THREE.MeshStandardMaterial({map:plaster,color:0xc5b38f,roughness:.95}),
  rose:new THREE.MeshStandardMaterial({map:plaster,color:0xd5b7a6,roughness:.95}),
  roof:new THREE.MeshStandardMaterial({map:tile,color:0xd99d84,roughness:.87,side:THREE.DoubleSide}),
  roofDark:new THREE.MeshStandardMaterial({map:tile,color:0xa17868,roughness:.9,side:THREE.DoubleSide}),
  timber:new THREE.MeshStandardMaterial({map:wood,color:0x564334,roughness:.91}),
  wood:new THREE.MeshStandardMaterial({map:wood,color:0xb29a71,roughness:.84}),
  stone:new THREE.MeshStandardMaterial({map:stone,color:0xc6c1ae,roughness:.92}),
  dark:new THREE.MeshStandardMaterial({color:0x222b29,roughness:.8}),
  glass:new THREE.MeshStandardMaterial({color:0x4f686c,metalness:.25,roughness:.35,emissive:0x463a23,emissiveIntensity:.14}),
  brass:new THREE.MeshStandardMaterial({color:0xb99452,metalness:.65,roughness:.42}),
  leaf:new THREE.MeshStandardMaterial({color:0x617348,roughness:.95,flatShading:false}),
  leafLight:new THREE.MeshStandardMaterial({color:0x85915b,roughness:.95}),
  flower:new THREE.MeshStandardMaterial({color:0xcb9ebd,roughness:.9}),
  cloth:new THREE.MeshStandardMaterial({color:0x395d52,roughness:1,side:THREE.DoubleSide}),
  linen:new THREE.MeshStandardMaterial({color:0xd9c298,roughness:.96,side:THREE.DoubleSide}),
  wine:new THREE.MeshStandardMaterial({color:0x9e4439,roughness:.94,side:THREE.DoubleSide}),
  blue:new THREE.MeshStandardMaterial({color:0x3f6474,roughness:.94,side:THREE.DoubleSide}),
  lamp:new THREE.MeshStandardMaterial({color:0xffd890,emissive:0xffb34f,emissiveIntensity:1.2}),
 };
 buildings.length=0; solids.length=0; eggSites.length=0; breached=false;
 let fortPhase;
 const anchors=[];
 const proxyMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
 // Separate, simple meshes keep sight and aiming rays affordable on a tablet.
 function proxy(geometry,x,y,z) {
  const mesh=new THREE.Mesh(geometry,proxyMaterial);
  mesh.position.set(x,y,z); mesh.updateMatrixWorld(); mesh.userData.fortPhase=fortPhase;anchors.push(mesh);
 }
 function block(x,y,z,w,h,d) {proxy(new THREE.BoxGeometry(w,h,d),x,y,z);}
 const buckets={};const dummy=new THREE.Object3D();
 function add(g,m,x,y,z,rx=0,ry=0,rz=0){
  if(g.index)g=g.toNonIndexed();
  if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(1,1,1);dummy.updateMatrix();g.applyMatrix4(dummy.matrix);const key=fortPhase?m+'/'+fortPhase:m;(buckets[key]??=[]).push(g);
 }
 function box(m,x,y,z,w,h,d,ry=0){const g=new THREE.BoxGeometry(w,h,d);const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){const v=n.getY(i);if(Math.abs(v)>.5)u.setXY(i,p.getX(i)/3,p.getZ(i)/3);else if(Math.abs(n.getZ(i))>.5)u.setXY(i,p.getX(i)/3,p.getY(i)/3);else u.setXY(i,p.getZ(i)/3,p.getY(i)/3);}add(g,m,x,y,z,0,ry);}
 function beam(m,a,b,width=.18){const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));const g=new THREE.BoxGeometry(width,v.length(),width);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize()));add(g,m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);}
 function cyl(m,x,y,z,r,h,seg=12){add(new THREE.CylinderGeometry(r,r,h,seg),m,x,y,z);}
 function archShape(w,h){const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h-w/2);s.absarc(0,h-w/2,w/2,0,Math.PI,false);s.lineTo(-w/2,0);return s;}
 const crown=document.createElement('canvas');crown.width=crown.height=128;
 const brush=crown.getContext('2d');for(let i=0;i<760;i++){
  const a=rand(i+17)*Math.PI*2,r=Math.sqrt(rand(i+909))*57,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r*.9;
  brush.fillStyle=['#536347','#667446','#748558','#849262','#485a40'][i%5];
  brush.beginPath();brush.ellipse(x,y,2.5+rand(i+60)*4,1.2+rand(i+36)*2.8,a,0,Math.PI*2);brush.fill();
 }
 const leaves=new THREE.CanvasTexture(crown);leaves.colorSpace=THREE.SRGBColorSpace;
 mats.leaf.map=leaves;mats.leaf.color.set(0xe1e3c8);mats.leaf.alphaTest=.42;mats.leaf.side=THREE.DoubleSide;
 function leaf(x,y,z,r,seed){
  for(let i=0;i<3;i++)add(new THREE.PlaneGeometry(r*2.25,r*1.85),'leaf',x,y,z,(i-1)*.35,seed+i*1.05);
 }
 function barrel(x,z,scale=1){solids.push({x,z,w:.86*scale,d:.86*scale,h:1.04*scale});const pts=[];for(let i=0;i<=8;i++){const t=i/8;pts.push(new THREE.Vector2((.36+Math.sin(t*Math.PI)*.085)*scale,t*1.02*scale));}add(new THREE.LatheGeometry(pts,12),'wood',x,0,z);[.13,.5,.89].forEach(y=>add(new THREE.TorusGeometry((.36+Math.sin(y*Math.PI)*.085)*scale,.027*scale,4,16),'dark',x,y*scale,z,Math.PI/2));cyl('timber',x,1.025*scale,z,.35*scale,.035,12);}
 function crate(x,z,s=1){solids.push({x,z,w:s,d:s,h:s});box('wood',x,s/2,z,s,s,s);for(const dx of [-s/2,s/2])box('timber',x+dx,s/2,z,.07,s+.04,s+.06);beam('timber',[x-s/2,.07,z+s/2+.02],[x+s/2,s-.07,z+s/2+.02],.08);}
 // Build terrain in independently cullable tiles; the same height field drives physics.
 const terrainTiles=[];
 const ground=new THREE.MeshStandardMaterial({map:cob,roughness:.9,normalScale:new THREE.Vector2(.74,.74),vertexColors:true});
 const groundLight=new THREE.MeshLambertMaterial({map:cob,vertexColors:true});
 const exteriorGround=new THREE.MeshLambertMaterial({map:earth,color:0x9ca482});
 paintGround(ground,earth);
 paintGround(groundLight,earth);
 const smooth=THREE.MathUtils.smoothstep;
 for(let tx=-4;tx<4;tx++)for(let tz=tx===-1||tx===0?-5:-4;tz<4;tz++){
  const outside=tz===-5;fortPhase=outside?'open':undefined;
  const g=new THREE.PlaneGeometry(80,80,40,40);g.rotateX(-Math.PI/2);g.translate(tx*80+40,0,tz*80+40);
  const a=g.attributes.position,uv=g.attributes.uv,colors=[],cover=[],repeat=outside?14:2.65;
  for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i);a.setY(i,terrainMeshHeight(x,z)-.028);uv.setXY(i,x/repeat,z/repeat);
   const soil=Math.hypot((x-194)/31,(z-129)/27),orchard=Math.hypot((x+113)/22,(z-94)/18);
   const patch=.5+.5*Math.sin(x*.076+Math.sin(z*.11)*2.1)*Math.cos(z*.092);
   const shade=new THREE.Color(soil<1?0xb7a180:orchard<1?0xa1ad8a:0xe5dfd1).multiplyScalar(.76+patch*.24);
   colors.push(shade.r,shade.g,shade.b);
   const broken=Math.sin(x*.22+z*.19)*1.8+Math.sin(x*.81-z*.65)*.65;
   const verge=smooth(Math.abs(x+Math.sin(z*.06)*2)+broken*.55,3.2,6)*smooth(Math.abs(z),25,52)*.39;
   cover.push(Math.max(1-smooth(soil+broken*.035,.75,1.05),1-smooth(orchard+broken*.045,.72,1.05),verge));
  }
  g.setAttribute('soilCover',new THREE.Float32BufferAttribute(cover,1));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();const mesh=new THREE.Mesh(g,ground);mesh.receiveShadow=true;scene.add(mesh);proxy(g,0,0,0);
  const low=new THREE.PlaneGeometry(80,80,8,8);low.rotateX(-Math.PI/2);low.translate(tx*80+40,0,tz*80+40);
  const lp=low.attributes.position,lu=low.attributes.uv,lc=[],ldirt=[];
  for(let i=0;i<lp.count;i++){const x=lp.getX(i),z=lp.getZ(i),source=(Math.floor(i/9)*5)*41+(i%9)*5;
   lp.setY(i,terrainMeshHeight(x,z)-.028);lu.setXY(i,x/repeat,z/repeat);lc.push(...colors.slice(source*3,source*3+3));ldirt.push(cover[source]);}
  low.setAttribute('soilCover',new THREE.Float32BufferAttribute(ldirt,1));
  low.setAttribute('color',new THREE.Float32BufferAttribute(lc,3));low.computeVertexNormals();
  terrainTiles.push({mesh,high:g,low,x:tx*80+40,z:tz*80+40,outside});mesh.visible=!outside;fortPhase=undefined;
 }
 buildings.push(...lots());const kit=buildBoroughs(scene,atlas,buildings);anchors.push(...kit.proxies);
 for(const b of buildings){
  b.walls=houseWalls(b);
  const site=(lx,y,lz,place,roof=false)=>eggSites.push({...lotPoint(b,lx,lz),y:b.base+y*b.heightScale,place,district:b.district,roof});
  const solid=(lx,lz,w,d,h,bottom=0)=>solids.push(rectAt(b,lx,lz,w,d,h,bottom));
  b.body=rectAt(b,0,0,10,11,b.h);
  for(const p of interiorPlan(b.plan).walls)solid(p.x,p.z,p.w,p.d,p.h);
  for(const f of interiorPlan(b.plan).furniture)solid(f.x,f.z,1.35,1.27,.85);
  solid(2.85,-.75,1.78,2.2,.96);solid(3.2,1.18,1.15,.76,1.27);solid(-3.7,-4.55,1.3,.65,1.48);
  if(b.upper)solid(2.6,-2.8,1.4,2.45,3.94,UPPER_FLOOR);solid(-3.3,4.35,1.25,.61,1.52);
  solid(b.kind%2?2:-2,-2,.88,.8,(b.h+b.rh)/b.heightScale+1.30,(b.h+.55*b.rh)/b.heightScale-.20);
  site(0,.68,-1.95,'maison');site(0,(b.h+b.rh)/b.heightScale+.65,2.25,'toit',true);
  site(0,.65,-7.15,b.id%4?'rue':'cour');
  if(b.upper)site(1.8,UPPER_FLOOR+.67,1.05,'étage',true);
  if(b.balcony){solid(.7,6.12,4.2,1.7,UPPER_FLOOR,UPPER_FLOOR-.25);site(.65,UPPER_FLOOR+.68,6.17,'balcon',true);}
  if(b.id<20&&b.kind===0&&b.id%3===0)barrel(b.x+b.w/2+.7,b.z+2,.86);
 }
 function phase(name,task){
  const firstSolid=solids.length,firstEgg=eggSites.length;
  fortPhase=name;task();fortPhase=undefined;
  for(let i=firstSolid;i<solids.length;i++)solids[i].fortPhase=name;
  for(let i=firstEgg;i<eggSites.length;i++)eggSites[i].fortPhase=name;
 }
 function rock(x,y,z,r,angle){
  const stone=new THREE.DodecahedronGeometry(r);stone.scale(1,.52,.78);
  add(stone,'stone',x,y,z,angle*.34,angle,angle*.21);
 }
 {
 // The market stable has an open frontage and three accessible stalls.
 const stable={...STABLE,y:terrain(STABLE.x,STABLE.z)};
 const stableWall=(x,z,w,h,d,material='timber')=>{
  box(material,x,stable.y+h/2,z,w,h,d);block(x,stable.y+h/2,z,w,h,d);
  solids.push({x,z,w,d,h:stable.y+h,bottom:stable.y});
 };
 stableWall(stable.x,stable.z+3.5,11,3.8,.26,'wood');
 for(const offset of [-5.5,5.5])stableWall(stable.x+offset,stable.z,.24,3.8,7,'wood');
 for(const offset of [-5.5,-1.83,1.83,5.5])stableWall(stable.x+offset,stable.z-3.5,.27,3.8,.27);
 for(const offset of [-1.83,1.83])stableWall(stable.x+offset,stable.z+1.6,.18,1.17,3.4);
 for(const side of [-1,1])add(new THREE.BoxGeometry(6.2,.22,8),'roofDark',
  stable.x+side*2.85,stable.y+4.52,stable.z,0,0,-side*.231);
 box('timber',stable.x,stable.y+3.52,stable.z-3.56,11.3,.33,.32);
 const sign=document.createElement('canvas');sign.width=256;sign.height=64;
 const brush=sign.getContext('2d');brush.fillStyle='#463124';brush.fillRect(0,0,256,64);
 brush.strokeStyle='#b59561';brush.strokeRect(4,4,248,56);brush.fillStyle='#fff0c9';
 brush.font='bold 34px Georgia';brush.textAlign='center';brush.textBaseline='middle';brush.fillText('ÉCURIE',128,34);
 const signMap=new THREE.CanvasTexture(sign);signMap.colorSpace=THREE.SRGBColorSpace;
 const signMesh=new THREE.Mesh(new THREE.PlaneGeometry(3,.75),new THREE.MeshBasicMaterial({map:signMap}));
 signMesh.position.set(stable.x,stable.y+3.49,stable.z-3.74);signMesh.rotation.y=Math.PI;scene.add(signMesh);
 }
 buildFort({box,block,cyl,beam,leaf,rock,solids,eggSites,phase});
 const bx=3,bz=84;
 for(const [y,w,h,m] of [[8,8,16,'stone'],[20,6.4,8,'ochre'],[25.2,7.3,2.4,'timber']]){
  box(m,bx,y,bz,w,h,w);block(bx,y,bz,w,h,w);
 }
 solids.push({x:bx,z:bz,w:8,d:8,h:25.9});
 for(const sign of [-1,1]){for(const k of [-2.35,0,2.35])box('timber',bx+k,20,bz+sign*3.25,.19,8,.23);
  const dial=new THREE.CylinderGeometry(1.43,1.43,.13,32);add(dial,'brass',bx,22,bz+sign*3.35,Math.PI/2);
  beam('dark',[bx,22,bz+sign*3.46],[bx+.82,22.6,bz+sign*3.46],.09);beam('dark',[bx,22,bz+sign*3.47],[bx-.4,22.8,bz+sign*3.47],.12);}
 const spire=new THREE.ConeGeometry(5.5,11,4);spire.rotateY(Math.PI/4);proxy(spire.clone(),bx,31.5,bz);add(spire,'roofDark',bx,31.5,bz);
 cyl('brass',bx,37.5,bz,.11,2,9);
 // Covered market and hand carts on the cleared commercial squares.
 for(const [xx,zz] of [[78,-24],[-79,-6]]){
  for(const dx of [-3.8,3.8])for(const dz of [-3,3]){box('timber',xx+dx,2,zz+dz,.28,4,.28);solids.push({x:xx+dx,z:zz+dz,w:.28,d:.28,h:4});}
  box('roofDark',xx,4.15,zz,9,.45,7.4);solids.push({x:xx,z:zz,w:9,d:7.4,h:4.38,bottom:3.92});
  box('wood',xx-1.1,.78,zz,2.3,.3,1.55);solids.push({x:xx-1.1,z:zz,w:2.3,d:1.55,h:.93});
  for(const dz of [-.86,.86]){const wheel=new THREE.TorusGeometry(.62,.075,6,18);add(wheel,'dark',xx-1.1,.64,zz+dz);
   for(let k=0;k<4;k++){const a=k*Math.PI/4;beam('wood',[xx-1.1-.6*Math.cos(a),.64-.6*Math.sin(a),zz+dz],[xx-1.1+.6*Math.cos(a),.64+.6*Math.sin(a),zz+dz],.07);}}
  barrel(xx+2.5,zz+1);crate(xx+2.4,zz-1,.85);
 }
 // Plaza fountain, market stalls, benches, ivy and shade trees.
 const waterMaterial=new THREE.MeshPhysicalMaterial({
  color:0x436368,roughness:.27,clearcoat:.65,clearcoatRoughness:.22
 });
 const water=new THREE.Mesh(new THREE.CircleGeometry(2.69,40).rotateX(-Math.PI/2),waterMaterial);
 water.position.set(0,.66,-7);water.receiveShadow=true;scene.add(water);
 cyl('stone',0,.3,-7,3.2,.6,32);cyl('dark',0,.63,-7,2.72,.04,32);cyl('stone',0,1.15,-7,.38,2,12);cyl('stone',0,1.9,-7,1.3,.24,24);
 for(const x of [-9,9]){solids.push({x,z:-6,w:1.1,d:3.2,h:.75});box('timber',x,.65,-6,1.1,.16,3.2);box('timber',x,.4,-7,.1,.8,.1);box('timber',x,.4,-5,.1,.8,.1);}
 for(let i=0;i<5;i++){const x=-9+i*4.5,z=-30;solids.push({x,z,w:3.6,d:2,h:1.22});box('wood',x,1.1,z,3.6,.2,2);for(const dx of [-1.8,1.8])for(const dz of [-1,1])box('timber',x+dx,1.5,z+dz,.1,3,.1);const a=new THREE.PlaneGeometry(3.9,2.7);add(a,i%2?'cloth':'rose',x,2.9,z,-Math.PI/2+.18);barrel(x-.7,z+.5,.55);crate(x+.9,z+.3,.6);}
 for(let i=0;i<14;i++){const side=i%2?-1:1;const x=side*(5.8+rand(i)*1.1),z=-51+rand(i+40)*98;if(Math.abs(z+7)<8)continue;solids.push({x,z,w:.5,d:.5,h:4.6});cyl('timber',x,2.3,z,.25,4.6,8);beam('timber',[x,3,z],[x+.9,4.4,z+.5],.18);for(let k=0;k<5;k++)leaf(x+Math.cos(k*2.4)*1.3,4.5+rand(i+k)*1.2,z+Math.sin(k*2.4)*1.3,1.7,k+i);}
 // A secluded courtyard, connected through the east alley.
 for(let i=0;i<5;i++)crate(34+i*.95,53,.8);
 
 eggSites.push({x:0,y:.7,z:43},{x:-4,y:.6,z:34},{x:5,y:.6,z:24},{x:0,y:.6,z:15},{x:8,y:.6,z:5},{x:-7,y:.6,z:-2},{x:4,y:.6,z:-15},{x:-5,y:.6,z:-24},{x:5,y:.6,z:-39},{x:0,y:.6,z:-51},{x:35,y:.6,z:50},{x:-34,y:.6,z:52},{x:53,y:.6,z:13},{x:-53,y:.6,z:-7});
 const free=(x,z,r)=>!buildings.some(b=>{
  if(Math.abs(x-b.x)>9||Math.abs(z-b.z)>9)return false;
  const p=localPoint(b,x,z);return Math.abs(p.x)<5+r&&Math.abs(p.z)<5.5+r;
 })&&!solids.some(b=>Math.abs(x-b.x)<b.w*.5+r&&Math.abs(z-b.z)<b.d*.5+r&&b.h>terrain(x,z)+.2);
 dressStreets({add,box,beam,leaf,solids,free});
 const townMeshes=[];
 for(const [key,gs] of Object.entries(buckets)){const [m,phase]=key.split('/');const merged=mergeGeometries(gs,false);const mesh=new THREE.Mesh(merged,mats[m]);mesh.castShadow=m!=='cob';mesh.receiveShadow=true;townMeshes.push([mesh,mats[m],new THREE.MeshLambertMaterial({color:mats[m].color,map:mats[m].map,side:mats[m].side,alphaTest:mats[m].alphaTest,emissive:mats[m].emissive})]);mesh.name=`Town-${key}`;mesh.userData.fortPhase=phase;mesh.visible=inPhase(phase);scene.add(mesh);for(const g of gs)g.dispose();}
 progress('Les rues et les toits sont prêts');
 const banners=[];
 for(const z of [18,-18]){
  const points=[];for(let i=0;i<=20;i++){const x=-9+i*.9;points.push(new THREE.Vector3(x,5.8-.8*(1-(x/9)**2),z));}
  const cable=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,.018,4,false),mats.dark);scene.add(cable);
  for(let i=0;i<15;i++){const x=-8.4+i*1.2,y=5.8-.8*(1-(x/9)**2);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([x-.38,y,z,x+.38,y,z,x,y-.75,z+.08],3));g.computeVertexNormals();const m=(i%3?mats.cloth:mats.rose).clone();m.side=THREE.DoubleSide;const flag=new THREE.Mesh(g,m);scene.add(flag);banners.push(flag);}
 }
 // Shells already own exterior aiming geometry. A reusable unit box covers interior contents.
 const unitBox=new THREE.BoxGeometry(1,1,1);
 for(const item of solids){
  const bottom=item.bottom||0,mesh=new THREE.Mesh(unitBox,proxyMaterial);
  mesh.position.set(item.x,(item.h+bottom)/2,item.z);mesh.rotation.y=item.house?.angle??0;
  mesh.scale.set(item.rw??item.w,item.h-bottom,item.rd??item.d);mesh.updateMatrixWorld();
  mesh.userData.furniture=item.house;mesh.userData.fortPhase=item.fortPhase;anchors.push(mesh);
 }
 nearbyBuildings=spatialIndex(buildings);const solidIndex=spatialIndex(solids);
 nearbySolids=solidIndex;
 const cells=new Map(),cellSize=32;
 for(const mesh of anchors){
  const bounds=mesh.userData.sweptBounds??new THREE.Box3().setFromObject(mesh);mesh.userData.bounds=bounds;
  for(let i=Math.floor(bounds.min.x/cellSize);i<=Math.floor(bounds.max.x/cellSize);i++)
   for(let j=Math.floor(bounds.min.z/cellSize);j<=Math.floor(bounds.max.z/cellSize);j++){
    const key=i+','+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(mesh);
   }
 }
 function candidates(raycaster){
  const ray=raycaster.ray,end=ray.at(Math.min(900,raycaster.far),new THREE.Vector3()),seen=new Set(),hits=[];
  const steps=Math.max(1,Math.ceil(Math.hypot(end.x-ray.origin.x,end.z-ray.origin.z)/12));
  for(let i=0;i<=steps;i++){const t=i/steps,x=ray.origin.x+(end.x-ray.origin.x)*t,z=ray.origin.z+(end.z-ray.origin.z)*t;
   for(const dx of [-5,5])for(const dz of [-5,5])for(const mesh of cells.get(sectorKey(x+dx,z+dz,cellSize))??[]){
    if(seen.has(mesh)||!inPhase(mesh.userData.fortPhase))continue;seen.add(mesh);
    if(mesh.userData.house?.damage&&mesh.userData.door||mesh.userData.furniture?.damage>=4)continue;
    if(ray.intersectsBox(mesh.userData.bounds)&&mesh.userData.bounds.distanceToPoint(ray.origin)<=raycaster.far)hits.push(mesh);
   }
  }return hits;
 }
 let previousQuality,requestedTextures;
 function setTextureQuality(quality){
  if(requestedTextures===quality)return;
  requestedTextures=quality;
  surfaces.setQuality(quality,relief=>{
   const maps=surfaces.maps;
   const bindings=[[mats.cob,'cobNormal'],[ground,'cobNormal'],[mats.plaster,'plasterNormal'],
    [mats.ochre,'plasterNormal'],[mats.rose,'plasterNormal'],[mats.roof,'roofNormal'],
    [mats.roofDark,'roofNormal'],[mats.timber,'woodNormal'],[mats.wood,'woodNormal'],[mats.stone,'stoneNormal']];
   for(const [m,key] of bindings){
    const map=relief?maps[key]??null:null;
    if(m.normalMap!==map){m.normalMap=map;m.needsUpdate=true;}
   }
   const paving=relief&&quality==='high'?maps.cobSurface??null:null;
   for(const m of [mats.cob,ground]){
    if(m.roughnessMap!==paving){m.roughnessMap=m.aoMap=paving;m.needsUpdate=true;}
   }
   kit.setSurfaces(relief?maps.atlasNormal:null,relief&&quality==='high'?maps.atlasSurface:null);
  });
 }
 return {nearbyBuildings,damage:kit.damage,mats,banners,buildings,anchors,eggSites,candidates,setTextureQuality,setBreach(open){
  breached=open;
  for(const [mesh] of townMeshes)mesh.visible=inPhase(mesh.userData.fortPhase);
 },refresh(camera,quality,player,dt,visitors,graphics){
  const view=viewDistances[graphics?.distance??'normal'];
  const economy=graphics?.textures==='low';
  if(economy!==previousQuality){
   for(const [mesh,full,light] of townMeshes)mesh.material=economy?light:full;
   previousQuality=economy;
  }
  for(const tile of terrainTiles){const distance=Math.max(Math.abs(camera.position.x-tile.x),Math.abs(camera.position.z-tile.z));
   tile.mesh.visible=(!tile.outside||breached)&&distance<view.terrain+(camera.position.y>33?80:0);
   tile.mesh.geometry=distance<57?tile.high:tile.low;
   tile.mesh.material=tile.outside?exteriorGround:economy?groundLight:ground;
  }
  water.visible=graphics?.effects!=='off';
  kit.refresh(camera,quality,player,dt,visitors,graphics);
 }};

}

export function roofHeight(b,x,z){
 const p=localPoint(b,x,z);
 if(b.damage>=4||b.damage>=2&&p.x>-.8||Math.abs(p.x)>5.45||Math.abs(p.z)>6)return -Infinity;
 return (b.base??0)+b.h+b.rh*(1-Math.min(1,Math.abs(p.x)/5.45));
}
export function groundAt(x,z,previousY=0){
 let y=terrain(x,z),ramp=usableRamp(x,z);
 if(ramp!==null&&previousY>=ramp-.5)y=Math.max(y,ramp);
 for(const b of nearbyBuildings(x,z)){
  if(b.damage>=4)continue;
  const h=roofHeight(b,x,z),base=b.base??0;
  if(b.kind===5||b.kind===1){
   const q=localPoint(b,x,z),scale=b.heightScale;
   if(Math.abs(q.x)<4.87&&Math.abs(q.z)<5.4&&b.kind===5){
    const stair=cellarStair(q);
    if(stair!==null&&previousY>=base+stair*scale-.38)y=base+stair*scale;
    else if(previousY<base-.42)y=base-3.04*scale;
   }
   if(b.kind===1&&previousY>=base+floorHeight(b)-.1&&Math.abs(q.x)<4.9&&Math.abs(q.z)<5.4){
    const loft=b.h-.7*scale,step=loftStair(q,loft/scale);
    if(step!==null&&previousY>=base+step*scale-.4)y=Math.max(y,base+step*scale);
    else if((q.x<=2.6||q.z< -4.42)&&previousY>=base+loft-.28)y=Math.max(y,base+loft);
   }
  }
  if(b.upper){const {x:lx,z:lz}=localPoint(b,x,z);
   if(Math.abs(lx)<4.9&&Math.abs(lz)<5.44){
    const stair=stairLevel(b,x,z),level=base+floorHeight(b);
    if(stair!==null&&previousY>=base+stair*(b.heightScale??1)-.34)y=Math.max(y,base+stair*(b.heightScale??1));
    else if((lx> -2.87||lz>3.43)&&previousY>=level-.18)y=Math.max(y,level);
   }
  }
  if(h!==-Infinity&&previousY>=h-.65)y=Math.max(y,h+.05);
 }
 for(const s of nearbySolids(x,z)){
  if(!inPhase(s.fortPhase)||s.house?.damage>=4||previousY<s.h-.09)continue;
  const dx=x-s.x,dz=z-s.z,c=s.c??1,sin=s.s??0;
  if(Math.abs(dx*c-dz*sin)<=(s.rw??s.w)/2&&Math.abs(dx*sin+dz*c)<=(s.rd??s.d)/2)y=Math.max(y,s.h);
 }
 return y;
}
export function collide(pos,radius=.36,ignoreRoofs=false){
 pos.x=THREE.MathUtils.clamp(pos.x,-MAP_RADIUS+radius,MAP_RADIUS-radius);const outside=breached&&Math.abs(pos.x)<=APPROACH_HALF-radius;
 pos.z=THREE.MathUtils.clamp(pos.z,-(outside?OUTER_LIMIT:MAP_RADIUS)+radius,MAP_RADIUS-radius);
 for(const b of nearbyBuildings(pos.x,pos.z)){
  if(b.damage>=4||Math.abs(pos.x-b.x)>b.w/2+radius||Math.abs(pos.z-b.z)>b.d/2+radius)continue;
  if(!ignoreRoofs&&pos.y>=roofHeight(b,pos.x,pos.z)-.7&&roofHeight(b,pos.x,pos.z)!==-Infinity)continue;
  const localY=pos.y-(b.base??0);
  if(b.manualDoors&&!b.damage&&localY>-1&&localY<2.8*(b.heightScale??1)){
   for(const [i,side] of [[0,-1],[1,1]]){
    if(b.manualDoors[i]===false)resolveShape(pos,rectAt(b,0,side*5.38,2.50,.24,2.84),radius);
   }
  }
  if(!ignoreRoofs&&b.walls&&localY+1.65<=(b.upper?b.h+(b.kind===1?b.rh*.82:0):ROOM_HEIGHT*(b.heightScale??1))+.05){
   for(const w of b.walls){if(b.damage>=3&&localPoint(b,w.x,w.z).z>4)continue;resolveShape(pos,w,radius);}
   if(b.upper&&localY>1.58*(b.heightScale??1))for(const side of [-1,1]){
    if(side===1&&localY<=4.3*(b.heightScale??1))continue;resolveShape(pos,rectAt(b,0,side*5.34,10,.32,b.h),radius);}
  }else resolveShape(pos,b.body??b,radius);
 }
 for(const b of nearbySolids(pos.x,pos.z)){if(!inPhase(b.fortPhase))continue;if(b.parapet&&usableRamp(pos.x,pos.z)!==null)continue;if(!(b.house?.damage>=4)&&pos.y<b.h-.05&&pos.y+1.65>(b.bottom||0))resolveShape(pos,b,radius);}
 if(pos.y<.7){const dx=pos.x,dz=pos.z+7,d=Math.hypot(dx,dz);if(d<3.55&&d>.001){pos.x=dx/d*3.55;pos.z=-7+dz/d*3.55;}}
 return pos;
}

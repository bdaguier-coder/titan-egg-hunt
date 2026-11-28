import * as THREE from '../vendor/three.module.js';
import {resolveRect} from './physics.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';

import {EXTENT,UPPER_FLOOR,lots,buildBoroughs,stairLevel,lotPoint,localPoint} from './boroughs.js';

export const MAP_RADIUS=EXTENT;
const cell=16;
function indexOf(rects) {
 const table=new Map();
 for(const b of rects){
  for(let i=Math.floor((b.x-b.w/2-3)/cell);i<=Math.floor((b.x+b.w/2+3)/cell);i++)
   for(let j=Math.floor((b.z-b.d/2-3)/cell);j<=Math.floor((b.z+b.d/2+3)/cell);j++){
    const key=i+','+j;if(!table.has(key))table.set(key,[]);table.get(key).push(b);
   }
 }
 return (x,z)=>table.get(Math.floor(x/cell)+','+Math.floor(z/cell))??[];
}
let nearbyBuildings=()=>buildings,nearbySolids=()=>solids;
export function ceilingAt(b,p){
 if(!b.upper)return ROOM_HEIGHT;
 const lx=localPoint(b,p.x,p.z).x;
 return lx< -2.8||p.y>1.58?b.h:UPPER_FLOOR-.20;
}
export const buildings=[];
export const DOOR_WIDTH = 2.5;
export const ROOM_HEIGHT = 3.2;
const WALL = .32;

export function houseWalls(b) {
 if(b.turn)return houseWalls({...b,turn:false,w:b.lw,d:b.ld,x:0,z:0}).map(panel=>({x:b.x+panel.z,z:b.z-panel.x,w:panel.d,d:panel.w}));
 const panels = [], door=b.kind===undefined?DOOR_WIDTH:2.6*b.w/10, wing = (b.w - door) / 2;
 for (const side of [-1, 1]) {
  panels.push({x:b.x+side*(b.w-WALL)/2,z:b.z,w:WALL,d:b.d});
  for (const half of [-1, 1]) {
   panels.push({x:b.x+half*(door+wing)/2,z:b.z+side*(b.d-WALL)/2,w:wing,d:WALL});
  }
 }
 return panels;
}

export function shelterAt(pos) {
 return nearbyBuildings(pos.x,pos.z).find(b => !(b.damage>=3) && b.walls && pos.y < (b.upper?b.h:ROOM_HEIGHT)-.5 &&
  Math.abs(pos.x-b.x) < b.w/2-WALL && Math.abs(pos.z-b.z) < b.d/2-WALL);
}

export const solids=[];
export const eggSites=[];
const towers=[-134,134].flatMap(x=>[-134,134].map(z=>({x,z,r:4.8,h:49.4})));
const rand=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};

export async function createWorld(scene,progress=()=>{},compact=false){
 const loader=new THREE.TextureLoader();
 function fitTexture(t,size){
  if(!compact||t.image.width<=size)return;
  const canvas=document.createElement('canvas');canvas.width=size;canvas.height=Math.round(size*t.image.height/t.image.width);
  canvas.getContext('2d').drawImage(t.image,0,0,canvas.width,canvas.height);t.image=canvas;t.needsUpdate=true;
 }
 async function tex(id,kind='color') {if(compact&&kind==='normal')return null;const t=await loader.loadAsync(`./assets/textures/${id}_${kind}.jpg`);fitTexture(t,512);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;if(kind==='color')t.colorSpace=THREE.SRGBColorSpace;return t;}
 const [cob,cn,plaster,pn,tile,tn,wood,wn,stone,sn]=await Promise.all([
  tex('cobblestone_floor_04'),tex('cobblestone_floor_04','normal'),tex('plastered_stone_wall'),tex('plastered_stone_wall','normal'),tex('clay_roof_tiles_02'),tex('clay_roof_tiles_02','normal'),tex('wood_planks_dirt'),tex('wood_planks_dirt','normal'),tex('castle_brick_02_white'),tex('castle_brick_02_white','normal')]);
 const mats={
  cob:new THREE.MeshStandardMaterial({map:cob,normalMap:cn,roughness:.93,normalScale:new THREE.Vector2(.8,.8)}),
  plaster:new THREE.MeshStandardMaterial({map:plaster,normalMap:pn,color:0xf3dfc1,roughness:.94}),
  ochre:new THREE.MeshStandardMaterial({map:plaster,normalMap:pn,color:0xc5b38f,roughness:.95}),
  rose:new THREE.MeshStandardMaterial({map:plaster,normalMap:pn,color:0xd5b7a6,roughness:.95}),
  roof:new THREE.MeshStandardMaterial({map:tile,normalMap:tn,color:0xd99d84,roughness:.87,side:THREE.DoubleSide}),
  roofDark:new THREE.MeshStandardMaterial({map:tile,normalMap:tn,color:0xa17868,roughness:.9,side:THREE.DoubleSide}),
  timber:new THREE.MeshStandardMaterial({map:wood,normalMap:wn,color:0x564334,roughness:.91}),
  wood:new THREE.MeshStandardMaterial({map:wood,normalMap:wn,color:0xb29a71,roughness:.84}),
  stone:new THREE.MeshStandardMaterial({map:stone,normalMap:sn,color:0xc6c1ae,roughness:.92}),
  dark:new THREE.MeshStandardMaterial({color:0x222b29,roughness:.8}),
  glass:new THREE.MeshStandardMaterial({color:0x4f686c,metalness:.25,roughness:.35,emissive:0x463a23,emissiveIntensity:.14}),
  brass:new THREE.MeshStandardMaterial({color:0xb99452,metalness:.65,roughness:.42}),
  leaf:new THREE.MeshStandardMaterial({color:0x617348,roughness:.95,flatShading:false}),
  leafLight:new THREE.MeshStandardMaterial({color:0x85915b,roughness:.95}),
  flower:new THREE.MeshStandardMaterial({color:0xcb9ebd,roughness:.9}),
  cloth:new THREE.MeshStandardMaterial({color:0x395d52,roughness:1,side:THREE.DoubleSide}),
  lamp:new THREE.MeshStandardMaterial({color:0xffd890,emissive:0xffb34f,emissiveIntensity:1.2}),
 };
 buildings.length=0; solids.length=0; eggSites.length=0;
 const anchors=[];
 const proxyMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
 // Separate, simple meshes keep sight and aiming rays affordable on a tablet.
 function proxy(geometry,x,y,z) {
  const mesh=new THREE.Mesh(geometry,proxyMaterial);
  mesh.position.set(x,y,z); mesh.updateMatrixWorld(); anchors.push(mesh);
 }
 function block(x,y,z,w,h,d) {proxy(new THREE.BoxGeometry(w,h,d),x,y,z);}
 const buckets={};const dummy=new THREE.Object3D();
 function add(g,m,x,y,z,rx=0,ry=0,rz=0){
  if(g.index)g=g.toNonIndexed();
  if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(1,1,1);dummy.updateMatrix();g.applyMatrix4(dummy.matrix);(buckets[m]??=[]).push(g);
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
 const ground=new THREE.PlaneGeometry(292,292);
 const uv=ground.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*98,uv.getY(i)*98);
 add(ground,'cob',0,-.025,0,-Math.PI/2);
 const atlas=await loader.loadAsync('./assets/textures/town-atlas.jpg');
 fitTexture(atlas,1024);atlas.colorSpace=THREE.SRGBColorSpace;atlas.anisotropy=4;
 buildings.push(...lots());const kit=buildBoroughs(scene,atlas,buildings);anchors.push(...kit.proxies);
 for(const b of buildings){
  b.walls=houseWalls(b);
  const site=(lx,y,lz,place,roof=false)=>eggSites.push({...lotPoint(b,lx,lz),y,place,district:b.district,roof});
  const solid=(lx,lz,w,d,h,bottom=0)=>solids.push({house:b,...lotPoint(b,lx,lz),w:b.turn?d*b.ld/11:w*b.lw/10,d:b.turn?w*b.lw/10:d*b.ld/11,h,bottom});
  solid(2.85,-.75,1.78,2.2,.96);solid(3.2,1.18,1.15,.76,1.27);solid(-3.7,-4.55,1.3,.65,1.48);
  if(b.upper)solid(2.6,-2.8,1.4,2.45,3.94,UPPER_FLOOR);solid(-3.3,4.35,1.25,.61,1.52);
  solid(b.kind%2?2:-2,-2,.88,.8,b.h+b.rh+1.30,b.h+b.rh-1);
  site(0,.68,-1.95,'maison');site(0,b.h+b.rh+.65,2.25,'toit',true);
  site(0,.65,-7.15,b.id%4?'rue':'cour');
  if(b.upper)site(1.8,UPPER_FLOOR+.67,1.05,'étage',true);
  if(b.balcony){solid(.7,6.12,4.2,1.7,UPPER_FLOOR,UPPER_FLOOR-.25);site(.65,UPPER_FLOOR+.68,6.17,'balcon',true);}
  if(b.kind===0&&b.id%3===0)barrel(b.x+b.w/2+.7,b.z+2,.86);
 }
 // An elevated chemin de ronde, open northern forecourt and original clock belfry.
 for(const [x,z,w,d] of [[-141,0,3.6,282],[141,0,3.6,282],[0,141,282,3.6],[-75.5,-141,131,3.6],[75.5,-141,131,3.6]]){
  const along=w>d,span=along?w:d;
  block(x,21,z,w,42,d);box('stone',x,21,z,w,42,d);
  box('stone',x,41.65,z,w+1.8,.85,d+1.8); 
  for(let q=-span/2+2;q<span/2;q+=4.25)box('stone',x+(along?q:0),42.8,z+(along?0:q),1.7,1.75,1.45);
  for(let q=-span/2+5;q<span/2;q+=13.5){
   const xx=x+(along?q:-Math.sign(x)*1.9),zz=z+(along?-Math.sign(z)*1.9:q);
   box('stone',xx,18.7,zz,2.6,37.4,2.65);box('stone',xx,4,zz,3.5,8,3.45);
  }
 }
 for(const side of [-1,1]){
  for(const [x,z,w,d] of [[side*137.65,0,2.7,272],[0,side*137.65,272,2.7]]){
   box('stone',x,40.75,z,w,.55,d);solids.push({x,z,w,d,h:41.025,bottom:40.48});
  }
  eggSites.push({x:side*137.5,y:41.7,z:side*52,place:'rempart',roof:true});
 }
 for(const t of [...towers,{x:11,z:-133,r:4.4,h:46},{x:-11,z:-133,r:4.4,h:46}]){
  proxy(new THREE.CylinderGeometry(t.r,t.r,t.h,16),t.x,t.h/2,t.z);
  cyl('stone',t.x,t.h/2,t.z,t.r,t.h,16);cyl('stone',t.x,t.h-.32,t.z,t.r+.38,.64,16);
  if(!towers.includes(t))solids.push({x:t.x,z:t.z,w:2*t.r,d:2*t.r,h:t.h});
  for(let i=0;i<12;i++){const a=i*Math.PI/6;box('stone',t.x+t.r*Math.cos(a),t.h+.7,t.z+t.r*Math.sin(a),1.05,1.4,1.05);}
  eggSites.push({x:t.x,y:t.h+.67,z:t.z,place:'tour',roof:true});
 }
 box('stone',0,31,-141,21,22,3.6);block(0,31,-141,21,22,3.6);
 const gate=new THREE.ExtrudeGeometry(archShape(18,22),{depth:.7,bevelEnabled:false});add(gate,'timber',0,0,-139.95);
 for(let i=0;i<17;i++){const a=(i+.5)*Math.PI/17;const g=new THREE.BoxGeometry(1.8,1.8,2.2);add(g,'stone',Math.cos(a)*9.7,13+Math.sin(a)*9.7,-138.85,0,0,a);}
 for(let x=-8;x<=8;x+=1.18)box('dark',x,8.25,-138.95,.15,16.5,.23);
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
 cyl('stone',0,.3,-7,3.2,.6,32);cyl('dark',0,.63,-7,2.72,.04,32);cyl('stone',0,1.15,-7,.38,2,12);cyl('stone',0,1.9,-7,1.3,.24,24);
 for(const x of [-9,9]){solids.push({x,z:-6,w:1.1,d:3.2,h:.75});box('timber',x,.65,-6,1.1,.16,3.2);box('timber',x,.4,-7,.1,.8,.1);box('timber',x,.4,-5,.1,.8,.1);}
 for(let i=0;i<5;i++){const x=-9+i*4.5,z=-30;solids.push({x,z,w:3.6,d:2,h:1.22});box('wood',x,1.1,z,3.6,.2,2);for(const dx of [-1.8,1.8])for(const dz of [-1,1])box('timber',x+dx,1.5,z+dz,.1,3,.1);const a=new THREE.PlaneGeometry(3.9,2.7);add(a,i%2?'cloth':'rose',x,2.9,z,-Math.PI/2+.18);barrel(x-.7,z+.5,.55);crate(x+.9,z+.3,.6);}
 for(let i=0;i<14;i++){const side=i%2?-1:1;const x=side*(5.8+rand(i)*1.1),z=-51+rand(i+40)*98;if(Math.abs(z+7)<8)continue;solids.push({x,z,w:.5,d:.5,h:4.6});cyl('timber',x,2.3,z,.25,4.6,8);beam('timber',[x,3,z],[x+.9,4.4,z+.5],.18);for(let k=0;k<5;k++)leaf(x+Math.cos(k*2.4)*1.3,4.5+rand(i+k)*1.2,z+Math.sin(k*2.4)*1.3,1.7,k+i);}
 // A secluded courtyard, connected through the east alley.
 for(let i=0;i<5;i++)crate(34+i*.95,53,.8);
 
 eggSites.push({x:0,y:.7,z:43},{x:-4,y:.6,z:34},{x:5,y:.6,z:24},{x:0,y:.6,z:15},{x:8,y:.6,z:5},{x:-7,y:.6,z:-2},{x:4,y:.6,z:-15},{x:-5,y:.6,z:-24},{x:5,y:.6,z:-39},{x:0,y:.6,z:-51},{x:35,y:.6,z:50},{x:-34,y:.6,z:52},{x:53,y:.6,z:13},{x:-53,y:.6,z:-7});
 const townMeshes=[];
 for(const [m,gs] of Object.entries(buckets)){const merged=mergeGeometries(gs,false);const mesh=new THREE.Mesh(merged,mats[m]);mesh.castShadow=m!=='cob';mesh.receiveShadow=true;townMeshes.push([mesh,mats[m],new THREE.MeshLambertMaterial({color:mats[m].color,map:mats[m].map,side:mats[m].side,alphaTest:mats[m].alphaTest,emissive:mats[m].emissive})]);mesh.name=`Town-${m}`;scene.add(mesh);for(const g of gs)g.dispose();}
 progress('Les rues et les toits sont prêts');
 const banners=[];
 for(const z of [18,-18]){
  const points=[];for(let i=0;i<=20;i++){const x=-9+i*.9;points.push(new THREE.Vector3(x,5.8-.8*(1-(x/9)**2),z));}
  const cable=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,.018,4,false),mats.dark);scene.add(cable);
  for(let i=0;i<15;i++){const x=-8.4+i*1.2,y=5.8-.8*(1-(x/9)**2);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([x-.38,y,z,x+.38,y,z,x,y-.75,z+.08],3));g.computeVertexNormals();const m=(i%3?mats.cloth:mats.rose).clone();m.side=THREE.DoubleSide;const flag=new THREE.Mesh(g,m);scene.add(flag);banners.push(flag);}
 }
 for(const item of solids){
  const bottom=item.bottom||0;
  block(item.x,(item.h+bottom)/2,item.z,item.w,item.h-bottom,item.d);anchors.at(-1).userData.furniture=item.house;
 }
 block(0,-.1,0,286,.2,286);
 nearbyBuildings=indexOf(buildings);nearbySolids=indexOf(solids);
 const boxes=anchors.map(o=>o.userData.sweptBounds??new THREE.Box3().setFromObject(o));
 function candidates(raycaster){const ray=raycaster.ray,origin=ray.origin,far=raycaster.far;
  return anchors.filter((o,i)=>!(o.userData.house?.damage&&o.userData.door)&&!(o.userData.furniture?.damage>=4)&&boxes[i].distanceToPoint(origin)<=far && ray.intersectsBox(boxes[i]));}
 
 let previousQuality;
 return {damage:kit.damage,mats,banners,buildings,anchors,eggSites,candidates,refresh(camera,quality,player,dt){
  if(quality!==previousQuality){for(const [mesh,full,light] of townMeshes)mesh.material=quality==='low'?light:full;previousQuality=quality;}
  kit.refresh(camera,quality,player,dt);
 }};
}

export function roofHeight(b,x,z){if(b.damage>=4||b.damage>=2&&localPoint(b,x,z).x>-.8)return -Infinity;if(Math.abs(x-b.x)>b.w/2+.4||Math.abs(z-b.z)>b.d/2+.4)return -Infinity;const across=b.turn?Math.abs(z-b.z):Math.abs(x-b.x);return b.h+b.rh*(1-Math.min(1,across/((b.lw??b.w)/2+.4)));}
export function groundAt(x,z,previousY=0){
 let y=0;
 for(const b of nearbyBuildings(x,z)){
  if(b.damage>=4)continue;const h=roofHeight(b,x,z);
  if(b.upper && Math.abs(x-b.x)<b.w*.48 && Math.abs(z-b.z)<b.d*.48){
   const stair=stairLevel(b,x,z),{x:lx,z:lz}=localPoint(b,x,z);
   if(stair!==null&&previousY>=stair-.34)y=Math.max(y,stair);
   else if((lx> -2.87||lz>3.43)&&previousY>=UPPER_FLOOR-.18)y=Math.max(y,UPPER_FLOOR);
  }
  if(h!==-Infinity && previousY>=h-.65)y=Math.max(y,h+.05);
 }
 for(const solid of nearbySolids(x,z)){
  if(solid.house?.damage>=4)continue;if(previousY>=solid.h-.08 && Math.abs(x-solid.x)<=solid.w/2 && Math.abs(z-solid.z)<=solid.d/2)y=Math.max(y,solid.h);
 }
 for(const t of towers){
  if(previousY>=t.h-.2 && Math.hypot(x-t.x,z-t.z)<=t.r)y=Math.max(y,t.h);
 }
 return y;
}
export function collide(pos,radius=.36,ignoreRoofs=false){
 pos.x=THREE.MathUtils.clamp(pos.x,-MAP_RADIUS+radius,MAP_RADIUS-radius);pos.z=THREE.MathUtils.clamp(pos.z,-MAP_RADIUS+radius,MAP_RADIUS-radius);
 for(const b of nearbyBuildings(pos.x,pos.z)){
  if(b.damage>=4)continue;
  if(Math.abs(pos.x-b.x)>b.w/2+radius || Math.abs(pos.z-b.z)>b.d/2+radius)continue;
  if(!ignoreRoofs && pos.y>=roofHeight(b,pos.x,pos.z)-.7)continue;
  if(!ignoreRoofs && b.walls && pos.y+1.65<=(b.upper?b.h:ROOM_HEIGHT)+.01){
   for(const wall of b.walls){if(b.damage>=3&&localPoint(b,wall.x,wall.z).z>4)continue;resolveRect(pos,wall,radius);}
   if(b.upper&&pos.y>1.58)for(const side of [-1,1]){
    if(side===1&&pos.y<=4.3)continue;
    const panel=lotPoint(b,0,side*(5.5-WALL/2));resolveRect(pos,{...panel,w:b.turn?WALL:b.w,d:b.turn?b.d:WALL},radius);
   }

  }else resolveRect(pos,b,radius);
 }
 for(const b of nearbySolids(pos.x,pos.z)){if(!(b.house?.damage>=4)&&pos.y<b.h-.05&&pos.y+1.65>(b.bottom||0))resolveRect(pos,b,radius);}
 for(const t of towers){
  const dx=pos.x-t.x,dz=pos.z-t.z,dist=Math.hypot(dx,dz);
  if(pos.y<t.h-.08 && dist<t.r+radius){
   const angle=Math.atan2(dz,dx);
   const separation=t.r+radius,limit=MAP_RADIUS-radius;
   pos.x=t.x+separation*Math.cos(angle);pos.z=t.z+separation*Math.sin(angle);
   if(Math.abs(pos.x)>limit || Math.abs(pos.z)>limit){
    // The space outside a corner tower is outside the playable city.
    if(Math.abs(dx)<Math.abs(dz)){pos.x=t.x-Math.sign(t.x)*separation;pos.z=t.z;}
    else{pos.z=t.z-Math.sign(t.z)*separation;pos.x=t.x;}
   }
  }
 }
 // Fountain and market stalls have solid bases.
 if(pos.y<.7){const dx=pos.x,dz=pos.z+7,d=Math.hypot(dx,dz);if(d<3.55&&d>.001){pos.x=dx/d*3.55;pos.z=-7+dz/d*3.55;}}
 return pos;
}

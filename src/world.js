import * as THREE from '../vendor/three.module.js';
import {resolveRect} from './physics.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';

export const MAP_RADIUS=62.25;
export const buildings=[];
export const DOOR_WIDTH = 2.5;
export const ROOM_HEIGHT = 3.2;
const WALL = .32;

export function houseWalls(b) {
 const panels = [], wing = (b.w - DOOR_WIDTH) / 2;
 for (const side of [-1, 1]) {
  panels.push({x:b.x+side*(b.w-WALL)/2,z:b.z,w:WALL,d:b.d});
  for (const half of [-1, 1]) {
   panels.push({x:b.x+half*(DOOR_WIDTH+wing)/2,z:b.z+side*(b.d-WALL)/2,w:wing,d:WALL});
  }
 }
 return panels;
}

export function shelterAt(pos) {
 return buildings.find(b => b.walls && pos.y < ROOM_HEIGHT-.5 &&
  Math.abs(pos.x-b.x) < b.w/2-WALL && Math.abs(pos.z-b.z) < b.d/2-WALL);
}

export const solids=[];
export const eggSites=[];
const towers=[-60,60].flatMap(x=>[-60,60].map(z=>({x,z,r:4.3,h:30.5})));
const rand=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};

export async function createWorld(scene,progress=()=>{}){
 const loader=new THREE.TextureLoader();
 async function tex(id,kind='color') {const t=await loader.loadAsync(`./assets/textures/${id}_${kind}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;if(kind==='color')t.colorSpace=THREE.SRGBColorSpace;return t;}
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
 function leaf(x,y,z,r,seed){const g=new THREE.SphereGeometry(r,12,8);const p=g.attributes.position;for(let i=0;i<p.count;i++){let k=.92+.1*Math.sin(p.getX(i)*5.1+p.getY(i)*3.2+seed)*Math.cos(p.getZ(i)*4.3+seed);p.setXYZ(i,p.getX(i)*k,p.getY(i)*k*.85,p.getZ(i)*k);}g.computeVertexNormals();add(g,rand(seed)>.5?'leaf':'leafLight',x,y,z);}
 function barrel(x,z,scale=1){solids.push({x,z,w:.86*scale,d:.86*scale,h:1.04*scale});const pts=[];for(let i=0;i<=8;i++){const t=i/8;pts.push(new THREE.Vector2((.36+Math.sin(t*Math.PI)*.085)*scale,t*1.02*scale));}add(new THREE.LatheGeometry(pts,12),'wood',x,0,z);[.13,.5,.89].forEach(y=>add(new THREE.TorusGeometry((.36+Math.sin(y*Math.PI)*.085)*scale,.027*scale,4,16),'dark',x,y*scale,z,Math.PI/2));cyl('timber',x,1.025*scale,z,.35*scale,.035,12);}
 function crate(x,z,s=1){solids.push({x,z,w:s,d:s,h:s});box('wood',x,s/2,z,s,s,s);for(const dx of [-s/2,s/2])box('timber',x+dx,s/2,z,.07,s+.04,s+.06);beam('timber',[x-s/2,.07,z+s/2+.02],[x+s/2,s-.07,z+s/2+.02],.08);}
 function window(x,y,z,side=1){box('dark',x,y,z,1.07,1.48,.12);box('glass',x,y,z+side*.075,.86,1.25,.04);box('timber',x,y,z+side*.11,.065,1.35,.07);box('timber',x,y+.12,z+side*.12,.94,.065,.07);box('stone',x,y-.79,z,1.34,.14,.5);for(const dx of [-.72,.72]){box('cloth',x+dx,y,z+side*.12,.32,1.4,.11);for(let k=-1;k<=1;k++)box('timber',x+dx,y+k*.4,z+side*.19,.33,.055,.04);}}
 function house(x,z,w,d,h,id){
  const rh=2.5+rand(id+5)*1.5;
  const b={x,z,w,d,h,rh,id}; b.walls=houseWalls(b); buildings.push(b);
  const finish=['plaster','ochre','rose'][id%3];
  for(const panel of b.walls){
   box('stone',panel.x,.37,panel.z,panel.w,.74,panel.d);
   box(finish,panel.x,(ROOM_HEIGHT+.74)/2,panel.z,panel.w,ROOM_HEIGHT-.74,panel.d);
   block(panel.x,ROOM_HEIGHT/2,panel.z,panel.w,ROOM_HEIGHT,panel.d);
  }
  box('wood',x,.025,z,w-.3,.05,d-.3);
  box(finish,x,(h+ROOM_HEIGHT)/2,z,w,h-ROOM_HEIGHT,d);
  block(x,(h+ROOM_HEIGHT)/2,z,w,h-ROOM_HEIGHT,d);
  box('timber',x,h,z,w+.3,.24,d+.3);
  box('timber',x,ROOM_HEIGHT,z,w+.12,.22,d+.12);
  // A furnished ground floor with a clear path between the two open doors.
  const tx=x-w/2+1.6;
  box('wood',tx,.88,z,1.7,.14,2.2);
  for(const dx of [-.65,.65])for(const dz of [-.86,.86])box('timber',tx+dx,.42,z+dz,.12,.84,.12);
  solids.push({x:tx,z,w:1.7,d:2.2,h:.96});
  box('cloth',x,.07,z,2.2,.025,d*.64);
  box('wood',x+w/2-.7,1.15,z,.65,.15,2.7);
  for(let j=0;j<3;j++)cyl('brass',x+w/2-.72,1.37,z-.65+j*.45,.12,.3);
  for(const dx of [-w*.27,w*.27])box('timber',x+dx,ROOM_HEIGHT-.16,z,.2,.24,d);
  for(const xx of [-w/2,w/2])for(const zz of [-d/2,d/2])box('timber',x+xx,h/2,z+zz,.2,h,.2);
  for(const side of [-1,1]){
   const zz=z+side*(d/2+.055);
   for(let xx=-w/2+2;xx<w/2;xx+=2.5){const base=Math.abs(xx)<DOOR_WIDTH/2+.12?ROOM_HEIGHT:0;box('timber',x+xx,(h+base)/2,zz,.15,h-base,.15);if(xx+2.3<w/2)beam('timber',[x+xx,3.3,zz],[x+xx+2.3,h-.1,zz],.12);}
   for(let xx=-w/2+1.7;xx<w/2-1;xx+=2.8){window(x+xx,h-1.8,zz,side);if(h>8)window(x+xx,4.7,zz,side);}
   const jamb=DOOR_WIDTH/2+.07;
   for(const dx of [-jamb,jamb])box('timber',x+dx,1.52,zz,.15,3.04,.24);
   box('timber',x,3.02,zz,DOOR_WIDTH+.35,.22,.27);
   // Door leaf folded back against the facade. The opening remains clear.
   for(let k=0;k<6;k++)box('wood',x-jamb-.17-k*.18,1.32,zz+side*.16,.17,2.64,.11);
   box('stone',x,.035,zz+side*.22,2.55,.07,.7);
   box('dark',x+1.25,2.1,zz+side*.35,.08,.5,.08);box('lamp',x+1.25,2.25,zz+side*.35,.22,.27,.22);box('dark',x+1.25,2.44,zz+side*.35,.34,.1,.34);
  }
  // Masoned gables and textured roof slopes, with roof edges and ridge tiles.
  for(const side of [-1,1]){
   const g=new THREE.BufferGeometry();const zz=z+side*d/2;
   g.setAttribute('position',new THREE.Float32BufferAttribute([x-w/2,h,zz,x+w/2,h,zz,x,h+rh,zz],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,w/3,0,w/6,rh/3],2));g.computeVertexNormals();if(side<0)g.scale(-1,1,1).translate(2*x,0,0);proxy(g.clone(),0,0,0);add(g,'plaster',0,0,0);
   beam('timber',[x-w/2-.25,h,zz],[x,h+rh+.1,zz],.19);beam('timber',[x+w/2+.25,h,zz],[x,h+rh+.1,zz],.19);beam('timber',[x,h,zz],[x,h+rh,zz],.16);
  }
  for(const side of [-1,1]){
   const width=w/2+.5, rise=rh+.15,len=Math.hypot(width,rise),za=z-d/2-.5,zb=z+d/2+.5;
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.Float32BufferAttribute([x,h+rh,za,x+side*width,h-.08,za,x+side*width,h-.08,zb,x,h+rh,za,x+side*width,h-.08,zb,x,h+rh,zb],3));
   g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,len/3,0,len/3,(d+1)/3,0,0,len/3,(d+1)/3,0,(d+1)/3],2));g.computeVertexNormals();
   proxy(g.clone(),0,0,0);
   add(g,id%4===0?'roofDark':'roof',0,0,0);
   beam('timber',[x+side*(w/2+.45),h-.05,z-d/2-.5],[x+side*(w/2+.45),h-.05,z+d/2+.5],.18);
  }
  for(let zz=-d/2;zz<=d/2;zz+=.43)add(new THREE.CylinderGeometry(.16,.16,.45,8,1,false,0,Math.PI),'roof',x,h+rh+.04,z+zz,Math.PI/2);
  const cx=x+w*.26,cz=z-d*.22;block(cx,h+rh+.6,cz,.91,2.4,.9);box('stone',cx,h+rh+.55,cz,.85,2.25,.82);box('stone',cx,h+rh+1.7,cz,1.05,.2,1.05);box('dark',cx,h+rh+1.82,cz,.66,.04,.66);solids.push({x:cx,z:cz,w:.88,d:.85,bottom:h+rh-.58,h:h+rh+1.85});
  barrel(x-w/2-.7,z-d/2+1,.9);crate(x+w/2+.7,z+d/2-1,.8);
  for(let n=0;n<3;n++){const xx=x-w/2+1.7+n*2.8;if(xx<x+w/2-1){box('wood',xx,h-2.8,z+d/2+.4,1.4,.26,.6);for(let f=0;f<7;f++)leaf(xx-.55+f*.17,h-2.55+rand(f+id)*.2,z+d/2+.4,.17,f+id);}}
  eggSites.push({x:x-w/2-1.3,y:.6,z:z-d/2+2},{x:x+w/2+1.25,y:.6,z:z+d/2-2},{x,y:h+rh+.65,z:z+d*.25,roof:true},{x:x+.9,y:h+rh+.65,z:cz,roof:true});
 }
 // Cobbles, a green border and the broad central lane.
 const ground=new THREE.PlaneGeometry(156,156);let uv=ground.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*52,uv.getY(i)*52);add(ground,'cob',0,-.025,0,-Math.PI/2);
 let id=0;for(const z of [-42,-22,2,24,43])for(const x of [-35,-15,15,35])house(x,z,10.5+rand(id)*2.5,11.3+rand(id+1)*2,6.2+rand(id+2)*3.4,id++);
 // Monumental enclosure, buttresses, crenellations and gate.
 for(const [x,z,w,d] of [[-64,0,3,130],[64,0,3,130],[0,64,130,3]]){
  block(x,14,z,w,28,d);box('stone',x,14,z,w,28,d);box('stone',x,27.6,z,w+.8,.8,d+.8);
  for(let p=-62;p<=62;p+=4){box('stone',w>5?p:x,28.5,d>5?p:z,1.5,1.7,1.5);}
  for(let p=-58;p<=58;p+=12){box('stone',w>5?p:x+(x<0?1.8:-1.8),13,d>5?p:z-1.8,2,26,2);}
 }
 for(const xx of [-36,36]){block(xx,14,-64,56,28,3);box('stone',xx,14,-64,56,28,3);}
 box('stone',0,22.5,-64,18,11,3);for(const xx of [-9,9]){box('stone',xx,10,-63,3,20,5);}
 block(0,14,-63.5,17,28,1);
 const gate= new THREE.ExtrudeGeometry(archShape(13,18),{depth:.5,bevelEnabled:false});add(gate,'timber',0,0,-63);
 for(let xx=-5.6;xx<6;xx+=.8)box('dark',xx,7.5,-62.4,.13,15,.2);
 for(const xx of [-60,60])for(const zz of [-60,60]){proxy(new THREE.CylinderGeometry(4.2,4.2,30,16),xx,15,zz);cyl('stone',xx,15,zz,4.2,30,16);cyl('stone',xx,30.1,zz,4.5,.8,16);for(let t=0;t<12;t++){const a=t*Math.PI/6;box('stone',xx+4.3*Math.cos(a),31,zz+4.3*Math.sin(a),.9,1.6,.9);}}
 // Plaza fountain, market stalls, benches, ivy and shade trees.
 cyl('stone',0,.3,-7,3.2,.6,32);cyl('dark',0,.63,-7,2.72,.04,32);cyl('stone',0,1.15,-7,.38,2,12);cyl('stone',0,1.9,-7,1.3,.24,24);
 for(const x of [-9,9]){solids.push({x,z:-6,w:1.1,d:3.2,h:.75});box('timber',x,.65,-6,1.1,.16,3.2);box('timber',x,.4,-7,.1,.8,.1);box('timber',x,.4,-5,.1,.8,.1);}
 for(let i=0;i<5;i++){const x=-9+i*4.5,z=-30;solids.push({x,z,w:3.6,d:2,h:1.22});box('wood',x,1.1,z,3.6,.2,2);for(const dx of [-1.8,1.8])for(const dz of [-1,1])box('timber',x+dx,1.5,z+dz,.1,3,.1);const a=new THREE.PlaneGeometry(3.9,2.7);add(a,i%2?'cloth':'rose',x,2.9,z,-Math.PI/2+.18);barrel(x-.7,z+.5,.55);crate(x+.9,z+.3,.6);}
 for(let i=0;i<14;i++){const side=i%2?-1:1;const x=side*(5.8+rand(i)*1.1),z=-51+rand(i+40)*98;if(Math.abs(z+7)<8)continue;solids.push({x,z,w:.5,d:.5,h:4.6});cyl('timber',x,2.3,z,.25,4.6,8);beam('timber',[x,3,z],[x+.9,4.4,z+.5],.18);for(let k=0;k<5;k++)leaf(x+Math.cos(k*2.4)*1.3,4.5+rand(i+k)*1.2,z+Math.sin(k*2.4)*1.3,1.7,k+i);}
 // A secluded courtyard, connected through the east alley.
 for(let i=0;i<5;i++)crate(34+i*.95,53,.8);
 
 eggSites.push({x:0,y:.7,z:43},{x:-4,y:.6,z:34},{x:5,y:.6,z:24},{x:0,y:.6,z:15},{x:8,y:.6,z:5},{x:-7,y:.6,z:-2},{x:4,y:.6,z:-15},{x:-5,y:.6,z:-24},{x:5,y:.6,z:-39},{x:0,y:.6,z:-51},{x:35,y:.6,z:50},{x:-34,y:.6,z:52},{x:53,y:.6,z:13},{x:-53,y:.6,z:-7});
 for(const [m,gs] of Object.entries(buckets)){const merged=mergeGeometries(gs,false);const mesh=new THREE.Mesh(merged,mats[m]);mesh.castShadow=m!=='cob';mesh.receiveShadow=true;mesh.name=`Town-${m}`;scene.add(mesh);for(const g of gs)g.dispose();}
 progress('Les rues et les toits sont prêts');
 const banners=[];
 for(const z of [18,-18]){
  const points=[];for(let i=0;i<=20;i++){const x=-9+i*.9;points.push(new THREE.Vector3(x,5.8-.8*(1-(x/9)**2),z));}
  const cable=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,.018,4,false),mats.dark);scene.add(cable);
  for(let i=0;i<15;i++){const x=-8.4+i*1.2,y=5.8-.8*(1-(x/9)**2);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([x-.38,y,z,x+.38,y,z,x,y-.75,z+.08],3));g.computeVertexNormals();const m=(i%3?mats.cloth:mats.rose).clone();m.side=THREE.DoubleSide;const flag=new THREE.Mesh(g,m);scene.add(flag);banners.push(flag);}
 }
 for(const item of solids){
  const bottom=item.bottom||0;
  block(item.x,(item.h+bottom)/2,item.z,item.w,item.h-bottom,item.d);
 }
 block(0,-.1,0,125,.2,125);
 return {mats,banners,buildings,anchors,eggSites};
}

export function roofHeight(b,x,z){if(Math.abs(x-b.x)>b.w/2+.4||Math.abs(z-b.z)>b.d/2+.4)return -Infinity;return b.h+b.rh*(1-Math.min(1,Math.abs(x-b.x)/(b.w/2+.4)));}
export function groundAt(x,z,previousY=0){
 let y=0;
 for(const b of buildings){
  const h=roofHeight(b,x,z);
  if(h!==-Infinity && previousY>=h-.65)y=Math.max(y,h+.05);
 }
 for(const solid of solids){
  if(previousY>=solid.h-.08 && Math.abs(x-solid.x)<=solid.w/2 && Math.abs(z-solid.z)<=solid.d/2)y=Math.max(y,solid.h);
 }
 for(const t of towers){
  if(previousY>=t.h-.2 && Math.hypot(x-t.x,z-t.z)<=t.r)y=Math.max(y,t.h);
 }
 return y;
}
export function collide(pos,radius=.36,ignoreRoofs=false){
 pos.x=THREE.MathUtils.clamp(pos.x,-MAP_RADIUS+radius,MAP_RADIUS-radius);pos.z=THREE.MathUtils.clamp(pos.z,-MAP_RADIUS+radius,MAP_RADIUS-radius);
 for(const b of buildings){
  if(Math.abs(pos.x-b.x)>b.w/2+radius || Math.abs(pos.z-b.z)>b.d/2+radius)continue;
  if(!ignoreRoofs && pos.y>=roofHeight(b,pos.x,pos.z)-.7)continue;
  if(!ignoreRoofs && b.walls && pos.y+1.65<=ROOM_HEIGHT+.01){
   for(const wall of b.walls)resolveRect(pos,wall,radius);
  }else resolveRect(pos,b,radius);
 }
 for(const b of solids){if(pos.y<b.h-.05&&pos.y+1.65>(b.bottom||0))resolveRect(pos,b,radius);}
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

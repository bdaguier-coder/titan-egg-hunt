import * as T from '../vendor/three.module.js';
import {lotPoint} from './boroughs.js';
export const CAPACITY=30;
const steel=new T.MeshStandardMaterial({color:0x83969a,metalness:.65,roughness:.34});
const brass=new T.MeshStandardMaterial({color:0xd0ac62,metalness:.5,roughness:.45});
const strap=new T.MeshStandardMaterial({color:0x4d382b});
function tank(){
 const g=new T.Group();const can=new T.Mesh(new T.CapsuleGeometry(.14,.43,4,12),steel);g.add(can);
 for(const y of [-.18,.18]){const ring=new T.Mesh(new T.CylinderGeometry(.15,.15,.045,12),brass);ring.position.y=y;g.add(ring);}
 const valve=new T.Mesh(new T.CylinderGeometry(.062,.062,.12,8),brass);valve.position.y=.37;g.add(valve);return g;
}
function kit(){
 const g=new T.Group();for(const side of [-1,1]){const can=tank();can.rotation.z=Math.PI/2;can.position.set(0,.12,side*.22);g.add(can);
 const reel=new T.Mesh(new T.CylinderGeometry(.17,.17,.10,14),brass);reel.rotation.x=Math.PI/2;reel.position.set(.19,.21,side*.31);g.add(reel);}
 const pack=new T.Mesh(new T.BoxGeometry(.61,.32,.35),strap);pack.position.y=.19;g.add(pack);return g;
}
export class Supplies{
 constructor(scene){this.scene=scene;this.items=[];this.models={kit:kit(),gas:tank()};}
 reset(houses,opening=null){
  for(const item of this.items)this.scene.remove(item.mesh);
  this.items=[];this.equipped=false;this.gas=0;this.recharged=false;
  const near=opening?houses.filter(b=>Math.abs(b.x-opening.x)<34&&Math.abs(b.z-opening.z)<17):
   houses.filter(b=>Math.abs(b.x)<22&&b.z>34&&b.z<50);
  const chosen=near[Math.floor(Math.random()*near.length)]??houses[0];this.kitHouse=chosen;
  const offset=Math.floor(Math.random()*6);
  for(const b of houses){
   const type=b===chosen?'kit':'gas';if(type==='gas'&&(b.id+offset)%6!==0&&!(near.includes(b)))continue;
   const p=lotPoint(b,0,2.2),mesh=this.models[type].clone();mesh.position.set(p.x,(b.base??0)+.52,p.z);mesh.visible=false;this.scene.add(mesh);this.items.push({type,b,mesh,used:false});
  }
 }
 nearby(p,room){for(const i of this.items)if(!i.used)i.mesh.visible=i.mesh.position.distanceToSquared(p)<22*22;return this.items.find(i=>!i.used&&(i.b===room||i.b.damage>=3)&&p.distanceToSquared(i.mesh.position)<2.6**2);}
 take(i){
  if(!i||i.used)return false;
  if(i.type==='gas'&&(!this.equipped||this.gas===CAPACITY))return false;
  i.used=true;i.mesh.visible=false;this.equipped=true;this.gas=CAPACITY;this.recharged=i.type==='gas';return true;
 }
 fire(){if(!this.equipped||!this.gas)return false;this.recharged=false;this.gas--;return true;}
}

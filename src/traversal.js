import * as THREE from '../vendor/three.module.js';

export const CABLE_RANGE = 54;
const up = new THREE.Vector3(0, 1, 0);

// Positive is in front of the actor. The rendered characters face local +Z.
export function facingDot(titan, position) {
 const dx=position.x-titan.pos.x, dz=position.z-titan.pos.z;
 const length=Math.hypot(dx,dz);
 if (length<.001) return 0;
 const yaw=titan.actor.root.rotation.y;
 return (Math.sin(yaw)*dx+Math.cos(yaw)*dz)/length;
}

export function canSeePlayer(titan, position, occluded) {
 if (occluded || titan.defeated) return false;
 const distance=Math.hypot(position.x-titan.pos.x,position.z-titan.pos.z);
 return distance<titan.detect && position.y-(titan.pos.y||0)<titan.height*1.4 &&
  (distance<2 || facingDot(titan,position)>.15);
}

function titanCrouch(titan) {
 return titan.profile?.gait===4?Math.min(1,titan.gaitBlend??0):0;
}

function bodyHit(ray, titan, y, rx, ry, rz) {
 const scale=new THREE.Vector3(rx,ry,rz).multiplyScalar(titan.height);
 const crouch=titanCrouch(titan),yaw=titan.actor.root.rotation.y;
 const forward=crouch*y*titan.height*.30;
 const center=titan.pos.clone().add(new THREE.Vector3(Math.sin(yaw)*forward,y*titan.height*(1-.38*crouch),Math.cos(yaw)*forward));
 scale.y*=1-.32*crouch;scale.z*=1+.48*crouch;
 const origin=ray.origin.clone().sub(center).applyAxisAngle(up,-titan.actor.root.rotation.y).divide(scale);
 const direction=ray.direction.clone().applyAxisAngle(up,-titan.actor.root.rotation.y).divide(scale);
 const a=direction.lengthSq(), b=origin.dot(direction), c=origin.lengthSq()-1;
 const disc=b*b-a*c;
 if(disc<0)return Infinity;
 const root=Math.sqrt(disc), near=(-b-root)/a, far=(-b+root)/a;
 return near>=0?near:far>=0?far:Infinity;
}

export function projectileContact(raycaster,surfaces,titans){
 const wall=raycaster.intersectObjects(surfaces,false)[0];
 let distance=Math.min(raycaster.far,wall?.distance??Infinity),titan=null;
 for(const t of titans){
  if(t.role==='reserve'||t.defeated)continue;
  const volumes=t.physics?.body??[[.66,.17,.245,.12],[.91,.084,.099,.083],[.28,.115,.27,.096]];
  const margin=.15/t.height;
  for(const [y,xr,yr,zr] of volumes){
   const hit=bodyHit(raycaster.ray,t,y,xr+margin,yr+margin,zr+margin);
   if(hit<distance){distance=hit;titan=t;}
  }
 }
 if(!titan&&!wall)return null;
 return {titan,point:raycaster.ray.at(titan?distance:Math.max(0,distance-.12),new THREE.Vector3())};
}

export function aimedTarget(raycaster, surfaces, titans, player) {
 const first=raycaster.intersectObjects(surfaces,false)[0];
 let distance=first?.distance??Infinity;
 let target=first?{kind:'surface',point:first.point.clone(),normal:first.face.normal.clone().transformDirection(first.object.matrixWorld)}:null;
 if(target && target.normal.dot(raycaster.ray.direction)>0)target.normal.negate();
 for(const titan of titans){
  if(titan.role==='reserve'||titan.defeated||Math.hypot(titan.pos.x-player.x,titan.pos.z-player.z)>CABLE_RANGE+titan.height*.4)continue;
  const h=titan.height;
  // Lightweight moving hit volumes follow the yaw and height of each giant.
  const volumes=titan.physics?.body??[[.66,.17,.245,.12],[.91,.084,.099,.083],[.28,.115,.27,.096]];
  const hit=Math.min(...volumes.map(volume=>bodyHit(raycaster.ray,titan,...volume)));
  if(hit>=distance||hit>raycaster.far)continue;
  distance=hit;
  const point=raycaster.ray.at(hit,new THREE.Vector3());
  const rear=facingDot(titan,point)<-.32 && facingDot(titan,player)<-.16 && point.y-titan.pos.y>h*(.46-.18*titanCrouch(titan));
  const local=point.clone().sub(titan.pos).applyAxisAngle(up,-titan.actor.root.rotation.y);
  target={kind:'titan',titan,point,local,rear};
 }
 if(!target)return null;
 const reach=target.point.distanceTo(player.clone().addScaledVector(up,1));
 return reach>=.9 && reach<=CABLE_RANGE?target:null;
}

export function cableAnchor(target) {
 if(target.kind==='surface')return target.point;
 return target.local.clone().applyAxisAngle(up,target.titan.actor.root.rotation.y).add(target.titan.pos);
}

export function napePosition(titan) {
 const yaw=titan.actor.root.rotation.y;
 const [height,depth]=titan.physics?.nape??[.82,-.115];
 const crouch=titanCrouch(titan),offset=titan.height*(depth+.19*crouch)-.43;
 const playerY=Math.max(0,titan.height*height*(1-.39*crouch)-1.02);
 return titan.pos.clone().add(new THREE.Vector3(Math.sin(yaw)*offset,playerY,Math.cos(yaw)*offset));
}

export function surfaceLanding(target) {
 const p=target.point.clone(), n=target.normal;
 if(n.y>.35){p.addScaledVector(n,.13);p.y+=.02;}
 else {p.addScaledVector(n,.65);p.y=Math.max(0,p.y-1.02);}
 return p;
}

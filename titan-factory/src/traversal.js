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

function bodyHit(ray, titan, y, rx, ry, rz) {
 const design=titan.actor.design;
 const width=design?(y>.85?design.head:design.width*(y>.5?design.trunk:1)):1;
 const scale=new THREE.Vector3(rx*width,ry*(y>.85?(design?.head??1):1),rz*(y>.85?(design?.head??1):1)).multiplyScalar(titan.height);
 const center=titan.pos.clone(); center.y+=y*titan.height;
 const origin=ray.origin.clone().sub(center).applyAxisAngle(up,-titan.actor.root.rotation.y).divide(scale);
 const direction=ray.direction.clone().applyAxisAngle(up,-titan.actor.root.rotation.y).divide(scale);
 const a=direction.lengthSq(), b=origin.dot(direction), c=origin.lengthSq()-1;
 const disc=b*b-a*c;
 if(disc<0)return Infinity;
 const root=Math.sqrt(disc), near=(-b-root)/a, far=(-b+root)/a;
 return near>=0?near:far>=0?far:Infinity;
}

export function aimedTarget(raycaster, surfaces, titans, player) {
 const first=raycaster.intersectObjects(surfaces,false)[0];
 let distance=first?.distance??Infinity;
 let target=first?{kind:'surface',point:first.point.clone(),normal:first.face.normal.clone().transformDirection(first.object.matrixWorld)}:null;
 if(target && target.normal.dot(raycaster.ray.direction)>0)target.normal.negate();
 for(const titan of titans){
  if(titan.defeated)continue;
  const h=titan.height;
  // Lightweight moving hit volumes follow the yaw and height of each giant.
  const hit=Math.min(bodyHit(raycaster.ray,titan,.66,.17,.245,.12),
    bodyHit(raycaster.ray,titan,.91,.084,.099,.083),
    bodyHit(raycaster.ray,titan,.28,.115,.27,.096));
  if(hit>=distance||hit>raycaster.far)continue;
  distance=hit;
  const point=raycaster.ray.at(hit,new THREE.Vector3());
  const rear=facingDot(titan,point)<-.32 && facingDot(titan,player)<-.16 && point.y-titan.pos.y>h*.46;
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
 if(titan.actor.design&&titan.actor.bones.neck_01){
  const neck=titan.actor.point('neck_01'),offset=titan.height*.065*titan.actor.design.head+.43;
  return neck.add(new THREE.Vector3(-Math.sin(yaw)*offset,-1.02,-Math.cos(yaw)*offset));
 }
 const offset=titan.height*.115+.43;
 return titan.pos.clone().add(new THREE.Vector3(-Math.sin(yaw)*offset,titan.height*.82-1.02,-Math.cos(yaw)*offset));
}

export function surfaceLanding(target) {
 const p=target.point.clone(), n=target.normal;
 if(n.y>.35){p.addScaledVector(n,.13);p.y+=.02;}
 else {p.addScaledVector(n,.65);p.y=Math.max(0,p.y-1.02);}
 return p;
}

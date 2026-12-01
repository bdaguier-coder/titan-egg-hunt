import * as T from '../vendor/three.module.js';

// During stance, retain the first ground contact in world coordinates.
// Release on lift, excess stretch, teleport or change of locomotion.
export function plantFeet(actor,ground,dt) {
 const h=actor.height;
 actor.plants??={};
 for(const side of ['l','r']){
  const name='foot_'+side,bone=actor.bones[name];
  const ankle=bone.getWorldPosition(new T.Vector3()),floor=ground(ankle.x,ankle.z);
  const gap=ankle.y-floor,plant=actor.plants[side];
  if(plant&&(plant.clip!==actor.current||gap>h*.095||ankle.distanceTo(plant.p)>h*.13))delete actor.plants[side];
  if(!actor.plants[side]&&gap<h*.064)actor.plants[side]={p:new T.Vector3(ankle.x,floor+.043*h,ankle.z),clip:actor.current,weight:0};
  const contact=actor.plants[side];if(!contact)continue;
  contact.weight=T.MathUtils.damp(contact.weight,1,18,dt);
  const target=ankle.lerp(contact.p,contact.weight);
  // Only update the ancestors of the foot. The whole city rig is not needed for this solve.
  for(let pass=0;pass<2;pass++)for(const id of ['calf_','thigh_']){
   const joint=actor.bones[id+side],pivot=joint.getWorldPosition(new T.Vector3());
   const from=bone.getWorldPosition(new T.Vector3()).sub(pivot).normalize(),to=target.clone().sub(pivot).normalize();
   if(from.lengthSq()<.5||to.lengthSq()<.5)continue;
   const parent=joint.parent.getWorldQuaternion(new T.Quaternion());
   const q=new T.Quaternion().setFromUnitVectors(from,to);
   joint.quaternion.premultiply(q.premultiply(parent.clone().invert()).multiply(parent));
  }
 }
}

import * as T from '../vendor/three.module.js';

export function gripContext(height,relativeY,{air=false,indoors=false,wall=false,moving=false}={}){
 if(air)return 'flight';
 if(indoors)return 'interior';
 if(relativeY>height*.26)return 'roof';
 if(wall)return 'facade';
 return moving?'moving':'street';
}
export function approach(actor,origin,mouth,phase,context) {
 const h=actor.height,yaw=actor.root.rotation.y,front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
 const side=new T.Vector3(front.z,0,-front.x),t=T.MathUtils.smoothstep(phase,1.15,3.35);
 const aim=origin.clone().add(new T.Vector3(0,.94,0));
 const grip=mouth.clone().addScaledVector(front,.22).addScaledVector(side,-Math.min(.33,h*.038));grip.y-=.53;
 aim.lerp(grip,t);
 const arc=Math.sin(t*Math.PI);
 aim.y+=arc*h*(context==='roof'||context==='flight'?.035:.105);
 aim.addScaledVector(side,arc*h*({interior:.11,facade:.08,moving:-.07,flight:-.09}[context]??.045));
 actor.reach(aim);
 const close=T.MathUtils.smoothstep(phase,.76,1.37);
 for(const [finger,curl] of [['index',.52],['middle',.67],['ring',.76],['pinky',.81],['thumb',.38]]){
  for(const segment of ['01','02','03'])actor.bones[finger+'_'+segment+'_r']?.rotateX(curl*close);
 }
 return actor.point('hand_r');
}

export function lowerForGrip(actor,feet,origin,time){
 const depth=T.MathUtils.clamp((actor.root.position.y+actor.height*.5-origin.y-.94)/actor.height,0,.39);
 const bend=T.MathUtils.smoothstep(time,0,.88)*(1-T.MathUtils.smoothstep(time,1.22,3.05));
 const pelvis=actor.bones.pelvis;if(!pelvis||!bend||!depth)return;
 const parent=pelvis.parent,delta=new T.Vector3(0,-actor.height*depth*bend,0);
 delta.applyQuaternion(parent.getWorldQuaternion(new T.Quaternion()).invert()).divide(parent.getWorldScale(new T.Vector3()));
 pelvis.position.add(delta);actor.bones.spine_02?.rotateX(.72*bend);actor.bones.spine_03?.rotateX(.32*bend);
 for(const [j,side] of ['l','r'].entries())actor.solveIK('foot_'+side,['calf_'+side,'thigh_'+side],feet[j],3);
}

export function reactToGrip(bones,time){
 const hold=T.MathUtils.smoothstep(time,.72,1.4);
 const pulse=Math.sin(time*7)*hold;
 bones.upperarm_l?.rotateZ(-.35*hold-.17*pulse);bones.upperarm_r?.rotateZ(.42*hold-.13*pulse);
 bones.lowerarm_l?.rotateX(.45*hold);bones.lowerarm_r?.rotateX(.61*hold);
 bones.thigh_l?.rotateX(.33*hold+.21*pulse);bones.thigh_r?.rotateX(-.14*pulse);
 bones.head?.rotateY(.18*pulse);
}

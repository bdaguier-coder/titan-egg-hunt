import * as T from '../vendor/three.module.js';

// Anatomical masks live in bind space, so the eyelids follow the head at every scale.
export function finishSurface(mesh, source, profile, id) {
 const g=mesh.geometry, rest=source.attributes.position, count=rest.count, mat=mesh.material;
 const skin=mat.name==='Skin',brow=mat.name==='Eyebrow',lash=mat.name==='Eyelash',iris=mat.name==='Iris';
 if(mat.name==='Cornea'){mat.roughness=.12;mat.depthWrite=false;mat.opacity=.12;}
 if(iris){mat.roughness=.26;mat.color.set(id===0?'#687c65':id%3?'#765a38':'#4d6467');}
 if(mat.name==='Eye'){mat.color.set('#eee1d4');mat.roughness=.27;}
 if(!skin&&!brow&&!lash&&!iris)return;
 const blink=new Float32Array(count*3),focus=blink.slice(),gaze=blink.slice(),smile=blink.slice(),colors=new Float32Array(count*3);
 const bell=n=>Math.exp(-n*n);
 for(let i=0;i<count;i++){
  const x=rest.getX(i),y=rest.getY(i),z=rest.getZ(i),ax=Math.abs(x);
  const orbit=bell((ax-.032)/.019)*bell((y-1.621)/.02)*T.MathUtils.smoothstep(z,.108,.136);
  const scale=profile.head*profile.orbit;
  if(skin||lash){
   const upper=T.MathUtils.smoothstep(y,1.617,1.624);
   blink[3*i+1]=orbit*(.006-.025*upper)*scale;
   blink[3*i+2]=orbit*.005*scale;
  }
  if(brow||skin){const f=brow?1:bell((y-1.634)/.011)*bell((ax-.031)/.029)*T.MathUtils.smoothstep(z,.10,.135);
   focus[3*i+1]=f*(ax-.035)*.23*scale;focus[3*i]=-Math.sign(x)*f*.0025*scale;}
  if(skin){const corner=bell((ax-.032)/.019)*bell((y-1.549)/.019)*T.MathUtils.smoothstep(z,.098,.14);
   smile[3*i]=Math.sign(x)*.006*corner*scale;smile[3*i+1]=.009*corner*scale;}
  if(iris)gaze[3*i]=.0028*scale;
  if(skin){
   const front=T.MathUtils.smoothstep(z,.08,.134);
   const socket=front*bell((ax-.033)/.024)*bell((y-1.607)/.014);
   const lip=front*bell(x/.035)*bell((y-1.549)/.008);
   const cheek=front*bell((ax-.054)/.025)*bell((y-1.582)/.03);
   const rib=bell((y-1.16)/.12)*bell((ax-.105)/.07)*(.5+.5*Math.cos(y*180+ax*24))*front;
   const fleck=.025*Math.sin(x*92+y*61+id)*Math.sin(z*115-y*23);
   colors.set([.98-.26*socket-.12*lip-.07*rib+fleck,.98-.31*socket-.29*lip-.16*cheek-.09*rib+fleck,.95-.24*socket-.20*lip-.13*cheek-.1*rib+fleck],3*i);
  }
 }
 if(skin){g.setAttribute('color',new T.BufferAttribute(colors,3));mat.vertexColors=true;mat.normalScale?.setScalar(.77);mat.roughness=.84;}
 g.morphTargetsRelative=true;
 g.morphAttributes.position=[blink,focus,gaze,smile].map(v=>new T.BufferAttribute(v,3));
 mesh.updateMorphTargets();mesh.morphTargetDictionary={blink:0,focus:1,gaze:2,smile:3};
}

export function animateIdentity(actor,time){
 const d=actor.design,phase=time+actor.variant*1.79,neck=actor.bones.neck_01;
 actor.bones.spine_02?.rotateX(d.stoop*.64);
 actor.bones.spine_03?.rotateX(d.stoop*.36);
 neck?.rotateX(-d.stoop*.48);
 neck?.rotateZ(d.tilt*(.76+.24*Math.sin(phase*1.7)));
 const walking=actor.current===d.gait||actor.current===d.run;
 if(walking){
  const cycle=actor.actions[actor.current].time/actor.actions[actor.current].getClip().duration*Math.PI*2;
  const sway=[.088,.071,.02,.055,.091,.045,.02,.035,.105,.012][actor.variant];
  actor.bones.spine_01?.rotateZ(Math.sin(cycle)*sway);
  actor.bones.spine_03?.rotateY(Math.cos(cycle)*sway*.65);
  if(actor.variant===0){actor.bones.lowerarm_l?.rotateX(.34+.23*Math.sin(cycle));neck?.rotateY(.18*Math.tanh(Math.sin(cycle+.8)*3));}
  if(actor.variant===8)actor.bones.clavicle_l?.rotateZ(.2);
 }
 if(!actor.highDetail)return;
 const blink=Math.pow(Math.max(0,Math.cos(phase*(1.15+.04*actor.variant))),180);
 for(const mesh of actor.expressionMeshes){
  const w=mesh.morphTargetInfluences;w[0]=blink;w[1]=actor.expressionFocus??(.35+.25*Math.sin(phase*.84));w[2]=actor.gaze??Math.sin(phase*.72)*.65;w[3]=actor.expressionSmile??actor.design.grin*(.4+.22*Math.sin(phase*.5));
 }
}

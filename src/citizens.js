import * as T from '../vendor/three.module.js';
import {approach,lowerForGrip} from './factory-grip.js';
import {prepareJaw,jawAt} from './capture.js';
import {clone as cloneRig} from '../vendor/SkeletonUtils.js';
import {terrain,field} from './city-plan.js';
import {lotPoint} from './boroughs.js';
import {collide,shelterAt} from './world.js';
const palette=[0x68725c,0x8e6653,0x646879,0x9b8970,0x51595a,0x887258];
const vec=p=>new T.Vector3(p.x,terrain(p.x,p.z),p.z);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export class Citizens{
 constructor(g,templates){
  this.g=g;this.detail=templates.map((template,i)=>{
   const root=cloneRig(template.scene);const box=new T.Box3().setFromObject(root),height=box.max.y-box.min.y;
   root.scale.setScalar(1.66/height);const pivot=new T.Group();root.position.y=-box.min.y*root.scale.y;pivot.add(root);g.scene.add(pivot);pivot.visible=false;
   root.traverse(o=>{if(o.isMesh&&/jacket|jeans/i.test(o.name)){o.material=o.material.clone();o.material.color.set(i?0x77654d:0x64736c);}});
   const mixer=new T.AnimationMixer(root),actions=Object.fromEntries(template.animations.filter(c=>['walk','run','idle','fall'].includes(c.name)).map(c=>[c.name,mixer.clipAction(c)]));
   const bones={};root.traverse(o=>{if(o.isBone)bones[o.name]=o;});
   return {pivot,mixer,actions,bones,name:''};
  });
  this.chips=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({color:0x897565}),32);
  this.chips.count=0;this.chips.frustumCulled=false;g.scene.add(this.chips);
  this.fragments=Array.from({length:32},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}));this.chipCursor=0;
  this.colors=new Map();this.pose=new T.Object3D();this.people=[];this.parts=[];
  const cloth=new T.MeshLambertMaterial();
  for(const [part,geometry] of [['coat',new T.CylinderGeometry(.19,.28,.59,8)],['face',new T.SphereGeometry(.154,8,6)],['hair',new T.SphereGeometry(.157,8,5,0,Math.PI*2,0,1.6)],['leg',new T.CapsuleGeometry(.073,.57,2,5)],['arm',new T.CapsuleGeometry(.066,.39,2,5)]]){
   const batch=new T.InstancedMesh(geometry,cloth,192);batch.frustumCulled=false;batch.count=0;g.scene.add(batch);this.parts.push({part,batch});
  }
 }
 reset(){
  const houses=this.g.world.buildings;for(const b of houses)if(b.damage)this.g.world.damage(b,0);
  for(const f of this.fragments)f.life=0;this.chips.count=0;
  this.people=Array.from({length:96},(_,i)=>{
   let b=houses[i<22?i%20:(i*47)%houses.length];const side=i%2?1:-1;
   if(i%12===11)b=houses.filter(h=>h.district==='Les Prés de la Lisière').sort((a,b)=>flat(a,field)-flat(b,field))[0];
   if(i%12===7)b=houses.find(h=>Math.floor(h.plan/2)===10&&h.id>i);
   if(i%12===9)b=houses.find(h=>h.district==='La Porte des Veilleurs'&&h.id>=i);
   if(i%12===1||i%12===5){const trade=i%12===1?5:7;b=houses.find(h=>Math.floor(h.plan/2)===trade&&h.id>=i);}

   const p=vec(lotPoint(b,0,side*(i%4?7.3:2.3)));
   return {id:i,b,side,p,pos:p,job:i%12,activity:0,workUntil:0,workNext:0,visitAt:this.g.time+2+i%9,thinkDebt:0,yaw:0,mode:i%4?'walk':'hide',phase:i%6,next:i%4?0:6+i%21,dead:false};
  });this.debt=0;this.lastNet=0;this.sounds=[];
 }
 spatial(kind,p,network=true){
  if(network&&['step','cry','wire','run'].includes(kind)&&this.g.duel?.active&&this.g.duel.role==='human'&&kind!=='break'&&this.sounds.length<16)this.sounds.push([kind,Math.round(p.x),Math.round(p.z)]);
  const g=this.g,cam=g.camera,dx=p.x-cam.position.x,dz=p.z-cam.position.z,dist=Math.hypot(dx,dz);
  if(dist>72||!g.sound.ctx||!g.sound.enabled)return;
  const c=g.sound.ctx,pan=c.createStereoPanner?.();if(!pan)return;
  pan.pan.value=T.MathUtils.clamp((dx*cam.matrixWorld.elements[0]+dz*cam.matrixWorld.elements[2])/Math.max(3,dist),-1,1);
  pan.connect(g.sound.fx);const cfg={step:[51,.32,.63],cry:[670,.24,.19],break:[85,.67,.72],run:[105,.10,.22],wire:[440,.14,.32],cluck:[420,.087,.17],bark:[170,.18,.33],hoof:[94,.09,.38],wheel:[80,.26,.24],hammer:[1130,.2,.3],bird:[1680,.13,.12],talk:[235,.16,.12]}[kind];
  g.sound.tone(cfg[0],c.currentTime,cfg[1],cfg[2]/(1+dist*.11),kind==='cry'||kind==='wire'?'triangle':'sawtooth',pan);
  if(['cluck','hoof','bird','talk','wheel'].includes(kind))g.sound.tone(cfg[0]*(kind==='bird'?1.32:.81),c.currentTime+.13,cfg[1]*.83,cfg[2]*.63/(1+dist*.11),'triangle',pan);
  setTimeout(()=>pan.disconnect(),1000);
 }
 damage(b){
  if(!b||b.id%3===1||b.damage>=4)return false;
  this.g.world.damage(b,(b.damage||0)+1);this.impact(b);return true;
 }
 impact(b){const g=this.g;
  if(b.damage>=2){
   g.routes.grids.clear();
   for(const e of g.eggs){if(!e.collected&&e.roof&&Math.abs(e.x-b.x)<b.w*.58&&Math.abs(e.z-b.z)<b.d*.68&&b.damage===4){e.y=b.base+.7;g.eggMeshes[e.id].position.y=e.y;}}
  }this.spatial('break',b);if(flat(g.camera.position,b)<46){
   for(let i=0;i<8;i++){
    const f=this.fragments[this.chipCursor++%this.fragments.length],p=lotPoint(b,(i-3.5)*.9,5.6);
    f.p.set(p.x,b.base+Math.min(b.h,2+b.damage*1.3+Math.sin(i)),p.z);f.v.set(Math.cos(i*3)*2,1+i%4,Math.sin(i*3)*2);
    if(b.turn)f.v.x+=2;else f.v.z+=2;f.life=1.8;f.angle=i;f.radius=.13+(i%3)*.085;
   }
   g.cameraShake=Math.max(g.cameraShake||0,.17);for(let i=0;i<5;i++)g.kickDust({pos:vec(lotPoint(b,i-2,5.4)),height:4,actor:{root:{rotation:{y:0}}}});}}
 building(t){return this.g.world.buildings.filter(b=>b.id%3!==1&&!(b.damage>=4)).sort((a,b)=>flat(a,t.pos)-flat(b,t.pos))[0];}
 strike(t,kind){
  const b=this.building(t);
  if(kind==='building'){if(b&&flat(t.pos,b)<Math.max(b.w,b.d)*.5+t.height*.65){this.damage(b);t.attackKind=kind;t.attackUntil=this.g.time+1;t.inspectUntil=this.g.time+1.2;t.inspected=b;}return;}
  const victim=this.people.filter(n=>!n.dead&&!n.held&&flat(n.p,t.pos)<t.height*(kind==='ground'?.54:.73)).sort((a,b)=>flat(a.p,t.pos)-flat(b.p,t.pos))[0];
  if(!victim||this.people.some(n=>n.held===t))return;t.attackKind=kind;t.attackUntil=this.g.time+1;
  const room=shelterAt(victim.p);if(room&&kind==='ground')return;
  if(room){const openings=[-5.5,5.5].map(z=>vec(lotPoint(room,0,z)));if(!openings.some(door=>flat(door,t.pos)<t.height*.6&&flat(door,victim.p)<t.height*.65))return;}
  this.spatial('cry',victim.p);
  if(kind==='ground'){victim.dead=true;this.spatial('step',t.pos);}else{victim.held=t;victim.gripKind=room?'interior':victim.mode==='flee'?'moving':'street';victim.feet=[t.actor.point('foot_l'),t.actor.point('foot_r')];victim.start=this.g.time;victim.origin=victim.p.clone();t.holdingUntil=t.inspectUntil=this.g.time+3.55;t.inspected=room;}
 }
 visible(t,n){
  const g=this.g,room=shelterAt(n.p),target=room?vec(lotPoint(room,0,n.side*6.1)):n.p.clone();
  const eye=t.pos.clone();eye.y+=t.height*.8;target.y+=1.3;const d=target.sub(eye);
  if(Math.sin(t.actor.root.rotation.y)*d.x+Math.cos(t.actor.root.rotation.y)*d.z < -2)return false;
  g.raycaster.far=Math.max(0,d.length()-.35);g.raycaster.set(eye,d.normalize());
  return !g.raycaster.intersectObjects(g.world.candidates(g.raycaster),false).length;
 }
 target(t){
  if(t.peopleAt>this.g.time)return t.civilGoal;
  t.peopleAt=this.g.time+.55;t.civilGoal=null;
  const n=this.people.filter(n=>!n.dead&&!n.held&&flat(n.p,t.pos)<18&&this.visible(t,n)).sort((a,b)=>flat(a.p,t.pos)-flat(b.p,t.pos))[0];
  if(!n)return null;const room=shelterAt(n.p);t.civilGoal=room?vec(lotPoint(room,0,n.side*7)):n.p;
  if(this.g.time>(t.attackAt||0)&&flat(t.pos,t.civilGoal)<t.height*.57){t.attackAt=this.g.time+2.2;if(room)this.strike(t,'building');this.strike(t,room||n.id%3?'grab':'ground');}
  return t.civilGoal;
 }
 tick(dt,simulate){
  const g=this.g;this.debt+=dt;
  if(this.debt>.10&&simulate){const step=this.debt;this.debt=0;
   for(const n of this.people){
    if(n.dead)continue;if(n.held){if(g.time-n.start>=3.55){n.held.jaw?.open(0);n.dead=true;n.held=null;}continue;}
    n.thinkDebt+=step;
    if(flat(n.p,g.camera.position)>65&&n.thinkDebt<.4)continue;
    const thought=Math.min(n.thinkDebt,.5);n.thinkDebt=0;
    const t=g.titans.find(t=>!t.defeated&&flat(t.pos,n.p)<17),room=shelterAt(n.p);
    const threatened=t&&flat(t.pos,n.b)<15;
    // Residents carry out short work cycles at actual workstations and return to the street.
    if(!t&&n.job!==10&&g.time>=n.workNext&&!n.trip){
     if(!n.activity){n.activity=1;n.workUntil=g.time+6+n.id%7;}
     if(g.time<n.workUntil){
      const outside=[2,3,4,6,9,11].includes(n.job),u=outside?(n.job===3?Math.sin(g.time*.9+n.id)*2.8:1.55):1.66;
      let station=vec(lotPoint(n.b,u,n.side*(outside?7.55:2.55)));
      if(n.job===11){const flock=g.life.entities.find(e=>e.kind==='poule'&&flat(e.p,field)<15);if(flock)station=flock.p.clone();}
      if(n.job===4){const partner=this.people.find(other=>other!==n&&other.job===4&&flat(other.p,n.p)<5);if(partner)station=partner.p.clone().add(new T.Vector3(1.25,0,.2));}

      const door=vec(lotPoint(n.b,0,n.side*5.45)),goal=(outside!==!room&&Math.abs(n.p.x-door.x)+Math.abs(n.p.z-door.z)>1.3)?door:station;
      const delta=goal.sub(n.p).setY(0),d=delta.length();
      if(d>.32){n.mode='walk';n.yaw=Math.atan2(delta.x,delta.z);n.p.addScaledVector(delta,Math.min(thought*(n.job===3?2.45:1.1),d)/d);collide(n.p,.22);n.p.y=terrain(n.p.x,n.p.z);}
      else{n.activity=2;n.mode='hide';}
      continue;
     }
     n.workNext=g.time+8+n.id%11;n.activity=0;
    }else if(t){n.activity=0;n.workNext=g.time+5;}
    if(n.mode==='hide'){
     if(!threatened&&g.time<n.next)continue;
     if(threatened)n.side=flat(t.pos,vec(lotPoint(n.b,0,7)))<flat(t.pos,vec(lotPoint(n.b,0,-7)))?-1:1;
     n.mode='exit';
    }
    const leavingTownhouse=n.id%5===1&&n.mode==='walk'&&!n.trip&&g.time>=n.visitAt;
    if(!room&&!n.trip&&(leavingTownhouse||t&&threatened)){
     const choices=g.world.nearbyBuildings(n.b.x+Math.sin(n.id)*14,n.b.z+Math.cos(n.id)*14).filter(b=>b!==n.b&&!(b.damage>=3)&&(!t||flat(t.pos,b)>17))
      .sort((a,b)=>flat(a,n.p)-flat(b,n.p)).slice(0,3);
     if(choices.length){
      const home=choices[n.id%choices.length];const a=vec(lotPoint(home,0,7.4)),b=vec(lotPoint(home,0,-7.4));
      n.side=flat(n.p,a)<flat(n.p,b)?1:-1;n.trip=n.side===1?a:b;n.b=home;n.route=null;
      n.mode=t?'flee':'walk';if(t&&n.id%7===0)this.spatial('cry',n.p);
     }
    }
    if(n.trip){
     if(flat(n.p,n.trip)<.7){n.trip=null;n.route=null;n.mode='flee';n.visitAt=g.time+15+n.id%12;}
     else{
      const point=g.routes.next(n,n.trip,g.time,.22),dx=point.x-n.p.x,dz=point.z-n.p.z,d=Math.hypot(dx,dz);
      if(d>.01){const travel=Math.min(d,thought*(n.mode==='flee'?3.2:1.25));n.p.x+=dx/d*travel;n.p.z+=dz/d*travel;n.yaw=Math.atan2(dx,dz);collide(n.p,.22);n.p.y=terrain(n.p.x,n.p.z);}
      continue;
     }
    }
    if(t&&!threatened&&n.mode==='walk')n.mode='flee';
    const phase=n.mode==='exit'?7.5:n.mode==='flee'&&n.b.damage!==4?2.1:7.8;
    let dest=vec(lotPoint(n.b,n.mode==='walk'?Math.sin(n.phase)*3:0,n.side*phase));
    if(n.mode==='flee'&&(threatened||n.b.damage===4)&&!shelterAt(n.p))dest=n.p.clone().add(n.p.clone().sub(t?.pos||vec(n.b)).setY(0).normalize().multiplyScalar(3));
    const delta=dest.sub(n.p).setY(0);if(delta.length()<.45){if(n.mode==='flee'){n.mode='hide';n.next=g.time+4+n.id%9;}else if(n.mode==='walk'){n.phase+=1.7;if(n.phase>12){n.mode='flee';n.phase=0;}}else n.mode='walk';continue;}
    if(n.mode==='flee'&&n.id%4===0&&g.time>(n.stepAt||0)){this.spatial('run',n.p);n.stepAt=g.time+.42;}n.yaw=Math.atan2(delta.x,delta.z);n.p.addScaledVector(delta.normalize(),thought*(n.mode==='flee'||n.mode==='exit'?3.2:1.13));collide(n.p,.22);n.p.y=terrain(n.p.x,n.p.z);
   }
  }
  if(!simulate)this.debt=0;
  for(const t of g.titans)if(!t.defeated&&(t.inspectUntil>g.time||t.attackUntil>g.time)){
   t.actor.setAnimation('idle');t.actor.update(0,g.time);t.actor.bones.spine_02?.rotateX(.38);
   if(t.inspected){const dest=vec(t.inspected);dest.y=t.inspected.h*.48;t.actor.reach(dest);}
   if(t.attackKind==='ground')t.actor.bones.upperarm_r?.rotateX(.8*Math.sin(Math.PI*Math.max(0,t.attackUntil-g.time)));
   const n=this.people.find(n=>n.held===t);if(n){const time=g.time-n.start;t.actor.setDetail(true);t.jaw??=prepareJaw(t.actor);lowerForGrip(t.actor,n.feet??[t.actor.point('foot_l'),t.actor.point('foot_r')],n.origin,time);t.jaw.open(jawAt(time));
    const hand=approach(t.actor,n.origin,t.jaw.mouth(),time,n.gripKind);hand.y-=.84;
    n.p.lerpVectors(n.origin,hand,T.MathUtils.smoothstep(time,.72,1.2));}}
  this.chips.count=0;
  for(const f of this.fragments){
   if(f.life<=0)continue;f.life-=dt;f.v.y-=9.8*dt;f.p.addScaledVector(f.v,dt);
   if(f.p.y<f.radius){f.p.y=f.radius;f.v.multiplyScalar(.38);f.v.y=Math.abs(f.v.y);}
   f.angle+=dt*f.v.length();this.pose.position.copy(f.p);this.pose.rotation.set(f.angle,f.angle*.6,0);
   this.pose.scale.setScalar(f.radius*Math.min(1,Math.max(0,f.life)*3));this.pose.updateMatrix();
   this.chips.setMatrixAt(this.chips.count++,this.pose.matrix);
  }
  this.chips.instanceMatrix.needsUpdate=true;this.draw(dt);
 }
 draw(dt){const g=this.g;
  const closest=this.people.filter(n=>!n.dead&&flat(n.p,g.camera.position)<14).sort((a,b)=>flat(a.p,g.camera.position)-flat(b.p,g.camera.position)).slice(0,this.detail.length);
  this.detail.forEach((rig,i)=>{const n=closest[i];rig.pivot.visible=!!n;if(!n)return;rig.pivot.position.copy(n.p);rig.pivot.rotation.set(0,n.yaw,0);
   rig.pivot.scale.setScalar(n.job===3?.72:1);
   const name=n.held?'fall':n.mode==='hide'?'idle':n.mode==='walk'?'walk':'run';
   if(name!==rig.name){rig.actions[rig.name]?.stop();rig.actions[name]?.reset().play();rig.name=name;}rig.mixer.update(dt);
   if(n.activity===2){
    const arm=rig.bones.upperarm_r,fore=rig.bones.lowerarm_r;
    if(arm)arm.rotateX(n.job===5?-.66+.46*Math.sin(g.time*4):-.36);
    if(fore)fore.rotateX(n.job===7||n.job===0?-.75:-.29);
    if(n.job===8){rig.pivot.rotateX(Math.PI/2);rig.pivot.position.y+=.24;}
   }
  });for(const {batch} of this.parts)batch.count=0;
  const p=this.pose;
  for(const n of this.people){if(n.dead||closest.includes(n)||flat(n.p,g.camera.position)>65)continue;const scale=n.job===3?.67:.88+(n.id%8)*.033;
   for(const {part,batch} of this.parts){for(const side of (part==='arm'||part==='leg'?[-1,1]:[0])){
    const arm=part==='arm',leg=part==='leg',offset=side*(arm?.245:.11)*scale;
    p.position.set(n.p.x+Math.cos(n.yaw)*offset,n.p.y+scale*({coat:1.04,face:1.54,hair:1.57,leg:.39,arm:1.04}[part]),n.p.z-Math.sin(n.yaw)*offset);
    p.rotation.set(0,n.yaw,0);if((leg||arm)&&n.mode!=='hide')p.rotateX(Math.sin(g.time*(n.mode==='walk'?5:10)+n.id)*side*(arm?-.49:.55));
    if(n.activity===2){if(arm)p.rotateX((n.job===5||n.job===1?-.7+.42*Math.sin(g.time*4):n.job===7||n.job===0?-.92:-.24));
     if(n.job===8){p.position.y=n.p.y+.23;p.position.z+=scale*({face:.61,hair:.65,leg:-.42,arm:.1,coat:0}[part]);p.rotateX(Math.PI/2);}}
    p.scale.set(scale*(n.id%3===0?1.12:1),scale,scale);p.updateMatrix();const j=batch.count++;batch.setMatrixAt(j,p.matrix);
    const tint=part==='face'?[0xc99070,0xe3b793,0xad795d][n.id%3]:part==='hair'?0x46332a:leg?0x403e3c:palette[n.id%6];if(!this.colors.has(tint))this.colors.set(tint,new T.Color(tint));batch.setColorAt(j,this.colors.get(tint));
   }}
  }
  for(const {batch} of this.parts){batch.instanceMatrix.needsUpdate=true;if(batch.instanceColor)batch.instanceColor.needsUpdate=true;}
 }
 packet(){return {s:this.sounds.splice(0),n:this.people.map(n=>[Math.round(n.p.x*10),Math.round(n.p.y*10),Math.round(n.p.z*10),Math.round(n.yaw*10),n.dead?0:n.mode==='walk'?1:n.mode==='hide'?2:3,n.held?.id??-1,n.activity,n.held?[Math.round((this.g.time-n.start)*100),...n.origin.toArray(),n.gripKind]:null]),b:this.g.world.buildings.filter(b=>b.damage).map(b=>[b.id,b.damage])};}
 apply(m){if(!Array.isArray(m.n)||m.n.length!==this.people.length)return;
  for(const [kind,x,z] of m.s||[])if(["step","cry","wire","run"].includes(kind))this.spatial(kind,{x,z},false);
  m.n.forEach(([x,y,z,r,s,h,activity,grip],i)=>{const n=this.people[i];n.p.set(x/10,y/10,z/10);n.activity=activity||0;n.yaw=r/10;n.dead=!s;n.mode=['','walk','hide','flee'][s];const holder=h>=0?this.g.titans[h]:null;
   if(holder){if(n.held!==holder){n.feet=[holder.actor.point('foot_l'),holder.actor.point('foot_r')];n.origin=n.p.clone();n.start=this.g.time;n.gripKind='street';}
    if(Array.isArray(grip)&&grip.length===5&&grip.slice(0,4).every(Number.isFinite)){n.start=this.g.time-grip[0]/100;n.origin.set(grip[1],grip[2],grip[3]);n.gripKind=grip[4];}
    holder.inspectUntil=this.g.time+.35;
   }else if(n.held)n.held.jaw?.open(0);n.held=holder;});
  for(const [id,stage] of m.b){const b=this.g.world.buildings[id];if(b&&stage>b.damage||b&&!b.damage){this.g.world.damage(b,stage);this.impact(b);}}
 }
}

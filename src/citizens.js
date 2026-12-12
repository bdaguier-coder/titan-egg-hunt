import * as T from '../vendor/three.module.js';
import {clone as cloneRig} from '../vendor/SkeletonUtils.js';
import {terrain,field} from './city-plan.js';
import {lotPoint} from './boroughs.js';
import {roomRoute} from './room-routes.js';
import {collide,groundAt,shelterAt} from './world.js';
export const CITIZEN_COUNT=288;
const palette=[0x697958,0x985e4b,0x637b93,0xab8764,0x596777,0x917143,0x765a80,0x687d75,0x9a784f];
const skin=[0xc78d69,0xe3b793,0x985f45,0xcfa882,0xaa7454];
const hair=[0x3e2d29,0x705238,0xa98353,0x4b3b34,0x8e8374];
const names={
 femme:['Agnès','Jeanne','Alix','Margot','Éloïse','Isabeau','Adèle','Louise'],
 homme:['Martin','Hugo','Simon','Étienne','Robin','Aubin','Colin','Bastien'],
 enfant:['Lison','Milo','Nina','Émile','Lucie','Noé','Rose','Sacha'],
};
function identity(i){
 const group=i%7===2||i%7===6?'enfant':i%2?'femme':'homme';
 const row=Math.floor(i/7);
 return {group,name:names[group][(i+row)%8],coat:palette[(i*5+row*2)%palette.length],
  skin:skin[(i*3+row)%skin.length],hair:hair[(i+2*row)%hair.length],
  cut:(i+row*3)%4,apron:i%5===1||i%5===3,
  stature:(group==='enfant'?.69:group==='femme'?.95:1.04)+(row%5)*.021};
}
const vec=p=>new T.Vector3(p.x,terrain(p.x,p.z),p.z);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export class Citizens{
 constructor(g,templates){
  this.g=g;this.detail=Array.from({length:6},(_,i)=>{
   const template=templates[i%templates.length];
   const root=cloneRig(template.scene);const box=new T.Box3().setFromObject(root),height=box.max.y-box.min.y;
   root.scale.setScalar(1.66/height);const pivot=new T.Group();root.position.y=-box.min.y*root.scale.y;pivot.add(root);g.scene.add(pivot);pivot.visible=false;
   const garment=[],skin=[],hair=[];
   root.traverse(o=>{
    if(!o.isMesh||Array.isArray(o.material))return;
    const match=/jacket|jeans|shirt/i.test(o.name)?garment:/hair/i.test(o.name)?hair:/body/i.test(o.name)?skin:null;
    if(match){o.material=o.material.clone();match.push(o.material);}
    o.castShadow=true;
   });
   const mixer=new T.AnimationMixer(root),actions=Object.fromEntries(template.animations.filter(c=>['walk','run','idle','fall'].includes(c.name)).map(c=>[c.name,mixer.clipAction(c)]));
   const bones={};root.traverse(o=>{if(o.isBone)bones[o.name]=o;});
   return {pivot,mixer,actions,bones,garment,skin,hair,name:'',pose:Object.values(bones).map(b=>[b,b.position.clone(),b.quaternion.clone()])};
  });
  this.chips=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({color:0x897565}),32);
  this.chips.count=0;this.chips.frustumCulled=false;g.scene.add(this.chips);
  this.fragments=Array.from({length:32},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}));this.chipCursor=0;
  this.colors=new Map();this.pose=new T.Object3D();this.people=[];this.parts=[];
  const cloth=new T.MeshLambertMaterial();
  for(const [part,geometry] of [['coat',new T.CylinderGeometry(.19,.28,.59,8)],['face',new T.SphereGeometry(.154,8,6)],['hair',new T.SphereGeometry(.157,8,5,0,Math.PI*2,0,1.6)],['leg',new T.CapsuleGeometry(.073,.57,2,5)],['arm',new T.CapsuleGeometry(.066,.39,2,5)],['skirt',new T.CylinderGeometry(.17,.30,.42,7)],['apron',new T.BoxGeometry(.26,.39,.042)],['lock',new T.SphereGeometry(.13,7,5)],['beard',new T.SphereGeometry(.093,7,5)]]){
   const batch=new T.InstancedMesh(geometry,cloth,CITIZEN_COUNT*(part==='arm'||part==='leg'?2:1));batch.frustumCulled=false;batch.count=0;g.scene.add(batch);this.parts.push({part,batch});
  }
 }
 reset(){
  const houses=this.g.world.buildings;for(const b of houses)if(b.damage)this.g.world.damage(b,0);
  for(const f of this.fragments)f.life=0;this.chips.count=0;
  const farm=houses.filter(h=>h.district==='Les Prés de la Lisière').sort((a,b)=>flat(a,field)-flat(b,field))[0];
  this.people=Array.from({length:CITIZEN_COUNT},(_,i)=>{
   let b=houses[i<22?i%20:(i*47)%houses.length];const side=i%2?1:-1;
   const look=identity(i);
   const job=look.group==='enfant'?[3,7,11][Math.floor(i/7)%3]:i%12===3?4:i%12;
   if(job===11&&farm&&i%3===0)b=farm;
   if(job===7&&i%4===0)b=houses.find(h=>Math.floor(h.plan/2)===10&&h.id>i)??b;
   if(job===9&&i%4===1)b=houses.find(h=>h.district==='La Porte des Veilleurs'&&h.id>=i)??b;
   if(job===1||job===5){const trade=job===1?5:7;b=houses.find(h=>Math.floor(h.plan/2)===trade&&h.id>=i)??b;}

   const p=vec(lotPoint(b,0,side*(i%4?7.3:2.3)));
   return {kind:'citizen',...look,id:i,b,side,p,pos:p,job,activity:0,workUntil:0,workNext:0,visitAt:this.g.time+2+i%9,thinkDebt:0,yaw:0,mode:i%4?'walk':'hide',phase:i%6,next:i%4?0:6+i%21,dead:false};
  });this.debt=0;this.lastNet=0;this.sounds=[];
 }
 spatial(kind,p,network=true,source=null){
  if(network&&['step','cry','wire','run'].includes(kind)&&this.g.duel?.active&&this.g.duel.role==='human'&&kind!=='break'&&this.sounds.length<16)this.sounds.push([kind,Math.round(p.x),Math.round(p.z)]);
  if(network&&(kind==='cry'||kind==='wire'||kind==='run'))this.g.titanRuntime?.noise(p,kind==='run'?.72:1,source);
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
   g.routes.invalidate();
   for(const e of g.eggs){if(!e.collected&&e.roof&&Math.abs(e.x-b.x)<b.w*.58&&Math.abs(e.z-b.z)<b.d*.68&&b.damage===4){e.y=b.base+.7;g.eggMeshes[e.id].position.y=e.y;}}
  }this.spatial('break',b);if(flat(g.camera.position,b)<46){
   for(let i=0;i<8;i++){
    const f=this.fragments[this.chipCursor++%this.fragments.length],p=lotPoint(b,(i-3.5)*.9,5.6);
    f.p.set(p.x,b.base+Math.min(b.h,2+b.damage*1.3+Math.sin(i)),p.z);f.v.set(Math.cos(i*3)*2,1+i%4,Math.sin(i*3)*2);
    if(b.turn)f.v.x+=2;else f.v.z+=2;f.life=1.8;f.angle=i;f.radius=.13+(i%3)*.085;
   }
   g.cameraShake=Math.max(g.cameraShake||0,.17);for(let i=0;i<5;i++)g.kickDust({pos:vec(lotPoint(b,i-2,5.4)),height:4,actor:{root:{rotation:{y:0}}}});}}
 strike(t,kind){
  const g=this.g,env=g.titanRuntime;
  if(kind==='building'){
   const house=g.world.nearbyBuildings(t.pos.x,t.pos.z).filter(b=>env.damageable(b))
    .map(b=>({b,door:env.approach(t,b)})).filter(({door})=>door&&flat(t.pos,door)<4.2)
    .sort((a,b)=>flat(a.door,t.pos)-flat(b.door,t.pos))[0];
   if(!house)return;
   if(this.damage(house.b)){env.attacks++;t.attackKind=kind;t.attackUntil=g.time+1;t.inspected=house.b;}
   return;
  }
  const victim=[...env.people.near(t.pos,env.reach(t))].filter(n=>env.valid(n)&&env.contact(t,n))
   .sort((a,b)=>flat(t.pos,a.p)-flat(t.pos,b.p))[0];
  if(!victim)return;
  env.attacks++;t.attackKind=kind;t.attackUntil=g.time+1.4;t.inspected=null;
  if(kind==='ground'){this.spatial('cry',victim.p);this.release(victim,true);}
  else{this.hold(t,victim);env.grabs++;}
 }
 hold(t,n){
  n.held=t;n.start=this.g.time;n.origin=n.p.clone();n.activity=0;
  if(this.g.invasion.active){
   n.bit=false;n.struggleCry=false;n.consumeScale=1;n.gripHeight=n.group==='enfant'?.69:.96;n.struggle=n.id%3;
   this.g.invasion.notifyHeld(t,n);
  }
  this.spatial('cry',n.p);
 }
 release(n,dead){
  if(this.g.invasion.active&&n.held){
   const t=n.held;t.resident=null;t.jaw?.open(0);
   if(!dead){
    const scene=this.g.invasion;
    scene.saved++;
    if(n===scene.cameraVictim){scene.cameraTitan=null;scene.cameraVictim=null;}
    n.drop={velocity:0};n.alarmUntil=this.g.time+6;n.escapeGoal=null;n.refugeAt=this.g.time;
   }
  }
  n.held=null;n.dead=dead;n.mode='flee';n.indoorPath=null;
  if(!dead&&!n.drop)n.p.y=groundAt(n.p.x,n.p.z,n.p.y+.1);
 }
 walk(n,goal,dt,speed,house=null){
  const g=this.g;
  if(house){
   if(!n.indoorPath||n.indoorGoal!==goal||n.indoorRevision!==g.routes.revision){
    n.indoorPath=roomRoute(house,n.p,goal);n.indoorGoal=goal;n.indoorRevision=g.routes.revision;
   }
   while(n.indoorPath.length&&flat(n.p,n.indoorPath[0])<.27)n.indoorPath.shift();
   if(n.indoorPath.length)goal=n.indoorPath[0];
  }else if(flat(n.p,goal)>3)goal=g.routes.next(n,goal,g.time,.22);
  const dx=goal.x-n.p.x,dz=goal.z-n.p.z,d=Math.hypot(dx,dz);
  if(d<.02)return;
  const travel=Math.min(speed*dt,d),steps=Math.ceil(travel/.22);
  for(let i=0;i<steps;i++){
   n.p.x+=dx/d*travel/steps;n.p.z+=dz/d*travel/steps;
   collide(n.p,.22);n.p.y=groundAt(n.p.x,n.p.z,n.p.y+.2);
  }
  n.yaw=Math.atan2(dx,dz);
 }
 enclosure(n,t){
  const g=this.g,options=[];
  for(const house of g.world.nearbyBuildings(n.p.x,n.p.z)){
   if(house.damage>=3||!house.walls||flat(house,n.p)>26||flat(house,t.pos)<6)continue;
   for(const side of [-1,1]){
    const door=vec(lotPoint(house,0,side*6.35)),inside=vec(lotPoint(house,0,side*3.1));
    const score=flat(n.p,door)-flat(t.pos,door)*.33;
    options.push({house,door,inside,side,score});
   }
  }
  options.sort((a,b)=>a.score-b.score);
  return options.find((opt,i)=>i<6&&g.routes.clear(n.p,opt.door,.22))??options[0];
 }
 react(n,dt){
  const g=this.g,env=g.titanRuntime,room=shelterAt(n.p),invading=g.invasion.active;
  const limit=invading?32:n.alertUntil>g.time?30:23;
  const t=[...env.titans.near(n.p,limit)].filter(t=>!t.defeated&&(!invading||t.role==='inside')&&Math.abs(t.pos.y-n.p.y)<7)
   .sort((a,b)=>flat(a.pos,n.p)-flat(b.pos,n.p))[0];
  if(!t&&!(n.alarmUntil>g.time)){
   if(n.threat){n.threat=null;n.refuge=null;n.escapeGoal=null;n.mode=room?'hide':'walk';n.next=g.time+2;}
   if(invading&&n.rally&&!room){n.mode='walk';return true;}
   return false;
  }
  const threat=t??n.threat;
  if(!threat)return false;
  if(threat.defeated){n.alarmUntil=0;n.threat=null;return false;}
  if(!n.threat){
   n.workNext=g.time+8;n.activity=0;n.trip=null;n.route=null;n.alarmUntil=g.time+4;
   n.fleeAt=g.time;n.alertUntil=g.time+3;
   if(g.time>=(n.cryAt??0)){
    this.spatial('cry',n.p,true,n);n.cryAt=g.time+8;
    for(const other of env.people.near(n.p,8))if(other!==n)other.alertUntil=g.time+3;
    if(!g.diagnostics.running&&!invading)g.life.alertScouts(n.p,threat);
   }
  }
  n.threat=threat;
  if(t)n.alarmUntil=g.time+3.4;
  if(room){if(n.refuge)n.side=n.refuge.side??n.side;n.mode='hide';n.refuge=null;n.escapeGoal=null;n.b=room;return true;}
  n.mode='flee';
  const previous=invading?n.p.clone():null;
  const speed=invading?(n.panicSpeed??3.55)+(n.escort&&flat(n.escort.p,n.p)<5?.4:0):3.55;
  if(n.refuge?.house.damage>=3)n.refuge=null;
  if(!n.refuge&&g.time-n.fleeAt>.65&&g.time>=(n.refugeAt??0)){
   n.refuge=this.enclosure(n,threat);n.refugeAt=g.time+1.2;n.route=null;
  }
  if(n.refuge){
   const {door,inside,house}=n.refuge;
   if(flat(n.p,door)<.65)n.refuge.entering=true;
   this.walk(n,n.refuge.entering?inside:door,dt,speed,n.refuge.entering?house:null);
  }else if(invading&&n.rally&&flat(n.p,n.rally)>1&&n.p.z<n.rally.z){
   this.walk(n,n.rally,dt,speed);
  }else{
   if(!n.escapeGoal||flat(n.p,n.escapeGoal)<.55||g.time>=n.escapeAt){
    const away=Math.atan2(n.p.x-threat.pos.x,n.p.z-threat.pos.z);
    const options=[0,.58,-.58,1.18,-1.18].map(offset=>vec({x:n.p.x+Math.sin(away+offset)*5,z:n.p.z+Math.cos(away+offset)*5}));
    n.escapeGoal=options.find(p=>g.routes.clear(n.p,p,.22))??options[0];n.escapeAt=g.time+.85;
   }
   this.walk(n,n.escapeGoal,dt,invading?speed:3.45);
  }
  if(invading){
   n.stuck=flat(n.p,previous)<dt*.28?(n.stuck??0)+dt:0;
   if(n.stuck>.55){
    g.invasion.blocked++;n.stuck=0;n.refuge=null;n.escapeGoal=null;n.route=null;n.rally=null;
    n.refugeAt=g.time+.65+(n.id%4)*.25;
   }
  }
  if(n.id%6===0&&g.time>(n.stepAt??0)){this.spatial('run',n.p);n.stepAt=g.time+.58;}
  return true;
 }
 poseAttacks(simulate){
  const g=this.g;
  for(const t of g.titans){
   const n=g.invasion.active?t.resident:this.people.find(n=>n.held===t);
   if(t.defeated||t.behavior.state==='react-hit'){
    if(n&&(!g.duel.active||g.duel.role==='human'))this.release(n,false);
    continue;
   }
   if(n&&g.invasion.active){g.invasion.pose(t,n,simulate);continue;}
   const a=t.behavior.attack,manual=t.attackUntil>g.time;
   if(!a&&!manual&&!n&&t.behavior.state!=='inspect')continue;
   if(!t.actor.model.visible&&t.pos.distanceTo(g.camera.position)>42&&!n)continue;
   const actor=t.actor,focus=a?.house??t.inspected??(t.behavior.state==='inspect'?t.behavior.target?.pos:null);
   const target=n?.origin??a?.target?.pos;
   const hold=n?Math.min(1,(g.time-n.start)/.52):0;
   actor.update(0,g.time);
   actor.bones.spine_02?.rotateX(.54*(1-hold*.5));
   if(actor.bones.pelvis){const bone=actor.bones.pelvis,parent=bone.parent;
    const offset=new T.Vector3(0,-t.height*.24*(1-hold*.63),0)
     .applyQuaternion(parent.getWorldQuaternion(new T.Quaternion()).invert()).divide(parent.getWorldScale(new T.Vector3()));
    bone.position.add(offset);
   }
   if((a?.kind==='grab'||n)&&target){
    const reach=target.clone().add(new T.Vector3(0,.96,0));
    const lift=t.pos.clone().add(new T.Vector3(Math.sin(actor.root.rotation.y)*t.height*.26,t.height*.67,Math.cos(actor.root.rotation.y)*t.height*.26));
    if(n)reach.lerp(lift,hold);
    else reach.lerp(actor.point('hand_r'),Math.min(1,Math.max(0,(a.impactAt-g.time)*1.8)));
    actor.reach(reach);
    if(n&&(!g.duel.active||g.duel.role==='human')){
     const hand=actor.point('hand_r');hand.y-=.91;
     const delta=hand.clone().sub(n.p);const steps=Math.max(1,Math.ceil(delta.length()/.2));
     for(let i=0;i<steps;i++){n.p.addScaledVector(delta,1/steps);collide(n.p,.18);}
     n.p.y=Math.max(n.p.y,groundAt(n.p.x,n.p.z,n.p.y+.05));n.yaw=actor.root.rotation.y;
    }
   }else if(focus){
    let reach;
    if(a?.house||t.inspected){
     const house=a?.house??t.inspected,side=flat(t.pos,lotPoint(house,0,5))<flat(t.pos,lotPoint(house,0,-5))?1:-1;
     reach=vec(lotPoint(house,0,side*5.48));reach.y=house.base+Math.min(t.height*.55,house.h*.55);
     if(a&&!a.resolved)reach.lerp(actor.point('hand_r'),Math.min(.9,(a.impactAt-g.time)*1.45));
    }else reach=new T.Vector3(focus.x,focus.y+2,focus.z);
    actor.reach(reach);
   }else if(manual&&t.attackKind==='ground')actor.bones.upperarm_r?.rotateX(.8*Math.sin(Math.PI*Math.max(0,t.attackUntil-g.time)));
  }
 }
 tick(dt,simulate){
  const g=this.g;this.debt+=dt;
  if(this.debt>.10&&simulate){const step=this.debt;this.debt=0;
   for(const n of this.people){
    if(n.dead||g.time<(n.stagedUntil??0)||g.diagnostics.running&&n!==g.diagnostics.resident)continue;
    if(n.held){
     if(n.held.defeated||n.held.behavior.state==='react-hit')this.release(n,false);
     else if(!g.invasion.active&&!n.held.behavior.attack&&g.time-n.start>=1.35)this.release(n,true);
     continue;
    }
    n.thinkDebt+=step;
    const threatenedArea=[...g.titanRuntime.titans.near(n.p,26)].length>0;
    if(!threatenedArea&&flat(n.p,g.camera.position)>65&&n.thinkDebt<.4)continue;
    const thought=Math.min(n.thinkDebt,.5);n.thinkDebt=0;
    if(g.time<(n.chatUntil??0)&&
     ![...g.titanRuntime.titans.near(n.p,12)].some(t=>!t.defeated&&t.role==='inside'))continue;
    if(g.adventure?.lead(n,thought))continue;
    if(this.react(n,thought))continue;
    const room=shelterAt(n.p);
    // Residents carry out short work cycles at actual workstations and return to the street.
    if(n.job!==10&&g.time>=n.workNext&&!n.trip){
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
    }
    if(n.mode==='hide'){
     if(g.time<n.next)continue;
     n.mode='exit';
    }
    const leavingTownhouse=n.id%5===1&&n.mode==='walk'&&!n.trip&&g.time>=n.visitAt;
    if(!room&&!n.trip&&leavingTownhouse){
     const choices=g.world.nearbyBuildings(n.b.x+Math.sin(n.id)*14,n.b.z+Math.cos(n.id)*14).filter(b=>b!==n.b&&!(b.damage>=3))
      .sort((a,b)=>flat(a,n.p)-flat(b,n.p)).slice(0,3);
     if(choices.length){
      const home=choices[n.id%choices.length];const a=vec(lotPoint(home,0,7.4)),b=vec(lotPoint(home,0,-7.4));
      n.side=flat(n.p,a)<flat(n.p,b)?1:-1;n.trip=n.side===1?a:b;n.b=home;n.route=null;
      n.mode='walk';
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
    const phase=n.mode==='exit'?7.5:n.mode==='flee'&&n.b.damage!==4?2.1:7.8;
    let dest=vec(lotPoint(n.b,n.mode==='walk'?Math.sin(n.phase)*3:0,n.side*phase));
    if(n.mode==='flee'&&n.b.damage===4&&!shelterAt(n.p))dest=n.p.clone().add(n.p.clone().sub(vec(n.b)).setY(0).normalize().multiplyScalar(3));
    const delta=dest.sub(n.p).setY(0);if(delta.length()<.45){if(n.mode==='flee'){n.mode='hide';n.next=g.time+4+n.id%9;}else if(n.mode==='walk'){n.phase+=1.7;if(n.phase>12){n.mode='flee';n.phase=0;}}else n.mode='walk';continue;}
    if(n.mode==='flee'&&n.id%4===0&&g.time>(n.stepAt||0)){this.spatial('run',n.p);n.stepAt=g.time+.42;}n.yaw=Math.atan2(delta.x,delta.z);n.p.addScaledVector(delta.normalize(),thought*(n.mode==='flee'||n.mode==='exit'?3.2:1.13));collide(n.p,.22);n.p.y=terrain(n.p.x,n.p.z);
   }
  }
  if(!simulate)this.debt=0;
  this.poseAttacks(simulate);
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
  const reach=g.graphics.distance==='near'?14:22;
  const budget=g.software?2:g.mobile?3:6;
  const closest=this.people.filter(n=>!n.dead&&flat(n.p,g.camera.position)<(n.held?28:reach))
   .sort((a,b)=>Number(!!b.held)-Number(!!a.held)||flat(a.p,g.camera.position)-flat(b.p,g.camera.position)).slice(0,budget);
  this.detail.forEach((rig,i)=>{const n=closest[i];rig.pivot.visible=!!n;if(!n)return;rig.pivot.position.copy(n.p);rig.pivot.rotation.set(0,n.yaw,0);
   const scale=n.stature*(n.held?n.consumeScale??1:1),breadth=.90+(n.id%7)*.036;
   rig.pivot.scale.set(scale*breadth,scale,scale*breadth);
   if(rig.citizen!==n){
    rig.citizen=n;
    for(const [j,material] of rig.garment.entries()){
     material.color.set(j===0?0xc2aa82:j===2?0x51483e:n.coat);
     if(n.group==='enfant')material.color.lerp(new T.Color(0xb99c68),.18);
     if(n.job===9||n.job===10)material.color.lerp(new T.Color(0x415e56),.48);
    }
    for(const material of rig.skin)material.color.set(n.skin);
    for(const material of rig.hair)material.color.set(n.hair);
   }
   const name=n.held||n.drop?'fall':n.mode==='hide'?'idle':n.mode==='walk'?'walk':'run';
   for(const [bone,p,q] of rig.pose){bone.position.copy(p);bone.quaternion.copy(q);}
   if(name!==rig.name){
    const from=rig.actions[rig.name],to=rig.actions[name];
    to.reset().setEffectiveWeight(1).fadeIn(.18).play();from?.fadeOut(.18);rig.name=name;
   }
   rig.mixer.update(dt);
   for(const [bone,p,q] of rig.pose){p.copy(bone.position);q.copy(bone.quaternion);}
   if(n.chatUntil>g.time){
    rig.bones.upperarm_r?.rotateX(-.48+.17*Math.sin(g.time*4));
    rig.bones.lowerarm_r?.rotateX(-.42+.16*Math.cos(g.time*5));
   }
   if(n.held&&g.invasion.active){
    const t=g.time-n.start,phase=t*(n.struggle===1?10:7),swing=Math.sin(phase),counter=Math.cos(phase*1.35);
    rig.pivot.rotateZ(swing*.22);rig.pivot.rotateX(counter*.23);
    rig.bones.spine_02?.rotateY(swing*.41);
    for(const [side,sign] of [['l',1],['r',-1]]){
     rig.bones['upperarm_'+side]?.rotateX(-.58+sign*swing*(n.struggle===0?1.17:.66));
     rig.bones['lowerarm_'+side]?.rotateZ(sign*(.54+.39*counter));
     rig.bones['thigh_'+side]?.rotateX(sign*counter*(n.struggle===1?1.09:.55));
     rig.bones['calf_'+side]?.rotateX(.63+sign*swing*.36);
    }
   }
   if(n.activity===2){
    const arm=rig.bones.upperarm_r,fore=rig.bones.lowerarm_r;
    if(arm)arm.rotateX(n.job===5?-.66+.46*Math.sin(g.time*4):-.36);
    if(fore)fore.rotateX(n.job===7||n.job===0?-.75:-.29);
    if(n.job===8){rig.pivot.rotateX(Math.PI/2);rig.pivot.position.y+=.24;}
   }
  });for(const {batch} of this.parts)batch.count=0;
  const p=this.pose;
  for(const n of this.people){if(n.dead||closest.includes(n)||flat(n.p,g.camera.position)>65)continue;const scale=(n.stature)*(n.held?n.consumeScale??1:1);
   for(const {part,batch} of this.parts){for(const side of (part==='arm'||part==='leg'?[-1,1]:[0])){
    if(part==='skirt'&&n.group!=='femme'||part==='apron'&&!n.apron||
     part==='lock'&&(n.group==='homme'||n.cut===0)||part==='beard'&&(n.group!=='homme'||n.cut%2===0))continue;
    const arm=part==='arm',leg=part==='leg',offset=side*(arm?.245:.11)*scale;
    const trim=({apron:.22,lock:-.10,beard:.093}[part]??0)*scale;
    p.position.set(n.p.x+Math.cos(n.yaw)*offset+Math.sin(n.yaw)*trim,n.p.y+scale*({coat:1.04,face:1.54,hair:1.57,leg:.39,arm:1.04,skirt:.71,apron:.85,lock:1.46,beard:1.46}[part]),n.p.z-Math.sin(n.yaw)*offset+Math.cos(n.yaw)*trim);
    p.rotation.set(0,n.yaw,0);if((leg||arm)&&n.mode!=='hide')p.rotateX(Math.sin(g.time*(n.mode==='walk'?5:10)+n.id)*side*(arm?-.49:.55));
    if(n.held&&g.invasion.active){
     const phase=(g.time-n.start)*(n.struggle===1?13:9)+n.id;
     p.rotateZ(.25*Math.sin(phase));
     if(arm||leg)p.rotateX(Math.sin(phase+(leg?1.8:0))*side*(n.struggle===0&&arm||n.struggle===1&&leg?1.12:.64));
    }else if(n.activity===2){if(arm)p.rotateX((n.job===5||n.job===1?-.7+.42*Math.sin(g.time*4):n.job===7||n.job===0?-.92:-.24));
     if(n.job===8){p.position.y=n.p.y+.23;p.position.z+=scale*({face:.61,hair:.65,leg:-.42,arm:.1,coat:0,apron:0,skirt:0,lock:.57,beard:.53}[part]);p.rotateX(Math.PI/2);}}
    p.scale.set(scale*(n.id%3===0?1.12:1),scale,scale);p.updateMatrix();const j=batch.count++;batch.setMatrixAt(j,p.matrix);
    const tint=part==='face'?n.skin:['hair','lock','beard'].includes(part)?n.hair:leg?0x403e3c:part==='apron'?0xdbbd94:n.coat;if(!this.colors.has(tint))this.colors.set(tint,new T.Color(tint));batch.setColorAt(j,this.colors.get(tint));
   }}
  }
  for(const {batch} of this.parts){batch.instanceMatrix.needsUpdate=true;if(batch.instanceColor)batch.instanceColor.needsUpdate=true;}
 }
 packet(){return {attacks:this.g.titanRuntime.attacks,grabs:this.g.titanRuntime.grabs,s:this.sounds.splice(0),n:this.people.map(n=>[Math.round(n.p.x*10),Math.round(n.p.y*10),Math.round(n.p.z*10),Math.round(n.yaw*10),n.dead?0:n.mode==='walk'?1:n.mode==='hide'?2:3,n.held?.id??-1,n.activity,Math.round((n.consumeScale??1)*100),n.held?Math.round((this.g.time-n.start)*10):0]),b:this.g.world.buildings.filter(b=>b.damage).map(b=>[b.id,b.damage])};}
 apply(m){if(!Array.isArray(m.n)||m.n.length!==this.people.length)return;
  this.g.titanRuntime.attacks=m.attacks??0;this.g.titanRuntime.grabs=m.grabs??0;
  for(const [kind,x,z] of m.s||[])if(["step","cry","wire","run"].includes(kind))this.spatial(kind,{x,z},false);
  m.n.forEach(([x,y,z,r,s,h,activity,scale,heldAge],i)=>{const n=this.people[i];n.p.set(x/10,y/10,z/10);n.activity=activity||0;n.consumeScale=(scale??100)/100;n.yaw=r/10;n.dead=!s;n.mode=['','walk','hide','flee'][s];const held=h>=0?this.g.titans[h]:null;if(held&&held!==n.held){n.origin=n.p.clone();n.gripHeight=n.group==='enfant'?.69:.96;n.start=this.g.time-(heldAge??0)/10;n.struggle=n.id%3;}if(n.held&&n.held!==held&&n.held.resident===n){n.held.resident=null;n.held.jaw?.open(0);}n.held=held;if(held)held.resident=n;});
  for(const [id,stage] of m.b??[]){const b=this.g.world.buildings[id];if(b&&Number.isInteger(stage)&&stage>(b.damage??0)&&stage<=4){this.g.world.damage(b,stage);this.impact(b);}}
 }
}

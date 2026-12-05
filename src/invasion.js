import {OpeningScenes,INTRO_SECONDS} from './opening-scenes.js';
import {Vector3, MathUtils} from '../vendor/three.module.js';
import {terrain,districtAt,districts,random} from './city-plan.js';
import {OUTER_LIMIT,BREACH_Z} from './fort.js';
import {StreetRoutes} from './navigation.js';
import {collide,shelterAt} from './world.js';
import {distance,titanStagger} from './titan-behavior.js';
import {prepareJaw,jawAt,smooth,BITE_TIME} from './capture.js';
import {advanceGait} from './titan-gait.js';

const at=(x,z)=>new Vector3(x,terrain(x,z),z);
const lanes=[0,-5,5,-2.5,2.5,-8,8];
const CUT=BITE_TIME+.34;
const OPENING_SECONDS=7;
const VANGUARD_SIZE=18;
const DISTRICT_POSTS=[[0,21],[128,1],[-62,63],[-25,174],[-147,0],[201,125],[28,-163]];
const streetSectors=[
 [-78,-8], [78,-24], [-4,85], [4,138], [-114,92], [174,124], [-114,-42], [126,-76],
];


export class Invasion {
 constructor(game){
  this.g=game;this.routes=new StreetRoutes(OUTER_LIMIT,collide);this.active=false;
  this.hud=document.getElementById('invasion-status');
  this.graceHud=document.getElementById('opening-grace');
  this.openingScenes=new OpeningScenes(game);
 }
 configure(mode){
  this.active=mode!=='patrol-test'&&mode!=='menu';this.testing=mode==='breach-test';
  this.featured=this.testing||mode==='invasion'||mode==='survival'&&!this.g.duel.active;
  this.soloRound=this.active&&!this.g.duel.active;
  this.northStart=this.featured;
  this.g.world.setBreach(this.active);
  this.opening=false;
  this.openingScenes.hide();this.graceHud.hidden=true;
  this.hud.hidden=!this.northStart;
  this.routes.invalidate();
 }
 get balancedSolo(){return this.soloRound&&!this.testing&&!this.g.diagnostics.running;}
 get playerGrace(){return this.balancedSolo&&this.g.elapsed<INTRO_SECONDS;}
 canHuntPlayer(t){return !this.balancedSolo||this.g.elapsed>=INTRO_SECONDS+(t.id%4)*5;}
 speedFactor(t){
  if(!this.balancedSolo)return 1;
  if(t.behavior.target?.kind==='human')return MathUtils.lerp(.60,.88,MathUtils.clamp((this.g.elapsed-INTRO_SECONDS)/40,0,1));
  return this.playerGrace?.84:1;
 }
 begin(){
  const g=this.g;
  this.started=g.time;this.entered=0;this.eaten=0;this.saved=0;this.witnesses=0;this.blocked=0;this.escorted=0;
  this.cameraPosition=null;this.cameraTitan=null;this.cameraVictim=null;this.showUntil=Infinity;this.observe=this.testing;this.slow=0;
  this.opening=this.northStart&&!this.testing;
  for(const t of g.titans){
   this.placeTitan(t);
   if(this.soloRound&&!this.testing&&t.id>=28)this.assignDistrict(t);
  }
  if(!this.northStart){if(this.balancedSolo)this.openingScenes.start(false);return;}
  const crowd=this.testing?18:30;
  const frontline=this.testing?1:4;
  for(let i=0;i<crowd;i++){
   const n=g.city.people[i],front=i<frontline;
   const p=front?at(i===0?0:lanes[i]*.83,BREACH_Z+(this.testing?17:15+i*2)):
    at(lanes[i%lanes.length],BREACH_Z+24+Math.floor(i/7)*5+i%3);
   n.p.copy(p);n.rally=at(i%2?-6:6,BREACH_Z+62+(i%3)*6);
   n.job=i===0?2:n.job;n.mode='walk';n.workNext=Infinity;n.visitAt=g.time+45;n.next=g.time+4;
   n.refugeAt=g.time+(front?(this.testing?24:12+i):2.4+i%4);
   n.panicSpeed=front?(this.testing?1.95:1.9+i*.25):2.9+i%4*.25;
  }
  const scouts=g.life.entities.filter(e=>e.kind==='éclaireur').slice(0,this.testing?4:2);
  for(const [i,e] of scouts.entries()){
   e.p.copy(at(i%2?7:-7,BREACH_Z+(this.testing?31:38)+i*5));e.home.copy(e.p);e.invasionDuty=i;
  }
  g.player.root.position.copy(at(9,BREACH_Z+(this.testing?25:32)));g.player.root.rotation.y=Math.PI;
  g.yaw=this.testing?0:.19;g.pitch=this.testing?.16:-.055;
  if(this.featured){g.supplies.take(g.supplies.items.find(i=>i.type==='kit'));g.setEquipment(true);}
  if(this.balancedSolo)this.openingScenes.start(true);
  this.status();
 }
 placeTitan(t){
  const column=t.id%lanes.length,rank=Math.floor(t.id/lanes.length);
  const lane=this.testing&&t.id>0&&t.id<8?-2.5-(t.id-1)%4*1.6:lanes[column];
  const vanguard=(this.soloRound||this.featured)&&!this.testing&&t.id<VANGUARD_SIZE;
  const stagingDepth=rank*1.38;
  const wide=rank>0&&(column>0||rank%3>0);
  const startX=wide?(lane||((rank%2)*2-1)*3)*(2.2+rank%3*1.13):lane*1.40;
  if(vanguard)t.pos.copy(at(lane*(1+.37*rank),BREACH_Z-5-rank*5.2-column*.63));
  else t.pos.copy(at(startX,BREACH_Z-7-stagingDepth-(t.id===0?0:8+t.id%4*2)));
  t.approach=[at(lane,BREACH_Z-4),at(lane,BREACH_Z+7)];
  const side=t.id%2===0?1:-1,depth=72+(t.id%6)*25;
  t.path=[at(lane*.55,BREACH_Z+32),at(lane*.27,BREACH_Z+depth),
   at(side*(16+(t.id%5)*8),BREACH_Z+depth+29),
   at(side*(24+(t.id%4)*16),BREACH_Z+depth+63),at(side*8,BREACH_Z+depth+83)];
  if(this.soloRound&&!this.testing&&t.id>=VANGUARD_SIZE){
   const laneX=lane*.5,[x,z]=streetSectors[t.id%streetSectors.length];
   const branch=z<=-40?-70:z<45?-18:53;
   t.path=[at(laneX,BREACH_Z+36),at(laneX,-195),at(laneX,-105),at(0,branch),
    at(x*.54,branch),at(x,z),at(x*.83,z+17),at(x*.92,z-22)];
   t.advanceIndex=4;
   if(t.id%3===0)t.marchRange=13;
  }
  t.actor.root.rotation.y=0;t.role='entrant';t.route=null;t.transit=true;
  const wave=Math.floor(t.id/7);
  t.entryAt=this.started+wave*(this.testing?1.8:3.75)+column*(this.testing?.20:.56);
  if(vanguard)t.entryAt=this.started+rank*1.7+column*.13;
  if(this.testing&&t.id>0)t.entryAt+=4.65;
 }
 assignDistrict(t){
  const zone=(t.id-28)%districts.length;
  const [x,z]=DISTRICT_POSTS[zone], slots=[];
  const district=districts[zone];
  for(let i=0;i<60&&slots.length<5;i++){
   const index=t.id*83+i,radius=8+random(index+2)*46;
   const angle=random(index)*Math.PI*2;
   const p=at(x+Math.sin(angle)*radius,z+Math.cos(angle)*radius);
   if(districtAt(p.x,p.z)!==district||Math.hypot(p.x,p.z-49)<30||slots.some(q=>distance(p,q)<8))continue;
   const candidate=p.clone();
   collide(candidate,t.radius+.30,true);
   if(distance(p,candidate)<.04)slots.push(p);
  }
  if(!slots.length)return;
  t.pos.copy(slots[0]);t.path=slots;t.index=slots.length>1?1:0;
  t.role='inside';t.approach.length=0;t.transit=false;
  if(slots[1])t.actor.root.rotation.y=Math.atan2(slots[1].x-t.pos.x,slots[1].z-t.pos.z);
 }
 entry(t,dt){
  if(t.role!=='entrant')return false;
  const g=this.g;
  if(g.time<t.entryAt||g.grappling?.target.titan===t&&['climb','mounted'].includes(g.grappling.phase)||
    t.behavior.state==='react-hit'&&t.behavior.until>g.time){
   t.actor.setAnimation('idle_look');
   advanceGait(t,dt,0);
   return true;
  }
  let goal=t.approach[0];
  if(distance(t.pos,goal)<1){t.approach.shift();goal=t.approach[0];}
  if(!goal){t.role='inside';t.route=null;t.behavior.next=0;this.entered++;this.status();return false;}
  const moving=g.moveTitan(t,goal,dt,true);
  t.actor.setAnimation(moving?'run':'idle',.78+t.id%4*.11);
  advanceGait(t,dt,moving?t.movedSpeed*dt:0);
  if(moving&&t.inView&&t.viewDistance<48&&g.time>(t.entryStep??0)){
   g.city.spatial('step',t.pos);g.kickDust(t);t.entryStep=g.time+.48;
  }
  return true;
 }
 tick(dt){
  const g=this.g;
  this.graceHud.hidden=!this.playerGrace;
  if(this.playerGrace){
   const label='Indétectable encore '+Math.ceil(INTRO_SECONDS-g.elapsed)+' s';
   if(this.graceHud.textContent!==label)this.graceHud.textContent=label;
  }
  this.openingScenes.update();
  this.slow=g.fps<(g.mobile?24:29)?this.slow+dt:Math.max(0,this.slow-dt*2);
  if(this.northStart)this.status();
 }
 openingView(){
  if(!this.opening)return false;
  const g=this.g,seconds=g.time-this.started;
  if(seconds>=OPENING_SECONDS){
   this.opening=false;g.applyPerspective();return false;
  }
  g.povGear.root.visible=false;
  g.player.root.visible=true;
  const glide=smooth(seconds/OPENING_SECONDS);
  g.camera.position.copy(at(MathUtils.lerp(9,12,glide),BREACH_Z+MathUtils.lerp(47,37,glide)));
  g.camera.position.y+=MathUtils.lerp(12,7,glide);
  g.camera.lookAt(0,MathUtils.lerp(15,6,glide),BREACH_Z+4+glide*9);
  g.camera.updateMatrixWorld();
  return true;
 }
 endOpening(){
  if(!this.opening)return;
  this.opening=false;
  this.g.applyPerspective();
 }
 status(){
  const text=`Brèche nord · ${this.entered} entrés · ${this.eaten} victimes · ${this.saved} sauvés`;
  if(this.hud.textContent!==text)this.hud.textContent=text;
 }
 watch(dt){
  if(!this.observe)return;
  const g=this.g,t=this.cameraTitan??g.titans[0],n=t.resident;
  const focus=t.pos.clone().add(new Vector3(0,t.height*.49,0));
  if(n)focus.lerp(n.p.clone().add(new Vector3(0,.8,0)),.36);
  const x=n?Math.min(12,t.pos.x+10):3;
  const z=Math.max(BREACH_Z+19,Math.min(BREACH_Z+69,t.pos.z+(n?9:24)));
  const goal=at(x,z);goal.y+=n?t.height*.59:6.4;
  this.cameraPosition??=goal.clone();
  this.cameraPosition.lerp(goal,1-Math.exp(-dt*3.1));
  g.camera.position.copy(this.cameraPosition);g.camera.lookAt(focus);
  if(g.time>this.showUntil)this.observe=false;
 }
 witness(n,t,range){
  const g=this.g;
  for(const other of g.titanRuntime.people.near(n.p,range)){
   if(other===n||other.dead||other.held||shelterAt(other.p)||!g.life.clearView(other.p,n.p))continue;
   other.threat=t;other.alarmUntil=g.time+5;other.alertUntil=g.time+6;
   other.refugeAt=g.time;other.escapeGoal=null;other.rally=null;other.route=null;
   if(g.time>(other.witnessUntil??0)){
    this.witnesses++;other.witnessUntil=g.time+3;
    if(other.id%3===0)g.city.spatial('cry',other.p,true,other);
   }
  }
 }
 notifyHeld(t,n){
  t.resident=n;
  if(this.observe&&!this.cameraVictim){this.cameraTitan=t;this.cameraVictim=n;}
  if(t.behavior.attack)t.behavior.attack.endAt=n.start+(t.openingRole?.kind==='doll'?6.8:CUT+.4);
  this.witness(n,t,17);
 }
 pose(t,n,simulate=true){
  const g=this.g,a=t.actor,ct=g.time-n.start,h=t.height;
  const close=distance(t.pos,g.camera.position)<29&&(t.inView||this.observe&&t===this.cameraTitan);
  if(t.openingRole?.kind==='doll'){this.openingScenes.poseDoll(t,n,ct,close);return;}
  if(!simulate&&!close)return;
  if(close){a.ensure();t.lastDetailed=g.time;a.setLOD(0);a.update(0,g.time);}
  const up=smooth(ct/1.12),bend=(1-up)*.8;
  const pelvis=a.bones.pelvis;
  if(close&&pelvis){
   const parent=pelvis.parent,delta=new Vector3(0,-h*.23*bend,0);
   delta.applyQuaternion(parent.getWorldQuaternion(pelvis.quaternion.clone()).invert()).divide(parent.getWorldScale(new Vector3()));
   pelvis.position.add(delta);
  }
  if(close){a.bones.spine_02?.rotateX(.52*bend);a.bones.spine_03?.rotateX(.19*bend);}

  const opening=jawAt(ct);
  const forward=new Vector3(Math.sin(a.root.rotation.y),0,Math.cos(a.root.rotation.y));
  const mouth=t.pos.clone().add(new Vector3(0,h*.88,0)).addScaledVector(forward,h*.11);
  if(close){
   t.jaw??=prepareJaw(a);
   a.bones.head?.rotateX(-.24*opening+.16*smooth((ct-BITE_TIME)/.18));
   t.jaw.open(opening);mouth.copy(t.jaw.mouth());
  }
  const torso=n.origin.clone().add(new Vector3(0,n.gripHeight,0));
  const lift=t.pos.clone().add(new Vector3(0,h*.63,0)).addScaledVector(forward,h*.24);
  torso.lerp(lift,up);
  const feed=smooth((ct-1.42)/(BITE_TIME-1.42));
  const wrist=mouth.clone().addScaledVector(forward,.30).add(new Vector3(0,-.37,0));
  torso.lerp(wrist,feed);
  if(close){
   a.reach(torso);
   for(const name of ['index_01_r','middle_01_r','ring_01_r','pinky_01_r'])a.bones[name]?.rotateX(.56*smooth(ct/.4));
  }
  if(!simulate)return;
  const grip=close?a.point('hand_r'):torso;
  const swallow=smooth((ct-BITE_TIME)/(CUT-BITE_TIME));
  n.consumeScale=1-.92*swallow;
  const hold=grip.add(new Vector3(0,-n.gripHeight,0)).lerp(mouth,swallow);
  const target=n.origin.clone().lerp(hold,smooth(ct/.38));
  const delta=target.sub(n.p),steps=Math.max(1,Math.ceil(delta.length()/.28));
  for(let i=0;i<steps;i++){
   n.p.addScaledVector(delta,1/steps);collide(n.p,.16);
  }
  if(!n.struggleCry&&ct>1.3){n.struggleCry=true;g.city.spatial('cry',n.p);}
  n.yaw=a.root.rotation.y+Math.sin(ct*7+n.id)*.24;
  if(ct>=BITE_TIME&&!n.bit){
   n.bit=true;
   if(close){
    g.sound.bite(g.settings.intense);
    if(g.settings.intense)g.bites.hit(mouth,a.root.rotation.y,Math.max(.5,h/12));
   }
   this.witness(n,t,22);
  }
  if(ct>=CUT){
   this.eaten++;
   if(n===this.cameraVictim)this.showUntil=g.time+1.5;
   g.city.release(n,true);
  }
 }
 scout(e,dt){
  const g=this.g,role=e.invasionDuty;
  if(role===undefined||e.owner>=0||e.order)return false;
  e.intervening=false;
  const nearby=[...g.titanRuntime.titans.near(e.p,23)].filter(t=>t.role==='inside'&&!t.defeated);
  if(role<2){
   const holding=nearby.filter(t=>t.resident&&(!this.testing||t.id!==0||this.eaten>0))
    .sort((a,b)=>distance(e.p,a.pos)-distance(e.p,b.pos));
   const rescue=holding[0];
   if(rescue&&distance(rescue.pos,e.p)<12&&g.time>=(e.rescueAt??0)){
    const hand=rescue.actor.point('hand_r');
    if(g.life.clearView(e.p,hand)){
     e.cable=hand;e.intervening=true;e.speed=0;e.rescueAt=g.time+7;
     titanStagger(rescue,g.time);g.city.spatial('wire',e.p);return true;
    }
   }
   if(g.time<(e.fallBackUntil??0)){
    e.intervening=true;g.life.move(e,e.retreat,6,dt);return true;
   }
   if(role===0&&!rescue){g.life.move(e,e.home,4.1,dt);return true;}
   const titan=rescue??nearby.find(t=>!this.testing||t.id!==0);
   if(!titan)return false;
   e.intervening=true;
   if(nearby.length>3&&distance(titan.pos,e.p)<5&&!titan.resident){
    e.fallBackUntil=g.time+3;e.retreat=at(e.home.x,e.home.z+12);g.life.move(e,e.retreat,6,dt);return true;
   }
   e.alertTarget=titan;e.alertUntil=g.time+1;return false;
  }
  if(!e.escort||e.escort.dead||e.escort.held||shelterAt(e.escort.p)||e.escort.mode!=='flee'){
   if(e.escort)e.escort.escort=null;
   e.escort=[...g.titanRuntime.people.near(e.p,14)].find(n=>n.mode==='flee'&&!n.escort&&n.id!==0);
   if(e.escort){e.escort.escort=e;this.escorted++;}
  }
  const n=e.escort;
  if(!n)return false;
  e.intervening=true;g.life.move(e,n.p,4.7,dt);return true;
 }
}

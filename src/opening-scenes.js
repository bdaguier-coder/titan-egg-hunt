import * as T from '../vendor/three.module.js';
import {terrain} from './city-plan.js';
import {collide} from './world.js';
import {distance} from './titan-behavior.js';
import {advanceGait} from './titan-gait.js';
import {smooth} from './capture.js';

export const INTRO_SECONDS=30;
const point=(x,z)=>new T.Vector3(x,terrain(x,z),z);
const vertical=new T.Vector3(0,1,0);

export class OpeningScenes{
 constructor(game){
  this.g=game;
  this.cards=new T.Group();
  const canvas=document.createElement('canvas');
  canvas.width=64;canvas.height=96;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#efe1b9';ctx.fillRect(0,0,64,96);
  ctx.strokeStyle='#694735';ctx.lineWidth=3;ctx.strokeRect(4,4,56,88);
  ctx.fillStyle='#a33235';ctx.font='28px serif';ctx.textAlign='center';
  ctx.fillText('♦',32,55);ctx.fillText('♦',15,30);ctx.fillText('♦',49,79);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const paper=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide});
  for(let i=0;i<7;i++){
   const card=new T.Mesh(new T.PlaneGeometry(.72,1.08),paper);
   card.rotation.x=-Math.PI/2;card.rotation.z=i*.78;
   card.position.set(Math.sin(i*2.4)*1.24,.04+i*.008,Math.cos(i*2.4)*1.24);
   this.cards.add(card);
  }
  game.scene.add(this.cards);this.hide();
 }
 hide(){this.cards.visible=false;this.players=[];}
 free(position,radius){
  const tested=position.clone();collide(tested,radius,true);
  return distance(position,tested)<.06;
 }
 place(t,p,path,role){
  t.pos.copy(p);t.path=path;t.index=0;t.role='inside';t.approach.length=0;t.transit=false;
  t.openingRole=role;t.behavior.goal=null;t.route=null;t.momentum=0;
 }
 start(north){
  const g=this.g,z=g.player.root.position.z;
  // The north avenue and the Market use different street widths.
  for(const [x,offset] of north?[[-4,-13],[4,13],[-4,25]]:[[.5,-19],[-5,-20],[0,-36]]){
   const center=point(x,z+offset),seats=[];
   for(const [i,t] of g.titans.slice(21,24).entries()){
    const angle=i*Math.PI*2/3,reach=Math.max(2.9,t.height*.26);
    const p=point(center.x+Math.sin(angle)*reach,center.z+Math.cos(angle)*reach);
    if(this.free(p,t.radius+.14))seats.push({t,p});
   }
   if(seats.length<2)continue;
   this.cards.position.copy(center);this.cards.visible=true;
   this.players=seats.map(({t,p})=>{
    this.place(t,p,[p.clone(),point(p.x,p.z+8)],{kind:'cards',until:INTRO_SECONDS});
    t.actor.root.rotation.y=Math.atan2(center.x-p.x,center.z-p.z);
    return t;
   });
   break;
  }
  const raceLanes=north
   ? [[-9,11,38],[9,38,12],[-4,8,31],[5,18,40]]
   : [[-5,-31,-8],[5,-10,-30],[-2,-33,-8],[3,-12,-30]];
  for(const t of g.titans.slice(24,26)){
   const index=raceLanes.findIndex(([x,start,end])=>{
    const from=point(x,z+start),to=point(x,z+end);
    return this.free(from,t.radius)&&this.free(to,t.radius)&&g.routes.clear(from,to,t.radius);
   });
   if(index<0)continue;
   const [[x,start,end]]=raceLanes.splice(index,1);
   const from=point(x,z+start),to=point(x,z+end);
   this.place(t,from,[to,from],{kind:'runner',until:t.id===24?22:28});
  }
  const stages=north
   ? [[[4,-19],[-5,-20],[0,-14]], [[-6,21],[-3,12],[5,25],[6,9],[0,20]]]
   : [[[5,-27],[0,-36],[-4,-27]], [[-4,-10],[4,-9],[0,-5],[4,-33],[-5,-34],[0,-13]]];
  for(const [i,t] of g.titans.slice(26,28).entries()){
   const victim=g.city.people[31+i*2],range=Math.min(3.2,g.titanRuntime.reach(t)*.67);
   if(victim.group==='enfant')continue;
   let stage;
   for(const [x,offset] of stages[i]){
    const p=point(x,z+offset);
    if(!this.free(p,t.radius)||this.players.some(actor=>distance(actor.pos,p)<5))continue;
    const places=[point(p.x,p.z+range),point(p.x,p.z-range),point(p.x+(x>0?-range:range),p.z)];
    const hunter={pos:p,height:t.height};
    const n=places.find(q=>this.free(q,.26)&&g.titanRuntime.contact(hunter,{pos:q}));
    if(n){stage={p,n};break;}
   }
   if(!stage)continue;
   const {p,n}=stage;
   // Give a nearby witness time to register the grab before this resident flees.
   victim.p.copy(n);victim.mode='hide';victim.workNext=g.time+20;victim.stagedUntil=g.time+2.35;
   const role={kind:i?'doll':'grab',victim,until:INTRO_SECONDS,strikeAt:i?2.1:1.6};
   this.place(t,p,[p.clone(),point(p.x,p.z+8)],role);
   t.actor.root.rotation.y=Math.atan2(n.x-p.x,n.z-p.z);
   t.behavior.target=victim;
   t.behavior.attack={kind:'grab',target:victim,goal:n,impactAt:g.time+role.strikeAt,endAt:g.time+role.strikeAt+2,resolved:false};
   t.behavior.state='attack';
 }
 }
 update(){
  if(!this.cards.visible)return;
  this.cards.visible=this.g.invasion.playerGrace&&this.players.filter(t=>!t.defeated&&t.openingRole?.kind==='cards').length>=2;
 }
 step(t,dt){
  const g=this.g,role=t.openingRole;
  if(!role)return false;
  if(g.diagnostics.running||g.elapsed>=role.until&&!t.resident){
   t.openingRole=null;t.behavior.next=0;t.behavior.goal=null;t.route=null;
   return false;
  }
  if(role.kind==='grab'||role.kind==='doll')return false;
  if(t.behavior.state==='react-hit'){
   if(t.behavior.until>g.time)return false;
   t.behavior.state='explore';t.behavior.until=0;
  }
  if(role.kind==='cards'){
   t.chasing=false;t.actor.setAnimation('idle',.7);advanceGait(t,dt,0);
   return true;
  }
  const goal=t.path[t.index];
  if(distance(t.pos,goal)<1.05){t.index=(t.index+1)%t.path.length;t.route=null;}
  const moving=g.moveTitan(t,t.path[t.index],dt,true);
  t.chasing=false;t.actor.setAnimation(moving?'run':'idle',1.06);
  advanceGait(t,dt,moving?t.movedSpeed*dt:0);
  if(moving&&t.inView&&t.viewDistance<54&&g.time>t.entryStep){
   t.entryStep=g.time+.48;g.city.spatial('step',t.pos);
  }
  return true;
 }
 pose(t){
  if(t.openingRole?.kind!=='cards'||t.behavior.state==='react-hit')return false;
  const a=t.actor,{pelvis,thigh_l,thigh_r,calf_l,calf_r,spine_02,head}=a.bones;
  if(!pelvis)return false;
  const offset=vertical.clone().multiplyScalar(-t.height*.27).applyQuaternion(
   pelvis.parent.getWorldQuaternion(new T.Quaternion()).invert()).divide(pelvis.parent.getWorldScale(new T.Vector3()));
  pelvis.position.add(offset);
  thigh_l?.rotateX(-1.22);thigh_r?.rotateX(-1.22);
  thigh_l?.rotateZ(.27);thigh_r?.rotateZ(-.27);
  calf_l?.rotateX(1.47);calf_r?.rotateX(1.47);
  spine_02?.rotateX(.26);
  const turn=Math.max(0,Math.sin(this.g.time*1.35+t.id*2.1))**4;
  head?.rotateX(.24+turn*.28);
  a.reach(t.pos.clone().lerp(this.cards.position,.52+turn*.44).add(new T.Vector3(0,t.height*(.33-turn*.22),0)));
  return true;
 }
 poseDoll(t,n,ct,close){
  const g=this.g,a=t.actor;
  const lift=smooth(ct/1.3)*(1-smooth((ct-4.9)/1.45));
  const yaw=a.root.rotation.y;
  const swing=Math.sin(ct*3.1)*lift*t.height*.11;
  const goal=n.origin.clone().lerp(t.pos.clone().add(new T.Vector3(
   Math.sin(yaw)*t.height*.27+Math.cos(yaw)*swing,t.height*.49,
   Math.cos(yaw)*t.height*.27-Math.sin(yaw)*swing)),lift);
  goal.y+=n.gripHeight;
  if(close){a.ensure();t.lastDetailed=g.time;a.setLOD(0);a.update(0,g.time);a.bones.head?.rotateX(.30+.09*Math.sin(ct*3));a.reach(goal);}
  n.p.copy(goal);n.p.y-=n.gripHeight;collide(n.p,.16);
  n.yaw=yaw+Math.sin(ct*3.1)*lift;
  if(ct>6.35){g.city.release(n,false);t.openingRole=null;}
 }
}

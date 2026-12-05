import * as T from '../vendor/three.module.js';
import {Actor} from './actors.js';
import {lotPoint} from './city-plan.js';
import {collide,groundAt,roofHeight,shelterAt} from './world.js';
import {radarPoint} from './radar.js';
import {smooth} from './capture.js';

const lines=[
 'Tu es de la garde ?',
 'Nils Varenne. Écoute les pas. S’ils deviennent plus forts, change de rue avant de chercher à voir.',
 'Et toi, tu vas où ?',
 'Sur les toits. Prends la sacoche de signaux que j’ai laissée devant la porte. La garde saura que quelqu’un est encore en vie.',
];
const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
const objectives={
 meet:'1/2 · Trouve la maison de Nils',
 follow:'Suis Nils jusqu’à la porte',
 launch:'Nils gagne les toits',
 collect:'2/2 · Récupère la sacoche',
 complete:'Mission terminée · Sacoche récupérée',
};
function clearPassage(from,to){
 const probe=new T.Vector3(),count=Math.ceil(from.distanceTo(to)/.24);
 for(let i=0;i<=count;i++){
  probe.copy(from).lerp(to,i/count);
  const x=probe.x,z=probe.z;
  collide(probe,.35);
  if(Math.hypot(probe.x-x,probe.z-z)>.07)return false;
 }
 return true;
}
const doorPoint=(house,x,z)=>{const p=lotPoint(house,x,z);return new T.Vector3(p.x,house.base,p.z);};

export class ScoutMission{
 constructor(game,template){
  this.g=game;
  this.panel=document.getElementById('mission-panel');
  this.task=document.getElementById('mission-task');
  this.button=document.getElementById('mission-action');
  this.button.onclick=()=>this.interact();
  this.actor=new Actor(template,{height:1.76,variant:1,female:true});
  this.actor.model.traverse(o=>{
   if(o.isMesh&&/jacket/i.test(o.name))o.material.color.set(0x546957);
  });
  this.actor.cape.material.color.set(0x547781);
  this.actor.gear.visible=true;
  this.scout={name:'Nils Varenne',p:this.actor.root.position};
  const bag=new T.Mesh(new T.BoxGeometry(.37,.32,.24),new T.MeshStandardMaterial({color:0x9e612b}));
  const clasp=new T.Mesh(new T.BoxGeometry(.08,.07,.02),new T.MeshStandardMaterial({color:0xf8c66c,metalness:.45}));
  clasp.position.set(0,.01,.126);bag.add(clasp);this.bag=bag;
  this.wire=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:0xe9e3ce}));
  this.wire.frustumCulled=false;
  game.scene.add(this.actor.root,this.bag,this.wire);this.hide();
 }
 hide(){
  this.phase=null;this.house=null;
  this.actor.root.visible=this.wire.visible=this.bag.visible=false;
  this.panel.hidden=true;this.button.hidden=true;
 }
 protects(house){return this.house===house&&this.phase!=='complete';}
 reset(){
  this.hide();
  const g=this.g;
  if(!g.invasion.balancedSolo)return;
  const spawn=g.player.root.position;
  const options=[];
  for(const house of g.world.buildings){
   if(!house.walls||house.kind===5||Math.hypot(house.x-spawn.x,house.z-spawn.z)>65)continue;
   for(const side of [-1,1]){
    const inside=doorPoint(house,0,side*3.1),exit=doorPoint(house,0,side*7.9);
    exit.y=groundAt(exit.x,exit.z,house.base+.2);
    if(shelterAt(inside)!==house||!clearPassage(inside,exit))continue;
    const bag=doorPoint(house,2.4,side*8.4);
    const probe=bag.clone();collide(probe,.31);
    if(bag.distanceToSquared(probe)>.07)continue;
    bag.y=groundAt(bag.x,bag.z,house.base+.2)+.18;
    options.push({house,side,inside,exit,bag});
   }
  }
  options.sort((a,b)=>a.exit.distanceToSquared(spawn)-b.exit.distanceToSquared(spawn));
  const stop=options[0];
  if(!stop)return;
  const {house,side,inside,exit,bag}=stop;
  this.house=house;this.exit=exit;
  this.bag.position.copy(bag);
  this.anchor=doorPoint(house,0,side*.5);
  this.anchor.y=roofHeight(house,this.anchor.x,this.anchor.z)+.6;
  this.launchEnd=doorPoint(house,0,-side*13);
  this.launchEnd.y=groundAt(this.launchEnd.x,this.launchEnd.z,house.base+.2)+1.4;
  this.scout.p.copy(inside);
  this.actor.root.rotation.set(0,Math.atan2(exit.x-inside.x,exit.z-inside.z),0);
  this.actor.setAnimation('idle');this.actor.root.visible=true;this.phase='meet';
  this.panel.hidden=false;this.draw();
 }
 interact(){
  const g=this.g,p=g.player.root.position;
  if(g.state!=='playing'||g.diagnostics.running||g.life.dialogue.person)return false;
  if(this.phase==='meet'&&this.scout.p.distanceToSquared(p)<4.4**2&&shelterAt(p)===this.house&&g.life.clearView(p,this.scout.p)){
   this.actor.root.rotation.y=Math.atan2(p.x-this.scout.p.x,p.z-this.scout.p.z);
   g.life.dialogue.open(this.scout,lines,()=>{
    this.phase='follow';this.actor.setAnimation('walk');g.life.nextHud=0;
   });
   this.draw();
   return true;
  }
  if(this.phase==='collect'&&this.bag.position.distanceToSquared(p)<2.5**2&&g.life.clearView(p,this.bag.position)){
   this.phase='complete';this.bag.visible=false;
   g.sound.collect(1);g.toast('Sacoche de signaux récupérée. Mission terminée.',3.5);
   this.draw();
   return true;
  }
  return false;
 }
 tick(dt){
  if(!this.phase||this.g.diagnostics.running)return;
  const g=this.g,p=this.scout.p,player=g.player.root.position;
  if(this.phase==='follow'){
   const delta=this.exit.clone().sub(p),distance=delta.length();
   if(distance>.08){
    this.actor.root.rotation.y=Math.atan2(delta.x,delta.z);
    p.addScaledVector(delta,Math.min(1,2.9*dt/distance));
   }else{
    this.actor.setAnimation('idle');
    if(player.distanceToSquared(this.exit)<6**2&&shelterAt(player)!==this.house){
     this.phase='launch';this.launchTime=0;this.actor.setAnimation('jump');
     this.wire.visible=true;g.sound.grapple();g.city.spatial('wire',p);
    }
   }
  }else if(this.phase==='launch'){
   this.launchTime+=dt;
   const t=this.launchTime,u=Math.min(1,t/1.35);
   if(u<1){
    p.copy(this.exit);
    p.y=T.MathUtils.lerp(this.exit.y,this.anchor.y,1-(1-u)**2.5);
    p.x=this.exit.x+(this.anchor.x-this.exit.x)*u**4;
    p.z=this.exit.z+(this.anchor.z-this.exit.z)*u**4;
    if(t>.12)p.y=Math.max(p.y,roofHeight(this.house,p.x,p.z)+.3);
   }else{
    const arc=Math.min(1,(t-1.35)/1.1);
    p.copy(this.anchor).lerp(this.launchEnd,smooth(arc));
    p.y=Math.max(p.y,roofHeight(this.house,p.x,p.z)+.6);
    this.wire.visible=false;this.actor.setAnimation('fall');
   }
   this.actor.root.rotation.y=Math.atan2(this.anchor.x-this.exit.x,this.anchor.z-this.exit.z);
   if(t>=2.45){
    this.actor.root.visible=false;this.phase='collect';this.bag.visible=true;
   }
  }
  if(this.actor.root.visible)this.actor.update(dt,g.time,['follow','launch'].includes(this.phase));
  if(this.wire.visible){
   this.actor.reach(this.anchor);
   const from=this.actor.point('hand_r'),points=this.wire.geometry.attributes.position;
   points.setXYZ(0,from.x,from.y,from.z);points.setXYZ(1,this.anchor.x,this.anchor.y,this.anchor.z);
   points.needsUpdate=true;
  }
  this.draw();
 }
 draw(){
  const g=this.g,p=g.player.root.position;
  const label=objectives[this.phase];
  const target=this.phase==='collect'?this.bag.position:['meet','follow'].includes(this.phase)?this.exit:null;
  const marker=target&&radarPoint(p,g.yaw,target);
  const direction=marker&&arrows[(Math.round(Math.atan2(marker.x,-marker.y)/(Math.PI/4))+8)%8];
  const text=marker&&marker.distance>2?label+' · '+direction+' '+marker.distance+' m':label;
  if(this.task.textContent!==text)this.task.textContent=text;
  let action='';
  if(!g.life.dialogue.person){
   if(this.phase==='meet'&&p.distanceToSquared(this.scout.p)<4.4**2&&shelterAt(p)===this.house&&g.life.clearView(p,this.scout.p))action='Parler à Nils';
   if(this.phase==='collect'&&p.distanceToSquared(this.bag.position)<2.5**2&&g.life.clearView(p,this.bag.position))action='Prendre la sacoche';
  }
  this.button.hidden=!action;
  if(action&&this.button.textContent!==action)this.button.textContent=action;
 }
}

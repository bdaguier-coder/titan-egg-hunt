import * as T from '../vendor/three.module.js';
import {terrain,lotPoint,localPoint} from './city-plan.js';
import {collide,shelterAt} from './world.js';
import {distance,SpatialActors} from './titan-behavior.js';

const at=(house,x,z)=>{const p=lotPoint(house,x,z);return new T.Vector3(p.x,terrain(p.x,p.z),p.z);};

export class TitanRuntime {
 constructor(game){
  this.game=game;this.people=new SpatialActors();this.titans=new SpatialActors();
  this.noises=[];this.noiseId=0;this.targets=[];this.reindexAt=0;this.attacks=0;this.grabs=0;
 }
 reset(){this.noises.length=0;this.reindexAt=0;this.attacks=0;this.grabs=0;this.people.rebuild([]);this.titans.rebuild([]);}
 index(targets){
  this.targets=targets;
  const g=this.game;
  if(g.time<this.reindexAt)return;
  this.people.rebuild(g.city.people.filter(n=>!n.dead&&!n.held&&!n.drop&&(!g.diagnostics.running||n===g.diagnostics.resident)));
  this.titans.rebuild(g.titans.filter(t=>!t.defeated));
  this.reindexAt=g.time+.18;
 }
 noise(pos,strength,source){
  this.noises.push({id:++this.noiseId,pos:pos.clone?.()??{...pos},strength,source,time:this.game.time});
  if(this.noises.length>24)this.noises.shift();
 }
 hear(t,radius,after){
  return this.noises.findLast(n=>n.id>after&&this.game.time-n.time<2.8&&distance(t.pos,n.pos)<radius*n.strength);
 }
 valid(n,t){return n.kind==='citizen'
  ? !n.dead&&!n.held&&!n.drop&&(t?.openingRole?.kind!=='doll'||n.group!=='enfant')
  : n.active&&(!t||n.id!==0||this.game.invasion.canHuntPlayer(t));}
 room(n){return shelterAt(n.pos);}
 line(t,p,eye=.78){
  const from=t.pos.clone().add(new T.Vector3(0,t.height*eye,0));
  const delta=new T.Vector3(p.x-from.x,p.y+1-from.y,p.z-from.z);
  const ray=this.game.raycaster;
  ray.far=Math.max(0,delta.length()-.3);
  ray.set(from,delta.normalize());
  return !ray.intersectObjects(this.game.world.candidates(ray),false).length;
 }
 visible(t,n,retained=false){
  if(!this.valid(n,t)||this.room(n))return false;
  const dx=n.pos.x-t.pos.x,dz=n.pos.z-t.pos.z,d=Math.hypot(dx,dz),yaw=t.actor.root.rotation.y;
  if(d>t.behavior.profile.range*(retained?1.26:1)||n.pos.y-t.pos.y>t.height*1.25)return false;
  if(!retained&&d>5&&Math.sin(yaw)*dx+Math.cos(yaw)*dz<-.12*d)return false;
  return this.line(t,n.pos);
 }
 acquire(t,range){
  const candidates=[...this.targets,...this.people.near(t.pos,range)]
   .filter(n=>this.valid(n,t)&&distance(t.pos,n.pos)<=range);
  candidates.sort((a,b)=>this.preference(t,a)-this.preference(t,b));
  return candidates.find(n=>this.visible(t,n));
 }
 preference(t,n){
  const p=t.behavior.profile;
  const moving=n.kind==='human'?n.moving:n.mode==='flee'||n.activity===0;
  const invasion=this.game.invasion;
  const civilians=n.kind==='citizen'&&n.rally&&invasion.featured&&!invasion.testing&&this.game.time-invasion.started<15?6:0;
  return distance(t.pos,n.pos)-(n.kind==='human'?(p.playerInterest??5*p.aggression):0)-(moving?(p.motion??0):0)-civilians;
 }
 reach(t){return Math.min(7.5,1.35+t.height*(t.physics?.reach??.24));}
 contact(t,n){
  if(this.room(n)||Math.abs(n.pos.y-t.pos.y)>t.height*.53||!this.line(t,n.pos,.53))return false;
  return this.game.routes.clear(t.pos,n.pos,.18);
 }
 damageable(b){return (b.damage??0)<4&&b.id%3!==1&&!this.game.story.protects(b);}
 approach(t,b){
  const side=localPoint(b,t.pos.x,t.pos.z).z<0?-1:1;
  const r=t.radius,frontage=6.15+(r+.25)*11/(b.ld??b.d);
  const doors=[at(b,0,side*frontage),at(b,0,-side*frontage)];
  return doors.find(door=>{
   const probe=door.clone();collide(probe,r,true);
   return distance(door,probe)<.06;
  });
 }
 shelterContact(t,n,b,door){
  if((b.damage??0)<2||distance(t.pos,door)>1.2||distance(t.pos,n.pos)>this.reach(t)+.5)return false;
  const side=localPoint(b,door.x,door.z).z<0?-1:1;
  const opening=at(b,0,side*5.45),above=n.pos.y-b.base;
  if(above<-.2||above>1.3||!this.line(t,n.pos,.46))return false;
  const length=distance(opening,n.pos),steps=Math.ceil(length/.25);
  for(let i=0;i<=steps;i++){
   const p=opening.clone().lerp(n.pos,i/Math.max(1,steps)),before=p.clone();
   collide(p,.16);
   if(distance(p,before)>.04)return false;
  }
  return true;
 }
 impact(t,a){
  this.attacks++;
  if(a.kind==='building'){
   if(distance(t.pos,a.goal)<1.45)this.game.city.damage(a.house);
  }else if(this.valid(a.target,t)&&(a.house?this.shelterContact(t,a.target,a.house,a.goal):distance(t.pos,a.target.pos)<=this.reach(t)+.3&&this.contact(t,a.target))){
   this.game.city.hold(t,a.target);this.grabs++;
  }
 }
 release(t,a){
  if(a.kind==='grab'&&a.target.held===t)this.game.city.release(a.target,!this.game.invasion.active);
 }
}

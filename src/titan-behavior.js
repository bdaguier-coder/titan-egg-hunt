export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const point = p => ({x:p.x,y:p.y,z:p.z});

export class SpatialActors {
 constructor(size=16){this.size=size;this.cells=new Map();}
 rebuild(actors){
  this.cells.clear();
  for(const actor of actors){
   const key=this.key(actor.pos.x,actor.pos.z);
   if(!this.cells.has(key))this.cells.set(key,[]);
   this.cells.get(key).push(actor);
  }
 }
 key(x,z){return Math.floor(x/this.size)+','+Math.floor(z/this.size);}
 *near(p,r){
  for(let x=Math.floor((p.x-r)/this.size);x<=Math.floor((p.x+r)/this.size);x++)
   for(let z=Math.floor((p.z-r)/this.size);z<=Math.floor((p.z+r)/this.size);z++)
    for(const actor of this.cells.get(x+','+z)??[])if(distance(actor.pos,p)<=r)yield actor;
 }
}
export function resetBehavior(t,disposition=t.profile?.disposition){
 const i=t.id;
 t.behavior={
  state:'explore',until:0,next:0,target:null,goal:null,last:null,keepUntil:0,attack:null,blocked:0,heard:0,
  profile:{range:30+i%5*4,hearing:15+i%4*5,persistence:4+i%4*1.6,curiosity:1.2+i%3*.55,
   aggression:.85+i%3*.17,pace:.9+i%4*.075,...disposition}
 };
}
export function titanStagger(t,time){
 if(t.defeated)return;
 const b=t.behavior;
 b.state='react-hit';b.until=time+1.15;b.attack=null;b.goal=null;b.next=b.until;
 t.route=null;
}
export function titanBlocked(t,time){
 const b=t.behavior;
 if(b.attack||b.state==='react-hit')return;
 b.state='obstacle';b.until=time+.42;b.goal=null;b.next=b.until;b.blocked=0;
 t.route=null;
}
function state(b,name,goal=null,until=0){
 b.state=name;b.goal=goal;b.until=until;
}
function scheduleAttack(b,kind,target,house,goal,time){
 b.attack={kind,target,house,goal,impactAt:time+(kind==='grab'?.48:.73)/b.profile.aggression,
  endAt:time+(kind==='grab'?1.66:1.28)/b.profile.aggression,resolved:false};
 state(b,'attack');b.next=0;
}
export function provokeTitan(t,target,time){
 if(t.defeated||!target)return false;
 const b=t.behavior;
 b.provocation={target,until:time+18};
 b.target=target;b.last=point(target.pos);b.keepUntil=time+18;
 b.attack=null;b.shelter=null;b.next=0;
 state(b,'pursue',b.last);
 t.route=null;
 return true;
}
export function thinkTitan(t,time,viewDistance,env){
 const b=t.behavior,p=b.profile;
 const provoked=b.provocation;
 if(provoked&&time>=provoked.until)b.provocation=null;
 if(b.provocation&&env.valid(provoked.target,t)&&!env.room(provoked.target)&&b.state!=='react-hit'){
  b.last=point(provoked.target.pos);
  state(b,'pursue',b.last);
  return b;
 }
 if(b.attack){
  const a=b.attack;
  if(!a.resolved&&time>=a.impactAt){a.resolved=true;env.impact(t,a);}
  if(a.kind==='grab'&&!a.house)b.goal=!a.resolved&&env.valid(a.target,t)&&distance(t.pos,a.target.pos)>env.reach(t)*.43?a.target.pos:null;
  if(time<a.endAt)return b;
  env.release(t,a);b.attack=null;
  state(b,a.house?'search-shelter':'observe',null,time+.55);
 }
 if(b.until>time&&['observe','inspect','obstacle','react-hit','search-shelter','return'].includes(b.state))return b;
 if(time<b.next)return b;
 b.next=time+(viewDistance<48?.19:viewDistance<105?.36:.68)+(t.id%3)*.035;
 const retained=b.target&&env.valid(b.target,t)?b.target:null;
 const room=retained?env.room(retained):null;
 if(room&&b.keepUntil>time&&distance(t.pos,retained.pos)<p.range*1.5){
  const door=env.approach(t,room);
  if(door){
   if(b.shelter!==room){b.shelter=room;b.keepUntil=Math.max(b.keepUntil,time+Math.min(11,p.persistence*1.6));}
   if(distance(t.pos,door)>1.05){state(b,'search-shelter',door);return b;}
   const inspected=b.state==='inspect'||b.state==='search-shelter'&&!b.goal;
   if(!inspected){state(b,'inspect',null,time+p.curiosity*.55);return b;}
   if(retained.kind==='citizen'&&env.shelterContact?.(t,retained,room,door)){
    scheduleAttack(b,'grab',retained,room,door,time);return b;
   }
   if(env.damageable(room)){
    scheduleAttack(b,'building',retained,room,door,time);return b;
   }
  }
  b.keepUntil=0;b.last=null;
 }
 const canTrack=retained&&!room&&env.visible(t,retained,true);
 const range=t.transit&&t.marchRange ? t.marchRange : p.range;
 const next=canTrack?retained:!retained||b.keepUntil<=time?env.acquire(t,range):null;
 if(next){
  b.target=next;b.shelter=null;b.keepUntil=time+p.persistence;b.last=point(next.pos);
  if(next.kind==='citizen'&&distance(t.pos,next.pos)<=env.reach(t)*.82&&env.contact(t,next)){
   scheduleAttack(b,'grab',next,null,b.last,time);
  }else state(b,'pursue',b.last);
  return b;
 }
 if(retained&&b.last&&b.keepUntil>time){state(b,'search',distance(t.pos,b.last)>.9?b.last:null);return b;}
 if(b.target){b.target=null;b.shelter=null;b.last=null;state(b,'return',null,time+.42);return b;}
 const noise=env.hear(t,p.hearing,b.heard);
 if(noise){
  b.heard=noise.id;b.soundGoal=point(noise.pos);
  if(noise.source&&env.valid(noise.source,t)&&env.room(noise.source)&&distance(noise.pos,noise.source.pos)<9){
   b.target=noise.source;b.keepUntil=time+p.persistence;
  }
 }
 if(b.soundGoal){
  if(distance(t.pos,b.soundGoal)>.95){state(b,'search',b.soundGoal);return b;}
  b.soundGoal=null;state(b,'observe',null,time+p.curiosity*.45);return b;
 }
 if(b.state==='explore'&&distance(t.pos,t.path[t.index])<1.4){
  t.index=(t.index+1)%t.path.length;state(b,'observe',null,time+p.curiosity*.42);return b;
 }
 state(b,'explore',t.path[t.index]);
 return b;
}

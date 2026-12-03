import {EGG_TYPES} from './rules.js';
const $=id=>document.getElementById(id);
export function raceWinner(scores,dead){if(dead!=null)return 1-dead;return scores[0]===scores[1]?-1:Number(scores[1]>scores[0]);}
export class Race{
 constructor(d){this.d=d;this.g=d.g;}
 start(eggs,count,seed){
  const d=this.d,g=this.g;d.active=true;d.ended=false;d.last=0;d.citySent=0;this.index=Number(d.role==='runner');this.scores=[0,0];this.counts=[0,0];this.finished=false;this.remoteState=null;this.remoteInventory=null;
  $('panel').classList.add('hidden');g.start(this.index,seed);if(eggs)g.spawnEggs(eggs);for(const t of g.titans)if(t.id>=count){t.defeated=true;t.fallTime=2;t.actor.root.visible=false;}
  g.player.root.position.x=this.index?2:-2;
  this.other=g.players[1-this.index];this.other.root.visible=true;this.other.root.position.set(-g.player.root.position.x,0,49);this.other.gear.visible=false;
 }
 take(i,id){
  const g=this.g,e=g.eggs[id];if(!e||e.collected||this.finished)return;
  e.collected=true;g.eggMeshes[id].visible=false;this.scores[i]+=EGG_TYPES[e.tier].points;this.counts[i]++;
  if(i===this.index){g.sound.collect(e.tier);g.burst(g.eggMeshes[id].position,e.tier);}
  this.hud();
 }
 hud(){const g=this.g,i=this.index;g.score=this.scores[i];g.collected=this.counts[i];$('score').textContent=g.score;$('egg-count').textContent=g.collected;}
 frame(){const g=this.g;return {p:g.player.root.position.toArray(),y:g.player.root.rotation.y,a:g.player.current,kit:g.supplies.equipped,gas:g.supplies.gas,blades:g.bladesDrawn};}
 sync(m){
  const g=this.g;
  if(m.type==='runner'&&this.index===0||m.type==='race-state'&&this.index===1){
   const f=m.actor;if(!Array.isArray(f?.p)||!f.p.every(Number.isFinite))return;
   this.other.root.position.fromArray(f.p);this.other.root.rotation.y=f.y;this.other.setAnimation(f.a);this.other.gear.visible=f.kit;
   this.remoteState=f;this.remoteInventory={equipped:f.kit,gas:f.gas,blades:f.blades};
   if(!this.index){
    const p=this.other.root.position;for(const e of g.eggs)if(!e.collected&&Math.hypot(p.x-e.x,p.z-e.z)<1.05&&Math.abs(p.y+.8-e.y)<1.3)this.take(1,e.id);
   }else{
    for(const id of m.picked){g.eggs[id].collected=true;g.eggMeshes[id].visible=false;}
    if(m.scores[1]>this.scores[1])g.sound.collect(0);
    this.scores=m.scores;this.counts=m.counts;this.hud();
    g.roundStart=performance.now()-g.pauseTotal-m.elapsed*1000;
    m.titans.forEach(([id,x,y,z,yaw,anim,dead,state,kind,target,attack])=>{const t=g.titans[id];if(!t)return;t.pos.set(x,y,z);t.actor.root.rotation.y=yaw;t.defeated=dead;t.actor.root.visible=!dead;t.actor.setAnimation(anim);
     t.behavior.state=state??'explore';
     t.behavior.target=kind==='citizen'?g.city.people[target]:kind?{kind,id:target,pos:(target===this.index?g.player:this.other).root.position}:null;
     t.behavior.attack=attack&&{kind:attack[0],target:t.behavior.target,house:g.world.buildings[attack[1]],resolved:attack[2],impactAt:g.time+attack[3]};});
   }
  }else if(m.type==='race-end'&&this.index===1)this.end(m.dead,m.scores,m.counts);
  else if(m.type==='caught'&&!this.index&&['playing','paused'].includes(g.state)){
   const t=g.titans[m.id];
   if(t&&!t.defeated&&Array.isArray(m.p)&&m.p.length===3&&m.p.every(Number.isFinite)){
    const [x,y,z]=m.p;if(Math.hypot(x-t.pos.x,z-t.pos.z)<t.height*.45+2&&y<t.height+2)this.end(1);
   }
  }
  else if(m.type==='nape'&&!this.index){const t=g.titans[m.id];if(t&&this.other.root.position.distanceTo(t.pos)<t.height+3){t.defeated=true;t.fallTime=0;}}
 }
 caught(t){
  if(this.index===0){this.end(0);return;}
  this.d.send({type:'caught',id:t.id,p:this.g.player.root.position.toArray()});
 }
 end(dead,scores=this.scores,counts=this.counts){
  if(this.finished)return;this.finished=true;this.scores=scores;this.counts=counts;this.hud();
  this.winner=raceWinner(scores,dead);if(!this.index)this.d.send({type:'race-end',dead,scores,counts});this.g.finish(this.winner===this.index);
 }
 tick(){const g=this.g,actor=this.frame();if(this.index)this.d.send({type:'runner',actor});
  else this.d.send({type:'race-state',actor,picked:g.eggs.filter(e=>e.collected).map(e=>e.id),scores:this.scores,counts:this.counts,elapsed:g.elapsed,titans:g.titans.map(t=>[t.id,...t.pos.toArray(),t.actor.root.rotation.y,t.actor.current,t.defeated,
   t.behavior.state,t.behavior.target?.kind,t.behavior.target?.id,
   t.behavior.attack&&[t.behavior.attack.kind,t.behavior.attack.house?.id,t.behavior.attack.resolved,t.behavior.attack.impactAt-g.time]])});
 }
}

import {MathUtils} from '../vendor/three.module.js';
import {advanceGait} from './titan-gait.js';

const animation = ['idle','walk','run','idle_look','fall'];
const states = ['explore','observe','search','pursue','attack','inspect','search-shelter','controlled','obstacle','react-hit','return'];
const rounded = (x, factor) => Math.round(x*factor);

export function titanSnapshot(game) {
 return game.titans.map(t=>[
  rounded(t.pos.x,10),rounded(t.pos.y,10),rounded(t.pos.z,10),
  rounded(t.actor.root.rotation.y,100),animation.indexOf(t.actor.current),
  Number(t.defeated)|Number(t.role==='entrant')<<1|Number(t.health>0)<<2,
  states.indexOf(t.behavior.state),
  t.behavior.target?.kind==='citizen'?t.behavior.target.id:-(1+(t.behavior.target?.id??-1)),
  t.behavior.attack?.house?.id??-1,
 ]);
}

export function receiveTitans(game, rows, counts) {
 if(!Array.isArray(rows)||rows.length!==game.titans.length)return;
 for(const [id,row] of rows.entries()){
  if(!Array.isArray(row)||row.length!==9||!row.every(Number.isFinite))continue;
  const [x,y,z,yaw,anim,flags,state,target,house]=row,t=game.titans[id];
  if(t.defeated)continue;
  t.health=Number(Boolean(flags&4));
  t.role=flags&2?'entrant':'inside';
  if(flags&1){game.defeatTitan(t);t.actor.root.visible=false;continue;}
  t.remote={x:x/10,y:y/10,z:z/10,yaw:yaw/100};
  if(t.pos.distanceToSquared(t.remote)>144)t.pos.set(t.remote.x,t.remote.y,t.remote.z);
  t.actor.setAnimation(animation[anim]??'idle');
  t.behavior.state=states[state]??'explore';
  t.behavior.target=target>=0?game.city.people[target]:null;
  t.behavior.attack=house>=0?{kind:'building',house:game.world.buildings[house],resolved:true}:null;
 }
 if(Array.isArray(counts)&&counts.length===3&&counts.every(Number.isSafeInteger)){
  [game.invasion.entered,game.invasion.eaten,game.invasion.saved]=counts;
  if(game.invasion.featured)game.invasion.status();
 }
 game.updateTitanCounter();
}

export function interpolateTitans(game,dt,controlled) {
 const blend=1-Math.exp(-dt*13);
 for(const t of game.titans){
  const to=t.remote;
  if(t===controlled||t.defeated||!to)continue;
  const x=t.pos.x,z=t.pos.z;
  t.pos.set(MathUtils.lerp(x,to.x,blend),MathUtils.lerp(t.pos.y,to.y,blend),MathUtils.lerp(z,to.z,blend));
  const spin=to.yaw-t.actor.root.rotation.y;
  t.actor.root.rotation.y+=Math.atan2(Math.sin(spin),Math.cos(spin))*blend;
  advanceGait(t,dt,Math.hypot(x-t.pos.x,z-t.pos.z));
 }
}

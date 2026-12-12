import {MathUtils,Vector3} from '../vendor/three.module.js';
import {collide,groundAt,shelterAt} from './world.js';

export const SADDLE_OFFSET=.68;
export const FOOT_SPEED=3.5;
export const RUN_SPEED=6.4;
export const HORSE_MULTIPLIER=1.85;
const FOOT_RADIUS=.36;
const HORSE_RADIUS=.73;
export const seatY=horse=>horse.p.y+SADDLE_OFFSET;

export function ridingPose(actor,speed,time){
 const bones=actor.bones;
 const sway=speed>.1?Math.sin(time*8)*.055:0;
 bones.pelvis?.rotateX(-.14);
 bones.spine_02?.rotateX(.10+sway);
 for(const [side,sign] of [['l',1],['r',-1]]){
  bones['thigh_'+side]?.rotateX(-.70);
  bones['thigh_'+side]?.rotateZ(sign*.35);
  bones['calf_'+side]?.rotateX(.90);
  bones['foot_'+side]?.rotateX(-.16);
  bones['upperarm_'+side]?.rotateX(-.43);
  bones['lowerarm_'+side]?.rotateX(.47+sway);
 }
}

export function mountHorse(game,actor,horse,index){
 if(horse.owner>=0||shelterAt(actor.root.position))return false;
 if(actor===game.player){
  if(game.grappling||!game.onGround)return false;
  game.airDrift.set(0,0,0);
  game.velocity=0;
  game.yaw=horse.yaw+Math.PI;
  game.pitch=.10;
 }
 horse.owner=index;
 horse.speed=0;
 horse.goal=null;
 actor.root.position.copy(horse.p);
 actor.root.position.y=seatY(horse);
 actor.root.rotation.y=horse.yaw;
 return true;
}

export function dismountHorse(game,actor,horse){
 for(const off of [Math.PI/2,-Math.PI/2,Math.PI,0]){
  const a=horse.yaw+off;
  const p=horse.p.clone().add(new Vector3(1.6*Math.sin(a),0,1.6*Math.cos(a)));
  p.y=groundAt(p.x,p.z,horse.p.y+.22);
  const x=p.x,z=p.z;
  collide(p,FOOT_RADIUS);
  if(shelterAt(p)||Math.abs(p.y-horse.p.y)>.75||Math.hypot(p.x-x,p.z-z)>.12)continue;
  horse.owner=-1;horse.speed=0;horse.rest=2;horse.home.copy(horse.p);
  actor.root.position.copy(p);
  if(actor===game.player){game.onGround=true;game.velocity=0;}
  return true;
 }
 return false;
}

export function ride(game,horse,input,dt){
 const angle=game.yaw,dx=input.x*Math.cos(angle)-input.y*Math.sin(angle);
 const dz=-input.x*Math.sin(angle)-input.y*Math.cos(angle),len=Math.hypot(dx,dz);
 const speed=(input.running?RUN_SPEED:FOOT_SPEED)*HORSE_MULTIPLIER;
 const distance=speed*dt*len,steps=Math.max(1,Math.ceil(distance/.22));
 const pos=horse.p,x=pos.x,z=pos.z;
 if(len>.01){
  const turn=Math.atan2(dx,dz)-horse.yaw;
  horse.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*11);
  for(let i=0;i<steps;i++){
   pos.x+=dx*speed*dt/steps;pos.z+=dz*speed*dt/steps;
   collide(pos,HORSE_RADIUS,true);
   game.life.collideProps(pos,HORSE_RADIUS);
   pos.y=groundAt(pos.x,pos.z,pos.y+.17);
  }
 }
 const moved=Math.hypot(pos.x-x,pos.z-z);
 horse.speed=moved/Math.max(.001,dt);
 horse.travel+=moved;
 const player=game.player;
 player.root.position.copy(pos);
 player.root.position.y=seatY(horse);
 player.root.rotation.set(0,horse.yaw,0);
 player.setAnimation('idle');
 player.update(dt,game.time);
 ridingPose(player,horse.speed,game.time);
 if(horse.speed>1&&game.time>=(horse.hoofAt??0)){
  game.city.spatial('hoof',pos);
  horse.hoofAt=game.time+MathUtils.lerp(.38,.19,Math.min(1,horse.speed/32));
 }
}

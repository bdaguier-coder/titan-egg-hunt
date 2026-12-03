import {BREACH_Z} from './fort.js';
import {STABLE} from './city-plan.js';

export function radarPoint(position,yaw,target,radius=49){
 const x=target.x-position.x,z=target.z-position.z;
 const distance=Math.hypot(x,z);
 const scale=distance ? Math.min(radius/distance,radius/85) : 0;
 return {
  x:(x*Math.cos(yaw)-z*Math.sin(yaw))*scale,
  y:(x*Math.sin(yaw)+z*Math.cos(yaw))*scale,
  distance:Math.round(distance),
 };
}

export class Radar{
 constructor(){
  this.root=document.getElementById('radar');
  this.canvas=document.getElementById('radar-map');
  this.ctx=this.canvas.getContext('2d');
  this.distances=[document.getElementById('radar-breach'),document.getElementById('radar-stable')];
  this.next=0;
 }
 update(game){
  this.root.hidden=!['playing','paused','titan'].includes(game.state)||!game.invasion.active;
  if(this.root.hidden||game.time<this.next||!this.ctx)return;
  this.next=game.time+.085;
  const hunter=game.duel.role==='titan'&&game.duel.t;
  const position=hunter?hunter.pos:game.player.root.position;
  const ctx=this.ctx;
  ctx.clearRect(0,0,120,120);
  ctx.save();
  ctx.translate(60,60);
  ctx.strokeStyle='#e3d5ab45';
  for(const size of [25,49]){
   ctx.beginPath();ctx.arc(0,0,size,0,Math.PI*2);ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-49,0);ctx.lineTo(49,0);ctx.moveTo(0,-49);ctx.lineTo(0,49);
  ctx.stroke();
  const north=radarPoint(position,game.yaw,{x:position.x,z:position.z-100},47);
  ctx.fillStyle='#efe5c3';
  ctx.font='9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('N',north.x*1.17,north.y*1.17);
  ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(4,4);ctx.lineTo(0,2);ctx.lineTo(-4,4);ctx.closePath();ctx.fill();
  const targets=[
   {x:0,z:BREACH_Z,colour:'#f4b075',name:'Brèche'},
   {...STABLE,colour:'#c9dfab',name:'Écurie'},
  ];
  for(const [i,target] of targets.entries()){
   const p=radarPoint(position,game.yaw,target);
   ctx.fillStyle=target.colour;
   ctx.save();ctx.translate(p.x,p.y);
   if(i===0)ctx.rotate(Math.PI/4);
   ctx.fillRect(-3,-3,6,6);ctx.restore();
   const label=`${target.name} ${p.distance} m`;
   if(this.distances[i].textContent!==label)this.distances[i].textContent=label;
  }
  ctx.restore();
 }
}

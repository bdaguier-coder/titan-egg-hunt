import * as T from '../vendor/three.module.js';
import {STABLE,terrain,lotPoint,localPoint,random,field,garden,mill,ringRadius,laneAngle,districtAt} from './city-plan.js';
import {collide,groundAt,shelterAt} from './world.js';
import {LifeModels} from './life-models.js';
import {roomRoute} from './room-routes.js';
import {resolveRect} from './physics.js';
import {provokeTitan,titanStagger} from './titan-behavior.js';
import {Dialogue,citizenLines,occupations} from './dialogue.js';
import {projectileContact} from './traversal.js';
import {mountHorse,dismountHorse,ridingPose,seatY,SADDLE_OFFSET} from './riding.js';

const v=(x,z,y=terrain(x,z))=>new T.Vector3(x,y,z),flat=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const animals=['poule','coq','chat','chien'];
const portable=[...animals,'panier','caisse','bouteille','chaise','tonneau'];
const vehicles=['charrette','chariot','charrue'];
const labels={éclaireur:'Éclaireur',poule:'Poule',coq:'Coq',chien:'Chien',chat:'Chat',cheval:'Cheval',charrue:'Charrue',charrette:'Charrette',chariot:'Chariot',panier:'Panier',caisse:'Caisse',bouteille:'Bouteille',chaise:'Chaise',tonneau:'Tonneau'};
const orders={follow:'Suis-moi',wait:'Attends ici',guard:'Protège-moi',attack:'Attaque ce Titan',join:'Viens avec moi',base:'Retourne à la base',release:'Tu peux partir'};
const replies={follow:'Je te suis.',wait:'Je garde cette position.',guard:'Je couvre tes arrières.',attack:'Je m’en occupe !',join:'Je viens avec toi.',base:'Je rentre au poste.',release:'Bonne chance !'};
function atDoor(b,side,padding=7){const p=lotPoint(b,0,side*padding);return v(p.x,p.z);}
export function createPopulation(houses){
 const entities=[];
 function add(kind,p,route=[]){
  const id=entities.length;entities.push({id,kind,p,home:p.clone(),pos:p,yaw:random(id)*6.28,owner:-1,order:'',speed:0,travel:0,rest:0,routeStops:route,stop:0,attention:0,debt:0});
 }
 for(const [kind,x,z] of [['éclaireur',-2,46],['poule',2,46],['chien',4,48],['chat',-4,51],['coq',7,52],['panier',-6,49],['cheval',8,59],['chien',-7,59],['éclaireur',155,119]])add(kind,v(x,z));
 for(let i=0;i<130;i++){
  const b=houses[(i*139+7)%houses.length],kind=['poule','chien','chat','coq','cheval','oiseau','chien','panier','caisse','tonneau','bouteille','chaise','oiseau'][i%13];
  const p=atDoor(b,i%2?1:-1,portable.includes(kind)&&kind!=='poule'&&i%3?2.45:7.25);
  if(kind==='chat'&&i%2)p.set(b.x,b.base+b.h+b.rh+.1,b.z);
  if(kind==='oiseau')p.y+=12;
  add(kind,p);
 }
 for(let i=0;i<8;i++){const a=i*.79;add(i%3?'poule':'coq',v(field.x+Math.sin(a)*8,field.z+Math.cos(a)*7));}
 // Freight follows the open radial roads between adjacent boroughs and returns to market.
 for(const i of [1,3,6,8]){
  const path=[];
  for(let r=71;r<=260;r+=9){const a=laneAngle(i,r),rr=ringRadius(r,a);path.push(v(rr*Math.cos(a),rr*Math.sin(a)));}
  add(i%2?'charrette':'chariot',path[0].clone(),[...path,...path.slice(1,-1).reverse()]);
 }
 const local=[v(-6,56),v(6,56),v(6,65),v(-6,65)];
 add('chariot',local[0].clone(),local);
 const rows=[];for(let i=0;i<6;i++)for(const dz of i%2?[10,-10]:[-10,10])rows.push(v(field.x-8+i*3,field.z+dz));
 add('charrue',rows[0].clone(),rows);
 add('éclaireur',v(9,-268));
 add('éclaireur',v(-3,125));
 for(const side of [-1,1]){
  add('cheval',v(STABLE.x+side*3.5,STABLE.z));
  const horse=entities.at(-1);horse.yaw=Math.PI;horse.stabled=true;
 }
 for(const horse of entities.filter(e=>e.kind==='cheval'))horse.coat=new T.Color([0xffffff,0xba9d85,0xf2ddba,0x948e88][horse.id%4]);
 return entities;
}
export class LivingCity{
 constructor(game){
  this.g=game;this.models=new LifeModels(game.scene);this.ui=document.getElementById('city-interact');this.sheet=document.getElementById('city-sheet');
  this.ui.onclick=()=>this.g.action('city');
  this.mountButton=document.getElementById('mount-horse');
  this.dialogue=new Dialogue(game);
  this.dropButton=document.getElementById('drop-object');
  this.dropButton.onclick=()=>this.dropHeld();
  this.projectileRay=new T.Raycaster();
  this.mountButton.onclick=()=>this.mountAction();
  this.sheet.addEventListener('click',ev=>{const el=ev.target.closest('button');if(!el)return;
   if(el.dataset.id){this.menuFor(Number(el.dataset.id));return;}
   if(el.dataset.cmd)this.command(Number(this.sheet.dataset.entity),el.dataset.cmd);this.sheet.hidden=true;});
  this.wire=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xbaccc4}));
  this.wire.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(24*6),3));
  this.wire.frustumCulled=false;this.wire.visible=false;game.scene.add(this.wire);this.entities=[];this.quest=[false,false];
 }
 reset(){
  this.entities=createPopulation(this.g.world.buildings);this.models.register(this.entities);this.quest=[false,false];this.sentAt=0;this.nextSound=0;
  this.dialogue.close();this.dropButton.hidden=true;
  this.ui.hidden=true;this.mountButton.hidden=true;this.sheet.hidden=true;this.nextHud=0;this.lastSpeech=0;
 }
 horseFor(index){return this.entities.find(e=>e.kind==='cheval'&&e.owner===index);}
 get mounted(){return this.horseFor(this.index);}
 nearbyHorse(p){
  return this.entities.filter(e=>e.kind==='cheval'&&e.owner<0&&e.p.distanceToSquared(p)<4.4**2)
   .sort((a,b)=>a.p.distanceToSquared(p)-b.p.distanceToSquared(p)).find(e=>this.clearView(p,e.p));
 }
 mountAction(){
  if(this.g.state!=='playing')return;
  const horse=this.mounted??this.nearbyHorse(this.g.player.root.position);
  if(horse)this.command(horse.id,this.mounted?'dismount':'mount');
 }
 releaseMount(){
  const horse=this.mounted;
  if(!horse)return;
  horse.owner=-1;horse.speed=0;horse.home.copy(horse.p);horse.rest=2;
  this.mountButton.hidden=true;
 }
 poseRemote(actor,index){
  const horse=this.horseFor(index);
  if(horse)ridingPose(actor,horse.speed,this.g.time);
 }
 heldBy(index){return this.entities.find(e=>e.carried&&e.owner===index);}
 dropHeld(){
  const held=this.heldBy(this.index);
  if(held)this.command(held.id,'drop');
 }
 closeDialogue(){this.dialogue.close();}
 playDialogue(id,lines){
  const n=id<0?this.g.city.people[-id-1]:this.entities[id];
  this.dialogue.open(n,lines);
 }
 get index(){return this.g.duel?.role==='runner'?1:0;}
 character(i){const g=this.g;return i===0&&this.index===0||i===1&&this.index===1?g.player:g.duel.race.other;}
 say(msg,voice=true){
  this.g.toast(msg,3.8);
  if(voice&&this.g.settings.sound&&globalThis.speechSynthesis&&typeof SpeechSynthesisUtterance!=='undefined'){
   const synth=globalThis.speechSynthesis;synth.cancel();const line=new SpeechSynthesisUtterance(msg);line.lang='fr-FR';
   const french=synth.getVoices().find(v=>v.lang.startsWith('fr')&&v.localService);
   if(french)line.voice=french;if(french||!synth.getVoices().length)synth.speak(line);
  }
 }
 itemsFor(p){
  const nearby=this.entities.filter(e=>!e.carried&&!e.flight&&(e.kind!=='oiseau'&&e.owner<0||e.kind==='éclaireur'||e.kind==='chien')).filter(e=>e.p.distanceToSquared(p)<3.9**2).map(e=>({id:e.id,title:labels[e.kind],p:e.p}));
  for(const n of this.g.city.people)if(!n.dead&&!n.held&&n.p.distanceToSquared(p)<3.9**2)nearby.push({id:-n.id-1,title:n.name+' · '+occupations[n.job],p:n.p});
  return nearby.filter(e=>this.clearView(p,e.p)).sort((a,b)=>a.p.distanceToSquared(p)-b.p.distanceToSquared(p));
 }
 clearView(a,b){
  const start=a.clone().add(new T.Vector3(0,1.15,0)),end=b.clone().add(new T.Vector3(0,1.15,0)),direction=end.sub(start),d=direction.length();
  if(d<.3)return true;const ray=new T.Raycaster(start,direction.normalize(),.1,d-.18);
  return !ray.intersectObjects(this.g.world.candidates(ray),false).length;
 }
 button(title,field,value){const button=document.createElement('button');button.textContent=title;button.dataset[field]=String(value);this.sheet.append(button);}
 open(){
  if(this.g.state!=='playing')return;
  if(this.dialogue.person){this.dialogue.advance();return;}
  if(!this.sheet.hidden){this.sheet.hidden=true;return;}
  const held=this.heldBy(this.index);if(held){this.command(held.id,'throw');return;}
  const items=this.itemsFor(this.g.player.root.position);if(!items.length)return;
  if(items.length===1){this.menuFor(items[0].id);return;}
  this.sheet.replaceChildren();for(const e of items.slice(0,9))this.button(e.title,'id',e.id);
  this.button('Fermer','close',1);this.sheet.hidden=false;
 }
 menuFor(id){
  const e=this.entities[id],p=this.g.player.root.position;
  this.sheet.dataset.entity=id;this.sheet.replaceChildren();
  if(id<0&&this.g.adventure.person(this.g.city.people[-id-1])){this.sheet.hidden=true;return;}
  if(id<0){this.button('Parler','cmd','talk');this.button('Rendre service','cmd','quest');}
  else if(e.kind==='éclaireur'){this.button('Parler','cmd','talk');for(const [cmd,label] of Object.entries(orders))this.button(label,'cmd',cmd);}
  else{
   if(e.kind==='cheval'&&e.owner<0)this.button('Monter à cheval','cmd','mount');
   if(portable.includes(e.kind))this.button(e.kind==='poule'?'Attraper la poule':'Porter','cmd','take');
   if(['chat','chien','cheval',...vehicles].includes(e.kind))this.button('Caresser','cmd','pet');
   if(['chat','chien','poule','coq','cheval',...vehicles].includes(e.kind))this.button('Nourrir','cmd','feed');
   if(e.kind==='chien')this.button(e.owner===this.index?'Rentre chez toi':'Viens avec moi','cmd',e.owner===this.index?'release':'follow');
   if(vehicles.includes(e.kind))this.button(e.rest>1?'Reprendre la route':'Arrêter l’attelage','cmd','halt');
  }
  this.button('Fermer','close',1);this.sheet.hidden=false;
 }
 command(id,cmd){
  const {yaw,pitch}=this.g;
  if(this.index===1)this.g.duel.send({type:'city-action',id,cmd,yaw,pitch});
  else this.execute(0,id,cmd,yaw,pitch);
 }
 execute(i,id,cmd,yaw,pitch){
  const g=this.g,actor=this.character(i);if(!actor||!Number.isInteger(id)||g.state!=='playing')return;
  const p=actor.root.position,e=id<0?g.city.people[-id-1]:this.entities[id],at=e?.p;
  if(cmd==='dismount'&&e?.kind==='cheval'&&e.owner===i){
   if(dismountHorse(g,actor,e)){
    if(actor===g.player)this.mountButton.textContent='Monter à cheval';
   }else if(actor===g.player)g.toast('Il faut de la place pour descendre.',2);
   return;
  }
  if(!at||e.dead||e.held||((e.owner!==i||!['throw','drop'].includes(cmd))&&(at.distanceToSquared(p)>4.4**2||!this.clearView(p,at))))return;
  const reply=(msg,voice=true)=>{if(i===this.index)this.say(msg,voice);else g.duel.send({type:'city-reply',msg,voice});};
  if((cmd==='talk'&&(id<0||e.kind==='éclaireur'))||(cmd==='quest'&&id<0)){
   const threat=g.titans.some(t=>!t.defeated&&t.role!=='reserve'&&flat(t.pos,p)<24);
   if(cmd==='quest')this.quest[i]=true;
   const lines=citizenLines(e,cmd,threat);
   e.chatUntil=g.time+20;
   e.yaw=Math.atan2(p.x-e.p.x,p.z-e.p.z);
   if(i===this.index)this.playDialogue(id,lines);
   else g.duel.send({type:'city-reply',id,lines});
   return;
  }
  if(id<0)return;
  if(cmd==='mount'&&e.kind==='cheval'){
   if(!this.horseFor(i)&&mountHorse(g,actor,e,i)){
    e.stabled=false;
    if(actor===g.player)this.mountButton.textContent='Descendre';
    reply('À cheval · Descendre avec H ou le bouton.',false);
   }
   return;
  }
  if(cmd==='take'&&portable.includes(e.kind)&&!e.flight&&(e.owner<0||e.owner===i)&&!this.heldBy(i)){
   e.owner=i;e.carried=true;e.flight=null;e.rest=0;e.speed=0;
   reply(e.kind==='poule'?'La poule bat des ailes dans tes bras.':'Tu prends '+labels[e.kind].toLowerCase()+'.',false);return;
  }
  if(['throw','drop'].includes(cmd)&&e.owner===i&&e.carried){
   const angle=Number.isFinite(yaw)?yaw+Math.PI:actor.root.rotation.y;
   e.owner=-1;e.carried=false;e.order='';e.goal=null;e.thrower=cmd==='throw'?i:null;
   e.p.copy(p).add(new T.Vector3(0,1.25,0));
   const lift=T.MathUtils.clamp(Number.isFinite(pitch)?-pitch:0,-.7,.8);
   const speed=cmd==='drop'?1.5:animals.includes(e.kind)?15:22;
   e.flight=new T.Vector3(Math.sin(angle)*speed,cmd==='drop'?0:4.7+lift*speed,Math.cos(angle)*speed);
   if(e.kind==='poule')g.city.spatial('cluck',e.p);return;
  }
  if(cmd==='feed'||cmd==='pet'){
   if(!['poule','coq','chien','chat','cheval',...vehicles].includes(e.kind))return;
   e.rest=4;e.yaw=Math.atan2(p.x-e.p.x,p.z-e.p.z);
   if(cmd==='feed'&&e.kind==='poule'&&this.quest[i]){g.adventure.fed(e);this.quest[i]=false;reply('Merci ! La fermière a retrouvé sa poule.');}
   else reply(cmd==='feed'?'L’animal vient manger dans ta main.':'L’animal se laisse caresser.',false);
   if(e.kind==='chien'||e.kind==='poule')g.city.spatial(e.kind==='chien'?'bark':'cluck',e.p);return;
  }
  if(cmd==='halt'&&vehicles.includes(e.kind)){e.rest=e.rest>1?0:12;return;}
  if(!(e.kind==='éclaireur'||e.kind==='chien')||!Object.hasOwn(orders,cmd))return;
  if(e.owner>=0&&e.owner!==i){reply('Je suis déjà avec ton partenaire.');return;}
  if(!['base','release'].includes(cmd)&&e.kind==='éclaireur'&&e.owner<0&&this.entities.some(o=>o.kind===e.kind&&o.owner===i)){reply('Un éclaireur t’accompagne déjà.');return;}
  if(cmd==='attack'){
   const aim=g.titans.filter(t=>!t.defeated&&t.role!=='reserve'&&flat(t.pos,p)<48).sort((a,b)=>flat(a.pos,p)-flat(b.pos,p))[0];
   if(!aim){reply('Je ne vois aucun Titan à portée.');return;}e.target=aim.id;
  }
  e.owner=['base','release'].includes(cmd)?-1:i;e.order=cmd;e.route=null;e.rest=0;e.goal=null;
  reply(e.kind==='chien'?'Le chien remue la queue.':replies[cmd],e.kind==='éclaireur');
 }
 move(e,dest,speed,dt,outing=false){
  const g=this.g,delta=dest.clone().sub(e.p),d=Math.hypot(delta.x,delta.z);
  if(d<.32){e.speed=0;return;}
  const room=shelterAt(e.p),to=shelterAt(dest);
  let waypoint=dest;
  if(!outing&&room!==to&&(room||to)){
   const b=room??to,ref=room?dest:e.p,doors=[atDoor(b,-1,7.05),atDoor(b,1,7.05)].sort((a,b)=>flat(ref,a)-flat(ref,b));
   const local=localPoint(b,e.p.x,e.p.z);
   if(room||Math.abs(local.x)>1.3||Math.abs(local.z)>8.25)waypoint=doors[0];
   else waypoint=atDoor(b,doors[0].distanceToSquared(atDoor(b,-1,7.05))<1?-1:1,3.8);
  }
  if(!room&&(!to||waypoint!==dest)&&!outing&&flat(e.p,waypoint)>5){
   const next=g.routes.next(e,waypoint,g.time,vehicles.includes(e.kind)?1.05:.37);
   waypoint=v(next.x,next.z);
  }
  if(!outing&&(room||to)&&flat(e.p,waypoint)<16){
   const b=room??to;
   if(!e.indoor||e.indoor.b!==b||flat(e.indoor.goal,waypoint)>1||g.time>e.indoor.until){
    e.indoor={b,goal:{x:waypoint.x,z:waypoint.z},until:g.time+1.6,path:roomRoute(b,e.p,waypoint)};
   }
   const path=e.indoor.path;while(path.length&&flat(e.p,path[0])<.24)path.shift();
   if(path.length)waypoint=path[0];
  }else e.indoor=null;
  const dx=waypoint.x-e.p.x,dz=waypoint.z-e.p.z,len=Math.hypot(dx,dz);if(len<.02)return;
  const before=e.p.clone(),travel=Math.min(speed*dt,len),steps=Math.ceil(travel/.27)||1;
  for(let k=0;k<steps;k++){
   e.p.x+=dx/len*travel/steps;e.p.z+=dz/len*travel/steps;
   collide(e.p,vehicles.includes(e.kind)?.8:.22,vehicles.includes(e.kind));e.p.y=groundAt(e.p.x,e.p.z,e.p.y+.06);
  }
  const actual=flat(before,e.p);e.speed=actual/Math.max(.001,dt);e.travel+=actual;
  if(actual>.018)e.yaw=Math.atan2(e.p.x-before.x,e.p.z-before.z);
  if(actual<travel*.2){e.routeAt=0;if(outing)e.goal=null;}
 }
 cable(e,goal,dt){
  const d=e.p.distanceTo(goal);if(d>43||d<1.6||!this.clearView(e.p,goal))return false;
  e.cable=goal.clone();const direction=goal.clone().sub(e.p).normalize(),length=Math.min(d,dt*11),steps=Math.ceil(length/.25);
  for(let j=0;j<steps;j++){e.p.addScaledVector(direction,length/steps);collide(e.p,.22);e.p.y=Math.max(e.p.y,groundAt(e.p.x,e.p.z,e.p.y));}
  e.yaw=Math.atan2(direction.x,direction.z);e.speed=9;return true;
 }
 alertScouts(position,titan){
  const squads=this.entities.filter(e=>e.kind==='éclaireur'&&!['wait','base','attack'].includes(e.order)&&flat(e.p,position)<29);
  squads.sort((a,b)=>flat(a.p,position)-flat(b.p,position));
  const scout=squads[0];
  if(scout&&this.g.time>(scout.alertNext??0)){
   scout.alertTarget=titan;scout.alertUntil=this.g.time+7;scout.alertNext=this.g.time+12;
  }
 }
 scout(e,dt){
  const g=this.g;
  if(g.invasion.active){e.intervening=false;if(g.invasion.scout(e,dt))return;}
  const leader=e.owner>=0?this.character(e.owner)?.root.position:null;
  if(!leader&&e.order==='base'){this.move(e,e.home,3.8,dt);if(flat(e.p,e.home)<.6)e.order='';return;}
  // A controlled Titan must have time to move after getting up.
  const available=t=>t&&!t.defeated&&(!g.invasion.active||t.role==='inside'&&(!g.invasion.testing||g.invasion.eaten||t!==g.invasion.cameraTitan&&t.id!==0))&&(!t.stunnedUntil||g.time>=t.stunnedUntil+1.25);
  const nearby=[...g.titanRuntime.titans.near(e.p,e.order==='guard'?18:7)].find(available);
  const t=(e.order==='attack'?g.titans[e.target]:null)??(e.alertUntil>g.time?e.alertTarget:null)??nearby;
  if(available(t)){
   if(g.invasion.active)e.intervening=true;
   const neck=t.pos.clone().add(new T.Vector3(-Math.sin(t.actor.root.rotation.y)*1.1,t.height*.82,-Math.cos(t.actor.root.rotation.y)*1.1));
   if(e.p.distanceTo(neck)<2.1){
    if(g.invasion.active&&!g.invasion.testing&&e.order!=='attack'){
     if(!t.scoutHitAt||g.time-t.scoutHitAt>=7){
      t.scoutHitAt=g.time;titanStagger(t,g.time);g.city.spatial('wire',e.p);
     }
     return;
    }
    if(e.order!=='attack'&&!t.scoutHitAt){t.scoutHitAt=g.time;titanStagger(t,g.time);g.city.spatial('wire',e.p);return;}
    if(e.order!=='attack'&&g.time-t.scoutHitAt<1.45)return;
    if(g.defeatTitan(t)&&g.invasion.soloRound)g.toast('Éclaireur · Titan éliminé',2);
    e.order=leader?'guard':'';g.city.spatial('wire',e.p);return;}
   if(this.cable(e,neck,dt))return;
   this.move(e,t.pos,4.7,dt);return;
  }
  if(leader&&e.order!=='wait'){
   if(Math.abs(leader.y-e.p.y)>3.2&&this.cable(e,leader,dt))return;
   if(flat(e.p,leader)>1.65){this.move(e,leader,flat(e.p,leader)>7?6:3.7,dt);return;}
  }
  if(!leader&&!['base','wait'].includes(e.order)){this.wander(e,dt,1.25);return;}
  e.speed=0;
 }
 wander(e,dt,speed){
  const t=this.g.time;
  if(e.home.y>terrain(e.home.x,e.home.z)+3&&e.p.y>terrain(e.p.x,e.p.z)+3){
   // Roof cats and sentries keep their footing on the ridge or parapet.
   const dir=e.kind==='chat'?1.1:4.7;
   e.p.x=e.home.x+Math.sin(t*.22+e.id)*dir;e.p.y=groundAt(e.p.x,e.p.z,e.home.y+.4);e.speed=.38;return;
  }
  if(!e.goal||flat(e.p,e.goal)<.45||t>e.goalUntil){
   const phase=Math.floor(t/3)+e.id,a=random(phase*13)*6.28;
   e.goal=v(e.home.x+Math.sin(a)*3.2,e.home.z+Math.cos(a)*3.2);
   e.goalUntil=t+3+random(phase)*5;e.rest=random(phase+9)*2;
  }
  this.move(e,e.goal,speed,dt,true);
 }
 updateEntity(e,dt){
  const g=this.g;e.cable=null;
  if(g.time<(e.chatUntil??0)&&!e.flight){e.speed=0;return;}
  if(e.flight){
   const steps=Math.max(1,Math.ceil(dt/.025)),slice=dt/steps;
   for(let j=0;j<steps;j++){
    const prior=e.p.clone();
    e.flight.y-=9.8*slice;e.p.addScaledVector(e.flight,slice);
    if(e.thrower!=null){
     const delta=e.p.clone().sub(prior),travel=delta.length();
     if(travel>.001){
      const ray=this.projectileRay;
      ray.set(prior,delta.divideScalar(travel));ray.far=travel;ray.near=0;
      const hit=projectileContact(ray,g.world.candidates(ray),g.titanRuntime.titans.near(prior,8));
      if(hit){
       e.p.copy(hit.point);
       const target=e.thrower===0?g.humanTarget:g.rivalTarget;
       const controlled=g.duel.active&&g.duel.mode==='hunt'?g.duel.t:null;
       if(hit.titan&&hit.titan!==controlled&&target&&(!g.invasion.balancedSolo||g.titanRuntime.valid(target,hit.titan))){
        if(hit.titan.resident)g.city.release(hit.titan.resident,false);
        if(provokeTitan(hit.titan,target,g.time)&&e.thrower===this.index)g.toast('Le Titan t’a repéré !',2.2);
       }
       e.thrower=null;e.flight.set(0,-1,0);
      }
     }
    }
    const before=e.p.clone();
    collide(e.p,.18);
    if(before.distanceToSquared(e.p)>.001){e.thrower=null;e.flight.x=e.flight.z=0;}
    const floor=groundAt(e.p.x,e.p.z,prior.y+.05);
    if(e.p.y<=floor){e.p.y=floor;e.flight=null;e.thrower=null;e.home.copy(e.p);e.rest=1;break;}
   }
   return;
  }
  if(e.owner>=0&&e.carried){
   const actor=this.character(e.owner);
   if(actor){const yaw=actor.root.rotation.y;e.yaw=yaw;e.p.copy(actor.root.position).add(new T.Vector3(Math.sin(yaw)*.48,1.08,Math.cos(yaw)*.48));}
   return;
  }
  if(e.kind==='cheval'){
   if(e.owner>=0&&e.owner===this.index)return;
   if(e.owner>=0){
    const rider=this.character(e.owner);
    if(rider){
     const x=e.p.x,z=e.p.z;
     e.p.copy(rider.root.position);e.p.y-=SADDLE_OFFSET;
     const move=flat({x,z},e.p);
     const speed=Math.min(32,move/Math.max(.001,dt));
     e.speed+=(speed-e.speed)*Math.min(1,dt*10);e.travel+=move;e.yaw=rider.root.rotation.y;
    }
    return;
   }
   if(e.stabled){e.speed=0;return;}
  }
  if(e.kind==='éclaireur'){if(!g.diagnostics.running)this.scout(e,dt);
   if(!e.cable){e.fall=(e.fall||0)+9.8*dt;const y=groundAt(e.p.x,e.p.z,e.p.y+.04);e.p.y=Math.max(y,e.p.y-e.fall*dt);if(e.p.y<=y+.02)e.fall=0;}else e.fall=0;
   return;
  }
  if(e.kind==='oiseau'){const angle=g.time*.27+e.id;e.p.set(e.home.x+Math.cos(angle)*8,e.home.y+Math.sin(angle*2)*1.3,e.home.z+Math.sin(angle)*8);e.yaw=-angle;e.speed=3;return;}
  const t=g.titans.find(t=>!t.defeated&&t.role!=='reserve'&&flat(t.pos,e.p)<10&&Math.abs(t.pos.y-e.p.y)<4);
  if(t&&(!portable.includes(e.kind)||animals.includes(e.kind))&&!vehicles.includes(e.kind)){
   const away=e.p.clone().sub(t.pos).setY(0).normalize().multiplyScalar(5).add(e.p);
   this.move(e,away,3.7,dt,true);return;
  }
  if(t&&portable.includes(e.kind)&&!animals.includes(e.kind)&&flat(t.pos,e.p)<1.9&&!e.rest){
   e.flight=e.p.clone().sub(t.pos).setY(0).normalize().multiplyScalar(2.5);e.flight.y=2;return;
  }
  if(e.rest>0){e.rest-=dt;e.speed=0;return;}
  if(vehicles.includes(e.kind)){
   const target=e.routeStops[e.stop];if(flat(e.p,target)<1.1){e.stop=(e.stop+1)%e.routeStops.length;if(e.stop%8===0)e.rest=2.2;}
   const person=g.player.root.position;if(flat(person,e.p)<1.9){e.speed=0;return;}
   this.move(e,e.routeStops[e.stop],e.kind==='charrue'?.74:1.55,dt);return;
  }
  if(e.kind==='chien'&&e.owner<0&&e.id%2===0){const person=g.city.people[e.id%g.city.people.length];
   if(person&&!person.dead&&flat(person.p,e.home)<26&&flat(e.p,person.p)>1.65){this.move(e,person.p,2.3,dt);return;}}
  if(e.kind==='chien'&&e.owner>=0){const leader=this.character(e.owner)?.root.position;if(leader&&flat(leader,e.p)>1.7)this.move(e,leader,4.1,dt);else e.speed=0;return;}
  if(['chat','coq','poule','chien','cheval'].includes(e.kind))this.wander(e,dt,e.kind==='cheval'?.63:.87);
 }
 collideProps(p,r=.36){
  for(const e of this.entities){
   if(e.flight||e.owner>=0||Math.abs(e.p.y-p.y)>1.35||Math.abs(e.p.x-p.x)>5||Math.abs(e.p.z-p.z)>5)continue;
   const cart=vehicles.includes(e.kind);
   if(!cart&&!['tonneau','caisse','chaise','cheval'].includes(e.kind))continue;
   const dx=p.x-e.p.x,dz=p.z-e.p.z,c=Math.cos(e.yaw),s=Math.sin(e.yaw),q={x:c*dx-s*dz,z:s*dx+c*dz};
   if(cart)resolveRect(q,{x:0,z:-2.1,w:1.75,d:2.6},r);
   resolveRect(q,{x:0,z:0,w:cart||e.kind==='cheval'?.63:.53,d:cart||e.kind==='cheval'?1.5:.53},r);
   p.x=e.p.x+c*q.x+s*q.z;p.z=e.p.z-s*q.x+c*q.z;
  }
 }
 tick(dt,simulate){
  const g=this.g,view=g.camera.position,rival=g.duel?.active&&g.duel.mode==='race'?g.duel.race.other?.root.position:g.duel?.t?.pos;
  if(simulate)for(const e of this.entities){
   e.debt+=dt;const near=flat(view,e.p)<55||rival&&flat(rival,e.p)<55;
   if(e.debt<(near||e.owner>=0||e.flight?.y?0:.85))continue;
   this.updateEntity(e,Math.min(e.debt,1));e.debt=0;
  }
  this.models.draw(this.entities,view,g.time);let lines=0;const points=this.wire.geometry.attributes.position;
  for(const e of this.entities.filter(e=>e.cable&&flat(view,e.p)<65)){if(lines>=24)break;points.setXYZ(lines*2,e.p.x,e.p.y+1,e.p.z);points.setXYZ(lines*2+1,e.cable.x,e.cable.y,e.cable.z);lines++;}
  points.needsUpdate=true;this.wire.visible=!!lines;this.wire.geometry.setDrawRange(0,lines*2);
  if(g.state==='playing'&&g.time>=this.nextHud){
   this.nextHud=g.time+.24;
   const p=g.player.root.position,horse=this.mounted??this.nearbyHorse(p);
   this.mountButton.hidden=!horse;
   if(horse)this.mountButton.textContent=this.mounted?'Descendre':'Monter à cheval';
   const held=this.heldBy(this.index);
   this.dropButton.hidden=!held;
   const first=held?null:this.itemsFor(p)[0];this.ui.hidden=!held&&!first;this.ui.textContent=held?('Lancer '+(held.kind==='poule'?'la poule':labels[held.kind].toLowerCase())):(first?.title??'');
   if(!held&&!first)this.sheet.hidden=true;
  }
  this.dialogue.update();
  if(g.state==='playing'&&!this.dialogue.person&&g.time>this.lastSpeech+18){
   const listener=g.player.root.position,neighbour=g.city.people.find(n=>!n.dead&&!n.held&&flat(n.p,listener)<6&&this.clearView(listener,n.p));
   if(neighbour){
    const threat=g.titans.some(t=>!t.defeated&&t.role!=='reserve'&&flat(t.pos,listener)<23);
    if(threat||neighbour.activity===2){this.lastSpeech=g.time;
     this.say(threat?'Vite, à l’abri ! Un Titan arrive dans notre rue !':['Le repas est servi.','Le pain sort du four !','Approche, regarde mes marchandises.','À toi de me trouver !','Bonjour, voyageuse.','Encore un coup de marteau…','Je livre ces caisses aux halles.','Ce livre raconte la construction du rempart.','Un peu de calme…','La relève arrive par la porte nord.','Nous faisons le tour du quartier.','Doucement, les poules !'][neighbour.job]);}
   }
  }
  if(g.time>this.nextSound){
   this.nextSound=g.time+2.6;const near=this.entities.filter(e=>flat(e.p,view)<21);
   const e=near[Math.floor(g.time)%Math.max(1,near.length)];const sound=e&&({poule:'cluck',coq:'cluck',chien:'bark',oiseau:'bird',cheval:'hoof',charrette:'wheel',chariot:'wheel',charrue:'hoof'})[e.kind];
   if(view.y>38)g.sound.noiseHit(.07,.82,550);else if(sound)g.city.spatial(sound,e.p,false);
   else if(districtAt(view.x,view.z)==='Les Tanneries')g.city.spatial('hammer',view,false);
  }
 }
 packet(){return this.entities.map(e=>[Math.round(e.p.x*10),Math.round(e.p.y*10),Math.round(e.p.z*10),Math.round(e.yaw*100),e.owner,Math.round(e.speed*10),e.flight?1:e.carried?2:0,Math.round(e.travel*5),Math.round(e.rest),...(e.cable?e.cable.toArray().map(n=>Math.round(n*10)):[])]);}
 apply(data){if(!Array.isArray(data)||data.length!==this.entities.length)return;
  data.forEach((v,i)=>{if((v.length!==9&&v.length!==12)||!v.every(Number.isFinite))return;const e=this.entities[i];
   if(e.kind==='cheval'&&e.owner>=0&&e.owner===this.index&&v[4]===this.index)return;
   const wasMounted=e.kind==='cheval'&&e.owner>=0&&e.owner===this.index;
   e.p.set(v[0]/10,v[1]/10,v[2]/10);e.yaw=v[3]/100;e.owner=v[4];e.speed=v[5]/10;e.flight=v[6]===1||null;e.carried=v[6]===2;e.travel=v[7]/5;e.rest=v[8];e.cable=v.length===12?new T.Vector3(v[9]/10,v[10]/10,v[11]/10):null;
   if(wasMounted&&e.owner<0&&this.g.state==='playing'){
    if(!dismountHorse(this.g,this.g.player,e)){this.g.onGround=false;this.g.velocity=0;}
   }else if(e.kind==='cheval'&&e.owner>=0&&e.owner===this.index&&this.g.state==='playing'){
    this.g.player.root.position.copy(e.p);this.g.player.root.position.y=seatY(e);
    this.g.yaw=e.yaw+Math.PI;this.g.pitch=.10;
    this.g.velocity=0;this.g.airDrift.set(0,0,0);
   }
  });
 }
}

import {lotPoint,terrain} from './city-plan.js';
import {collide,shelterAt} from './world.js';
import {distance,resetBehavior} from './titan-behavior.js';
import {profileLabels} from './graphics.js';

const labels={explore:'Exploration',observe:'Observation',search:'Recherche',pursue:'Poursuite',attack:'Attaque',
 inspect:'Inspection','search-shelter':'Recherche au refuge',controlled:'Contrôlé par un joueur',obstacle:'Obstacle','react-hit':'Étourdiment',return:'Retour'};

export class TitanDiagnostics {
 constructor(game){
  this.game=game;this.enabled=new URLSearchParams(location.search).get('diagnostics')==='1';this.running=false;
  if(!this.enabled)return;
  this.panel=document.createElement('aside');this.panel.id='titan-diagnostics';this.panel.hidden=true;
  this.button=document.createElement('button');this.button.type='button';this.button.textContent='Tester une poursuite';
  this.button.onclick=()=>this.start();
  this.invasionButton=document.createElement('button');this.invasionButton.type='button';
  this.invasionButton.textContent='Tester l’invasion';
  this.invasionButton.onclick=()=>game.start(game.selected,0,'breach-test');
  this.summary=document.createElement('pre');this.summary.id='titan-telemetry';
  this.panel.append(this.invasionButton,this.button,this.summary);document.body.append(this.panel);this.reset();
 }
 reset(){
  this.running=false;this.resident=null;this.stage='';this.result='';this.next=0;this.fled=false;this.entered=false;this.history=new Set();
 }
 start(){
  const g=this.game;
  if(g.duel.active||g.state!=='playing')return;
  g.start(g.selected,0,'patrol-test');
  this.running=true;this.titanId=0;this.stage='street';this.started=g.time;
  const t=g.titans[0],n=g.city.people[0];this.resident=n;
  this.place(t.pos,0,49);this.place(n.p,0,56.6);n.mode='walk';
  n.workNext=Infinity;n.refugeAt=Infinity;n.escapeGoal=null;
  t.actor.root.rotation.y=0;t.path=[t.pos.clone()];resetBehavior(t,{});
  this.place(g.player.root.position,4.4,57.4);g.pitch=.12;this.look(t);g.updateCamera(.016,true);
  g.titanRuntime.reindexAt=0;
 }
 place(p,x,z){p.set(x,terrain(x,z),z);return p;}
 step(){
  if(!this.running)return;
  const g=this.game,t=g.titans[this.titanId];
  this.look(t);this.history.add(t.behavior.state);
  this.fled||=this.resident.mode==='flee';
  if(this.stage==='house')this.entered||=shelterAt(this.resident.p)===this.house;
  if(this.stage==='street'&&this.resident.dead){
   this.stage='transition';this.stageAt=g.time+1.3;
  }
  if(this.stage==='transition'&&g.time>this.stageAt)this.shelter(t);
  if(this.stage==='house'&&this.house.damage>=1&&this.history.has('search-shelter')){
   this.stage='complete';this.result='Poursuite, saisie et dégâts observés';
  }
  if(this.stage!=='complete'&&g.time-this.started>35){
   this.result='Le scénario a dépassé 35 secondes';this.stage='timeout';
  }
 }
 look(t){
  const g=this.game,p=g.player.root.position,n=this.resident;
  const x=(t.pos.x+n.p.x)/2,z=(t.pos.z+n.p.z)/2;
  g.yaw=Math.atan2(p.x-x,p.z-z);
 }
 shelter(t){
  const g=this.game,env=g.titanRuntime,probe=t.pos.clone(),here=t.pos.clone(),options=[];
  for(const house of g.world.nearbyBuildings(0,49)){
   if(!env.damageable(house)||!house.walls)continue;
   for(const side of [-1,1]){
    const [spawn,outside,door,inside]=[15.5,9.3,6.35,2.4].map(z=>lotPoint(house,0,side*z));
    this.place(probe,spawn.x,spawn.z);here.copy(probe);collide(probe,t.radius,true);
    if(distance(probe,here)>.05||!g.routes.clear(here,door,.18))continue;
    options.push({house,side,spawn,outside,door,inside});
   }
  }
  const fixture=options.sort((a,b)=>distance(a.spawn,{x:0,z:49})-distance(b.spawn,{x:0,z:49}))[0];
  if(!fixture){this.stage='timeout';this.result='Aucun refuge accessible à proximité';return;}
  const {house,spawn,outside,door,inside,side}=fixture;
  const n=g.city.people[1];
  this.resident=n;this.house=house;this.stage='house';
  this.place(t.pos,spawn.x,spawn.z);this.place(n.p,outside.x,outside.z);n.mode='flee';n.workNext=Infinity;
  n.refuge={house,side,door:this.place(n.p.clone(),door.x,door.z),inside:this.place(n.p.clone(),inside.x,inside.z),entering:false};
  t.pos.y=terrain(t.pos.x,t.pos.z);t.actor.root.rotation.y=Math.atan2(door.x-spawn.x,door.z-spawn.z);
  t.path=[t.pos.clone()];t.route=null;resetBehavior(t,{});
  // Place the observer to the side of the approach, with both the doorway and the Titan in view.
  const dx=door.x-spawn.x,dz=door.z-spawn.z,d=Math.hypot(dx,dz);
  this.place(g.player.root.position,(spawn.x+door.x)/2+dz/d*9,(spawn.z+door.z)/2-dx/d*9);
  collide(g.player.root.position,.36);
  g.yaw=Math.atan2(g.player.root.position.x-door.x,g.player.root.position.z-door.z);
  g.pitch=.1;g.updateCamera(.016,true);env.reindexAt=0;
 }
 draw(){
  if(!this.enabled)return;
  const g=this.game,active=['playing','titan','capture'].includes(g.state);
  this.panel.hidden=!active;this.panel.classList.toggle('breach-telemetry',g.invasion.active);this.button.hidden=g.duel.active||g.state!=='playing';
  this.invasionButton.hidden=this.button.hidden;
  if(!active||g.time<this.next)return;
  this.next=g.time+.25;
  const alive=g.titans.filter(t=>!t.defeated),residents=g.city.people.filter(n=>!n.dead);
  const fleeing=residents.filter(n=>n.mode==='flee'&&!n.held).length;
  const sheltered=residents.filter(n=>!n.held&&shelterAt(n.p)).length;
  const damaged=g.world.buildings.filter(b=>b.damage>0).length;
  const {triangles,calls}=g.renderer.info.render;
  const invasion=g.invasion,held=residents.filter(n=>n.held).length;
  const scouts=invasion.active?g.life.entities.filter(e=>e.intervening).length:0;
  const {textures}=g.renderer.info.memory;
  const {width,height}=g.renderer.domElement;
  const ratio=g.renderer.getPixelRatio().toFixed(2),profile=profileLabels[g.graphics.id];
  const lines=alive.map(t=>{
   const b=t.behavior,target=b.target;
   return `Titan ${t.id+1} · ${t.resident?'Capture':invasion.active&&t.role==='entrant'?'Vers la brèche':labels[b.state]??b.state} · ${target?`${target.kind==='citizen'?'PNJ':'Joueur'} ${target.id+1}`:'—'}`;
  });
  this.summary.textContent=[`${profile} · ${width} × ${height} · ×${ratio}`,
   `${g.fps.toFixed(0)} i/s · ${triangles} triangles · ${calls} appels · ${textures} textures`,
   `${alive.length} Titans · ${residents.length} PNJ vivants · ${fleeing} en fuite · ${sheltered} réfugiés`,
   `${g.titanRuntime.attacks} attaques · ${g.titanRuntime.grabs} saisies · ${damaged} bâtiments touchés`,
   `Brèche ${invasion.active?'ouverte':'fermée'} · ${held} capturés · ${invasion.active?invasion.eaten:0} mangés · ${scouts} soldats en intervention`,
   invasion.active?`${invasion.entered} entrés · ${invasion.saved} sauvés · ${invasion.witnesses} réactions de témoins · ${invasion.escorted} escortes · ${invasion.blocked} blocages`:'',
   this.result||({street:'Scène de rue',transition:'Vers le refuge',house:'Scène du refuge'}[this.stage]??''),...(invasion.active?[]:lines)].filter(Boolean).join('\n');
  Object.assign(this.panel.dataset,{stage:this.stage,states:[...this.history].join(','),attacks:g.titanRuntime.attacks,
   grabs:g.titanRuntime.grabs,damaged,fixtureFled:this.fled,fixtureSheltered:this.entered,fleeing,sheltered,living:alive.length,visibility:this.result,profile,width,height,ratio,textures,triangles,drawCalls:calls,fps:g.fps.toFixed(1),held,eaten:invasion.active?invasion.eaten:0,scouts,
   breach:invasion.active?'open':'closed',entered:invasion.active?invasion.entered:0,saved:invasion.active?invasion.saved:0,
   escorts:invasion.active?invasion.escorted:0,witnesses:invasion.active?invasion.witnesses:0,observing:invasion.active&&invasion.observe});
 }
}

import * as T from '../vendor/three.module.js';
import {STABLE,lotPoint,terrain} from './city-plan.js';
import {collide,shelterAt} from './world.js';
import {CAPACITY} from './supplies.js';
import {ITEMS,QuestLog} from './city-quests.js';
import {projectileContact} from './traversal.js';
import {titanStagger} from './titan-behavior.js';

const $=id=>document.getElementById(id);
const roles={
 baker:{name:'Agnès',job:1,goods:{bread:2,water:2},x:-3.3,z:43},
 farmer:{name:'Robin',job:11,goods:{bread:2},x:4.7,z:45},
 guard:{name:'Maud',job:9,goods:{coat:7},x:-3.8,z:33},
 smith:{name:'Étienne',job:5,goods:{gas:4,sling:4},x:4.25,z:31},
 medic:{name:'Ysabeau',job:4,goods:{remedy:4},x:-4.7,z:23},
};
const shortLines={
 baker:'Les miches dorées sont pour le marché. Celles qui craquent un peu sont les meilleures.',
 farmer:'Au lever du jour, on entend les poules depuis la poterne.',
 guard:'Quand la cloche sonne, les portes du refuge ouvrent. Ne reste pas sur la grande rue.',
 smith:'Le grappin est solide tant qu’on respecte la pression du réservoir.',
 medic:'Le baume calme les contusions. Reprends ton souffle avant de repartir.',
};
const desk=new T.Vector3(),probe=new T.Vector3();
const mat=(color,metalness=0)=>new T.MeshStandardMaterial({color,roughness:.72,metalness});
const wood=mat(0x614532),iron=mat(0x8c7954,.51),paper=mat(0xccb27c);
const amber=new T.MeshStandardMaterial({color:0xffc267,emissive:0xffa53a,emissiveIntensity:1.75,roughness:.45});
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(x,z)=>new T.Vector3(x,terrain(x,z),z);
function mesh(group,geometry,material,x,y,z){
 const m=new T.Mesh(geometry,material);m.position.set(x,y,z);group.add(m);return m;
}
function box(group,material,x,y,z,w,h,d){
 return mesh(group,new T.BoxGeometry(w,h,d),material,x,y,z);
}

export class Adventure{
 constructor(game){
  this.g=game;this.group=new T.Group();game.scene.add(this.group);
  this.hud=$('adventure-tools');this.context=$('world-action');this.panel=$('adventure-panel');
  this.content=$('adventure-content');this.title=$('adventure-title');this.hp=$('health-value');
  this.context.onclick=()=>this.interact();
  $('journal-open').onclick=()=>this.renderJournal();
  $('adventure-close').onclick=()=>this.close();
  this.panel.onclick=e=>{if(e.target===this.panel)this.close();};
  this.ray=new T.Raycaster();
  this.stone=new T.Mesh(new T.IcosahedronGeometry(.073,1),mat(0x706555));
  this.stone.visible=false;game.scene.add(this.stone);
  this.flight=null;
 }
 reset(){
  this.active=this.g.invasion.balancedSolo;
  this.maxHealth=Number.isFinite(this.g.settings.maxHealth)?Math.max(1,this.g.settings.maxHealth):100;
  this.health=this.maxHealth;this.armour=false;this.coins=4;this.inv={bread:1,water:1};
  this.log=new QuestLog();this.fixtures=[];this.stance=null;this.npcs={};this.nextHud=0;this.nextHit=0;this.selected=null;
  this.close();this.slingAt=0;this.flight=null;this.stone.visible=false;
  for(const house of this.g.world.buildings){house.adventureRefuge=false;house.manualDoors=null;}
  this.hud.hidden=!this.active;this.group.visible=this.active;
  for(const old of this.group.children.slice()){
   old.traverse(obj=>{if(obj.isMesh)obj.geometry.dispose();});this.group.remove(old);
  }
  if(!this.active)return;
  this.updateHealth();
  const g=this.g,houses=g.world.buildings;
  for(const [role,data] of Object.entries(roles)){
   const n=g.city.people.filter(n=>!n.adventureRole&&n.group!=='enfant').sort((a,b)=>flat(a.p,data)-flat(b.p,data))[0];
   n.name=data.name;n.job=data.job;n.adventureRole=role;n.regard=0;
   n.post=this.freePoint(data.x,data.z);n.p.copy(n.post);n.mode='hide';n.yaw=g.yaw+Math.PI;
   this.npcs[role]=n;
  }
  const spawn=g.player.root.position;
  const options=[];
  for(const h of houses.filter(h=>flat(h,spawn)<44&&h.kind!==5)){
   for(const side of [-1,1]){
    const coordinates=lotPoint(h,0,side*2.7),destination=new T.Vector3(coordinates.x,h.base,coordinates.z);
    const exterior=lotPoint(h,0,side*6.9),door=point(exterior.x,exterior.z);
    if(shelterAt(destination)!==h)continue;
    const valid=Array.from({length:15},(_,i)=>{
     const p=door.clone().lerp(destination,i/14);probe.copy(p);collide(probe,.28);
     return flat(probe,p)<.055;
    }).every(Boolean);
    if(valid)options.push({house:h,door,destination,side});
   }
  }
  this.refuge=options.sort((a,b)=>flat(a.door,{x:2,z:23})-flat(b.door,{x:2,z:23}))[0];
  const crate=this.fixture('grain','Sac de grain',5.9,37.6,'grain');
  mesh(crate.view,new T.SphereGeometry(.24,12,8),paper,0,.24,0).scale.set(.8,1.15,.84);
  const spring=this.fixture('spring','Ressort de forge',STABLE.x-6,STABLE.z+1,'spring');
  const spiral=new T.CatmullRomCurve3(Array.from({length:27},(_,i)=>new T.Vector3(i*.014-.167,.13+Math.sin(i*.72)*.084,Math.cos(i*.72)*.083)));
  mesh(spring.view,new T.TubeGeometry(spiral,26,.016,5,false),iron,0,0,0);
  const chest=this.fixture('chest','Coffre de la ruelle',6.9,24.5,'chest');
  this.container(chest,wood,.62,.34,.43);
  const cabinet=this.fixture('cabinet','Armoire de secours',-5.8,25.9,'cabinet');
  this.container(cabinet,wood,.61,.88,.36);
  const drawer=this.fixture('drawer','Tiroir de l’étal',4.4,36,'drawer');
  this.container(drawer,wood,.56,.27,.39);
  const provisions=this.fixture('provisions','Panier de provisions',-4.9,37.6,'provisions');
  mesh(provisions.view,new T.CylinderGeometry(.28,.2,.29,10),wood,0,.15,0);
  for(const x of [-.12,.08])mesh(provisions.view,new T.SphereGeometry(.10,10,8),paper,x,.31,0);
  const lantern=this.fixture('lantern','Lanterne du marché',-5.0,41,'lantern');
  box(lantern.view,wood,0,.19,0,.39,.39,.39);
  lantern.glow=mesh(lantern.view,new T.CylinderGeometry(.094,.10,.22,6),amber,0,.50,0);
  mesh(lantern.view,new T.ConeGeometry(.15,.16,6),iron,0,.68,0);
  const bench=this.fixture('bench','Banc du marché',-5.3,36,'bench');
  box(bench.view,wood,0,.42,0,1.4,.11,.44);
  for(const x of [-.51,.51])box(bench.view,iron,x,.20,0,.085,.38,.35);
  const note=this.fixture('notice','Avis de la garde',4.6,40,'notice');
  box(note.view,wood,0,.62,0,.10,1.25,.12);
  box(note.view,wood,0,1.10,0,.80,.52,.11);
  box(note.view,paper,0,1.10,.065,.63,.40,.015);
  if(this.refuge){
   const {door,house}=this.refuge;
   const bell=this.fixture('bell','Cloche du refuge',door.x+1.6,door.z,'bell');
   box(bell.view,wood,-.30,.98,0,.12,1.96,.12);
   box(bell.view,wood,-.13,1.89,0,.46,.12,.12);
   bell.swing=new T.Group();bell.swing.position.y=1.81;bell.view.add(bell.swing);
   const form=[[.15,-.38],[.31,-.34],[.24,-.26],[.18,-.045],[.07,0]];
   mesh(bell.swing,new T.LatheGeometry(form.map(([r,y])=>new T.Vector2(r,y)),19),iron,0,0,0);
   mesh(bell.swing,new T.SphereGeometry(.056,8,6),iron,0,-.40,0);
   house.adventureRefuge=true;
  }
 }
 freePoint(x,z){
  const base=point(x,z);
  for(let i=0;i<20;i++){
   const radius=i*.24,where=point(x+Math.cos(i*2.4)*radius,z+Math.sin(i*2.4)*radius);
   probe.copy(where);collide(probe,.4);
   if(flat(probe,where)<.035&&!shelterAt(where))return where;
  }
  collide(base,.4);return base;
 }
 fixture(id,title,x,z,kind){
  const p=this.freePoint(x,z),view=new T.Group();view.position.copy(p);this.group.add(view);
  const fixture={id,title,p,view,kind,open:false,last:0};this.fixtures.push(fixture);return fixture;
 }
 container(f,material,w,h,d){
  box(f.view,material,0,h*.5,0,w,h,d);
  f.hinge=new T.Group();f.view.add(f.hinge);
  if(f.kind==='drawer'){
   f.hinge.position.set(0,h*.53,d*.5);
   box(f.hinge,material,0,0,.015,w+.029,h*.73,.058);
   box(f.hinge,iron,0,0,.065,.09,.04,.05);
  }else if(f.kind==='chest'){
   f.hinge.position.set(0,h,-d*.5);
   box(f.hinge,material,0,.015,d/2,w+.044,.071,d+.05);
   box(f.hinge,iron,0,.012,d+.018,.081,.093,.028);
  }else{
   f.hinge.position.set(-w*.5,h*.5,d*.5);
   box(f.hinge,material,w*.5,0,.025,w,h,.064);
   box(f.hinge,iron,w*.85,0,.073,.047,.11,.036);
  }
 }
 close(){this.panel.hidden=true;this.stance=null;}
 panelWith(title){
  this.title.textContent=title;this.content.replaceChildren();this.panel.hidden=false;
 }
 paragraph(text){
  const p=document.createElement('p');p.textContent=text;this.content.append(p);
 }
 button(label,fn){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;this.content.append(b);return b;
 }
 gives(item,quantity=1){this.inv[item]=(this.inv[item]??0)+quantity;}
 consumes(item){if(!this.inv[item])return false;this.inv[item]--;return true;}
 updateHealth(){this.hp.textContent=Math.ceil(this.health)+' / '+this.maxHealth+' PV';}
 notice(msg){this.g.toast(msg,3);}
 renderJournal(){
  if(!this.active||this.g.state!=='playing')return;
  this.stance='journal';this.panelWith('Sac et carnet');
  this.paragraph(Math.ceil(this.health)+' / '+this.maxHealth+' PV · '+this.coins+' pièces'+(this.armour?' · Plastron équipé':''));
  for(const [id,count] of Object.entries(this.inv)){
   if(!count)continue;
   const item=ITEMS[id];
   if(!item.use){this.paragraph(item.name+' × '+count);continue;}
   this.button(item.name+' × '+count+' · '+item.use,()=>this.use(id));
  }
  const heading=document.createElement('h3');heading.textContent='Missions du marché';this.content.append(heading);
  for(const q of this.log.contracts){
   const step=this.log.get(q);
   if(q.after&&!this.g.invasion.breachOpen)continue;
   this.paragraph(q.title+' · '+(step===q.steps.length?'Terminée':q.tasks[step]));
  }
 }
 use(id){
  const g=this.g;
  if(!this.inv[id]||g.state!=='playing')return;
  if(id==='coat'){
   this.armour=!this.armour;this.notice(this.armour?'Tu enfiles le plastron.':'Tu ranges le plastron.');
  }else if(id==='gas'){
   if(!g.supplies.equipped||g.supplies.gas===CAPACITY){this.notice('Il faut un harnais et de la place dans le réservoir.');return;}
   this.consumes(id);g.supplies.gas=CAPACITY;g.supplies.recharged=true;g.supplyHud();
  }else if(id==='book'){
   this.panelWith('Registre des remparts');
   this.paragraph('Quand la porte nord tombe, la garde ouvre le refuge du marché. Suis la cloche. Entre par la petite porte, de plain-pied.');
   this.button('Retour au carnet',()=>this.renderJournal());return;
  }else if(id==='sling'){
   this.close();this.sling();return;
  }else{
   if(this.health>=this.maxHealth){this.notice('Tes points de vie sont déjà au maximum.');return;}
   this.consumes(id);this.health=Math.min(this.maxHealth,this.health+({bread:12,water:6,remedy:38}[id]??0));this.updateHealth();
   this.g.gesture();
   this.notice(id==='remedy'?'Tu appliques le baume.':id==='water'?'Tu bois une gorgée.':'Tu manges le pain.');
  }
  this.renderJournal();
 }
 sling(){
  const g=this.g;
  if(g.life.mounted||g.grappling||!g.onGround){this.notice('Il faut avoir les pieds au sol pour viser.');return;}
  if(g.time<(this.slingAt??0)){this.notice('Tu recharges la fronde.');return;}
  this.slingAt=g.time+2.2;
  const origin=g.player.root.position.clone().add(new T.Vector3(0,1.41,0));
  const direction=g.camera.getWorldDirection(new T.Vector3());
  this.stone.position.copy(origin);
  this.stone.visible=true;
  this.flight={time:0,velocity:direction.multiplyScalar(32)};
  g.gesture();
  g.sound.noiseHit(.11,.12,1650);
 }
 damage(amount,titan){
  if(!this.active)return true;
  if(this.g.time<this.nextHit)return false;
  this.nextHit=this.g.time+2.6;
  this.health=Math.max(0,this.health-Math.ceil(amount*(this.armour?.68:1)));this.updateHealth();
  if(!this.health){this.close();return true;}
  const g=this.g,p=g.player.root.position;
  g.releaseCable();g.life.releaseMount();g.velocity=4;g.onGround=false;g.cameraShake=.35;
  g.airDrift.copy(p).sub(titan.pos).setY(0).normalize().multiplyScalar(8);
  g.sound.noiseHit(.22,.38,120);this.notice('Coup reçu · '+Math.ceil(this.health)+' PV');
  return false;
 }
 handle(event){
  const g=this.g,time=g.invasion.breachOpen?Math.max(120,g.elapsed):Math.min(119.99,g.elapsed);
  return this.log.available(event,time);
 }
 advance(q,event,n){
  const was=this.log.get(q),final=was===q.steps.length-1;
  if(final&&q.item&&!this.inv[q.item]){this.notice('Il te reste à récupérer '+ITEMS[q.item].name.toLowerCase()+'.');return;}
  const result=this.log.advance(q,event);
  if(!result)return;
  if(!was&&q.item==='letter')this.gives(q.item);
  if(!was&&q.id==='hen')this.g.life.quest[0]=true;
  if(!was&&q.id==='escort'&&n)n.adventureFollowing=true;
  if(result.complete){
   if(q.item)this.consumes(q.item);
   if(q.reward)this.gives(q.reward);
   if(n)n.regard+=2;this.coins+=q.coins;
  }
  if(n)this.g.life.dialogue.open(n,['Je viens pour '+q.title.toLocaleLowerCase('fr-FR')+'.',result.complete?q.done:q.offer]);
  else this.notice(result.complete?q.done:q.tasks[result.next]);
 }
 person(n){
  const role=n?.adventureRole;
  if(!this.active||!role||n.dead||n.held)return false;
  this.panelWith(n.name);
  this.paragraph(shortLines[role]);
  const event='talk:'+role;
  for(const q of this.handle(event))this.button(q.title,()=>{this.close();this.advance(q,event,n);});
  this.button('Saluer',()=>this.social(n,1,'Bonne route. On se reverra au marché.'));
  this.button('Questionner',()=>this.social(n,0,shortLines[role]));
  this.button('Rassurer',()=>{
   n.alertUntil=Math.min(n.alertUntil??0,this.g.time+.6);
   this.social(n,1,'Je vais respirer un instant. Si ça se rapproche, je prends la rue du refuge.');
  });
  this.button('Remercier',()=>this.social(n,1,'Ça me touche. Prends soin de toi.'));
  this.button('Plaisanter',()=>this.social(n,this.g.invasion.breachOpen?-1:1,this.g.invasion.breachOpen?'Regarde autour de toi. Ce n’est plus le moment.':'Il fallait que quelqu’un fasse rire la place !'));
  this.button('Offrir une miche',()=>{
   if(!this.consumes('bread')){this.notice('Tu n’as pas de pain à offrir.');return;}
   this.social(n,2,'On la partagera à la prochaine fournée.');
  });
  this.button('Demander de l’aide',()=>{
   if(n.regard<2){this.social(n,0,'Je te connais à peine. Reviens me voir après avoir aidé le quartier.');return;}
   if(n.helped){this.social(n,0,'J’ai déjà partagé ma réserve avec toi.');return;}
   n.helped=true;this.gives(role==='medic'?'remedy':role==='smith'?'gas':'bread');
   this.social(n,0,'Tiens, j’avais gardé de quoi dépanner quelqu’un.');
  });
  if(n.regard>=0){
   if(role==='medic'&&this.inv.bread>=2)this.button('Échanger deux miches contre un baume',()=>{
    if(this.inv.bread<2)return;
    this.inv.bread-=2;this.gives('remedy');this.close();this.notice('Ysabeau te confie un baume.');
   });
   for(const [item,price] of Object.entries(roles[role].goods)){
    this.button('Acheter · '+ITEMS[item].name+' ('+price+' pièces)',()=>{
     if(this.coins<price){this.notice('Tu n’as pas assez de pièces.');return;}
     this.coins-=price;this.gives(item);this.notice(ITEMS[item].name+' dans le sac.');this.close();
    });
   }
   for(const item of ['bread','water','remedy'].filter(id=>this.inv[id]>0)){
    this.button('Vendre · '+ITEMS[item].name+' (1 pièce)',()=>{
     if(this.consumes(item))this.coins++;this.close();this.notice('Marché conclu.');
    });
   }
  }else this.paragraph(n.name+' refuse de commercer pour le moment.');
  return true;
 }
 social(n,change,answer){
  if(change>0&&this.g.time<(n.lastThanks??0))change=0;
  if(change>0)n.lastThanks=this.g.time+14;
  n.regard=Math.min(8,Math.max(-5,n.regard+change));
  n.yaw=Math.atan2(this.g.player.root.position.x-n.p.x,this.g.player.root.position.z-n.p.z);
  this.close();this.g.gesture();this.g.life.dialogue.open(n,['Un instant, '+n.name+' ?',answer]);
 }
 nearby(p){
  let best=null,range=2.8;
  for(const f of this.fixtures){
   if(!f.view.visible)continue;
   const d=f.p.distanceTo(p);
   if(d<range&&this.g.life.clearView(p,f.p)){best=f;range=d;}
  }
  for(const b of this.g.world.nearbyBuildings(p.x,p.z)){
   if(b.damage)continue;
   for(const side of [-1,1]){
    const {x,z}=lotPoint(b,0,side*5.56),q=desk.set(x,b.base,z);
    const d=q.distanceTo(p);
    if(d<range){best={kind:'door',title:'Porte en chêne',b,side};range=d;}
   }
  }
  return best;
 }
 interact(){
  const g=this.g,f=this.nearby(g.player.root.position);
  if(!f||g.state!=='playing'||g.life.mounted)return;
  if(f.kind==='door'){
   const i=Number(f.side===1);f.b.manualDoors??=[null,null];
   const p=g.player.root.position,{x,z}=lotPoint(f.b,0,f.side*5.42);
   if(f.b.manualDoors[i]!==false&&Math.hypot(p.x-x,p.z-z)<.85){this.notice('Recule d’un pas pour fermer la porte.');return;}
   f.b.manualDoors[i]=f.b.manualDoors[i]===false;
   g.routes.invalidate();g.gesture();this.notice(f.b.manualDoors[i]?'Porte ouverte.':'Porte fermée.');return;
  }
  if(f.kind==='notice'){
   this.panelWith('Avis de la garde');
   this.paragraph(g.invasion.breachOpen?'Rempart nord rompu. La cloche du marché appelle au refuge.':'La garde inspecte le rempart nord. La cloche du marché indique le refuge.');
   return;
  }
  if(f.kind==='lantern'){f.glow.visible=!f.glow.visible;g.gesture();this.notice(f.glow.visible?'Lanterne allumée.':'Lanterne éteinte.');return;}
  if(f.kind==='bench'){g.seated=!g.seated;g.gesture();this.notice(g.seated?'Tu t’assieds. Bouge pour te relever.':'Tu te relèves.');return;}
  if(f.kind==='bell'){
   if(g.time-f.last<2)return;
   f.last=g.time;g.gesture();g.sound.tone?.(280,g.sound.ctx?.currentTime??0,1.3,.28,'sine',g.sound.fx);
   for(const q of this.handle('use:bell'))this.advance(q,'use:bell');
   if(g.invasion.breachOpen){
    for(const n of g.city.people){
     if(!n.dead&&!n.held&&!n.adventureRole&&flat(n.p,f.p)<25)n.adventureEvacuating=true;
    }
   }
   this.notice('La cloche résonne sur la place.');return;
  }
  if(f.hinge&&!f.open){
   f.open=true;g.gesture();this.notice(f.title+' ouvert.');return;
  }
  const item=f.kind==='chest'?'book':f.kind==='cabinet'?'remedy':f.kind==='drawer'?'signet':f.id;
  const event='take:'+item;
  const available=!f.taken&&this.handle(event);
  if(available?.length){
   this.gives(item);f.taken=true;
   if(!f.hinge)f.view.visible=false;
   for(const q of available)this.advance(q,event);
   g.gesture();return;
  }
  if(f.hinge){f.open=false;g.gesture();this.notice(f.title+' fermé.');return;}
  this.notice('Tu examines '+f.title.toLowerCase()+'. Consulte le carnet pour savoir à qui en parler.');
 }
 walkRefuge(n,dt){
  const {house,door,destination}=this.refuge;
  const indoors=shelterAt(n.p)===house;
  if(indoors&&flat(n.p,destination)<.65)return true;
  if(!n.adventureEntering&&flat(n.p,door)<.34){
   n.adventureEntering=true;
   n.route=null;
  }
  this.g.city.walk(n,indoors||n.adventureEntering?destination:door,dt,3.8,indoors?house:null);
  return false;
 }
 lead(n,dt){
  if(!this.active||!n.adventureRole&&!n.adventureEvacuating)return false;
  const g=this.g,p=g.player.root.position;
  if(n.adventureEvacuating&&this.refuge){
   n.mode=this.walkRefuge(n,dt)?'hide':'flee';return true;
  }
  if(n.adventureFollowing&&this.refuge){
   const {house,destination}=this.refuge;
   if(shelterAt(p)===house){
    n.mode='walk';
    if(this.walkRefuge(n,dt)){
     n.adventureFollowing=false;n.post=destination.clone();
     for(const q of this.handle('escort:refuge'))this.advance(q,'escort:refuge',n);
    }
   }else if(flat(n.p,p)>2){
    n.mode='walk';g.city.walk(n,p,dt,3.8);
   }else n.mode='hide';
   return true;
  }
  if(n.mode==='flee'||n.alertUntil>g.time||[...g.titanRuntime.titans.near(n.p,24)].some(t=>t.role==='inside'&&!t.defeated))return false;
  if(flat(n.p,n.post)>.56){n.mode='walk';g.city.walk(n,n.post,dt,1.5);}
  else n.mode='hide';
  return true;
 }
 tick(dt){
  if(!this.active)return;
  const g=this.g;
  if(this.flight){
   const {velocity}=this.flight,p=this.stone.position;
   const delta=velocity.clone().multiplyScalar(dt);
   this.ray.set(p,delta.clone().normalize());this.ray.far=delta.length();
   const contact=projectileContact(this.ray,g.world.candidates(this.ray),g.titans);
   this.flight.time+=dt;
   p.add(delta);velocity.y-=12*dt;
   if(contact||this.flight.time>1.3||p.y<terrain(p.x,p.z)){
    this.flight=null;this.stone.visible=false;
    if(contact?.titan){titanStagger(contact.titan,g.time);this.notice('Le Titan chancelle.');}
    else g.sound.noiseHit(.055,.105,530);
   }
  }
  for(const f of this.fixtures){
   if(f.hinge){
    if(f.kind==='drawer')f.hinge.position.z=T.MathUtils.damp(f.hinge.position.z,f.open?.42:.18,11,dt);
    else{
     const axis=f.kind==='chest'?'x':'y',goal=f.open?-1.27:0;
     f.hinge.rotation[axis]=T.MathUtils.damp(f.hinge.rotation[axis],goal,11,dt);
    }
   }
   if(f.swing)f.swing.rotation.x=Math.sin((g.time-f.last)*11)*Math.max(0,1-(g.time-f.last))*Number(f.last>0);
  }
  if(g.time<this.nextHud)return;
  this.nextHud=g.time+.13;
  this.selected=this.nearby(g.player.root.position);
  this.context.hidden=!this.selected||!!g.life.mounted;
  if(this.selected)this.context.textContent=this.selected.title;
 }
 fed(entity){
  if(!this.active||entity.id!==1)return;
  for(const q of this.handle('feed:poule'))this.advance(q,'feed:poule');
 }
}

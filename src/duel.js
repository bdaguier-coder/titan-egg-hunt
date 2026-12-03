import * as T from '../vendor/three.module.js';
import {collide,shelterAt} from './world.js';
import {terrain} from './city-plan.js';
import {Race} from './race.js';
import {TITAN_PROTOCOL} from './titan-population.js';
import {interpolateTitans,receiveTitans,titanSnapshot} from './titan-sync.js';
import {internetRoom} from './rooms.js';
import {lanPair} from './lan.js';
import {formatTime,ROUND_SECONDS} from './rules.js';
import {facingDot} from './traversal.js';
const $=id=>document.getElementById(id);
const limit=n=>Math.max(-1,Math.min(1,Number(n)||0));
async function signal(peer){
 if(peer.iceGatheringState!=='complete')await new Promise((resolve,reject)=>{
  const done=()=>{if(peer.iceGatheringState==='complete'){clearTimeout(timer);peer.removeEventListener('icegatheringstatechange',done);resolve();}};
  const timer=setTimeout(()=>{peer.removeEventListener('icegatheringstatechange',done);resolve();},12000);
  peer.addEventListener('icegatheringstatechange',done);done();
 });
 if(!peer.localDescription?.sdp.includes('a=candidate:'))throw Error('Aucune liaison directe sur ce Wi-Fi. Le mode à deux sur cet écran reste disponible.');
 return peer.localDescription.sdp;
}
async function encode(desc,role,invite=false){
 const raw=JSON.stringify({v:1,role,sdp:desc});let token;
 if(typeof CompressionStream==='function'){
  const bytes=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  token='z'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 }else token='j'+encodeURIComponent(raw);
 return invite?new URL('./',location.href).href+'#duel='+token:token;
}
async function decode(raw){
 if(raw.includes('#duel='))raw=raw.split('#duel=').pop();
 if(raw.length>65000)throw Error('Message trop long');
 if(raw[0]==='z'){
  const bytes=Uint8Array.from(atob(raw.slice(1).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).text();
 }else if(raw[0]==='j')raw=decodeURIComponent(raw.slice(1));
 const msg=JSON.parse(raw);if(msg.v!==1||!['human','titan'].includes(msg.role)||typeof msg.sdp!=='string'||msg.sdp.length>64000)throw Error('Invitation incorrecte');
 return msg;
}
export class Duel{
 constructor(game){
  this.g=game;this.race=new Race(this);this.mode='hunt';
  for(const [id,action] of [['ground-hit','ground'],['house-hit','building'],['observe','observe']])$(id).onclick=()=>{
   if(action==='observe'){this.observe=!this.observe;this.g.camera.fov=this.observe?40:65;this.g.camera.updateProjectionMatrix();}
   else if(this.g.state==='titan')this.send({type:'strike',action});
  };this.active=false;this.intent={};this.role='';this.sideCamera=new T.PerspectiveCamera(65,1,.1,650);
  const pad=$('titan-pad'),knob=$('titan-knob');let pointer=null;
  const move=e=>{const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.34),y=(r.top+r.height/2-e.clientY)/(r.height*.34),n=Math.max(1,Math.hypot(x,y));
   this.intent={x:x/n,z:y/n,yaw:Math.PI,run:true};knob.style.transform='translate('+x/n*24+'px,'+-y/n*24+'px)';};
  pad.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;pad.setPointerCapture(pointer);move(e);};
  pad.onpointermove=e=>{if(e.pointerId===pointer)move(e);};
  pad.onlostpointercapture=()=>{pointer=null;this.intent={};knob.style.transform='';};$('titan-grab').onpointerdown=()=>{this.wantGrab=true;};
  this.arrows=new Set();window.addEventListener('keydown',e=>{if(!this.shared)return;if(e.code.startsWith('Arrow')||e.code==='Enter'){e.preventDefault();e.stopImmediatePropagation();this.arrows.add(e.code);if(e.code==='Enter')this.wantGrab=true;}},true);
  window.addEventListener('keyup',e=>this.arrows.delete(e.code));window.addEventListener('blur',()=>{this.arrows.clear();this.intent={};});
 }
 send(msg){if(this.ch?.readyState==='open'&&this.ch.bufferedAmount<64000)this.ch.send(JSON.stringify(msg));}
 close(){
  const broker=this.broker;this.broker=null;broker?.destroy();this.channelPending=false;this.eyes=false;this.observe=false;this.active=false;this.shared=false;this.role='';delete document.body.dataset.role;delete document.body.dataset.split;this.g.resize();
  if(this.ch){this.ch.onclose=this.ch.onmessage=this.ch.onopen=null;this.ch.close();this.ch=null;}
  if(this.pc){this.pc.onconnectionstatechange=null;this.pc.close();this.pc=null;}
  const label=$('grapple')?.querySelector('small');if(label)label.innerHTML='GRAPPIN <kbd>E</kbd>';
 }
 panel(mode="hunt"){
  this.mode=mode;
  this.close();const box=$('panel-content');$('panel').classList.remove('hidden');
  box.innerHTML='<h2>Chasse à deux</h2><p>Connectez les deux appareils au même Wi-Fi. Une personne chasse les œufs, l’autre la poursuit.</p><button class="primary" id="shared-game">À deux sur cet écran</button><p>Sur deux appareils</p><div class="duel-actions"><button id="host-human">Créer · Humain</button><button id="host-titan">Créer · Titan</button><button id="join-room">Rejoindre</button></div><p id="link-help" role="status"></p><textarea class="duel-code" id="signal-in" placeholder="Coller le message reçu" aria-label="Message reçu" hidden></textarea><button id="signal-accept" class="secondary" hidden>Valider</button><textarea class="duel-code" id="signal-out" aria-label="Message à partager" readonly hidden></textarea><button class="secondary" id="signal-share" hidden>Partager le message</button>';
  const help=$('link-help'),input=$('signal-in'),out=$('signal-out'),accept=$('signal-accept'),share=$('signal-share');
  const expose=(data,label)=>{out.value=data;out.hidden=share.hidden=false;help.textContent=label;};
  const safe=fn=>async()=>{try{await fn();}catch(e){help.textContent='Connexion impossible. '+e.message;}};
  share.onclick=safe(async()=>{if(navigator.share){try{await navigator.share({text:out.value});return;}catch(e){if(e.name==='AbortError')return;}}
   try{await navigator.clipboard.writeText(out.value);help.textContent='Message copié. Envoie-le à l’autre joueur.';}catch{out.select();help.textContent='Copie et envoie le texte sélectionné.';}});
  $('shared-game').onclick=()=>{this.close();this.shared=true;this.role='human';this.begin();document.body.dataset.split='true';this.g.resize();this.g.toast('Humain à gauche · Titan à droite',4);};
  box.querySelector('h2').textContent=mode==='race'?'Humain contre humain':'Titan contre humain';
  box.querySelector('p').textContent=mode==='race'?'Le premier humain capturé perd. Au signal, les œufs départagent les survivants.':'Un joueur incarne un Titan au milieu de l’invasion. L’autre doit lui échapper.';
  $('host-human').textContent=mode==='race'?'Créer une partie privée':'Créer · Humain';$('host-titan').hidden=mode==='race';$('shared-game').hidden=mode==='race';
  let local=false;
  if(!location.hostname.endsWith('github.io'))fetch('./duel-api').then(r=>r.ok?r.json():null).then(v=>{local=v?.protocol===1;if(local)help.textContent='Relais Wi-Fi disponible · connexion par code de salon.';}).catch(()=>{});
  for(const role of ['human','titan'])$('host-'+role).onclick=safe(async()=>{
   this.close();this.role=role;
   if(local){const room=await lanPair('create',{role,mode},this);expose(room,'Partage ce code avec le second appareil.');input.hidden=accept.hidden=true;return;}
   await internetRoom(this,null,role,mode,(msg,code)=>code?expose(code,msg):help.textContent=msg);
  });
  $('join-room').onclick=()=>{this.close();out.hidden=share.hidden=true;input.hidden=accept.hidden=false;input.placeholder='Code privé';help.textContent='Entre le code privé reçu.';accept.onclick=safe(async()=>{
   if(local){await lanPair('join',{room:input.value.trim()},this);return;}
   if(/^[a-z2-9]{10}$/i.test(input.value.trim())){help.textContent='Connexion au salon privé…';await internetRoom(this,input.value,'',mode,msg=>help.textContent=msg);return;}
   if(!input.value.includes('#duel=')&&!/^[zj]/.test(input.value))throw Error('Le code doit contenir dix caractères.');
   const offer=await decode(input.value.trim());this.role=offer.role==='human'?'titan':'human';const pc=this.connect();pc.ondatachannel=e=>this.wire(e.channel);
   await pc.setRemoteDescription({type:'offer',sdp:offer.sdp});await pc.setLocalDescription(await pc.createAnswer());
   expose(await encode(await signal(pc),this.role),'Envoie cette réponse à la personne qui a créé la partie.');accept.hidden=true;
  });};
 }
 connect(){
  const pc=this.pc=new RTCPeerConnection({iceServers:[]});
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'){if(this.active)this.lost();else if($('link-help'))$('link-help').textContent='Connexion impossible sur ce réseau. Utilisez un Wi-Fi qui autorise les échanges entre appareils.';}};
  return pc;
 }
 lost(){const over=this.ended;this.close();if(over&&this.g.state==='result')return;this.g.menu();$('load-status').textContent='Partie interrompue · partenaire déconnecté';}
 wire(ch){this.ch=ch;ch.onopen=()=>{if(this.role==='titan')this.peerReady();};
  ch.onclose=()=>this.lost();ch.onmessage=e=>{if(typeof e.data!=='string'||e.data.length>64000)return;
   let m;try{m=JSON.parse(e.data);}catch{return;}this.receive(m);};
 }
 peerReady(){if(['titan','runner'].includes(this.role))this.send({type:'ready',population:TITAN_PROTOCOL});}
 begin(seed){
  const g=this.g;this.active=true;this.ended=false;this.last=0;this.citySent=0;this.populationSent=0;this.intent={};this.wantGrab=false;this.lastGrab=0;this.arrows.clear();
  $('panel').classList.add('hidden');g.start(g.settings.character,seed);this.t=g.titans[0];
  this.strikeTime=-3;this.t.role='inside';this.t.stunnedUntil=0;this.t.pos.set(0,0,15);this.t.actor.root.rotation.y=0;document.body.dataset.role=this.role;
  if(this.role==='titan'){g.state='titan';g.yaw=Math.PI;g.player.root.visible=true;g.povGear.root.visible=false;
   $('grapple').querySelector('small').textContent='ATTRAPER';$('grapple').setAttribute('aria-disabled','false');
   g.toast('Poursuis l’humain · Attraper ou E à portée',4);}
 }
 receive(m){const g=this.g;
  if(!m||typeof m.type!=='string')return;
  if(m.type==='version'||['ready','start'].includes(m.type)&&m.population!==TITAN_PROTOCOL){
   if(m.type==='ready')this.send({type:'version'});
   const message='Les deux appareils doivent ouvrir la même version du jeu.';
   if($('link-help'))$('link-help').textContent=message;
   return;
  }
  if(m.type==='population'&&this.active&&this.role!=='human'){receiveTitans(g,m.rows,m.counts);return;}
  if(m.type==='city-action'&&this.active&&this.mode==='race'&&this.role==='human'){g.life.execute(1,m.id,m.cmd,m.yaw,m.pitch);return;}
  if(m.type==='city-reply'&&this.active&&this.role==='runner'){
   if(Number.isInteger(m.id)&&Array.isArray(m.lines))g.life.playDialogue(m.id,m.lines);
   else if(typeof m.msg==='string')g.life.say(m.msg.slice(0,200),!!m.voice);
   return;
  }
  if(this.mode==='race'){
   if(m.type==='ready'&&this.role==='human'&&!this.active){this.race.start();this.send({type:'start',eggs:g.eggs,seed:g.titanSeed,population:TITAN_PROTOCOL});return;}
   if(m.type==='start'&&this.role==='runner'&&!this.active){this.race.start(m.eggs,Number.isInteger(m.seed)?m.seed:0);return;}
   if(this.active)this.race.sync(m);
   if(!['quit','pause','resume','city'].includes(m.type))return;
  }
  if(m.type==='city'&&this.active&&this.role!=='human'){g.city.apply(m);g.life.apply(m.life);return;}
  if(m.type==='ready'&&this.role==='human'&&!this.active){this.begin();this.send({type:'start',eggs:g.eggs,character:g.selected,seed:g.titanSeed,population:TITAN_PROTOCOL});return;}
  if(m.type==='start'&&this.role==='titan'&&!this.active&&Array.isArray(m.eggs)&&m.eggs.length===36){
   this.begin(Number.isInteger(m.seed)?m.seed:0);g.players.forEach(p=>p.root.visible=false);g.player=g.players[m.character===1?1:0];g.player.root.visible=true;g.spawnEggs(m.eggs);return;}
  if(!this.active)return;
  if(m.type==='quit'){this.lost();return;}
  if(m.type==='pause'&&['playing','titan'].includes(g.state)){g.pause(false);return;}
  if(m.type==='resume'&&g.state==='paused'){g.resume(false);return;}
  if(this.role==='human'){
   if(m.type==='move'){this.intent={x:limit(m.x),z:limit(m.z),yaw:Number.isFinite(m.yaw)?m.yaw:0,run:!!m.run};this.inputAt=performance.now();}
   if(m.type==='grab')this.wantGrab=true;if(m.type==='strike'&&['ground','building'].includes(m.action)&&g.time-(this.strikeTime??-3)>1){this.strikeTime=g.time;g.city.strike(this.t,m.action);if(m.action==='ground'&&!shelterAt(g.player.root.position)&&g.player.root.position.distanceTo(this.t.pos)<this.t.height*.36)this.wantGrab=true;}return;
  }
  if(m.type==='end'){if(g.state!=='result'){g.collected=m.eggs;g.score=m.score;g.elapsed=m.elapsed;g.finish(m.won);}return;}
  if(m.type!=='state'||!Array.isArray(m.h)||!Array.isArray(m.t))return;
  this.snapshot=m;this.remoteInventory={equipped:m.kit,gas:m.gas,blades:m.blades};this.t.pos.fromArray(m.t);this.t.actor.root.rotation.y=m.ty;g.player.root.position.fromArray(m.h);
  if(m.phase==='capture'&&g.state==='titan'){
   g.state='playing';g.capture(g.titans[m.captor]??this.t);g.player.root.visible=true;
  }
  if(g.state!=='titan')return;
  g.player.root.rotation.y=m.hy;g.player.setAnimation(m.ha);g.player.gear.visible=m.kit;this.t.actor.setAnimation(m.ta);this.t.behavior.state=m.action?'attack':'controlled';if(m.action){this.t.attackKind=m.action;this.t.attackUntil=g.time+.35;this.t.inspected=m.house==null?null:g.world.buildings[m.house];}
  g.score=m.score;g.collected=m.eggs;g.elapsed=m.elapsed;
  $('timer').textContent=formatTime(ROUND_SECONDS-g.elapsed);$('score').textContent=g.score;$('egg-count').textContent=g.collected;
  g.eggMeshes.forEach((o,i)=>o.visible=!m.picked.includes(i));
 }
 grab(){if(this.role==='titan'&&this.g.state==='titan')this.send({type:'grab'});}
 drive(dt){
  const g=this.g,t=this.t,p=g.player.root.position;
  t.behavior.state=t.attackUntil>g.time?'attack':'controlled';
  if(t.stunnedUntil>g.time){t.actor.setAnimation('fall');t.actor.update(dt,g.time);return;}
  const keys=this.arrows;const local=keys.size?{x:Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),z:Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')),yaw:Math.PI,run:true}:this.intent;
  const cmd=this.shared?local:performance.now()-(this.inputAt||0)<800?this.intent:{},x=cmd.x||0,z=cmd.z||0,yaw=cmd.yaw||0;
  const moving=Math.hypot(x,z)>.05;
  const delta=new T.Vector3(x*Math.cos(yaw)-z*Math.sin(yaw),0,-x*Math.sin(yaw)-z*Math.cos(yaw)).clampLength(0,1);
  const n=Math.max(1,Math.ceil(dt/.035));for(let i=0;i<n;i++){t.pos.addScaledVector(delta,(cmd.run?t.chaseSpeed:4.5)*dt/n);collide(t.pos,t.radius,true);t.pos.y=terrain(t.pos.x,t.pos.z);}
  if(moving)t.actor.root.rotation.y=Math.atan2(delta.x,delta.z);
  else if(!this.shared)t.actor.root.rotation.y=yaw+Math.PI;
  if(moving&&g.time>(t.nextHeavyStep||0)){g.city.spatial('step',t.pos);t.nextHeavyStep=g.time+(cmd.run?.35:.8);}
  t.actor.setAnimation(moving?(cmd.run?'run':'walk'):'idle');t.actor.update(dt,g.time);
  const room=shelterAt(p);$('shelter-label').classList.toggle('hidden',!room);
  if(this.wantGrab&&g.time-this.lastGrab>.4){
   this.lastGrab=g.time;g.city.strike(t,'grab');const dx=p.x-t.pos.x,dz=p.z-t.pos.z;
   if(!room&&Math.hypot(dx,dz)<2.1+t.height*.12&&p.y-t.pos.y<t.height*.95&&facingDot(t,p)>-.08){
    const shoulder=t.pos.clone();shoulder.y+=t.height*.68;
    const ray=g.raycaster,reach=p.clone();reach.y+=1;reach.sub(shoulder);ray.far=Math.max(0,reach.length()-.25);
    ray.set(shoulder,reach.normalize());if(!ray.intersectObjects(g.world.candidates(ray),false).length)g.capture(t);
   }
  }
  this.wantGrab=false;
 }
 view(dt){
  const g=this.g,t=this.t;
  this.interpolateTitans(dt);
  t.actor.update(dt,g.time);g.player.update(dt,g.time,g.player.current==='walk'||g.player.current==='run');g.life.poseRemote(g.player,0);
  this.hunterCamera(g.camera,g.yaw,g.pitch);
 }
 hunterCamera(camera,yaw,pitch){
  const g=this.g,t=this.t,eye=t.pos.clone();eye.y+=t.height*.84;
  const dir=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  if(this.eyes&&this.role==='titan'){camera.position.copy(eye).addScaledVector(dir,-t.height*.13);camera.lookAt(camera.position.clone().addScaledVector(dir,-8));camera.updateMatrixWorld();return;}
  const ray=g.raycaster;ray.set(eye,dir);ray.far=6;const hit=ray.intersectObjects(g.world.candidates(ray),false)[0];
  camera.position.copy(eye).addScaledVector(dir,hit?Math.max(.15,hit.distance-.25):6);camera.lookAt(eye.clone().addScaledVector(dir,-8));camera.updateMatrixWorld();
 }
 renderShared(level,dt){
  const g=this.g,r=g.renderer,w=innerWidth,h=innerHeight,left=Math.floor(w/2),cam=this.sideCamera;
  r.info.autoReset=false;r.info.reset();
  r.setScissorTest(true);r.setViewport(0,0,left,h);r.setScissor(0,0,left,h);r.render(g.scene,g.camera);
  cam.aspect=(w-left)/h;cam.far=g.camera.far;cam.updateProjectionMatrix();this.hunterCamera(cam,Math.PI,.13);
  const humanVisible=g.player.root.visible,gear=g.povGear.root.visible;
  g.titanVisibility(cam,level,false);g.player.root.visible=true;g.povGear.root.visible=false;
  g.world.refresh(cam,level,this.t.pos,dt,[],g.graphics);r.setViewport(left,0,w-left,h);r.setScissor(left,0,w-left,h);r.render(g.scene,cam);
  g.player.root.visible=humanVisible;g.povGear.root.visible=gear;g.titanVisibility(g.camera,level);
  r.setScissorTest(false);r.setViewport(0,0,w,h);r.info.autoReset=true;
 }
 tick(now){if(this.shared||!this.active||this.ended||now-this.last<65)return;this.last=now;
  if(this.role==='human'&&now-(this.citySent||0)>300)this.syncCity(now);
  if(this.role==='human'&&now-(this.populationSent||0)>125)this.syncPopulation(now);
  if(this.mode==='race'){if(this.g.state==='playing')this.race.tick();return;}
  const g=this.g,t=this.t;if(this.role==='titan'&&g.state==='titan'){const v=g.controls.vector();this.send({type:'move',x:v.x,z:v.y,yaw:g.yaw,run:v.running});}
  if(this.role==='human'&&['playing','capture'].includes(g.state))this.send({type:'state',phase:g.state,captor:g.capturedBy?.id,h:g.player.root.position.toArray(),hy:g.player.root.rotation.y,ha:g.player.current,kit:g.supplies.equipped,gas:g.supplies.gas,blades:g.bladesDrawn,t:t.pos.toArray(),ty:t.actor.root.rotation.y,ta:t.actor.current,action:t.attackUntil>g.time?t.attackKind:null,house:t.inspected?.id,score:g.score,eggs:g.collected,elapsed:g.elapsed,picked:g.eggs.filter(e=>e.collected).map(e=>e.id)});
 }
 interpolateTitans(dt){interpolateTitans(this.g,dt,this.mode==='hunt'?this.t:null);}
 syncPopulation(now){
  const g=this.g,inv=g.invasion;
  this.populationSent=now;
  this.send({type:'population',rows:titanSnapshot(g),counts:[inv.entered,inv.eaten,inv.saved]});
 }
 syncCity(now){this.citySent=now;this.send({type:'city',...this.g.city.packet(),life:this.g.life.packet()});}
 ending(won){if(!this.active||this.ended)return;
  if(this.role==='human'&&!this.shared){this.syncPopulation(performance.now());this.syncCity(performance.now());}
  this.ended=true;
  if(this.role==='human'&&this.mode!=='race')this.send({type:'end',won,score:this.g.score,eggs:this.g.collected,elapsed:this.g.elapsed});
 }
}

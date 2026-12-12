import {Adventure} from './adventure.js';
import {Invasion} from './invasion.js';
import {TitanActor,TitanRendering} from './titan-rendering.js';
import {TITAN_TOTAL,invasionProfiles,titansRemaining,eliminateTitan} from './titan-population.js';
import {resetGait,advanceGait,poseTitanGait} from './titan-gait.js';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {Actor} from './actors.js';
import {createWorld,eggSites,collide,groundAt,shelterAt,ceilingAt,MAP_RADIUS} from './world.js';
import {loadTitanFactory} from './titan-factory.js';
import {districtAt} from './boroughs.js';
import {StreetRoutes} from './navigation.js';
import {prepareJaw,jawAt,BITE_TIME,BiteEffects} from './capture.js';
import {Supplies} from './supplies.js';
import {terrain,terrainMeshHeight} from './city-plan.js';
import {LivingCity} from './living-city.js';
import {Citizens} from './citizens.js';
import {resetBehavior,thinkTitan,titanBlocked} from './titan-behavior.js';
import {TitanRuntime} from './titan-runtime.js';
import {TitanDiagnostics} from './titan-diagnostics.js';
import {AdaptiveResolution, graphicsConfig, resolutionBounds, viewDistances} from './graphics.js';
import {makeAtmosphere} from './atmosphere.js';
import {Duel} from './duel.js';
import {Controls} from './input.js';
import {Soundscape} from './audio.js';
import {chooseEggs,EGG_TYPES,ROUND_SECONDS,formatTime} from './rules.js';
import {CABLE_RANGE,aimedTarget,cableAnchor,facingDot,napePosition,surfaceLanding} from './traversal.js';
import {FirstPersonGear,placeAtEyes} from './pov.js';
import {setGameFullscreen} from './fullscreen.js';
import {stepVertical} from './physics.js';
import {FOOT_SPEED,RUN_SPEED,ride} from './riding.js';
import {Radar} from './radar.js';
import {ScoutMission} from './scout-mission.js';
const $=id=>document.getElementById(id),v3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const titanFaces={observe:'curiosity',inspect:'curiosity',attack:'aggressive',pursue:'detected','react-hit':'impact',obstacle:'surprise'};
export class Game {
 constructor(settings,onEnd){this.settings=settings;this.onEnd=onEnd;this.state='loading';this.selected=0;this.elapsed=0;this.score=0;this.collected=0;this.time=0;this.yaw=0;this.pitch=.18;this.velocity=0;this.onGround=true;this.grappling=null;this.airDrift=v3();this.aimAt=0;this.aimRay=new THREE.Raycaster();this.sound=new Soundscape();this.eggMeshes=[];this.particles=[];this.titans=[];this.stepTimer=0;this.fps=60;
  this.forceSafe=new URLSearchParams(location.search).has('safe');
  this.android=/Android/i.test(navigator.userAgent);
  this.safeMode=this.forceSafe||this.android&&['auto','low'].includes(settings.quality);
  this.scene=new THREE.Scene();this.scene.fog=new THREE.FogExp2(0xb5b7a5,.0035);this.camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,1250);
  this.viewFrustum=new THREE.Frustum();this.viewMatrix=new THREE.Matrix4();this.viewSphere=new THREE.Sphere();
  this.mobile=/Android|iPhone|iPad/i.test(navigator.userAgent)||matchMedia('(pointer:coarse)').matches;
  this.renderer=new THREE.WebGLRenderer({canvas:$('game-canvas'),antialias:!this.safeMode,alpha:false,powerPreference:this.safeMode?'low-power':'high-performance'});
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.98;
  this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const gl=this.renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  this.software=!!debug&&/SwiftShader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const [maxWidth,maxHeight]=gl.getParameter(gl.MAX_VIEWPORT_DIMS),maxBuffer=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
  this.bufferLimits={width:Math.min(maxWidth,maxBuffer),height:Math.min(maxHeight,maxBuffer)};
  this.resolution=new AdaptiveResolution();
  this.sky=makeAtmosphere(this.scene);
  this.scene.add(new THREE.HemisphereLight(0xc5deed,0x76604a,1.38));
  this.sun=new THREE.DirectionalLight(0xffd69b,2.75);
  this.sunOffset=v3(-38,31,-23);this.sun.position.copy(this.sunOffset);
  this.sun.shadow.bias=-.00015;this.sun.shadow.normalBias=.038;
  this.scene.add(this.sun,this.sun.target);
  this.lamplight=new THREE.PointLight(0xffca88,0,10,1.65);this.scene.add(this.lamplight);
  this.applyQuality();
  this.controls=new Controls((dx,dy)=>{this.invasion?.endOpening();this.yaw-=dx*settings.sensitivity;this.pitch=THREE.MathUtils.clamp(this.pitch+dy*settings.sensitivity,-1.25,1.18);},(a,point)=>this.action(a,point));window.addEventListener('resize',()=>this.resize());document.addEventListener('visibilitychange',()=>{if(document.hidden&&['playing','titan'].includes(this.state))this.pause();});this.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();this.pause();$('fatal-message').textContent='La tablette a interrompu l’affichage 3D. Ferme les autres onglets puis recharge le jeu.';$('fatal').classList.remove('hidden');});
  this.last=performance.now();this.frame=this.frame.bind(this);requestAnimationFrame(this.frame);this.raycaster=new THREE.Raycaster();
 }
 async load(progress){const manager=new THREE.LoadingManager();manager.onProgress=(url,loaded,total)=>progress(Math.min(.85,.1+.75*loaded/Math.max(total,1)),'Préparation des personnages…');const loader=new GLTFLoader(manager);const [sarah,lou,titan,world,factory]=await Promise.all([loader.loadAsync('./assets/models/explorer-sarah.glb'),loader.loadAsync('./assets/models/explorer-lou.glb'),loader.loadAsync('./assets/models/titan.glb'),createWorld(this.scene,undefined,this.graphics.textures,this.renderer.capabilities.getMaxAnisotropy()),loadTitanFactory()]);this.world=world;this.world.setTextureQuality(this.graphics.textures);this.supplies=new Supplies(this.scene);this.duel=new Duel(this);this.city=new Citizens(this,[sarah,lou]);this.titanRuntime=new TitanRuntime(this);this.diagnostics=new TitanDiagnostics(this);this.life=new LivingCity(this);this.cityRoutes=new StreetRoutes(MAP_RADIUS,collide);this.routes=this.cityRoutes;this.invasion=new Invasion(this);this.adventure=new Adventure(this);this.story=new ScoutMission(this,lou);this.radar=new Radar();this.players=[new Actor(sarah,{female:true}),new Actor(lou,{female:true,variant:1})];this.players.forEach(p=>{this.scene.add(p.root);p.root.visible=false;});this.player=this.players[0];
  this.scene.add(this.camera);
  this.povGear=new FirstPersonGear(this.camera,this.player.sword,this.player);
  this.titanTemplate=titan;this.factory=factory;
  this.titanRendering=new TitanRendering(this);
  this.titanCounter=$('titans-remaining');
  this.makeEggMaterials();this.createParticles();this.bites=new BiteEffects(this.scene,$('bite-overlay'));this.rope=new THREE.Line(new THREE.BufferGeometry().setFromPoints([v3(),v3()]),new THREE.LineBasicMaterial({color:0xbfc5ba}));this.rope.visible=false;this.scene.add(this.rope);this.rope.frustumCulled=false;this.cameraSolids=world.anchors;this.state='menu';progress(1,'Prêt à explorer · 36 œufs à retrouver');this.resetTitans();this.resize();this.updateCamera(.016,true);
 }

 setTitanLineup(seed){
  if(this.titanSeed===seed&&this.titans.length===TITAN_TOTAL)return;
  this.titanSeed=seed;
  for(const t of this.titans){t.jaw?.dispose();t.actor.dispose();}
  this.titans=invasionProfiles(this.factory.titans,seed).map((profile,id)=>{
   const {height,speed:chaseSpeed,physics}=profile;
   const actor=new TitanActor(this,profile);
   this.scene.add(actor.root);
   return {actor,profile,physics,radius:physics.radius*height*profile.breadth,height,chaseSpeed,id,
    pos:actor.root.position,speed:.82+id%4*.18,detect:16+id%5*2.3,phase:profile.phase};
  });
 }
 updateTitanCounter(){
  if(!this.titanCounter)return;
  const remaining=this.invasion?.balancedSolo?this.titans.filter(t=>!t.defeated&&t.role==='inside').length:titansRemaining(this.titans);
  if(this.remainingTitans===remaining&&this.counterSolo===this.invasion?.balancedSolo)return;
  this.counterSolo=this.invasion?.balancedSolo;
  this.remainingTitans=remaining;
  this.titanCounter.textContent=this.counterSolo?String(remaining):remaining+'/'+TITAN_TOTAL;
 }
 defeatTitan(t){
  if(!t||t.defeated)return false;
  if(this.duel?.active&&this.duel.mode==='hunt'&&this.duel.t===t){
   if(t.stunnedUntil>this.time)return false;
   t.stunnedUntil=this.time+4;
   if(t.resident)this.city.release(t.resident,false);
   this.toast('Titan étourdi',2);
   return true;
  }
  if(!eliminateTitan(t))return false;
  if(this.titanRuntime)this.titanRuntime.reindexAt=0;
  if(t.resident)this.city.release(t.resident,false);
  this.updateTitanCounter();
  return true;
 }
 makeEggMaterials(){this.eggMaterials=EGG_TYPES.map((type,tier)=>{const c=document.createElement('canvas');c.width=256;c.height=512;const ctx=c.getContext('2d');ctx.fillStyle=type.color;ctx.fillRect(0,0,256,512);ctx.strokeStyle=tier===3?'#d4ab53':'#fff0c7';ctx.lineWidth=tier>1?5:3;for(let y=50;y<480;y+=90){ctx.beginPath();for(let x=-10;x<280;x+=16){let yy=y+Math.sin(x/256*Math.PI*8)*(tier===0?7:15);x===-10?ctx.moveTo(x,yy):ctx.lineTo(x,yy);}ctx.stroke();for(let x=16;x<256;x+=32){ctx.beginPath();ctx.arc(x,y+38,tier===3?5:3,0,Math.PI*2);ctx.fillStyle=tier>1?'#fff6d7':'#e7d79f';ctx.fill();}}if(tier===3){for(let x=0;x<4;x++){ctx.save();ctx.translate(x*64+32,245);ctx.rotate(Math.PI/4);ctx.strokeRect(-14,-14,28,28);ctx.restore();}}
   const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:tex,roughness:tier>1?.3:.48,metalness:tier>1?.5:.12,emissive:type.color,emissiveIntensity:tier===3?.4:.12});});
  const pts=[];for(let i=0;i<=24;i++){const t=i/24,a=t*Math.PI,r=Math.sin(a)*(.35-.075*Math.cos(a));pts.push(new THREE.Vector2(r,.47+.47*Math.cos(a)));}this.eggGeometry=new THREE.LatheGeometry(pts,20);this.eggGeometry.computeVertexNormals();
 }
 spawnEggs(layout){for(const o of this.eggMeshes)this.scene.remove(o);this.eggMeshes=[];this.eggs=layout??chooseEggs(this.invasion.active?eggSites.filter(s=>s.fortPhase!=='closed'):eggSites);for(const egg of this.eggs){const g=new THREE.Group(),mesh=new THREE.Mesh(this.eggGeometry,this.eggMaterials[egg.tier]);mesh.position.y=-.35;mesh.castShadow=true;g.add(mesh);const ring=new THREE.Mesh(new THREE.TorusGeometry(.46,.015,4,28),new THREE.MeshBasicMaterial({color:EGG_TYPES[egg.tier].color,transparent:true,opacity:.45}));ring.rotation.x=Math.PI/2;ring.position.y=-.31;g.add(ring);g.position.set(egg.x,egg.y,egg.z);g.userData.egg=egg;this.scene.add(g);this.eggMeshes.push(g);}}
 resetTitans(){
  const paths=[
   [[0,22],[0,12],[9,12],[0,22]],[[25,-2],[25,-12],[25,-2]],
   [[0,-45],[0,-25],[9,-21],[0,-25]],[[-25,-11],[-25,13],[-25,-11]],
  ];
  for(const t of this.titans){
   t.jaw?.open(0);
   Object.assign(t,{
    resident:null,entryStep:0,scoutHitAt:0,attackUntil:0,inspected:null,index:0,
    route:null,animDebt:0,momentum:0,defeated:false,health:1,fallTime:0,role:'inside',
    simDebt:0,drawPosition:null,drawTime:0,remote:null,stunnedUntil:0,chasing:false,
    step:0,inView:false,transit:false,advanceIndex:2,marchRange:null,
   });
   resetBehavior(t);resetGait(t);
   t.actor.root.visible=true;
   t.actor.root.rotation.set(0,0,0);
   t.actor.setAnimation('idle');
   if(this.invasion.active)continue;
   t.path=paths[t.id%paths.length].map(([x,z])=>v3(x,terrain(x,z),z));
   t.pos.copy(t.path[0]);
   collide(t.pos,t.radius,true);
   t.actor.root.rotation.y=t.id%2?Math.PI:0;
  }
 }
 start(character=0,seed=this.diagnostics?.enabled?0:Math.floor(Math.random()*4294967295)+1,mode='solo'){if(!this.players)return;this.mode=mode;this.invasion.configure(mode);this.routes=this.invasion.active?this.invasion.routes:this.cityRoutes;this.setTitanLineup(seed);this.city.reset();this.life.reset();this.titanRuntime.reset();this.routes.invalidate();this.bites.reset();this.bladesDrawn=false;$('draw').setAttribute('aria-pressed','false');this.selected=character;this.pickAnimation=null;this.supplies.reset(this.world.buildings);this.titans.forEach(t=>t.actor.root.visible=true);this.players.forEach((p,i)=>p.root.visible=i===character);this.player=this.players[character];this.setEquipment(false);this.player.root.position.set(0,0,49);this.player.root.rotation.set(0,Math.PI,0);this.yaw=0;this.pitch=.04;this.velocity=0;this.onGround=true;this.elapsed=0;this.pauseTotal=0;this.score=0;this.collected=0;this.capturedBy=null;this.grappling=null;this.airDrift.set(0,0,0);this.aimAt=0;this.releaseCable();this.onGround=true;$('shelter-label').classList.add('hidden');$('grapple-hint').classList.add('hidden');this.controls.reset();this.controls.enabled=true;this.sound.mode='play';this.spawnEggs();this.resetTitans();this.diagnostics.reset();if(this.invasion.active)this.invasion.begin();this.story.reset();this.adventure.reset();this.seated=false;this.gestureTime=0;this.updateTitanCounter();this.state='playing';this.applyPerspective();this.roundStart=this.last=performance.now();this.danger=0;$('danger').classList.add('hidden');$('capture-fade').style.opacity=0;$('vignette').style.opacity=0;$('timer').classList.remove('urgent');$('results').classList.add('hidden');$('pause-screen').classList.add('hidden');$('menu').classList.add('hidden');$('hud').classList.remove('hidden');$('touch-controls').classList.remove('hidden');$('egg-count').textContent='0';$('score').textContent='0';this.updateCamera(.016,true);this.toast(this.invasion.balancedSolo?'Deux minutes de paix. Explore le marché et prépare-toi.':'Trouve le harnais dans une maison du Vieux-Marché',5);this.sound.start().then(()=>this.sound.configure(this.settings.sound,this.settings.music)).catch(()=>{});this.tryFullscreen();}
 setEquipment(on){this.player.gear.visible=on;for(const mesh of this.povGear.equipment)mesh.visible=on;$('draw').disabled=!on;}
 supplyHud(){
  const pack=this.supplies,p=this.player.root.position,item=pack.nearby(p,shelterAt(p));
  $('pickup').hidden=!item;$('pickup').textContent=item?.type==='kit'?'Prendre le harnais':'Prendre le gaz';
  const gas=pack.equipped&&pack.gas===0?pack.items.filter(i=>!i.used&&i.type==='gas').sort((a,b)=>a.mesh.position.distanceToSquared(p)-b.mesh.position.distanceToSquared(p))[0]:null;
  const target=gas?.b??pack.kitHouse,dx=target.x-p.x,dz=target.z-p.z;
  const bearing=Math.atan2(dx,-dz)+this.yaw,arrow=['↑','↗','→','↘','↓','↙','←','↖'][((Math.round(bearing/(Math.PI/4))%8)+8)%8];
  $('gas-meter').textContent=pack.equipped?(pack.recharged?'Recharge faite · ':'')+'Gaz '+pack.gas+'/30':'Harnais '+arrow+' '+Math.round(Math.hypot(dx,dz))+' m';
  if(gas)$('gas-meter').textContent+=' · Recharge '+arrow+' '+Math.round(Math.hypot(dx,dz))+' m';
  $('grapple').setAttribute('aria-disabled',String(!pack.equipped||!pack.gas));
 }
 tryFullscreen(){if(this.settings.fullscreen)setGameFullscreen(true,false);}
 action(action,screenPoint){
  if(action==='pause'){if(['playing','titan'].includes(this.state))this.pause();else if(this.state==='paused')this.resume();return;}
  if(this.state==='titan'){if(action==='grab'||action==='grapple')this.duel.grab();return;}
  if(this.state!=='playing')return;
  this.invasion?.endOpening();
  if(action==='mount'){this.life.mountAction();return;}
  if(this.life?.mounted&&['grapple','jump','draw','sword'].includes(action)){
   this.toast('Descends du cheval pour utiliser les commandes à pied.',1.4);return;
  }
  if(action==='city'){if(!this.story.interact())this.life.open();return;}
  if(action==='world'&&this.adventure.active){this.adventure.interact();return;}
  if(action==='drop'){this.life.dropHeld();return;}
  if(action==='pickup'){
   const pack=this.supplies,item=pack.nearby(this.player.root.position,shelterAt(this.player.root.position));
   if(pack.take(item)){this.pickAnimation={item,from:item.mesh.position.clone(),time:0};item.mesh.visible=true;this.setEquipment(true);this.sound.collect(0);this.toast(item.type==='kit'?'Équipement récupéré · 30 tirs':'Recharge faite · 30 tirs',2);}
   else if(item)this.toast(pack.equipped?'Réservoir déjà plein':'Trouve d’abord le harnais',1.4);
   this.supplyHud();return;
  }
  if(action==='draw'&&!this.supplies.equipped)return;
  if(action==='draw'){this.bladesDrawn=!this.bladesDrawn;this.player.drawnOnly=this.bladesDrawn;
   if(this.bladesDrawn)this.player.swingSword();else this.player.hideSword();$('draw').setAttribute('aria-pressed',String(this.bladesDrawn));return;}
  if(action==='sword'){
   if(this.grappling?.phase==='mounted' && !this.grappling.striking){
    this.grappling.striking=true;this.grappling.strikeTime=0;
    this.player.drawnOnly=false;this.player.swingSword();this.sound.noiseHit(.13,.2,2600);
   }
   return;
  }
  if(action==='jump'){
   if(this.grappling){
    const direction=this.grappling.velocity.clone().multiplyScalar(.74).clampLength(0,24);
    this.releaseCable();this.airDrift.copy(direction);this.airDrift.y=0;
    this.velocity=Math.max(6,direction.y+3);this.onGround=false;this.sound.jump();
   }else if(this.onGround){this.velocity=8.2;this.onGround=false;this.player.setAnimation('jump');this.sound.jump();}
   return;
  }
  if(action!=='grapple'||this.grappling?.striking)return;
  if(!this.supplies.equipped||!this.supplies.gas){this.toast(this.supplies.equipped?'Gaz épuisé · cherche une recharge dans une maison':'Trouve d’abord le harnais',2);return;}
  const target=this.findGrapple(screenPoint);
  if(!target){this.toast('Hors de portée · vise une surface ou un Titan',1.3);return;}
  this.supplies.fire();this.supplyHud();
  const carry=this.grappling?.velocity.clone()??this.airDrift.clone();
  this.grappling={target,phase:'pull',speed:Math.max(10,carry.length()*.82),velocity:carry,onBack:target.kind==='titan'&&target.rear,time:0};
  this.airDrift.set(0,0,0);this.onGround=false;this.velocity=0;this.rope.visible=true;
  this.city?.spatial('wire',this.player.root.position,!this.invasion.playerGrace);this.sound.grapple();this.player.setAnimation('jump');
 }
 releaseCable(){
  this.grappling=null;this.rope.visible=false;this.onGround=false;this.aimAt=0;
  $('sword').classList.add('hidden');if(!this.bladesDrawn)this.player?.hideSword();
 }
 findGrapple(screenPoint){
  if(!this.world||!this.player)return null;
  const rect=this.renderer.domElement.getBoundingClientRect();
  const uv=screenPoint?new THREE.Vector2((screenPoint.x-rect.left)/(rect.width/(this.duel?.shared?2:1))*2-1,1-(screenPoint.y-rect.top)/rect.height*2):new THREE.Vector2();
  this.camera.updateMatrixWorld();
  this.aimRay.setFromCamera(uv,this.camera);this.aimRay.far=CABLE_RANGE+7;
  return aimedTarget(this.aimRay,this.world.candidates(this.aimRay),this.titans,this.player.root.position);
 }
 moveCable(p,goal,dt){
  // Sweep in small steps. An off-centre camera can see around corners that a cable cannot cross.
  const delta=goal.clone().sub(p),distance=delta.length();
  if(distance<.035)return true;
  const boost=this.controls.vector().running,cable=this.grappling,limit=boost?45:33;
  cable.speed=Math.min(limit,(cable.speed??12)+dt*(boost?55:34));
  if(boost && !cable.boosting)this.sound.noiseHit(.14,.36,1350);cable.boosting=boost;
  const travel=Math.min(distance,dt*cable.speed),steps=Math.max(1,Math.ceil(travel/.16));
  delta.normalize();
  if(this.grappling.phase==='pull' && distance>3){
   const input=this.controls.vector();
   const steer=v3(input.x*Math.cos(this.yaw)-input.y*Math.sin(this.yaw),0,
    -input.x*Math.sin(this.yaw)-input.y*Math.cos(this.yaw));
   steer.addScaledVector(delta,-steer.dot(delta));
   if(cable.velocity.lengthSq()>2){const carried=cable.velocity.clone().normalize();carried.addScaledVector(delta,-carried.dot(delta));delta.addScaledVector(carried,.34*Math.min(1,distance/8));}
   delta.addScaledVector(steer,.84*Math.min(1,(distance-3)/5)).normalize();
  }
  delta.multiplyScalar(travel/steps);
  const before=p.clone();
  for(let i=0;i<steps;i++){
   const previous=p.clone(),indoor=shelterAt(previous);p.add(delta);
   if(indoor)p.y=Math.min(p.y,ceilingAt(indoor,p)-1.65);
   const floor=groundAt(p.x,p.z,previous.y);p.y=Math.max(floor,p.y);
   collide(p);this.life.collideProps(p);
   if(previous.distanceToSquared(p)<.000001)break;
  }
  cable.velocity.copy(p).sub(before).divideScalar(Math.max(dt,.001));
  const near=p.distanceTo(goal)<.38;
  if(!near && before.distanceTo(p)<travel*.12){
   this.releaseCable();this.velocity=0;return false;
  }
  return near;
 }
 updateCable(dt){
  const cable=this.grappling, target=cable.target, p=this.player.root.position;
  cable.time+=dt;
  const titan=target.titan;
  if(titan?.defeated){this.releaseCable();return;}
  const anchor=cableAnchor(target);
  let end=anchor;
  if(cable.phase==='mounted'){
   p.copy(napePosition(titan));end=p.clone().add(v3(0,1,0));
   this.player.root.rotation.y=titan.actor.root.rotation.y;
   if(cable.striking){
    cable.strikeTime+=dt;
    if(cable.strikeTime>=.38){
     if(this.duel?.active&&this.duel.mode==='race'&&this.duel.role==='runner')this.duel.send({type:'nape',id:titan.id});else this.defeatTitan(titan);
     this.burst(end,2);this.sound.titan(4);this.releaseCable();
     this.velocity=4;this.airDrift.set(-Math.sin(titan.actor.root.rotation.y)*5,0,-Math.cos(titan.actor.root.rotation.y)*5);
     if(this.duel?.active&&this.duel.mode==='race'&&this.duel.role==='runner')this.toast('Frappe envoyée',2);
     else if(!(this.duel?.active&&this.duel.mode==='hunt'&&this.duel.t===titan))this.toast('Titan vaincu',2);
     return;
    }
   }else if(cable.time>5){this.releaseCable();this.velocity=2;this.toast('Le Titan t’a décrochée',1.6);return;}
  }else if(cable.phase==='climb'){
   if(facingDot(titan,p)>.2){this.capture(titan);return;}
   const nape=napePosition(titan);end=nape.clone().add(v3(0,1,0));
   if(this.moveCable(p,nape,dt)){
    cable.phase='mounted';cable.time=0;this.player.root.rotation.y=titan.actor.root.rotation.y;
    $('sword').classList.remove('hidden');this.toast('À la nuque · touche Épée',1.4);
   }
  }else if(cable.phase==='pull'){
   let goal;
   if(target.kind==='surface')goal=surfaceLanding(target);
   else{
    const outward=anchor.clone().sub(titan.pos);outward.y=0;outward.normalize();
    goal=anchor.clone().addScaledVector(outward,.45);goal.y=Math.max(0,goal.y-.9);
   }
   const heading=goal.clone().sub(p);
   if(heading.lengthSq()>.12)this.player.root.rotation.y=Math.atan2(heading.x,heading.z);
   if(this.moveCable(p,goal,dt)){
    if(titan){
     const side=facingDot(titan,p);
     if(side>=.1){this.capture(titan);return;}
     if(cable.onBack && side<-.22){cable.phase='climb';cable.time=0;}
     else {this.releaseCable();this.toast('Le câble glisse · vise le dos',1.4);return;}
    }else if(target.normal.y>.35){
     this.releaseCable();this.velocity=0;this.landingTime=.18;return;
    }else {cable.phase='cling';cable.velocity.set(0,0,0);this.toast('En appui · vise ailleurs ou saute',1.4);}
   }
  }
  if(this.grappling){
   const line=this.rope.geometry.attributes.position;
   line.setXYZ(0,p.x,p.y+.98,p.z);line.setXYZ(1,end.x,end.y,end.z);line.needsUpdate=true;
  }
 }
 updateAim(){
  const phase=this.grappling?.phase;
  const mounted=phase==='mounted';
  if(this.time>=this.aimAt){
   this.aimAt=this.time+.11;this.grappleTarget=this.findGrapple();
  }
  const target=this.grappleTarget;
  $('reticle').classList.toggle('ready',!!target);
  $('grapple').classList.toggle('ready',!!target);
  $('sword').classList.toggle('hidden',!mounted);
  const hint=$('grapple-hint');
  let label='';
  if(mounted)label='Épée · F';
  else if(phase==='cling')label='En appui';
  else if(phase==='climb')label='Ascension';
  else if(target?.kind==='titan')label=target.rear?'Dos à portée':'Titan à portée';
  hint.textContent=label;hint.classList.toggle('hidden',!label);
 }
 pause(notify=true){if(!['playing','titan'].includes(this.state))return;if(notify&&this.duel?.active)this.duel.send({type:'pause'});this.state='paused';this.adventure?.close();this.pausedAt=performance.now();this.controls.enabled=false;this.controls.reset();$('pause-screen').classList.remove('hidden');}
 resume(notify=true){if(this.state!=='paused')return;if(notify&&this.duel?.active)this.duel.send({type:'resume'});this.pauseTotal+=performance.now()-this.pausedAt;this.state=this.duel?.role==='titan'?'titan':'playing';this.controls.enabled=true;this.last=performance.now();this.previousFrame=this.last;$('pause-screen').classList.add('hidden');this.sound.start().catch(()=>{});}
 menu(){if(this.duel){this.duel.send({type:'quit'});this.duel.close();}this.state='menu';this.invasion?.configure('menu');this.story?.hide();this.adventure?.close();if(this.adventure)this.adventure.stone.visible=false;this.life?.closeDialogue();this.applyPerspective();this.controls.enabled=false;this.controls.reset();this.players?.forEach(p=>p.root.visible=false);this.grappling=null;this.rope&&(this.rope.visible=false);this.player?.hideSword();this.sound.mode='menu';for(const id of ['hud','touch-controls','pause-screen','results'])$(id).classList.add('hidden');$('menu').classList.remove('hidden');$('capture-fade').style.opacity=0;$('vignette').style.opacity=0;this.onIdle?.();}
 preview(index){this.povGear.root.visible=false;this.setCameraLens(false);this.titans.forEach(t=>t.actor.root.visible=false);this.players.forEach((p,i)=>{p.root.visible=i===index;p.root.position.set(0,0,35);p.root.rotation.y=Math.PI*.1;});this.player=this.players[index];this.player.setAnimation('idle');}
 toast(text,seconds=3){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(this.toastTimeout);this.toastTimeout=setTimeout(()=>$('toast').classList.remove('show'),seconds*1000);}
 updatePlayer(dt){const p=this.player.root.position,input=this.controls.vector();
  if(input.x||input.y)this.invasion?.endOpening();
  if(this.life.mounted){ride(this,this.life.mounted,input,dt);return;}
  if(this.grappling){this.updateCable(dt);if(this.state!=='playing')return;}
  else {const speed=input.running?RUN_SPEED:FOOT_SPEED;const move=v3(input.x*Math.cos(this.yaw)-input.y*Math.sin(this.yaw),0,-input.x*Math.sin(this.yaw)-input.y*Math.cos(this.yaw));const moving=move.lengthSq()>.01;let remaining=dt;while(remaining>0){const step=Math.min(.016,remaining);const room=shelterAt(p);p.addScaledVector(move,speed*step).addScaledVector(this.airDrift,step);this.airDrift.multiplyScalar(Math.exp(-step*(this.onGround?3.2:.93)));collide(p);this.life.collideProps(p);const floor=groundAt(p.x,p.z,p.y);const q=stepVertical(p.y,this.velocity,step,floor);const wasGround=this.onGround;p.y=q.y;this.velocity=q.velocity;this.onGround=q.landed;
    if(room && p.y>ceilingAt(room,p)-1.65){p.y=ceilingAt(room,p)-1.65;this.velocity=Math.min(0,this.velocity);}
    if(this.onGround)this.airDrift.set(0,0,0);if(!wasGround&&this.onGround){this.landingTime=.18;this.sound.step(p.y>1);}remaining-=step;}
   if(moving){const goal=Math.atan2(move.x,move.z);const diff=Math.atan2(Math.sin(goal-this.player.root.rotation.y),Math.cos(goal-this.player.root.rotation.y));this.player.root.rotation.y+=diff*Math.min(1,dt*12);this.stepTimer-=dt;if(this.stepTimer<=0&&this.onGround){this.sound.step(p.y>1);this.stepTimer=input.running?.25:.4;}}
   this.landingTime=Math.max(0,(this.landingTime||0)-dt);this.player.setAnimation(this.landingTime>0?'land':!this.onGround?(this.velocity>0?'jump':'fall'):moving?(input.running?'run':'walk'):'idle',moving&&input.running?1.07:1);
  }
  if((input.x||input.y)||this.grappling||!this.onGround)this.seated=false;
  const roll=this.grappling?.phase==='pull'?-input.x*.34:0;
  this.player.root.rotation.z=THREE.MathUtils.damp(this.player.root.rotation.z,roll,8,dt);
  this.player.update(dt,this.time,!!(input.x||input.y)||!!this.grappling);
  if(this.seated){
   this.player.bones.thigh_l?.rotateX(-1.25);
   this.player.bones.thigh_r?.rotateX(-1.25);
   this.player.bones.calf_l?.rotateX(1.40);
   this.player.bones.calf_r?.rotateX(1.40);
   this.player.bones.pelvis?.translateY(-.26/this.player.scale);
  }
  if(this.gestureTime>0){
   this.gestureTime=Math.max(0,this.gestureTime-dt);
   const swing=Math.sin(this.gestureTime/.55*Math.PI);
   this.player.bones.upperarm_r?.rotateX(-.82*swing);
   this.player.bones.lowerarm_r?.rotateX(-.65*swing);
  }
  if(this.pickAnimation){const anim=this.pickAnimation;anim.time+=dt;const u=Math.min(1,anim.time/.4);
   const hand=this.player.point('hand_r');this.player.reach(hand.clone().lerp(anim.from,.62*Math.sin(Math.PI*u)));
   anim.item.mesh.position.copy(anim.from).lerp(this.player.point('hand_r'),u);anim.item.mesh.rotation.z=u*.48;
   if(u===1){anim.item.mesh.visible=false;this.pickAnimation=null;}
  }
 }
 gesture(){this.gestureTime=.55;}
 updateTitans(dt){
  const race=this.duel.active&&this.duel.mode==='race';
  const p=this.player.root.position,shelter=shelterAt(p);
  this.humanTarget??={kind:'human',id:0};
  Object.assign(this.humanTarget,{pos:p,moving:Math.abs(this.velocity)>1||!!this.grappling||(this.life.mounted?.speed??0)>1,active:!this.diagnostics.running&&!this.invasion.testing&&!this.invasion.opening&&!this.invasion.playerGrace&&this.elapsed>2.5});
  const targets=[this.humanTarget];
  if(race&&this.duel.race.remoteState){
   this.rivalTarget??={kind:'human',id:1};
   Object.assign(this.rivalTarget,{pos:this.duel.race.other.root.position,moving:['run','walk'].includes(this.duel.race.other.current),active:this.elapsed>2.5});
   targets.push(this.rivalTarget);
  }else if(this.rivalTarget)this.rivalTarget.active=false;
  this.diagnostics.step();this.titanRuntime.index(targets);
  if(this.duel.active&&this.duel.role!=='human'){this.duel.interpolateTitans(dt);return;}
  const controlled=this.duel.active&&!race?this.duel.t:null;
  if(controlled){this.duel.drive(dt);if(this.state!=='playing')return;}
  if(this.invasion.active)this.invasion.tick(dt);
  let danger=0,spotted=false;
  for(const t of this.titans){
   if(t===controlled||t.role==='reserve')continue;
   if(t.defeated){
    if(t.fallTime>1.25){t.actor.root.visible=false;continue;}
    t.fallTime+=dt;
    const progress=Math.min(1,t.fallTime/1.25);
    t.actor.update(dt,this.time);t.actor.bones.pelvis?.rotateX(.42*Math.sin(progress*Math.PI));t.actor.bones.lowerarm_r?.rotateX(.8*progress);
    t.actor.root.rotation.x=-progress*progress*1.38;
    t.actor.root.position.y=terrain(t.pos.x,t.pos.z)-t.height*.22*progress;
    if(progress===1)t.actor.root.visible=false;
    continue;
   }
   if(this.diagnostics.running&&t.id!==this.diagnostics.titanId)continue;
   let dist=Math.hypot(p.x-t.pos.x,p.z-t.pos.z);
   if(targets[1])dist=Math.min(dist,Math.hypot(targets[1].pos.x-t.pos.x,targets[1].pos.z-t.pos.z));
   const mounted=this.grappling?.target.titan===t&&['climb','mounted'].includes(this.grappling.phase);
   t.simDebt+=dt;
   const simulationCadence=mounted||t.resident||dist<38?0:dist<100?.08:dist<220?.16:.26;
   if(t.simDebt<simulationCadence+(simulationCadence?t.id%7*.009:0))continue;
   const step=t.simDebt;
   t.simDebt=0;
   if(this.invasion.active&&this.invasion.entry(t,step))continue;
   const b=mounted||this.diagnostics.running&&t.id!==this.diagnostics.titanId?t.behavior:thinkTitan(t,this.time,dist,this.titanRuntime);
   const running=b.state==='pursue'||b.state==='attack'&&!!b.goal||b.state==='search-shelter'&&!!b.goal;
   t.chasing=running;
   let moving=false;
   if(!mounted&&b.goal){
    moving=this.moveTitan(t,b.goal,step,running);
   }else if(b.attack){
    const focus=b.attack.kind==='grab'?(t.resident?.origin??b.attack.target.pos):b.attack.house;
    this.faceTitan(t,focus,step,8);
   }else if(b.state==='inspect'&&b.target)this.faceTitan(t,b.target.pos,step,4);
   t.actor.setAnimation(moving?(running?'run':'walk'):(b.state==='observe'||b.state==='inspect'?'idle_look':'idle'),running?1.18+t.id%4*.1:.65+t.id%4*.11);
   advanceGait(t,step,moving?t.movedSpeed*step:0);
   if(t.transit&&t.index>=t.advanceIndex)t.transit=false;
   if(moving){t.step-=step;if(t.step<=0){if(dist<72)this.city.spatial('step',t.pos);if(dist<23&&this.dust)this.kickDust(t);t.step=running?.31:1.02;if(dist<18)this.cameraShake=Math.max(this.cameraShake||0,.035*(1-dist/18));}}
   const pursuingPlayer=running&&b.target===this.humanTarget;
   spotted||=pursuingPlayer;
   if(!shelter&&!this.invasion.playerGrace)danger=Math.max(danger,pursuingPlayer?.8:Math.max(0,1-dist/(t.detect+3))*.4);
   if(this.diagnostics.running||this.invasion.testing||mounted||b.attack||b.state==='react-hit')continue;
   for(const target of targets){
    const hooked=this.grappling?.target.titan===t,front=facingDot(t,target.pos)>.12;
    if(this.invasion.balancedSolo&&target.id===0&&
       (!this.invasion.canHuntPlayer()||(!hooked&&b.target!==target)))continue;
    if(target.id===1&&b.target!==target)continue;
    if((!target.active&&!(target.id===0&&hooked))||shelterAt(target.pos))continue;
    const d=Math.hypot(target.pos.x-t.pos.x,target.pos.z-t.pos.z);
    const y=target.pos.y-t.pos.y;
    if(d>=1.15+t.height*.115||y>=t.height*(front?.98:.71)||(hooked&&!front)||!this.titanRuntime.line(t,target.pos,.65))continue;
    this.titanRuntime.attacks++;
    if(target.id===1)this.duel.race.end(1);else this.capture(t);
    return;
   }
  }
  this.danger=danger||controlled&&this.danger*.97||0;
  $('shelter-label').classList.toggle('hidden',!shelter);
  $('danger').classList.toggle('hidden',!spotted);
  $('vignette').style.opacity=String(Math.max(0,danger-.25)*.65);
 }
 faceTitan(t,p,dt,speed){
  const yaw=t.actor.root.rotation.y,angle=Math.atan2(p.x-t.pos.x,p.z-t.pos.z)-yaw;
  t.actor.root.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*speed);
 }
 moveTitan(t,goal,dt,running){
  const r=t.radius,waypoint=this.routes.next(t,goal,this.time,r);
  const direction=v3(waypoint.x-t.pos.x,0,waypoint.z-t.pos.z),d=direction.length();
  if(d<.38)return false;
  const burst=t.profile.gait===5||t.profile.gait===7?.83+.36*(.5+.5*Math.sin(this.time*.69+t.phase))**3:1;
  const speed=(running?t.chaseSpeed*this.invasion.speedFactor(t):Math.max(t.speed,t.transit?(t.marchRange?5.4:t.advanceIndex>2?4.25:2.45):0))*t.behavior.profile.pace*burst*(this.invasion.active&&running?1.13:1);
  t.momentum=THREE.MathUtils.damp(t.momentum,speed,running?6:4,dt);
  const travel=Math.min(d,t.momentum*dt),steps=Math.max(1,Math.ceil(travel/.28)),next=t.pos.clone();
  for(let i=0;i<steps;i++){
   next.addScaledVector(direction,travel/(steps*d));next.y=terrain(next.x,next.z);collide(next,r,true);
  }
  const moved=Math.hypot(next.x-t.pos.x,next.z-t.pos.z);
  if(moved>travel*.23){this.faceTitan(t,next,dt,running?5:3);t.pos.copy(next);t.movedSpeed=moved/Math.max(.001,dt);t.behavior.blocked=0;return true;}
  t.behavior.blocked+=dt;
  if(t.behavior.blocked>.65){titanBlocked(t,this.time);if(!t.behavior.target)t.index=(t.index+1)%t.path.length;}
  return false;
 }
 animateTitan(t,dt){
  if(!t.actor.rig || !t.actor.model.visible || t.resident)return;
  t.animDebt+=dt;
  const cadence=t.viewDistance<23?0:t.viewDistance<38?.045:.08;
  if(t.animDebt<cadence)return;
  const animate=t.animDebt;
  t.animDebt=0;
  const moving=['walk','run'].includes(t.actor.current);
  if(moving){
   const clip=t.actor.rig.actions[t.actor.current];
   const offset=clip.getClip().duration;
   clip.time=THREE.MathUtils.euclideanModulo(t.stride/(2*Math.PI),1)*offset;
   clip.timeScale=0;
  }
  t.actor.update(animate,this.time);
  t.actor.titan.express(titanFaces[t.behavior.state]??t.profile.expression,animate);
  if(!t.behavior.attack)poseTitanGait(t,terrain);
  if(t.behavior.state==='observe'||t.behavior.state==='search')t.actor.bones.head?.rotateY(Math.sin(this.time*.85+t.phase)*.38);
 }
 updateEggs(dt){const p=this.player.root.position;for(let i=0;i<this.eggMeshes.length;i++){const o=this.eggMeshes[i],egg=o.userData.egg;if(egg.collected)continue;o.rotation.y+=dt*.8;o.position.y=egg.y+Math.sin(this.time*2+i)*.09;const dx=p.x-o.position.x,dz=p.z-o.position.z,dy=p.y+.8-o.position.y;if(dx*dx+dz*dz<1.05**2&&Math.abs(dy)<1.2){if(this.duel?.active&&this.duel.mode==='race'){if(this.duel.role==='human')this.duel.race.take(0,i);continue;}egg.collected=true;o.visible=false;this.collected++;this.score+=EGG_TYPES[egg.tier].points;this.sound.collect(egg.tier);this.burst(o.position,egg.tier);$('score').textContent=String(this.score);$('egg-count').textContent=String(this.collected);const pop=$('pickup-pop');pop.textContent=`+${EGG_TYPES[egg.tier].points}`;pop.classList.remove('animate');void pop.offsetWidth;pop.classList.add('animate');if(egg.tier===3)this.toast('Œuf légendaire ! +100 points',2.2);if(this.collected===this.eggs.length)this.toast('Tous les œufs sont réunis ! Survis jusqu’au signal.',4);}}
 }
 createParticles(){const count=120,p=new Float32Array(count*3);this.particleData=Array.from({length:count},()=>({life:0,v:v3()}));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));this.particleMesh=new THREE.Points(g,new THREE.PointsMaterial({color:0xffd58d,size:.1,transparent:true,opacity:.85,depthWrite:false}));this.particleMesh.frustumCulled=false;this.scene.add(this.particleMesh);
 const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d'),g0=ctx.createRadialGradient(16,16,1,16,16,16);
 g0.addColorStop(0,'rgba(217,200,168,.65)');g0.addColorStop(1,'rgba(217,200,168,0)');ctx.fillStyle=g0;ctx.fillRect(0,0,32,32);
 const texture=new THREE.CanvasTexture(c);this.dust=Array.from({length:12},()=>{
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));sprite.visible=false;this.scene.add(sprite);return sprite;});this.dustIndex=0;
 }
 kickDust(t){const sprite=this.dust[this.dustIndex++%this.dust.length];sprite.userData.life=1;sprite.visible=true;
  const sign=this.dustIndex%2?1:-1;sprite.position.copy(t.pos);sprite.position.x+=Math.cos(t.actor.root.rotation.y)*t.height*.065*sign;
  sprite.position.z-=Math.sin(t.actor.root.rotation.y)*t.height*.065*sign;sprite.position.y=.18;sprite.scale.setScalar(.9);
 }
 burst(pos,tier){let n=0;const a=this.particleMesh.geometry.attributes.position;for(let i=0;i<this.particleData.length&&n<24;i++){const d=this.particleData[i];if(d.life>0)continue;d.life=.65+Math.random()*.4;d.v.set((Math.random()-.5)*3,1+Math.random()*2,(Math.random()-.5)*3);a.setXYZ(i,pos.x,pos.y,pos.z);n++;}a.needsUpdate=true;}
 updateParticles(dt){for(const s of this.dust){if(!s.visible)continue;s.userData.life-=dt*1.7;
  s.visible=s.userData.life>0;s.material.opacity=Math.max(0,s.userData.life)*.65;s.scale.addScalar(dt*1.9);s.position.y+=dt*.72;}const a=this.particleMesh.geometry.attributes.position;for(let i=0;i<this.particleData.length;i++){const d=this.particleData[i];d.life-=dt;if(d.life>0){d.v.y-=dt*3;a.setXYZ(i,a.getX(i)+d.v.x*dt,a.getY(i)+d.v.y*dt,a.getZ(i)+d.v.z*dt);}else a.setXYZ(i,0,-100,0);}a.needsUpdate=true;}
 capture(t){if(this.state!=='playing'||t.role==='reserve')return;
  if(this.adventure.active&&!this.adventure.damage(38,t))return;
  if(!this.invasion.canHuntPlayer()){if(this.grappling){this.releaseCable();this.velocity=2;}return;}
  this.life?.releaseMount();this.life?.closeDialogue();if(this.duel?.active&&this.duel.mode==='race'){this.releaseCable();this.duel.race.caught(t);return;}this.releaseCable();this.state='capture';$('toast').classList.remove('show');this.povGear.root.visible=false;this.capturedBy=t;this.captureT=0;this.bit=false;t.actor.setDetail?.(true);t.actor.titan.express('neutral',2);t.actor.facial.forEach(part=>part.visible=true);t.jaw??=prepareJaw(t.actor);this.bites.reset();this.captureStart=this.player.root.position.clone();this.captureCamera=this.camera.position.clone();this.capturePlayerRot=this.player.root.rotation.y;this.captureFeet=[t.actor.point('foot_l'),t.actor.point('foot_r')];this.controls.enabled=false;this.controls.reset();$('touch-controls').classList.add('hidden');$('danger').classList.add('hidden');$('grapple-hint').classList.add('hidden');this.sound.capture();this.player.setAnimation('fall');const d=this.captureStart.clone().sub(t.pos);t.actor.root.rotation.y=Math.atan2(d.x,d.z);this.sound.noiseHit(.2,.5,180);}
 updateCapture(dt){this.captureT+=dt/(new URLSearchParams(location.search).has('cinema')?4:1);const t=this.capturedBy,a=t.actor,h=t.height,ct=this.captureT;const smooth=x=>{x=THREE.MathUtils.clamp(x,0,1);return x*x*(3-2*x);};a.setAnimation('idle');a.update(dt,this.time);const bend=smooth(ct/.8)*(1-smooth((ct-1.3)/1.8));if(a.bones.pelvis){const parent=a.bones.pelvis.parent,offset=v3(0,-h*.18*bend,0).applyQuaternion(parent.getWorldQuaternion(new THREE.Quaternion()).invert()).divide(parent.getWorldScale(v3()));a.bones.pelvis.position.add(offset);}if(a.bones.spine_02)a.bones.spine_02.rotation.x+=.48*bend;if(a.bones.spine_03)a.bones.spine_03.rotation.x+=.22*bend;a.solveIK('foot_l',['calf_l','thigh_l'],this.captureFeet[0],4);a.solveIK('foot_r',['calf_r','thigh_r'],this.captureFeet[1],4);let handTarget=this.captureStart.clone().add(v3(0,1,0));const opening=jawAt(ct);a.bones.head?.rotateX(-.22*opening+.19*smooth((ct-BITE_TIME)/.15));t.jaw.open(opening);
  const mouth=t.jaw.mouth(),front=v3(Math.sin(a.root.rotation.y),0,Math.cos(a.root.rotation.y));
  if(ct>=BITE_TIME&&!this.bit){this.bit=true;this.sound.bite(this.settings.intense&&!this.duel.active);if(this.settings.intense&&!this.duel.active)this.bites.hit(mouth,a.root.rotation.y,Math.max(.65,h/9));}
  this.bites.update(dt,this.settings.pov);
  if(ct>1.15){const k=smooth((ct-1.15)/2.3);const wristSide=v3(front.z,0,-front.x);
   const grip=mouth.clone().addScaledVector(front,.26).addScaledVector(wristSide,-Math.min(.38,h*.045)).add(v3(0,-.54,0));handTarget.lerp(grip,k);handTarget.y+=Math.sin(k*Math.PI)*h*.13;}
  a.reach(handTarget);for(const name of ['index_01_r','index_02_r','middle_01_r','middle_02_r','ring_01_r','pinky_01_r'])if(a.bones[name])a.bones[name].rotateX(.45*smooth((ct-.9)/.5));const hand=a.point('hand_r');if(ct>1.1){const gripPoint=hand.clone().add(v3(0,-.8,0));this.player.root.position.copy(this.captureStart).lerp(gripPoint,smooth((ct-1.1)/.35));this.player.root.rotation.y=this.capturePlayerRot+Math.sin(ct*2)*.15;this.player.root.rotation.z=Math.sin(ct*4)*.12+.25*smooth((ct-1.2)/1.7);}this.player.update(dt,this.time);
  const impact=smooth((ct-BITE_TIME)/.08)*(1-smooth((ct-BITE_TIME-.08)/.23));
  if(ct>BITE_TIME+.14&&!this.settings.pov)this.player.root.visible=false;
  if(this.settings.pov===true&&this.duel?.role!=='titan'){
   const eye=this.player.root.position.clone();eye.y+=this.player.height*.92;
   // Keep the lens in front of the face as the hand rises, then fade the shot.
   const front=v3(Math.sin(a.root.rotation.y),0,Math.cos(a.root.rotation.y));
   const gap=eye.clone().sub(mouth).dot(front);
   const gapMin=Math.max(.47,h*.091);if(gap<gapMin)eye.addScaledVector(front,gapMin-gap);
   const side=v3(front.z,0,-front.x),lift=smooth((ct-1.25)/1.7);
   eye.addScaledVector(side,Math.min(.95,h*.115)*lift);eye.addScaledVector(front,h*.047*lift);eye.y-=.23*lift;
   this.camera.position.copy(eye);if(!this.settings.stable)this.camera.position.addScaledVector(front,.23*impact);
   const targetRotation=new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().lookAt(eye,mouth,this.camera.up));
   this.camera.quaternion.slerp(targetRotation,1-Math.exp(-dt*(ct>2?14:6)));
   this.camera.updateMatrixWorld();
  }else{
   const focus=this.captureStart.clone().lerp(mouth,smooth((ct-.4)/3.6));focus.y+=.6;const front=v3(Math.sin(a.root.rotation.y),0,Math.cos(a.root.rotation.y)),side=v3(front.z,0,-front.x);const desired=t.pos.clone().addScaledVector(front,h*.85).addScaledVector(side,Math.min(4.3,h*.45));desired.y=h*.6;desired.lerp(this.captureCamera,1-smooth(ct/.9));this.camera.position.lerp(desired,Math.min(1,dt*4));this.camera.lookAt(focus);
  }
  $('vignette').style.opacity=String(Math.min(.7,ct*.16));if(new URLSearchParams(location.search).has('diagnostics'))$('fps').textContent=`Capture ${ct.toFixed(1)} · tête ${mouth.y.toFixed(1)} m · main ${hand.y.toFixed(1)} m · caméra ${this.camera.position.y.toFixed(1)} m`;const fadeAt=3.89;if(ct>fadeAt)$('capture-fade').style.opacity=String(smooth((ct-fadeAt)/.55));if(ct>4.65){this.player.root.rotation.z=0;if(this.duel?.role!=='titan')this.finish(false);}}
 finish(won){this.duel?.ending(won);if(this.state==='result')return;this.releaseCable();this.state='result';this.adventure?.close();this.povGear.root.visible=false;this.bites?.reset();this.controls.enabled=false;this.controls.reset();$('touch-controls').classList.add('hidden');this.sound.mode='result';if(won){this.sound.success();this.burst(this.player.root.position.clone().add(v3(0,1,0)),3);$('capture-fade').style.opacity='0';}this.onEnd({won,score:this.score,eggs:this.collected,seconds:Math.min(ROUND_SECONDS,this.elapsed),character:this.selected});}
 setCameraLens(pov){
  const fieldOfView=pov?68:58;
  if(this.camera.fov!==fieldOfView){this.camera.fov=fieldOfView;this.camera.updateProjectionMatrix();}
 }
 applyPerspective(){
  const pov=this.settings.pov===true;
  $('pov-toggle').setAttribute('aria-pressed',String(pov));
  if(!this.player || !this.povGear)return;
  const inRound=['playing','paused','capture'].includes(this.state);
  this.setCameraLens(inRound && pov);
  this.povGear.root.visible=inRound && pov && this.state!=='capture';
  if(!inRound)return;
  this.player.root.visible=!pov;
  if(this.state!=='capture'){
   this.updateCamera(0,true);
   this.aimAt=0;
   this.updateAim();
  }
 }
 updateCableOrigin(){
  if(!this.grappling || !this.rope.visible)return;
  const origin=this.povGear.root.visible?this.povGear.guide.getWorldPosition(v3()):
   this.player.root.position.clone().add(v3(0,.98,0));
  const position=this.rope.geometry.attributes.position;
  position.setXYZ(0,origin.x,origin.y,origin.z);position.needsUpdate=true;
 }
 updateCamera(dt,snap=false){
  if(!this.player)return;
  if(this.state==='playing'&&this.invasion?.openingView())return;
  if(this.settings.pov===true && (this.state==='playing'||this.state==='paused')){
   placeAtEyes(this.camera,this.player,this.yaw,this.pitch);
   this.povGear.update(this.grappling,this.bladesDrawn);this.updateCableOrigin();return;
  }
  const p=this.player.root.position,focus=p.clone().add(v3(0,1.37,0));
  const room=shelterAt(p),distance=room?2.05:4.7;
  const orbit=v3(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch));
  const right=v3(Math.cos(this.yaw),0,-Math.sin(this.yaw));
  const desired=focus.clone().addScaledVector(orbit,distance).addScaledVector(right,room?.32:.77);
  const offset=desired.clone().sub(focus);
  if(this.raycaster && this.cameraSolids){
   this.raycaster.far=offset.length();this.raycaster.set(focus,offset.normalize());
   const hit=this.raycaster.intersectObjects(this.world.candidates(this.raycaster),false)[0];
   if(hit)desired.copy(focus).addScaledVector(offset,Math.max(.08,hit.distance-.22));
  }
  if(snap||room!==this.cameraRoom)this.camera.position.copy(desired);
  else this.camera.position.lerp(desired,1-Math.exp(-dt*18));
  this.cameraRoom=room;this.camera.position.y=Math.max(this.camera.position.y,terrainMeshHeight(this.camera.position.x,this.camera.position.z)+.16);
  if(!this.settings.stable&&this.cameraShake>.002){this.camera.position.x+=(Math.random()-.5)*this.cameraShake;this.cameraShake*=Math.exp(-dt*12);}
  this.camera.lookAt(this.camera.position.clone().sub(orbit));if(!this.settings.stable&&this.grappling?.phase==='pull')this.camera.rotateZ(-this.controls.vector().x*.045);this.camera.updateMatrixWorld();this.updateCableOrigin();
 }
 applyQuality(){
  this.graphics=graphicsConfig(this.settings,{mobile:this.mobile,software:this.software,safe:this.forceSafe||this.android&&this.settings.quality==='low'});
  const shadows={off:0,low:1024,high:2048,ultra:4096};
  const size=Math.min(shadows[this.graphics.shadows],this.renderer.capabilities.maxTextureSize);
  this.renderer.shadowMap.enabled=this.sun.castShadow=size>0;
  if(size&&size!==this.sun.shadow.mapSize.x){
   this.sun.shadow.mapSize.set(size,size);
   this.sun.shadow.map?.dispose();this.sun.shadow.map=null;
  }
  const span={off:0,low:32,high:47,ultra:61}[this.graphics.shadows];
  const camera=this.sun.shadow.camera;
  Object.assign(camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:155});
  camera.updateProjectionMatrix();
  this.sky.detail.value={off:0,low:1,high:2}[this.graphics.effects];
  this.camera.far=viewDistances[this.graphics.distance].far;
  this.world?.setTextureQuality(this.graphics.textures);
  this.resize(true);
 }
 updateLighting(){
  const p=this.player.root.position,room=shelterAt(p);
  const lantern=this.adventure?.active&&this.adventure.fixtures.find(f=>f.glow?.visible&&f.p.distanceToSquared(p)<24);
  this.lamplight.intensity=room?8.5:lantern?3.5:0;
  if(room)this.lamplight.position.set(room.x+1.1,Math.max(room.base+2.55,p.y+1.3),room.z+1.6);
  else if(lantern)this.lamplight.position.copy(lantern.p).y+=.72;
  const alarm=this.invasion?.balancedSolo&&this.invasion.breachOpen?Math.max(0,(this.elapsed-this.invasion.waves[0].at)/32):0;
  this.sky.alarm.value=THREE.MathUtils.clamp(alarm,0,1);
  if(this.sun.castShadow){
   const focus=this.state==='titan'?this.camera.position:p;
   const cell=this.sun.shadow.camera.right*2/this.sun.shadow.mapSize.x;
   this.sun.target.position.set(Math.round(focus.x/cell)*cell,focus.y,Math.round(focus.z/cell)*cell);
   this.sun.position.copy(this.sun.target.position).add(this.sunOffset);
  }
 }
 titanVisibility(camera,quality,hideHunter=true){
  this.titanRendering.update(camera,quality,hideHunter);
 }
 resize(reset=false){
  const bounds=resolutionBounds(this.graphics,innerWidth,innerHeight,devicePixelRatio||1,this.bufferLimits,this.software);
  const initial=reset?(this.graphics.adaptive&&(this.mobile||this.software)?Math.min(bounds.max,.95):bounds.max):this.resolution.ratio;
  this.resolution.reset(bounds.max,bounds.min,this.graphics.adaptive,this.graphics.target,initial);
  this.renderer.setPixelRatio(this.resolution.ratio);
  this.camera.aspect=innerWidth/(this.duel?.shared?2:1)/innerHeight;this.camera.updateProjectionMatrix();
  this.renderer.setSize(innerWidth,innerHeight,false);
  if(innerHeight>innerWidth&&this.state==='playing')this.pause();
 }
 frame(now){requestAnimationFrame(this.frame);const frameSeconds=(now-this.last)/1000;const dt=THREE.MathUtils.clamp(frameSeconds,0,.25);this.last=now;if(this.state!=='paused')this.time+=dt;this.fps=.9*this.fps+.1/Math.max(.001,(now-(this.previousFrame||now-16.7))/1000);this.previousFrame=now;
  if(this.state==='playing'){this.elapsed=(now-this.roundStart-this.pauseTotal)/1000;this.updatePlayer(dt);if(this.state==='playing'){this.updateEggs(dt);this.updateTitans(dt);}this.updateParticles(dt);if(this.state==='playing'){this.story.tick(dt);this.adventure.tick(dt);this.updateCamera(dt);this.updateAim();this.supplyHud();if(this.elapsed>=ROUND_SECONDS){if(!this.duel.active||this.duel.mode!=='race')this.finish(true);else if(this.duel.role==='human')this.duel.race.end(null);}}const remaining=ROUND_SECONDS-this.elapsed;$('timer').textContent=formatTime(remaining);$('timer').classList.toggle('urgent',remaining<=30);this.sound.update(true,this.danger); }
  if(['playing','titan'].includes(this.state)&&this.resolution.sample(frameSeconds,this.fps)){
   this.renderer.setPixelRatio(this.resolution.ratio);
  }
  if(this.state==='titan'){this.duel.view(dt);}
  else if(this.state==='capture'){this.updateCapture(dt);this.updateParticles(dt);}
  else if(this.state==='preview'){this.player.update(dt,this.time);this.camera.position.set(1.1,1.45,38.6);this.camera.lookAt(1.0,1.05,35);}
  else if(this.state==='result'){this.updateParticles(dt);this.sound.update(false);}
  else if(this.state==='paused'){this.sound.update(false);}
  if(this.city&&['playing','titan'].includes(this.state)){
   for(const t of this.titans){
    if(!t.defeated&&t.role!=='reserve'&&!(this.duel.active&&this.duel.mode==='hunt'&&this.duel.t===t))this.animateTitan(t,dt);
   }
   this.city.tick(dt,!this.duel.active||this.duel.role==='human');this.life.tick(dt,!this.duel.active||this.duel.role==='human');
   if(this.invasion.active){this.bites.update(dt,false);this.invasion.watch(dt);}
   if(this.duel?.active&&this.duel.mode==='race'){this.duel.race.other.update(dt,this.time);this.life.poseRemote(this.duel.race.other,1-this.life.index);}
  }else if(this.city){this.city.chips.count=0;for(const {batch} of this.city.parts)batch.count=0;for(const rig of this.city.detail)rig.pivot.visible=false;}
  this.duel?.tick(now);
  if(this.state!=='menu'&&this.state!=='loading'){const level=this.safeMode||this.graphics.distance==='near'?'low':this.settings.quality==='ultra'?'high':this.settings.quality;
   const elevation=THREE.MathUtils.smoothstep(this.camera.position.y,13,52);
   this.scene.fog.density=THREE.MathUtils.lerp(this.graphics.distance==='near'?.0045:.0035,.00165,elevation);const visitors=this.city.people.filter(n=>!n.dead&&!n.held).map(n=>n.p);
   visitors.push(...this.life.entities.filter(e=>e.kind==='éclaireur').map(e=>e.p));
   if(this.duel.active&&this.duel.mode==='race'&&this.duel.race.other)visitors.push(this.duel.race.other.root.position);
   this.world?.refresh(this.camera,level,this.player.root.position,dt,visitors,this.graphics);
   this.titanVisibility(this.camera,level);
   this.updateLighting();
   const p=this.player.root.position;
   if(this.state==='playing'){const district=districtAt(p.x,p.z);if(this.district!==district){$('compass').textContent=district;this.district=district;}}
   if(this.duel?.shared&&this.state==='playing')this.duel.renderShared(level,dt);else this.renderer.render(this.scene,this.camera);}
  document.body.dataset.gameState=this.state;if(this.state==='playing'||this.state==='capture'){document.body.dataset.playerPosition=this.player.root.position.toArray().map(n=>n.toFixed(2)).join(',');document.body.dataset.collected=String(this.collected);document.body.dataset.score=String(this.score);document.body.dataset.fps=this.fps.toFixed(0);}
  this.radar?.update(this);
  this.diagnostics?.draw();
 }
}

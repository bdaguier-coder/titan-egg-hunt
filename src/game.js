import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {Actor} from './actors.js';
import {createWorld,eggSites,collide,groundAt,shelterAt,ROOM_HEIGHT} from './world.js';
import {Controls} from './input.js';
import {Soundscape} from './audio.js';
import {chooseEggs,EGG_TYPES,ROUND_SECONDS,formatTime} from './rules.js';
import {CABLE_RANGE,aimedTarget,cableAnchor,canSeePlayer,facingDot,napePosition,surfaceLanding} from './traversal.js';
import {FirstPersonGear,placeAtEyes} from './pov.js';
import {setGameFullscreen} from './fullscreen.js';
import {stepVertical} from './physics.js';
const $=id=>document.getElementById(id),v3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export class Game {
 constructor(settings,onEnd){this.settings=settings;this.onEnd=onEnd;this.state='loading';this.selected=0;this.elapsed=0;this.score=0;this.collected=0;this.time=0;this.yaw=0;this.pitch=.18;this.velocity=0;this.onGround=true;this.grappling=null;this.airDrift=v3();this.aimAt=0;this.aimRay=new THREE.Raycaster();this.sound=new Soundscape();this.eggMeshes=[];this.particles=[];this.titans=[];this.stepTimer=0;this.fps=60;this.lowFrames=0;
  this.scene=new THREE.Scene();this.scene.fog=new THREE.FogExp2(0xaebdb6,.0085);this.camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,320);
  this.renderer=new THREE.WebGLRenderer({canvas:$('game-canvas'),antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.quality=settings.quality;this.applyQuality();
  this.scene.add(new THREE.HemisphereLight(0xd6e9f1,0x83715a,1.7));this.sun=new THREE.DirectionalLight(0xffd69d,2.5);this.sun.position.set(-30,58,24);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);Object.assign(this.sun.shadow.camera,{left:-65,right:65,top:65,bottom:-65,near:1,far:150});this.sun.shadow.bias=-.00025;this.sun.shadow.normalBias=.08;this.scene.add(this.sun);this.applyQuality();
  this.scene.add(new THREE.AmbientLight(0xa6b9b4,.25));this.makeSky();
  this.controls=new Controls((dx,dy)=>{this.yaw-=dx*settings.sensitivity;this.pitch=THREE.MathUtils.clamp(this.pitch+dy*settings.sensitivity,-1.25,1.18);},(a,point)=>this.action(a,point));window.addEventListener('resize',()=>this.resize());document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.state==='playing')this.pause();});this.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();this.pause();$('fatal-message').textContent='La tablette a interrompu l’affichage 3D. Ferme les autres onglets puis recharge le jeu.';$('fatal').classList.remove('hidden');});
  this.last=performance.now();this.frame=this.frame.bind(this);requestAnimationFrame(this.frame);this.raycaster=new THREE.Raycaster();
 }
 async load(progress){const manager=new THREE.LoadingManager();manager.onProgress=(url,loaded,total)=>progress(Math.min(.85,.1+.75*loaded/Math.max(total,1)),'Préparation des personnages…');const loader=new GLTFLoader(manager);let [sarah,lou,titan,world]=await Promise.all([loader.loadAsync('./assets/models/explorer-sarah.glb'),loader.loadAsync('./assets/models/explorer-lou.glb'),loader.loadAsync('./assets/models/titan.glb'),createWorld(this.scene)]);this.world=world;this.players=[new Actor(sarah,{female:true}),new Actor(lou,{female:true,variant:1})];this.players.forEach(p=>{this.scene.add(p.root);p.root.visible=false;});this.player=this.players[0];
  this.scene.add(this.camera);
  this.povGear=new FirstPersonGear(this.camera,this.player.sword);
  const heights=[5.8,8.2,11.5,14.5];for(let i=0;i<4;i++){let actor=new Actor(titan,{height:heights[i],variant:i});this.scene.add(actor.root);this.titans.push({actor,height:heights[i],id:i,pos:actor.root.position,path:[],index:0,speed:.65+i*.18,detect:[10.5,12,13,14][i],chasing:0,step:0,phase:Math.random()*6});}
  this.makeEggMaterials();this.createParticles();this.rope=new THREE.Line(new THREE.BufferGeometry().setFromPoints([v3(),v3()]),new THREE.LineBasicMaterial({color:0xbfc5ba}));this.rope.visible=false;this.scene.add(this.rope);this.rope.frustumCulled=false;this.cameraSolids=world.anchors;this.state='menu';progress(1,'Prêt à explorer · 36 œufs à retrouver');this.resetTitans();this.resize();this.updateCamera(.016,true);
 }
 makeSky(){const g=new THREE.SphereGeometry(210,24,12),m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{top:{value:new THREE.Color(0x7cacc2)},bottom:{value:new THREE.Color(0xe7d6b8)}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 v;uniform vec3 top;uniform vec3 bottom;void main(){float h=normalize(v).y;vec3 c=mix(bottom,top,pow(max(h,0.),.55));float cloud=sin(v.x*.034+sin(v.z*.03)*2.)*sin(v.z*.022+1.);c=mix(c,vec3(.88,.89,.85),smoothstep(.38,.86,cloud)*smoothstep(.0,.18,h)*.34);gl_FragColor=vec4(c,1.);}'});this.scene.add(new THREE.Mesh(g,m));}
 makeEggMaterials(){this.eggMaterials=EGG_TYPES.map((type,tier)=>{const c=document.createElement('canvas');c.width=256;c.height=512;const ctx=c.getContext('2d');ctx.fillStyle=type.color;ctx.fillRect(0,0,256,512);ctx.strokeStyle=tier===3?'#d4ab53':'#fff0c7';ctx.lineWidth=tier>1?5:3;for(let y=50;y<480;y+=90){ctx.beginPath();for(let x=-10;x<280;x+=16){let yy=y+Math.sin(x/256*Math.PI*8)*(tier===0?7:15);x===-10?ctx.moveTo(x,yy):ctx.lineTo(x,yy);}ctx.stroke();for(let x=16;x<256;x+=32){ctx.beginPath();ctx.arc(x,y+38,tier===3?5:3,0,Math.PI*2);ctx.fillStyle=tier>1?'#fff6d7':'#e7d79f';ctx.fill();}}if(tier===3){for(let x=0;x<4;x++){ctx.save();ctx.translate(x*64+32,245);ctx.rotate(Math.PI/4);ctx.strokeRect(-14,-14,28,28);ctx.restore();}}
   const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:tex,roughness:tier>1?.3:.48,metalness:tier>1?.5:.12,emissive:type.color,emissiveIntensity:tier===3?.4:.12});});
  const pts=[];for(let i=0;i<=24;i++){const t=i/24,a=t*Math.PI,r=Math.sin(a)*(.35-.075*Math.cos(a));pts.push(new THREE.Vector2(r,.47+.47*Math.cos(a)));}this.eggGeometry=new THREE.LatheGeometry(pts,20);this.eggGeometry.computeVertexNormals();
 }
 spawnEggs(){for(const o of this.eggMeshes)this.scene.remove(o);this.eggMeshes=[];this.eggs=chooseEggs(eggSites);for(const egg of this.eggs){const g=new THREE.Group(),mesh=new THREE.Mesh(this.eggGeometry,this.eggMaterials[egg.tier]);mesh.position.y=-.35;mesh.castShadow=true;g.add(mesh);const ring=new THREE.Mesh(new THREE.TorusGeometry(.46,.015,4,28),new THREE.MeshBasicMaterial({color:EGG_TYPES[egg.tier].color,transparent:true,opacity:.45}));ring.rotation.x=Math.PI/2;ring.position.y=-.31;g.add(ring);g.position.set(egg.x,egg.y,egg.z);g.userData.egg=egg;this.scene.add(g);this.eggMeshes.push(g);}}
 resetTitans(){const paths=[[[0,22],[0,12],[9,12],[0,22]],[[25,-2],[25,-12],[25,-2]],[[0,-45],[0,-25],[9,-21],[0,-25]], [[-25,-11],[-25,13],[-25,-11]]];for(const t of this.titans){t.path=paths[t.id].map(([x,z])=>v3(x,0,z));t.index=0;t.lastSeen=v3();t.sees=false;t.lookAtTime=0;t.defeated=false;t.fallTime=0;t.actor.root.rotation.x=0;t.pos.copy(t.path[0]);t.pos.z+=(Math.random()-.5)*4;t.chasing=0;t.actor.root.rotation.y=t.id%2?Math.PI:0;t.actor.setAnimation(t.id===1?'idle_look':'walk',.7);t.step=0;}}
 start(character=0){if(!this.players)return;this.selected=character;this.titans.forEach(t=>t.actor.root.visible=true);this.players.forEach((p,i)=>p.root.visible=i===character);this.player=this.players[character];this.player.root.position.set(0,0,49);this.player.root.rotation.set(0,Math.PI,0);this.yaw=0;this.pitch=.04;this.velocity=0;this.onGround=true;this.elapsed=0;this.roundStart=performance.now();this.pauseTotal=0;this.score=0;this.collected=0;this.capturedBy=null;this.grappling=null;this.airDrift.set(0,0,0);this.aimAt=0;this.releaseCable();this.onGround=true;$('shelter-label').classList.add('hidden');$('grapple-hint').classList.add('hidden');this.controls.reset();this.controls.enabled=true;this.sound.mode='play';this.spawnEggs();this.resetTitans();this.state='playing';this.applyPerspective();this.last=performance.now();this.danger=0;$('danger').classList.add('hidden');$('capture-fade').style.opacity=0;$('vignette').style.opacity=0;$('timer').classList.remove('urgent');$('results').classList.add('hidden');$('pause-screen').classList.add('hidden');$('menu').classList.add('hidden');$('hud').classList.remove('hidden');$('touch-controls').classList.remove('hidden');$('egg-count').textContent='0';$('score').textContent='0';this.updateCamera(.016,true);this.toast('Touche un point pour lancer le grappin · Glisse pour regarder',5);this.sound.start().then(()=>this.sound.configure(this.settings.sound,this.settings.music)).catch(()=>{});this.tryFullscreen();}
 tryFullscreen(){if(this.settings.fullscreen)setGameFullscreen(true,false);}
 action(action,screenPoint){
  if(action==='pause'){if(this.state==='playing')this.pause();else if(this.state==='paused')this.resume();return;}
  if(this.state!=='playing')return;
  if(action==='sword'){
   if(this.grappling?.phase==='mounted' && !this.grappling.striking){
    this.grappling.striking=true;this.grappling.strikeTime=0;
    this.player.swingSword();this.sound.noiseHit(.13,.2,2600);
   }
   return;
  }
  if(action==='jump'){
   if(this.grappling){
    const direction=this.grappling.velocity.clone().multiplyScalar(.42).clampLength(0,10);
    this.releaseCable();this.airDrift.copy(direction);this.airDrift.y=0;
    this.velocity=Math.max(6,direction.y+3);this.onGround=false;this.sound.jump();
   }else if(this.onGround){this.velocity=8.2;this.onGround=false;this.player.setAnimation('jump');this.sound.jump();}
   return;
  }
  if(action!=='grapple'||this.grappling?.striking)return;
  const target=this.findGrapple(screenPoint);
  if(!target){this.toast('Hors de portée · vise une surface ou un Titan',1.3);return;}
  this.grappling={target,phase:'pull',velocity:v3(),onBack:target.kind==='titan'&&target.rear,time:0};
  this.airDrift.set(0,0,0);this.onGround=false;this.velocity=0;this.rope.visible=true;
  this.sound.grapple();this.player.setAnimation('jump');
 }
 releaseCable(){
  this.grappling=null;this.rope.visible=false;this.onGround=false;this.aimAt=0;
  $('sword').classList.add('hidden');this.player?.hideSword();
 }
 findGrapple(screenPoint){
  if(!this.world||!this.player)return null;
  const rect=this.renderer.domElement.getBoundingClientRect();
  const uv=screenPoint?new THREE.Vector2((screenPoint.x-rect.left)/rect.width*2-1,1-(screenPoint.y-rect.top)/rect.height*2):new THREE.Vector2();
  this.camera.updateMatrixWorld();
  this.aimRay.setFromCamera(uv,this.camera);this.aimRay.far=CABLE_RANGE+7;
  return aimedTarget(this.aimRay,this.world.anchors,this.titans,this.player.root.position);
 }
 moveCable(p,goal,dt){
  // Sweep in small steps. An off-centre camera can see around corners that a cable cannot cross.
  const delta=goal.clone().sub(p),distance=delta.length();
  if(distance<.035)return true;
  const travel=Math.min(distance,dt*30),steps=Math.max(1,Math.ceil(travel/.16));
  delta.normalize();
  if(this.grappling.phase==='pull' && distance>3){
   const input=this.controls.vector();
   const steer=v3(input.x*Math.cos(this.yaw)-input.y*Math.sin(this.yaw),0,
    -input.x*Math.sin(this.yaw)-input.y*Math.cos(this.yaw));
   steer.addScaledVector(delta,-steer.dot(delta));
   delta.addScaledVector(steer,.54*Math.min(1,(distance-3)/5)).normalize();
  }
  delta.multiplyScalar(travel/steps);
  const before=p.clone();
  for(let i=0;i<steps;i++){
   const previous=p.clone(),indoor=shelterAt(previous);p.add(delta);
   if(indoor)p.y=Math.min(p.y,ROOM_HEIGHT-1.65);
   const floor=groundAt(p.x,p.z,previous.y);p.y=Math.max(floor,p.y);
   collide(p);
   if(previous.distanceToSquared(p)<.000001)break;
  }
  const cable=this.grappling;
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
     titan.defeated=true;titan.fallTime=0;titan.chasing=0;
     this.burst(end,2);this.sound.titan(4);this.releaseCable();
     this.velocity=4;this.airDrift.set(-Math.sin(titan.actor.root.rotation.y)*5,0,-Math.cos(titan.actor.root.rotation.y)*5);
     this.toast('Titan vaincu',2);return;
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
 pause(){if(this.state!=='playing')return;this.state='paused';this.pausedAt=performance.now();this.controls.enabled=false;this.controls.reset();$('pause-screen').classList.remove('hidden');}
 resume(){if(this.state!=='paused')return;this.pauseTotal+=performance.now()-this.pausedAt;this.state='playing';this.controls.enabled=true;this.last=performance.now();this.previousFrame=this.last;$('pause-screen').classList.add('hidden');this.sound.start().catch(()=>{});}
 menu(){this.state='menu';this.applyPerspective();this.controls.enabled=false;this.controls.reset();this.players?.forEach(p=>p.root.visible=false);this.grappling=null;this.rope&&(this.rope.visible=false);this.player?.hideSword();this.sound.mode='menu';for(const id of ['hud','touch-controls','pause-screen','results'])$(id).classList.add('hidden');$('menu').classList.remove('hidden');$('capture-fade').style.opacity=0;$('vignette').style.opacity=0;}
 preview(index){this.povGear.root.visible=false;this.setCameraLens(false);this.titans.forEach(t=>t.actor.root.visible=false);this.players.forEach((p,i)=>{p.root.visible=i===index;p.root.position.set(0,0,35);p.root.rotation.y=Math.PI*.1;});this.player=this.players[index];this.player.setAnimation('idle');}
 toast(text,seconds=3){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(this.toastTimeout);this.toastTimeout=setTimeout(()=>$('toast').classList.remove('show'),seconds*1000);}
 updatePlayer(dt){const p=this.player.root.position,input=this.controls.vector();
  if(this.grappling){this.updateCable(dt);if(this.state!=='playing')return;}
  else {const speed=input.running?6.4:3.5;const move=v3(input.x*Math.cos(this.yaw)-input.y*Math.sin(this.yaw),0,-input.x*Math.sin(this.yaw)-input.y*Math.cos(this.yaw));const moving=move.lengthSq()>.01;let remaining=dt;while(remaining>0){const step=Math.min(.016,remaining);const room=shelterAt(p);p.addScaledVector(move,speed*step).addScaledVector(this.airDrift,step);this.airDrift.multiplyScalar(Math.exp(-step*2.8));collide(p);const floor=groundAt(p.x,p.z,p.y);const q=stepVertical(p.y,this.velocity,step,floor);const wasGround=this.onGround;p.y=q.y;this.velocity=q.velocity;this.onGround=q.landed;
    if(room && p.y>ROOM_HEIGHT-1.65){p.y=ROOM_HEIGHT-1.65;this.velocity=Math.min(0,this.velocity);}
    if(this.onGround)this.airDrift.set(0,0,0);if(!wasGround&&this.onGround){this.landingTime=.18;this.sound.step(p.y>1);}remaining-=step;}
   if(moving){const goal=Math.atan2(move.x,move.z);const diff=Math.atan2(Math.sin(goal-this.player.root.rotation.y),Math.cos(goal-this.player.root.rotation.y));this.player.root.rotation.y+=diff*Math.min(1,dt*12);this.stepTimer-=dt;if(this.stepTimer<=0&&this.onGround){this.sound.step(p.y>1);this.stepTimer=input.running?.25:.4;}}
   this.landingTime=Math.max(0,(this.landingTime||0)-dt);this.player.setAnimation(this.landingTime>0?'land':!this.onGround?(this.velocity>0?'jump':'fall'):moving?(input.running?'run':'walk'):'idle',moving&&input.running?1.07:1);
  }
  this.player.update(dt,this.time,!!(input.x||input.y)||!!this.grappling);
 }
 updateTitans(dt){
  const p=this.player.root.position, shelter=shelterAt(p);
  let danger=0,spotted=false;
  for(const t of this.titans){
   if(t.defeated){
    t.fallTime+=dt;
    const progress=Math.min(1,t.fallTime/1.25);
    t.actor.root.rotation.x=-progress*progress*1.38;
    t.actor.root.position.y=-t.height*.22*progress;
    if(progress===1)t.actor.root.visible=false;
    continue;
   }
   const dist=Math.hypot(p.x-t.pos.x,p.z-t.pos.z);
   const mountedHere=this.grappling?.target.titan===t && ['climb','mounted'].includes(this.grappling.phase);
   if(shelter){t.chasing=0;t.sees=false;}
   else if(this.time>=t.lookAtTime){
    t.lookAtTime=this.time+.13;
    t.sees=false;
    if(!mountedHere && canSeePlayer(t,p,false)){
     const eye=t.pos.clone().add(v3(0,t.height*.85,0)), sight=p.clone().add(v3(0,1,0)).sub(eye);
     this.raycaster.far=Math.max(0,sight.length()-.25);
     this.raycaster.set(eye,sight.normalize());
     t.sees=!this.raycaster.intersectObjects(this.world.anchors,false).length;
    }
   }
   if(t.sees && !mountedHere){t.chasing=3;t.lastSeen.copy(p);}
   else t.chasing=Math.max(0,t.chasing-dt);
   const chasing=t.chasing>0 && !mountedHere;
   if(chasing)spotted=true;
   const goal=chasing?t.lastSeen:t.path[t.index];
   const delta=goal.clone().sub(t.pos);delta.y=0;
   const moving=(t.id!==1||chasing)&&!mountedHere && delta.length()>.65;
   if(moving){
    const dir=delta.normalize(),speed=chasing?5.3+t.id*.3:t.speed;
    const next=t.pos.clone().addScaledVector(dir,speed*dt);
    collide(next,t.height*.085,true);const actual=next.clone().sub(t.pos);t.pos.copy(next);
    if(actual.lengthSq()>.0001){
     const angle=Math.atan2(actual.x,actual.z),diff=angle-t.actor.root.rotation.y;
     t.actor.root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*(chasing?3:1.8));
    }
   }
   if(!chasing && !mountedHere && t.id!==1 && t.pos.distanceTo(goal)<1.25)t.index=(t.index+1)%t.path.length;
   t.actor.setAnimation(moving?(chasing?'run':'walk'):(t.id===1?'idle_look':'idle'),chasing?1.12:.7);
   t.actor.update(dt,this.time);
   if(moving){t.step-=dt;if(t.step<=0){this.sound.titan(dist);t.step=chasing?.36:1.08;if(dist<18)this.cameraShake=Math.max(this.cameraShake||0,.035*(1-dist/18));}}
   if(!shelter){
    danger=Math.max(danger,chasing?.8:Math.max(0,1-dist/(t.detect+3))*.4);
    const hookedHere=this.grappling?.target.titan===t;
    const front=facingDot(t,p)>.12;
    if(!mountedHere && dist<1.15+t.height*.115 && p.y<t.height*(front?.98:.71) &&
       (hookedHere?front:this.elapsed>2.5) && (!this.grappling||front)){
     this.capture(t);return;
    }
   }
  }
  this.danger=danger;
  $('shelter-label').classList.toggle('hidden',!shelter);
  $('danger').classList.toggle('hidden',!spotted);
  $('vignette').style.opacity=String(Math.max(0,danger-.25)*.65);
 }
 updateEggs(dt){const p=this.player.root.position;for(let i=0;i<this.eggMeshes.length;i++){const o=this.eggMeshes[i],egg=o.userData.egg;if(egg.collected)continue;o.rotation.y+=dt*.8;o.position.y=egg.y+Math.sin(this.time*2+i)*.09;const dx=p.x-o.position.x,dz=p.z-o.position.z,dy=p.y+.8-o.position.y;if(dx*dx+dz*dz<1.05**2&&Math.abs(dy)<1.2){egg.collected=true;o.visible=false;this.collected++;this.score+=EGG_TYPES[egg.tier].points;this.sound.collect(egg.tier);this.burst(o.position,egg.tier);$('score').textContent=String(this.score);$('egg-count').textContent=String(this.collected);const pop=$('pickup-pop');pop.textContent=`+${EGG_TYPES[egg.tier].points}`;pop.classList.remove('animate');void pop.offsetWidth;pop.classList.add('animate');if(egg.tier===3)this.toast('Œuf légendaire ! +100 points',2.2);if(this.collected===this.eggs.length)this.toast('Tous les œufs sont réunis ! Survis jusqu’au signal.',4);}}
 }
 createParticles(){const count=120,p=new Float32Array(count*3);this.particleData=Array.from({length:count},()=>({life:0,v:v3()}));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));this.particleMesh=new THREE.Points(g,new THREE.PointsMaterial({color:0xffd58d,size:.1,transparent:true,opacity:.85,depthWrite:false}));this.particleMesh.frustumCulled=false;this.scene.add(this.particleMesh);}
 burst(pos,tier){let n=0;const a=this.particleMesh.geometry.attributes.position;for(let i=0;i<this.particleData.length&&n<24;i++){const d=this.particleData[i];if(d.life>0)continue;d.life=.65+Math.random()*.4;d.v.set((Math.random()-.5)*3,1+Math.random()*2,(Math.random()-.5)*3);a.setXYZ(i,pos.x,pos.y,pos.z);n++;}a.needsUpdate=true;}
 updateParticles(dt){const a=this.particleMesh.geometry.attributes.position;for(let i=0;i<this.particleData.length;i++){const d=this.particleData[i];d.life-=dt;if(d.life>0){d.v.y-=dt*3;a.setXYZ(i,a.getX(i)+d.v.x*dt,a.getY(i)+d.v.y*dt,a.getZ(i)+d.v.z*dt);}else a.setXYZ(i,0,-100,0);}a.needsUpdate=true;}
 capture(t){if(this.state!=='playing')return;this.releaseCable();this.state='capture';this.povGear.root.visible=false;this.capturedBy=t;this.captureT=0;this.captureStart=this.player.root.position.clone();this.captureCamera=this.camera.position.clone();this.capturePlayerRot=this.player.root.rotation.y;this.captureFeet=[t.actor.point('foot_l'),t.actor.point('foot_r')];this.controls.enabled=false;this.controls.reset();$('touch-controls').classList.add('hidden');$('danger').classList.add('hidden');$('grapple-hint').classList.add('hidden');this.sound.capture();this.player.setAnimation('fall');const d=this.captureStart.clone().sub(t.pos);t.actor.root.rotation.y=Math.atan2(d.x,d.z);this.sound.noiseHit(.2,.5,180);}
 updateCapture(dt){this.captureT+=dt/(new URLSearchParams(location.search).has('cinema')?4:1);const t=this.capturedBy,a=t.actor,h=t.height,ct=this.captureT;const smooth=x=>{x=THREE.MathUtils.clamp(x,0,1);return x*x*(3-2*x);};a.setAnimation('idle');a.update(dt,this.time);const bend=smooth(ct/.8)*(1-smooth((ct-1.3)/1.8));if(a.bones.pelvis){const parent=a.bones.pelvis.parent,offset=v3(0,-h*.18*bend,0).applyQuaternion(parent.getWorldQuaternion(new THREE.Quaternion()).invert()).divide(parent.getWorldScale(v3()));a.bones.pelvis.position.add(offset);}if(a.bones.spine_02)a.bones.spine_02.rotation.x+=.48*bend;if(a.bones.spine_03)a.bones.spine_03.rotation.x+=.22*bend;a.solveIK('foot_l',['calf_l','thigh_l'],this.captureFeet[0],4);a.solveIK('foot_r',['calf_r','thigh_r'],this.captureFeet[1],4);let handTarget=this.captureStart.clone().add(v3(0,1,0));const mouth=a.point('head').add(v3(0,-h*.022,h*.055).applyAxisAngle(v3(0,1,0),a.root.rotation.y));
  if(ct>1.15){const k=smooth((ct-1.15)/2.8);handTarget.lerp(mouth,k);handTarget.y+=Math.sin(k*Math.PI)*h*.13;}
  a.reach(handTarget);for(const name of ['index_01_r','index_02_r','middle_01_r','middle_02_r','ring_01_r','pinky_01_r'])if(a.bones[name])a.bones[name].rotateX(.45*smooth((ct-.9)/.5));const hand=a.point('hand_r');if(ct>1.1){const gripPoint=hand.clone().add(v3(0,-.8,0));this.player.root.position.copy(this.captureStart).lerp(gripPoint,smooth((ct-1.1)/.35));this.player.root.rotation.y=this.capturePlayerRot+Math.sin(ct*2)*.15;this.player.root.rotation.z=Math.sin(ct*3)*.08;}this.player.update(dt,this.time);
  if(this.settings.pov===true){
   const eye=this.player.root.position.clone();eye.y+=this.player.height*.92;
   // Keep the lens in front of the face as the hand rises, then fade the shot.
   const front=v3(Math.sin(a.root.rotation.y),0,Math.cos(a.root.rotation.y));
   const gap=eye.clone().sub(mouth).dot(front);
   if(gap<h*.085)eye.addScaledVector(front,h*.085-gap);
   this.camera.position.copy(eye);
   const targetRotation=new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().lookAt(eye,mouth,this.camera.up));
   this.camera.quaternion.slerp(targetRotation,1-Math.exp(-dt*5));
   this.camera.updateMatrixWorld();
  }else{
   const focus=this.captureStart.clone().lerp(mouth,smooth((ct-.4)/3.6));focus.y+=.6;const front=v3(Math.sin(a.root.rotation.y),0,Math.cos(a.root.rotation.y)),side=v3(front.z,0,-front.x);const desired=t.pos.clone().addScaledVector(front,h*.85).addScaledVector(side,Math.min(4.3,h*.45));desired.y=h*.6;desired.lerp(this.captureCamera,1-smooth(ct/.9));this.camera.position.lerp(desired,Math.min(1,dt*4));this.camera.lookAt(focus);
  }
  $('vignette').style.opacity=String(Math.min(.7,ct*.16));if(new URLSearchParams(location.search).has('diagnostics'))$('fps').textContent=`Capture ${ct.toFixed(1)} · tête ${mouth.y.toFixed(1)} m · main ${hand.y.toFixed(1)} m · caméra ${this.camera.position.y.toFixed(1)} m`;const fadeAt=this.settings.pov===true?3.3:3.75;if(ct>fadeAt)$('capture-fade').style.opacity=String(smooth((ct-fadeAt)/.55));if(ct>4.45){this.player.root.rotation.z=0;this.finish(false);}}
 finish(won){if(this.state==='result')return;this.releaseCable();this.state='result';this.povGear.root.visible=false;this.controls.enabled=false;this.controls.reset();$('touch-controls').classList.add('hidden');this.sound.mode='result';if(won){this.sound.success();this.burst(this.player.root.position.clone().add(v3(0,1,0)),3);$('capture-fade').style.opacity='0';}this.onEnd({won,score:this.score,eggs:this.collected,seconds:Math.min(ROUND_SECONDS,this.elapsed),character:this.selected});}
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
  if(this.settings.pov===true && (this.state==='playing'||this.state==='paused')){
   placeAtEyes(this.camera,this.player,this.yaw,this.pitch);
   this.povGear.update(this.grappling);this.updateCableOrigin();return;
  }
  const p=this.player.root.position,focus=p.clone().add(v3(0,1.37,0));
  const room=shelterAt(p),distance=room?2.05:4.7;
  const orbit=v3(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch));
  const right=v3(Math.cos(this.yaw),0,-Math.sin(this.yaw));
  const desired=focus.clone().addScaledVector(orbit,distance).addScaledVector(right,room?.32:.77);
  const offset=desired.clone().sub(focus);
  if(this.raycaster && this.cameraSolids){
   this.raycaster.far=offset.length();this.raycaster.set(focus,offset.normalize());
   const hit=this.raycaster.intersectObjects(this.cameraSolids,false)[0];
   if(hit)desired.copy(focus).addScaledVector(offset,Math.max(.08,hit.distance-.22));
  }
  if(snap||room!==this.cameraRoom)this.camera.position.copy(desired);
  else this.camera.position.lerp(desired,1-Math.exp(-dt*18));
  this.cameraRoom=room;this.camera.position.y=Math.max(this.camera.position.y,.3);
  if(this.cameraShake>.002){this.camera.position.x+=(Math.random()-.5)*this.cameraShake;this.cameraShake*=Math.exp(-dt*12);}
  this.camera.lookAt(this.camera.position.clone().sub(orbit));this.camera.updateMatrixWorld();this.updateCableOrigin();
 }
 applyQuality(){const mobile=matchMedia('(pointer:coarse)').matches;const max=this.settings.quality==='low'?1:this.settings.quality==='high'?1.7:mobile?1.15:1.45;const gl=this.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),rendererName=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';this.software=/SwiftShader|llvmpipe|software/i.test(rendererName);this.renderer.setPixelRatio(this.software?.8:Math.min(devicePixelRatio||1,max));this.renderer.shadowMap.enabled=this.settings.quality!=='low'&&!this.software;if(this.sun){this.sun.castShadow=this.settings.quality!=='low'&&!this.software;this.sun.shadow.mapSize.set(this.settings.quality==='high'?2048:1024,this.settings.quality==='high'?2048:1024);this.sun.shadow.map?.dispose();this.sun.shadow.map=null;}this.resize();}
 resize(){this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight,false);if(innerHeight>innerWidth&&this.state==='playing')this.pause();}
 frame(now){requestAnimationFrame(this.frame);let dt=Math.min(.25,(now-this.last)/1000);this.last=now;this.time+=dt;
  if(this.state==='playing'){this.elapsed=(now-this.roundStart-this.pauseTotal)/1000;this.updatePlayer(dt);if(this.state==='playing'){this.updateEggs(dt);this.updateTitans(dt);}this.updateParticles(dt);if(this.state==='playing'){this.updateCamera(dt);this.updateAim();if(this.elapsed>=ROUND_SECONDS)this.finish(true);}const remaining=ROUND_SECONDS-this.elapsed;$('timer').textContent=formatTime(remaining);$('timer').classList.toggle('urgent',remaining<=30);this.sound.update(true,this.danger);this.fps=.9*this.fps+.1/Math.max(.001,(now-(this.previousFrame||now-16.7))/1000);this.previousFrame=now;if(this.settings.quality==='auto'){this.lowFrames=this.fps<28?this.lowFrames+dt:Math.max(0,this.lowFrames-dt);if(this.lowFrames>4&&this.renderer.getPixelRatio()>.8){this.renderer.setPixelRatio(.8);this.sun.castShadow=false;this.renderer.shadowMap.enabled=false;this.resize();this.lowFrames=0;}}}
  else if(this.state==='capture'){this.updateCapture(dt);this.updateParticles(dt);}
  else if(this.state==='preview'){this.player.update(dt,this.time);this.camera.position.set(1.1,1.45,38.6);this.camera.lookAt(1.0,1.05,35);}
  else if(this.state==='result'){this.updateParticles(dt);this.sound.update(false);}
  else if(this.state==='paused'){this.sound.update(false);}
  if(this.state!=='menu'&&this.state!=='loading'){this.renderer.render(this.scene,this.camera);}
  document.body.dataset.gameState=this.state;if(this.state==='playing'||this.state==='capture'){document.body.dataset.playerPosition=this.player.root.position.toArray().map(n=>n.toFixed(2)).join(',');document.body.dataset.collected=String(this.collected);document.body.dataset.score=String(this.score);document.body.dataset.fps=this.fps.toFixed(0);if(new URLSearchParams(location.search).has('diagnostics')){$('fps').classList.remove('hidden');$('fps').textContent=`${this.fps.toFixed(0)} i/s · ${this.renderer.info.render.triangles} triangles · ${this.renderer.info.render.calls} appels`;}}
 }
}

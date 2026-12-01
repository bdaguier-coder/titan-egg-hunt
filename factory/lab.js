import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {Actor} from '../src/actors.js';
import {giants,loadForms} from '../src/giants.js';
import {approach,lowerForGrip,reactToGrip} from '../src/factory-grip.js';
import {prepareJaw,jawAt} from '../src/capture.js';

const $=s=>document.querySelector(s), canvas=$('canvas'),status=$('#status');
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.02,250);
scene.background=new T.Color(0x424945);
const hemi=new T.HemisphereLight(0xfff1dc,0x899aa5,1.7),key=new T.DirectionalLight(0xffe6ce,2.1),rim=new T.DirectionalLight(0xc5dcea,2);
key.position.set(-4,7,5);rim.position.set(3,5,-4);scene.add(hemi,key,rim);
const ground=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x414941,roughness:.96}));
ground.rotation.x=-Math.PI/2;ground.position.y=-.018;scene.add(ground);
const shadowTile=document.createElement('canvas');shadowTile.width=shadowTile.height=96;
const pen=shadowTile.getContext('2d'),gradient=pen.createRadialGradient(48,48,1,48,48,46);gradient.addColorStop(0,'rgba(12,15,12,.54)');gradient.addColorStop(.52,'rgba(12,15,12,.27)');gradient.addColorStop(1,'rgba(12,15,12,0)');pen.fillStyle=gradient;pen.fillRect(0,0,96,96);
const contact=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowTile),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));contact.rotation.x=-Math.PI/2;contact.position.y=.008;scene.add(contact);
const grid=new T.GridHelper(80,80,0x60695e,0x50594f);scene.add(grid);
function control(title,values,change){const label=document.createElement('label'),select=document.createElement('select');label.textContent=title;label.append(select);$('form').append(label);for(const [v,t] of values)select.add(new Option(t,v));select.onchange=()=>change(select.value);return select;}
async function boot(){
const loader=new GLTFLoader(),[template,forms,human]=await Promise.all([loader.loadAsync('./assets/models/titan.glb'),loadForms(),loader.loadAsync('./assets/models/explorer-lou.glb')]);
const names=forms.meta.profiles.map(p=>p.name);
const ref=new Actor(human,{female:true});ref.root.visible=false;scene.add(ref.root);
let world,worldGroup=new T.Group(),street=false,gesture='',gestureTime=0,modelInfo;scene.add(worldGroup);
let a,jaw,skeleton,angle=.32,pitch=.06,zoom=1,face=false,index=0,speed=1,expression=0,t=0,live=true,other;
const framing=control('Cadrage',[['body','Corps entier'],['face','Visage']],v=>{face=v==='face';zoom=1});
const motion=control('Mouvement',[...template.animations,...forms.clips].map(c=>[c.name,c.name]),v=>a.setAnimation(v));
motion.value='idle';
control('Lecture',[[1,'Temps réel'],[.5,'Ralenti × 0,5'],[0,'Pause'],[1.5,'Rapide × 1,5']],v=>speed=Number(v));
control('Visage',[['rest','Repos'],['focus','Concentration'],['look','Regard latéral'],['smile','Sourire'],['mouth','Bouche ouverte']],v=>{expression=v==='mouth'?.75:0;a.expressionFocus=v==='focus'?1:undefined;a.gaze=v==='look'?1:undefined;a.expressionSmile=v==='smile'?1:undefined});
control('Éclairage',[['studio','Atelier'],['side','Rasant'],['night','Clair de lune']],v=>{key.position.x=v==='side'?-12:-4;hemi.intensity=v==='night'?.45:1.7;key.color.set(v==='night'?0x9ab3dc:0xffe6ce)});
const bonesControl=control('Squelette',[[0,'Masqué'],[1,'Visible']],v=>skeleton.visible=v==='1');
const lodControl=control('Maillage',[[1,'Détaillé'],[0,'Silhouette']],v=>{a.setDetail(+v);modelInfo=metrics(a)});
const stage=control('Plateau',[['studio','Atelier'],['street','Rue de la cité']],async v=>{await setStreet(v==='street')});
async function setStreet(on){street=on;if(on&&!world){world??=import('../src/world.js').then(m=>m.createWorld(worldGroup,()=>{},true));loadedWorld=await world}worldGroup.visible=street;grid.visible=ground.visible=!street;}
control('Interaction',[['','Aucune'],['street','Dans la rue'],['roof','Sur un toit'],['flight','En vol'],['interior','Dans une maison'],['facade','En façade'],['moving','En mouvement']],v=>{gesture=v;gestureTime=0;ref.root.visible=!!v||compare.value==='human'});
function make(i){return new Actor(template,{forms,variant:i,height:giants[i][0]})}
function dispose(actor){if(!actor)return;scene.remove(actor.root);actor.root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});actor.lods.forEach(l=>{l.full.dispose();l.low.dispose()});actor.mixer.stopAllAction();}
const compare=control('Comparer',[['','Aucun'],['human','Humain · 1,72 m'],...names.map((n,i)=>[i,n])],v=>{dispose(other);other=null;ref.root.visible=v==='human';if(v!==''&&v!=='human'){other=make(+v);scene.add(other.root)}});
function metrics(actor){let bytes=0,triangles=0;const buffers=new Set();actor.model.traverse(o=>{if(!o.geometry||!o.visible)return;const g=o.geometry;triangles+=(g.index?.count??g.attributes.position.count)/3;for(const attr of [g.index,...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()]){const arr=attr?.array??attr?.data?.array;if(arr&&!buffers.has(arr.buffer)){buffers.add(arr.buffer);bytes+=arr.byteLength}}});return {bytes,triangles}}
function select(i){dispose(a);if(skeleton){scene.remove(skeleton);skeleton.dispose()}index=i;const proofLink=$('.proof');if(proofLink)proofLink.href='./docs/factory/etude-'+i+'.webp';a=make(i);scene.add(a.root);contact.scale.set(a.height*.60,a.height*.39,1);modelInfo=metrics(a);jaw=null;skeleton=new T.SkeletonHelper(a.model);skeleton.visible=bonesControl.value==='1';scene.add(skeleton);a.setDetail(+lodControl.value);a.setAnimation(motion.value);$('h1').textContent=names[i];document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-current',j===i));}
names.forEach((name,i)=>{const b=document.createElement('button');const pic=document.createElement('img');pic.alt='';pic.src='./docs/factory/portrait-'+i+'.webp';b.append(pic,document.createTextNode(name));b.onclick=()=>select(i);$('nav').append(b)});select(0);
let prev=0;
let loadedWorld=null;
function draw(dt){t+=dt; a.update(dt,t);
 if(gesture){gestureTime=(gestureTime+dt)%4.4;const gt=gestureTime;
  const org=new T.Vector3(a.height*.12,['roof','flight'].includes(gesture)?a.height*.56:0,a.height*.24);
  lowerForGrip(a,[a.point('foot_l'),a.point('foot_r')],org,gt);jaw??=prepareJaw(a);jaw.open(jawAt(gt));const hand=approach(a,org,jaw.mouth(),gt,gesture);hand.y-=.84;
  ref.root.position.lerpVectors(org,hand,T.MathUtils.smoothstep(gt,.72,1.2));ref.root.visible=gt<3.51;
  ref.setAnimation(gt>.72?'fall':gesture==='moving'?'run':'idle');if(!live){ref.actions[ref.current].stopFading().setEffectiveWeight(1);ref.actions[ref.current].time=gt;}ref.update(dt,t);reactToGrip(ref.bones,gt);
 }else if(expression||jaw){jaw??=prepareJaw(a);jaw.open(expression)}
const h=a.height,peer=other|| (ref.root.visible&&!gesture?ref:null),span=peer?Math.max(h,peer.height):h;if(peer){peer.root.position.set(span*.43,0,0);peer.update(dt,t)}
const focus=a.point('head');if(face){focus.y+=h*.104;focus.z+=h*.022}else focus.set(peer?span*.20:0,span*.50,0);
const w=canvas.clientWidth,H=canvas.clientHeight;if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(H*renderer.getPixelRatio()))renderer.setSize(w,H,false);
camera.aspect=w/H;camera.updateProjectionMatrix();const dist=(face?h*.53:span*2.20)*zoom*Math.max(1,.83/camera.aspect);
camera.position.copy(focus).add(new T.Vector3(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(dist));camera.lookAt(focus);camera.updateMatrixWorld();if(street&&loadedWorld)loadedWorld.refresh(camera,'low',a.root.position,dt,[]);renderer.render(scene,camera);
$('output').textContent=h+' m · '+modelInfo.triangles.toLocaleString('fr')+' triangles du modèle · '+Object.keys(a.actions).length+' clips · '+(modelInfo.bytes/1048576).toFixed(1)+' Mio de géométrie estimés · '+Math.round(forms.meta.files.skins[index]/1024)+' Kio de peau · '+(forms.meta.files.shared/1048576).toFixed(2)+' Mio partagés';
}
function frame(now){if(live)draw(Math.min(.05,(now-prev)/1000)*speed);prev=now;requestAnimationFrame(frame)}requestAnimationFrame(frame);
let drag;canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(drag){angle-=(e.clientX-drag[0])*.009;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag[1])*.006,-.4,.8);drag=[e.clientX,e.clientY]}};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.45,2.5)};status.textContent='Glisser pour tourner · molette pour zoomer';
async function exportModel(i,download=true){
 const {GLTFExporter}=await import('../vendor/GLTFExporter.js');
 const subject=make(i);subject.mixer.stopAllAction();
 subject.root.name=names[i];subject.root.traverse(o=>{delete o.userData.restPositions;});
 
 const clips=[...template.animations,...forms.clips];
 try{
  const result=await new GLTFExporter().parseAsync(subject.root,{binary:true,animations:clips,onlyVisible:true});
  if(download){const url=URL.createObjectURL(new Blob([result],{type:'model/gltf-binary'}));
   const a=document.createElement('a');a.href=url;a.download='titan-'+i+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  return result;
 }finally{dispose(subject)}
}
const proof=document.createElement('a');proof.textContent='Planche de contrôle ↗';proof.className='proof';$('form').after(proof);proof.href='./docs/factory/etude-'+index+'.webp';
const save=document.createElement('button');save.type='button';save.textContent='Exporter le GLB';$('form').after(save);
save.onclick=async()=>{save.disabled=true;try{await exportModel(index);status.textContent='Modèle et animations exportés.'}catch(e){status.textContent=e.message}finally{save.disabled=false}};
window.studio={setStreet,exportModel,shot(i,view,clip='idle',time=.7){live=false;if(index!==i)select(i);
 angle=({front:0,side:1.57,back:3.14,face:.16,quarter:.62,grip:.72,scale:.12,street:0})[view]??.22;
 face=view==='face';pitch=face?0:.045;zoom=1;motion.value=clip;gesture=view==='grip'?'street':'';ref.root.visible=!!gesture||view==='scale';
 a.mixer.stopAllAction();a.current='';a.setAnimation(clip);a.actions[clip].stopFading().setEffectiveWeight(1);a.actions[clip].time=time;
 gestureTime=time;t=time;draw(0);return canvas.toDataURL('image/jpeg',.88)},renderer};
}
boot().catch(e=>{status.textContent=e.message;console.error(e)});

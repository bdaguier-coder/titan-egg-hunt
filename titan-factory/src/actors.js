import * as THREE from '../vendor/three.module.js';
import {clone} from '../vendor/SkeletonUtils.js';
import {giants,shapeGiant} from './giants.js';
import {growHair} from './factory-hair.js';
import {finishSurface,animateIdentity} from './factory-face.js';
import {silhouette} from './lod.js';
export class Actor {
 constructor(template,{height=1.72,female=false,variant=0,forms=null}={}){
  this.design=forms?.meta.profiles[variant];this.variant=variant;this.expressionMeshes=[];this.highDetail=true;
  this.root=new THREE.Group();this.model=clone(template.scene);this.root.add(this.model);this.mixer=new THREE.AnimationMixer(this.model);this.actions={};this.bones={};
  const box=new THREE.Box3().setFromObject(this.model),size=box.getSize(new THREE.Vector3()),scale=height/size.y;this.model.scale.setScalar(scale);this.model.position.y=-box.min.y*scale;this.scale=scale;this.height=height;
  this.model.traverse(o=>{if(forms&&o.isMesh){const rest=o.geometry;o.geometry=shapeGiant(o,variant,forms);o.userData.restPositions=rest.attributes.position;}if(o.isBone)this.bones[o.name]=o;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;const skin= /Body/.test(o.name);const hair=/hair/i.test(o.name);if(forms&&(hair||o.material.name==='Eyelash'))o.visible=false;o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();for(const m of (Array.isArray(o.material)?o.material:[o.material])){
   if(skin)m.color.set(female?0xf8d8bc:giants[variant][3]);
   if(hair)m.color.set(female?(variant?0x49302c:0x463225):giants[variant][4]);
   if(/jacket/i.test(o.name))m.color.set(female?(variant?0xbca477:0xb6976a):0x736252);
   if(/shirt/i.test(o.name))m.color.set(0xe3dfc7);
   if(/jeans/i.test(o.name)){m.color.set(0xb9b4a0);m.roughness=.95;}
   if(/boots/i.test(o.name))m.color.set(0x4a3426);
   if(/shorts/i.test(o.name))m.color.set([0x554b43,0x443c3a,0x605045,0x353c40,0x595749,0x414f53,0x715f55,0x394550,0x554238,0x43464f][variant]);
   m.roughness=Math.max(m.roughness??.8,.65);
  }if(forms){if(o.material.name==='Skin')o.material.map=forms.skins[variant];finishSurface(o,{attributes:{position:o.userData.restPositions}},this.design,variant);if(o.morphTargetInfluences)this.expressionMeshes.push(o);}}});
  if(forms){const skin=this.expressionMeshes.find(o=>o.material.name==='Skin');this.locks=growHair(skin,skin.userData.restPositions,variant,this.design);skin.parent.add(this.locks);
   // Measure the fitted surface after morphing, before gameplay poses are applied.
   this.model.scale.setScalar(1);this.model.position.y=0;this.model.updateMatrixWorld(true);
   const fit=new THREE.Box3();this.model.traverse(o=>{if(o.isSkinnedMesh&&o.visible){o.computeBoundingBox();fit.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld));}});
   this.scale=height/(fit.max.y-fit.min.y);this.model.scale.setScalar(this.scale);this.model.position.y=-fit.min.y*this.scale;}
  for(const c of [...template.animations,...(forms?.clips??[])]){const clip=c.tracks.some(t=>t.name.endsWith('.scale'))?new THREE.AnimationClip(c.name,c.duration,c.tracks.filter(t=>!t.name.endsWith('.scale'))):c;Object.defineProperty(this.actions,c.name,{enumerable:true,configurable:true,get:()=>{const action=this.mixer.clipAction(clip);Object.defineProperty(this.actions,c.name,{value:action,enumerable:true});return action;}});}
  this.current='';this.setAnimation('idle');
  if(!female){this.model.scale.x*=giants[variant][2];}
  this.lods=[];if(forms)this.model.traverse(o=>{if(!o.isMesh||o===this.locks)return;const full=o.geometry,low=silhouette(full);if(low!==full)this.lods.push({o,full,low});});
  this.facial=[];this.model.traverse(o=>{if(o.isMesh&&/Teeth|Tongue|Eyebrow|Cornea|Iris/.test(o.material?.name))this.facial.push(o);});
  this.animationPose=Object.values(this.bones).map(b=>[b,b.position.clone(),b.quaternion.clone(),b.scale.clone()]);
  if(female){this.makeCape(variant);this.makeGear();this.makeSword();}
 }
 setDetail(high){this.highDetail=high;if(this.locks)this.locks.visible=!!high;for(const {o,full,low} of this.lods)o.geometry=high?full:low;}
 setAnimation(name,speed=1){if(!this.actions[name])name='idle';if(this.current!==name){const a=this.actions[name];a.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1).fadeIn(.15).play();if(this.actions[this.current])this.actions[this.current].fadeOut(.15);this.current=name;}else this.actions[name].timeScale=speed;}
 makeCape(variant){const g=new THREE.PlaneGeometry(1,1,12,16);const p=g.attributes.position;this.capeBase=[];for(let i=0;i<p.count;i++){let v=(.5-p.getY(i)),u=p.getX(i);p.setXYZ(i,u*(.52+.43*v),1.43-v*.94-Math.abs(u)*.10+.04*Math.cos(u*7)*v,-.12-v*.2-Math.cos(u*5)*.05+Math.sin(u*22)*(.012+.03*v));this.capeBase.push(p.getX(i),p.getY(i),p.getZ(i));}g.computeVertexNormals();const weave=document.createElement('canvas');weave.width=weave.height=256;const pen=weave.getContext('2d');
  pen.fillStyle=variant?'#41584d':'#526b4e';pen.fillRect(0,0,256,256);
  for(let i=0;i<256;i+=2){pen.strokeStyle=i%4?'rgba(219,211,177,.15)':'rgba(15,26,21,.27)';pen.beginPath();pen.moveTo(i,0);pen.lineTo(i,256);pen.stroke();
   pen.strokeStyle='rgba(23,36,29,.15)';pen.beginPath();pen.moveTo(0,i);pen.lineTo(256,i);pen.stroke();}
  pen.strokeStyle='#a69e6f';pen.lineWidth=1;pen.strokeRect(4,3,248,250);pen.strokeRect(7,6,242,244);
  const fabric=new THREE.CanvasTexture(weave);fabric.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.MeshStandardMaterial({map:fabric,side:THREE.DoubleSide,roughness:.93});this.cape=new THREE.Mesh(g,m);this.cape.castShadow=true;this.root.add(this.cape);
  // Original embroidered compass emblem, a separate texture rather than an AOT insignia.
  const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.clearRect(0,0,256,256);ctx.strokeStyle='#d6c39c';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(128,35);ctx.lineTo(188,80);ctx.lineTo(175,162);ctx.lineTo(128,209);ctx.lineTo(81,162);ctx.lineTo(68,80);ctx.closePath();ctx.stroke();ctx.beginPath();ctx.moveTo(128,65);ctx.lineTo(151,121);ctx.lineTo(128,184);ctx.lineTo(106,121);ctx.closePath();ctx.stroke();pen.drawImage(c,81,58,94,101);fabric.needsUpdate=true;
 }
 makeGear(){
  this.gear=new THREE.Group();this.root.add(this.gear);
  const leather=new THREE.MeshStandardMaterial({color:0x513b29,roughness:.83});
  const steel=new THREE.MeshStandardMaterial({color:0x828e91,metalness:.67,roughness:.4});
  const bronze=new THREE.MeshStandardMaterial({color:0xbd985b,metalness:.64,roughness:.43});
  const mount=(geometry,mat,x,y,z,rx=0,ry=0,rz=0)=>{
   const part=new THREE.Mesh(geometry,mat);part.position.set(x,y,z);part.rotation.set(rx,ry,rz);this.gear.add(part);
  };
  for(const side of [-1,1]){
   mount(new THREE.BoxGeometry(.19,.23,.48),steel,side*.315,.91,-.045);
   mount(new THREE.CylinderGeometry(.057,.057,.36,14),steel,side*.327,.79,-.045,Math.PI/2);
   for(const z of [-.175,.065])mount(new THREE.TorusGeometry(.059,.009,5,14),bronze,side*.327,.79,z);
   mount(new THREE.CylinderGeometry(.078,.078,.047,16),bronze,side*.392,.93,-.07,0,0,Math.PI/2);
   const hose=new THREE.CatmullRomCurve3([[side*.31,.91,.11],[side*.32,.76,.19],[side*.21,.77,.16],[side*.19,.99,.15]].map(p=>new THREE.Vector3(...p)));
   mount(new THREE.TubeGeometry(hose,10,.012,5,false),leather,0,0,0);
   mount(new THREE.BoxGeometry(.056,.68,.025),leather,side*.06,1.23,.16,0,0,side*.55);
   mount(new THREE.BoxGeometry(.082,.07,.032),bronze,side*.12,1.32,.17,0,0,side*.55);
   mount(new THREE.TorusGeometry(.112,.018,5,16),leather,side*.105,.68,.015,Math.PI/2);
   mount(new THREE.BoxGeometry(.06,.47,.103),steel,side*.235,.71,-.14,-.44);
  }
  mount(new THREE.TorusGeometry(.19,.028,6,22),leather,0,.99,.012,Math.PI/2);
 }
 makeSword(){
  this.sword=new THREE.Group();
  const steel=new THREE.MeshStandardMaterial({color:0xe4eef0,metalness:.7,roughness:.26});
  const guard=new THREE.MeshStandardMaterial({color:0xb68c4f,metalness:.55,roughness:.4});
  const outline=new THREE.Shape();outline.moveTo(-.041,.07);outline.lineTo(.041,.07);
  outline.lineTo(.032,.86);outline.lineTo(-.02,1.02);outline.lineTo(-.039,.88);outline.closePath();
  const blade=new THREE.Mesh(new THREE.ExtrudeGeometry(outline,{depth:.014,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:1,steps:1}),steel);
  const cross=new THREE.Mesh(new THREE.BoxGeometry(.21,.045,.068),guard);cross.position.y=.075;
  const grip=new THREE.Mesh(new THREE.CylinderGeometry(.028,.032,.18,8),new THREE.MeshStandardMaterial({color:0x533c2c}));
  this.sword.add(blade,cross,grip);this.leftSword=this.sword.clone();this.root.add(this.sword,this.leftSword);this.hideSword();
 }
 swingSword(){if(this.sword){this.swordTime=0;this.sword.visible=this.leftSword.visible=true;}}
 hideSword(){if(this.sword)this.sword.visible=this.leftSword.visible=false;}
 updateSword(dt){
  if(!this.sword?.visible)return;
  this.swordTime=(this.swordTime||0)+dt;const swing=this.drawnOnly?0:Math.min(1,this.swordTime/.38);
  if(this.bones.upperarm_r)this.bones.upperarm_r.rotateZ(-.65+.95*swing);
  const hand=this.point('hand_r');this.sword.position.copy(this.root.worldToLocal(hand));
  this.sword.rotation.set(.55+swing*1.4,0,-1.25+2.45*swing);
  this.leftSword.position.copy(this.root.worldToLocal(this.point('hand_l')));this.leftSword.rotation.set(.35+.65*swing,0,.92-1.8*swing);
 }
 update(dt,time,moving=false){if(this.animationPose)for(const [b,p,q,sc] of this.animationPose){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(sc);}this.mixer.update(dt);for(const [b,p,q,sc] of this.animationPose){p.copy(b.position);q.copy(b.quaternion);sc.copy(b.scale);}if(this.design)animateIdentity(this,time);this.updateSword(dt);if(this.cape){const turn=THREE.MathUtils.euclideanModulo(this.root.rotation.y-(this.lastYaw??this.root.rotation.y)+Math.PI,2*Math.PI)-Math.PI;
   const lift=THREE.MathUtils.clamp((this.root.position.y-(this.lastY??this.root.position.y))/Math.max(dt,.001),-15,15);
   this.bank=THREE.MathUtils.lerp(this.bank||0,THREE.MathUtils.clamp(turn/Math.max(dt,.001),-3,3),1-Math.exp(-7*dt));
   this.lastYaw=this.root.rotation.y;this.lastY=this.root.position.y;
   this.billowing=THREE.MathUtils.damp(this.billowing||0,moving?.22:.025,4,dt);this.windLift=THREE.MathUtils.damp(this.windLift||0,lift,5,dt);const p=this.cape.geometry.attributes.position;for(let i=0;i<p.count;i++){let y=this.capeBase[i*3+1],k=(1.43-y)/.94;p.setX(i,this.capeBase[i*3]+this.bank*.055*k*k);p.setY(i,y+k*k*Math.max(0,-lift)*.014);p.setZ(i,this.capeBase[i*3+2]-Math.sin(time*5+k*5+this.capeBase[i*3]*5)*.065*k-this.billowing*k*k-Math.abs(this.windLift)*.012*k*k);}p.needsUpdate=true;this.cape.geometry.computeVertexNormals();}}
 point(name){this.root.updateMatrixWorld(true);return(this.bones[name]??this.root).getWorldPosition(new THREE.Vector3());}
 solveIK(endName,chain,target,iterations=5){const end=this.bones[endName];if(!end)return;for(let k=0;k<iterations;k++){for(const name of chain){const b=this.bones[name];if(!b)continue;this.root.updateMatrixWorld(true);const pivot=b.getWorldPosition(new THREE.Vector3()),from=end.getWorldPosition(new THREE.Vector3()).sub(pivot).normalize(),to=target.clone().sub(pivot).normalize();if(from.lengthSq()<.1||to.lengthSq()<.1)continue;const q=new THREE.Quaternion().setFromUnitVectors(from,to),parentQ=b.parent.getWorldQuaternion(new THREE.Quaternion());q.premultiply(parentQ.clone().invert()).multiply(parentQ);b.quaternion.premultiply(q);}}this.root.updateMatrixWorld(true);}
 reach(target){this.solveIK('hand_r',['lowerarm_r','upperarm_r','clavicle_r'],target);}
}


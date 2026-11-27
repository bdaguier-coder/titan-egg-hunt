import * as THREE from '../vendor/three.module.js';
import {clone} from '../vendor/SkeletonUtils.js';
export class Actor {
 constructor(template,{height=1.72,female=false,variant=0}={}){
  this.root=new THREE.Group();this.model=clone(template.scene);this.root.add(this.model);this.mixer=new THREE.AnimationMixer(this.model);this.actions={};this.bones={};
  const box=new THREE.Box3().setFromObject(this.model),size=box.getSize(new THREE.Vector3()),scale=height/size.y;this.model.scale.setScalar(scale);this.model.position.y=-box.min.y*scale;this.scale=scale;this.height=height;
  this.model.traverse(o=>{if(!female&&o.isMesh&&!/shorts/i.test(o.name)){o.geometry=shapeTitan(o.geometry,o.name,variant);}if(o.isBone)this.bones[o.name]=o;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;const skin= /Body/.test(o.name);const hair=/hair/i.test(o.name);if(!female&&variant===1&&hair)o.visible=false;o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();for(const m of (Array.isArray(o.material)?o.material:[o.material])){
   if(skin)m.color.set(female?0xf8d8bc:[0xedc3aa,0xc8ae94,0xe5c9bd,0xcba98f][variant]);
   if(hair)m.color.set(female?(variant?0x49302c:0x463225):[0x332a24,0x40392d,0x78614b,0x1e2222][variant]);
   if(/jacket/i.test(o.name))m.color.set(female?(variant?0xbca477:0xb6976a):0x736252);
   if(/shirt/i.test(o.name))m.color.set(0xe3dfc7);
   if(/jeans/i.test(o.name)){m.map=null;m.color.set(0xdedbc9);m.roughness=.95;}
   if(/boots/i.test(o.name))m.color.set(0x4a3426);
   if(/shorts/i.test(o.name))m.color.set(0x4b3d30);
   m.roughness=Math.max(m.roughness??.8,.65);
  }}});
  for(const c of template.animations){const clip=c.clone();clip.tracks=clip.tracks.filter(t=>!t.name.endsWith('.scale'));this.actions[c.name]=this.mixer.clipAction(clip);}
  this.current='';this.setAnimation('idle');
  if(!female){this.model.scale.x*= [1.0,1.24,.87,1.12][variant];if(this.bones.head)this.bones.head.scale.setScalar([1.08,1.22,1.12,1.02][variant]);}
  if(female){this.makeCape(variant);this.makeGear();this.makeSword();}
 }
 setAnimation(name,speed=1){if(!this.actions[name])name='idle';if(this.current!==name){const a=this.actions[name];a.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1).fadeIn(.15).play();if(this.actions[this.current])this.actions[this.current].fadeOut(.15);this.current=name;}else this.actions[name].timeScale=speed;}
 makeCape(variant){const g=new THREE.PlaneGeometry(1,1,12,16);const p=g.attributes.position;this.capeBase=[];for(let i=0;i<p.count;i++){let v=(.5-p.getY(i)),u=p.getX(i);p.setXYZ(i,u*(.52+.43*v),1.43-v*.94-Math.abs(u)*.10+.04*Math.cos(u*7)*v,-.12-v*.2-Math.cos(u*5)*.05+Math.sin(u*22)*(.012+.03*v));this.capeBase.push(p.getX(i),p.getY(i),p.getZ(i));}g.computeVertexNormals();const m=new THREE.MeshStandardMaterial({color:variant?0x294b3e:0x355a43,side:THREE.DoubleSide,roughness:.94});this.cape=new THREE.Mesh(g,m);this.cape.castShadow=true;this.root.add(this.cape);
  // Original embroidered compass emblem, a separate texture rather than an AOT insignia.
  const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.clearRect(0,0,256,256);ctx.strokeStyle='#d6c39c';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(128,35);ctx.lineTo(188,80);ctx.lineTo(175,162);ctx.lineTo(128,209);ctx.lineTo(81,162);ctx.lineTo(68,80);ctx.closePath();ctx.stroke();ctx.beginPath();ctx.moveTo(128,65);ctx.lineTo(151,121);ctx.lineTo(128,184);ctx.lineTo(106,121);ctx.closePath();ctx.stroke();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const logo=new THREE.Mesh(new THREE.PlaneGeometry(.28,.3),new THREE.MeshStandardMaterial({map:t,transparent:true,side:THREE.DoubleSide,roughness:1,depthWrite:false}));logo.position.set(0,1.08,-.32);logo.rotation.y=Math.PI;this.root.add(logo);this.logo=logo;
 }
 makeGear(){const leather=new THREE.MeshStandardMaterial({color:0x4b3628,roughness:.85}),steel=new THREE.MeshStandardMaterial({color:0x818c89,metalness:.7,roughness:.4});for(const side of [-1,1]){const gear=new THREE.Mesh(new THREE.BoxGeometry(.15,.24,.28),steel);gear.position.set(side*.25,.88,-.02);gear.castShadow=true;this.root.add(gear);const belt=new THREE.Mesh(new THREE.TorusGeometry(.135,.025,5,18),leather);belt.position.set(side*.1,.61,.0);belt.rotation.x=Math.PI/2;this.root.add(belt);}const belt=new THREE.Mesh(new THREE.TorusGeometry(.205,.03,6,20),leather);belt.rotation.x=Math.PI/2;belt.position.y=.98;this.root.add(belt);}
 makeSword(){
  this.sword=new THREE.Group();
  const steel=new THREE.MeshStandardMaterial({color:0xe4eef0,metalness:.7,roughness:.26});
  const guard=new THREE.MeshStandardMaterial({color:0xb68c4f,metalness:.55,roughness:.4});
  const outline=new THREE.Shape();outline.moveTo(-.041,.07);outline.lineTo(.041,.07);
  outline.lineTo(.032,.86);outline.lineTo(-.02,1.02);outline.lineTo(-.039,.88);outline.closePath();
  const blade=new THREE.Mesh(new THREE.ExtrudeGeometry(outline,{depth:.014,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:1,steps:1}),steel);
  const cross=new THREE.Mesh(new THREE.BoxGeometry(.21,.045,.068),guard);cross.position.y=.075;
  const grip=new THREE.Mesh(new THREE.CylinderGeometry(.028,.032,.18,8),new THREE.MeshStandardMaterial({color:0x533c2c}));
  this.sword.add(blade,cross,grip);this.root.add(this.sword);this.hideSword();
 }
 swingSword(){if(this.sword){this.swordTime=0;this.sword.visible=true;}}
 hideSword(){if(this.sword)this.sword.visible=false;}
 updateSword(dt){
  if(!this.sword?.visible)return;
  this.swordTime+=dt;const swing=Math.min(1,this.swordTime/.38);
  if(this.bones.upperarm_r)this.bones.upperarm_r.rotateZ(-.65+.95*swing);
  const hand=this.point('hand_r');this.sword.position.copy(this.root.worldToLocal(hand));
  this.sword.rotation.set(.55+swing*1.4,0,-1.25+2.45*swing);
 }
 update(dt,time,moving=false){if(this.animationPose)for(const [b,p,q,sc] of this.animationPose){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(sc);}this.mixer.update(dt);this.animationPose=Object.values(this.bones).map(b=>[b,b.position.clone(),b.quaternion.clone(),b.scale.clone()]);this.updateSword(dt);if(this.cape){const p=this.cape.geometry.attributes.position;for(let i=0;i<p.count;i++){let y=this.capeBase[i*3+1],k=(1.43-y)/.94;p.setZ(i,this.capeBase[i*3+2]-Math.sin(time*5+k*5+this.capeBase[i*3]*5)*.065*k-(moving?.16*k:0));}p.needsUpdate=true;this.cape.geometry.computeVertexNormals();this.logo.position.z=-.32-(moving?.11:0);}}
 point(name){this.root.updateMatrixWorld(true);return(this.bones[name]??this.root).getWorldPosition(new THREE.Vector3());}
 solveIK(endName,chain,target,iterations=5){const end=this.bones[endName];if(!end)return;for(let k=0;k<iterations;k++){for(const name of chain){const b=this.bones[name];if(!b)continue;this.root.updateMatrixWorld(true);const pivot=b.getWorldPosition(new THREE.Vector3()),from=end.getWorldPosition(new THREE.Vector3()).sub(pivot).normalize(),to=target.clone().sub(pivot).normalize();if(from.lengthSq()<.1||to.lengthSq()<.1)continue;const q=new THREE.Quaternion().setFromUnitVectors(from,to),parentQ=b.parent.getWorldQuaternion(new THREE.Quaternion());q.premultiply(parentQ.clone().invert()).multiply(parentQ);b.quaternion.premultiply(q);}}this.root.updateMatrixWorld(true);}
 reach(target){this.solveIK('hand_r',['lowerarm_r','upperarm_r','clavicle_r'],target);}
}

// Subtle original anatomical variations, applied to the authored CC0 surface mesh.
function shapeTitan(source,part,variant){
 const g=source.clone(),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const head=Math.max(0,Math.min(1,(y-1.43)/.1));
  if(head){x*=1+head*[.02,.13,-.06,.07][variant];if(variant===2)y+=Math.max(0,y-1.51)*.08;}
  if(/Body/i.test(part)&&z>.115&&Math.abs(x)<.09&&Math.abs(y-1.548)<.029){const w=Math.exp(-Math.pow((y-1.548)/.025,4))*Math.max(0,1-Math.pow(Math.abs(x)/.09,4));x*=1+.2*w;y+=(y>1.548?.005:-.009)*w+Math.pow(Math.min(1,Math.abs(x)/.07),2)*.01*w;}
  if(/Eyebrows/i.test(part))y-=.006*(1-Math.min(1,Math.abs(x)/.045));
  if(/Body/i.test(part)&&variant===1&&y>.82&&y<1.32){const w=Math.sin((y-.82)/.5*Math.PI);x*=1+.13*w;z+=.025*w;}
  p.setXYZ(i,x,y,z);
 }
 g.computeVertexNormals();return g;
}

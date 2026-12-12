import * as T from '../vendor/three.module.js';
import {buildHorse,horseShapes,horseLegPose} from './horse-model.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';

// Original articulated figures. Shared, vertex-coloured geometry keeps the number of draws independent of the population.
const pose=new T.Object3D(),color=new T.Color(),up=new T.Vector3(0,1,0);
const shapes={oval:new T.SphereGeometry(1,12,8),box:new T.BoxGeometry(2,2,2),rod:new T.CylinderGeometry(1,1,2,10),
 tip:new T.ConeGeometry(1,2,7),ring:new T.TorusGeometry(1,.1,6,16),...horseShapes};
function piece(list,shape,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
 const source=shapes[shape],g=source.index?source.toNonIndexed():source.clone();
 pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz);pose.updateMatrix();g.applyMatrix4(pose.matrix);
 const values=new Float32Array(g.attributes.position.count*3);color.set(c);
 for(let i=0;i<values.length;i+=3)color.toArray(values,i);
 g.setAttribute('color',new T.BufferAttribute(values,3));list.push(g);
}
function prototype(kind){
 const groups=new Map();
 function part(group,shape,c,x,y,z,w,h,d,...rot){
  if(!groups.has(group))groups.set(group,[]);piece(groups.get(group),shape,c,x,y,z,w,h,d,...rot);
 }
 const body=(...a)=>part('body',...a),head=(...a)=>part('head',...a);
 const feather=0xe5d6bb,brown=0x875332,dark=0x3e302b,iron=0x657077,wood=0x9f7450;
 const hen=['poule','coq','oiseau'].includes(kind),horse=['cheval','charrette','chariot','charrue'].includes(kind);
 if(kind==='cheval')buildHorse(part);
 else if(hen){
  const rooster=kind==='coq',bird=kind==='oiseau',plume=rooster?0x3e685c:bird?0x596a70:0xb4814b;
  body('oval',plume,0,.39,0,.25,.285,.37,-.15);
  head('oval',rooster?0xad6e3a:feather,0,.66,.23,.16,.22,.16);
  head('tip',0xca963d,0,.66,.419,.068,.12,.064,Math.PI/2);
  if(!bird)for(let k=0;k<3;k++)head('oval',0xab4236,0,.84+k%2*.03,.14+k*.074,.05,rooster?.13:.075,.07);
  for(const s of [-1,1]){
   head('oval',0x211c19,s*.133,.71,.302,.027,.03,.021);
   part('wing'+s,'oval',plume,s*.198,.43,-.035,.10,.17,.33,-.22);
   for(let j=0;j<3;j++)body('oval',rooster?0x2d594d:plume,s*.055,.43+j*.033,-.31-j*.043,.053,rooster?.34:.21,.08,-.64);
   part('leg'+s,'rod',0xb88541,s*.087,.125,0,.021,.12,.021);
   part('leg'+s,'box',0xb88541,s*.087,.026,.037,.039,.015,.083);
  }
 }else if(horse||kind==='chat'||kind==='chien'){
  const fur=horse?0x96623e:kind==='chat'?0xa78362:0xb09a79;
  if(!horse){
   const cat=kind==='chat',pelt=cat?0x8e725b:0xab815e,cream=0xe6cfb2;
   body('oval',pelt,0,.84,0,.39,.39,.76);body('oval',cream,0,.89,.41,.29,.34,.33);
   head('oval',pelt,0,1.30,.53,.315,.32,.32,-.1);
   head('oval',cream,0,1.18,.81,.19,.15,cat?.15:.31);head('oval',dark,0,1.23,cat?.94:1.074,.095,.073,.064);
   for(const side of [-1,1]){
    head('oval',0x342c24,side*.174,1.365,.78,.054,.064,.043);
    head('oval',0xffeed9,side*.179,1.386,.814,.015,.017,.013);
    head(cat?'tip':'oval',cat?pelt:0x684d37,side*.246,cat?1.61:1.31,.45,.116,cat?.18:.26,.099,.02,0,-side*.22);
    if(cat){for(let j=0;j<3;j++)head('box',cream,side*.245,1.20-j*.045,.8,.137,.009,.012,0,-side*.2,side*j*.09);}
    for(const z of [-.45,.42]){
     const limb='leg'+(side*Math.sign(z));part(limb,'oval',pelt,side*.23,.47,z,.123,.27,.15);
     part(limb,'oval',cream,side*.23,.202,z+.025,.076,.17,.086);part(limb,'oval',cream,side*.23,.069,z+.075,.098,.064,.14);
    }
   }
   body('oval',pelt,0,1.03,-.74,.083,.32,.083,cat?-.50:-.87);
   body('oval',cat?dark:pelt,0,cat?1.46:1.27,cat?-.89:-1.04,.071,.24,.071,cat?.10:-.7);
   if(cat)for(let k=0;k<4;k++)body('oval',dark,0,1.14,-.38+k*.18,.26,.073,.05);
  }else{
  body('oval',fur,0,.95,0,.32,.43,.78);
  body('oval',fur,0,1.34,.5,.25,.52,.33,.32);
  head('oval',fur,0,1.68,.73,.218,.26,.31);
  head('oval',horse?0x655044:fur,0,1.56,1.03,.185,.16,.25);
  for(const s of [-1,1]){
   head('tip',fur,s*.139,1.98,.66,.09,.16,.09,s*.10,0,-s*.13);
   head('oval',0x261e1a,s*.196,1.73,.849,.024,.038,.043);
   for(const front of [-1,1]){
    const g='leg'+(s*front);part(g,'oval',fur,s*.218,.69,front*.51,.11,.29,.12);
    part(g,'rod',fur,s*.218,.31,front*.51,.058,.24,.059,front*.1);
    part(g,'oval',dark,s*.218,.065,front*.51+.018,.085,.067,.115);
   }
  }
  body('oval',horse?dark:fur,0,horse?.79:1.02,-.81,.095,horse?.47:.42,.099,horse?.14:-.72);
  if(horse){
   body('oval',dark,0,1.51,.32,.10,.46,.12,.36);
   if(kind==='cheval'){
    body('box',0x534038,0,1.365,-.13,.30,.046,.265);
    body('oval',0x3e2e28,0,1.424,-.16,.22,.07,.224);
    for(const side of [-1,1])body('ring',0x97805b,side*.33,.99,-.10,.052,.059,.096,0,Math.PI/2);
   }else{
    body('ring',dark,0,1.23,.34,.31,.43,.34,Math.PI/2);
    for(const s of [-1,1])body('box',wood,s*.49,.78,-1.34,.038,.04,1.37);
    if(kind==='charrue'){body('box',wood,0,.74,-2.14,.12,.12,.8);body('tip',iron,0,.33,-2.59,.43,.31,.48,.43);}
    else{
     body('box',wood,0,.76,-2.35,.76,.10,.94);
     for(const s of [-1,1]){
      body('box',wood,s*.72,1.03,-2.35,.07,.28,.98);
      for(const axle of (kind==='chariot'?[-.56,.56]:[0])){
       const wheel='wheel'+s+':'+axle,cz=-2.35+axle;
       part(wheel,'ring',dark,s*.83,.52,cz,.49,.49,.49,0,Math.PI/2);
       for(let j=0;j<5;j++)part(wheel,'box',wood,s*.83,.52,cz,.027,.037,.48,j*Math.PI/5);
      }
     }
     body('rod',wood,0,1.18,-2.45,.36,.33,.36);
     body('oval',0xb79c70,.27,1.05,-1.83,.29,.27,.39);
    }
   }
  }
  }
 }else if(kind==='éclaireur'){
  body('oval',0x705338,0,1.13,0,.23,.33,.133);head('oval',0xd1a07e,0,1.58,0,.142,.197,.136);head('oval',dark,0,1.71,-.013,.148,.104,.147);
  body('tip',0x355f4b,0,1.18,-.086,.352,.32,.207);
  body('box',0xd7bd76,0,1.21,-.255,.032,.074,.012);body('ring',0xd7bd76,0,1.30,-.254,.047,.046,.017);
  for(const s of [-1,1]){
   part('leg'+s,'oval',0x737571,s*.11,.57,0,.095,.34,.101);part('leg'+s,'oval',dark,s*.11,.19,.023,.09,.18,.124);
   part('wing'+s,'oval',0x705338,s*.232,1.06,0,.076,.24,.081);
   body('rod',iron,s*.23,.78,0,.079,.17,.09,Math.PI/2);
  }
 }else{
  if(kind==='tonneau'||kind==='bouteille'){body('oval',kind==='bouteille'?0x668277:wood,0,.32,0,.28,.35,.28);
   for(const y of [.14,.48])body('rod',iron,0,y,0,.26,.023,.26);
   if(kind==='bouteille')body('rod',0x668277,0,.68,0,.09,.16,.09);
  }else if(kind==='chaise'){body('box',wood,0,.44,0,.26,.052,.25);body('box',wood,0,.71,-.22,.25,.24,.04);
   for(const s of [-1,1])for(const t of [-1,1])body('box',wood,s*.21,.22,t*.21,.032,.21,.032);
  }else{body('box',wood,0,.24,0,.32,.24,.26);body('box',0x75563a,0,.49,0,.34,.05,.27);
   if(kind==='panier')body('ring',wood,0,.5,0,.27,.29,.04);}
 }
 const result=[];for(const [id,parts] of groups){const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());result.push([id,g]);}
 return result;
}
const size={chat:.36,chien:.53,cheval:1.12,charrette:1.12,chariot:1.12,charrue:1.12,oiseau:.53,bouteille:.63};
export class LifeModels{
 constructor(scene){
  this.scene=scene;this.kits=new Map();this.material=new T.MeshLambertMaterial({vertexColors:true});
  this.pose=new T.Object3D();this.motion=new T.Object3D();this.matrix=new T.Matrix4();this.pivot=new T.Vector3();
 }
 register(entities){
  for(const kind of new Set(entities.map(e=>e.kind))){
   if(this.kits.has(kind))continue;
   const pieces=prototype(kind).map(([id,geometry])=>{const mesh=new T.InstancedMesh(geometry,this.material,entities.filter(e=>e.kind===kind).length);
    mesh.count=0;mesh.frustumCulled=false;this.scene.add(mesh);return {id,mesh};});this.kits.set(kind,pieces);
  }
 }
 draw(entities,camera,time){
  for(const parts of this.kits.values())for(const {mesh} of parts)mesh.count=0;
  for(const e of entities){
   if(e.p.distanceToSquared(camera)>66**2)continue;
   const stride=Math.sin(time*(e.speed>2?10:5)+e.id),s=size[e.kind]??1;
   this.pose.position.copy(e.p);this.pose.rotation.set(0,e.yaw,0);this.pose.scale.setScalar(s);this.pose.updateMatrix();
   for(const {id,mesh} of this.kits.get(e.kind)){
    const motion=this.motion,p=this.pivot;p.set(0,0,0);motion.rotation.set(0,0,0);
    if(id.startsWith('horse-upper:')||id.startsWith('horse-lower:')){
     const [joint,side,end]=id.split(':');
     const pose=horseLegPose(Number(side),Number(end),e.travel,e.speed);
     const upper=joint==='horse-upper';
     motion.position.set(pose.x,upper?pose.y:pose.kneeY,upper?pose.z:pose.kneeZ);
     motion.rotation.x=upper?pose.upper:pose.lower;
     motion.updateMatrix();
     mesh.setMatrixAt(mesh.count++,this.matrix.multiplyMatrices(this.pose.matrix,motion.matrix));
     if(e.coat)mesh.setColorAt(mesh.count-1,e.coat);
     continue;
    }
    if(id==='horse-head'){p.set(0,1.45,.56);motion.rotation.x=Math.sin(e.travel*2.7+time*.95)*(e.speed>.15?.07:.025);}
    if(id==='horse-tail'){p.set(0,1.17,-.79);motion.rotation.z=.17*Math.sin(time*(e.speed>3?5:1.75)+e.id);}
    if(id.startsWith('leg')){p.set(0,e.kind==='éclaireur'?.82:.61,0);motion.rotation.x=e.speed>.03?stride*Number(id.slice(3))*.37:0;}
    if(id.startsWith('wing')){p.set(0,.52,0);motion.rotation.z=Number(id.slice(4))*(e.flight||e.owner>=0&&e.kind==='poule'||e.kind==='oiseau'?(.55+.51*Math.sin(time*20)):.08);}
    if(id==='head'&&!e.speed){p.set(0,.52,.14);motion.rotation.x=e.kind==='poule'||e.kind==='coq'?.47*(1+Math.sin(time*3+e.id)):.065*stride;}
    if(id.startsWith('wheel')){p.set(0,.52,-2.35+Number(id.split(':')[1]));motion.rotation.x=e.travel*2;}
    motion.quaternion.normalize();motion.position.copy(p).applyQuaternion(motion.quaternion).multiplyScalar(-1).add(p);motion.updateMatrix();
    mesh.setMatrixAt(mesh.count++,this.matrix.multiplyMatrices(this.pose.matrix,motion.matrix));
    if(e.coat)mesh.setColorAt(mesh.count-1,e.coat);
   }
  }
  for(const parts of this.kits.values())for(const {mesh} of parts){mesh.visible=mesh.count>0;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
 }
}

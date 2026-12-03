import * as T from '../vendor/three.module.js';

const clamp=x=>Math.max(0,Math.min(1,x));
export function smooth(x){const t=clamp(x);return t*t*(3-2*t);}
export const BITE_TIME=3.52;
export function jawAt(t){return smooth((t-2.17)/1.05)*(1-smooth((t-BITE_TIME)/.14))+.15*smooth((t-3.92)/.27);}

// Rotate the lower lip, chin, lower dental arch and tongue about the jaw hinge.
// The stored positions include each giant's individual facial shape.
export function prepareJaw(actor){
 const parts=[];let tooth,anchorIndex=0,skin,closed,opened;const lipIds=[0,0],scores=[Infinity,Infinity];
 actor.model.traverse(o=>{
  if(!o.isSkinnedMesh||!['Skin','Teeth','Tongue'].includes(o.material.name))return;
  const p=o.geometry.attributes.position,rows=[],isSkin=o.material.name==='Skin',isTongue=o.material.name==='Tongue';
  const rest=o.userData.restPositions??p;let best=Infinity;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   if(o.material.name==='Teeth'){
    const score=x*x+(y-1.558)**2+(z-.148)**2;
    if(score<best){best=score;tooth=o;anchorIndex=i;}
   }
   const ry=rest.getY(i),rz=rest.getZ(i),rx=rest.getX(i),seam=1.5488+.0015*Math.min(1,(rx/.037)**2);
   if(isSkin){skin=o;for(let j=0;j<2;j++){const v=j===0?seam+.0034:seam-.0034;
    const score=rx*rx+4*(ry-v)**2+(.159-rz)**2;if(score<scores[j]){scores[j]=score;lipIds[j]=i;}}}
   if(ry<1.42||ry>1.586||rz<.025)continue;
   const lower=isTongue?1:1-smooth((ry-seam+.0006)/.0012);
   const weight=lower*(isSkin?smooth((ry-1.43)/.057)*smooth((rz-.025)/.06)*(1-smooth((Math.abs(rx)-.038)/.055)):1);
   if(weight>.001)rows.push({i,y,z,weight,hy:1.568+y-ry,hz:.058+z-rz});
  }
  if(isSkin){
   closed=o.geometry.index;const kept=[];
   for(let k=0;k<closed.count;k+=3){const ids=[closed.getX(k),closed.getX(k+1),closed.getX(k+2)];
    const crosses=ids.map(j=>rest.getY(j)-1.5488-.0015*Math.min(1,(rest.getX(j)/.037)**2));
    if(ids.every(j=>Math.abs(rest.getX(j))<.037&&rest.getZ(j)>.123)&&Math.min(...crosses)<0&&Math.max(...crosses)>=0)continue;
    kept.push(...ids);
   }
   opened=new T.Uint16BufferAttribute(kept,1);
  }
  parts.push({p,rows});
 });
 const anchor=new T.Vector3();
 // Build the oral cavity in the same local frame as the dental arch. The inside
 // of a closed mouth has no outward-facing surface in the source human mesh.
 const cavity=new T.Group(),palate=new T.Mesh(new T.SphereGeometry(1,20,12),
  new T.MeshStandardMaterial({color:0x301b22,roughness:.86}));
 palate.scale.set(.031,.026,.010);cavity.add(palate);
 const softTissue=new T.Group();
 cavity.remove(palate);softTissue.add(palate);cavity.add(softTissue);
 const tongue=new T.Mesh(new T.SphereGeometry(1,18,10),new T.MeshStandardMaterial({color:0x92595a,roughness:.69}));
 tongue.scale.set(.018,.006,.006);tongue.position.set(0,-.014,.008);softTissue.add(tongue);
 const enamel=new T.MeshStandardMaterial({color:0xd9ccb1,roughness:.62});
 const crown=new T.Shape();
 crown.moveTo(-.00245,-.0031);
 crown.lineTo(.00245,-.0031);
 crown.quadraticCurveTo(.00315,-.0031,.00315,-.00235);
 crown.lineTo(.0028,.0023);
 crown.quadraticCurveTo(.0027,.0030,.00185,.0030);
 crown.lineTo(-.00185,.0030);
 crown.quadraticCurveTo(-.0027,.0030,-.0028,.0023);
 crown.lineTo(-.00315,-.00235);
 crown.quadraticCurveTo(-.00315,-.0031,-.00245,-.0031);
 const toothGeo=new T.ExtrudeGeometry(crown,{depth:.0021,steps:1,bevelEnabled:true,
  bevelSegments:2,bevelSize:.00037,bevelThickness:.00042,curveSegments:4});
 const rows=[-1,1].map(side=>{
  const arch=new T.Group();
  cavity.add(arch);
  for(let i=0;i<8;i++){
   const u=(i-3.5)/3.8,cap=new T.Mesh(toothGeo,enamel);
   cap.position.set(u*.026,side*-.0033,.0075-.005*u*u);
   cap.scale.set(1-.17*Math.abs(u),1-.14*Math.abs(u),1);
   cap.rotation.y=-u*.44;
   if(side<0)cap.rotation.z=Math.PI;
   arch.add(cap);
  }
  return {arch,side};
 });
 cavity.visible=false;actor.root.add(cavity);
 const anchorWorld=()=>{if(!tooth)return actor.point('head');
  actor.root.updateMatrixWorld(true);anchor.fromBufferAttribute(tooth.geometry.attributes.position,anchorIndex);
  tooth.applyBoneTransform(anchorIndex,anchor);return tooth.localToWorld(anchor).clone();};


 return {
  dispose(){
   cavity.removeFromParent();
   if(tooth)tooth.visible=(actor.detailLevel??0)===0;
   const geometries=new Set(),materials=new Set();
   cavity.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);materials.add(o.material);}});
   geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
  },
  open(amount){
   for(const {p,rows} of parts){
    for(const {i,y,z,weight,hy,hz} of rows){
     const a=amount*weight*.76,c=Math.cos(a),s=Math.sin(a),dy=y-hy,dz=z-hz;
     p.setY(i,hy+dy*c-dz*s);p.setZ(i,hz+dy*s+dz*c);
    }
    p.needsUpdate=true;
   }
   cavity.visible=amount>.07;if(skin)skin.geometry.setIndex(cavity.visible?opened:closed);
   if(tooth)tooth.visible=!cavity.visible&&(actor.detailLevel??0)===0;
   if(cavity.visible){
    actor.root.updateMatrixWorld(true);
    const lip=lipIds.map(i=>{const v=new T.Vector3().fromBufferAttribute(skin.geometry.attributes.position,i);
     skin.applyBoneTransform(i,v);return actor.root.worldToLocal(skin.localToWorld(v));});
    cavity.position.copy(lip[0]).lerp(lip[1],.5);cavity.position.z-=.0055*actor.scale;
    const height=Math.max(.001,lip[0].distanceTo(lip[1]));
    const gap=Math.min(1.38,Math.max(.26,height/(actor.scale*.048)));
    cavity.scale.set(actor.scale*.89,actor.scale,actor.scale*.70);
    softTissue.scale.y=gap;
    for(const {arch,side} of rows)arch.position.y=side*.020*gap;
   }
  },
  mouth(){
   return anchorWorld();
  }
 };
}
export class BiteEffects {
 constructor(scene,overlay){
  this.overlay=overlay;this.life=-1;this.count=28;this.positions=new Float32Array(this.count*3);this.velocity=[];
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(this.positions,3));
  const tile=document.createElement('canvas');tile.width=tile.height=32;const brush=tile.getContext('2d');
  const grad=brush.createRadialGradient(14,16,2,16,16,14);grad.addColorStop(0,'#fff');grad.addColorStop(.65,'#fff');grad.addColorStop(1,'rgba(255,255,255,0)');
  brush.fillStyle=grad;brush.beginPath();brush.ellipse(16,16,11,14,-.34,0,Math.PI*2);brush.fill();
  const material=new T.PointsMaterial({map:new T.CanvasTexture(tile),color:0x751c23,size:.063,transparent:true,opacity:.85,depthWrite:false});
  this.spray=new T.Points(g,material);this.spray.frustumCulled=false;scene.add(this.spray);this.reset();
 }
 reset(){this.spray.visible=false;this.overlay.style.opacity='0';this.life=-1;}
 hit(point,yaw,scale){
  this.reset();this.life=0;this.spray.visible=true;this.velocity.length=0;
  for(let i=0;i<this.count;i++){
   this.spray.geometry.attributes.position.setXYZ(i,point.x,point.y,point.z);
   const fan=yaw+(Math.random()-.5)*2.6,speed=(1+Math.random()*2.4)*scale;
   this.velocity.push(new T.Vector3(Math.sin(fan)*speed,(Math.random()-.25)*2.5*scale,Math.cos(fan)*speed));
  }
  this.spray.geometry.attributes.position.needsUpdate=true;
 }
 update(dt,pov){
  if(this.life<0)return;
  this.life+=dt;const a=this.spray.geometry.attributes.position;
  for(let i=0;i<this.count;i++){
   const v=this.velocity[i];v.y-=7*dt;a.setXYZ(i,a.getX(i)+v.x*dt,a.getY(i)+v.y*dt,a.getZ(i)+v.z*dt);
  }
  a.needsUpdate=true;this.spray.material.opacity=Math.max(0,.9-this.life);
  this.overlay.style.opacity=String((pov?.77:.36)*Math.max(0,1-this.life/.92));
  if(this.life>.95)this.reset();
 }
}

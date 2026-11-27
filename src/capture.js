import * as T from '../vendor/three.module.js';

const clamp=x=>Math.max(0,Math.min(1,x));
export function smooth(x){const t=clamp(x);return t*t*(3-2*t);}
export const BITE_TIME=3.52;
export function jawAt(t){return smooth((t-2.17)/1.05)*(1-smooth((t-BITE_TIME)/.14))+.15*smooth((t-3.92)/.27);}

// Rotate the lower lip, chin, lower dental arch and tongue about the jaw hinge.
// The stored positions include each giant's individual facial shape.
export function prepareJaw(actor){
 const parts=[];let tooth,anchorIndex=0;
 actor.model.traverse(o=>{
  if(!o.isSkinnedMesh||!['Skin','Teeth','Tongue'].includes(o.material.name))return;
  const p=o.geometry.attributes.position,rows=[],isSkin=o.material.name==='Skin',isTongue=o.material.name==='Tongue';
  let best=Infinity;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   if(o.material.name==='Teeth'){
    const score=x*x+(y-1.558)**2+(z-.148)**2;
    if(score<best){best=score;tooth=o;anchorIndex=i;}
   }
   if(y<1.42||y>1.586||z<.025)continue;
   const lower=isTongue?1:1-smooth((y-1.548)/.009);
   const weight=lower*(isSkin?smooth((y-1.43)/.057)*smooth((z-.025)/.06)*(1-smooth((Math.abs(x)-.05)/.055)):1);
   if(weight>.001)rows.push({i,y,z,weight});
  }
  parts.push({p,rows});
 });
 const anchor=new T.Vector3();
 return {
  open(amount){
   for(const {p,rows} of parts){
    for(const {i,y,z,weight} of rows){
     const a=amount*weight*.76,c=Math.cos(a),s=Math.sin(a),dy=y-1.568,dz=z-.058;
     p.setY(i,1.568+dy*c-dz*s);p.setZ(i,.058+dy*s+dz*c);
    }
    p.needsUpdate=true;
   }
  },
  mouth(){
   if(!tooth)return actor.point('head');
   actor.root.updateMatrixWorld(true);anchor.fromBufferAttribute(tooth.geometry.attributes.position,anchorIndex);
   tooth.applyBoneTransform(anchorIndex,anchor);return tooth.localToWorld(anchor).clone();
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

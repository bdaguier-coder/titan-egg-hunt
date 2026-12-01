import * as T from '../vendor/three.module.js';

// Grow tapered locks from the deformed scalp. Each root inherits the exact
// skin weights of its follicle, preserving contact through head turns.
export function growHair(skin,rest,id,profile) {
 const length=[.012,.003,.07,.014,.026,.092,.012,.016,.045,.099][id];
 const density=[.58,.08,.92,.72,.10,.95,.15,.64,.65,.95][id];
 const pos=[],indices=[],weights=[],joints=[],colors=[];
 const geom=skin.geometry,p=geom.attributes.position,n=geom.attributes.normal;
 const rnd=(i,k)=>T.MathUtils.euclideanModulo(Math.sin(i*42.73+k*19.67)*27645.234,1);
 for(let i=0;i<rest.count;i++){
  const y=rest.getY(i),z=rest.getZ(i),x=rest.getX(i);
  const line=1.655+.019*Math.min(Math.abs(x)/.06,1)-.13*T.MathUtils.clamp((.10-z)/.12,0,1)+[.013,.045,0,-.005,.046,0,.033,-.006,.018,0][id];
  if(y<line+.002||rnd(i,1)>density)continue;
  const root=new T.Vector3().fromBufferAttribute(p,i),normal=new T.Vector3().fromBufferAttribute(n,i).normalize();
  const back=T.MathUtils.clamp((.125-z)/.13,0,1),len=length*(.6+.75*rnd(i,2))*profile.head;
  const strand=new T.Vector3(Math.sign(x)*(.23+.3*back)+(id===8?.35:0),-.4-back,-.9).normalize();
  const cross=new T.Vector3().crossVectors(normal,strand).normalize();
  const start=pos.length/3,shade=.55+rnd(i,3)*.65,width=(.0009+.0015*rnd(i,5))*profile.head;
  for(let k=0;k<4;k++){
   const t=k/3,center=root.clone().addScaledVector(normal,.002+Math.sin(t*Math.PI)*len*.14).addScaledVector(strand,len*t);
   for(const side of [-1,1]){
    pos.push(...center.clone().addScaledVector(cross,side*width*(1-.98*t)).toArray());
    colors.push(shade*(1+.2*t),shade*(1+.13*t),shade);
    for(let j=0;j<4;j++){weights.push(geom.attributes.skinWeight.getComponent(i,j));joints.push(geom.attributes.skinIndex.getComponent(i,j));}
   }
   if(k){const a=start+k*2;indices.push(a-2,a-1,a,a,a-1,a+1);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));g.setIndex(indices);g.computeVertexNormals();
 const hair=new T.SkinnedMesh(g,new T.MeshStandardMaterial({color:profile.hair,vertexColors:true,side:T.DoubleSide,roughness:.84}));
 hair.name='FactoryLocks';hair.bind(skin.skeleton,skin.bindMatrix);hair.frustumCulled=false;return hair;
}

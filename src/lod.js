import * as T from '../vendor/three.module.js';

// Weld nearby vertices with the same dominant joint and UV neighbourhood.
// Coarser silhouettes keep the original skin weights, UV seams and animated rig.
export function silhouette(source){
 const p=source.attributes.position,j=source.attributes.skinIndex,w=source.attributes.skinWeight,uv=source.attributes.uv,idx=source.index;
 if(!idx||!j||p.count<700)return source;
 const remap=new Uint32Array(p.count),cells=new Map();
 for(let i=0;i<p.count;i++){
  let k=0;for(let q=1;q<4;q++)if(w.getComponent(i,q)>w.getComponent(i,k))k=q;
  const key=[Math.round(p.getX(i)*39),Math.round(p.getY(i)*39),Math.round(p.getZ(i)*39),j.getComponent(i,k),
   Math.floor(uv.getX(i)*10),Math.floor(uv.getY(i)*10)].join(',');
  if(!cells.has(key))cells.set(key,i);remap[i]=cells.get(key);
 }
 const indices=[];for(let i=0;i<idx.count;i+=3){
  const a=remap[idx.getX(i)],b=remap[idx.getX(i+1)],c=remap[idx.getX(i+2)];if(a!==b&&b!==c&&a!==c)indices.push(a,b,c);
 }
 const g=new T.BufferGeometry();for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr);
 g.morphAttributes=source.morphAttributes;g.morphTargetsRelative=source.morphTargetsRelative;g.setIndex(indices);g.boundingSphere=source.boundingSphere;g.boundingBox=source.boundingBox;return g;
}

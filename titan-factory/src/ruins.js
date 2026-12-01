import * as T from '../vendor/three.module.js';
// Triangles are cut in the house's local space, shared by the visible shell and grapple hull.
export function damagedGeometry(source,stage,height){
 const g=source.clone(),p=g.attributes.position,idx=g.index,keep=[];
 for(let i=0;i<(idx?.count??p.count);i+=3){
  const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;
  const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,y=(p.getY(a)+p.getY(b)+p.getY(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
  if(stage===4&&y>1.2||stage>=3&&z>3&&y>1||stage>=2&&y>height-.4&&x>-.8||stage>=1&&z>4&&x>1.6&&y>2.8)continue;
  keep.push(a,b,c);
 }
 g.setIndex(keep);return g;
}

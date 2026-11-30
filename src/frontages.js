import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';

export function frontages(scene,atlas,buildings){
 const mat=new T.MeshLambertMaterial({map:atlas,vertexColors:true,side:T.DoubleSide});
 const family=[],pose=new T.Object3D();
 for(let design=0;design<8;design++){
  const pieces=[];
  function box(x,y,z,w,h,d,tile,colour=0xffffff,rx=0,rz=0){
   const g=new T.BoxGeometry(w,h,d).toNonIndexed(),uv=g.attributes.uv,tint=new T.Color(colour),rgb=[];
   for(let i=0;i<uv.count;i++){uv.setXY(i,((tile%4)+.007+.986*uv.getX(i))/4,(3-Math.floor(tile/4)+.007+.986*uv.getY(i))/4);rgb.push(tint.r,tint.g,tint.b);}
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));pose.position.set(x,y,z);pose.rotation.set(rx,0,rz);pose.updateMatrix();g.applyMatrix4(pose.matrix);pieces.push(g);
  }
  if(design<3){
   // Striped shop awning held by two angled brackets beside the door.
   for(let j=0;j<7;j++){
    const c=j%2?0xf9dfaa:[0x638d7b,0xae6451,0x748ba0][design];
    box(-4.52+j*.48,2.52,6.32,.49,.075,1.82,11,c,.22);
    box(-4.52+j*.48,2.23,7.18,.49,.25,.07,11,c);
   }
   for(const x of [-4.54,-1.62])box(x,2.23,6.14,.11,.14,1.54,10,0xffffff,-.36);
   box(-3.1,.95,5.88,2.85,.13,.69,10);
   for(let j=0;j<5;j++)box(-4.14+j*.49,1.11,5.94,.27,.25,.3,design===1?15:14);
  }else if(design<5){
   // Projecting upper gallery and carved corbels; the undercroft stays open.
   box(2.84,4.41,5.68,3.54,2.22,.99,design===3?3:7,0xf5ecd1,0,.027);
   box(2.85,3.31,5.7,3.84,.20,1.24,10);box(2.83,5.62,5.76,3.91,.21,1.44,8,0xffffff,.16);
   for(const x of [1.32,2.8,4.37]){box(x,4.43,6.18,.13,2.25,.12,10);box(x,3.02,5.86,.18,.18,1.15,10,0xffffff,-.43);}
  }else if(design===5){
   for(const sign of [-1,1]){box(sign*2.9,3.1,5.9,.13,.14,1.02,10);box(sign*2.9,2.51,6.32,.07,.87,.67,14);}
   for(let j=0;j<4;j++)box(-3.9+j*.63,3.67,5.83,.56,.84,.06,11,j%2?0xd4c7a6:0x899f9c,0,.045*j);
  }else{
   for(let j=0;j<6;j++){const x=-4.5+j*.43;
    box(x,1.32,5.63,.068,2.4,.07,10);
    for(let k=0;k<4;k++)box(x+.11*Math.sin(k+j),.68+k*.55,5.72,.21,.22,.07,11,design===6?0x698454:0x879152,0,.42);}
   box(-3.42,.34,5.81,2.83,.58,.47,10);
  }
  const geo=mergeGeometries(pieces,false);pieces.forEach(g=>g.dispose());
  const batch=new T.InstancedMesh(geo,mat,buildings.length);batch.frustumCulled=false;batch.count=0;scene.add(batch);family.push(batch);
 }
 for(const b of buildings)b.frontage=(Math.floor(b.tint*12)+b.kind)%8;
 return {begin(){for(const m of family)m.count=0;},show(b){const m=family[b.frontage];m.setMatrixAt(m.count++,b.matrix);},
  end(){for(const m of family){m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true;}}};
}

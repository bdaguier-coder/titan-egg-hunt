import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';

export const trades=['Maison de journalier','Maison de marchand','Grande demeure','Auberge','Taverne','Boulangerie','Boucherie','Forge','Écurie','Atelier de tissage','Bibliothèque','Dortoir de patrouille','Infirmerie','Entrepôt','Ferme','Maison abandonnée'];
// Walls are expressed in plan metres. Gaps are actual door openings in both mesh and collision.
export function interiorPlan(id){
 const type=Math.floor(id/2),variant=id%2,walls=[],furniture=[];
 const partition=(x,z,w,d)=>walls.push({x,z,w,d,h:2.86});
 const cross=(z,a,b,door)=>{const gap=.94;partition((a+door-gap)/2,z,door-gap-a,.15);partition((b+door+gap)/2,z,b-door-gap,.15);};
 const transverse=[-2.65,-1.7,-.85,.85,1.58,2.38,3.12,-3.35][type%8];
 if(type<8){
  cross(transverse,-2.8,4.85,variant?2.45:0);
  partition(variant?1.15:2.1,(transverse-5.2)/2,.16,transverse+5.2);
 }else{
  const side=variant?2.25:-1.55;
  partition(side,-3.6,.18,3.3);partition(side,2.6,.18,4.8);
  cross(transverse,side,4.85,(side+4.85)/2);
 }
 if(variant){partition(-2.2,3.9,1.15,.18);partition(-1.7,4.61,.16,1.45);}
 const stations=[
  ['bed','hearth'],['desk','chest'],['settee','book'],['bed','table'],['bar','cask'],['oven','bread'],['counter','rack'],['anvil','hearth'],
  ['hay','trough'],['loom','rolls'],['book','desk'],['bunk','chest'],['cot','bottles'],['cask','sack'],['trough','hay'],['rubble','chest']
 ][type];
 for(let i=0;i<stations.length;i++){
  const z=variant?(i?-3.8:3.85):(i?3.7:-3.8);
  furniture.push({name:stations[i],x:3.38,z,y:0});
 }
 return {id,title:trades[type],walls,furniture};
}
export function buildInteriors(scene,material,tileUV,buildings){
 const cube=new T.BoxGeometry(1,1,1).toNonIndexed(), round=new T.CylinderGeometry(.5,.56,1,10).toNonIndexed();
 const transform=new T.Object3D();
 function make(plan){
  const parts=[];
  function part(x,y,z,w,h,d,t=10,geo=cube,tilt=0){
   const g=geo.clone();transform.position.set(x,y,z);transform.scale.set(w,h,d);transform.rotation.set(0,0,tilt);transform.updateMatrix();g.applyMatrix4(transform.matrix);parts.push(tileUV(g,t));
  }
  for(const p of plan.walls){
   part(p.x,p.h/2,p.z,p.w,p.h,p.d,11);
   part(p.x,.17,p.z,p.w+.035,.27,p.d+.035);
   part(p.x,2.72,p.z,p.w+.04,.16,p.d+.04);
  }
  for(const {name,x,z} of plan.furniture){
   const b=(dx,y,dz,w,h,d,t=10,geo=cube,tilt=0)=>part(x+dx,y,z+dz,w,h,d,t,geo,tilt);
   function bed(y){b(0,y+.43,0,1.28,.31,2,10);b(0,y+.66,0,1.2,.22,1.96,14);b(0,y+.84,-.64,1,.2,.4,11);}
   function table(y=.85){b(0,y,0,1.55,.14,1);for(const dx of [-.61,.61])for(const dz of [-.34,.34])b(dx,y/2,dz,.11,y,.11);}
   switch(name){
    case 'bunk':bed(1.13);for(const dx of [-.62,.62])b(dx,1.1,-.9,.12,2.1,.12);
    case 'cot':case 'bed':bed(0);break;
    case 'oven':case 'hearth':b(0,.64,0,1.65,1.28,1.1,9);b(0,.48,-.57,.98,.79,.06,13);b(0,1.9,.21,.76,1.46,.65,9);b(0,.25,-.61,.54,.24,.13,15);break;
    case 'desk':case 'table':case 'bread':case 'bottles':table();for(let j=0;j<3;j++)b(-.45+j*.43,1.04,.08,.28,.24,.32,name==='bread'?15:11,round);break;
    case 'book':case 'rack':case 'rolls':for(const dx of [-.78,.78])b(dx,1.12,0,.1,2.24,.7);for(let j=0;j<4;j++){b(0,.18+j*.62,0,1.65,.09,.67);for(let k=0;k<6;k++)b(-.6+k*.22,.43+j*.62,0,.13,.39,.39,k%2?14:12);}break;
    case 'cask':case 'sack':case 'hay':for(let j=0;j<3;j++){const dx=j===2?0:j-.5,y=j===2?1.1:.4;b(dx,y,0,.88,.79,.79,name==='hay'?15:10,round);b(dx,y+.17,0,.91,.08,.82,13,round);}break;
    case 'anvil':b(0,.39,0,.81,.78,.72);b(0,.88,0,.64,.31,.49,13);b(0,1.06,0,1.55,.15,.65,13);break;
    case 'loom':for(const dx of [-.68,.68])b(dx,1,0,.16,2,.56);b(0,.43,0,1.5,.18,.33);b(0,1.79,0,1.5,.16,.27);for(let j=0;j<13;j++)b(-.56+j*.09,1.11,0,.032,1.29,.032,14);break;
    case 'trough':case 'settee':b(0,.42,0,1.69,.61,.8);b(0,.9,.36,1.7,.52,.11);break;
    case 'rubble':for(let j=0;j<5;j++)b(Math.sin(j)*.5,.18,Math.cos(j)*.3,.46,.36,.38,9,round,j);break;
    default:b(0,.52,0,1.63,1.04,.86);b(0,1.08,0,1.72,.13,.94,12);
   }
  }
  const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());return g;
 }
 const batches=Array.from({length:32},(_,id)=>{
  const mesh=new T.InstancedMesh(make(interiorPlan(id)),material,buildings.filter(b=>b.plan===id).length);
  mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh);return mesh;
 });
 return {batches,begin(){for(const m of batches)m.count=0;},show(b){const m=batches[b.plan];m.setMatrixAt(m.count++,b.matrix);},end(surface){for(const m of batches){m.visible=m.count>0;if(m.visible){m.material=surface;m.instanceMatrix.needsUpdate=true;}}}};
}

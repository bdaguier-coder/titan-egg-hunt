import * as T from '../vendor/three.module.js';
import {terrain,random} from './city-plan.js';

export function dressStreets({add,box,beam,leaf,solids,free}){
 function awning(x,z,w,d,y,direction,colors){
  const strips=12;
  for(let i=0;i<strips;i++){
   const geo=new T.PlaneGeometry(w/strips+.008,d,2,7);
   const p=geo.attributes.position;
   for(let j=0;j<p.count;j++){
    const u=p.getX(j)+(i+.5)*w/strips-w*.5,v=(p.getY(j)+d*.5)/d;
    p.setXYZ(j,u,-.25*v+.12*Math.sin(v*Math.PI)+.055*Math.cos(u*11)*v,d*v*direction);
   }
   geo.computeVertexNormals();
   add(geo,colors[i%colors.length],x,y,z);
  }
  for(const s of [-1,1]){
   const xx=x+s*w*.49,g=terrain(xx,z+d*direction);
   beam('timber',[xx,g,z+d*direction],[xx,y-.21,z+d*direction],.09);
   solids.push({x:xx,z:z+d*direction,w:.11,d:.11,h:y-.2,bottom:g});
  }
  beam('timber',[x-w*.5,y-.23,z+d*direction],[x+w*.5,y-.23,z+d*direction],.082);
 }
 function lantern(x,z){
  const y=terrain(x,z),dx=x<0?.43:-.43;
  add(new T.CylinderGeometry(.065,.13,2.95,9),'dark',x,y+1.49,z);
  add(new T.CylinderGeometry(.14,.23,.28,9),'stone',x,y+.14,z);
  beam('dark',[x,y+2.88,z],[x+dx,y+3.21,z],.05);
  const a=x+dx;
  add(new T.CylinderGeometry(.145,.108,.27,6),'lamp',a,y+2.96,z);
  add(new T.ConeGeometry(.21,.17,6),'dark',a,y+3.16,z);
  add(new T.CylinderGeometry(.145,.07,.07,6),'dark',a,y+2.79,z);
  for(let i=0;i<6;i++){
   const angle=i*Math.PI/3,dx=Math.sin(angle),dz=Math.cos(angle);
   beam('dark',[a+.11*dx,y+2.81,z+.11*dz],[a+.15*dx,y+3.10,z+.15*dz],.018);
  }
  solids.push({x,z,w:.26,d:.26,h:y+3.0,bottom:y});
 }
 function planter(x,z,w,d,seed){
  const y=terrain(x,z);
  box('stone',x,y+.23,z,w,.46,d);
  box('timber',x,y+.47,z,w-.13,.055,d-.13);
  for(let i=0;i<8;i++){
   const a=x+(random(seed+i)-.5)*(w-.15),b=z+(random(seed+i+77)-.5)*(d-.16);
   leaf(a,y+.59+random(i)*.07,b,.25+random(i+5)*.11,seed+i);
   if(i%2===0)add(new T.IcosahedronGeometry(.081,1),'flower',a,y+.78,b,.2,i);
  }
  solids.push({x,z,w,d,h:y+.48,bottom:y});
 }
 for(const [i,[x,z]] of [[-5.8,43],[5.9,37],[-5.7,30],[6.2,21],[-7.3,12],[7.2,4],[-5.8,-19],[6.7,-42],
  [-8,-76],[8,-109],[-9,-151],[8,-183],[-9,-228],[10,-273],[-41,60],[41,60],[67,36],[-69,23],[105,9],[-106,-22]].entries()){
  if(free(x,z,.35))lantern(x,z);
  if(i<10&&free(x,z+2.7,.8))planter(x,z+2.7,1.3,1.05,i*79);
 }
 for(const [x,z,w,d,height,sign,colors] of [
  [-9,40,4.0,2.5,3.4,1,['linen','linen','wine']],
  [10,33,4.8,2.2,3.35,1,['blue','linen','blue']],
  [-11,26,4.8,2.4,3.4,-1,['wine','linen','wine']],
  [8.6,15,3.6,2.0,3.2,-1,['linen','cloth']],
  [78,-21,6.4,2.3,3.88,1,['wine','linen']],
  [-79,-3,6.4,2.3,3.88,1,['cloth','linen']],
 ]){
  if(free(x-w*.49,z+d*sign,.20)&&free(x+w*.49,z+d*sign,.20))awning(x,z,w,d,terrain(x,z)+height,sign,colors);
 }
}

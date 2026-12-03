// Fixed survey of the city. Both peers derive every parcel from the same sequence.
export const EXTENT = 311;
export const WALK = 41.025;
export const districts = ['Le Vieux-Marché','La Côte des Tisserands','Les Cours de la Source','Les Hauts de la Cloche','Les Tanneries','Les Prés de la Lisière','La Porte des Veilleurs'];
export const elevations = [8.5,11.6,9.1,14.4,8.7,11.1,10.2,13.1];
export const rises = [3.6,4.5,3.1,5.4,3.9,4.8,4.7,4.2];
export const random = n => {const a=Math.sin(n*77.13+4.29)*45712.133;return a-Math.floor(a);};
const smooth = t => (t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
export function districtAt(x,z){
 if(Math.hypot(x,z)<76)return districts[0];
 if(z < -95 && Math.abs(x)<160)return districts[6];
 if(x>135 && z>25)return districts[5];
 if(x<-85 && z<48)return districts[4];
 if(z>82 && x<25)return districts[3];
 return districts[x<30?2:1];
}
export function ridge(x,z){
 const fade=smooth((Math.max(Math.abs(x),Math.abs(z))-92)/90)*smooth((EXTENT-Math.max(Math.abs(x),Math.abs(z))-6)/40);
 return fade*(13+8*Math.sin(x/73)+6*Math.cos(z/69)+4*Math.sin((x-z)/43));
}
export const STABLE={x:-14,z:69};
export const mill={x:116,z:38};
export const garden={x:-113,z:94};
export const field={x:194,z:129};
export function ringRadius(r,a){return r+13*Math.sin(a*3+r*.004)+6*Math.sin(a*5-r*.008)+3*Math.cos(a*8)
 +3.4*Math.sin(r*.071+a*3)+1.55*Math.cos(r*.102-a*7);}
export function laneAngle(i,r){return i*Math.PI/5+.12*Math.sin(r/74+i*.8);}
export function lots(){
 const out=[],grid=new Map();
 function put(x,z,lw,ld,angle,k,seed){
  const c=Math.cos(angle),s=Math.sin(angle),id=out.length,district=districtAt(x,z);
  const cell=32,ix=Math.floor(x/cell),iz=Math.floor(z/cell);
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++)for(const other of grid.get(i+','+j)??[]){
   const dx=x-other.x,dz=z-other.z;
   const disjoint=[[c,-s],[s,c],[other.c,-other.s],[other.s,other.c]].some(([vx,vz])=>{
    const proj=(w,d,cos,sin)=>.5*(w*Math.abs(vx*cos-vz*sin)+d*Math.abs(vx*sin+vz*cos));
    return Math.abs(dx*vx+dz*vz)>proj(lw+.6,ld+3.3,c,s)+proj(other.lw+.6,other.ld+3.3,other.c,other.s);
   });
   if(!disjoint)return;
  }
  const heightScale=.91+random(seed+135)*.24;
  out.push({id,x,z,lw,ld,w:Math.abs(c)*lw+Math.abs(s)*ld,d:Math.abs(s)*lw+Math.abs(c)*ld,angle,c,s,
   base:ridge(x,z),heightScale,h:elevations[k]*heightScale,rh:rises[k]*heightScale,kind:k,upper:k%3===1,balcony:k%3!==0,
   district,plan:(id*13+3)%32,tint:random(seed+232),seed});
  const key=ix+','+iz;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(out.at(-1));
 }
 // The market approach, central fountain and equipment district retain their landmarks.
 for(const z of [43,23,2,-21,-43])for(const x of [-35,-15,15,35]){
  const i=out.length;put(x+3.4*Math.sin(z*.09+x)+2.3*Math.sin(z*.055),z+3.1*Math.sin(x*.21+z*.02),10+random(i)*2,10.4+random(i+1)*2,.1*Math.sin(z), (i*5+2)%8,i);
 }
 const families=[[0,1,3,7],[1,2,6,0],[0,2,4,6],[1,3,7,5],[2,4,5,0],[4,0,6,2],[5,7,2,3]];
 for(let ring=0;ring<23;ring++){
  const r=73+ring*15.8+(ring%4===0?2:0),count=Math.floor(2*Math.PI*r/13.8);
  for(let j=0;j<count;j++){
   const seed=1000+ring*251+j,a=2*Math.PI*(j+.48*(ring%2)+.18*random(seed))/count;
   const drift=.054*Math.sin(a*4+ring*.7)+.043*Math.cos(a*2-ring*.4),bearing=a+drift;
   const radius=ringRadius(r,bearing)+1.35*(random(seed+68)-.5),x=radius*Math.cos(bearing),z=radius*Math.sin(bearing);
   if(Math.max(Math.abs(x),Math.abs(z))>EXTENT-17 || Math.abs(x)<15&&z<-52)continue;
   if([mill,garden,field,{x:3,z:84},{x:78,z:-24},{x:-79,z:-6}].some(p=>Math.hypot(x-p.x,z-p.z)<(p===field?29:19)))continue;
   if(Math.abs(x)<46&&Math.abs(z)<56)continue;
   if(Array.from({length:10},(_,i)=>i).some(i=>Math.abs(Math.atan2(Math.sin(bearing-laneAngle(i,r)),Math.cos(bearing-laneAngle(i,r))))*r<(i%3?5:10)))continue;
   const district=districts.indexOf(districtAt(x,z)),family=families[district],kind=family[Math.floor(random(seed+7)*4)];
   const tangent=(ringRadius(r,bearing+.006)-ringRadius(r,bearing-.006))/.012;
   const angle=Math.PI/2-bearing+Math.atan(tangent/radius)+.16*(random(seed+22)-.5);
   put(x,z,7.3+random(seed+9)*3.2,8.4+random(seed+19)*3,angle,kind,seed);
  }
 }
 return out;
}
export function lotPoint(b,u,v){
 const dx=u*(b.lw??b.w)/10,dz=v*(b.ld??b.d)/11,c=b.c??(b.turn?0:1),s=b.s??(b.turn?1:0);
 return {x:b.x+c*dx+s*dz,z:b.z-s*dx+c*dz};
}
export function localPoint(b,x,z){
 const dx=x-b.x,dz=z-b.z,c=b.c??(b.turn?0:1),s=b.s??(b.turn?1:0);
 return {x:(c*dx-s*dz)*10/(b.lw??b.w),z:(s*dx+c*dz)*11/(b.ld??b.d)};
}
export function sectorKey(x,z,size=24){return Math.floor(x/size)+','+Math.floor(z/size);}
export function spatialIndex(items,size=24){
 const cells=new Map();
 for(const b of items){
  for(let i=Math.floor((b.x-b.w/2-3)/size);i<=Math.floor((b.x+b.w/2+3)/size);i++)
   for(let j=Math.floor((b.z-b.d/2-3)/size);j<=Math.floor((b.z+b.d/2+3)/size);j++){
    const key=i+','+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(b);
   }
 }
 return (x,z)=>cells.get(sectorKey(x,z,size))??[];
}
const survey=lots(),parcels=spatialIndex(survey);
export function terrain(x,z){
 let h=ridge(x,z);
 for(const b of parcels(x,z)){
  const p=localPoint(b,x,z),d=Math.max((Math.abs(p.x)-5.35)*b.lw/10,(Math.abs(p.z)-5.8)*b.ld/11);
  if(d<0)return b.base;
  if(d<2.8)h+=(b.base-h)*(1-smooth(d/2.8));
 }
 const channel=Math.abs(x-mill.x)<15?Math.abs(z-mill.z):20;
 return h-1.6*(1-smooth((channel-1)/2));
}
// The terrain mesh is excavated below wine cellars. House floors and stair treads cover the cut.
export function terrainMeshHeight(x,z){
 const h=terrain(x,z);
 for(const b of parcels(x,z))if(b.kind===5){
  const q=localPoint(b,x,z),inset=Math.min(5.5-Math.abs(q.x),5.75-Math.abs(q.z));
  if(inset>0)return h-3.55*Math.min(1,inset*1.35);
 }
 return h;
}
export function cellarStair(q){return q.x< -1.7&&q.x> -4.85&&q.z> -3.85&&q.z<4.2?-3.05*Math.min(1,Math.max(0,(4.1-q.z)/6.7)):null;}
export function loftStair(q,h){return q.x>2.65&&q.x<4.65&&q.z> -4.4&&q.z<4.1?3.26+Math.min(1,Math.max(0,(3.9-q.z)/7.75))*(h-3.26):null;}
export const stairRuns=[{x:-43,z:EXTENT-6.1,dir:1},{x:43,z:-EXTENT+6.1,dir:-1}];
export function rampLevel(x,z){
 for(const r of stairRuns){const t=(x-r.x)*r.dir;
  if(Math.abs(z-r.z)<2.05&&t>=-1&&t<=85)return WALK*Math.max(0,Math.min(1,t/80));}
 return null;
}

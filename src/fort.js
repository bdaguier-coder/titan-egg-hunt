import {EXTENT as E,WALK,stairRuns,mill,garden,field,terrain,random} from './city-plan.js';
export const BREACH_Z=-(E+2), BREACH_HALF=20, OUTER_LIMIT=356, APPROACH_HALF=52;
export function buildFort({box,block,cyl,beam,leaf,rock,solids,eggSites,phase}){
 const normal=(task)=>phase('closed',task);
 const broken=(task)=>phase('open',task);
 const wall=E+2,edge=E-1.6,corner=E-4.5;
 const platform=(x,z,w,d,y,h=.55)=>{
  box('stone',x,y-h/2,z,w,h,d);solids.push({x,z,w,d,h:y,bottom:y-h,parapet:y===WALK});};
 for(const sign of [-1,1]){
  for(const along of [false,true]){
   const pt=(t,r)=>along?[t,sign*r]:[sign*r,t];
   const draw=(m,t,r,y,w,h,d)=>{const [x,z]=pt(t,r);box(m,x,y,z,along?w:d,h,along?d:w);};
   const north=along&&sign===-1;
   const wallPart=(min,max)=>{
    const span=max-min,[x,z]=pt((min+max)/2,wall),w=along?span:3.5,d=along?3.5:span;
    box('stone',x,20.5,z,w,41,d);block(x,20.5,z,w,41,d);
    if(north)solids.push({x,z,w,d,h:41,fortPhase:'open'});
   };
   const walkPart=(min,max)=>{
    const span=max-min,[x,z]=pt((min+max)/2,edge);
    platform(x,z,along?span:4.7,along?4.7:span,WALK);
    draw('stone',(min+max)/2,wall+1,41.25,span,.9,1.1);
   };
   if(north){
    wallPart(-wall,-BREACH_HALF);wallPart(BREACH_HALF,wall);
    walkPart(-edge,-BREACH_HALF);walkPart(BREACH_HALF,edge);
    normal(()=>{
     wallPart(-BREACH_HALF,-10);wallPart(10,BREACH_HALF);walkPart(-BREACH_HALF,BREACH_HALF);
    });
   }else{
    wallPart(-wall,0);wallPart(0,wall);walkPart(-edge,edge);
   }
   for(let t=-wall+2;t<wall;t+=5.2){
    const battlement=()=>draw('stone',t,wall+1,42.4,2.2,1.6,1.1);
    if(north&&Math.abs(t)<BREACH_HALF+1)normal(battlement);else battlement();
   }
   for(let t=-wall+14;t<wall;t+=28){
    const buttress=()=>{draw('stone',t,wall-1,18.5,2.5,37,3.9);draw('stone',t,wall-1,3.7,3.3,7.4,4.6);};
    if(north&&Math.abs(t)<BREACH_HALF+2)normal(buttress);else buttress();
   }
   for(const t of [-186,0,186]){
    const lookout=()=>{
     const [x,z]=pt(t,edge-1.2);platform(x,z,6.2,6.2,WALK);
     draw('wood',t,edge-.7,WALK+.37,1.7,.74,1.15);
     draw('dark',t,edge+.35,WALK+1.05,.51,.51,2.8);
     draw('wood',t+2,edge-.6,WALK+.48,1.1,.96,.96);
     eggSites.push({x,y:WALK+.68,z,place:'rempart',roof:true});
    };
    if(north&&t===0)normal(lookout);else lookout();
   }
  }
  for(const other of [-1,1]){
   const x=sign*corner,z=other*corner;
   // Towers open at the level of the parapet. Their decks bridge both sides.
   cyl('stone',x,WALK/2,z,5.1,WALK,12);platform(x,z,8.5,8.5,WALK);
   block(x,WALK/2,z,7.8,WALK,7.8);solids.push({x,z,w:7.8,d:7.8,h:WALK});
   for(const dx of [-3.4,3.4])for(const dz of [-3.4,3.4])box('timber',x+dx,WALK+1.45,z+dz,.26,2.9,.26);
   box('roofDark',x,WALK+3,z,8,.35,8);
   eggSites.push({x,y:WALK+.68,z,place:'tour',roof:true});
  }
 }
 for(const r of stairRuns){
  const stair=()=>{
  for(let i=0;i<160;i++){const t=(i+.5)*.5,h=(i+1)*WALK/160;
   box('stone',r.x+r.dir*t,h/2,r.z, .51,h,4.1);
   if(i%12===0)box('timber',r.x+r.dir*t,h+.6,r.z-Math.sign(r.z)*1.95,.11,1.22,.11);}
  const topX=r.x+80*r.dir,topZ=r.z+Math.sign(r.z)*1.95;
  platform(topX,topZ,6.6,7.9,WALK);
  for(const dx of [-2.8,2.8])for(const dz of [-3.35,3.35]){
   box('stone',topX+dx,WALK+1.52,topZ+dz,.56,3.05,.56);}
  box('roofDark',topX,WALK+3.32,topZ,7.6,.47,8.8);
  beam('timber',[r.x,1.15,r.z-Math.sign(r.z)*1.95],[r.x+80*r.dir,WALK+1.15,r.z-Math.sign(r.z)*1.95],.13);
  for(let j=0;j<8;j++){const h=(j+1)*WALK/8;block(r.x+(j+.5)*10*r.dir,h*.47,r.z,10,h*.94,4);}
  };
  if(r.z<0)normal(stair);else stair();
 }
 normal(()=>{
  for(const x of [-11,11]){cyl('stone',x,21,-wall,4.5,42);block(x,21,-wall,8,42,8);}
  box('stone',0,30,-wall,21,21,3.5);block(0,30,-wall,21,21,3.5);
  for(let x=-8;x<=8;x+=1.2)box('dark',x,8,-wall,.17,16,.22);
 });
 broken(()=>{
  for(const side of [-1,1]){
   const edgeWidths=[8,7.2,5.1,5.7,3.5,4.4,2.8,1.2,2.15,.85];
   for(const [i,w] of edgeWidths.entries()){
    const x=side*(BREACH_HALF-w/2),y=(i+.5)*4.1,z=BREACH_Z+(random(i+side*15)-.5)*.8;
    box('stone',x,y,z,w,4.11,3.6);
    solids.push({x,z,w,d:3.6,h:y+2.055,bottom:y-2.055});
   }
   for(let i=0;i<76;i++){
    const seed=i+side*83,x=side*(11+random(seed+41)*22),z=BREACH_Z+(random(seed+12)-.5)*25;
    const size=.27+Math.pow(random(seed+13),2.6)*2.34,y=terrain(x,z);
    rock(x,y+size*.22,z,size,random(seed+8)*7);
    if(size>1.3)solids.push({x,z,w:size,d:size,h:y+size*.61,bottom:y-.15});
   }
  }
  for(let i=0;i<75;i++){
   const x=(random(i+249)-.5)*24,z=BREACH_Z+(random(i+401)-.5)*26;
   rock(x,terrain(x,z)+.04,z,.06+random(i+534)*.28,i);
  }
 });
 // The mill leat and its two short bridges can be crossed on foot.
 for(const x of [-8,8]){
  const bx=mill.x+x,h=terrain(bx,mill.z+4)+.32;
  platform(bx,mill.z,3.2,8,h,.32);
  for(const dx of [-1.52,1.52]){box('wood',bx+dx,h+.78,mill.z,.11,.14,8);for(const dz of [-3,0,3])box('wood',bx+dx,h+.38,mill.z+dz,.13,.8,.13);}
 }
 box('glass',mill.x,terrain(mill.x,mill.z)+.18,mill.z,27,.16,2.4);
 for(let j=0;j<12;j++){const x=field.x-11+j*1.8;for(let k=0;k<8;k++){const z=field.z-10+k*2.7;
  box('ochre',x,terrain(x,z)+.13,z,.59,.22,2.45);}}
 // The hedge and vaulted gallery conceal a second way out of the orchard.
 const gy=terrain(garden.x,garden.z);
 for(const side of [-1,1])for(let n=0;n<6;n++){
  const x=garden.x-10+n*4,z=garden.z+side*6.7,y=terrain(x,z);
  if(side===1&&n===4)continue;
  box('stone',x,y+.54,z,3.94,1.08,.56);solids.push({x,z,w:3.94,d:.56,h:y+1.08,bottom:y-.5});
  leaf(x,y+1.44,z,1.96,n*.7);
 }
 for(let n=0;n<5;n++){
  const x=garden.x-8+n*4,z=garden.z-3.6;
  for(const side of [-1,1]){box('stone',x,gy+1.46,z+side*1.8,.46,3.25,.54);
   solids.push({x,z:z+side*1.8,w:.46,d:.54,h:gy+3.1,bottom:gy-.35});}
  box('timber',x,gy+3.28,z,.3,.28,4.3);
  box('roofDark',x,gy+3.56,z,4.15,.35,4.5);
  solids.push({x,z,w:4.15,d:4.5,h:gy+3.74,bottom:gy+3.38});
 }
 for(let j=0;j<12;j++){const a=j*Math.PI/6,x=garden.x+10*Math.cos(a),z=garden.z+8*Math.sin(a),y=terrain(x,z);
  cyl('timber',x,y+1.6,z,.2,3.2,7);leaf(x,y+3.4,z,2.4,j);}
}

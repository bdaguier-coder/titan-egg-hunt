import * as T from '../vendor/three.module.js';

// Elliptical sections describe the rib cage, muzzle, and tapered muscle groups.
function loft(sections,sides=14){
 const vertices=[],uv=[],indices=[];
 for(const [j,[z,y,w,h]] of sections.entries())for(let i=0;i<=sides;i++){
  const a=i/sides*Math.PI*2;
  vertices.push(Math.cos(a)*w,y+Math.sin(a)*h,z);
  uv.push(i/sides,j/(sections.length-1));
  if(j&&i){
   const b=j*(sides+1)+i,a=b-sides-1;
   indices.push(a-1,a,b-1,a,b,b-1);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setIndex(indices);
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.computeVertexNormals();
 return geometry;
}

export const horseShapes={
 barrel:loft([[-.87,1.08,.015,.04],[-.79,1.08,.23,.26],[-.58,1.09,.36,.38],[-.33,1.06,.37,.45],
  [-.05,1.02,.37,.46],[.28,1.06,.34,.43],[.53,1.15,.28,.40],[.72,1.23,.20,.27],[.78,1.33,.025,.05]]),
 muzzle:loft([[.52,1.73,.02,.025],[.59,1.77,.14,.15],[.71,1.76,.18,.19],[.83,1.69,.16,.17],
  [.97,1.58,.125,.135],[1.13,1.49,.128,.108],[1.23,1.49,.105,.084],[1.26,1.50,.01,.025]],12),
};

export function buildHorse(add){
 const bay=0x8e532e,muscle=0x905330,shadow=0x4f3128,mane=0x2d221c,leather=0x503225;
 const body=(...args)=>add('body',...args),head=(...args)=>add('horse-head',...args);
 body('barrel',bay,0,0,0,1,1,1);
 body('oval',muscle,0,1.44,.48,.22,.52,.33,.41);
 body('oval',mane,0,1.60,.30,.087,.45,.17,.46);
 body('oval',0x535f4c,0,1.363,-.11,.34,.052,.295);
 body('oval',leather,0,1.417,-.16,.267,.083,.237);
 body('oval',leather,0,1.455,.023,.24,.064,.057);
 body('oval',leather,0,1.468,-.35,.255,.071,.061);
 add('horse-tail','oval',mane,0,.91,-.905,.087,.37,.10,-.22);
 add('horse-tail','oval',mane,0,.62,-.976,.105,.246,.097,-.15);
 head('muzzle',bay,0,0,0,1,1,1);
 head('oval',shadow,0,1.472,1.18,.117,.086,.092,-.2);
 for(const side of [-1,1]){
  head('oval',bay,side*.12,1.97,.658,.057,.145,.05,.18,0,-side*.22);
  head('oval',shadow,side*.13,1.984,.696,.033,.10,.018,.18,0,-side*.22);
  head('oval',0x221b18,side*.149,1.755,.842,.027,.039,.046);
  head('oval',0x99805d,side*.16,1.767,.871,.012,.013,.012);
  head('oval',0x2c211c,side*.075,1.517,1.245,.035,.025,.016,-.3,side*.42);
  head('ring',leather,0,1.555,1.013,.146,.138,.087,-.18);
  head('box',leather,side*.147,1.668,.88,.018,.028,.267,.10,side*.01,side*.22);
  body('box',leather,side*.318,1.18,-.045,.025,.24,.040);
  body('ring',0x9c835d,side*.335,.96,-.045,.057,.075,.08,0,Math.PI/2);
  for(const end of [-1,1]){
   const id=side+':'+end;
   const hip=end>0?.49:-.58;
   add('horse-upper:'+id,'oval',muscle,0,-.17,end>0?.015:.048,end>0?.103:.142,.24,.14,end>0?.06:-.31);
   add('horse-lower:'+id,'oval',shadow,0,-.17,0,.054,.245,.067,.06);
   add('horse-lower:'+id,'oval',0x342c28,0,-.407,.026,.076,.065,.097);
  }
 }
}

const wave=(x)=>Math.sin(Math.PI*2*x);
export function horseLegPose(side,end,travel,speed){
 const gait=speed<.15?0:speed<4?1:speed<8?2:3;
 const stride=[1,1.45,2.1,3.8][gait];
 const offset=gait===3?(end>0?.45:0)+(side>0?.10:0):
  gait===2?(side===end?.5:0):(end>0?.23:0)+(side>0?.5:0);
 const phase=travel/stride+offset;
 const swing=gait?wave(phase)*[0,.21,.33,.52][gait]:0;
 const lift=gait?Math.max(0,wave(phase+.25))*[0,.27,.39,.62][gait]:0;
 const upper=swing+lift*.28+(end<0?-.12:.05);
 const knee=.53;
 return {
  x:side*(end>0?.206:.24),y:.99,z:end>0?.50:-.58,
  upper,lower:swing-lift-(end<0?-.13:.04),
  kneeY:.99-knee*Math.cos(upper),kneeZ:(end>0?.50:-.58)-knee*Math.sin(upper),
 };
}

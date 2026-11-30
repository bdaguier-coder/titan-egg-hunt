import {collide} from './world.js';
import {localPoint,lotPoint} from './city-plan.js';

// Fine navigation in a single house, including its front and rear thresholds.
// Sampled edges use exactly the same collision routine as walking characters.
export function roomRoute(b,start,goal,r=.22){
 const width=25,depth=33,step=.52;
 const point=i=>lotPoint(b,(i%width-12)*step,(Math.floor(i/width)-16)*step);
 const cell=p=>{const q=localPoint(b,p.x,p.z);return Math.max(0,Math.min(depth-1,Math.round(q.z/step)+16))*width+Math.max(0,Math.min(width-1,Math.round(q.x/step)+12));};
 function clear(from,to){
  const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.22));
  for(let i=1;i<=n;i++){const x=from.x+(to.x-from.x)*i/n,z=from.z+(to.z-from.z)*i/n,p={x,y:start.y,z};
   collide(p,r);if(Math.hypot(p.x-x,p.z-z)>.002)return false;}
  return true;
 }
 if(clear(start,goal))return [goal];
 const a=cell(start),end=cell(goal),prev=new Int16Array(width*depth).fill(-1),queue=[a];prev[a]=a;
 for(let cursor=0;cursor<queue.length;cursor++){
  const h=queue[cursor],from=h===a?start:point(h);
  if(h===end||Math.hypot(from.x-goal.x,from.z-goal.z)<2.2&&clear(from,goal)){
   const result=[goal];for(let j=h;j!==a;j=prev[j])result.push(point(j));return result.reverse();
  }
  for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]){
   const x=h%width+dx,z=Math.floor(h/width)+dz,j=z*width+x;
   if(x<0||x>=width||z<0||z>=depth||prev[j]>=0||!clear(from,point(j)))continue;
   prev[j]=h;queue.push(j);
  }
 }
 return [];
}

import {terrain} from './city-plan.js';

// Cached clearance maps for small and large bodies. Diagonals never cut a blocked corner.
export class StreetRoutes {
 constructor(radius,collision){this.limit=radius;this.collision=collision;this.step=2.5;this.n=Math.floor((radius-2)*2/this.step)+1;this.grids=new Map();this.revision=0;}
 invalidate(){this.grids.clear();this.revision++;}
 point(i){return {x:(i%this.n)*this.step-this.limit+2,z:Math.floor(i/this.n)*this.step-this.limit+2};}
 cell(x,z){const v=a=>Math.max(0,Math.min(this.n-1,Math.round((a+this.limit-2)/this.step)));return v(z)*this.n+v(x);}
 clearance(radius){return radius<=.78?.8:radius<=1.46?1.46:Math.ceil(radius*2)/2;}
 map(radius){
  const clearance=this.clearance(radius);
  if(this.grids.has(clearance))return this.grids.get(clearance);
  const grid=new Uint8Array(this.n*this.n);
  this.grids.set(clearance,grid);return grid;
 }
 route(start,goal,radius){
  const grid=this.map(radius),n=this.n,openCell=i=>{
   if(i<0||i>=grid.length)return false;
   if(!grid[i]){const {x,z}=this.point(i),p={x,y:terrain(x,z),z};this.collision(p,this.clearance(radius),true);grid[i]=Math.hypot(p.x-x,p.z-z)<.001?1:2;}
   return grid[i]===1;
  },near=(p)=>{
   const home=this.cell(p.x,p.z);let best=-1,dist=Infinity;
   for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){
    const col=home%n+dx,j=home+dz*n+dx;if(col<0||col>=n||!openCell(j))continue;const q=this.point(j),d=(p.x-q.x)**2+(p.z-q.z)**2;if(d<dist){best=j;dist=d;}
   }return best;
  };
  const a=near(start),b=near(goal);if(a<0||b<0||a===b)return [];
  const prev=new Map(),cost=new Map([[a,0]]),closed=new Set(),target=this.point(b),heap=[];
  const push=(id,g)=>{
   const p=this.point(id),node={id,f:g+Math.hypot(p.x-target.x,p.z-target.z)/this.step};
   let i=heap.length;heap.push(node);
   while(i){const parent=(i-1)>>1;if(heap[parent].f<=node.f)break;heap[i]=heap[parent];i=parent;}heap[i]=node;
  };
  const pop=()=>{
   const first=heap[0],last=heap.pop();if(!heap.length)return first.id;
   let i=0;
   while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1].f<heap[child].f)child++;
    if(last.f<=heap[child].f)break;heap[i]=heap[child];i=child;}
   heap[i]=last;return first.id;
  };
  push(a,0);let found=false;
  while(heap.length&&closed.size<4200){
   const h=pop();if(h===b){found=true;break;}if(closed.has(h))continue;closed.add(h);
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dz)continue;const i=h+dx+dz*n;
    if(closed.has(i)||!openCell(i)||Math.abs(i%n-h%n)>1||dx&&dz&&(!openCell(h+dx)||!openCell(h+dz*n)))continue;
    const g=cost.get(h)+(dx&&dz?1.414:1);if(g>=(cost.get(i)??Infinity)-.0001)continue;
    prev.set(i,h);cost.set(i,g);push(i,g);
   }
  }
  if(!found)return [];const path=[];for(let j=b;j!==a;j=prev.get(j))path.push(this.point(j));path.push(this.point(a));return path.reverse();
 }
 clear(a,b,r){
  const dx=b.x-a.x,dz=b.z-a.z,steps=Math.ceil(Math.hypot(dx,dz)/.75);
  for(let i=1;i<=steps;i++){const x=a.x+dx*i/steps,z=a.z+dz*i/steps,p={x,y:terrain(x,z),z};
   this.collision(p,r,true);if(Math.abs(p.x-x)+Math.abs(p.z-z)>.008)return false;}
  return true;
 }
 next(t,goal,time,r){
  if(!t.route||t.routeRevision!==this.revision||time>=t.routeAt||Math.hypot(goal.x-t.goalX,goal.z-t.goalZ)>3){
   t.route=this.clear(t.pos,goal,r)?[]:this.route(t.pos,goal,r);
   t.routeRevision=this.revision;t.routeAt=time+(t.chasing?.7:3.25);t.goalX=goal.x;t.goalZ=goal.z;
  }
  while(t.route.length&&Math.hypot(t.pos.x-t.route[0].x,t.pos.z-t.route[0].z)<.75)t.route.shift();
  return t.route[0]??goal;
 }
}

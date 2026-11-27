// Cached clearance maps for small and large bodies. Diagonals never cut a blocked corner.
export class StreetRoutes {
 constructor(radius,collision){this.limit=radius;this.collision=collision;this.step=2.5;this.n=Math.floor((radius-2)*2/this.step)+1;this.grids=new Map();}
 point(i){return {x:(i%this.n)*this.step-this.limit+2,z:Math.floor(i/this.n)*this.step-this.limit+2};}
 cell(x,z){const v=a=>Math.max(0,Math.min(this.n-1,Math.round((a+this.limit-2)/this.step)));return v(z)*this.n+v(x);}
 map(radius){
  const clearance=radius<=.78?.8:1.46;
  if(this.grids.has(clearance))return this.grids.get(clearance);
  const grid=new Uint8Array(this.n*this.n);
  for(let i=0;i<grid.length;i++){const {x,z}=this.point(i),p={x,y:0,z};this.collision(p,clearance,true);grid[i]=Math.hypot(p.x-x,p.z-z)<.001;}
  this.grids.set(clearance,grid);return grid;
 }
 route(start,goal,radius){
  const grid=this.map(radius),n=this.n,near=(p)=>{
   const home=this.cell(p.x,p.z);let best=-1,dist=Infinity;
   for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){
    const j=home+dz*n+dx;if(!grid[j])continue;const q=this.point(j),d=(p.x-q.x)**2+(p.z-q.z)**2;if(d<dist){best=j;dist=d;}
   }return best;
  };
  const a=near(start),b=near(goal);if(a<0||b<0||a===b)return [];
  const prev=new Int32Array(grid.length).fill(-1),cost=new Float32Array(grid.length).fill(Infinity);
  const open=[a],target=this.point(b),estimate=i=>{const p=this.point(i);return cost[i]+Math.hypot(p.x-target.x,p.z-target.z)/this.step;};
  cost[a]=0;let found=false;
  for(let guard=0;open.length&&guard<grid.length;guard++){
   let k=0;for(let j=1;j<open.length;j++)if(estimate(open[j])<estimate(open[k]))k=j;
   const h=open[k];open[k]=open[open.length-1];open.pop();if(h===b){found=true;break;}
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dz)continue;const i=h+dx+dz*n;
    if(!grid[i]||Math.abs(i%n-h%n)>1||dx&&dz&&(!grid[h+dx]||!grid[h+dz*n]))continue;
    const g=cost[h]+(dx&&dz?1.414:1);if(g>=cost[i]-.0001)continue;
    prev[i]=h;cost[i]=g;open.push(i);
   }
  }
  if(!found)return [];const path=[];for(let j=b;j!==a;j=prev[j])path.push(this.point(j));path.push(this.point(a));return path.reverse();
 }
 clear(a,b,r){
  const dx=b.x-a.x,dz=b.z-a.z,steps=Math.ceil(Math.hypot(dx,dz)/.75);
  for(let i=1;i<=steps;i++){const x=a.x+dx*i/steps,z=a.z+dz*i/steps,p={x,y:0,z};
   this.collision(p,r,true);if(Math.abs(p.x-x)+Math.abs(p.z-z)>.008)return false;}
  return true;
 }
 next(t,goal,time,r){
  if(!t.route||time>=t.routeAt||Math.hypot(goal.x-t.goalX,goal.z-t.goalZ)>3){
   t.route=this.clear(t.pos,goal,r)?[]:this.route(t.pos,goal,r);
   t.routeAt=time+(t.chasing?.7:3.25);t.goalX=goal.x;t.goalZ=goal.z;
  }
  while(t.route.length&&Math.hypot(t.pos.x-t.route[0].x,t.pos.z-t.route[0].z)<.75)t.route.shift();
  return t.route[0]??goal;
 }
}

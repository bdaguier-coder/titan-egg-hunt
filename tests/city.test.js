import test from 'node:test';
import assert from 'node:assert/strict';
import {lots,lotPoint,localPoint,UPPER_FLOOR,stairLevel} from '../src/boroughs.js';
import {StreetRoutes} from '../src/navigation.js';
import {houseWalls} from '../src/world.js';
import {resolveRect} from '../src/physics.js';
import {BITE_TIME,jawAt} from '../src/capture.js';
import {giants} from '../src/giants.js';

test('Les sept quartiers, les pièces hautes et les orientations ont des accès cohérents',()=>{
 const city=lots();assert.ok(city.length>1000);assert.equal(new Set(city.map(b=>b.district)).size,7);
 for(const b of city){
  const walls=houseWalls(b);
  for(const sign of [-1,1]){
   const door=lotPoint(b,0,sign*5.5),point={...door};
   for(const panel of walls){
    const dx=point.x-panel.x,dz=point.z-panel.z,q={x:dx*b.c-dz*b.s,z:dx*b.s+dz*b.c};
    resolveRect(q,{x:0,z:0,w:panel.rw,d:panel.rd},.36);
    point.x=panel.x+q.x*b.c+q.z*b.s;point.z=panel.z-q.x*b.s+q.z*b.c;
   }
   assert.ok(Math.hypot(point.x-door.x,point.z-door.z)<.001);
  }
  const landing=lotPoint(b,-3.78,3.36),local=localPoint(b,landing.x,landing.z);
  assert.ok(Math.abs(local.x+3.78)<.00001&&Math.abs(local.z-3.36)<.00001);
  if(b.upper)assert.equal(stairLevel(b,landing.x,landing.z),UPPER_FLOOR);
 }
});
test('Un Titan contourne un bâtiment avec un dégagement suffisant pour son gabarit',()=>{
 const wall={x:0,z:0,w:8,d:14};const collision=(p,r)=>resolveRect(p,wall,r);
 const planner=new StreetRoutes(24,collision),start={x:-10,z:0},end={x:11,z:0};
 for(const radius of [.5,1.28]){
  assert.equal(planner.clear(start,end,radius),false);const route=planner.route(start,end,radius);
  assert.ok(route.length>3);assert.ok(route.some(p=>Math.abs(p.z)>=7+radius));
  for(const [i,p] of route.entries())assert.ok(planner.clear(i?route[i-1]:start,p,radius));
  assert.ok(planner.clear(route.at(-1),end,radius));
 }
});
test('Les dix profils courent plus vite que le sprint du joueur et couvrent 3 à 15 mètres',()=>{
 assert.equal(giants.length,10);assert.equal(Math.min(...giants.map(x=>x[0])),3);
 assert.equal(Math.max(...giants.map(x=>x[0])),15);assert.ok(giants.every(x=>x[1]>6.4));
});
test('La mâchoire s’ouvre avant la morsure et se referme à l’impact',()=>{
 assert.equal(jawAt(0),0);assert.equal(jawAt(3.49),1);
 assert.ok(jawAt(BITE_TIME+.17)<.03);assert.ok(jawAt(4.5)<.2);
});


import test from 'node:test';
import assert from 'node:assert/strict';
import {lots,districts,terrain,rampLevel,stairRuns,WALK,lotPoint,cellarStair,loftStair} from '../src/city-plan.js';
import {interiorPlan} from '../src/interiors.js';
import {createPopulation} from '../src/living-city.js';
test('Deux relevés identiques, sept quartiers et une altitude variable',()=>{
 const houses=lots();assert.deepEqual(houses,lots());assert.ok(houses.length>1000);
 assert.equal(new Set(houses.map(b=>b.id)).size,houses.length);
 for(const d of districts)assert.ok(houses.filter(b=>b.district===d).length>20);
 assert.ok(Math.max(...houses.map(b=>b.base))>24);
 for(const b of houses){const p=lotPoint(b,0,0);assert.ok(Math.abs(terrain(p.x,p.z)-b.base)<.001);}
});
test('Trente-deux plans ont des cloisons différentes et des ouvertures praticables',()=>{
 const plans=Array.from({length:32},(_,i)=>interiorPlan(i));
 assert.equal(new Set(plans.map(p=>JSON.stringify(p.walls))).size,32);
 assert.equal(new Set(lots().map(b=>b.plan)).size,32);
 for(const p of plans)for(const w of p.walls)assert.ok(w.w>0 && w.d>0);
 assert.ok(Math.abs(cellarStair({x:-3,z:4.15}))<.001);assert.equal(cellarStair({x:-3,z:-3}),-3.05);
 assert.equal(loftStair({x:3.3,z:-4.3},10.9),10.9);
});
test('Les deux escaliers relient le sol au chemin de ronde sans saut',()=>{
 for(const r of stairRuns){let last=0;
  for(let i=0;i<=160;i++){const y=rampLevel(r.x+r.dir*i/2,r.z);
   assert.ok(y>=last && y-last<.27);last=y;}
  assert.equal(last,WALK);}
});
test('Population commune, animaux et attelages suivent des parcours déterministes',()=>{
 const a=createPopulation(lots()),b=createPopulation(lots());assert.deepEqual(a,b);
 for(const kind of ['chat','chien','poule','coq','cheval','oiseau','éclaireur','charrette','chariot','charrue'])
  assert.ok(a.some(e=>e.kind===kind));
 for(const e of a.filter(e=>e.routeStops.length))assert.ok(e.routeStops.length>=4);
});

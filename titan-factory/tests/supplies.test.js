import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {Supplies} from '../src/supplies.js';
import {lots} from '../src/boroughs.js';
import {ROUND_SECONDS,formatTime} from '../src/rules.js';
test('Le harnais et les bonbonnes se ramassent en maison. Le réservoir assure trente tirs.',()=>{
 const s=new Supplies(new T.Scene());s.reset(lots());const kit=s.items.find(i=>i.type==='kit'),gas=s.items.find(i=>i.type==='gas');
 assert.equal(s.fire(),false);assert.equal(s.take(gas),false);assert.equal(s.nearby(kit.mesh.position,null),undefined);
 assert.equal(s.nearby(kit.mesh.position,kit.b),kit);assert.equal(s.take(kit),true);assert.equal(s.take(kit),false);assert.equal(s.take(gas),false);
 for(let i=0;i<30;i++)assert.equal(s.fire(),true);assert.equal(s.fire(),false);
 assert.equal(s.take(gas),true);assert.equal(s.gas,30);assert.equal(s.recharged,true);s.reset(lots());assert.equal(s.equipped,false);assert.equal(s.gas,0);
 assert.equal(formatTime(ROUND_SECONDS),'10:00');
});


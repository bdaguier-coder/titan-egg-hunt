import test from 'node:test';
import assert from 'node:assert/strict';
import {invasionSchedule,remainingSlots,waveCapacity} from '../src/invasion-waves.js';
import {QuestLog} from '../src/city-quests.js';
import {horseLegPose} from '../src/horse-model.js';

test('Deux minutes sans Titan, puis quatre plafonds distincts',()=>{
 assert.deepEqual([0,119.99,120,179.99,180,299.99,300,479.99,480,599]
  .map(time=>waveCapacity(time)),[0,0,3,3,8,8,16,16,25,25]);
 const titans=[{role:'entrant'},{role:'inside'},{role:'inside',defeated:true},{role:'reserve'}];
 assert.equal(remainingSlots(titans,120),1);
 assert.equal(remainingSlots(titans,100),0);
 assert.equal(waveCapacity(20,invasionSchedule([{at:20,cap:2}])),2);
 assert.equal(waveCapacity(20,invasionSchedule([{at:20,cap:300}])),0);
});

test('Les missions vérifient le déclencheur et l’ordre des étapes',()=>{
 const log=new QuestLog(),letter=log.available('talk:baker',0)[0];
 assert.equal(log.advance(letter,'talk:guard'),null);
 assert.deepEqual(log.advance(letter,'talk:baker'),{next:1,complete:false});
 assert.ok(log.available('talk:guard',0).includes(letter));
 assert.deepEqual(log.advance(letter,'talk:guard'),{next:2,complete:true});
 assert.equal(log.advance(letter,'talk:guard'),null);
 assert.ok(log.available('talk:guard',119.9).every(q=>q.id!=='signal'));
 assert.ok(log.available('talk:guard',120).some(q=>q.id==='signal'));
});

test('Les quatre jambes différencient le repos, le trot diagonal et le galop',()=>{
 const rest=horseLegPose(1,1,7,0);
 assert.deepEqual(rest,horseLegPose(1,1,0,0));
 assert.ok(Math.abs(horseLegPose(1,1,3.8,6).upper-horseLegPose(-1,-1,3.8,6).upper-.17)<1e-10);
 const left=horseLegPose(-1,1,2.41,12),right=horseLegPose(1,1,2.41,12);
 assert.notEqual(left.upper,right.upper);
});

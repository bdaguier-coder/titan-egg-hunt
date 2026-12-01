import {test} from 'node:test';
import assert from 'node:assert/strict';
import {raceWinner} from '../src/race.js';
test('Premier décès, victoire aux points et égalité au signal',()=>{
 assert.equal(raceWinner([100,5],0),1);assert.equal(raceWinner([10,100],1),0);
 assert.equal(raceWinner([100,10],null),0);assert.equal(raceWinner([0,10],null),1);
 assert.equal(raceWinner([20,20],null),-1);
});

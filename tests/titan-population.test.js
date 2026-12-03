import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Group} from '../vendor/three.module.js';
import {eliminateTitan,invasionProfiles,titansRemaining,TITAN_TOTAL} from '../src/titan-population.js';
import {GAITS,advanceGait,gaitPose,resetGait} from '../src/titan-gait.js';
import {receiveTitans,titanSnapshot} from '../src/titan-sync.js';

const catalog=JSON.parse(readFileSync(new URL('../assets/models/titan-factory/catalog.json',import.meta.url))).titans;

function population(seed){
 return invasionProfiles(catalog,seed).map((profile,id)=>{
  const root=new Group();
  const t={id,profile,actor:{root,current:'run',setAnimation(name){this.current=name;}},
   pos:root.position,height:profile.height,role:'entrant',health:1,behavior:{state:'explore'}};
  resetGait(t);
  return t;
 });
}

test('Une graine produit 100 identités et silhouettes déterministes de 3 à 15 m',()=>{
 const first=invasionProfiles(catalog,125),second=invasionProfiles(catalog,125);
 assert.deepEqual(first,second);
 assert.equal(first.length,TITAN_TOTAL);
 assert.equal(new Set(first.map(p=>p.personId)).size,TITAN_TOTAL);
 assert.equal(new Set(first.map(p=>[p.id,p.height,p.breadth,p.tint].join())).size,TITAN_TOTAL);
 assert.equal(Math.min(...first.map(p=>p.height)),3);
 assert.equal(Math.max(...first.map(p=>p.height)),15);
 assert.equal(new Set(first.map(p=>p.gait)).size,GAITS.length);
});

test('Les douze démarches varient avec la distance parcourue et reviennent progressivement au repos',()=>{
 const titans=population(7).slice(0,12);
 const poses=new Set();
 for(const t of titans){
  const first=t.stride;
  advanceGait(t,.12,1.3);
  assert(t.stride>first);
  assert(t.gaitBlend>0 && t.gaitBlend<1);
  poses.add(JSON.stringify(gaitPose(t)));
  const blend=t.gaitBlend,last=t.stride;
  advanceGait(t,.04,0);
  assert.equal(t.stride,last);
  assert(t.gaitBlend>0 && t.gaitBlend<blend);
 }
 assert.equal(poses.size,12);
});

test('Un état réseau obsolète ou reçu deux fois ne ressuscite aucun Titan',()=>{
 const host=population(28),guest=population(28);
 const original=titanSnapshot({titans:host});
 host[48].pos.copy(new Vector3(3.2,0,-329.4));
 host[48].role='inside';
 assert.equal(titansRemaining(host),100);
 assert(eliminateTitan(host[21]));
 assert(!eliminateTitan(host[21]));
 const round={titans:guest,city:{people:[]},world:{buildings:[]},invasion:{},
  defeatTitan:eliminateTitan,updateTitanCounter(){}};
 const packet=titanSnapshot({titans:host});
 receiveTitans(round,packet,[1,0,0]);
 receiveTitans(round,packet,[1,0,0]);
 receiveTitans(round,original,[1,0,0]);
 assert.equal(titansRemaining(host),99);
 assert.equal(titansRemaining(guest),99);
 assert(guest[21].defeated);
 assert.equal(guest[21].health,0);
 receiveTitans(round,packet,[1,0,0]);
 assert.equal(guest[48].role,'inside');
 assert.equal(guest[48].remote.z,-329.4);
});

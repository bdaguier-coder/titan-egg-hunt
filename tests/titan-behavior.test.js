import test from 'node:test';
import assert from 'node:assert/strict';
import {SpatialActors,resetBehavior,thinkTitan,titanBlocked,titanStagger} from '../src/titan-behavior.js';
import {StreetRoutes} from '../src/navigation.js';
import {titanDetail} from '../src/lod.js';

const at=(x,z=0)=>({x,y:0,z});
function fixture(){
 const citizen={id:1,kind:'citizen',pos:at(12)},human={id:0,kind:'human',pos:at(5)},t={id:0,pos:at(0),path:[at(20)],index:0};
 resetBehavior(t);
 let candidate=citizen,seen=true,contact=true;
 const events=[],env={
  valid:n=>!n.dead,visible:()=>seen,room:n=>n.room,reach:()=>4,contact:()=>contact,acquire:()=>candidate,
  approach:()=>at(6),damageable:b=>!b.ruined,hear:()=>null,
  impact:(_,a)=>events.push(a.kind),release:(_,a)=>events.push('release '+a.kind)
 };
 return {citizen,human,t,env,events,choose:n=>candidate=n,hide:()=>seen=false,block:()=>contact=false};
}

test('Un Titan éloigné poursuit une cible mémorisée et résiste aux changements opportunistes',()=>{
 const {citizen,human,t,env,choose,hide}=fixture();
 assert.equal(thinkTitan(t,1,190,env).state,'pursue');
 choose(human);
 assert.equal(thinkTitan(t,2,190,env).target,citizen);
 hide();
 assert.equal(thinkTitan(t,3,200,env).state,'search');
 assert.deepEqual(t.behavior.goal,citizen.pos);
 assert.equal(thinkTitan(t,7,200,env).target,human);
});

test('Le Titan suit la cible jusqu’au refuge, inspecte, puis frappe une seule fois par attaque',()=>{
 const {citizen,t,env,events}=fixture();
 thinkTitan(t,1,3,env);citizen.room={id:4};
 assert.equal(thinkTitan(t,2,3,env).state,'search-shelter');
 assert.deepEqual(t.behavior.goal,at(6));
 t.pos=at(6);
 assert.equal(thinkTitan(t,3,3,env).state,'inspect');
 assert.equal(thinkTitan(t,4,3,env).state,'attack');
 thinkTitan(t,5,3,env);thinkTitan(t,5.1,3,env);
 assert.deepEqual(events,['building']);
 thinkTitan(t,5.9,3,env);
 assert.deepEqual(events,['building','release building']);
});

test('Un obstacle ou un étourdissement interrompt la poursuite et le Titan la reprend',()=>{
 const {t,env,citizen}=fixture();
 thinkTitan(t,1,3,env);titanBlocked(t,1.1);
 assert.equal(thinkTitan(t,1.2,3,env).state,'obstacle');
 assert.equal(thinkTitan(t,1.7,3,env).target,citizen);
 titanStagger(t,1.9);
 assert.equal(thinkTitan(t,2.4,3,env).state,'react-hit');
 assert.equal(thinkTitan(t,3.2,3,env).state,'pursue');
});

test('Une saisie nécessite une trajectoire dégagée et peut être interrompue avant impact',()=>{
 const {t,env,citizen,events,block}=fixture();
 citizen.pos=at(3);thinkTitan(t,1,8,env);
 assert.equal(t.behavior.attack.target,citizen);
 titanStagger(t,1.2);thinkTitan(t,2,8,env);
 block();thinkTitan(t,3,8,env);
 assert.equal(t.behavior.state,'pursue');
 assert.deepEqual(events,[]);
});

test('Un bruit témoigne d’une présence et une silhouette reste disponible au-delà de 134 mètres',()=>{
 const {t,env,choose}=fixture();choose(null);
 env.hear=(_t,_range,after)=>after===0?{id:1,pos:at(16)}:null;
 assert.equal(thinkTitan(t,1,240,env).state,'search');
 assert.equal(titanDetail(18,'low'),0);assert.equal(titanDetail(52,'low'),1);assert.equal(titanDetail(100,'low'),2);assert.equal(titanDetail(240,'low'),3);
});

test('La partition conserve les acteurs visibles ou non et les routes s’invalident après ouverture',()=>{
 const actors=new SpatialActors(),a={pos:at(168)},b={pos:at(175)},c={pos:at(200)};
 actors.rebuild([a,b,c]);
 assert.deepEqual([...actors.near(a.pos,9)],[a,b]);
 let blocked=true;
 const routes=new StreetRoutes(30,p=>{if(blocked&&p.x>-.6&&p.x<.6)p.x=.62;});
 const mover={pos:at(-5)},goal=at(5);
 routes.next(mover,goal,1,.4);const revision=mover.routeRevision;
 blocked=false;routes.invalidate();
 assert.equal(routes.next(mover,goal,1.01,.4),goal);assert.notEqual(mover.routeRevision,revision);
});

test('Un Titan provoqué garde le lanceur comme cible pendant sa poursuite', async ()=>{
 const {provokeTitan,resetBehavior,thinkTitan}=await import('../src/titan-behavior.js');
 const t={id:0,pos:{x:1,y:0,z:1},path:[{x:1,y:0,z:1}],index:0};
 resetBehavior(t);
 const target={kind:'human',pos:{x:5,y:0,z:6},id:1};
 assert(provokeTitan(t,target,10));
 target.pos.x=17;
 const state=thinkTitan(t,11,45,{valid:()=>true,room:()=>null});
 assert.equal(state.state,'pursue');
 assert.equal(state.target,target);
 assert.equal(state.goal.x,17);
});

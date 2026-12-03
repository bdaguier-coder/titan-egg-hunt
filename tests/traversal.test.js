import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {Game} from '../src/game.js';
import {houseWalls, buildings, collide, shelterAt} from '../src/world.js';
import {aimedTarget, cableAnchor, canSeePlayer, napePosition, projectileContact} from '../src/traversal.js';

const point=(x,y,z)=>new THREE.Vector3(x,y,z);
function giant(){
 const root=new THREE.Group();
 return {pos:root.position,actor:{root},height:10,detect:18,defeated:false};
}
function ray(origin, aim){
 return new THREE.Raycaster(origin,aim.clone().sub(origin).normalize(),0,61);
}

test('Deux points visés sur une façade gardent leurs hauteurs et leurs abscisses',()=>{
 const wall=new THREE.Mesh(new THREE.BoxGeometry(15,15,.32));wall.position.y=6;wall.updateMatrixWorld();
 const from=point(0,2,12);
 const aim=(x,y)=>aimedTarget(ray(from,point(x,y,.16)),[wall],[],from).point;
 assert.ok(aim(-3,5).distanceTo(point(-3,5,.16))<1e-6);
 assert.ok(aim(2,8).distanceTo(point(2,8,.16))<1e-6);
 assert.equal(aimedTarget(ray(from,point(0,40,14)),[wall],[],from),null);
 wall.position.z=-60;wall.updateMatrixWorld();
 assert.equal(aimedTarget(ray(from,point(0,3,-60)),[wall],[],from),null);
});

test('Le dos, la face et un mur interposé donnent trois résultats distincts',()=>{
 const t=giant(),front=point(0,4,12),back=point(0,4,-12),aim=point(0,6,0);
 const target=aimedTarget(ray(back,aim),[],[t],back);assert.equal(target.rear,true);
 assert.equal(aimedTarget(ray(front,aim),[],[t],front).rear,false);
 const initial=target.point.clone();t.pos.x+=2;
 assert.ok(cableAnchor(target).distanceTo(initial.add(point(2,0,0)))<1e-8);
 t.pos.x=0;
 const wall=new THREE.Mesh(new THREE.BoxGeometry(8,10,.3));wall.position.set(0,5,-6);wall.updateMatrixWorld();
 assert.equal(aimedTarget(ray(back,aim),[wall],[t],back).kind,'surface');
 t.defeated=true;
 assert.equal(aimedTarget(ray(back,aim),[],[t],back),null);
});

test('Un projectile touche le Titan seulement si la trajectoire est dégagée',()=>{
 const t=giant(),start=point(0,3,-10),end=point(0,3,10);
 assert.equal(projectileContact(ray(start,end),[],[t]).titan,t);
 const wall=new THREE.Mesh(new THREE.BoxGeometry(8,10,.3));
 wall.position.set(0,5,-6);wall.updateMatrixWorld();
 assert.equal(projectileContact(ray(start,end),[wall],[t]).titan,null);
 t.defeated=true;
 assert.equal(projectileContact(ray(start,end),[],[t]),null);
});

test('Un Titan repère devant lui, perd la vue derrière un mur et ignore le dos à distance',()=>{
 const t=giant();assert.equal(canSeePlayer(t,point(0,0,10),false),true);
 assert.equal(canSeePlayer(t,point(0,0,10),true),false);
 assert.equal(canSeePlayer(t,point(0,0,-10),false),false);
 t.actor.root.rotation.y=Math.PI;assert.equal(canSeePlayer(t,point(0,0,-10),false),true);
});

test('Le seuil est franchissable dans les deux sens, les murs et les Titans restent dehors',()=>{
 const b={x:20,z:0,w:10,d:12,h:7,rh:3};b.walls=houseWalls(b);buildings.push(b);
 try{
  const player=point(20,0,8);
  for(let i=0;i<140;i++){player.z-=.1;collide(player);}
  assert.ok(player.z<-5.5);
  player.z=0;assert.equal(shelterAt(player),b);
  player.y=10;assert.equal(shelterAt(player),undefined);
  for(const [x,titan] of [[23,false],[20,true]]){
   const p=point(x,0,8);
   for(let i=0;i<80;i++){p.z-=.1;collide(p,titan?.65:.36,titan);}
   assert.ok(p.z>=6);
  }
 }finally{buildings.pop();}
});

test('L’épée exige une prise à la nuque et une action distincte avant la chute du Titan',()=>{
 const t=giant(),player={root:new THREE.Group(),swingSword(){this.swung=true;}};
 const game=Object.assign(Object.create(Game.prototype),{state:'playing',player,
   sound:{noiseHit(){},titan(){}},rope:{geometry:new THREE.BufferGeometry().setFromPoints([point(0,0,0),point(0,0,0)])},
   airDrift:point(0,0,0),burst(){},toast(){},releaseCable(){this.grappling=null;}});
 const target={kind:'titan',titan:t,local:point(0,7,-1)};
 for(const phase of [null,'pull','cling','climb']){
  game.grappling=phase?{phase,target}:null;game.action('sword');assert.equal(player.swung,undefined);
 }
 game.grappling={target,phase:'mounted',time:0,velocity:point(0,0,0)};
 game.updateCable(.1);assert.equal(t.defeated,false);assert.ok(player.root.position.distanceTo(napePosition(t))<1e-6);
 game.action('sword');assert.equal(player.swung,true);game.updateCable(.15);assert.equal(t.defeated,false);
 game.updateCable(.24);assert.equal(t.defeated,true);assert.equal(game.grappling,null);
});

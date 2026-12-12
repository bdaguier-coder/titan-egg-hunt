import * as T from '../vendor/three.module.js';
import {Actor} from './actors.js';
import {titanDetail} from './lod.js';
import {gaitPose} from './titan-gait.js';
import {TITAN_TOTAL} from './titan-population.js';

const batches = {body:4,limb:10};
const dummy = new T.Object3D();
const up = new T.Vector3(0,1,0);
const vector = new T.Vector3();
const root = new T.Quaternion();
const limbRotation = new T.Quaternion();
const emptyBones = Object.freeze({});

export class TitanActor {
 constructor(game, profile) {
  this.game = game;
  this.profile = profile;
  this.root = new T.Group();
  this.root.visible = false;
  this.stub = {visible:false};
  this.current = 'idle';
  this.speed = 1;
  this.detailLevel = 3;
 }
 get model() { return this.rig?.model ?? this.stub; }
 get bones() { return this.rig?.bones ?? emptyBones; }
 get titan() { return this.rig?.titan; }
 get facial() { return this.rig?.facial ?? []; }
 get scale() { return this.rig?.scale ?? 1; }
 ensure() {
  if (this.rig) return this.rig;
  const rig = new Actor(this.game.titanTemplate,{
   height:this.profile.height, profile:this.profile,library:this.game.factory,
  });
  rig.model.scale.x *= this.profile.breadth;
  rig.restArm = new Map(['upperarm_l','upperarm_r'].map(name=>[rig.bones[name],rig.bones[name]?.quaternion.clone()]));
  rig.setLOD(this.detailLevel);
  rig.setAnimation(this.current,this.speed);
  this.root.add(rig.root);
  this.rig = rig;
  return rig;
 }
 release() { this.rig?.dispose(); this.rig = null; }
 dispose() { this.release(); this.root.removeFromParent(); }
 setLOD(level) { this.detailLevel = level; this.rig?.setLOD(level); }
 setDetail(high) { this.ensure(); this.setLOD(high?0:1); }
 setAnimation(name,speed=1) {
  this.current = name;
  this.speed = speed;
  this.rig?.setAnimation(name,speed);
 }
 update(dt,time) { this.rig?.update(dt,time); }
 point(name) {
  if (this.rig) return this.rig.point(name);
  // Distant interactions can use a hand or head anchor without allocating a rig.
  const h = this.profile.height, yaw = this.root.rotation.y;
  const offset = name === 'head' ? 0 : h*.17;
  return this.root.position.clone().add(new T.Vector3(
   Math.sin(yaw)*offset,name === 'head'?h*.91:h*.54,Math.cos(yaw)*offset));
 }
 reach(target) { this.rig?.reach(target); }
 solveIK(...args) { this.rig?.solveIK(...args); }
}

export class TitanRendering {
 constructor(game) {
  this.game = game;
  const material = new T.MeshStandardMaterial({roughness:.89});
  const body = new T.SphereGeometry(1,8,6);
  const limb = new T.LatheGeometry([
   [.32,-1],[.73,-.84],[.86,-.56],[.98,-.10],[1,.36],[.83,.72],[.58,.95],[.28,1],
  ].map(([x,y])=>new T.Vector2(x,y)),6);
  this.batches = {body:new T.InstancedMesh(body,material,TITAN_TOTAL*batches.body),
   limb:new T.InstancedMesh(limb,material,TITAN_TOTAL*batches.limb)};
  for(const mesh of Object.values(this.batches)){
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.frustumCulled = false;
   mesh.count = 0;
   this.game.scene.add(mesh);
  }
  this.points = Array.from({length:14},()=>new T.Vector3());
  this.position = new T.Vector3();
  this.instances = 0;
  this.skin = new T.Color();
  this.hair = new T.Color();
  this.cloth = new T.Color(0x5c5144);
 }
 update(camera,quality,hideHunter) {
  const g = this.game, near = [];
  g.viewFrustum.setFromProjectionMatrix(g.viewMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const compact = g.mobile || g.software || g.safeMode || g.fps < 27;
  const budget = compact ? 7 : quality === 'high' ? 13 : 10;
  const radius = compact ? 49 : 62;
  for (const t of g.titans) {
   g.viewSphere.center.copy(t.pos);
   g.viewSphere.center.y += t.height*.45;
   g.viewSphere.radius = t.height*.82;
   const inShot = g.state === 'capture' && g.capturedBy === t;
   const hidden = hideHunter && g.duel.eyes && g.duel.role === 'titan' && g.duel.t === t && g.state === 'titan';
   t.inView = t.role!=='reserve' && t.actor.root.visible && !hidden && (inShot || g.viewFrustum.intersectsSphere(g.viewSphere));
   t.viewDistance = camera.position.distanceTo(g.viewSphere.center);
   t.actor.model.visible = false;
   t.lockFeet = false;
   if (!t.inView) continue;
   const priority = inShot || g.grappling?.target.titan === t || t.resident && t.viewDistance < 27;
   if (priority || t.viewDistance < radius) near.push({t, priority, inShot});
  }
  near.sort((a,b)=>Number(b.priority)-Number(a.priority)||a.t.viewDistance-b.t.viewDistance);
  const detailed = new Set();
  let created = 0;
  for (const {t,priority,inShot} of near.slice(0,budget)) {
   if (!t.actor.rig && !priority && created >= 2) continue;
   if (!t.actor.rig) { t.actor.ensure(); created++; }
   detailed.add(t);
   t.actor.model.visible = true;
   const tier = titanDetail(t.viewDistance,quality,t.actor.detailLevel);
   t.actor.setLOD(inShot || priority || t.viewDistance < 16 ? 0 :
    compact ? Math.max(tier,t.viewDistance > 30 ? 3 : 1) : tier);
   t.lockFeet = t.viewDistance < 21 && detailed.size <= 3;
  }
  for(const mesh of Object.values(this.batches))mesh.count=0;
  for (const t of g.titans) {
   if (detailed.has(t)) { t.lastDetailed = g.time; continue; }
   if (t.actor.rig && g.time - (t.lastDetailed ?? g.time) > 1.8) {
    t.jaw?.dispose(); t.jaw = null;
    t.actor.release();
   }
   if (t.inView) this.silhouette(t);
  }
  this.instances=0;
  for(const mesh of Object.values(this.batches)){
   mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   this.instances+=mesh.count;
  }
  this.detailed = detailed.size;
 }
 ellipse(t,x,y,z,sx,sy,sz,color,from,to,kind='body') {
  dummy.position.set(x,y,z).applyQuaternion(root).multiplyScalar(t.height).add(this.position);
  dummy.quaternion.copy(root);
  if (from && to) dummy.quaternion.multiply(limbRotation.setFromUnitVectors(up,vector.copy(to).sub(from).normalize()));
  dummy.scale.set(sx,sy,sz).multiplyScalar(t.height);
  dummy.updateMatrix();
  const mesh=this.batches[kind],i=mesh.count++;
  mesh.setMatrixAt(i,dummy.matrix);
  mesh.setColorAt(i,color);
 }
 silhouette(t) {
  const p = t.profile, q = gaitPose(t), points = this.points;
  const set = (i,x,y,z)=>points[i].set(x,y,z);
  t.drawPosition??=t.pos.clone();
  const elapsed=Math.max(0,this.game.time-(t.drawTime??this.game.time));
  if(t.drawPosition.distanceToSquared(t.pos)>16||t.viewDistance<20||t.defeated)t.drawPosition.copy(t.pos);
  else t.drawPosition.lerp(t.pos,1-Math.exp(-elapsed*13));
  t.drawTime=this.game.time;
  this.position.copy(t.drawPosition);
  const hip = .52 - q.crouch*.24 + q.spring*.11*q.beat*q.beat;
  const chest = hip+.29*Math.cos(q.pitch);
  const lean = Math.sin(q.pitch)*.31, sway = q.roll*q.beat*.13;
  const breadth = p.breadth * (.74 + p.physics.radius*1.65);
  this.skin.set(p.skin).multiplyScalar(p.tint);
  this.hair.set(p.hairColor);
  root.copy(t.actor.root.quaternion);
  this.ellipse(t,sway*.5,(hip+chest)*.5,lean*.5,.148*breadth,.215,.081*breadth,this.skin,
   set(0,0,hip,0),set(1,sway,chest,lean));
  this.ellipse(t,0,hip-.025,0,.121*breadth,.105,.080*breadth,this.cloth);
  const skull = (p.neckRatio-1)*.07;
  this.ellipse(t,sway,chest+.115+skull,lean*1.14,.067,.089,.073,this.skin);
  if (p.hair !== 'bald') this.ellipse(t,sway,chest+.149+skull,lean*1.08,.068,.066,.070,this.hair);
  const limb = (a,b,r,color) => {
   const from = points[a], to = points[b];
   const half = from.distanceTo(to)*.62;
   this.ellipse(t,(from.x+to.x)*.5,(from.y+to.y)*.5,(from.z+to.z)*.5,r,half,r*.88,color,from,to,'limb');
  };
  for (const [i,sign] of [-1,1].entries()) {
   const j = 2+i*6, beat = q.beat*sign, elbow = Math.max(0,q.lift);
   set(j,sway+sign*.114*breadth,chest-.025,lean);
   set(j+1,sway+sign*(.155*breadth+.13*q.spread),chest-.17+elbow*.19,lean+.089*beat);
   set(j+2,sway+sign*(.153*breadth+.22*q.spread),chest-.34+elbow*.40-q.crouch*.12,lean+.12*beat+q.crouch*.09);
   set(j+3,sign*.074*breadth,hip,0);
   set(j+4,sign*.079*breadth,hip*.53,.13*beat*p.limbRatio+q.crouch*.05);
   const foot = set(j+5,sign*.087*breadth,.047+Math.max(0,Math.cos(q.phase+i*Math.PI))*.11*t.gaitBlend,
    -.13*beat*p.limbRatio-q.crouch*.10);
   limb(j,j+1,.058*breadth,this.skin); limb(j+1,j+2,.047*breadth,this.skin);
   limb(j+3,j+4,.077*breadth,this.skin); limb(j+4,j+5,.054*breadth,this.skin);
   this.ellipse(t,foot.x,foot.y,foot.z+.025,.036,.031,.072,this.skin,null,null,'limb');
  }
 }
}

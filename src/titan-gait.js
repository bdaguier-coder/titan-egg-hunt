import {MathUtils, Quaternion, Vector3} from '../vendor/three.module.js';

// Pitch, roll, arm spread, arm lift, head tilt, asymmetry, crouch and spring.
export const GAITS = [
 ['Bras ouverts', .14, .22, .98, -.13, .04, .40, 0, .05],
 ['Mains levées', -.08, .11, .38, 1.12, -.48, .16, 0, .07],
 ['Désarticulé', .22, .23, .30, -.10, .05, .72, .04, .11],
 ['Arqué', -.39, .13, .35, -.41, -.27, .32, .03, .12],
 ['Quadrupède', .99, .07, .19, -.03, -.25, .28, 1, .02],
 ['Sprinteur', .27, .05, .07, -.15, -.10, .09, .04, .08],
 ['Bondissant', .13, .10, .25, .30, -.08, .20, .04, .24],
 ['Nonchalant', -.09, .17, .15, -.47, .12, .23, 0, .035],
 ['Asymétrique', .10, .12, .27, -.21, .03, .92, .02, .08],
 ['Penché', .53, .09, .20, -.24, -.25, .25, .17, .09],
 ['Oscillant', .10, .33, .29, -.17, -.02, .32, .02, .07],
 ['Changeant', .20, .21, .49, .24, -.17, .43, .06, .13],
];
const target = new Vector3();
const inverse = new Quaternion();
const tau = Math.PI * 2;

export function resetGait(t) {
 t.stride = t.profile.phase;
 t.gaitBlend = 0;
 t.movedSpeed = 0;
 t.feet = [null, null];
}

export function advanceGait(t, dt, travel) {
 const moving = travel > .002;
 const running = t.actor.current === 'run';
 const weight = moving ? (running ? 1 : .40) : 0;
 t.gaitBlend = MathUtils.damp(t.gaitBlend, weight, 5, dt);
 if (moving) {
  const strideLength = t.height * (running ? .73 : .43) * t.profile.tempo;
  t.stride += travel / strideLength * tau;
 }
 if (!moving && t.gaitBlend < .08) t.feet.fill(null);
}

export function gaitPose(t) {
 const p = t.profile;
 const mix = p.gait === 11 ? .5 + .5 * Math.sin(t.stride * .13 + p.phase) : 0;
 const a = GAITS[p.gait], b = GAITS[(t.id * 3 + 2) % 11];
 const gain = t.gaitBlend * p.amplitude;
 const row = a.slice(1).map((x, i) => (x + (b[i + 1] - x) * mix) * gain);
 const [pitch, roll, spread, lift, head, asym, crouch, spring] = row;
 return {pitch, roll, spread, lift, head, asym, crouch: Math.min(1,crouch),
  spring, beat: Math.sin(t.stride), sway: Math.sin(t.stride * 2 + p.phase), phase: t.stride};
}

export function poseTitanGait(t, terrain) {
 const a = t.actor.rig;
 if (!a || t.gaitBlend < .018) return;
 const q = gaitPose(t), b = a.bones, bias = t.profile.bias;
 const pelvis = b.pelvis;
 if (pelvis) {
  const h = t.height * (-q.crouch * .26 + q.spring * (.25 + .75 * q.beat ** 2) * .19);
  target.set(0,h,0).applyQuaternion(pelvis.parent.getWorldQuaternion(inverse).invert()).divideScalar(a.scale);
  pelvis.position.add(target);
  pelvis.rotateX(q.pitch * .48);
  pelvis.rotateY(q.beat * .13 * t.gaitBlend);
  pelvis.rotateZ(q.roll * q.beat * .20);
 }
 b.spine_01?.rotateX(q.pitch * .23);
 b.spine_02?.rotateX(q.pitch * .23);
 b.spine_03?.rotateX(q.pitch * .20);
 b.spine_03?.rotateZ(q.roll * q.beat);
 b.neck_01?.rotateX(-q.pitch * .18);
 b.head?.rotateX(q.head);
 b.head?.rotateY((bias * .31 + q.sway * .09) * t.gaitBlend);
 for (const [i, side] of ['l','r'].entries()) {
  const sign = i ? -1 : 1, wave = q.beat * sign, fixed = t.profile.gait === 8 && i === (bias > 0 ? 1 : 0);
  b['clavicle_'+side]?.rotateZ(sign * (q.spread * .12 + q.roll * q.sway * .10));
  const arm = b['upperarm_'+side];
  if (fixed) {
   const rest = a.restArm.get(arm);
   if (rest) arm.quaternion.slerp(rest, t.gaitBlend * .88);
  }
  arm?.rotateZ(sign * (-q.spread * .75 - (t.profile.gait === 1 ? q.lift * .38 : 0)));
  arm?.rotateX(fixed ? -.13 * t.gaitBlend : -q.lift * .47 + q.asym * wave * .63);
  b['lowerarm_'+side]?.rotateX(q.lift * .79 + q.asym * q.sway * sign * .24);
  b['hand_'+side]?.rotateY(sign * (q.spread * .28 + q.asym * wave * .26));
  b['hand_'+side]?.rotateZ(sign * q.lift * .21);
  const gesture = t.profile.gait === 1 ? t.gaitBlend : 0;
  for (const digit of ['index','middle','ring','pinky','thumb']) {
   for (const joint of ['01','02','03']) {
    const curl = digit === 'index' || digit === 'thumb' ? -.11 : .73;
    b[ digit+'_'+joint+'_'+side ]?.rotateX(gesture * curl + q.asym * .13 * (1 + wave));
   }
  }
  b['thigh_'+side]?.rotateX(-q.crouch * .57 + q.asym * wave * .22);
  b['calf_'+side]?.rotateX(q.crouch * .67 + q.spring * wave * .39);
  b['foot_'+side]?.rotateX(q.crouch * .21 - q.spring * wave * .31);
  b['ball_'+side]?.rotateX(q.spring * q.sway * .18);
 }
 // Lock the stance foot against the terrain on the nearest detailed rigs.
 if (!t.lockFeet || t.gaitBlend < .23) return;
 for (const [i, side] of ['l','r'].entries()) {
  const name = 'foot_'+side;
  const stance = Math.cos(t.stride + i * Math.PI) < -.08;
  if (!stance) { t.feet[i] = null; continue; }
  const foot = a.point(name);
  if (!t.feet[i] || foot.distanceTo(t.feet[i]) > t.height * .25) {
   foot.y = terrain(foot.x,foot.z)+t.height*.048;
   t.feet[i] = foot;
  }
  a.solveIK(name,['calf_'+side,'thigh_'+side],t.feet[i],2);
  if (q.crouch > .65) {
   const hand = 'hand_'+(i ? 'l' : 'r');
   const yaw = t.actor.root.rotation.y, offset = t.height*.29;
   target.set(t.pos.x+Math.sin(yaw)*offset,t.pos.y,t.pos.z+Math.cos(yaw)*offset);
   target.x+=(i?1:-1)*Math.cos(yaw)*t.height*.12;
   target.z-=(i?1:-1)*Math.sin(yaw)*t.height*.12;
   target.y=terrain(target.x,target.z)+t.height*.026;
   a.solveIK(hand,['lowerarm_'+(i?'l':'r'),'upperarm_'+(i?'l':'r')],target,2);
  }
 }
}

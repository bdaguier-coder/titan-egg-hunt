import * as THREE from '../vendor/three.module.js';

// An eye-level camera tied to the controller rather than bones keeps the horizon steady.
export function placeAtEyes(camera, player, yaw, pitch) {
 camera.position.copy(player.root.position);
 camera.position.y += player.height * .92;
 camera.rotation.set(-pitch, yaw, 0, 'YXZ');
 camera.updateMatrixWorld();
}

export class FirstPersonGear {
 constructor(camera, sword) {
  this.root = new THREE.Group();
  this.root.visible = false;
  camera.add(this.root);
  const leather = new THREE.MeshStandardMaterial({color:0x684a34, roughness:.84});
  const sleeve = new THREE.MeshStandardMaterial({color:0x405348, roughness:.91});
  const iron = new THREE.MeshStandardMaterial({color:0x54676b, metalness:.55, roughness:.39});
  const brass = new THREE.MeshStandardMaterial({color:0xba9459, metalness:.55, roughness:.36});
  const cuff = new THREE.Group();
  cuff.position.set(.205,-.198,-.38);
  cuff.scale.setScalar(.80);
  cuff.rotation.set(.16,.25,-.17);
  this.root.add(cuff);
  // The cuff, spool and brass guide occupy the lower edge of the view.
  function ring(material, rear, front, length, y, z) {
   const part = new THREE.Mesh(new THREE.CylinderGeometry(front,rear,length,16),material);
   part.rotation.x = -Math.PI/2;
   part.position.set(0,y,z);
   cuff.add(part);
   return part;
  }
  // Extend the sleeve beyond the lower edge, with a gloved hand beyond the wrist.
  ring(sleeve,.098,.052,.46,-.016,.205);
  function glove(x,y,z,w,h,d){
   const part=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),leather);
   part.position.set(x,y,z);part.scale.set(w,h,d);cuff.add(part);
  }
  glove(0,-.003,-.174,.055,.041,.078);
  glove(-.046,-.014,-.191,.025,.022,.048);
  for(let i=0;i<4;i++)glove((i-1.5)*.021,-.014,-.232+.004*i,.013,.024,.034);
  ring(leather,.065,.056,.16,0,-.055);
  ring(brass,.064,.064,.014,0,-.005);
  ring(brass,.057,.057,.014,0,-.124);
  ring(iron,.032,.027,.13,.055,-.082);
  ring(brass,.034,.034,.015,.055,-.146);
  ring(iron,.021,.021,.017,.055,-.155);
  this.guide = new THREE.Object3D();
  this.guide.position.set(0,.055,-.168);
  cuff.add(this.guide);
  this.sword = sword.clone();
  this.sword.position.set(.19,-.2,-.43);
  this.sword.scale.setScalar(.67);
  this.sword.visible = false;
  this.root.add(this.sword);

 }
 update(cable) {
  this.sword.visible=Boolean(cable?.striking);
  if(this.sword.visible){
   const swing=Math.min(1,cable.strikeTime/.38);
   this.sword.rotation.set(-.62,-.2,-1.05+2.25*swing);
  }
 }
}

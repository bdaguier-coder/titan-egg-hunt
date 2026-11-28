import * as THREE from '../vendor/three.module.js';

// An eye-level camera tied to the controller rather than bones keeps the horizon steady.
export function placeAtEyes(camera, player, yaw, pitch) {
 camera.position.copy(player.root.position);
 camera.position.y += player.height * .92;
 camera.rotation.set(-pitch, yaw, 0, 'YXZ');
 camera.updateMatrixWorld();
}

// Reuse the explorer's UV-mapped fingers and palm directly from the authored mesh.
function explorerHand(player){
 const body=player?.model.getObjectByName('Body');
 if(!body?.isSkinnedMesh)return null;
 const src=body.geometry,p=src.attributes.position,uv=src.attributes.uv;
 const weights=src.attributes.skinWeight,joints=src.attributes.skinIndex,idx=src.index;
 const selected=Array.from({length:p.count},(_,i)=>{
  let strongest=0;for(let k=1;k<4;k++)if(weights.getComponent(i,k)>weights.getComponent(i,strongest))strongest=k;
  const name=body.skeleton.bones[joints.getComponent(i,strongest)].name;
  return /^(hand|thumb|index|middle|ring|pinky).*_r$/.test(name)||
   name==='lowerarm_r'&&p.getY(i)<1.008&&p.getZ(i)>.126;
 });
 const pos=[],coords=[],normal=[],n=src.attributes.normal;
 for(let i=0;i<idx.count;i+=3){
  const tri=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];if(!tri.every(j=>selected[j]))continue;
  for(const j of tri){const x=p.getX(j)+.414,y=p.getY(j)-.98,z=p.getZ(j)-.15;
   pos.push(-x*1.4,(y*.75+z*.66)*1.4,(y*.66-z*.75)*1.4-.115);
   normal.push(-n.getX(j),n.getY(j)*.75+n.getZ(j)*.66,n.getY(j)*.66-n.getZ(j)*.75);
   coords.push(uv.getX(j),uv.getY(j));
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
 const hand=new THREE.Mesh(g,body.material);hand.name='Main articulée';return hand;
}
export class FirstPersonGear {
 constructor(camera, sword,player=null) {
  this.root = new THREE.Group();
  this.root.visible = false;
  camera.add(this.root);
  const leather = new THREE.MeshStandardMaterial({color:0x684a34, roughness:.84});
  const sleeve = new THREE.MeshStandardMaterial({color:0x405348, roughness:.91});
  const iron = new THREE.MeshStandardMaterial({color:0x54676b, metalness:.55, roughness:.39});
  const brass = new THREE.MeshStandardMaterial({color:0xba9459, metalness:.55, roughness:.36});
  const cuff = new THREE.Group();
  cuff.position.set(.212,-.188,-.40);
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
  const hand=explorerHand(player);if(hand)cuff.add(hand);else{glove(0,-.003,-.174,.055,.041,.078);
  glove(-.046,-.014,-.191,.025,.022,.048);
  for(let i=0;i<4;i++)glove((i-1.5)*.021,-.014,-.232+.004*i,.013,.024,.034);
  }
  const bare=cuff.children.length;
  ring(leather,.065,.056,.16,0,-.055);
  ring(brass,.064,.064,.014,0,-.005);
  ring(brass,.057,.057,.014,0,-.124);
  ring(iron,.032,.027,.13,.055,-.082);
  ring(brass,.034,.034,.015,.055,-.146);
  ring(iron,.021,.021,.017,.055,-.155);
  this.guide = new THREE.Object3D();
  this.guide.position.set(0,.055,-.168);
  cuff.add(this.guide);
  const left=cuff.clone();left.position.x*=-1;left.scale.x*=-1;left.rotation.y*=-1;left.rotation.z*=-1;this.root.add(left);
  this.equipment=[...cuff.children.slice(bare),...left.children.slice(bare)].filter(o=>o.isMesh);
  this.sword = sword.clone();
  this.sword.position.set(.217,-.197,-.574);
  this.sword.scale.setScalar(.67);
  this.sword.visible = false;
  this.leftSword=this.sword.clone();this.leftSword.position.x*=-1;this.root.add(this.sword,this.leftSword);

 }
 update(cable,drawn=false) {
  this.sword.visible=this.leftSword.visible=drawn||Boolean(cable?.striking);
  if(this.sword.visible){
   const swing=Math.min(1,(cable?.strikeTime||0)/.38);
   this.sword.rotation.set(-.62,-.2,-1.05+2.25*swing);this.leftSword.rotation.set(-.76,.21,1.05-1.7*swing);
  }
 }
}

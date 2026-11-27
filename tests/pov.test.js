import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {FirstPersonGear, placeAtEyes} from '../src/pov.js';

test('En POV, le rayon du viseur part des yeux et suit la direction choisie en plein vol',()=>{
 const camera=new THREE.PerspectiveCamera(68,1.6,.1,230);
 const player={root:new THREE.Group(),height:1.72};
 player.root.position.set(6,10,-13);
 player.root.rotation.y=2;
 const yaw=-.83,pitch=.64;
 placeAtEyes(camera,player,yaw,pitch);
 const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),camera);
 const eye=player.root.position.clone();eye.y+=player.height*.92;
 assert.ok(eye.distanceTo(ray.ray.origin)<1e-7);
 const forward=new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
 assert.ok(forward.distanceTo(ray.ray.direction)<1e-7);
 assert.deepEqual(player.root.position.toArray(),[6,10,-13]);
});

test('La lame POV suit la frappe sans changer le matériau ni la visibilité de la lame extérieure',()=>{
 const sword=new THREE.Group();
 const blade=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());
 sword.add(blade);sword.visible=false;
 const camera=new THREE.PerspectiveCamera();
 const gear=new FirstPersonGear(camera,sword);
 gear.update({striking:true,strikeTime:.1});
 const firstAngle=gear.sword.rotation.z;
 gear.update({striking:true,strikeTime:.3});
 assert.ok(gear.sword.visible && gear.sword.rotation.z>firstAngle);
 assert.equal(gear.guide.parent.parent.parent,camera);
 assert.ok(blade.material.depthTest && blade.material.depthWrite && !sword.visible);
 gear.update(null);assert.equal(gear.sword.visible,false);
});

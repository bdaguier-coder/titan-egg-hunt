import test from 'node:test';import assert from 'node:assert/strict';import {Controls} from '../src/input.js';
class Element extends EventTarget{constructor(){super();this.style={};this.classList={toggle(){},remove(){}};}getBoundingClientRect(){return{left:0,top:0,width:148,height:148}}setPointerCapture(){}matches(){return false;}}
function setup(){const nodes=Object.fromEntries(['joystick','stick-knob','look-zone','jump','grapple','sprint','sword'].map(k=>[k,new Element()]));globalThis.document={querySelector:s=>nodes[s.slice(1)]};globalThis.window=new Element();const looks=[],actions=[],c=new Controls((x,y)=>looks.push([x,y]),a=>actions.push(a));c.enabled=true;return{nodes,looks,actions,c};}
function pointer(el,type,id,x,y){const e=new Event(type,{cancelable:true});Object.assign(e,{pointerId:id,clientX:x,clientY:y});el.dispatchEvent(e);}
function key(type,code){const e=new Event(type,{cancelable:true});Object.assign(e,{code,repeat:false});window.dispatchEvent(e);}
test('Deux pointeurs indépendants déplacent le personnage et tournent la caméra simultanément',()=>{const {nodes,c,looks,actions}=setup();pointer(nodes.joystick,'pointerdown',11,110,74);assert.ok(c.vector().x>.7);pointer(nodes['look-zone'],'pointerdown',22,700,350);pointer(nodes['look-zone'],'pointermove',22,750,340);assert.deepEqual(looks,[[.3,-.05]]);assert.ok(c.vector().x>.7);assert.equal(c.stickId,11);assert.equal(c.lookId,22);pointer(nodes.jump,'pointerdown',33,900,500);assert.deepEqual(actions,['jump']);assert.ok(c.vector().x>.7);});
test('Lever le joystick ne coupe pas le deuxième doigt ni la caméra',()=>{const {nodes,c,looks}=setup();pointer(nodes.joystick,'pointerdown',1,110,74);pointer(nodes['look-zone'],'pointerdown',2,700,350);pointer(nodes.joystick,'pointercancel',1,110,74);assert.equal(c.vector().x,0);pointer(nodes['look-zone'],'pointermove',2,720,350);assert.equal(looks.length,1);assert.equal(c.lookId,2);pointer(nodes['look-zone'],'pointerup',2,720,350);assert.equal(c.lookId,null);});
test('Les commandes clavier et la course restent combinables et s’effacent à la perte de focus',()=>{const {c,actions}=setup();key('keydown','KeyW');key('keydown','ShiftLeft');assert.equal(c.vector().y,1);assert.equal(c.vector().running,true);key('keydown','Space');assert.deepEqual(actions,['jump']);window.dispatchEvent(new Event('blur'));assert.equal(c.vector().y,0);assert.equal(c.vector().running,false);});
test('Les boutons ne lancent pas de saut ou de grappin quand le jeu est désactivé',()=>{const {nodes,c,actions}=setup();c.enabled=false;pointer(nodes.jump,'pointerdown',1,0,0);pointer(nodes.grapple,'pointerdown',2,0,0);assert.deepEqual(actions,[]);});
test('Un toucher vise le point exact, un glissement ou une annulation ne tire pas',()=>{
 const {nodes,c}=setup(),calls=[];c.onAction=(...args)=>calls.push(args);const look=nodes['look-zone'];
 pointer(look,'pointerdown',2,390,185);pointer(look,'pointerup',2,390,185);
 assert.deepEqual(calls,[['grapple',{x:390,y:185}]]);
 pointer(look,'pointerdown',2,400,200);pointer(look,'pointermove',2,420,200);pointer(look,'pointerup',2,420,200);
 pointer(look,'pointerdown',2,400,200);pointer(look,'pointercancel',2,400,200);
 assert.equal(calls.length,1);key('keydown','KeyF');assert.deepEqual(calls.at(-1),['sword']);
});

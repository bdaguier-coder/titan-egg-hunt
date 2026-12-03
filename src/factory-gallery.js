import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {Actor} from './actors.js';
import {loadTitanFactory} from './titan-factory.js';

const $ = id => document.getElementById(id);
const canvas = $('factory-canvas');
const status = $('factory-status');
const stage = [$('character'), $('comparison')];
const actors = [null, null];
const formatter = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1});
let yaw = -.35, close = false, pointer = null, last = 0;
const zoom = $('zoom');

const captions = profile => formatter.format(profile.height) + ' m · ' + profile.build;
function lighting(scene) {
 scene.add(new T.HemisphereLight(0xffefd7, 0x7d8b8b, 1.65));
 for (const [color, intensity, position] of [
  [0xffe1b8,2.5,[-3,5,4]], [0xd3e0ff,1.3,[2,3,-4]], [0xbdbede,.62,[3,1,3]]
 ]) {
  const light = new T.DirectionalLight(color, intensity);
  light.position.set(...position);
  scene.add(light);
 }
 const floor = new T.Mesh(new T.CircleGeometry(2.5, 64),
  new T.MeshStandardMaterial({color: 0x4b5148, roughness: .97}));
 floor.rotation.x = -Math.PI / 2;
 floor.position.y = -.012;
 scene.add(floor);
 const ring = new T.Mesh(new T.RingGeometry(.62,.626,64), new T.MeshBasicMaterial({color:0x9a8b70}));
 ring.rotation.x = -Math.PI / 2;
 ring.position.y = -.009;
 scene.add(ring);
}

function bindControls() {
 function turn(amount) { yaw += amount; }
 function magnify(amount) {
  zoom.value = String(T.MathUtils.clamp(Number(zoom.value) + amount, Number(zoom.min), Number(zoom.max)));
 }
 $('rotate-left').onclick = () => turn(-.32);
 $('rotate-right').onclick = () => turn(.32);
 $('face').onclick = () => {
  close = !close;
  $('face').setAttribute('aria-pressed', String(close));
 };
 canvas.addEventListener('pointerdown', e => {
  pointer = {id:e.pointerId,x:e.clientX};
  canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove', e => {
  if (pointer?.id !== e.pointerId) return;
  turn((e.clientX - pointer.x) * .012);
  pointer.x = e.clientX;
 });
 canvas.addEventListener('lostpointercapture', () => { pointer = null; });
 canvas.addEventListener('wheel', e => {
  e.preventDefault();
  magnify(-Math.sign(e.deltaY) * .1);
 }, {passive:false});
 canvas.addEventListener('keydown', e => {
  const action = {ArrowLeft: () => turn(-.17), ArrowRight: () => turn(.17),
   '+': () => magnify(.1), '=': () => magnify(.1), '-': () => magnify(-.1)}[e.key];
  if (action) { e.preventDefault(); action(); }
 });
}

async function start() {
 const loader = new GLTFLoader();
 const [factory, template] = await Promise.all([loadTitanFactory(),loader.loadAsync('./assets/models/titan.glb')]);
 const renderer = new T.WebGLRenderer({canvas, antialias:true});
 renderer.outputColorSpace = T.SRGBColorSpace;
 renderer.toneMapping = T.ACESFilmicToneMapping;
 renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
 renderer.setScissorTest(true);
 const scenes = [new T.Scene(), new T.Scene()];
 scenes.forEach(scene => lighting(scene));
 const camera = new T.PerspectiveCamera(36, 1, .035, 90);

 function select(i) {
  const profile = factory.titans.find(p => p.id === stage[i].value);
  actors[i]?.dispose();
  actors[i] = profile ? new Actor(template,{height:1.75,profile,library:factory}) : null;
  if (actors[i]) scenes[i].add(actors[i].root);
  if (i === 0) {
   $('character-name').textContent = profile.name;
   $('character-size').textContent = captions(profile);
   $('character-description').textContent = profile.description;
   canvas.setAttribute('aria-label', profile.name + ' en 3D. Flèches pour tourner, plus et moins pour zoomer.');
  } else {
   $('comparison-size').hidden = !profile;
   $('comparison-size').textContent = profile ? captions(profile) : '';
  }
 }

 stage.forEach((element,i) => {
  element.append(...factory.titans.map(profile => new Option(profile.name, profile.id)));
  element.onchange = () => select(i);
 });
 const url = new URL(location.href);
 if (factory.titans.some(p => p.id === url.searchParams.get('titan'))) stage[0].value = url.searchParams.get('titan');
 select(0);
 bindControls();
 status.hidden = true;

 let oldWidth, oldHeight;
 renderer.setAnimationLoop(time => {
  const dt = Math.min(.05, (time - last) / 1000);
  last = time;
  const {clientWidth:width,clientHeight:height} = canvas;
  if (!width || !height) return;
  if (width !== oldWidth || height !== oldHeight) {
   renderer.setSize(width,height,false);
   oldWidth=width;oldHeight=height;
  }
  const split = !!actors[1];
  const leftWidth = split ? Math.floor(width / 2) : width;
  for (let i=0;i<(split?2:1);i++) {
   const actor=actors[i], offset=i?leftWidth:0, viewWidth=i?width-leftWidth:leftWidth;
   actor.root.rotation.y=yaw;
   actor.setAnimation($('animation').value,.85);
   actor.setLOD(Number($('lod').value));
   actor.titan.express($('expression').value,dt);
   actor.update(dt,time*.001);
   const target=close?Math.min(1.69,actor.point('head').y+.045):.96;
   camera.aspect=viewWidth/height;
   const framing=Math.max(1,.70/camera.aspect);
   const distance=(close?.58:3.85)*framing/Number(zoom.value);
   camera.position.set(0,target+(close?.006:.14),distance);
   camera.lookAt(0,target,0);
   camera.updateProjectionMatrix();
   renderer.setViewport(offset,0,viewWidth,height);
   renderer.setScissor(offset,0,viewWidth,height);
   renderer.setClearColor(i===0?0x343c35:0x333832,1);
   renderer.render(scenes[i],camera);
  }
 });
}
start().catch(error=>{
 status.textContent = 'Galerie indisponible. Recharge la page pour réessayer.';
 console.error(error);
});
if ('serviceWorker' in navigator && (!/^(127\.|localhost)/.test(location.hostname)||new URLSearchParams(location.search).has('offline'))) {
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>console.warn(error));
}

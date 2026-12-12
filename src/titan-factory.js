import * as T from '../vendor/three.module.js';

const url = new URL('../assets/models/titan-factory/', import.meta.url);

async function fetchResource(name) {
 const response = await fetch(new URL(name, url));
 if (!response.ok) throw new Error('Ressource Titan Factory indisponible : ' + name);
 return response;
}

async function unpack(name) {
 const response = await fetchResource(name);
 const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
 return new Response(stream).arrayBuffer();
}

const read = (buffer, [offset, length], Type) => new Type(buffer, offset, length);
const readIndices = (buffer, refs) => refs?.map(ref => new T.BufferAttribute(read(buffer, ref, Uint16Array), 1)) ?? [];
let loading;

export function loadTitanFactory() {
 if (!loading) loading = load().catch(error => { loading = undefined; throw error; });
 return loading;
}

async function load() {
 const [catalog, binary, pores] = await Promise.all([
  fetchResource('catalog.json').then(response => response.json()),
  unpack('shared.bin.gz'),
  new T.TextureLoader().loadAsync(new URL('pores.webp', url).href)
 ]);
 if (catalog.version !== 1 || catalog.titans.length < 3) throw new Error('Catalogue Titan Factory incompatible');
 pores.wrapS = pores.wrapT = T.RepeatWrapping;
 pores.repeat.set(3, 3);
 pores.flipY = false;
 const parts = Object.fromEntries(Object.entries(catalog.parts).map(([name, part]) => [name, {
  count: part.count, lod: readIndices(binary, part.lod),
  face: part.faceVertices && read(binary, part.faceVertices, Uint16Array),
  poses: part.expressions?.map(ref => read(binary, ref, Int16Array))
 }]));
 const hair = {};
 const hairLoader = new T.TextureLoader();
 await Promise.all(Object.entries(catalog.hair).map(async ([name, part]) => {
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.BufferAttribute(read(binary, part.positions, Float32Array), 3));
  mesh.setAttribute('uv', new T.BufferAttribute(read(binary, part.uv, Float32Array), 2));
  mesh.setAttribute('skinIndex', new T.BufferAttribute(read(binary, part.joints, Uint8Array), 4));
  mesh.setAttribute('skinWeight', new T.BufferAttribute(Float32Array.from(read(binary, part.weights, Uint8Array), x => x / 255), 4));
  mesh.setIndex(new T.BufferAttribute(read(binary, part.index, Uint16Array), 1));
  const map = await hairLoader.loadAsync(new URL(part.texture, url).href);
  map.flipY = false;
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshStandardMaterial({name: part.name, map, roughness: .88,
   side: T.DoubleSide, alphaTest: part.alpha === 'OPAQUE' ? 0 : .35});
  new T.SkinnedMesh(mesh).normalizeSkinWeights();
  hair[name] = {mesh, material};
  parts[part.name] = {count: part.count, lod: readIndices(binary, part.lod)};
 }));
 const titans = [];
 for (let i = 0; i < catalog.titans.length; i += 5) {
  const group = await Promise.all(catalog.titans.slice(i, i + 5).map(async profile =>
   ({...profile, binary: await unpack(profile.id + '.bin.gz')})));
  titans.push(...group);
 }
 return {parts, hair, pores, expressions: catalog.expressions, titans};
}

function hash(p) {
 const n = Math.sin(p * 127.1 + 31.7) * 43758.5453;
 return n - Math.floor(n);
}

function skinColors(rest, profile) {
 const rgb = new Float32Array(rest.count * 3);
 const variation = {weathered: 1.15, sallow: .62, freckled: 1.4, ashen: .88}[profile.surface] ?? 1;
 const seed = Array.from(profile.id).reduce((sum, c) => sum + c.charCodeAt(0), 0);
 for (let i = 0; i < rest.count; i++) {
  const x = rest.getX(i), y = rest.getY(i), z = rest.getZ(i), a = Math.abs(x);
  const front = T.MathUtils.smoothstep(z, .058, .143);
  const orbit = Math.exp(-((y - 1.607) ** 2 / .00026 + (a - .035) ** 2 / .00047)) * front;
  const lip = Math.exp(-((y - 1.548) ** 2 / .000062 + (x / .037) ** 6)) * front;
  const cheek = Math.exp(-((y - 1.575) ** 2 / .00061 + (a - .061) ** 2 / .00072)) * front;
  const beard = profile.hair === 'bald' || profile.surface === 'weathered'
   ? Math.exp(-((y - 1.505) ** 2 / .00042 + (a - .029) ** 2 / .0022)) * front : 0;
  const marks = Math.sin(y * 79 + x * 98 + z * 114 + seed) * Math.sin(z * 126 - x * 112 + seed * .3);
  const grain = hash(Math.round(x * 4000) + Math.round(y * 4000) * 11 + Math.round(z * 4000) * 41 + seed) - .5;
  const mottle = (marks * .044 + grain * .078) * variation;
  const temple = Math.exp(-((y-1.632)**2/.0018+(a-.079)**2/.00026));
  const brow = Math.exp(-((y-1.622)**2/.00013+(a-.039)**2/.00042))*front;
  const skinfold = Math.exp(-((a-(.056+(1.54-y)*.38))**2/.000024+(y-1.54)**2/.00055))*front;
  const shoulder = Math.exp(-((y-1.35)**2/.008+(a-.17)**2/.008));
  const joints = Math.exp(-((y-.51)**2/.004+(a-.09)**2/.007));
  const shade = .91 + mottle - .24 * orbit - .26 * lip - .17 * beard - .13*skinfold - .08*temple + .085*brow;
  const flush = cheek*.05 + shoulder*.037 + joints*.045;

  rgb[i * 3] = shade + flush + lip * .062;
  rgb[i * 3 + 1] = shade - flush * 1.14 - lip * .21;
  rgb[i * 3 + 2] = shade - flush * .91 - lip * .13;
 }
 return new T.BufferAttribute(rgb, 3);
}

function makeGeometry(mesh, part, profile) {
 const source = mesh.geometry;
 const rest = source.getAttribute('position');
 if (rest.count !== part.count) throw new Error('La topologie du Titan a changé : ' + mesh.material.name);
 const delta = read(profile.binary, profile.mesh[mesh.material.name], Int16Array);
 const geometry = new T.BufferGeometry();
 for (const [name, attribute] of Object.entries(source.attributes)) geometry.setAttribute(name, attribute);
 geometry.setIndex(source.index);
 const position = new T.BufferAttribute(Float32Array.from(rest.array, (v, i) => v + delta[i] / 10000), 3);
 geometry.setAttribute('position', position);
 geometry.deleteAttribute('normal');
 geometry.computeVertexNormals();
 geometry.computeBoundingBox();
 geometry.computeBoundingSphere();
 if (mesh.material.name === 'Skin') geometry.setAttribute('color', skinColors(rest, profile));
 mesh.userData.restPositions = rest;
 mesh.geometry = geometry;
 if (!part.face) return null;
 const neutral = new Float32Array(part.face.length * 3);
 for (let j = 0; j < part.face.length; j++) {
  const i = part.face[j] * 3;
  neutral.set(position.array.subarray(i, i + 3), j * 3);
 }
 return {position, neutral, vertices: part.face, poses: part.poses};
}

function applyMaterial(mesh, profile, library) {
 const mat = mesh.material = mesh.material.clone();
 if (mat.name === 'Skin') {
  mat.color.set(profile.skin).multiplyScalar(profile.tint??1);
  mat.vertexColors = true;
  mat.roughness = profile.roughness;
  mat.normalScale.setScalar(.85);
  mat.bumpMap = library.pores;
  mat.bumpScale = .018;
 } else if (mat.name === 'Eye') {
  mat.color.set(profile.surface==='ashen'?0xcfc8bd:0xc9a99a);
  mat.roughness = .42;
 } else if (mat.name === 'Iris') {
  mat.color.set(profile.iris);
  mat.roughness = .43;
 } else if (mat.name === 'Cornea') {
  mat.roughness = .22;
  mat.depthWrite = false;
 } else if (/Hair_|Eyebrow/.test(mat.name)) {
  mat.color.set(profile.hairColor);
 } else if (mat.name === 'Cloth_shorts') {
  mat.color.set(0x5c5144);
  mat.roughness = .95;
 }
}

export function prepareTitan(model, library, profile) {
 let bindMesh, stockHair;
 const meshes = [], bones = [], faces = [];
 model.traverse(object => {
  if (object.isBone) bones.push(object);
  if (!object.isSkinnedMesh) return;
  if (object.material.name === 'Skin') bindMesh = object;
  if (object.material.name.startsWith('Hair_')) stockHair = object;
  else meshes.push(object);
 });
 if (profile.hair === 'short02') meshes.push(stockHair);
 else {
  stockHair.removeFromParent();
  const part = library.hair[profile.hair];
  if (part) {
   const mesh = new T.SkinnedMesh(part.mesh, part.material);
   mesh.name = part.material.name;
   bindMesh.parent.add(mesh);
   mesh.bind(bindMesh.skeleton, bindMesh.bindMatrix);
   meshes.push(mesh);
  }
 }
 const skels = new Set(meshes.map(mesh => mesh.skeleton));
 for (const bone of bones) {
  const displacement = profile.rig[bone.name];
  if (displacement) bone.position.add(new T.Vector3(...displacement));
 }
 model.updateMatrixWorld(true);
 for (const skeleton of skels) {
  skeleton.boneInverses = [];
  skeleton.calculateInverses();
 }

 const levels = [];
 for (const mesh of meshes) {
  const name = mesh.material.name;
  const part = library.parts[name];
  const face = makeGeometry(mesh, part, profile);
  applyMaterial(mesh, profile, library);
  mesh.receiveShadow = mesh.castShadow = true;
  mesh.frustumCulled = false;
  if (face) faces.push(face);
  levels.push({mesh, indices: [mesh.geometry.index, ...part.lod],
   hideAt: ['Teeth', 'Tongue', 'Cornea', 'Eyelash'].includes(name) ? 1 :
    ['Eye', 'Iris', 'Eyebrow'].includes(name) ? 2 : 4});
 }
 const bounds = bindMesh.geometry.boundingBox;
 const targets = new Float32Array(library.expressions.length);
 let activeLOD, expression = -1;
 return {
  bounds,
  setLOD(level) {
   if (level === activeLOD) return;
   activeLOD = level;
   for (const {mesh, indices, hideAt} of levels) {
    if (indices.length > 1) mesh.geometry.setIndex(indices[Math.min(level, indices.length - 1)]);
    mesh.visible = level < hideAt;
    mesh.castShadow = level < 2;
   }
  },
  express(name, dt = 1) {
   const next = library.expressions.indexOf(name);
   const easing = 1 - Math.exp(-dt * 11);
   if (activeLOD > 0) return;
   let changed = next !== expression;
   expression = next;
   for (let i = 0; i < targets.length; i++) {
    const target = Number(i === next);
    const diff = target - targets[i];
    if (Math.abs(diff) > .001) { targets[i] += diff * easing; changed = true; }
   }
   if (!changed) return;
   for (const {position, neutral, vertices, poses} of faces) {
    for (let j = 0; j < vertices.length; j++) {
     for (let axis = 0; axis < 3; axis++) {
      const component = j * 3 + axis;
      let v = neutral[component];
      for (let k = 0; k < targets.length; k++) v += poses[k][component] * targets[k] / 100000;
      position.array[vertices[j] * 3 + axis] = v;
     }
    }
    position.needsUpdate = true;
   }
  },
  dispose() {
   for (const skeleton of skels) skeleton.dispose();
   for (const mesh of meshes) {
    mesh.geometry.dispose();
    mesh.material.dispose();
   }
  }
 };
}

export function titanLineup(roster, count, seed) {
 if (seed === 0) return Array.from({length: count}, (_, i) => roster[i % roster.length]);
 let state = seed >>> 0;
 const order = [...roster];
 for (let i = order.length - 1; i > 0; i--) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  const j = Math.floor(state / 4294967296 * (i + 1));
  [order[j], order[i]] = [order[i], order[j]];
 }
 return Array.from({length: count}, (_, i) => order[i % order.length]);
}

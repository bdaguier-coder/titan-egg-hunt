import * as THREE from '../vendor/three.module.js';

// Textures retain one GPU identity as quality changes. Source images are shared by
// the material variants and only relief maps are deferred on the light profile.
export async function makeSurfaces(level,maxAnisotropy) {
 const loader=new THREE.TextureLoader(),base='./assets/textures/';
 const specs={
  cob:['cobblestone_floor_04_color.jpg',true],plaster:['plastered_stone_wall_color.jpg',true],
  roof:['clay_roof_tiles_02_color.jpg',true],wood:['wood_planks_dirt_color.jpg',true],
  stone:['castle_brick_02_white_color.jpg',true],atlas:['town-atlas.jpg',true,false],
  earth:['ground037-color.webp',true],
  cobNormal:['cobblestone_floor_04_normal.jpg'],plasterNormal:['plastered_stone_wall_normal.jpg'],
  roofNormal:['clay_roof_tiles_02_normal.jpg'],woodNormal:['wood_planks_dirt_normal.jpg'],
  stoneNormal:['castle_brick_02_white_normal.jpg'],atlasNormal:['town-normal.webp',false,false],
  atlasSurface:['town-surface.webp',false,false],cobSurface:['paving-surface.webp']
 };
 const maps={},images={},loading={};
 let revision=0;
 function load(key) {
  return loading[key]??=(async()=>{
   const [file,color,repeat=true]=specs[key];
   const texture=await loader.loadAsync(base+file);
   if(color)texture.colorSpace=THREE.SRGBColorSpace;
   if(repeat)texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
   images[key]=texture.image;
   return maps[key]=texture;
  })().catch(error=>{delete loading[key];throw error;});
 }
 function sizeMaps(quality) {
  for(const [key,map] of Object.entries(maps)){
   const original=images[key],atlas=key.startsWith('atlas');
   const cap=quality==='low'?(atlas?1024:512):quality==='medium'&&atlas?1024:original.width;
   const width=Math.min(cap,original.width);
   const image=width===original.width?original:map.image.width===width?map.image:document.createElement('canvas');
   if(image!==original&&image.width!==width){
    image.width=width;image.height=Math.round(original.height*width/original.width);
    image.getContext('2d').drawImage(original,0,0,image.width,image.height);
   }
   const anisotropy=Math.min(maxAnisotropy,{low:2,medium:4,high:maxAnisotropy}[quality]);
   if(image!==map.image||map.anisotropy!==anisotropy){
    if(image!==map.image&&image.width!==map.image.width)map.dispose();
    map.image=image;map.anisotropy=anisotropy;map.needsUpdate=true;
   }
  }
 }
 const colors=['cob','plaster','roof','wood','stone','atlas','earth'];
 const normals=['cobNormal','plasterNormal','roofNormal','woodNormal','stoneNormal','atlasNormal'];
 const packed=['atlasSurface','cobSurface'];
 await Promise.all(colors.map(load));
 sizeMaps(level);
 return {maps,async setQuality(quality,apply){
  const current=++revision;
  if(quality==='low'){
   apply(false);
   for(const key of normals)maps[key]?.dispose();
  }else{
   const results=await Promise.allSettled((quality==='high'?[...normals,...packed]:normals).map(load));
   if(current!==revision)return;
   if(results.some(result=>result.status==='rejected'))console.warn('Certaines cartes de relief sont indisponibles.');
  }
  sizeMaps(quality);
  apply(quality!=='low');
  if(quality!=='high')for(const key of packed)maps[key]?.dispose();
 }};
}

export function paintGround(material,earth) {
 material.onBeforeCompile=shader=>{
  shader.uniforms.earth={value:earth};
  shader.vertexShader='attribute float soilCover;\nvarying vec3 groundPos;\nvarying float earthMix;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n groundPos=(modelMatrix*vec4(position,1.)).xyz;earthMix=soilCover;');
  shader.fragmentShader='uniform sampler2D earth;\nvarying vec3 groundPos;\nvarying float earthMix;\n'+shader.fragmentShader.replace(
   '#include <map_fragment>',`
   vec4 paving=texture2D(map,vMapUv);
   vec3 soil=texture2D(earth,groundPos.xz*.27).rgb;
   diffuseColor.rgb*=mix(paving.rgb,soil,earthMix);`);
 };
 material.customProgramCacheKey=()=> '3.2-ground-layer';
}

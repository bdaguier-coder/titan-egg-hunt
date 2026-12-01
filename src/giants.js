import {GLTFLoader} from '../vendor/GLTFLoader.js';
import * as THREE from '../vendor/three.module.js';

// Height in metres, chase speed in metres per second, body width, skin, hair.
export const giants=[
 [5.8,8.7,.95,0xe8c1a3,0x352b25],[8.2,8.2,1.16,0xc8a68c,0x514237],
 [11.5,10.8,.98,0xe9c9b4,0x765640],[15,9.8,1.13,0xc69e89,0x292527],
 [3,11.6,.93,0xc8b397,0x817768],[7.1,11.1,.88,0xf1c4a4,0x443023],
 [9.5,8.4,1.18,0xad8974,0x252726],[6.5,12,.93,0xe5ae95,0x5b3a2d],
 [13.2,9.5,1.04,0xb29c85,0x787771],[10.4,10.2,1.1,0xd3ae93,0x3d322e]
];
export async function loadForms(limit=10){
 const [response,img,motion]=await Promise.all([fetch('./assets/models/giant-forms.json'),new THREE.ImageLoader().loadAsync('./assets/models/giant-forms.png'),new GLTFLoader().loadAsync('./assets/models/factory-motion.glb')]);
 if(!response.ok)throw new Error('Formes des géants indisponibles');
 const sheet=document.createElement('canvas');sheet.width=img.width;sheet.height=img.height;
 const ctx=sheet.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
 const meta=await response.json();
 const textureLoader=new THREE.TextureLoader();
 const skins=await Promise.all(meta.profiles.slice(0,limit).map(async(_,i)=>{const tex=await textureLoader.loadAsync('./assets/textures/factory/skin-'+i+'.jpg');tex.flipY=false;tex.colorSpace=THREE.SRGBColorSpace;return tex}));
 meta.profiles.forEach((p,i)=>{giants[i]=[p.height,p.speed,p.width,parseInt(p.skin.slice(1),16),parseInt(p.hair.slice(1),16)]});
 return {meta,skins,clips:motion.animations,pixels:ctx.getImageData(0,0,img.width,img.height).data};
}
export function shapeGiant(o,variant,forms){
 const source=o.geometry,entry=forms.meta[o.material.name];
 if(!entry||source.attributes.position.count!==entry.count)throw new Error('Morphologie incompatible : '+o.material.name);
 const g=source.clone(),p=g.attributes.position,k=entry.scale/127;
 let j=(entry.offset+variant*entry.count)*4;
 for(let i=0;i<p.count;i++,j+=4){
  p.setXYZ(i,p.getX(i)+(forms.pixels[j]-128)*k,p.getY(i)+(forms.pixels[j+1]-128)*k,p.getZ(i)+(forms.pixels[j+2]-128)*k);
 }
 g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();return g;
}

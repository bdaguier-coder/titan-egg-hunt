import * as THREE from '../vendor/three.module.js';

// A shared periodic noise field avoids evaluating fractal noise for every pixel.
export function makeAtmosphere(scene) {
 const size=128,points=Array.from({length:64},(_,i)=>{
  const n=Math.sin(i*127.1+311.7)*43758.5453;
  return n-Math.floor(n);
 });
 const noise=new Uint8Array(size*size);
 const ease=t=>t*t*(3-2*t);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/16,v=y/16,i=Math.floor(u),j=Math.floor(v),a=ease(u-i),b=ease(v-j);
  const at=(s,t)=>points[s%8+(t%8)*8];
  noise[y*size+x]=255*THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(i,j),at(i+1,j),a),THREE.MathUtils.lerp(at(i,j+1),at(i+1,j+1),a),b);
 }
 const clouds=new THREE.DataTexture(noise,size,size,THREE.RedFormat);
 clouds.wrapS=clouds.wrapT=THREE.RepeatWrapping;
 clouds.magFilter=THREE.LinearFilter;clouds.minFilter=THREE.LinearMipmapLinearFilter;clouds.generateMipmaps=true;
 clouds.needsUpdate=true;
 const material=new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,uniforms:{clouds:{value:clouds},detail:{value:1},alarm:{value:0}},
  vertexShader:`
    varying vec3 direction;
    void main() {
      direction = position;
      vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
      gl_Position = clip.xyww;
    }`,
  fragmentShader:`
    uniform sampler2D clouds;
    uniform int detail;
    uniform float alarm;
    varying vec3 direction;
    void main() {
      vec3 ray = normalize(direction);
      float height = max(0., ray.y);
      vec3 sun = normalize(vec3(-38.,31.,-23.));
      float toward = max(dot(ray,sun),0.);
      vec3 haze = vec3(.55,.53,.42);
      vec3 zenith = vec3(.095,.28,.48);
      vec3 sky = mix(haze,zenith,pow(height,.48));
      sky += vec3(.48,.27,.12) * pow(toward,12.);
      if (detail > 0) {
        vec2 uv = ray.xz / (height + .15) * .19 + vec2(.37,.2);
        float cloud = .69 * texture2D(clouds,uv).r + .31 * texture2D(clouds,uv*2.15).r;
        if (detail > 1) cloud += (texture2D(clouds,uv*5.1).r-.5)*.11;
        float cover = smoothstep(.49,.67,cloud)*smoothstep(.015,.23,height);
        vec3 light = mix(vec3(.38,.47,.54),vec3(1.,.86,.68),smoothstep(.51,.7,cloud));
        sky = mix(sky,light,cover*.91);
      }
      sky += vec3(2.4,1.9,1.15)*smoothstep(.99965,.99987,toward);
      float azimuth = atan(ray.x,ray.z);
      float ridge = .054 + .027 * sin(5.*azimuth+.5) + .019 * sin(13.*azimuth+1.) + .009 * sin(37.*azimuth);
      sky = mix(sky,vec3(.39,.454,.43),.56*(1.-smoothstep(ridge-.011,ridge+.001,ray.y)));
      float plume = pow(max(0.,-ray.z),20.) * exp(-pow(abs(ray.x) / (.044 + height*.23),2.));
      float smoke = smoothstep(.03,.055,height)*(1.-smoothstep(.08,.31,height))*plume;
      sky = mix(sky,sky*vec3(.88,.77,.66),alarm*.67);
      sky = mix(sky,vec3(.29,.259,.224)+.075*sin(height*78.+azimuth*39.),smoke*alarm*.65);

      gl_FragColor = vec4(sky,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 });
 const sky=new THREE.Mesh(new THREE.SphereGeometry(1,32,12),material);
 sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky);
 return material.uniforms;
}

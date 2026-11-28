// Original town kit. One baked material spans renderable plaster, timber, roofs and joinery.
import {damagedGeometry} from './ruins.js';
import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';

export const EXTENT=139;
export const UPPER_FLOOR=3.26;
const W=10,D=11,door=2.6;
const elevations=[8.5,11.6,9.1,14.4,8.7,11.1,10.2,13.1];
const rises=[3.6,4.5,3.1,5.4,3.9,4.8,4.7,4.2];
const random=n=>{const s=Math.sin(n*77.13+4.29)*45712.133;return s-Math.floor(s);};

export function districtAt(x,z){
 if(Math.abs(x)<46&&Math.abs(z)<51)return 'Le Vieux-Marché';
 if(z < -52)return 'La Porte des Veilleurs';
 if(x < -46)return 'Les Tanneries';
 if(x > 46)return 'Les Halles du Levant';
 return 'Les Hauts de la Cloche';
}
export function lots(){
 const result=[];
 function plot(x,z,w,d,k){
  const turn=result.length>=20&&(random(result.length+634)>.55||x>52&&z>5);
  result.push({id:result.length,x,z,w:turn?d:w,d:turn?w:d,lw:w,ld:d,turn,h:elevations[k],rh:rises[k],kind:k,
   upper:k%3===1, balcony:k%3!==0, district:districtAt(x,z)});
 }
 for(const z of [-42,-22,2,24,43])for(const x of [-35,-15,15,35]){
  const i=result.length;plot(x,z,10.5+random(i)*2.5,11.3+random(i+1)*2,(i*5+2)%8);
 }
 for(let row=0;row<15;row++)for(let col=0;col<16;col++){
  const id=row*16+col, z=-124+row*17.5+1.4*Math.sin(col*.7+row),
   x=-123+col*16.3+2.3*Math.sin(row*.68)+1.1*Math.cos(col*1.6);
  if(Math.abs(x)<48&&Math.abs(z)<54)continue;
  if(z < -90 && Math.abs(x)<13 || Math.abs(x-3)<13&&Math.abs(z-84)<17)continue;
  if(Math.abs(x+79)<12&&Math.abs(z+6)<15 || Math.abs(x-79)<12&&Math.abs(z+24)<17)continue;
  const sector=x<-46?0:x>46?1:z<0?2:3;
  const family=[[0,4,2,7],[1,3,5,7],[5,2,0,3],[6,1,4,7]][sector];
  plot(x,z,9+3.5*random(id+13),9.7+3.4*random(id+59),family[Math.floor(random(id+9)*4)]);
 }
 return result;
}

export function lotPoint(b,u,v){
 const dx=u*(b.lw??b.w)/W,dz=v*(b.ld??b.d)/D;
 return b.turn?{x:b.x+dz,z:b.z-dx}:{x:b.x+dx,z:b.z+dz};
}
export function localPoint(b,x,z){
 const dx=x-b.x,dz=z-b.z;
 return {x:(b.turn?-dz:dx)*W/(b.lw??b.w),z:(b.turn?dx:dz)*D/(b.ld??b.d)};
}
export function stairLevel(b,x,z){
 if(!b.upper)return null;
 const {x:lx,z:lz}=localPoint(b,x,z);
 if(lx< -4.65||lx> -2.9||lz< -3.9||lz>3.45)return null;
 return UPPER_FLOOR*T.MathUtils.clamp((lz+3.9)/6.65,0,1);
}
function atlasUV(geometry,tile){
 const uv=geometry.getAttribute('uv');const col=tile%4,row=Math.floor(tile/4);
 for(let i=0;i<uv.count;i++)uv.setXY(i,(col+.004+.992*uv.getX(i))/4,(3-row+.004+.992*uv.getY(i))/4);
 return geometry;
}
function prototype(kind,detail){
 const geos=[],hulls=[],transform=new T.Object3D(),h=elevations[kind],rh=rises[kind],upper=kind%3===1,balcony=kind%3!==0;
 function add(g,t,x,y,z,rx=0,ry=0,rz=0,solid=false){
  if(g.index)g=g.toNonIndexed();
  transform.position.set(x,y,z);transform.rotation.set(rx,ry,rz);transform.updateMatrix();
  g.applyMatrix4(transform.matrix);atlasUV(g,t);geos.push(g);if(solid)hulls.push(g);
 }
 function box(t,x,y,z,w,ht,d,solid=false,ry=0){add(new T.BoxGeometry(w,ht,d),t,x,y,z,0,ry,0,solid);}
 function beam(a,b,size,t=10){
  const av=new T.Vector3(...a),bv=new T.Vector3(...b),vec=bv.clone().sub(av);
  const g=new T.BoxGeometry(size,vec.length(),size);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),vec.normalize()));
  const p=av.lerp(bv,.5);add(g,t,p.x,p.y,p.z);
 }
 function tri(points,t,uvs=[0,0,1,0,.5,1]){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeVertexNormals();add(g,t,0,0,0,0,0,0,true);
 }
 const gableT=kind,roofT=kind===5||kind===3?13:8;
 for(const sign of [-1,1]){
  const z=sign*(D/2-.15);
  for(const half of [-1,1])box(9,half*(W+door)/4,1.6,z,(W-door)/2,3.2,.3,true);
  box(9,sign*(W/2-.15),1.6,0,.3,3.2,D,true);
  if(upper&&sign===1){
   for(const half of [-1,1])box(gableT,half*(W+door)/4,4.52,z,(W-door)/2,2.68,.34,true);
   box(gableT,0,(h+5.85)/2,z,W+.24,h-5.85,.34,true);
  }else box(gableT,0,(h+3.18)/2,z,W+.24,h-3.18,.34,true);
  box((kind+4)%8,sign*(W/2-.02),(h+3.18)/2,0,.34,h-3.18,D+.1,true);
  tri([-5,h,z,5,h,z,0,h+rh,z],11);
  const edge=sign*5.55,za=-6,zb=6;
  tri([0,h+rh,za,edge,h-.10,za,edge,h-.10,zb],roofT,[0,0,1,0,1,1]);
  tri([0,h+rh,za,edge,h-.10,zb,0,h+rh,zb],roofT,[0,0,1,1,0,1]);
  if(detail>0){
   box(10,0,3.2,sign*5.52,10.4,.25,.27,true);
   box(10,sign*5.13,3.2,0,.24,.26,11.3,true);
   box(10,sign*5.52,h-.13,0,.2,.22,12.1,true);
   beam([-5.45,h-.08,sign*5.75],[0,h+rh,sign*5.75],.22);
   beam([0,h+rh,sign*5.75],[5.45,h-.08,sign*5.75],.22);
   for(const dx of [-2.4,0,2.4])box(10,dx,h+rh*(1-Math.abs(dx)/5)*.49,sign*5.58,.13,rh*(1-Math.abs(dx)/5),.13);
   // Door leaves are animated independently of the static building shell.
   for(const dx of [-1.42,1.42])box(10,dx,1.5,sign*5.64,.17,3,.21);
   box(10,0,2.87,sign*5.64,3,.29,.22);
  }
 }
 box(10,0,.025,0,9.9,.05,10.96);
 if(upper){
  box(10,1.04,UPPER_FLOOR-.1,0,7.86,.2,10.7,true);
  box(10,-3.92,UPPER_FLOOR-.1,4.42,2.14,.2,1.85,true);
  if(detail===2){
   for(let i=0;i<16;i++)box(10,-3.78,(i+1)*UPPER_FLOOR/16-.09,-3.73+i*.416,1.62,.18,.45);
   beam([-2.91,1,-3.9],[-2.91,4.2,2.8],.085);
  }
 }else if(detail>0)box(10,0,3.22,0,9.92,.16,10.9,true);
 box(9,kind%2?2:-2,h+rh+.1,-2,.84,2.2,.76,true);
 box(15,kind%2?2:-2,h+rh+1.19,-2,1.04,.22,.94,true);
 if(balcony){
  const by=UPPER_FLOOR,bz=6.12;
  box(10,.7,by-.12,bz,4.2,.25,1.7,true);
  if(detail){
   box(10,.7,by+.9,bz+.79,4.35,.13,.13,true);
   for(let k=0;k<8;k++)box(10,-1.32+k*.575,by+.43,bz+.79,.09,.93,.09);
   for(const x of [-1.15,2.55])beam([x,by-1.1,5.5],[x,by-.18,6.8],.19);
  }
 }
 if(detail===2){
  // Shutters, gutters, projecting bays, trade signs, joinery and interior furniture.
  for(const sign of [-1,1]){
   box(13,sign*5.58,h-.17,0,.17,.17,12.2);
   box(13,sign*5.19,h*.5,4.94,.13,h,.13);
   for(const z of [-3.65,0,3.65]){
    box(10,sign*5.1,1.52,z,.25,1.65,1.32);box(13,sign*5.25,1.58,z,.05,1.37,.97);
    box(10,sign*5.29,1.56,z,.06,.07,1.08);box(10,sign*5.29,1.56,z,.06,1.41,.07);
   }
  }
  if(kind===1||kind===3||kind===7){
   const bay=new T.CylinderGeometry(1.13,.88,2.6,8);add(bay,kind,5.1,h-1.3,1.7,0,.2);
   add(new T.ConeGeometry(1.45,1.55,8),roofT,5.1,h+.62,1.7);
  }else{
   for(const x of [-2.65,2.65]){box(11,x,h+rh*.54,0,1.46,1.6,1.4);
    const g=new T.ConeGeometry(1.33,1.42,4);add(g,roofT,x,h+rh*.54+1.32,0,0,Math.PI/4);}
  }
  beam([2.8,3.05,5.58],[2.8,3.05,7.1],.11);box(14,2.8,2.56,6.65,.11,.72,.91);
  box(10,2.85,.88,-.75,1.78,.16,2.2);
  for(const x of [2.18,3.52])for(const z of [-1.63,.14])box(10,x,.4,z,.12,.8,.12);
  box(14,.4,.068,0,2.1,.03,6.95);box(10,4.33,1.18,-2.5,.7,.16,3.05);
  box(14,3.92,1.54,-2.6,.42,.65,.59);box(12,-3.3,.77,4.35,1.25,1.5,.61);
  // Ceramic ware and work supplies vary by the trade of the house.
  const pot=(x,y,z,size,t=9)=>{const points=[[.12,0],[.27,.08],[.31,.33],[.20,.49],[.14,.54],[.17,.6]].map(([r,h])=>new T.Vector2(r*size,h*size));add(new T.LatheGeometry(points,12),t,x,y,z);};
  pot(2.75,.968,-.9,.83);pot(3.32,.968,-.35,.49,13);
  box(10,3.2,.53,1.18,1.16,.12,.76);for(const x of [2.76,3.64])for(const z of [.93,1.43])box(10,x,.24,z,.11,.48,.1);
  box(10,3.2,1.01,1.52,1.13,.66,.09);box(10,4.33,1.95,-2.5,.7,.12,3.05);
  if(kind%3===0){for(let i=0;i<5;i++)pot(4.26,1.31,-3.55+i*.5,.56,i%2?9:13);}
  else if(kind%3===1){for(let i=0;i<6;i++)box(i%2?14:10,4.3,1.54,-3.4+i*.19,.41,.52+i%3*.06,.13);}
  else{for(let i=0;i<3;i++){const roll=new T.CylinderGeometry(.19,.19,.64,12);add(roll,i%2?14:11,4.27,1.48,-3.28+i*.51,0,0,Math.PI/2);}}
  box(9,-3.7,.66,-4.55,1.3,1.32,.65);box(10,-3.7,1.4,-4.55,1.55,.16,.78);
  box(15,1.65,2.2,4.93,.27,.48,.27);box(10,1.65,2.49,4.93,.36,.10,.36);
  if(upper){box(14,2.6,3.63,-2.8,1.4,.62,2.45);box(10,3.03,4.49,2.6,2.0,.13,1.25);}
 }
 return {visible:mergeGeometries(geos,false),hull:mergeGeometries(hulls,false)};
}

export function buildBoroughs(scene,map,lots){
 const material=new T.MeshStandardMaterial({map,roughness:.89,side:T.DoubleSide});
 const economical=new T.MeshLambertMaterial({map,side:T.DoubleSide});
 const hullMaterial=new T.MeshBasicMaterial({side:T.DoubleSide});
 const families=elevations.map((_,kind)=>[0,1,2].map(lod=>prototype(kind,lod)));
 const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=64;
 const ctx=shadeCanvas.getContext('2d'),pix=ctx.createImageData(64,64);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const d=Math.max(0,Math.abs(x-31.5)-24,Math.abs(y-31.5)-24),i=(y*64+x)*4;
  pix.data[i]=58;pix.data[i+1]=43;pix.data[i+2]=30;pix.data[i+3]=Math.round(95*Math.max(0,1-d/7.6)**1.5);
 }
 ctx.putImageData(pix,0,0);const contactMap=new T.CanvasTexture(shadeCanvas);
 const contact=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false}),lots.length);
 const pose=new T.Object3D();lots.forEach((b,i)=>{pose.position.set(b.x,.002,b.z);pose.scale.set(b.w*1.29,1,b.d*1.29);pose.updateMatrix();contact.setMatrixAt(i,pose.matrix);});scene.add(contact);
 const groups=[],proxies=[],matrix=new T.Matrix4(),scale=new T.Vector3(),q=new T.Quaternion(),p=new T.Vector3();
 for(let k=0;k<families.length;k++){
  const members=lots.filter(b=>b.kind===k);
  const levels=families[k].map((asset,lod)=>{
   const batch=new T.InstancedMesh(asset.visible,material,members.length);
   batch.name='Quartier-'+k+'-LOD'+lod;batch.count=0;batch.frustumCulled=false;batch.receiveShadow=true;batch.castShadow=lod===2;
   scene.add(batch);return batch;
  });
  for(const b of members){
   q.setFromAxisAngle(new T.Vector3(0,1,0),b.turn?Math.PI/2:0);matrix.compose(p.set(b.x,0,b.z),q,scale.set(b.lw/W,1,b.ld/D));b.matrix=matrix.clone();
   const proxy=new T.Mesh(families[k][2].hull,hullMaterial);proxy.matrixAutoUpdate=false;
   b.hull=proxy;b.shell=families[k][2];proxy.userData.house=b;proxy.matrix.copy(matrix);proxy.updateMatrixWorld(true);proxies.push(proxy);
  }
  groups.push({members,levels});
 }
 const doorGeo=atlasUV(new T.BoxGeometry(2.52,2.76,.12).translate(1.26,1.38,0),12);
 const doors=new T.InstancedMesh(doorGeo,material,lots.length*2);doors.frustumCulled=false;doors.name='Portes en chêne';scene.add(doors);
 const hinge=new T.Object3D(),doorPose=new T.Matrix4();const doorStates=lots.map(()=>[0,0]);
 const doorHulls=lots.map(b=>[-1,1].map(side=>{
  hinge.position.set(-1.28,.055,side*5.56);hinge.rotation.set(0,0,0);hinge.updateMatrix();
  const mesh=new T.Mesh(doorGeo,hullMaterial);mesh.matrixAutoUpdate=false;mesh.matrix.multiplyMatrices(b.matrix,hinge.matrix);mesh.updateMatrixWorld(true);
  const broad=new T.Box3().setFromObject(mesh);broad.expandByScalar(3.5);mesh.userData.house=b;mesh.userData.door=true;mesh.userData.sweptBounds=broad;proxies.push(mesh);return mesh;
 }));
 const frustum=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere();
 function refresh(camera,quality,player=camera.position,dt=.016){
  camera.updateMatrixWorld();vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(vp);
  const close=quality==='low'?26:quality==='high'?58:40,mid=quality==='low'?62:100;
  const surface=quality==='low'?economical:material;doors.material=surface;doors.count=0;
  for(const {members,levels} of groups){
   for(const mesh of levels){mesh.count=0;mesh.material=surface;}
   for(const b of members){
    if(b.damage)continue;
    sphere.center.set(b.x,b.h/2,b.z);sphere.radius=15;
    if(!frustum.intersectsSphere(sphere))continue;
    const d=sphere.center.distanceTo(camera.position),mesh=levels[d<close?2:d<mid?1:0];
    mesh.setMatrixAt(mesh.count++,b.matrix);
    if(d<85){
     const local=localPoint(b,player.x,player.z);
     for(const [i,side] of [[0,-1],[1,1]]){
      const near=player.y<3&&Math.abs(local.x)<3.4&&Math.abs(local.z-side*5.56)<4.9;
      const angle=doorStates[b.id][i]=T.MathUtils.damp(doorStates[b.id][i],near?1.54:0,near?13:3,dt);
      hinge.position.set(-1.28,.055,side*5.56);hinge.rotation.y=-side*angle;hinge.updateMatrix();
      doors.setMatrixAt(doors.count++,doorPose.multiplyMatrices(b.matrix,hinge.matrix));
      const leaf=doorHulls[b.id][i];leaf.matrix.copy(doorPose);leaf.updateMatrixWorld(true);
     }
    }
   }
   for(const mesh of levels){mesh.visible=mesh.count>0;if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;}
  }
  doors.instanceMatrix.needsUpdate=true;
 }
 const broken=new Map();
 function damage(b,stage){
  if(b.ruin){scene.remove(b.ruin);b.ruin=null;}
  b.damage=stage;b.hull.geometry=b.shell.hull;
  if(!stage)return;
  const key=b.kind+'-'+stage;
  if(!broken.has(key))broken.set(key,[damagedGeometry(b.shell.visible,stage,b.h),damagedGeometry(b.shell.hull,stage,b.h)]);
  const [visible,hull]=broken.get(key);b.hull.geometry=hull;
  b.ruin=new T.Group();const shell=new T.Mesh(visible,material);b.ruin.add(shell);
  for(let i=0;i<stage*4;i++){
   const rock=new T.Mesh(rubble,stone);rock.position.set(Math.sin(i*15.7+1)*4,.16+(i%3)*.15,3.8+Math.cos(i*2)*1.8);
   rock.rotation.set(i,i*3,i*.2);rock.scale.set(.4+i%3*.27,.3,.55);b.ruin.add(rock);
  }
  b.ruin.matrixAutoUpdate=false;b.ruin.matrix.copy(b.matrix);scene.add(b.ruin);
 }
 const rubble=new T.DodecahedronGeometry(1),stone=new T.MeshLambertMaterial({color:0x796a59});
 return {proxies,refresh,damage};
}

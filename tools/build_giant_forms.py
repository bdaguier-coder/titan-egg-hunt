"""Transfer authored CC0 MakeHuman morphs to the clothed game rig, then bake 10 shapes.
The lossless RGB sheet stores signed XYZ offsets, not a visible skin texture."""
from pathlib import Path
import json,struct
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image
D=Path(__file__).resolve().parents[1]/'assets/models'
class GLB:
 def __init__(self,name):
  blob=(D/(name+'.glb')).read_bytes();n=struct.unpack_from('<I',blob,12)[0]
  self.g=json.loads(blob[20:20+n]);self.bin=blob[28+n:]
 def view(self,idx,offset,dtype,n,dim):
  v=self.g['bufferViews'][idx];start=v.get('byteOffset',0)+offset
  return np.ndarray((n,dim),dtype,buffer=self.bin,offset=start,strides=(v.get('byteStride',dim*np.dtype(dtype).itemsize),np.dtype(dtype).itemsize)).copy()
 def array(self,idx):
  a=self.g['accessors'][idx];n=a['count'];dim={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
  dtype={5126:'<f4',5122:'<i2',5120:'i1',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]
  r=self.view(a['bufferView'],a.get('byteOffset',0),dtype,n,dim) if 'bufferView' in a else np.zeros((n,dim),dtype=dtype)
  if 'sparse' in a:
   s=a['sparse'];i=s['indices'];v=s['values'];dt={5125:'<u4',5123:'<u2',5121:'u1'}[i['componentType']]
   ids=self.view(i['bufferView'],i.get('byteOffset',0),dt,s['count'],1).ravel()
   r[ids]=self.view(v['bufferView'],v.get('byteOffset',0),dtype,s['count'],dim)
  if a.get('normalized'):r=np.maximum(-1,r.astype('float32')/np.iinfo(dtype).max)
  return r
# age, build, muscle, jaw, nose, cheekbones, eyes, asymmetry, open mouth, hair length
profiles=[(.14,-.88,.16,-.64,.72,.90,1,.28,.36,.78),(.65,.83,.36,.85,-.32,.24,-.15,-.25,.51,.12),(.16,-.22,.88,.52,.44,.62,-.38,.32,.76,1.6),(.34,.68,1,.92,.68,-.22,-.32,-.18,.28,1.2),(.90,-.66,.08,-.55,.82,.77,.12,.48,.58,.3),(.25,-.80,.51,-.52,-.48,.81,.43,-.45,.19,2.1),(.43,-1,.04,-.65,.66,.95,.26,.08,.19,.3),(.12,-.48,.93,.63,-.36,.34,-.58,-.52,.9,1.32),(.78,.15,.74,.21,.92,.52,.13,.3,.24,.18),(.42,.58,.95,.79,-.46,.78,-.27,-.19,.64,2.0)]
designs=json.loads((D.parents[1]/'factory/profiles.json').read_text())
base=GLB('base_body_anim');old=GLB('titan');shorts=GLB('clothing_shorts');hair=GLB('hair_short02')
previous={'gender_male':1,'muscle_max':.65,'face_mouth_width_incr':1,'face_jaw_width_incr':.75,'face_eye_size_incr':.45,'face_lips_decr':.7}
def paired(params,name,v,neg='decr',pos='incr'):params[name+'_'+(pos if v>=0 else neg)]=abs(v)
def weights(prof):
 a,b,m,j,n,c,e,asym,grin,length=prof
 p={'gender_male':1,'age_old':a,'muscle_max':m,'face_mouth_width_incr':.28+.72*grin,'face_chin_incr':max(0,j)*.5,'face_lips_decr':.25+.55*grin,'face_eye_tilt_incr':max(0,asym),'face_forehead_incr':a*.48}
 for name,v in [('face_nose_width',n),('face_cheekbones',c),('face_eye_size',e),('face_jaw_width',j),('face_nose_length',n*.77)]:paired(p,name,v)
 paired(p,'weight',b,'min','max');return p
def blended(pos,morph,p):
 result=pos.copy()
 for key,vec in morph.items():
  w=p.get(key,0)
  if key.startswith('corr_'):
   left,right=key[5:].split('__');w=min(p.get(left,0),p.get(right,0))
  if w:result+=vec*w
 return result
blocks=[];meta={'profiles':designs};count=0
for mesh in old.g['meshes']:
 src=shorts if mesh['name']=='Cloth_shorts' else hair if mesh['name'].startswith('Hair') else base
 sm=next(m for m in src.g['meshes'] if m['name']==mesh['name'])
 for prim in mesh['primitives']:
  key=old.g['materials'][prim['material']]['name']
  sp=next(p for p in sm['primitives'] if src.g['materials'][p['material']]['name']==key)
  pos=src.array(sp['attributes']['POSITION']);rest=old.array(prim['attributes']['POSITION'])
  morph={k:src.array(t['POSITION']) for k,t in zip(sm['extras']['targetNames'],sp['targets']) if 'POSITION' in t}
  prev=blended(pos,morph,previous);dist,ids=cKDTree(prev).query(rest,k=1)
  offsets=[]
  for idx,profile in enumerate(profiles):
   dst=blended(pos,morph,weights(profile));a,build,muscle,jaw,nose,cheek,eye,asym,grin,hairlen=profile
   x,y,z=dst.T.copy();head=np.clip((pos[:,1]-1.36)/.14,0,1)
   # Facial asymmetry extends through eyes, gums, tongue and lashes.
   dst[:,0]+=head*(pos[:,1]-1.49)*asym*.34
   face=np.clip((pos[:,2]-.064)/.070,0,1)
   low=np.clip((1.494-pos[:,1])/.034,0,1)*np.clip((pos[:,1]-1.38)/.056,0,1)
   dst[:,1]-=grin*.026*low*face
   if key=='Teeth' or key=='Tongue':dst[:,1]-=grin*.009*low
   if key=='Eyebrow':dst[:,1]+=(np.abs(x)-.037)*asym*.35
   if key.startswith('Hair'):
    dst[:,1]-=np.clip((1.602-pos[:,1])/.14,0,1)*hairlen*.08
    dst[:,0]+=.035*asym*head+np.sin(y*70+x*40)*.006*hairlen
   d=designs[idx]
   # Apply a continuous field to every layer including the eyes, cloth and teeth.
   rx,ry,rz=pos.T
   def gauss(u): return np.exp(-u*u)
   lid=gauss((abs(rx)-.032)/.029)*gauss((ry-1.62)/.025)*np.clip((rz-.097)/.024,0,1)
   dst[:,0]+=(rx-np.sign(rx)*.032)*lid*(d['orbit']-1)
   dst[:,1]+=(ry-1.62)*lid*(d['orbit']-1)
   dst[:,2]+=.021*lid*(d['orbit']-1)
   smile=gauss((abs(rx)-.034)/.017)*gauss((ry-1.55)/.027)*np.clip((rz-.10)/.028,0,1)
   dst[:,1]+=.024*d['grin']*smile
   dst[:,0]+=.009*np.sign(rx)*d['grin']*smile
   neck=np.clip((ry-1.425)/.092,0,1); neck=neck**2*(3-2*neck)
   dst+=(dst-np.array([0,1.465,.062]))*(neck*(d['head']-1))[:,None]
   torso=gauss((ry-1.21)/.25)*gauss(rx/.25)
   dst[:,0]+=rx*torso*(d['trunk']-1)
   dst[:,2]+=(rz+.04)*torso*(d['trunk']-1)+.09*d['belly']*gauss((ry-.99)/.18)*gauss(rx/.19)
   arm=np.clip((abs(rx)-.18)/.12,0,1)*gauss((ry-1.16)/.5)
   dst[:,0]+=(rx-np.sign(rx)*.18)*arm*(d['arm']-1)*.52
   dst[:,2]+=.035*neck*d['stoop']
   if key=='Cloth_shorts':
    waistband=np.clip((ry-.91)/.075,0,1)
    dst[:,1]+=.052*waistband
    dst[:,0]*=1+.13*waistband
    dst[:,2]+=(dst[:,2]-.01)*.22*waistband
   if idx==8:
    dst[:,1]+=.021*np.tanh(rx/.03)*neck
   if key.startswith('Hair'):
    # Receding crown and tapered side locks, fitted to the same enlarged skull.
    fringe=np.clip((1.68-ry)/.09,0,1)
    dst[:,1]-=fringe*([.085,0,.16,.012,-.025,.11,.015,.008,.068,.20][idx])
    dst[:,2]-=fringe*.025
   displacement=(dst-prev)[ids]
   # Anatomical layers must undergo exactly the same facial warp. Upstream
   # targets are authored independently for brows, eyeballs and face skin.
   # Compute this region on the final game bind mesh, after vertex remapping.
   X,Y,Z=rest.T
   neck=np.clip((Y-1.42)/.07,0,1); neck=neck**2*(3-2*neck)
   brow=gauss((abs(X)-.032)/.03)*gauss((Y-1.62)/.032)*np.clip((Z-.081)/.034,0,1)
   corner=gauss((abs(X)-.029)/.023)*gauss((Y-1.549)/.020)*np.clip((Z-.095)/.036,0,1)
   nose=gauss(X/.022)*gauss((Y-1.586)/.032)*np.clip((Z-.119)/.023,0,1)
   chin=gauss((Y-1.512)/.048)
   # Individually developed limb volume and fabric hems; weight is continuous
   # across cloth and skin so shorts remain fitted while the leg bends.
   leg=np.clip((.94-Y)/.21,0,1)*gauss((Y-.49)/.49)
   bulk=[-.11,.47,-.05,.42,-.22,.04,-.31,.20,.12,-.14][idx]
   leg_axis=.084+.031*(1-np.clip(Y/.92,0,1))
   displacement[:,0]+=(X-np.sign(X)*leg_axis)*leg*bulk
   displacement[:,2]+=(Z-.027)*leg*bulk
   abdomen=gauss((Y-1.10)/.22)*gauss(X/.22)
   displacement[:,2]+=.085*d['belly']*abdomen*np.clip((Z+.01)/.11,0,1)
   if key=='Cloth_shorts':
    hem=np.clip((.87-Y)/.2,0,1)**2
    displacement[:,1]+=hem*([-.015,-.13,.027,-.06,-.105,-.18,.046,.09,-.082,-.15][idx]+.014*np.cos(X*63+Z*25+idx))
   if idx==6 and key=='Skin':
    displacement[:,2]+=.006*gauss((Y-1.20)/.10)*gauss((abs(X)-.095)/.064)*np.cos(Y*139+abs(X)*23)
   face_delta=np.zeros_like(rest)
   face_delta[:,0]=X*(.22*jaw*chin+.11*cheek*gauss((Y-1.586)/.023))+nose*X*profile[4]*.28
   face_delta[:,0]+=(X-np.sign(X)*.032)*brow*(d['orbit']-1)+np.sign(X)*corner*d['grin']*.012
   face_delta[:,1]=(Y-1.62)*brow*(d['orbit']-1)+corner*d['grin']*.011
   face_delta[:,2]=nose*profile[4]*.018+chin*jaw*.009+brow*(d['orbit']-1)*.008
   face_delta[:,0]+=(Y-1.49)*asym*.07
   if idx==8:face_delta[:,1]+=.011*np.tanh(X/.035)
   face_delta+=(rest+face_delta-np.array([0,1.465,.062]))*(d['head']-1)
   displacement=displacement*(1-neck[:,None])+face_delta*neck[:,None]
   offsets.append(displacement)
  data=np.stack(offsets);scale=float(np.max(abs(data))) or 1
  packed=np.round(data/scale*127+128).clip(1,255).astype('uint8').reshape(-1,3)
  meta[key]={'offset':count,'count':len(rest),'scale':round(scale,8)};blocks.append(packed);count+=len(packed)
  print(key,len(rest),round(float(np.median(dist)),5))
allpos=np.concatenate(blocks);width=1024;height=(len(allpos)+width-1)//width
r=np.full((height*width,3),128,dtype='uint8');r[:len(allpos)]=allpos
Image.fromarray(r.reshape(height,width,3)).save(D/'giant-forms.png',optimize=True)
skin_dir=D.parent/'textures/factory'
meta['files']={'shared':sum((D/n).stat().st_size for n in ('titan.glb','factory-motion.glb','giant-forms.png')),'skins':[(skin_dir/f'skin-{i}.jpg').stat().st_size for i in range(len(designs))]}
(D/'giant-forms.json').write_text(json.dumps(meta,indent=2)+'\n')

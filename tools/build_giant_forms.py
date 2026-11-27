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
profiles=[(.10,-.72,.18,-.42,.46,.65,.20,.1,.33,.6),(.65,.83,.36,.85,-.32,.24,-.15,-.25,.51,.12),(.16,-.22,.88,.52,.44,.62,-.38,.32,.76,1.6),(.34,.68,1,.92,.68,-.22,-.32,-.18,.28,1.2),(.90,-.66,.08,-.55,.82,.77,.12,.48,.58,.3),(.25,-.80,.51,-.52,-.48,.81,.43,-.45,.19,2.1),(.50,.95,.12,.23,.56,-.61,.22,.35,.37,.45),(.12,-.48,.93,.63,-.36,.34,-.58,-.52,.9,1.32),(.78,.15,.74,.21,.92,.52,.13,.3,.24,.18),(.42,.58,.95,.79,-.46,.78,-.27,-.19,.64,2.0)]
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
blocks=[];meta={};count=0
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
   offsets.append((dst-prev)[ids])
  data=np.stack(offsets);scale=float(np.max(abs(data))) or 1
  packed=np.round(data/scale*127+128).clip(1,255).astype('uint8').reshape(-1,3)
  meta[key]={'offset':count,'count':len(rest),'scale':round(scale,8)};blocks.append(packed);count+=len(packed)
  print(key,len(rest),round(float(np.median(dist)),5))
allpos=np.concatenate(blocks);width=1024;height=(len(allpos)+width-1)//width
r=np.full((height*width,3),128,dtype='uint8');r[:len(allpos)]=allpos
Image.fromarray(r.reshape(height,width,3)).save(D/'giant-forms.png',optimize=True)
(D/'giant-forms.json').write_text(json.dumps(meta,indent=2)+'\n')

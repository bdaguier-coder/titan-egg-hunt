"""Bake pigmentation, close-cropped hair and age detail in anatomical space onto the CC0 UV."""
import io
import json
import struct
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/textures/factory'
SIZE=768

def bake():
    blob=(ROOT/'assets/models/titan.glb').read_bytes()
    n=struct.unpack_from('<I',blob,12)[0]
    doc=json.loads(blob[20:20+n]); binary=blob[28+n:]
    def view(i):
        v=doc['bufferViews'][i]; start=v.get('byteOffset',0)
        return binary[start:start+v['byteLength']]
    def attr(i):
        a=doc['accessors'][i];dim={'VEC2':2,'VEC3':3,'SCALAR':1}[a['type']]
        return np.frombuffer(view(a['bufferView']),{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*dim,offset=a.get('byteOffset',0)).reshape(-1,dim)
    skin=next(p for m in doc['meshes'] for p in m['primitives'] if doc['materials'][p['material']]['name']=='Skin')
    pos=attr(skin['attributes']['POSITION']);uv=attr(skin['attributes']['TEXCOORD_0'])*SIZE-.5
    coords=np.zeros((SIZE,SIZE,3));mask=np.zeros((SIZE,SIZE),bool)
    for ids in attr(skin['indices']).reshape(-1,3):
        points=uv[ids];x0,y0=np.maximum(0,np.floor(points.min(0))).astype(int)
        x1,y1=np.minimum(SIZE-1,np.ceil(points.max(0))).astype(int)
        if x1<x0 or y1<y0:continue
        u,v=(points[1:]-points[0]);den=u[0]*v[1]-u[1]*v[0]
        if abs(den)<1e-6:continue
        yy,xx=np.mgrid[y0:y1+1,x0:x1+1];x=xx-points[0,0];y=yy-points[0,1]
        a=(v[1]*x-v[0]*y)/den;b=(u[0]*y-u[1]*x)/den;on=(a>=0)&(b>=0)&(a+b<=1)
        coords[yy[on],xx[on]]=pos[ids[0]]+(pos[ids[1]]-pos[ids[0]])*a[on,None]+(pos[ids[2]]-pos[ids[0]])*b[on,None]
        mask[yy[on],xx[on]]=True
    nearest=distance_transform_edt(~mask,return_distances=False,return_indices=True)
    x,y,z=coords[tuple(nearest)].transpose(2,0,1);ax=abs(x)
    albedo=next(im for im in doc['images'] if im['name']=='skin_albedo')
    base=np.array(Image.open(io.BytesIO(view(albedo['bufferView']))).convert('RGB').resize((SIZE,SIZE),Image.Resampling.LANCZOS)).astype(float)
    bell=lambda t:np.exp(-t*t)
    front=np.clip((z-.086)/.04,0,1)
    OUT.mkdir(exist_ok=True,parents=True)
    for i,profile in enumerate(json.loads((ROOT/'factory/profiles.json').read_text())):
        rng=np.random.default_rng(9701+i);noise=rng.normal(size=x.shape); mottling=gaussian_filter(noise,3)*10
        result=base.copy()
        sockets=bell((ax-.034)/.027)*bell((y-1.61)/.013)*front
        cheek=bell((ax-.052)/.025)*bell((y-1.584)/.023)*front
        age=1 if i==4 else .18
        wrinkles=(.5+.5*np.cos((y+.002*np.cos(x*72))*850))**8*bell((y-1.655)/.016)*front
        spots=np.clip((mottling-.95)*2,0,1)*(.18+.82*cheek)
        result-=sockets[:,:,None]*[15,20,19]+cheek[:,:,None]*[1,9,8]
        result-=spots[:,:,None]*[17,23,24]+wrinkles[:,:,None]*age*[30,34,32]
        result+=(noise*2+mottling*3)[:,:,None]
        # Hairline recedes towards the temples and drops behind the ears.
        if profile.get('hair'):
            line=1.655+.019*np.minimum(ax/.06,1)-.13*np.clip((.10-z)/.12,0,1)
            line+=[.013,.045,0,-.005,.046,0,.033,-.006,.018,0][i]+.003*np.sin(x*92+z*28+i)
            density=np.clip((y-line+.002*noise)/.009,0,1)
            hair=np.array([int(profile['hair'][a:a+2],16) for a in (1,3,5)])+30
            coverage=density*(.63 if i in (1,4,6) else .92)
            result=result*(1-coverage[:,:,None])+coverage[:,:,None]*(hair+noise[:,:,None]*11)
        beard=front*np.clip((1.558-y)/.035,0,1)*np.clip((y-1.465)/.046,0,1)*np.clip((ax+.008)/.05,0,1)
        result-=beard[:,:,None]*(.4+.6*np.clip(noise,0,2))[:,:,None]*[14,10,7]
        Image.fromarray(np.uint8(result.clip(0,255))).save(OUT/f'skin-{i}.jpg',quality=84,optimize=True)
if __name__=='__main__':bake()

"""Read glTF binary accessors including sparse morph targets."""
import json
import struct
from pathlib import Path
import numpy as np

class GLB:
 def __init__(self,path):
  blob=Path(path).read_bytes();n=struct.unpack_from('<I',blob,12)[0]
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

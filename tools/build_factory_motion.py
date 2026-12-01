"""Retarget the CC0 KayKit medium rig into a standalone, rotation-compressed glTF bank."""
import argparse
import json
import struct
import tempfile
import subprocess
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R, Slerp

ROOT = Path(__file__).resolve().parents[1]
REV = 'd188ebf93ceb3c4b95ba9bc6b1856cd1fd34915d'
GROUPS = 'General MovementBasic MovementAdvanced Simulation Special CombatMelee Tools'.split()
MAP = {'pelvis':'hips','spine_01':'spine','spine_03':'chest','head':'head'}
for side in 'lr':
    for dest, src in [('upperarm','upperarm'),('lowerarm','lowerarm'),('hand','hand'),
                      ('thigh','upperleg'),('calf','lowerleg'),('foot','foot'),('ball','toes')]:
        MAP[f'{dest}_{side}'] = f'{src}.{side}'

class Rig:
    def __init__(self, path):
        data = path.read_bytes()
        length = struct.unpack_from('<I', data, 12)[0]
        self.doc = json.loads(data[20:20+length])
        self.buffer = data[28+length:]
        self.nodes = self.doc['nodes']
        self.ids = {n['name']:i for i,n in enumerate(self.nodes)}
        self.parents = {child:i for i,n in enumerate(self.nodes) for child in n.get('children',[])}
        self.order = []
        def visit(i):
            self.order.append(i)
            for child in self.nodes[i].get('children',[]): visit(child)
        for i in range(len(self.nodes)):
            if i not in self.parents: visit(i)
        self.local = [R.from_quat(n.get('rotation',[0,0,0,1])) for n in self.nodes]
        self.rest = self.world(self.local)
    def world(self, local):
        result = {}
        for i in self.order:
            p = self.parents.get(i)
            result[i] = result[p]*local[i] if p is not None else local[i]
        return result
    def read(self, i):
        a = self.doc['accessors'][i]
        v = self.doc['bufferViews'][a['bufferView']]
        k = {'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
        return np.frombuffer(self.buffer,'<f4',a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)

def pack(header, binary):
    header = json.dumps(header,separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    binary += bytes(-len(binary)%4)
    return struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(binary),len(header),0x4e4f534a)+header+struct.pack('<II',len(binary),0x004e4942)+binary

def build(source,cmu=None):
    target=Rig(ROOT/'assets/models/titan.glb')
    nodes=[{k:v for k,v in n.items() if k in ('name','rotation','translation','children','scale')} for n in target.nodes]
    doc={'asset':{'version':'2.0','generator':'Titan Factory'},'buffers':[{}],'bufferViews':[],'accessors':[],
         'nodes':nodes,'scenes':[{'nodes':[target.ids['Armature']]}],'scene':0,'animations':[]}
    binary=bytearray()
    def accessor(data,kind,normalized=False):
        binary.extend(bytes(-len(binary)%4))
        v={'buffer':0,'byteOffset':len(binary),'byteLength':data.nbytes}
        binary.extend(data.tobytes())
        a={'bufferView':len(doc['bufferViews']),'componentType':5122 if normalized else 5126,'count':len(data),'type':kind}
        if normalized:a['normalized']=True
        if kind=='SCALAR':a.update(min=[float(data.min())],max=[float(data.max())])
        doc['bufferViews'].append(v);doc['accessors'].append(a)
        return len(doc['accessors'])-1
    for group in GROUPS:
        rig=Rig(source/f'Rig_Medium_{group}.glb')
        for action in rig.doc['animations']:
            name=action['name']
            if name=='T-Pose' or 'HoldingBow' in name or 'HoldingRifle' in name or 'EXPERIMENTAL' in name:continue
            if group=='Tools' and name not in ('Holding_A','Hammer','Hammering','Digging','Sawing'):continue
            if group=='CombatMelee' and not ('Unarmed' in name or 'Block' in name):continue
            channels={}
            for c in action['channels']:
                s=action['samplers'][c['sampler']]
                channels[c['target']['node'],c['target']['path']]=(rig.read(s['input']).ravel(),rig.read(s['output']))
            duration=max(ts[-1] for ts,_ in channels.values())
            if duration<.12:continue
            times=np.linspace(0,duration,max(3,round(duration*16)+1)).astype('<f4')
            local=list(rig.local)
            for (i,key),(ts,values) in channels.items():
                if key=='rotation':
                    local[i]=Slerp(ts,R.from_quat(values))(np.clip(times,ts[0],ts[-1])) if len(ts)>1 else R.from_quat(values[0])
            world=rig.world(local); posed={}; samplers=[];tracks=[]
            clock=accessor(times,'SCALAR')
            def track(i,path,data,kind,quant=False):
                tracks.append({'sampler':len(samplers),'target':{'node':i,'path':path}})
                samplers.append({'input':clock,'output':accessor(data,kind,quant)})
            for i in target.order:
                node=nodes[i];parent=posed.get(target.parents.get(i),R.identity());n=node['name']
                if n not in MAP:
                    posed[i]=parent*target.local[i];continue
                j=rig.ids[MAP[n]]
                # Match source limb axes to target local Y (long bone direction).
                # Rest orientations differ: target arms hang diagonally in bind pose.
                correction=rig.rest[j].inv()*target.rest[i]
                if n.startswith(('upperarm','lowerarm','hand','thigh','calf')):
                    axis=correction.apply([0,1,0])
                    cross=np.cross(axis,[0,1,0]);length=np.linalg.norm(cross)
                    if length>1e-6:correction=R.from_rotvec(cross/length*np.arctan2(length,axis[1]))*correction
                posed[i]=world[j]*correction
                quat=(parent.inv()*posed[i]).as_quat()
                if quat.ndim==1:quat=np.tile(quat,(len(times),1))
                for k in range(1,len(quat)):
                    if np.dot(quat[k-1],quat[k])<0:quat[k]*=-1
                track(i,'rotation',np.rint(quat*32767).astype('<i2'),'VEC4',True)
                if n=='pelvis':
                    # Target Root is rotated: convert global vertical displacement into its frame.
                    trans=np.zeros((len(times),3))
                    for srcid in [j,rig.ids['root']]:
                        stream=channels.get((srcid,'translation'))
                        if stream:
                            ts,vs=stream;trans[:,1]+=np.interp(times,ts,vs[:,1])-rig.nodes[srcid].get('translation',[0,0,0])[1]
                    trans=target.rest[target.parents[i]].inv().apply(trans)*1.8+np.array(node['translation'])
                    track(i,'translation',trans.astype('<f4'),'VEC3')
            doc['animations'].append({'name':name,'channels':tracks,'samplers':samplers})
    from factory_mocap import motions
    for name,times,tracks,velocity in motions(target,cmu):
        clock=accessor(times,'SCALAR');samplers=[];channels=[]
        for i,path,data,kind,normalized in tracks:
            channels.append({'sampler':len(samplers),'target':{'node':i,'path':path}})
            samplers.append({'input':clock,'output':accessor(data,kind,normalized)})
        doc['animations'].append({'name':name,'samplers':samplers,'channels':channels,'extras':{'heightsPerSecond':velocity}})
        print(name,round(velocity,3),'heights/s')
    doc['buffers'][0]['byteLength']=len(binary)
    out=ROOT/'assets/models/factory-motion.glb'
    out.write_bytes(pack(doc,binary))
    print(len(doc['animations']),'clips;',out.stat().st_size,'bytes')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path);p.add_argument('--cmu',type=Path);args=p.parse_args()
    if args.source:build(args.source,args.cmu)
    else:
        with tempfile.TemporaryDirectory() as d:
            subprocess.run(['git','clone','--filter=blob:none','--no-checkout','https://github.com/NoLimitNexus/game-models',d],check=True)
            subprocess.run(['git','-C',d,'checkout',REV,'--','library/animations'],check=True)
            build(Path(d)/'library/animations',args.cmu)

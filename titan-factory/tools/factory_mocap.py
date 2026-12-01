"""Read the CMU BVH conversion, choose one measured stride, retarget into the game rig."""
import re
import io
import urllib.request
from pathlib import Path
import numpy as np
from scipy.signal import find_peaks
from scipy.spatial.transform import Rotation as R

REV='09a07f54f3bbb58797325f009282d0b2048a2871'
TAKES={'07_01':'CMU_Walk','07_02':'CMU_Stride','09_01':'CMU_Run'}

def bvh(text):
    hierarchy,motion=text.split('MOTION')
    data=np.loadtxt(io.StringIO(motion.split('Frame Time:')[1].split('\n',1)[1]))
    stack=[];current=None;offset={};rotation={};position={};parents={};cursor=0
    for line in hierarchy.splitlines():
        words=line.split()
        if not words:continue
        if words[0] in ('ROOT','JOINT','End'):
            current=words[1] if words[0]!='End' else None
            if current:parents[current]=stack[-1] if stack else None
        elif words[0]=='{':stack.append(current)
        elif words[0]=='}':stack.pop()
        elif words[0]=='OFFSET' and stack[-1]:offset[stack[-1]]=np.array(words[1:],float)
        elif words[0]=='CHANNELS':
            name=stack[-1];count=int(words[1]);channels=words[2:]
            angles=[i for i,c in enumerate(channels) if c.endswith('rotation')]
            order=''.join(channels[i][0] for i in angles)
            local=R.from_euler(order,data[:,np.array(angles)+cursor],degrees=True)
            parent=parents[name]
            rotation[name]=rotation[parent]*local if parent else local
            position[name]=position[parent]+rotation[parent].apply(offset[name]) if parent else data[:,:3]
            cursor+=count
    return rotation,position,float(re.search(r'Frame Time:\s*([.\d]+)',motion)[1])

def motions(target,source=None):
    mapping={'pelvis':'Hips','spine_01':'LowerBack','spine_02':'Spine','spine_03':'Spine1','neck_01':'Neck1','head':'Head'}
    for letter,side in [('l','Left'),('r','Right')]:
        for dst,src in [('clavicle','Shoulder'),('upperarm','Arm'),('lowerarm','ForeArm'),('hand','Hand'),('thigh','UpLeg'),('calf','Leg'),('foot','Foot'),('ball','ToeBase')]:
            mapping[dst+'_'+letter]=side+src
    for take,name in TAKES.items():
        path='data/'+take[:2].zfill(3)+'/'+take+'.bvh'
        if source:text=(Path(source)/path).read_text()
        else:
            url=f'https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/{REV}/{path}'
            with urllib.request.urlopen(url,timeout=60) as response:text=response.read().decode()
        rot,pos,step=bvh(text);hip=pos['Hips']
        delta=hip[-1]-hip[1];heading=R.from_euler('y',-np.arctan2(delta[0],delta[2]))
        swing=heading.apply(pos['LeftFoot']-hip)[:,2]
        peaks=find_peaks(swing[1:],distance=int(.49/step),prominence=2)[0]+1
        if len(peaks)<2:peaks=find_peaks(-swing[1:],distance=int(.49/step),prominence=2)[0]+1
        begin,end=peaks[:2];frames=np.rint(np.linspace(begin,end,round((end-begin)*step*30)+1)).astype(int)
        times=((frames-begin)*step).astype('<f4');posed={};tracks=[]
        meters=.875/(hip[0,1]-pos['LeftFoot'][0,1]);velocity=np.linalg.norm((hip[end]-hip[begin])[[0,2]])*meters/times[-1]
        for i in target.order:
            node=target.nodes[i];n=node['name'];parent=posed.get(target.parents.get(i),R.identity())
            if n not in mapping:posed[i]=parent*target.local[i];continue
            src=mapping[n]
            desired=heading*rot[src][frames]*rot[src][0].inv()*target.rest[i]
            # In frame zero the actor has horizontal arms. Our bind pose is A-shaped.
            # Match directions in that calibrated pose before applying the recorded rotation.
            child={'upperarm':'ForeArm','lowerarm':'Hand','hand':'HandIndex1','thigh':'Leg','calf':'Foot'}.get(n.split('_')[0])
            if child:
                side='Left' if n.endswith('_l') else 'Right'
                direction=pos[side+child][0]-pos[src][0];direction/=np.linalg.norm(direction)
                aim=target.rest[i].apply([0,1,0]);cross=np.cross(aim,direction);m=np.linalg.norm(cross)
                align=R.from_rotvec(cross/max(m,1e-8)*np.arctan2(m,np.dot(aim,direction)))
                desired=heading*rot[src][frames]*rot[src][0].inv()*align*target.rest[i]
            posed[i]=desired
            qs=(parent.inv()*desired).as_quat()
            # Close the seam over the final three samples using shortest-arc corrections.
            correction=R.from_quat(qs[-1]).inv()*R.from_quat(qs[0])
            for j in range(3):qs[-3+j]=(R.from_quat(qs[-3+j])*R.from_rotvec(correction.as_rotvec()*(j+1)/3)).as_quat()
            for j in range(1,len(qs)):
                if np.dot(qs[j-1],qs[j])<0:qs[j]*=-1
            tracks.append((i,'rotation',np.rint(qs*32767).astype('<i2'),'VEC4',True))
            if n=='pelvis':
                shift=heading.apply(hip[frames]-hip[begin])*meters
                shift[:,2]=0;shift[:,0]-=np.linspace(0,shift[-1,0],len(shift));shift[:,1]-=np.linspace(0,shift[-1,1],len(shift))
                positions=target.rest[target.parents[i]].inv().apply(shift)+node['translation']
                tracks.append((i,'translation',positions.astype('<f4'),'VEC3',False))
        yield name,times,tracks,float(velocity/1.74)

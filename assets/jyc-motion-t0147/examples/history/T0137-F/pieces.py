from frames import *
from collections import defaultdict
import numpy as np
def read(name):
    root=src[name]/'rig'
    model=json.loads((root/f'jyc-{name}.json').read_bytes())
    records=[]
    for key,v in model['views'].items():
        page=Image.open(root/v['file']).convert('RGBA')
        if name=='run':
            parts=[(k,[[t['u'],t['v'],t['w'],t['h'],t['x'],t['y']]]) for k,t in v['parts'].items()]
        else: parts=[(p['id'],p['rects']) for p in v['pieces']]
        for k,rects in parts:
            x=min(t[4] for t in rects);y=min(t[5] for t in rects)
            w=max(t[4]+t[2] for t in rects)-x;h=max(t[5]+t[3] for t in rects)-y
            im=Image.new('RGBA',(w,h))
            for u,b,c,d,i,j in rects: im.paste(page.crop((u,b,u+c,b+d)),(i-x,j-y))
            box=im.getbbox()
            if not box: box=(0,0,1,1)
            im=im.crop(box); x+=box[0];y+=box[1]
            records.append((key,k,im,x,y,rects))
    return model,records
def signature(im):return hashlib.sha256(str(im.size).encode()+im.tobytes()).hexdigest()
def stats(action):
    model,records=read(action)
    groups=defaultdict(list);exact={};similar=[]
    for key,k,im,x,y,rects in records:
        sig=signature(im)
        if sig in exact:print('identical',k,key,exact[sig])
        exact[sig]=(key,k)
        t=np.asarray(im.resize((40,40),Image.Resampling.LANCZOS).convert('RGBa')).astype('float32')
        for prev,m,size in groups[k]:
            if any(abs(a-b)>.15*max(a,b) for a,b in zip(im.size,size)):continue
            score=1-np.abs(t-m).sum()/max(1,np.maximum(t,m).sum())
            if score>=.95:similar.append([round(float(score),6),k,prev,key])
        groups[k].append((key,t,im.size))
    print(action,len(records),len(exact),len(similar), sorted(similar,reverse=True)[:8])
    Path(action).mkdir(exist_ok=True)
    Path(action+'/pairs.json').write_text(json.dumps(sorted(similar,reverse=True)))
if __name__=='__main__':
    for a in src:stats(a)


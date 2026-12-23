"""jyc/2 per-exposure discrete attachment kit. All parts in original camera coordinates."""
import cv2 as cv,numpy as np
from pathlib import Path as P
import json,sys,hashlib,os,math,shutil
from concurrent.futures import ThreadPoolExecutor
from isolate import pose,settle,settled_pose,poly,dil,H,W
from clean import prepare_plate,save,load,blur,u8,ramp
import rim,subprocess
from armory import weapons,track,drape
import palm,planes
cv.setNumThreads(1)
CH=[['root','chest','neck','eyes','hairline'],['hairline','hornA','hornB'],['neck','strand','curl','tail'],
    ['chest','fur','flow','cape'],['root','panel','hem']]
for side in 'AB':
    CH.extend([['root','hip'+side,'knee'+side,'ankle'+side,'heel'+side,'toe'+side],['chest','shoulder'+side,'elbow'+side,'wrist'+side,'palm'+side]])
PARENTS={'root':None}
for chain in CH:
    for u,v in zip(chain,chain[1:]):PARENTS[v]=u
PARENTS['hornB']='hairline'
for side in 'AB':PARENTS['axis'+side]='palm'+side
def sn(a):return np.rint(a).astype(int)
def bet(a,b,k):return sn(a*(1-k)+b*k)
def approach(a,b,d):return sn(a+(b-a)*(d/max(1.,np.linalg.norm(b-a))))
def parentLocal(v):return {k:[int(x) for x in (v[k] if p is None else v[k]-v[p])] for k,p in PARENTS.items()}
def measure(i,old,rgba,gear):
    g,t,b,e,k,o=settled_pose(i)
    z=old[i];hand=z['e']['channel']
    g=palm.center(i)
    assert hand==palm.channel(i)
    obs={n:sn(x) for n,x in z['b'].items()}
    turn=(22<=i<=34 or 45<=i<=56 or 69<=i<=80)
    dark=rgba[:,:,3]>128
    points=dict(root=k,chest=bet(e,k,.62),neck=e+[-15,63],eyes=e,hairline=e+[-12,-113],
      hornA=e+[-90,-184],hornB=e+[25,-180])
    if i<10 or i>=82:points['hornB']=e+[32,-171];points['hornA']=e+[-97,-171]
    if turn:points['hornA']=e+[-95,-164];points['hornB']=e+[14,-167]
    points['strand']=e+[-144,33]
    yv,xv=np.where(dark[277:532,:365])
    l=int(np.percentile(xv,3)) if len(xv) else 186
    points['curl']=sn([(l+points['strand'][0])*.52,e[1]+48])
    points['tail']=sn([l+12,np.median(yv[xv<=l+28])+277 if len(xv) else 425])
    points['fur']=e+[-113,74]
    yv,xv=np.where(dark[490:741,:382]);l=int(np.percentile(xv,4)) if len(xv) else 182
    points['cape']=sn([l+7,np.median(yv[xv<=l+30])+490 if len(xv) else 611])
    points['flow']=bet(points['cape'],points['fur'],.55)
    points['panel']=k+[-19 if turn else -7,82]
    points['hem']=k+[-67 if turn else -12,157]
    hidden=[]
    for s in 'AB':
        q=g if s==hand else o
        if s=='B' and turn and i not in (22,33,34,45,56):hidden+=['shoulderB','elbowB','wristB','palmB']
        points['palm'+s]=q
        # Original video landmarks are guides. New grip marks take precedence.
        sh=obs['shoulder'+s];el=obs['elbow'+s]
        if s=='A' and turn:
            sh=e+[-48,69];el=bet(sh,q,.55)+[1,8]
        elif s=='B' and s==hand:
            sh=e+[56,86];el=bet(sh,g,.55)+[7,0]
        else:
            el=sn(el+(q-obs['palm'+s])*.45);sh=sn(sh+(e-obs['eye']-[30,0])*.23)
        if i in (19,20,38,39,40,41) and s=='A':
            sh=k+[-76,-132];el=q+[25,68]
        if i in (10,11,12,13,14,15,16,17,18) and s=='B':
            sh=k+[97,-104];el=q+[-13,-55]
        if i in (42,43,44) and s=='A':el=q+[0,59]
        if np.linalg.norm(el-q)<38:el=approach(q,el,43)
        if np.linalg.norm(el-sh)<9:sh=sh+[0,-24]
        points['shoulder'+s]=sh
        points['elbow'+s]=el
        points['wrist'+s]=palm.wrist(i) if s==hand else approach(q,el,18)
        d=gear['theta']
        points['axis'+s]=q+np.array([math.cos(d),math.sin(d)])*128 if s==hand else q+[0,-128]
        hip=k+([-56,22] if s=='A' else [33,25])
        points['hip'+s]=hip;points['knee'+s]=obs['knee'+s]
        cx=int(obs['ankle'+s][0]);u=cx-42;v=cx+62
        y1,x1=np.where((rgba[710:779,u:v,3]>182))
        ybase=int(np.max(y1)+710) if len(y1) else 764
        line=x1[y1>=ybase-715]+u
        left=int(np.percentile(line,4)) if len(line) else cx-17
        right=int(np.percentile(line,96)) if len(line) else cx+17
        points['ankle'+s]=np.array([cx,ybase-40])
        points['toe'+s]=np.array([max(right,left+15),ybase])
        points['heel'+s]=np.array([left,ybase])
    assert set(points)==set(PARENTS)
    return points,hidden

def partition(i,rgba,fore,p,hidden,channel):
    # Order defines ownership of visible pixels. The weapon is a separate, unbaked attachment.
    active=rgba[:,:,3]>0
    ids=np.zeros((H,W),np.uint8)
    parts=[]
    def piece(name,a,b,shape,kind='hard',links=()):
        assert np.linalg.norm(p[a]-p[b])>=1,(i,name)
        idx=len(parts)+1
        parts.append(dict(id=name,kind=kind,**{'from':a,'to':b},links=list(links)))
        if isinstance(shape,np.ndarray) and shape.shape==ids.shape:ids[shape!=0]=idx
        else:poly(ids,shape,idx)
    def stroke(u,v,width):
        a=np.zeros((H,W),np.uint8)
        cv.line(a,tuple(p[u]),tuple(p[v]),255,width)
        return a
    root=p['root'];x,y=root
    ex,ey=p['eyes'];sh=p['shoulderA']
    piece('cuirass','root','chest',[0,0,W,0,W,H,0,H])
    piece('mantle','chest','fur',[0,0,x-89,0,x-55,y-80,x-105,y+33,x-96,804,0,804],'cloth')
    piece('lining','fur','flow',[0,393,x-152,y-73,x-100,551,x-105,789,0,789],'cloth')
    sx,sy=p['flow']
    piece('cape','flow','cape',[0,sy-51,sx,sy-78,sx+13,sy+63,sx-27,805,0,805],'cloth')
    piece('drape','chest','root',[x+116,y-140,970,y-133,992,798,x+152,761,x+118,y+113],'cloth')
    piece('locks','neck','strand',[0,30,ex-74,42,ex-52,ey+24,ex-107,ey+38,ex-240,ey+147,0,ey+157],'cloth')
    cx,cy=p['curl']
    piece('strands','strand','curl',[0,112,ex-175,124,ex-165,ey+49,ex-211,ey+110,cx,ey+156,0,ey+148],'cloth')
    piece('hairEnd','curl','tail',[0,188,cx-60,188,cx+12,cy+14,cx-6,cy+115,0,cy+116],'cloth')
    # Legs, greaves, articulated boots, split tabard.
    for s in 'AB':
        knee=p['knee'+s];foot=p['ankle'+s]
        piece('thigh'+s,'hip'+s,'knee'+s,stroke('hip'+s,'knee'+s,89))
        piece('shin'+s,'knee'+s,'ankle'+s,stroke('knee'+s,'ankle'+s,77))
        fx,fy=foot
        piece('boot'+s,'ankle'+s,'heel'+s,[fx-46,fy,fx+41,fy-5,fx+88,fy+56,fx-55,fy+56])
    piece('tassets','root','panel',[x-114,y+3,x+82,y,x+92,y+62,x+10,y+99,x-95,y+74,x-184,y+103,x-187,y+40],'hard')
    piece('skirt','panel','hem',[x-47,y+41,x+26,y+39,x+49,y+170,x-83,y+204,x-74,y+136],'cloth')
    piece('belt','root','chest',[x-78,y-21,x+55,y-31,x+55,y+10,x,y+39,x-76,y+9])
    for s in ('B','A'):
        if 'palm'+s in hidden:continue
        piece('arm'+s,'shoulder'+s,'elbow'+s,stroke('shoulder'+s,'elbow'+s,59))
        piece('pauldron'+s,'chest','shoulder'+s,stroke('shoulder'+s,'shoulder'+s,95))
        if s!=channel:
            piece('bracer'+s,'elbow'+s,'wrist'+s,stroke('elbow'+s,'wrist'+s,48))
            piece('hand'+s,'wrist'+s,'palm'+s,stroke('palm'+s,'palm'+s,45),'joint')
    piece('neck','chest','neck',[ex-59,ey+36,ex+33,ey+29,ex+26,ey+90,ex-46,ey+104],'joint')
    piece('head','neck','eyes',[ex-154,ey-116,ex-112,ey-175,ex+52,ey-176,ex+145,ey-56,ex+138,ey+22,ex+44,ey+54,ex-19,ey+68,ex-105,ey+42,ex-154,ey-8])
    piece('bangs','eyes','hairline',[ex-162,ey-98,ex-94,ey-174,ex+63,ey-180,ex+114,ey-84,ex+82,ey-37,ex+19,ey-87,ex-98,ey-61])
    piece('hornA','hairline','hornA',[ex-191,0,ex-20,0,ex-14,ey-159,ex-54,ey-85,ex-164,ey-100])
    piece('hornB','hairline','hornB',[ex-19,0,ex+137,0,ex+140,ey-125,ex+38,ey-90,ex-8,ey-159])
    # Last three layers are exposed to the gear compositor at the real fingers.
    s=channel
    thrust=(23<=i<=33 or 46<=i<=55 or 70<=i<=80)
    # A reach on a diagonal exposes the far contour of the bracer. Bind the antialiased
    # rim and fist to the moving assembly, including pixels outside the arm centreline.
    piece('gauntlet','elbow'+s,'wrist'+s,stroke('elbow'+s,'wrist'+s,67 if thrust else 49))
    piece('gripCuff','wrist'+s,'palm'+s,stroke('wrist'+s,'palm'+s,53 if thrust else 35),'joint')
    piece('knuckles','wrist'+s,'palm'+s,fore,'joint')
    ids[~active]=0
    assert not np.any(active&(ids==0))
    # Tiny opaque underlaps at physically adjoining joints. Measured on reassembly.
    joints=[];layers=[];over={}
    for a,b,key in [('cuirass','neck','chest'),('neck','head','neck'),('head','bangs','eyes'),
            ('arm'+s,'gauntlet','elbow'+s),('gauntlet','gripCuff','wrist'+s),('gripCuff','knuckles','palm'+s),
            ('thighA','shinA','kneeA'),('thighB','shinB','kneeB'),('shinA','bootA','ankleA'),('shinB','bootB','ankleB')]:
        x0,y0=p[key]
        if rgba[y0,x0,3]!=255:continue
        # Restrict overlap to a few pixels within the corresponding anatomical joint.
        for h in (a,b):over.setdefault(h,[]).append((int(x0),int(y0)))
        joints.append([key,a,b])
    # Let the pauldron continue behind the rotating upper arm at the shoulder seam.
    # Coverage is confined to opaque neighbours. Every shared pixel is the same source colour.
    owner={part['id']:j+1 for j,part in enumerate(parts)}
    joint='shoulder'+s
    moving=[owner['arm'+s],owner['gauntlet'],owner['gripCuff'],owner['knuckles']]
    if thrust:
        border=(rgba[:,:,3]>0)&(rgba[:,:,3]<255)&(dil(np.uint8(np.isin(ids,moving)),9)>0)
        extra=border&(~np.isin(ids,moving))&(stroke('elbow'+s,'palm'+s,90)>0)
        ids[extra]=owner['gauntlet']
    under=np.isin(ids,moving[:2])&(rgba[:,:,3]==255)&(stroke(joint,joint,195)>0)
    upper=np.isin(ids,[owner['pauldron'+s],owner['neck'],owner['cuirass']])
    under&=dil(np.uint8(upper),18)!=0
    totals=0
    shield=planes.exposure(i,fore)
    contacts={}
    for k,part in enumerate(parts):
        mask=(ids==k+1)
        cnt=int(np.count_nonzero(mask))
        if not cnt:continue
        part.pop('links')
        part['count']=cnt
        totals+=cnt
        if part['id']=='pauldron'+s:mask|=under
        for x0,y0 in over.get(part['id'],[]):
            cut=np.s_[y0-2:y0+3,x0-2:x0+3];mask[cut]|=(rgba[cut][:,:,3]==255)
        # Split actual material at the measured depth contour. Each portion keeps the
        # original bone pair, so edges travel with the sleeve, mantle or armour on edit.
        facing=mask&shield
        behind=mask&(~shield)
        name=part['id']
        front_count=int(np.count_nonzero(facing&(ids==k+1)))
        passes=[(False,behind,cnt-front_count),(True,facing,front_count)]
        passes.sort(key=lambda item:-item[2])
        for j,(near,visible,amount) in enumerate(passes):
            mx,my,mw,mh=cv.boundingRect(np.uint8(visible))
            if mw==0 or mh==0:continue
            submask=visible[my:my+mh,mx:mx+mw]
            tile=rgba[my:my+mh,mx:mx+mw].copy()
            tile[~submask]=0
            ident=name if j==0 else name+'__'+('near' if near else 'far')
            contacts[(name,near)]=ident
            layers.append((dict(part,id=ident,count=amount,shield=near),tile,mx,my))
    assert totals==np.count_nonzero(active)
    names={q[0]['id'] for q in layers}
    assert {'knuckles','gripCuff','gauntlet','head','cuirass'}<=names
    linked=[]
    for key,u,v in joints:
        side=bool(shield[p[key][1],p[key][0]])
        if (u,side) in contacts and (v,side) in contacts:
            linked.append([key,contacts[(u,side)],contacts[(v,side)]])
    assert layers[-1][0]['id']=='knuckles'
    return layers,linked

def atlas(layers):
    # Split sparse blocks into strips and shelf pack. Disjoint ownership, no duplicate frame plate.
    boxes=[]
    for part,tile,x,y in layers:
        part['rects']=[]
        for v in range(0,len(tile),104):
            crop=tile[v:v+104]
            u,r,w,h=cv.boundingRect(crop[:,:,3])
            if w*h:
                boxes.append((part,crop[r:r+h,u:u+w],x+u,y+v+r))
    out=np.zeros((2048,1024,4),np.uint8)
    shelves=[]
    for part,tile,x,y in sorted(boxes,key=lambda z:(-len(z[1]),-z[1].shape[1])):
        h,w=tile.shape[:2]
        fit=[q for q in shelves if q[2]+w+2<=1024 and q[1]>=h]
        if fit:s=min(fit,key=lambda q:(q[1]-h,1024-q[2]-w))
        else:s=[shelves[-1][0]+shelves[-1][1]+4 if shelves else 2,h,2];shelves.append(s)
        v,_,u=s
        assert v+h<2047 and u+w<1023
        out[v:v+h,u:u+w]=tile
        part['rects'].append([u,v,w,h,x,y])
        s[2]+=w+4
    return out[:shelves[-1][0]+shelves[-1][1]+2]

def recover(i,d,plate):
    return rim.take(d,i,plate),None
def build_view(i,rgba,old,tracks,raw,target,out):
    fore,tiles,info=palm.surfaces(i,raw,rgba)
    z=old[i];channel=z['e']['channel']
    points,hidden=measure(i,old,rgba,tracks[i])
    layers,joints=partition(i,rgba,fore,points,hidden,channel)
    a,handSurface=palm.append_cells(atlas(layers),tiles,info)
    name='atlas/F%02d.webp'%i
    save(target/name,a)
    save(out/'qc'/('F%02d.png'%i),rgba)
    view={'file':name,'grasp':handSurface,'width':a.shape[1],'height':a.shape[0],'pieces':[p[0] for p in layers],'joints':joints,'hidden':hidden,'points':{k:v.tolist() for k,v in points.items()}}
    timeline={'key':i,'local':parentLocal(points),'hand':channel,'hit':z['e']['hit'],'hold':True}
    # Axis vectors retain their true angles.
    for side in 'AB':timeline['local']['axis'+side]=(points['axis'+side]-points['palm'+side]).tolist()
    return view,timeline

def assemble(inputdir,out,folder,halberd,matte):
    raw=np.memmap(inputdir/'input/source.rgba',dtype=np.uint8,mode='r',shape=(97,H,W,4))
    old=json.loads((out/'old.json').read_text('utf8'))
    target=out/'rig'
    spec=weapons(folder,halberd,target/'gear')
    (target/'light').mkdir(exist_ok=True)
    for img in sorted((folder/'light').glob('*.png')):
        shutil.copyfile(img,target/'light'/img.name)
        spec[img.stem]='light/'+img.name
    assert len(spec)==19
    tracks=[track(i,old) for i in range(96)]
    drape(tracks)
    model={'id':'dragonfilm','title':'龙铠 · 挥击','subtitle':'同一套骨骼与身体贴图 · 可随时切换装备','fps':24,'frames':96,'bounds':[-128,-158,1240,868],
      'keys':list(range(96)),'events':[10,24,46,58,70,82],'chains':CH,'parent':PARENTS,'ground':[['heelA','toeA'],['heelB','toeB']],
      'timeline':[],'views':{},'equipment':{'files':spec,'order':['halberd','sword','bare'],'tracks':tracks}}
    d=out/'matte';d.mkdir()
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(lambda i:prepare_plate(i,raw,d),range(96)))
    subprocess.run(['node',str(matte),str(inputdir/'input/source.rgba'),str(d)],check=True)
    plate=rim.field(d)
    with ThreadPoolExecutor(4) as pool:
        frames=list(pool.map(lambda i:recover(i,d,plate),range(96)))
    import locks,returnpose
    locks.finish(frames,d,plate)
    returnpose.recover(frames)
    def build(i):return build_view(i,frames[i][0],old,tracks,raw,target,out)
    with ThreadPoolExecutor(5) as pool:
        for i,(view,timeline) in enumerate(pool.map(build,range(96))):
            model['views'][str(i)]=view;model['timeline'].append(timeline)
    (target/'dragonfilm.json').write_text(json.dumps(model,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print('film rig',len(model['views']),sum(len(v['pieces']) for v in model['views'].values()),flush=True)
if __name__=='__main__':
    assemble(*map(P,sys.argv[1:]))

"""Attachable painted halberd and T-0137-E sword. No character pixels in these slots."""
from pathlib import Path as P
import json,math
import cv2 as cv
import numpy as np
from PIL import Image
from isolate import settled_pose,settle,poly
from clean import load,save,u8
from palm import angle,center
from planes import range_name,reach
def premul(x):
    y=x.astype(np.float32)
    y[:,:,:3]*=y[:,:,3:]/255.
    return y
def straight(x):
    x[:,:,:3]*=255/np.maximum(1,x[:,:,3:])
    return u8(x)

def sword_rim(data):
    # T0137 is an already cut, premultiplied-source weapon. Resolve olive
    # pixels around the blackened bronze guard from its OWN opaque interior.
    x=data.astype(np.float32)
    r,g,b,a=cv.split(x)
    edge=np.float32(cv.erode(a,np.ones((5,5),np.uint8))<250)
    stable=np.float32((a>=224)&(g<=r-3))
    near=cv.GaussianBlur(np.dstack((x[:,:,:3]*stable[:,:,None],stable)),(0,0),1.78)
    color=near[:,:,:3]/np.maximum(.001,near[:,:,3:])
    leak=np.clip((g-r+19)/17,0,1)*edge*np.clip(near[:,:,3]/.08,0,1)
    x[:,:,:3]+=(color-x[:,:,:3])*leak[:,:,None]
    x[:,:,1]=np.minimum(x[:,:,1],.77*x[:,:,0]+.23*x[:,:,2])
    x[:,:,1]=np.minimum(x[:,:,1],np.maximum(x[:,:,0],x[:,:,2]))
    em=np.float32(premul(x))
    soft=cv.GaussianBlur(em,(0,0),.79)
    t=(edge*.92)[:,:,None]
    cleaned=straight(em*(1-t)+soft*t)
    cleaned[cleaned[:,:,3]<3]=0
    return cleaned

def cut_sword(folder,m,f):
    v=m['views'][str(f)]
    g,t=[np.float32(v['points'][k]) for k in ('grip','tip')]
    a=(t-g)/np.linalg.norm(t-g)
    photo=Image.open(folder/v['file'])
    plate=Image.new('RGBA',(1350,1080))
    for q in v['pieces']:
        if not q['id'].startswith(('blade_','edge_','handle_','guard_')):continue
        for u,y,w,h,x1,y1 in q['rects']:plate.alpha_composite(photo.crop((u,y,u+w,y+h)),(x1+70,y1+140))
    # Project original region axes once into a horizontal socket-space strip.
    M=np.float32([[a[0],a[1]],[-a[1],a[0]]])
    M=np.c_[M,np.array([75,85])-M@(g+[70,140])]
    return straight(cv.warpAffine(premul(np.array(plate)),M,(508,170),flags=cv.INTER_CUBIC)),float(np.linalg.norm(t-g))
def weapons(folder,halberd,dest):
    source=json.loads((folder/'jyc-attack.json').read_text('utf8'))
    h=load(halberd)
    assert h.shape==(724,2172,4)
    spec={}
    def tile(name,im):
        if name in ('ji','knot','silk'):
            # Low-pass in premultiplied colour before minifying the illustrated asset.
            a=im.astype(np.float32)
            a[:,:,:3]*=a[:,:,3:]/255
            a=cv.GaussianBlur(a,(5,5),.98)
            a[:,:,:3]*=255/np.maximum(a[:,:,3:],1)
            im=u8(a)
        im[im[:,:,3]==0]=0
        save(dest/(name+'.webp'),im);spec[name]='gear/'+name+'.webp'
    for name,box in [('silk',[1460,389,1553,385,1579,357,1598,363,1605,457,1626,627,1587,710,1410,680,1417,474]),
                     ('knot',[68,484,271,380,310,355,334,359,389,482,344,640,75,591])]:
        mask=np.zeros(h.shape[:2],np.uint8)
        poly(mask,box)
        im=np.zeros_like(h);im[mask>0]=h[mask>0]
        if name=='silk':
            tile(name,im[329:702,1408:1634].copy())
        else:tile(name,im[329:594,50:395].copy())
        h[(mask>0)&(np.indices(mask.shape)[0]>371)]=0
    h[370:,194:847]=0
    h[398:,1387:1616]=0
    tile('ji',h[134:513,25:2155].copy())
    handle,_=cut_sword(folder,source,14)
    sword_frames=[32,28,52,24,46,61,64]
    hero=None
    for f in sword_frames:
        im,L=cut_sword(folder,source,f)
        # Restrict the original rough grip window. The old atlas also included the original wrist.
        im[:,:91]=0
        im[:44,:98]=0;im[134:,:124]=0
        im[72:98,:42]=handle[72:98,:42]
        for x in range(42,101):
            im[76:94,x]=handle[76:94,28+(x-42)%22] if x<91 or im[85,x,3]<220 else im[76:94,x]
        # Do not carry isolated particles, wrists, face slivers or a floating edge beyond the tip.
        im[:,int(75+L+12):]=0
        n,l,stat,c=cv.connectedComponentsWithStats(np.uint8(im[:,:,3]>15))
        valid=stat[:,4]>120;valid[0]=False
        im[cv.dilate(valid[l].astype(np.uint8),np.ones((3,3),np.uint8))==0]=0
        if f in (61,64):im=im[::-1].copy()
        im=straight(cv.resize(premul(im[:,:int(round(75+L))]),(455,170),interpolation=cv.INTER_LANCZOS4))
        if hero is None:hero=im.copy()
        else:
            # Lock the hilt, core, tip and extreme palette to the clear F32 exposure.
            # Only exchange the exterior flames. This also avoids cut blade tips and old hand pixels.
            Y,X=np.ogrid[:170,:455]
            blend=np.clip((np.abs(Y-85)-19)/12.,0,1)*np.clip((X-155)/35.,0,1)*np.clip((417-X)/50.,0,1)
            a=blend[:,:,None]
            # Do not restore a reference alpha over empty (black) RGB.
            mix=premul(im)*a+premul(hero)*(1-a)
            im=straight(mix)
            recover=(hero[:,:,3]>224)&(im[:,:,3]<205)
            im[recover]=hero[recover]
        tile('s'+str(f),sword_rim(im))
    return spec

def track(i,old):
    g,t,b,e,k,o=settled_pose(i)
    g=center(i)
    ori=old[i]['b']
    slen=float(np.linalg.norm(np.array(ori['tip'])-ori['grip']))
    theta=angle(i)
    raw=np.linalg.norm(t-g)
    # Ignore generated weapon length drift, keep foreshortening during reverse and return.
    if i<10 or i>=82:
        hal=356+min(1,max(0,(raw-315)/90))*24
        if i>=89:hal=374
        if i<=5:hal=374
    else:hal=max(168,min(411,.66*raw+.34*slen))
    if i in (58,59,60,67,68,69):hal={58:178,59:317,60:368,67:343,68:243,69:286}[i]
    sword=min(388,max(144,slen))
    if i in (10,11,12):sword=(399,397,383)[i-10]
    if i in (58,59,60,67,68,69):sword={58:161,59:307,60:347,67:316,68:216,69:263}[i]
    if i in (78,79,80,81):sword=(197,181,195,228)[i-78]
    if i>88:
        z=settle(i);b0=old[0]['b']
        sword=sword*(1-z)+float(np.linalg.norm(np.array(b0['tip'])-b0['grip']))*z
    # Different hands use different wraps on this polearm.
    ratio=.455 if 10<=i<82 else .397
    # Negative and positive halves are rendered on either side of the body holdouts.
    depth=range_name(i)
    if i in (24,25,46,47):blade=24 if i<30 else 46
    elif 58<=i<=68:blade=61 if i<63 else 64
    else:blade=[32,28,52,28][(i//3)%4]
    trail=old[i]['fx']
    if trail:
        trail=dict(trail)
        # Anchor the original arc rim to the new equipment endpoint at runtime.
        trail['oldTip']=ori['tip']
        if i in (22,23,45):
            # Arc lead in the legacy texture is at (706,354). Follow the raised blade,
            # pivoting F23 about that lead rather than translating the arc over the face.
            trail['pin']=[706,354]
            trail['rotate']={22:0,23:.42,45:-.12}[i]
        if i in (58,59):trail['underGrip']=True
    return dict(theta=float(theta),lengths={'halberd':round(hal,3),'sword':round(sword,3)},ratio=ratio,rear=reach(i),depth=depth,blade='s'+str(blade),light=trail)
def drape(frames):
    # Follow actual socket acceleration with damped pendulums. Angle is relative to vertical.
    for key,dist,sign in [('silk',.26,1),('knot',.86,-1)]:
        anchors=[]
        for i,v in enumerate(frames):
            th=v['theta'];g=center(i)
            s=v['lengths']['halberd']*.43 if sign>0 else -v['rear']*.77
            anchors.append(g+np.array([math.cos(th),math.sin(th)])*s)
        a=-.13;vel=0.
        for t in range(3*len(frames)):
            i=t%len(frames)
            p=anchors[i];u=anchors[i-1];v=anchors[i-2]
            d=p-2*u+v
            wind=.14+.1*math.sin((i+4)*math.pi/12)
            target=math.atan2(np.clip(d[0]*.58+(p-u)[0]*.47,-155,155)+wind*55,52+np.clip(d[1]*.72,-106,79))
            delta=math.atan2(math.sin(target-a),math.cos(target-a))
            vel=.54*vel+.3*delta;a+=vel
            if abs(a)>2.2: a=np.clip(a,-2.2,2.2);vel*=.28
            frames[i][key]=round(float(a)-(.24 if key=='silk' else .51),5)

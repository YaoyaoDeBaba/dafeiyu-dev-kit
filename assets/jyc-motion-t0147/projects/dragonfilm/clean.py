"""Decompose the camera pass into a weapon-free keyed plate and foreground fingers.
Registration and repair are limited to source occlusions. The mounted actor is built separately."""
import cv2 as cv, numpy as np
from pathlib import Path as P
from isolate import cut,pose,marks,dil,poly,ink,blur,H,W
cv.setNumThreads(1)
cv.ocl.setUseOpenCL(False)
def u8(a):return np.clip(a+.5,0,255).astype(np.uint8)
def ramp(x):return np.clip(x,0,1)
def mix(a,b,t):return u8(a+(b.astype(np.float32)-a)*t[:,:,None])
def save(path,a):
    path=P(path);path.parent.mkdir(exist_ok=True,parents=True)
    flag=[cv.IMWRITE_PNG_COMPRESSION,2] if path.suffix=='.png' else [cv.IMWRITE_WEBP_QUALITY,101]
    ok,b=cv.imencode(path.suffix,cv.cvtColor(a,cv.COLOR_RGBA2BGRA if a.shape[2]==4 else cv.COLOR_RGB2BGR),flag)
    assert ok
    path.write_bytes(b)
def load(path):return cv.cvtColor(cv.imdecode(np.frombuffer(P(path).read_bytes(),np.uint8),-1),cv.COLOR_BGRA2RGBA)
green=(60,106,51)
# Matte generation now runs in the pinned sprite-t0143 adapter after
# all 96 holdouts have been prepared. Colour and alpha are solved together.
def init(i,src):
    a=np.ascontiguousarray(src[i,:,:,:3]); mask,void,front,fist=cut(i)
    # Use solid negative space at remote areas. Restore where the source rod hides part of the actor.
    a[void>0]=green
    mask[void>0]=0
    x,y=pose(i)[0]
    # No shaft dragged into the hand by restoration.
    m=mask.copy()
    disk=np.zeros_like(m)
    cv.circle(disk,(int(x),int(y)),29,255,-1)
    m[fist>0]=0
    half=cv.resize(a,None,fx=.5,fy=.5,interpolation=cv.INTER_AREA)
    hole=cv.resize(m,None,fx=.5,fy=.5,interpolation=cv.INTER_AREA)
    half=cv.inpaint(half,hole,4,cv.INPAINT_NS)
    guess=cv.resize(half,(W,H),interpolation=cv.INTER_CUBIC)
    a[m>0]=guess[m>0]
    return a,mask,front,fist

def shiftpatch(out,src,i,j,xy,ref=3,shift=(0,0),force=False,soft=3,clip=None):
    # Transplant a matching and unoccluded local component, never a whole frame.
    dx,dy=pose(j)[ref]-pose(i)[ref]+shift
    x,y,w,h=cv.boundingRect(np.int32(xy).reshape(-1,2))
    x0=max(x-10,0,-dx); y0=max(y-10,0,-dy)
    x1=min(x+w+10,W,W-dx); y1=min(y+h+10,H,H-dy)
    if x1<=x0 or y1<=y0:return
    p=out[y0:y1,x0:x1]
    q=src[j,y0+dy:y1+dy,x0+dx:x1+dx,:3]
    m=np.zeros(p.shape[:2],np.uint8)
    poly(m,np.int32(xy).reshape(-1,2)-[x0,y0])
    if clip is not None:m=cv.bitwise_and(m,clip[y0:y1,x0:x1])
    p[:]=mix(p,q,blur(m,soft)/255.)
def patch_head(i,out,src,mask,front):
    g,t,b,e,k,o=pose(i); x,y=e
    def part(j,box,dx=0,dy=0,s=4,ref=3,clip=None):
        shiftpatch(out,src,i,j,box,ref,(dx,dy),soft=s,clip=clip)
    if 14<=i<=21 or 38<=i<=44:
        j=12 if i<=17 or i==38 else (41 if i not in (41,42,43,44) else 42)
        if i==41:j=40
        if i in (42,43,44):j=46
        # First clear detached fragments of the old spear above the silhouette.
        if i<=17:out[:125,313:390]=green
        if i==21:out[:195,285:381]=green
        if i==44:out[:147,245:402]=green
        if i in (42,43,44):j=42
        left=x-158 if j!=12 else x-197
        part(j,[left,y-273,x+72,y-273,x+64,y-146,x+18,y-84,x-41,y-71,x-116,y-66,left,y-91],s=4)
        if j==12:
            part(j,[x-148,y-180,x-82,y-100,x-62,y-51,x-132,y-29,x-156,y-61],s=3)
        if i==44:
            part(43,[x-73,y-119,x+62,y-72,x+31,y+30,x-66,y+16,x-104,y-59],s=4)
    if i==13:
        part(12,[417,232,581,175,689,196,696,324,618,365,562,382,462,334],s=4)
        part(19,[473,366,512,353,565,364,608,331,622,397,568,442,516,415],s=5)
    if i==37:part(36,[504,253,629,204,696,236,689,337,646,365,557,375,491,349],s=4)
    if i in (22,45):
        part(23 if i==22 else 46,[548,114,706,82,722,209,709,361,658,388,599,374,567,313],s=5)
    if i in (10,11,12,35,36,37,57):
        # Chest and glove underneath the halberd head.
        j=13 if i<13 else (39 if i!=57 else 59)
        dx,dy=pose(j)[5]-o
        part(j,[o[0]-57,o[1]-91,o[0]+50,o[1]-82,o[0]+52,o[1]+65,o[0]-42,o[1]+38],s=4,ref=5,clip=dil(mask,4))
    if i in (58,59,60):
        part(62,[465,481,599,480,638,539,550,565,475,556],ref=4,s=4,clip=dil(mask,3))
        part(62,[644,458,747,475,750,561,654,553],ref=5,s=4)
    if 58<=i<=65:
        # Preserve the naturally empty background to the left of the raised arm.
        pass
    if i in (70,71,72):
        part(73,[476,539,624,531,692,567,649,597,468,594],ref=4,s=4,clip=dil(mask,4))
    if i in (78,79,80,81):
        out[365:669,max(712,g[0]+23):]=green
    if i>=85 and i<=90:
        part(0,[627,563,683,568,685,706,654,715,630,660],dx=0,dy=0,s=4,clip=dil(mask,4))

def prep(i,src):
    out,mask,front,fist=init(i,src)
    patch_head(i,out,src,mask,front)
    from patches import paint
    paint(i,src,out,mask,front,fist)
    from uncover import paint as restore_visible
    restore_visible(i,src,out)
    from grips import close
    close(i,src,out,front)
    from uncover import hem
    hem(i,src,out)
    return out,mask,front,fist

def prepare_plate(i,src,d):
    im,_,_,_=prep(i,src)
    a=np.empty((H,W,4),np.uint8);a[:,:,:3]=im;a[:,:,3]=255
    with (d/("P%d.rgba"%i)).open("xb") as f:a.tofile(f)

"""R3c hair matte conditioning after sprite-T0143, before partitioning.

The colour line and temporal samples operate inside the existing actor
support only. Source disagreement or a pass of a rigid object detaches
samples. Alpha and premultiplied colour always travel together.
"""
import numpy as np,cv2 as cv
from concurrent.futures import ThreadPoolExecutor
from isolate import H,W,pose
from clean import ramp,u8,blur
from uncover import smooth,xygrid,pull
F=np.float32
Y0,Y1,X0,X1=179,581,12,476
WIN=np.s_[Y0:Y1,X0:X1]
UV=xygrid(Y1-Y0,X1-X0)
X=UV[:,:,0]+X0;Y=UV[:,:,1]+Y0
def weight(i):
    g=pose(i)[0]
    depth=np.hypot(X-g[0],Y-g[1])
    # This is the actual corridor swept by the hair. The gold tines, feet,
    # bracers, fur interior and the whole contact aperture stay untouched.
    return (smooth((X-X0)/20)*smooth((452-X)/67)*smooth((Y-197)/60)*
            smooth((573-Y)/48)*smooth((depth-52)/36))
def pack(rgb,a):
    return np.dstack((rgb*a[...,None],a))
def unpack(x):
    a=np.clip(x[:,:,3],0,1)
    rgb=x[:,:,:3]/np.maximum(a[...,None],.001)
    rgb[:,:,1]=np.minimum(rgb[:,:,1],np.maximum(rgb[:,:,0],rgb[:,:,2]))
    out=np.dstack((u8(rgb),u8(255*a)))
    out[out[:,:,3]<4]=0
    return out
def angle_smooth(a,guide):
    # The tangent is shared by a short run of aligned fibres, including
    # sub-pixel wisps for which the angle at just one pixel is ill-defined.
    gx=cv.Sobel(guide,-1,1,0)*.125;gy=cv.Sobel(guide,-1,0,1)*.125
    xx,xy,yy=cv.split(blur(np.dstack((gx*gx,gx*gy,gy*gy)),1.42))
    theta=.5*np.arctan2(2*xy,xx-yy)
    tangent=np.dstack((-np.sin(theta),np.cos(theta)))
    temp=.30*a
    for d,w in ((1,.224),(2,.100),(3,.026)):
        step=tangent*d
        temp+=w*(pull(a,UV+step)+pull(a,UV-step))
    return temp
def response(im,src,plate):
    # This shot has soft burgundy curls and pale silver guard hairs. In the
    # 4:2:0 boundary a local seed can be on either side. Use a continuous
    # two-family response in *addition* to the original matte, to damp
    # discrete seed changes. Interior and outer support stay with T0143.
    a=F(im[:,:,3])/255
    r,g,b=cv.split(F(src));br,bg,bb=cv.split(F(plate))
    tone=.42*(r-br)+.58*(b-bb)+(bg-g)
    tint=smooth((r-b-14)/30)
    chrom=ramp((tone-4)/(52+16*tint))
    light=ramp((.39*(r-br)+.3*(g-bg)+.31*(b-bb)-10)/71)
    q=np.maximum(chrom,.94*light)
    q=blur(q,.83)
    guide=.32*a+.68*q
    # Smooth the *estimate* along the contour. This does not filter the
    # recorded texture of the opaque locks.
    val=pack(F(im[:,:,:3]),a)
    aligned=angle_smooth(np.dstack((val,q)),guide)
    q=.23*q+.77*aligned[:,:,4]
    srcAlpha=.46*a+.54*aligned[:,:,3]
    confidence=smooth((1.01-a)/.17)
    # Keep thin source-supported strokes even where quantisation left
    # tiny holes in the first matte. Suppress truly flat green instead.
    density=blur(a,3.6)
    support=smooth((density-.004)/.046)
    wisps=smooth((.36-srcAlpha)/.31)
    q=smooth((q-.19)/.61)
    c=srcAlpha+np.clip(q-srcAlpha,-.32,.32)*(.51+.31*wisps)*confidence
    c*=support
    # Chrominance-only samples should never reintroduce the key behind an
    # occluded wisp. Despill already enforced by rim.finish.
    rgb=(.46*val[:,:,:3]+.54*aligned[:,:,:3])/np.maximum(.01,srcAlpha[...,None])
    fg=blur(val,3.6)[:,:,:3]/np.maximum(.002,density[...,None])
    mix=smooth((.17-srcAlpha)/.17)
    rgb+=(fg-rgb)*mix[...,None]
    return pack(rgb,c)
def guide(src):
    r,g,b=cv.split(F(src))
    return u8(36+.92*(r-g+40)+.33*(b-49)+.29*(r+g-162))
def flow(a,b):
    dis=cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(1)
    return dis.calc(a,b,None)
def couple(a,b):
    if a is None or b is None:return None
    return flow(a[1],b[1]),flow(b[1],a[1])
def ratio(diff,u):
    return 1./(1.+(diff/u)**4)
def neighbour(entry,nxt,fwd,bwd):
    a,_,cur=entry
    b,_,rhs=nxt
    uv=UV+fwd
    # Flow is admissible only when a return trip lands on the same surface
    # and the unkeyed colour agrees. No alpha transfer across a disocclusion.
    fb=np.max(np.abs(fwd+pull(bwd,uv)),axis=2)
    local=pull(rhs,uv)
    err=F(cv.absdiff(a,pull(b,uv))).max(2)
    w=ratio(fb,1.32)*ratio(err,13.5)*ratio(cv.blur(err,(3,3)),11)
    w*=ratio(np.abs(local[:,:,3]-cur[:,:,3]),.32)
    # At rest a measured same-pixel match is more reliable than a flow
    # vector extrapolated from the large motion on a neighbouring lock.
    diff=F(cv.absdiff(a,b)).max(2)
    still=ratio(diff,7.6)*ratio(cv.blur(diff,(3,3)),8.2)*ratio(cv.blur(diff,(5,5)),12.)
    shift=np.minimum(1.,np.maximum(0.,still*1.7))
    w*=1-shift
    still*=1.48*ratio(np.abs(rhs[:,:,3]-cur[:,:,3]),.42)
    return local*w[...,None]+rhs*still[...,None],w+still
def resolve(i,images,terms,pairs):
    im=images[i][0][WIN]
    actor=F(im[:,:,3])/255
    acc=terms[i][2].copy()
    tot=np.ones_like(actor)
    for j in (i-1,i+1):
        if j not in terms or pairs.get(min(i,j)) is None:continue
        f,b=pairs[min(i,j)]
        r,w=neighbour(terms[i],terms[j],f if i<j else b,b if i<j else f)
        acc+=r;tot+=w
    acc/=tot[...,None]
    # Integrate inside a single pixel before quantisation. Applying a
    # contrast curve directly made two-pixel flyaways staircase in motion.
    acc+=.62*(blur(acc,.55)-acc)
    # Restore the normal profile lost to subpixel sampling. This is a
    # monotone coverage transfer, not an unsharp mask of the RGB texture.
    z=acc[:,:,3]
    adj=z+.09*(smooth((z-.025)/.95)-z)
    acc*=((adj+.001)/(z+.001))[:,:,None]
    strength=weight(i)*smooth((1-actor)/.07)
    # Never move an opaque pixel. No new island beyond the supported rim.
    strength[(actor==1)|((actor==0)&(terms[i][2][:,:,3]<.012))]=0
    base=pack(F(im[:,:,:3]),actor)
    tile=unpack(base+(acc-base)*strength[...,None])
    active=strength>0
    im[active]=tile[active]
    # A narrow green-screen slit below a red arc can have A=255 due to
    # 4:2:0 bleed. Project only its olive component onto nearby burgundy;
    # the reconstructed fingers, gold guard and chrome never enter this ROI.
    rr,gg,bb=cv.split(F(im[:,:,:3]))
    wine=smooth((rr-gg-31)/33)*smooth((bb-gg+10)/12)
    near=smooth((blur(wine,4.4)-.04)/.16)
    part=weight(i)*smooth((370-X)/68)*smooth((162-rr)/32)
    olive=smooth((gg-bb-3)/10)*smooth((37-rr+gg)/23)
    reduce=np.maximum(0.,gg-bb-1.3)*part*near*olive
    im[:,:,1]=u8(gg-.86*reduce)
    im[:,:,2]=u8(bb+.14*reduce)
    # Same connected-support rule as rim.finish, after the wisp pass.
    whole=images[i][0]
    _,ids,pixels,_=cv.connectedComponentsWithStats(np.uint8(whole[:,:,3]>0))
    drop=pixels[:,4]<225;drop[0]=False
    if drop.any():whole[drop[ids]]=0
def finish(images,d,plate,ids=None):
    ids=list(range(96)) if ids is None else list(ids)
    terms={};pairs={}
    # Because both endpoints are evaluated before either one is updated,
    # there is no history dependence and no accumulated optical-flow drift.
    def sample(i):
        src=np.fromfile(d/('P%d.rgba'%i),np.uint8).reshape(H,W,4)[WIN][:,:,:3].copy()
        return src,guide(src),response(images[i][0][WIN],src,plate[WIN])
    with ThreadPoolExecutor(4) as pool:
        # Bounded chunks keep peak memory small even on an export machine.
        for n in range(0,len(ids),16):
            group=ids[n:n+16]
            need=[i for i in ids if i>=group[0]-1 and i<=group[-1]+1]
            missing=[i for i in need if i not in terms]
            terms.update(zip(missing,pool.map(sample,missing)))
            edges=[i for i in need if i+1 in need and i not in pairs]
            pairs.update(zip(edges,pool.map(lambda i:couple(terms[i],terms[i+1]),edges)))
            list(pool.map(lambda i:resolve(i,images,terms,pairs),group))
            terms={i:v for i,v in terms.items() if i>=group[-1]}
            pairs={i:v for i,v in pairs.items() if i>=group[-1]}
    return images

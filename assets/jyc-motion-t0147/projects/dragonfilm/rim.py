"""Opaque costume finish for sprite-t0143 natural mattes.

T0143 resolves cast shadows, temporal fragments and real luminous FX. Here no
plume is attached to the actor. Tiny ember and smoke classifications next to
burgundy hair can therefore use the same local colour line as cloth. Preserve
the filmed horn highlights. No independent key or rescale of the silhouette.
"""
import cv2 as cv,numpy as np,json
from pathlib import Path as P
from clean import u8,blur,ramp
from isolate import H,W,pose,dil
F=np.float32
def smooth(x):
    t=ramp(x);return t*t*(3-2*t)
def read(d,i):
    def get(k):return np.fromfile(d/(k+str(i)+'.rgba'),np.uint8).reshape(H,W,4)
    return get('P')[:,:,:3],get('M'),np.fromfile(d/('K%d.bin'%i),np.uint8).reshape(H,W)
def field(d):return np.fromfile(d/'plate.rgba',np.uint8).reshape(H,W,4)[:,:,:3]
def cc(x,area):
    n,lab,s,_=cv.connectedComponentsWithStats(np.uint8(x))
    keep=s[:,4]>=area;keep[0]=False
    return keep[lab]
def softfield(c,m,s):
    p=np.dstack((c*m[:,:,None],m))
    return blur(p,s)
def finish(i,p,k,kind,plate):
    # T0143 foreground topology. Retain connected subpixel strokes without
    # letting unrelated disconnected particles seed the repair band.
    support=cc(k[:,:,3]>28,145)
    body=cc(k[:,:,3]>178,230)
    neard=cv.distanceTransform(np.uint8(~support),cv.DIST_L2,5)
    within=cv.distanceTransform(np.uint8(body),cv.DIST_L2,5)
    rgb=F(p);r,g,b=cv.split(rgb)
    d=g-np.maximum(r,b)
    chroma=.58*r+.42*b-g
    # Anchors on the same exposure. Distinct colours on opposite sides of a
    # single small lock (e.g. against a gold bracer) should not be averaged.
    stable=(kind==1)&body&(within>=1.95)&((chroma>=4)|(g<38)|(b>103))&(d<=0)
    stable|=body&(chroma>17)&(r-g>23)&(within>=1)
    inside,idx=cv.distanceTransformWithLabels(np.uint8(~stable),cv.DIST_L2,5,labelType=cv.DIST_LABEL_PIXEL)
    olive=(inside>0)&(g>=.61*plate[:,:,1])&(chroma<4)&(r<142)&(b<102)
    eye=pose(i)[3];Y,X=np.ogrid[:H,:W]
    gate=F(smooth((eye[1]-Y-82)/37)*smooth((172-np.abs(X-eye[0]+28))/24))
    zone=(neard<=12.4)&((within<=6.1)|olive)&(inside<21)
    y,x=np.nonzero(zone)
    def pick(a):return a[y,x]
    old=F(pick(k[:,:,3]))/255
    cls=pick(kind)
    # Local plate corrects the soft light variation at the bottom of the
    # backdrop. T0143 plate is the fallback inside narrow gaps in the hair.
    plate=F(plate)
    bp=plate[:,:,1]-np.maximum(plate[:,:,0],plate[:,:,2])
    known=(d>=.80*bp)&(k[:,:,3]<12)&(neard>=1.6)&(np.abs(g-plate[:,:,1])<20)
    back=pick(softfield(rgb,F(known),3.3))
    bg=(back[:,:3]+.125*pick(plate))/(back[:,3:]+.125)
    # Nearest foreground, with a short same-material soft sample. Don't cross
    # a high contrast boundary to pull face colours onto a black armor edge.
    ref=rgb[stable][pick(idx)-1]
    neighbours=pick(softfield(rgb,F(stable),1.85))
    alt=neighbours[:,:3]/np.maximum(neighbours[:,3:],.00001)
    conf=.75*smooth(neighbours[:,3:]/.095)*smooth((82-np.max(np.abs(ref-alt),axis=1,keepdims=True))/54)
    fg=ref+conf*(alt-ref)
    # Smooth the nearest-seed Voronoi lines, not the image content.
    tmp=np.zeros((H,W,3),F)
    tmp[y,x]=fg
    field=pick(softfield(tmp,F(zone),1.24))
    fg=.22*fg+.78*field[:,:3]/np.maximum(.01,field[:,3:])
    px=pick(rgb)
    chrom=np.array([.58,-1.,.42],F)
    axis=fg-bg
    off=px-bg
    # Blend colour-line estimates. Chroma is less sensitive to variation of
    # the shaded foreground. Discard ill-conditioned colour matches.
    w=np.array([1.,1.72,1.],F)
    pr=ramp((off*axis*w).sum(1)/np.maximum(30,(axis*axis*w).sum(1)))
    cr=ramp((off*chrom).sum(1)/np.maximum(20,(axis*chrom).sum(1)))
    resid=(np.abs(off-axis*pr[:,None])).max(1)
    weight=.83*smooth((62-resid)/48)
    a=weight*pr+(1-weight)*cr
    lo=ramp(np.max(np.where(off>=0,off/(253-bg),-off/(bg-2)),axis=1))
    a=np.maximum(a,lo)
    # Near side of the trimap: retain dark stroke cores and material highlights.
    depth=pick(within)
    dist=pick(inside)
    taper=smooth((12.3-pick(neard))/7.8)*smooth((21-dist)/9)
    a=(a*.18+smooth((a-.096)/.81)*.82)*smooth((a-.11)/.21)*taper
    insideWeight=smooth((depth-1.8)/3.4)*(1-smooth((dist-1.3)/2.6))
    a=a+(1-a)*np.maximum(insideWeight,smooth((1.5-dist)/1.5))
    # Reject colour-only mosquito noise detached from a dark or light stroke.
    supp=smooth((np.max(np.abs(off),axis=1)-6)/17)
    a*=1-(1-supp)*smooth((dist-1.8)/2.7)
    # T0143 soft support at broadcast resolution. Suppress 4:2:0 blocks
    # near fine hair where a purely per-pixel solve sees a false opaque strip.
    sprite=pick(blur(F(k[:,:,3])/255,1.14))
    alphaRes=smooth((pick(d)+8)/21)
    weak=smooth((.5-sprite)/.48)*smooth((dist-1.15)/2.55)
    # Confidence for very thin strands. Their centre is usually hotter
    # than the matte's ember class but far less saturated than real fire.
    lock=smooth((px[:,0]-bg[:,0]-19)/43)*smooth((px[:,2]-bg[:,2]-8)/28)
    granular=(.69+.31*alphaRes)*(1-.66*lock)
    a*=1-.89*weak*granular
    supported=smooth((sprite-.04)/.92)
    a=a+(supported-a)*.12
    # Clip the *plate* of the tines before returning their point spread.
    # A fixed-size halo would pollute flyaways near the outside of the crown.
    warm=smooth((fg[:,0]-fg[:,2]-20)/34)*pick(gate)
    tine=smooth((px[:,0]-px[:,1]-3)/35)
    a*=1-warm*(1-tine)*smooth((181-px[:,0])/48)
    a*=1-.85*smooth((dist-2.)/4.5)*pick(gate)*(1-tine)
    # Auto floor contact remains owned by T0143. No resynthesized shadow.
    floor=smooth((y-713)/33)*smooth((23-pick(chroma))/20)
    a=a+(np.minimum(a,old)-a)*floor
    alpha=F(body)
    alpha[y,x]=a
    alpha[stable]=1
    # Subpixel supersampling of the narrow join between the filled body and
    # the transition only. The rest of the body never passes through blur.
    # Suppress subpixel ringing on the low-frequency side of the rim.
    low=blur(alpha,1.06)
    alpha=blur(alpha,.74)
    wout=smooth((.6-low)/.55)
    alpha+=(low-alpha)*wout*.7
    alpha*=smooth((low-.014)/.077)
    # Limit single-pixel chatter in alpha along the contour tangent. The
    # normal and tangent are evaluated on the same keyed plate. Sampling
    # along the contour keeps the shaft-adjacent wisps thin.
    gy=cv.Sobel(low,cv.CV_32F,0,1,ksize=3)[y,x]
    gx=cv.Sobel(low,cv.CV_32F,1,0,ksize=3)[y,x]
    speed=np.maximum(.06,np.hypot(gx,gy))
    tx=gy/speed;ty=-gx/speed
    # OpenCV remap uses 16-bit raster coordinates. Use a packed strip.
    def offload(k):
        xx=F(x+k*tx);yy=F(y+k*ty)
        xx=np.resize(xx,((xx.size+1023)//1024,1024))
        yy=np.resize(yy,xx.shape)
        return cv.remap(alpha,xx,yy,cv.INTER_LINEAR).ravel()[:len(x)]
    alpha[y,x]=.424*pick(alpha)+.236*(offload(1)+offload(-1))+.052*(offload(2)+offload(-2))
    alpha=blur(alpha,.45)
    # The long tips can be >21 px from the nearest opaque seed while the
    # keyed source still has a connected, high-confidence strand. Recover
    # those small interruptions only. No extrapolation beyond sprite support
    # and no blanket dilation, which would bring back the background fringe.
    if 10<=i<=81:
        win=np.s_[302:559,55:324]
        r0,g0,b0=cv.split(rgb[win])
        sup=F(k[win][:,:,3])/255
        known=support[win]
        photo=smooth((r0-g0-8)/26)*smooth((r0-94)/45)*smooth((b0-56)/34)
        yes=known&(sup>.48)&(photo>.28)&(alpha[win]<.34)
        if yes.any():
            missing=blur(F(yes),3.8)
            field1=blur(.91*sup*photo*known,.95)
            recovery=smooth(missing/.06)
            band=alpha[win]
            band+=recovery*np.maximum(0.,field1-band)
    # Keep the actual gold tines, avoiding the amber fringe from the green
    # field. Match source glints with a compact Gaussian light kernel.
    A=pick(alpha)
    mx=np.maximum(A,.18)
    recon=np.clip((px-bg*(1-mx[:,None]))/mx[:,None],0,255)
    retain=smooth((A-.28)/.69)
    inverse=fg+(recon-fg)*retain[:,None]
    rgb[y,x]=inverse
    # Red/silver cloth is not green. Preserve true golden edge highlights
    # by easing the slope for warm high-energy materials.
    rr,gg,bb=rgb[y,x].T
    light=smooth((rr-128)/87)*smooth((rr-bb-20)/59)
    burgundy=smooth((147-rr)/42)*smooth((rr-bb+3)/23)
    sl=.20+.5*light-.118*burgundy
    limit=rr*sl+bb*(1-sl)
    strength=np.maximum(1-smooth((depth-1.8)/3.4),np.maximum(1-A,smooth((dist-.5)/2.4)))
    rgb[y,x,1]=np.minimum(gg,gg+(np.minimum(gg,limit)-gg)*strength)
    gleam=alpha*gate*smooth((rgb[:,:,0]-165)/55)*smooth((rgb[:,:,0]-rgb[:,:,2]-19)/55)
    glow=(.61*blur(gleam,3.1)+.48*blur(gleam,8.5))*(1-alpha)
    uy,ux=np.nonzero(glow>.0006)
    la=alpha[uy,ux,None];lg=glow[uy,ux,None]
    rgb[uy,ux]=(la*rgb[uy,ux]+lg*[255,177,91])/(la+lg)
    alpha[uy,ux]+=glow[uy,ux]
    # Wisps farther from the last opaque strand. Work only on slender
    # ridges with a recorded colour difference as well as T0143 support.
    # Use its neighbouring samples across the 4:2:0 gaps, not extension
    # of the opaque rim, and never flood the green between two strands.
    win=np.s_[285:558,55:321]
    photo=F(p[win]);screen=F(plate[win])
    r0,g0,b0=cv.split(photo);r1,g1,b1=cv.split(screen)
    core=F(k[win][:,:,3])/255
    cred=np.maximum(smooth((blur(core,2.)-.009)/.074),.83*smooth((blur(core,4.1)-.005)/.055))
    delta=.56*(r0-r1)+.44*(b0-b1)-.44*(g0-g1)
    filament=delta-blur(delta,4.15)
    line=smooth((filament-1.)/10.)*smooth((delta-11.)/25.)*smooth((r0-g0+26)/21)
    hot=smooth((r0-76)/26)*smooth((b0-56)/23)
    gain=blur(cred*line*hot*.57,.98)
    a0=alpha[win]
    amount=np.maximum(0.,gain-a0)*smooth((.46-a0)/.21)
    if amount.max()>.001:
        q0=rgb[win]
        clean=np.clip(screen+(photo-screen)/np.maximum(.52,gain[...,None]),[87.,47.,64.],[184.,130.,150.])
        clean[:,:,1]=np.minimum(clean[:,:,1],.54*clean[:,:,0]+.46*clean[:,:,2]-13)
        q0+=((clean-q0)*amount[...,None])/np.maximum(.002,(a0+amount)[...,None])
        a0+=amount
    rgb[:,:,1]=np.minimum(rgb[:,:,1],np.maximum(rgb[:,:,0],rgb[:,:,2]))
    A=u8(alpha*255)
    A[A<4]=0
    anchored=cc(A>0,225)
    A[~anchored]=0
    rgba=np.dstack((u8(rgb),A));rgba[A==0]=0
    return rgba
def take(d,i,plate):return finish(i,*read(d,i),plate)

"""End of the 4 s take. Reconcile the actual moving regions separately."""
import cv2 as cv,numpy as np
from isolate import H,W,settle
from clean import blur,u8
from uncover import smooth,xygrid,pull
from locks import pack,unpack
F=np.float32
RY,RX=np.mgrid[:H,:W].astype(F)
UV=np.dstack((RX,RY))
# Outer and lower curl trajectories measured on the filmed recovery.
# Displacements are from the start frame into each recovery frame.
ANCHORS={91:[-6,24,25,47],92:[-7,16,23,40],93:[-6,8,19,33],94:[-4,1,15,22],95:[-1,0,12,12]}
def weighted(z,i):
    # The face, inside of the costume, and the socket approach their
    # opening pose early. The outer curls already have a coherent follow-
    # through in the take. Leave them in motion until they actually return.
    hair=smooth((462-RX)/93)*smooth((RY-188)/86)*smooth((653-RY)/91)
    hz={89:0.,90:0.,91:.052,92:.158,93:.331,94:.63,95:.941}[i]
    field=z+hair*(hz-z)
    # Fur forks continue to open naturally below the red curls. Keeping
    # them on a separate timeline prevents the matte folding across a gap.
    train=smooth((365-RX)/87)*smooth((RY-502)/72)
    trail={89:0.,90:0.,91:0.,92:0.,93:.056,94:.30,95:.86}[i]
    field+=(trail-field)*train
    return field,hair
def grey(rgba):
    a=F(rgba[:,:,3])/255
    fg=cv.cvtColor(rgba[:,:,:3],cv.COLOR_RGB2GRAY)
    return u8(fg*a+(1-a)*217)
def seed(i,hair):
    x,y,tx,ty=ANCHORS.get(i,[0,0,0,0])
    low=smooth((RY-382)/68)
    outer=smooth((365-RX)/111)
    factor=hair*(.35+.65*outer)
    factor*=smooth((592-RY)/93)
    return np.dstack(((x+(tx-x)*low)*factor,(y+(ty-y)*low)*factor))
def dis(a,b,init):
    model=cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
    model.setFinestScale(0)
    model.setVariationalRefinementIterations(5)
    # Pre-align the two locks, then measure only the residual. Fine strands
    # and rigid plate edges can move in opposite directions.
    pred=UV+init
    extra=model.calc(a,pull(b,pred),None)
    v=extra+pull(init,UV+extra)
    return blur(v,1.)
def warp(src,f,amount):
    guess=UV-amount*f
    for j in range(3):guess=UV-amount*pull(f,guess)
    p=pack(F(src[:,:,:3]),F(src[:,:,3])/255.)
    projected=pull(p,guess,cv.INTER_CUBIC)
    # Keep genuine subpixel coverage. Do not extrapolate negative cubic
    # lobes away from the measured edge.
    partial=(projected[:,:,3]<.999)|(projected[:,:,3]>1.001)
    interp=pull(p,guess)
    projected[partial]=interp[partial]
    return projected
def pair(i,src,home):
    z=settle(i)
    phase,hair=weighted(z,i)
    g1=grey(src);g2=grey(home)
    init=seed(i,hair)
    fw=dis(g1,g2,-init)
    bw=dis(g2,g1, init)
    u=warp(src,fw,phase[:,:,None])
    v=warp(home,bw,(1-phase)[:,:,None])
    # Photo detail stays on one bank of the moving bracer. There is no
    # averaging of two displaced embossings. Other opaque areas blend
    # only close to the middle of their registered travel.
    cuff=smooth((RX-367)/53)*smooth((566-RX)/54)*smooth((RY-337)/54)*smooth((605-RY)/46)
    fade=smooth((phase-.18)/.64)
    alphaGap=np.abs(u[:,:,3]-v[:,:,3])
    disagreement=smooth((alphaGap-.052)/.285)
    outer=smooth((396-RX)/80)
    decision=np.maximum(cuff,np.maximum(outer,hair)*np.maximum(disagreement,smooth((.9-np.minimum(u[:,:,3],v[:,:,3]))/.72)))
    mix=fade+(F(phase>.5)-fade)*decision
    result=unpack(u+(v-u)*mix[...,None])
    result[phase==0]=src[phase==0]
    return result
def recover(frames):
    start=frames[0][0]
    for i in range(89,96):
        frames[i]=(pair(i,frames[i][0],start),None)
    return frames

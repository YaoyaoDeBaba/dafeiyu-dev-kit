"""Jiang Yuechu grip articulation for the 96 measured HappyWan exposures.

Palm coordinates follow the cuff, never the opposite hand. Authored finger arcs
expose four curled digits plus the opposing thumb. The unarmed fist, sword
and polearm are solved with different closure radii. Character skin stays in
the body atlas, outside the weapon textures. Units: source pixels.
"""
import math
import numpy as np
import cv2 as cv
from isolate import pose,settled_pose,settle

R=36
S=3
N=R*2*S
F=np.float32
def clamp(x):return np.clip(x,0,1)
def u8(x):return np.clip(x+.5,0,255).astype(np.uint8)
def trans(x,y,t):
    a,b=np.cos(t),np.sin(t)
    return a*x-b*y,b*x+a*y
def channel(i):return 'B' if i<10 or i>=82 else 'A'
def family(i):
    if channel(i)=='B':return 'low'
    if 58<=i<=68:return 'reverse'
    if 14<=i<=21 or 38<=i<=44:return 'lift'
    if i in (10,11,12,13,34,35,36,37,57,69,81):return 'catch'
    if 70<=i<=80:return 'sweep'
    return 'drive'

# Corrections from a shaft-normal read of the two exposed edges either side
# of the gripping thumb. Old marks were approximate centres of the whole fist.
# Cleaning corridors still use their original registration.
DELTA={0:(-3,2),1:(-3,2),2:(-3,2),3:(-3,2),4:(-3,2),5:(-3,2),6:(-2,2),7:(-2,2),8:(-1,2),9:(-2,2),
  10:(0,-1),11:(0,-1),12:(-1,-1),13:(-1,1),14:(-1,0),15:(-1,0),16:(-1,0),17:(-1,0),
  18:(-2,0),19:(-3,0),20:(-2,0),21:(-1,0),22:(0,1),23:(1,0),
  34:(0,1),35:(0,1),36:(0,2),37:(0,2),38:(-1,0),39:(-2,0),40:(-2,0),41:(-1,0),
  42:(0,0),43:(0,0),44:(0,0),45:(0,1),
  54:(1,1),55:(1,1),56:(1,1),57:(-1,2),
  58:(3,4),59:(1,2),60:(1,1),61:(0,1),62:(-1,1),63:(-1,1),64:(-2,1),65:(-3,1),
  66:(-1,1),67:(3,0),68:(3,-1),69:(1,0),70:(0,1),71:(0,1),72:(0,1),73:(0,1),74:(0,1),
  78:(0,1),79:(0,1),80:(0,1),81:(0,1),82:(0,1),83:(0,1),84:(-1,1),85:(-2,1),86:(-2,1)}
def delta(i):
    return np.array(DELTA.get(i,(-3,2) if i>=87 else (0,0)),np.int32)
def center(i):
    return settled_pose(i)[0]+delta(i)
def angle(i):
    g,t=settled_pose(i)[:2]
    v=t-g
    d=math.atan2(float(v[1]),float(v[0]))
    # At the reverse, the near edge of the foreshortened head is blurred.
    # The shaft in the palm is almost horizontal, so use its two exposed flanks.
    steer={58:179,59:178,60:179.3,61:179.8,62:179.8,63:179.7,64:179.7,65:179.5,
           66:176.3,67:172.3,68:166.3}
    if i in steer:d=math.radians(steer[i])
    return d
def frame(i):
    t=angle(i);name=family(i)
    blur={9:1.00,10:1.15,11:1.0,12:1.05,13:1.06,18:.87,19:1.0,20:1.18,21:1.65,22:1.6,23:1.0,
          34:1.02,35:1.10,36:1.06,37:1.44,41:.98,42:1.22,43:1.47,44:1.58,45:1.57,46:.92,
          54:.9,55:.94,56:1.01,57:1.53,58:1.48,59:1.03,66:1.05,67:1.32,68:1.55,69:1.65,
          77:.9,78:1.08,79:1.11,80:1.15,81:1.52,82:1.14,83:.95}.get(i,.77)
    scale=1.;side=1
    if name=='low':
        side=-1;scale=.84 if i not in (8,9,82,83) else .89
        if i in (82,83):scale=.81
    elif name=='reverse':
        t-=math.pi
        if i in (67,68):scale=1.05
    elif name=='lift':
        t+=math.pi/2
        if i in (19,20,21,41,42,43,44):scale=1.02
    elif name=='drive':
        t-=math.radians(26)
        if i in (22,45):t=math.radians(-14)
        if i in (23,54,55,56):t=math.radians(-6)
    elif name=='catch':
        t=math.radians({10:17,11:14,12:6,13:-21,34:5,35:3,36:0,37:-17,57:1,69:0,81:4}[i])
    elif name=='sweep':
        t=t*.62
        if i>=78:scale=.93
    # Preserve the fast movement but keep the crease across the thumb web
    # readable on a 35-pixel hand. The halberd itself has sharp gilded edges.
    if name in ('reverse','catch','sweep','drive'):
        blur=min(1.19,blur*(.91 if name=='reverse' else .95))
    return name,t,side,scale,blur

def wrist(i):
    name,t,side,k,_=frame(i)
    # Brace points coincide with the actual mouth of each bracer.
    x,y={'low':(10,-18),'reverse':(10,-15),'lift':(13,16),'drive':(-13,-14),'catch':(-4,-16),'sweep':(-13,-12)}[name]
    if name=='lift':
        if i in (19,20,21,41,42,43,44):x,y=6,18
        if i in (14,15,16,17):x,y=16,14
    if i in (13,37):x,y=-1,17
    if i in (67,68):x,y=6,-16
    if i in (57,69,81):x,y=-14,-12
    if i>=78 and i<=80:x,y=-15,-9
    q=np.rint(trans(k*x*side,k*y,t)).astype(np.int32)
    return center(i)+q

def rim(controls):
    p=np.asarray(controls,F).reshape(-1,2)
    a,b,c,d=np.roll(p,1,axis=0),p,np.roll(p,-1,axis=0),np.roll(p,-2,axis=0)
    u=np.arange(8,dtype=F)[None,:,None]/8
    return (b[:,None]+.5*u*((c-a)[:,None]+u*((2*a-5*b+4*c-d)[:,None]+u*(3*(b-c)+d-a)[:,None]))).reshape(-1,2)
def tone(t):
    # Masked interpolation through five palette samples, measured in the raw clip.
    stops=F([[65,25,29],[124,65,58],[176,115,107],[214,164,156],[246,206,200]])
    v=clamp(t)*4
    k=np.minimum(v.astype(np.uint8),3)
    return stops[k]+(stops[k+1]-stops[k])*(v-k)[...,None]
GRIDY,GRIDX=np.mgrid[:N,:N].astype(F)
GRIDX=(GRIDX+.5)/S-R-.5
GRIDY=(GRIDY+.5)/S-R-.5
def oval(x,y,a,b,u,v):return np.exp(-((x-a)/u)**2-((y-b)/v)**2)
class Hand:
    def __init__(self,i,state):
        self.i=i;self.state=state
        name,t,side,k,blur=frame(i)
        self.name=name;self.t=t;self.side=side;self.k=k;self.blur=blur
        self.x,self.y=trans(GRIDX,GRIDY,-t)
        self.x=F(self.x*side/k);self.y=F(self.y/k)
        self.thumb=None;self.pads=[]
        self.grasp={'bare':0.,'sword':.69,'halberd':1.}[state]
        self.radius={'bare':0,'sword':5.75,'halberd':7.35}[state]/k
        self.back=np.zeros((N,N,4),F)
        self.top=np.zeros_like(self.back)
        self.visible={}
    def contour(self,pts):
        a=rim(pts)
        x,y=trans(a[:,0]*self.side*self.k,a[:,1]*self.k,self.t)
        # Consistent half-pixel convention across skin, rod axis and the QC seams.
        poly=np.rint((np.c_[x,y]+R+.5)*S-.5).astype(np.int32)
        mask=np.zeros((N,N),np.uint8);cv.fillPoly(mask,[poly],1)
        return mask.astype(F)
    def region(self,pts,v,front=True,shadow=.10,label=None,tex=0.):
        mask=self.contour(pts)
        near=cv.distanceTransform(mask.astype(np.uint8),cv.DIST_L2,3)/S
        val=F(v)-shadow*clamp((2.1-near)/2.1)
        if tex:
            # Texture only from this same hand in this exposure, never a donor fist.
            val=val+(self.src-val)*self.good*tex
        c=tone(val)
        if front is True:
            a=mask
        elif front is False:
            a=mask*0
        else:a=mask*front
        for dst,b in ((self.back,mask),(self.top,a)):
            if not np.any(b):continue
            # Occlusion shadows between actual skin surfaces only.
            fall=cv.GaussianBlur(b,(0,0),1.15*S)
            where=(b>0)
            dst[:,:,:3]*=(1-.33*fall*(1-b))[:,:,None]
            dst[where,:3]=c[where];dst[where,3]=255
        if label is not None:self.visible[label]=mask
    def point(self,x,y):
        return [round(float(v),2) for v in trans(x*self.k*self.side,y*self.k,self.t)]
    def sample(self,src):
        x,y=pose(self.i)[0]+delta(self.i)
        a=src[self.i,y-R:y+R,x-R:x+R,:3]
        sample=cv.resize(a,(N,N),interpolation=cv.INTER_LINEAR).astype(F)
        r,g,b=cv.split(sample)
        _,dy=trans(GRIDX,GRIDY,-angle(self.i))
        self.good=clamp((r-g-15)/20)*clamp((r-128)/65)*clamp((b-g+38)/26)*clamp((np.abs(dy)-8.6)/4)
        self.src=clamp((.41*r+.5*g+.09*b-43)/174)
        # Match the wrist colour in camera space. Reject varnished metal and green spill.
        self.capture=sample
        self.lateral=dy
        self.valid=(clamp((r-133)/39)*clamp((r-g-11)/23)*clamp((100-r+g)/21)*clamp((b-g+29)/18)*clamp((16+g-b)/12))
        # Sleeve attachment. Distance is measured from the traced leather edge, not hand colour.
        w=wrist(self.i)-center(self.i)
        n=F(w)/np.linalg.norm(w)
        self.cuff=GRIDX*n[0]+GRIDY*n[1]
        self.cross=GRIDX*n[1]-GRIDY*n[0]
    def finish(self):
        def smooth(a):
            x=a.copy()
            # Four contact crescents and a recessed thumb web. Colour projection is
            # restricted to skin; the baked source shaft is never a texture donor.
            xx=self.x;yy=self.y
            if self.name in ('drive','catch','sweep'):
                v=clamp((yy-2.2+.25*xx)/10)
                shade=0.
                for a0,b0 in zip(self.pads,self.pads[1:]):
                    mx,my=(np.array(a0)+b0)*.5
                    shade+=.245*oval(GRIDX,GRIDY,mx,my-1.7,1.25,5.9)
                shadow=.148*clamp((yy+.1*xx-6)/14)+.112*clamp((-xx-5)/15)+shade*v
                if self.name=='sweep':
                    shadow+=.14*clamp((-xx-.7*yy-1)/12)
            elif self.name=='lift':
                shadow=.11*clamp((yy+4)/21)+.16*clamp((xx-2)/7)
                shadow+=.12*oval(xx,yy,7,5,4,14)
            else:
                shadow=.062*clamp((yy-2)/13)+.125*clamp((-xx-8)/9)
                shadow+=.135*oval(xx,yy,-5,7.7,6.5,2.4)
                for p,q in zip(self.pads,self.pads[1:]):
                    mx,my=(np.array(p)+q)*.5
                    shadow+=.154*oval(GRIDX,GRIDY,mx,my+1.4,.99,3.3)*(1-self.visible['thumb'])
            shadow+=.28*clamp((self.cuff-11+.009*self.cross**2)/7)
            x[:,:,:3]*=1-shadow[...,None]
            # Recover the knuckle highlights and skin grain of the live action.
            a0=self.valid*(.32+.48*clamp((np.abs(self.lateral)-5)/5))
            if self.name in ('drive','catch','sweep'):
                a0=self.valid*(.54+.32*clamp((8-yy)/13))
            if self.state=='bare':a0*=.49
            if self.name=='lift':a0*=.39
            if self.name=='reverse':a0*=.58
            x[:,:,:3]=x[:,:,:3]*(1-a0[...,None])+self.capture*a0[...,None]
            # Add small highlights to the visible finger pads AFTER texture
            # projection. Keep dark gaps between pads in the projected image.
            a=F(np.stack(self.pads))
            x1=np.zeros_like(xx)
            if self.name!='lift':
                direct=self.name in ('sweep','catch','drive')
                view=.66 if self.name=='low' else .95
                for h,(px,py) in enumerate(a):
                    x1+=(.091 if direct else .124)*oval(GRIDX,GRIDY,px-.95,py-(3.1 if direct else .95),3.25,4.4 if direct else 2.72)
                    if h==3:continue
                    ex,ey=(a[h]+a[h+1])*.5
                    x1-=(.155 if direct else .251)*oval(GRIDX,GRIDY,ex+.22,ey+(1.05 if not direct else -.60),1.22,4.55 if direct else 3.6)
                if self.name in ('reverse','low'):
                    tx,ty=self.thumb
                    # An opposed thumb hides finger creases. Project an
                    # occlusion shadow outside its silhouette, not over it.
                    over=self.visible['thumb']
                    soft=cv.GaussianBlur(over,(0,0),1.23*S)
                    x1*=1-over
                    x1-=.36*(1-over)*soft*clamp((yy+4.)/7.)
                    x1+=.068*oval(GRIDX,GRIDY,tx-.65,ty-1.25,3,3.22)
                    x1-=.148*oval(GRIDX,GRIDY,tx+.88,ty+3.05,3.95,1.23)
                    if self.i==68 and self.grasp:
                        x1-=.139*oval(xx,yy,-1.65,1.95,2.35,5.65)
                        x1+=.138*oval(xx,yy,-4.,8.95,6.9,2.56)
                        x1+=.078*oval(xx,yy,3.9,3.6,3.2,6.4)
                x[:,:,:3]*=1+view*x1[...,None]
            if self.name=='lift':
                # Read the crease between the four actual curved surfaces.
                # The shadow terminates where the opposing thumb covers it.
                zones=self.creases
                fold=np.zeros_like(xx)
                for u0,u1 in zip(zones,zones[1:]):
                    fold+=np.minimum(1.,cv.GaussianBlur(u0,(0,0),1.16*S)*cv.GaussianBlur(u1,(0,0),1.16*S)*3.)
                thumb=self.visible['thumb']
                above=cv.GaussianBlur(thumb,(0,0),1.55*S)
                shade=fold*(1-thumb)
                # Preserve silhouette alpha and the three contact radii.
                strength={'halberd':1.,'sword':.83,'bare':.36}[self.state]
                recovery=clamp((1.47-self.blur)/.62)
                gain=-.105*shade-.208*(1-thumb)*above
                gain+=.03*(1-shade)*clamp((2-xx)/4)*clamp((17-np.abs(yy))/4)
                gain+=.058*thumb*clamp((-yy+2)/6)
                # The heel sits farther away than the tip, especially on the lift.
                # Taper the shadow back into the recorded wrist colour.
                web=(1-thumb)*clamp((xx-3)/7)*clamp((19-xx)/6)*clamp((14-yy)/9)
                gain-=.09*web+.16*(1-thumb)*above*clamp((xx-2)/4)
                gain+=.035*thumb*oval(GRIDX,GRIDY,self.thumb[0],self.thumb[1]-1,5.8,3.6)
                # The thumb folds over the four fingers. A slim crease
                # under its lip leaves the outer alpha and grip radii alone.
                tx0,ty0=self.thumb
                seam=clamp((yy+14)/6)*clamp((20-xx)/6)
                rim=cv.GaussianBlur(thumb,(0,0),.84*S)
                gain-=(.235*(1-thumb)*above+.18*thumb*(1-rim))*seam
                gain+=.082*thumb*oval(GRIDX,GRIDY,tx0+2.5,ty0-1.24,6.0,3.4)
                gain-=.18*thumb*oval(GRIDX,GRIDY+.075*(GRIDX-tx0-1.4)**2,tx0+1.9,ty0+4.9,7.2,2.7)
                gain+=.055*thumb*oval(xx,yy,13.5,-12.5,4.5,2.6)
                gain+=(.047*clamp((-xx-5)/7)-.017)*(1-thumb)*(1-shade) # Film lights on the outer pads
                gain+=.059*shade*(1-thumb)
                x[:,:,:3]*=1.+(strength*(.5+.5*recovery)*gain)[...,None]
            x[:,:,:3]*=x[:,:,3:]/255
            if self.name=='lift':
                # The silhouette, wrist alpha and coverage of the shaft keep
                # the same footprint. Preserve narrower, high-frequency folds
                # in the opaque interior at low angular velocity.
                fine=cv.GaussianBlur(x,(0,0),self.blur*S*.54)
                x=cv.GaussianBlur(x,(0,0),self.blur*S)
                blend=clamp((x[:,:,3:]-238)/17)*(.79 if self.grasp else .41)*recovery
                x[:,:,:3]+=(fine[:,:,:3]-x[:,:,:3])*blend
            else:
                x=cv.GaussianBlur(x,(0,0),self.blur*S)
            x=cv.resize(x,(R*2,R*2),interpolation=cv.INTER_AREA)
            x[:,:,:3]*=255/np.maximum(.0001,x[:,:,3:])
            x=u8(x);x[x[:,:,3]==0]=0
            return x
        assert len(self.pads)==4 and self.thumb
        return smooth(self.back),smooth(self.top),dict(thumb=self.thumb,digits=self.pads,opening=self.radius,aspect=self.name,hand=channel(self.i))

    def turn(self):
        # Palm toward the camera. B is the complementary left-handed grip.
        x,y=self.x,self.y;c=self.grasp
        low=self.name=='low'
        wristX=6 if self.i in (67,68) else 11
        # Base of the thumb and heel. The wrist at the top right is inside the cuff.
        heel=[-18,-3,-14,-10,-5,-17,4,-21,wristX+1,-19,wristX+6,-13,17,-7,
              13,0,14,9,8,14,-7,14,-16,8]
        if self.i in (67,68):heel=[-21,-3,-17,-11,-8,-19,1,-21,12,-18,17,-11,16,-4,15,3,15,12,4,15,-11,13,-19,7]
        if low:heel=[-14,0,-11,-8,-6,-13,5,-19,13,-22,18,-16,20,-9,16,-5,13,0,13,10,5,18,-9,16,-14,8]
        # The pole lies across the pad, not across the four fingertips.
        self.region(heel,.63-.017*y-.13*oval(x,y,15,-18,7,8)+.084*oval(x,y,-4,-12,12,8),
                    False,shadow=.103,tex=.66)
        width=(.91 if low else 1.)*(.92+.08*c)
        dx=-2 if self.i in (67,68) else 0
        self.region([-14,-3,-3,-6,12,-2,14,11,9,16,-8,16,-15,10],
             .39-.009*y+.10*oval(x,y,1,9,15,7),False,.096)
        # Index, middle, ring and little finger return from the far side of the shaft.
        for k,base in enumerate([-12.9,-4.45,4.3,12.0]):
            u=base*width+dx*.32
            high=[-3,-6,-6.2,-2.8][k]*(1-c)+([9.8,8.1,6.0,7.4][k]+(self.radius-7.3)*.73)*c
            bot=[14.5,17.2,16.7,14.5][k]-(1-c)*1.35+(.55 if low else 0.)
            w=width*[4.5,5.55,5.19,4.4][k];shift=(.6-k*.65)*(1-c)
            tip=u+shift
            # Avoid a self-intersecting fingertip when the broad shaft
            # masks most of a projected pad on the smaller left hand.
            if low and c and k==0:
                high-=1.
                bot-=.15
            height=bot-high
            flank=min(5.,.55*height)
            turnIn=min(1.76,.206*height)
            arc=[tip-w,high+flank,tip-w*.67,high+min(1.,height*.22),tip+.2,high,
                 tip+w*.76,high+min(1.45,height*.25),tip+w,high+flank,u+w*.79,bot-turnIn,
                 u+.2,bot,u-w*.78,bot-turnIn]
            val=.402+.34*oval(x,y,tip+.3,high+2.2,w*1.11,4.6)+.076*oval(x,y,u,10.5,7,7)
            val=val-.11*clamp((y-bot+5)/6)-.045*(k==0)-.03*(low)
            # At small scale, delineate the folds with cast shadow instead of an ink outline.
            val-=.077*oval(x,y,tip,high+5.1,3,.98)
            self.region(arc,val,True,.12,tex=.29)
            self.pads.append(self.point(tip,high+2.7))
        # When the shaft recedes directly behind the turned wrist (F68)
        # the pad itself is visible on the far edge of the thumb. Close
        # that web with a curved saddle, covering the projected cut plane.
        if self.i==68 and c:
            left=.55-(1-c)*1.05
            edge=[left+.9,-14,9,-17,15,-11,15,-6,14,1,15,7,10,10,2,10,
                 left-1.4,7,left,3,left+1,-1,left-1,-5,left-2.7,-10]
            form=.665-y*.014-.14*oval(x,y,1,5,5,4)+.105*oval(x,y,5,-6,8,7)
            self.region(edge,form,True,.09,tex=.34)
        # Thumb curves across the near surface, with its nail at the end.
        u=(-1.7 if self.i<=65 else .15)
        if self.i in (58,67):u=3.5
        if self.i==68:u=.65
        if low:u=-.75
        if self.i in (8,9):u+=2.1
        tx=u-(1-c)*7.35-1.45*c
        ty=(9.1+1.75*(self.radius-7.3)*.36) if c else 4.7
        if self.i==67:ty-=1.4
        if self.i==68:ty-=.48
        if low:ty+=.75
        if self.i in (8,9):ty+=1.2
        top=[u-6,-8,u-4,-13,u+3,-16,u+10,-14,u+12,-8,u+6,-4,tx+4.6,ty-4,
             tx+3.4,ty-.3,tx,ty+1.1,tx-3.1,ty+.2,tx-4.6,ty-3.6,tx-4.6,ty-7]
        if self.i==68 and c:
            top=[-12,-11,-5,-15,5,-16,12,-14,14,-7,12,1,9,7,5,11,1,12,
                 -4.8,11.2,-11,9.6,-9,6.2,-5.6,4.5,-5.,1.9,-5.6,-3.5,-8,-6]
            tx=-1.9;ty=8.7 if self.state=='halberd' else 7.4
        if not c:top=[-13,-9,-6,-14,4,-16,12,-11,9,-5,tx+5,ty-.8,tx+1,ty+1.8,
                      tx-3,ty+.9,tx-5,ty-2.2,tx-4.6,ty-6]
        # Blend the thumb root into the palm instead of drawing an extra joint.
        val=.71-.014*y+.092*oval(x,y,u,-7,7,11)+.065*oval(x,y,tx,ty-2.6,3,2.2)
        val-=.12*oval(x,y,u+6,ty-6,4,5)+.11*oval(x,y,tx,ty+2,8,4)
        if self.name=='reverse' and c:
            val-=.118*oval(x,y,tx+4.9,ty-1.4,1.79,5.7)
        self.region(top,val,True,.096,tex=.25,label='thumb')
        self.thumb=self.point(tx,ty-2.2)

    def lift(self):
        # The fingers curl horizontally around a nearly vertical grip.
        x,y=self.x,self.y;c=self.grasp
        v=self.i
        r=1 if v in (14,15,16,17,38,39) else .66 if v in (18,19,40) else .26
        # Forearm turns in toward the face on the last two frames of the lift.
        self.region([-16,-7,-10,-15,6,-15,17,-16,21,-10,22,1,20,10,15,17,8,21,-3,20,-13,14],
           .5-.014*y-.13*oval(x,y,7,2,12,16)+.13*oval(x,y,18,2,7,14),False,.12,tex=.47)
        # All four tips are in front. Different lengths make a curved edge, never a straight comb.
        self.creases=[]
        for k in (3,2,1,0):
            cy=[-13.5,-4.65,4.25,12.65][k]
            start=[-15.8,-18,-18.1,-15.35][k]+(1-c)*1.28+(1-r)*.6
            end=[4.9,7.3,7.1,3.45][k]+(1-r)*4.1+(1-c)*1.65
            slope=[4.95,2.4,.1,-1.75][k]-.33
            mid=(start+end)*.5
            h=[5.55,5.38,5.07,4.55][k]
            v0=cy-.41*slope;v1=cy+.59*slope
            curve=[start,v0+.1,start+2.3,v0-h*.78,mid-3,cy-h,end-3,v1-h*.75,end,v1-1,end-.1,v1+2,
                   end-2.6,v1+h*.76,mid+1,cy+h*.92,start+3.3,v0+h*.9]
            d=y-cy-slope*(x-mid)/max(end-start,1)
            value=.48+.385*oval(x,d,mid-2,-1.8,16,h*.92)+.061*oval(x,d,end-2,-.9,4,3.4)-.067*clamp(d/h)
            if k==3:value-=.064
            self.region(curve,value,True,.147,tex=.34)
            self.creases.append(self.contour(curve))
        # Index through little finger stored in anatomical order even when painted far to near.
        for k in range(4):
            self.pads.append(self.point([.1,3.2,3.35,.65][k]+(1-r)*6.+(1-c)*1.55,[-10.6,-3.4,4.3,11.85][k]))
        tx=.0+1.65*c+(1-r)*7.4-(1-c)*6.8
        ty=-6.4-(1-r)*1.35+6.8*(1-c)
        tip=[tx-2,ty-1.5,tx+1,ty-5.5,12,-16,17,-15,20,-10,20,-4,16,1,11,1,tx+4,ty+4,tx,ty+3.3]
        if c<.1:tip=[tx-2.8,ty-2,tx+1,ty-6,11,-14,17,-11,20,-4,17,4,13,6,6,4,tx+3,ty+5,tx-1,ty+3]
        elif r<.5:tip=[tx-1,ty,tx+2,ty-5,14,-14,18,-12,20,-6,18,-1,16,0,tx+3,ty+4]
        self.region(tip,.53+.331*oval(x,y,tx+4,ty-3,8.1,7.5)-.14*clamp((y-ty)/5),True,.08,label='thumb',tex=.3)
        self.thumb=self.point(tx+2.9,ty-.25)

    def dorsum(self):
        # At the strike the camera sees the back of the hand. Four knuckles
        # fold down, with the far thumb curling behind the grip at its leading end.
        x,y=self.x,self.y;c=self.grasp
        sweep=self.name=='sweep';catch=self.name=='catch';tight=1-c
        v=self.i
        if sweep:
            shape=[-21,-4,-15,-8,-8,-14,-3,-20,7,-18,16,-10,21,-2,20,8,11,16,-5,19,-14,11]
            if 78<=v<=80:
                shape=[-21,-6,-16,-13,-7,-18,1,-19,10,-14,18,-7,20,1,17,9,9,14,-4,16,-17,9]
            topXs=[15,8,-.25,-8.2];baseY=[7.8,11.7,14.4,13.2];lean=3.5
        elif catch:
            shape=[-20,-6,-17,-14,-8,-19,4,-20,15,-15,21,-7,20,2,15,11,1,15,-14,12,-19,6]
            topXs=[14.25,5.2,-4.3,-13.1];baseY=[11.5,13.1,12.9,10.5];lean=1.7
        else:
            shape=[-21,-7,-14,-10,-6,-16,-3,-21,3,-22,13,-16,18,-8,15,-4,12,6,10,15,-2,17,-16,13,-21,5]
            topXs=[10.2,1.7,-7.3,-15.1];baseY=[14.95,15.1,14.4,11.4];lean=1.25
        tx=19.4 if not sweep else 17.7
        ty=-1.6 if not sweep else -1.4
        if catch:tx=19;ty=4
        tx-=tight*4.35;ty+=tight*2.8
        # The small outer arc of the thumb is behind the hilt.
        self.region([-1,-14,6,-17,15,-13,tx+1,-7,tx+2,ty+.2,tx-1,ty+3.7,
                     tx-6,ty+.75,10,1,3,6,-2,1],
                    .62-.018*y+.042*oval(x,y,tx-1,ty,5,3),False,.14,tex=.43)
        self.thumb=self.point(tx-.3,ty-.8)
        # Four tips curve back beneath the palm. The lateral breaks are deliberately soft.
        for j,(u,w0) in enumerate(zip(topXs,baseY)):
            w=w0-tight*2.12
            width=[4.38,5.05,4.88,4.08][j]-.22*tight
            u-=1.0*tight if j<2 else -.66*tight
            ux=u-lean
            radius=width
            btm=w+[4.9,4.83,4.1,3.2][j]-.5*tight
            if sweep:btm-=.8
            self.region([ux-radius,w-10,ux-radius+.9,w-14,ux+radius,w-12,u+radius,w-2,
                         u+radius-.6,btm-2.1,u+.75,btm,u-2.9,btm-1.1,u-radius,w-.4],
                     .49+.19*oval(x,y,u-.25,w-4,5.6,10.2)-.11*clamp((y-w)/5),True,.091,tex=.54)
            self.pads.append(self.point(u,w))
        arm=.69-.0095*y+.128*oval(x,y,4,-6,14,12)-.098*oval(x,y,-17,-9,9,13)
        if sweep:arm-=.031
        # Use the exposed skin of this frame. Extend only across the foreshortened side.
        mask=self.contour(shape)
        line=10.9-(.24*x if sweep else -.025*x)-1.6*tight
        if sweep:line-=.6
        # Fade through the common metacarpal surface to avoid engraved parallel lines.
        grad=clamp((line-y+3)/9)
        keep=[self.top.copy(),self.back.copy()]
        self.region(shape,arm,True,.102,tex=.72)
        for surf,pre in zip((self.top,self.back),keep):
            w=clamp((1-grad)*pre[:,:,3]/255*mask)
            surf[:]=(1-w[:,:,None])*surf+w[:,:,None]*pre

def art(i,src,state):
    palm=Hand(i,state)
    palm.sample(src)
    if palm.name in ('low','reverse'):palm.turn()
    elif palm.name=='lift':palm.lift()
    else:palm.dorsum()
    return palm.finish()


def prepalm(i,tile):
    """Restore only the strip hidden by the first take's hand and handle."""
    name=family(i)
    y,x=np.mgrid[-R:R,-R:R].astype(F)
    # New socket is at (0,0). Restore every hidden handle end even at opened fingers.
    c,s=delta(i);u=x+c;v=y+s
    neg=(60,106,51)
    if name=='low':
        outer=((u>=4)&(v>=-4))|((u>=10)&(v>=-11))|((u>=-4)&(v>=11))
        outer|=(u>=-12)&(v>15)&(u+v>11)
        # Restore the source edge under the fur in front of the left-handed wrap.
        near=(u*u+v*v<21*21)&(v>-11)&(u<8)
        tint=cv.inpaint(tile,np.uint8(near)*255,4,cv.INPAINT_NS)
        tile[near]=tint[near]
        # Keep the source edge of the black bracer.
        tile[outer]=neg
        # Interior gaps expose the far red lining of the armour at the body side.
        inner=(v>=-5)&(u>=-12)&(u<1)&(v<=18)
        s0=clamp((u+12)/7)*clamp((18-v)/5)*clamp((v+5)/7)
        weight=s0*inner
        tile[:]=u8(tile*(1-weight[:,:,None])+np.array([76,39,36])[None,None,:]*weight[:,:,None])
        tile[outer]=neg
        # Remove the rectangular fringe of the original left-hand patch. This
        # leaves the curved wrist exposed rather than cropping the bracer flat.
        cut=np.interp(v,[-32,-27,-21,-17,-14,-9,-3,8,14,25,36],
                         [14,11.5,11.2,6.,3.,-.5,-3.,-5,-9,-10,-10])
        if i in (7,8,9,82,83,84):cut+=np.clip((-9-v)/10,0,1)*3.2
        tile[(u>cut)&(u<35)&(v>-29)]=neg
        tile[(v>=10)&(v<25)&(u>=-12)&(u<=4)&(v>10-(u+4)*.6)]=neg
    if name in ('drive','sweep') or i==69:
        if 23<=i<=33 or 46<=i<=55 or 70<=i<=80 or i in (22,45,69):
            r=np.hypot(u,v)
            a=((u>=4)&(v>-14)|((v>6)&(u>=-14)))&(r<28)
            if i in (23,24,25,45,46,47):a&=(u>6)|(v<10)
            if i in (22,45):a&=(u>4)|(v<8)
            if i in (69,):a&=(u>1)|(v<10)
            if i in (54,55):a&=(v<18)|(u>3)
            if 70<=i<=80:a|=((v>=6)&(u>=-16)&(u<16)&(v<=25))
            tile[a]=neg
            if 70<=i<=80:tile[(u>=-12)&(v>1)&(v<35)]=neg
            if 23<=i<=33 or 46<=i<=55:
                edge=(u>=7)&(v>=-13)&(v<=23)&(u<=30)
                if i in (23,24,25,46,47):edge&=(v<17+u*.48)
                tile[edge]=neg
        if i in (56,57,81):
            # Source bracer borders a second hand or the clasp at the very edge.
            zone=(v>=-10)&(u>-12)&(np.hypot(u,v)<21)
            if i==81:zone&=u<14
            patch=cv.inpaint(tile,np.uint8(zone)*255,3,cv.INPAINT_NS)
            tile[zone]=patch[zone]
    if i in (10,11,12,13,34,35,36,37,42,43,44,57,81):
        # Rebuild the interior behind each curled fist from neighbouring cuff and mantle.
        zone=(np.hypot(u,v)<23)&(v>(-13 if i not in (13,37,42,43,44) else -22))
        if i in (13,37,42,43,44):zone&=v<14
        if i in (10,11,34,35,36):zone|=(v>3)&(v<=22)&(u>=-20)&(u<=19)
        if i in (12,13):zone&=(u>=-11)&(v<=13)
        if i==81:zone&=u<14
        patch=cv.inpaint(tile,np.uint8(zone)*255,3,cv.INPAINT_NS)
        tile[zone]=patch[zone]
    if i in (12,13,14,15,16,17):
        tile[(u<=-6)&(v<17)&(v>=-26)]=neg
        if i>=14:tile[(u+v<=-6)&(v<12)&(u<21)&(u>-24)]=neg
    if i in (18,19,20,21,38,39,40,41):
        # Erase the old outline where the actuator now curls further inward.
        zone=(np.hypot(u,v)<22)&(v<13)
        patch=cv.inpaint(tile,np.uint8(zone)*255,4,cv.INPAINT_NS)
        tile[zone]=patch[zone]
    # At the wrist we recover the silhouette in local coordinates. Keep the
    # garment falling diagonally below the hand and round off the metal bracer.
    if i in (22,23,24,25,45,46,47):
        if i in (23,24,25,46,47):
            # The exposed fur runs from lower left to lower right. The old
            # straight clear-out stopped in the centre of its edge.
            rise={23:27,24:20.4,25:34,46:38,47:38}[i]
            line=rise+.50*u
            fade=clamp((v-line+1.2)*.58)*clamp((u+14)/10)
            if i in (23,24,25):
                j,k=np.mgrid[:R*2,:R*2].astype(F)
                ex=cv.remap(tile,np.clip(k-24,0,2*R-1),np.clip(j-11,0,2*R-1),cv.INTER_LINEAR)
                zone=(u>=-6)&(u<=16)&(v>=8)&(v<36)
                tile[zone]=u8(ex*fade[:,:,None]+np.array(neg)[None,None,:]*(1-fade[:,:,None]))[zone]
            # Blend the cut of the old hand along the real outer edge.
            tile[(u>=-5)&(v>9)&(v<line-2)&(v<31)&(u<23)]=neg
        else:
            tile[(u>=2)&(v>3)&(v<30)&(u<16)]=neg
    if 23<=i<=33 or 46<=i<=55:
        # Exposed green to the right of the bracer. Clear stale skin above
        # the thumb while preserving the gold overhang at the wrist.
        tile[(v<-4)&(u>np.clip(-.71*v-10,1,23))&(v>-29)]=neg
        if i in (26,27,28,29,30,31,32,33,46,47,48,49,50,51,52,53,54,55):
            tile[(v>7)&(v<28)&(u>=-14)&(u<28)]=neg
    if i in (78,79,80):
        tile[(u+12>0)&(v>-26-.61*u)&(v<3)]=neg
        tile[(u>=9)&(v>-24)&(v<28)]=neg
    if i in (12,13):
        tile[(u<-3)&(u+v<-19)&(v<-6)&(v>=-24)]=neg
    if i in (18,19,20,38,39,40,41):
        # Heal the edge of the former fist inside the soft background strand.
        w0=((v<12)&(np.abs(u)<22)&(np.hypot(u,v)<23))
        shifted=cv.remap(tile,F(np.clip(x+R+np.sign(u)*11,0,2*R-1)),F(np.clip(y+R-5,0,2*R-1)),cv.INTER_LINEAR)
        fe=clamp((v*-1+18)/7)*clamp((24-np.hypot(u,v))/5)*w0
        tile[:]=u8(shifted*fe[:,:,None]+tile*(1-fe[:,:,None]))
    if i==68:
        mask=(np.hypot(x,y)<25)&(y>-10)
        im=cv.inpaint(tile,np.uint8(mask)*255,3,cv.INPAINT_NS)
        tile[mask]=im[mask]

def over(dst,src):
    a=src[:,:,3:4].astype(F)/255
    b=dst[:,:,3:4].astype(F)/255*(1-a)
    rgba=np.empty_like(src)
    rgba[:,:,:3]=u8((src[:,:,:3]*a+dst[:,:,:3]*b)/np.maximum(a+b,1.e-6))
    rgba[:,:,3:4]=u8((a+b)*255)
    rgba[rgba[:,:,3]==0]=0
    return rgba

def surfaces(i,src,body):
    """The aperture is on the wrist-palm bone. State tiles hold skin, never the rod."""
    x,y=center(i)
    w=np.s_[y-R:y+R,x-R:x+R]
    ground=body[w].copy()
    if 58<=i<=68:
        # A short aliased seam on the filmed upper edge of the bracer
        # crosses dark cloth, never the foreground knuckles. Preserve alpha.
        yy,xx=np.mgrid[-R:R,-R:R].astype(F)
        fall=oval(xx,yy,-15,-18,14,6) if i==58 else oval(xx,yy,-14,-12,8.5,8.6)
        rgb=ground[:,:,:3]
        smoothed=cv.GaussianBlur(rgb,(7,7),1.13)
        if i>58:
            # Keep the colour transition within the red cloak. The edge of
            # the recorded thumb had a tiny pale step on the diagonal.
            extra=clamp((xx*-1-4)/8)*clamp((yy+22)/6)*clamp((-yy+1)/10)
            blend=extra*(.5 if i<67 else .3)
            nz=cv.remap(rgb,F(np.maximum(R+xx-2.8,0)),F(np.maximum(R+yy-2.85,0)),cv.INTER_LINEAR)
            smoothed=u8(F(smoothed)+(F(nz)-smoothed)*blend[...,None])
        rgb[:]=u8(rgb+(F(smoothed)-rgb)*fall[...,None])
    outlines=[]
    tiles={}
    info={}
    for opt in ('bare','sword','halberd'):
        back,top,landmarks=art(i,src,opt)
        outlines.append(back[:,:,3])
        info[opt]=landmarks
        palm=over(ground,back)
        if opt=='bare':body[w]=palm
        else:
            tiles[opt]=(palm,top)
    union=np.maximum.reduce(outlines)>0
    fore=np.zeros(body.shape[:2],np.uint8)
    fore[w]=np.uint8(union)*255
    for base,top in tiles.values():
        base[~union]=0
        assert not np.any(top[:,:,3][~union])
    return fore,tiles,info

def append_cells(atlas,tiles,info):
    # Four independent contacts at the foot of this exposure's existing body atlas.
    # No extra network resources. Render coordinates are local to the current palm.
    y0=len(atlas)+2
    size=2*R
    cells={}
    pad=np.zeros((size+4,atlas.shape[1],4),np.uint8)
    x=2
    for state,(pad0,over0) in tiles.items():
        cells[state]={}
        for key,tile in [('pad',pad0),('fingers',over0)]:
            pad[2:2+size,x:x+size]=tile
            cells[state][key]=[x,y0,size,size]
            x+=size+4
    combined=np.concatenate([atlas,pad],axis=0)
    assert combined.shape[0]<=2048 and x<atlas.shape[1]
    return combined,dict(offset=[-R,-R],cells=cells,landmarks=info)

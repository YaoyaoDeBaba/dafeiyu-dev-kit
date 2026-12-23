"""Recover sleeve and background behind the hand. Palm pose and digits are solved in palm.py."""
import cv2 as cv,numpy as np
from isolate import pose,poly,blur,dil
def close(i,src,out,front):
    x,y=pose(i)[0]
    rgb=out[y-48:y+48,x-48:x+48]
    gate=front[y-48:y+48,x-48:x+48]
    # Remove remaining shaft only at the outward rim. Do not cut the cuff.
    yy0,xx0=np.mgrid[-48:48,-48:48];rad=np.hypot(xx0,yy0)
    neg=np.full_like(rgb,(60,106,51))
    def remove(mask):
        rgb[mask]=neg[mask]
    if i<10 or i>=82:
        remove((xx0>=13)&(yy0>=-11)&(yy0<38)&(yy0<xx0+23))
        remove((xx0>=-2)&(xx0<22)&(yy0>13)&(yy0<34)&(xx0+yy0>23))
    if i in (12,13,14,15,16,17):
        remove(((xx0<-12)&(yy0<-1))|((xx0<-7)&(yy0>=-1)&(yy0<28)&(xx0+yy0<10))|((xx0>0)&(xx0<28)&(yy0<-4)&(yy0>-34)&(i>=14)))
        if i in (12,13):remove((xx0<-13)&(yy0<23))
        if 14<=i<=17:remove((xx0+yy0<-7)&(yy0<14))
    if i==13:
        remove((xx0>=12)&(xx0<=22)&(yy0>=-7)&(yy0<=6))
        remove((xx0<-7)&(yy0>15)&(yy0<35)&(xx0-.17*yy0<-12))
    if i==18:
        remove((xx0<6)&(yy0<-7)&(yy0>-29)&(xx0>=-22))
    if i in (18,19,20,38,39,40,41,43,44):
        # One continuous bracer from the same raise. The bottom ring must move
        # with the rest of the arm instead of following the old shaft on the plate.
        sample=src[16,277-48:277+98,368-48:368+85,:3].copy()
        corr=np.zeros(sample.shape[:2],np.uint8)
        poly(corr,np.int32([-6,11,12,4,21,11,31,35,45,60,49,69,43,78,15,86,8,80,1,48,-5,31,-7,17]).reshape(-1,2)+48)
        if i in (43,44):
            # Narrow the patch to the cuff interior in front of the burgundy collar.
            corr[:]=0
            poly(corr,np.int32([-2,9,12,4,21,15,30,40,41,59,43,68,35,72,17,78,12,70,5,43,1,29]).reshape(-1,2)+48)
        a0={18:0,19:-12,20:-18,38:-5,39:-4,40:-3,41:-10,43:-26,44:-47}[i]
        T=cv.getRotationMatrix2D((48,48),a0,.91 if i>=43 else .99)
        T[:,2]+=np.array([-2,0])
        patch=cv.warpAffine(sample,T,(133,146))
        if i>=43:patch=blur(patch,1.55)
        weight=blur(cv.warpAffine(corr,T,(133,146)),1.35).astype(np.float32)[:,:,None]/255
        old=out[y-48:y+98,x-48:x+85]
        old[:]=np.uint8(patch*weight+old*(1-weight)+.5)

    if 22<=i<=33 or 45<=i<=55:
        remove((xx0>=8)&(yy0>=-13)&(yy0<32)&(yy0<=xx0+7))
        if i in (22,45):remove((xx0>=11)&(yy0>-26)&(yy0<13))
    if 58<=i<=68:
        # Recover the dark cloak recess beneath the fingers from a visible sample.
        sub=src[41,456:552,283:379,:3]
        ring=(rad<30)&(yy0>=-6)&(xx0<=21)
        if i in (58,59,60,61,62,63,64,65,66,67):
            weight=blur(np.uint8(ring)*255,3.5)/255
            rgb[:]=np.uint8(weight[...,None]*sub+(1-weight[...,None])*rgb)
    if 69<=i<=80:
        remove(((xx0>=11)&(yy0>-14)&(yy0<31))|((xx0>=-20)&(yy0>=12)&(yy0<26)))
    # Negative space is per pose. A dark grip must not survive a weapon switch.
    if i<10 or i>=82:
        remove((yy0>12)&(yy0<29)&(xx0>=-6)&(xx0+yy0>=14))
        remove((xx0>-2)&(yy0>=24)&(yy0<36))
    if i in (12,13):remove((xx0<-6)&(yy0>0)&(yy0<33)&(xx0+yy0<5))
    if i in (14,15,16,17):remove((xx0<-11)&(yy0<24))

    if i in (22,45):
        remove((yy0<2)&(xx0>4)&(yy0>-26))
    if i in (69,70,71,72,73,74,75,76,77,78,79,80):
        remove((xx0>9)&(yy0>=-17)&(yy0<36))
    if 70<=i<=77:
        # The old haft beneath the bracer should not double as the
        # underside of the forearm. Continue the exposed bracer in the local sleeve frame.
        band=out[y-23:y+26,x-127:x-9]
        v,u=np.mgrid[-23:26,-127:-9]
        bend=[-2,-1,0,1,2,2,2,2][i-70]
        edge=np.interp(u,[-127,-113,-99,-83,-76,-68,-56,-44,-31,-26,-22,-18,-14,-10],
                        [-4,1,4,6,5,3,1,0,1,3,4,6,9,11])+bend
        row0=-13 if i<74 else -8
        z=np.clip((v-row0)/3,0,1)[:,:,None]
        tone=band[row0+21:row0+24].astype(np.float32).mean(axis=0)
        shade=cv.GaussianBlur(tone[None,:,:],(15,1),2.6)
        origin=[640,640,640,640,644,645,643,636][i-70]
        wx=np.clip((u+x-origin+5)/9.,0,1)[:,:,None]
        lower=np.maximum(0,v-row0)/np.maximum(1,edge-row0)
        fade=1-.48*lower+.11*np.exp(-((edge-v-2.8)/1.42)**2)
        material=np.clip(.12+lower*.94,0,1)[:,:,None]
        c=np.clip((tone[None,:,:]*(1-material)+shade*material)*fade[:,:,None],0,255)
        a=np.clip(edge-v+.5,0,1)[:,:,None]
        fill=c*a+(1-a)*np.array([60,106,51])
        z*=wx
        band[:]=np.uint8(band*(1-z)+fill*z+.5)
    if 78<=i<=80:
        remove((xx0<=-13)&(xx0>=-27)&(yy0>-.4+(xx0+24)*.43)&(yy0<21))
    gate[:]=0
    from palm import prepalm,delta,R
    vx,vy=pose(i)[0]+delta(i)
    prepalm(i,out[vy-R:vy+R,vx-R:vx+R])

    if i in (23,24,25):
        # The red lining overlaps the underside of the fist. Recover its
        # original continuous diagonal instead of a cut across an alpha tile.
        lim={23:14.5,24:16.,25:20.}[i]+.444*xx0
        portion=np.clip((yy0-lim+1.7)/2.7,0,1)*np.clip((xx0+22)/8.,0,1)
        portion*=np.clip((48-xx0)/4.,0,1)*np.clip((48-yy0)/6,0,1)
        # At the tips of the old fingertips a two-pixel occlusion is nearer
        # the viewer than the liner. Continue that rim from directly below.
        source=src[i,y-48:y+48,x-48:x+48,:3].copy()
        sample=np.maximum(yy0,np.minimum(23.+.35*xx0,24.)-np.maximum(0,abs(xx0)-12))
        ySample=np.uint8(sample+48)
        source=source[ySample,xx0+48]
        rgb[:]=np.uint8(rgb*(1-portion[:,:,None])+source*portion[:,:,None]+.5)
    if 78<=i<=80:
        # The turn exposes gold above the hand. The original shaft in this
        # angle runs below the wrist, so keep the entire filmed cuff and
        # the narrow strip of skin that leads into the palm. No rod donor.
        yoff={78:0,79:-1,80:-4}[i]
        upper=np.interp(xx0,[-32,-27,-22,-18,-13,-7,0,8,13,18],
              [-11,-10,-9,-7,-3,2,1,-6,-11,-15])+yoff*.56
        weight=np.clip((upper-yy0+.35)/2.55,0,1)*np.clip((xx0+34)/6.,0,1)
        weight*=np.clip((17-xx0)/4.,0,1)*np.clip((yy0+31)/6.,0,1)
        cut=src[i,y-48:y+48,x-48:x+48,:3]
        rgb[:]=np.uint8(rgb*(1-weight[:,:,None])+cut*weight[:,:,None]+.5)

    if i==81:
        # Receiving B fingers peek out behind A on the exposure BEFORE
        # the F82 handoff. Use the left hand, not another right-hand grasp.
        cx,cy=pose(i)[5]
        u,v=pose(37)[5]
        py,px=np.mgrid[-31:24,-32:25].astype(np.float32)
        patch=cv.remap(src[37,:,:,:3].copy(),np.float32(u+px/.61),
                         np.float32(v+py/.61),cv.INTER_LINEAR)
        area=out[cy-31:cy+24,cx-32:cx+25]
        hi=np.clip((px+28)/5,0,1)*np.clip((21-px)/4,0,1)*np.clip((py+30)/6,0,1)*np.clip((22-py)/4,0,1)
        touch=np.clip((px+py+48)/6,0,1)*np.clip((px+19-.62*py)/6,0,1)
        level=np.clip(.86+.008*px,.72,1.)
        a=(hi*touch)[:,:,None]
        area[:]=np.uint8(area*(1-a)+a*patch*level[:,:,None]+.5)

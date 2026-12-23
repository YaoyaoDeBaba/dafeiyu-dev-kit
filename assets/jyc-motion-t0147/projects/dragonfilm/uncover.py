"""R3c: filmed hair belongs to its own exposure.

Reconstruct only underneath the recorded spear. All positions are measured
in the unscaled HappyWan plate. No runtime remap and no baked weapon.
"""
import numpy as np, cv2 as cv
from isolate import pose,poly,ink,dil,H,W
from clean import u8,blur,ramp
F=np.float32
BG=(60,106,51)
def smooth(t):
    t=ramp(t)
    return t*t*(3-2*t)
def xygrid(h,w):
    y,x=np.mgrid[:h,:w].astype(F)
    return np.dstack((x,y))
def pull(a,uv,order=cv.INTER_LINEAR):
    return cv.remap(a,uv,None,order,borderMode=cv.BORDER_REPLICATE)
def localfit(dst,donor,ignore,radius=24):
    """Multi-scale registration using the banks of a hole, not the pole.
    Continue the local displacements smoothly across the missing strip.
    Clip the per-level step so flat green pixels cannot lead the fit.
    """
    hh,ww=ignore.shape
    offset=None
    for scale,iterations,extent in ((.25,7,4),(.5,6,5),(1,4,6)):
        def size(a):
            return cv.resize(a,None,fx=scale,fy=scale,interpolation=cv.INTER_AREA) if scale!=1 else a
        a=F(size(dst));b=F(size(donor));hole=F(size(ignore))/255.
        # Luminance plus red-green contrast. The latter tracks dark wine-red
        # curls on a plate with nearly the same luminance.
        def feature(rgb):
            r,g,b=cv.split(rgb)
            return np.dstack((.45*r+.35*g+.2*b,(r-g)*.72))
        a=feature(a);b=feature(b)
        a=blur(a,.77);b=blur(b,.77)
        wt=1.-ramp(blur(hole,.85)*3)
        h,w=wt.shape
        uv=xygrid(h,w)
        if offset is None:offset=np.zeros_like(uv)
        else:offset=cv.resize(offset*2,(w,h),interpolation=cv.INTER_CUBIC)
        gx=cv.Sobel(b,-1,1,0)*.125;gy=cv.Sobel(b,-1,0,1)*.125
        def box(z,r):
            k=2*r+1
            return cv.blur(cv.blur(z,(k,k)),(k,k))
        for j in range(iterations):
            lut=uv+offset
            ex=pull(gx,lut);ey=pull(gy,lut);diff=a-pull(b,lut)
            conf=wt/(1+.00043*(diff**2).sum(2))
            def dot(u,v):return (u*v).sum(2)*conf
            xx,xy,yy,xv,yv=cv.split(box(np.dstack([dot(ex,ex),dot(ex,ey),dot(ey,ey),dot(ex,diff),dot(ey,diff)]),extent))
            reg=1.64+.013*(xx+yy)
            xx+=reg;yy+=reg
            det=xx*yy-xy*xy
            grad=np.dstack(((xv*yy-yv*xy)/det,(yv*xx-xv*xy)/det))
            new=offset+np.clip(grad,-2.12,2.12)*.92
            # A second wider support propagates the observed drift smoothly
            # through a covered tip, including through the hanging tassel.
            far=box(new,extent+1)
            step=box(new,2)
            w0=(.09+.60*hole)[...,None]
            offset=np.clip(step+(far-step)*w0,-radius*scale,radius*scale)
    return offset
def join(target,donor,hidden,prior=(0,0),reach=25,feather=5):
    """A registered texture sample with local bias correction at the seam."""
    if not hidden.max():return target.copy()
    m=dil(hidden,1)
    extent=cv.distanceTransform(np.uint8(m==0),cv.DIST_L2,5)
    t=smooth((feather+.65-extent)/feather)[...,None]
    warp=localfit(target,donor,dil(m,2),reach)
    uv=xygrid(*m.shape)+warp
    patch=F(pull(donor,uv,cv.INTER_CUBIC))
    wt=smooth((extent-1.2)/2)*smooth((14-extent)/6)
    # Do not copy the pole's brown edge into a clean donor. Correct only the
    # low frequencies of reliable illuminated material on either bank.
    dif=F(target)-patch
    wt*=smooth((76-np.max(np.abs(dif),axis=2))/55)
    w=blur(np.dstack([dif*wt[...,None],wt]),4.1)
    err=np.clip(w[:,:,:3]/(.054+w[:,:,3:]),-26,26)
    patch+=err
    return u8(target+(patch-target)*t)
def restore(src,i,out,bounds,hide,donor=None,shift=(0,0),keep=None,feather=5,reach=25):
    x0,y0,x1,y1=bounds
    cut=np.s_[y0:y1,x0:x1]
    a=src[i][cut][:,:,:3].copy()
    m=hide[cut]
    if donor is not None:
        if isinstance(donor,int):
            dx,dy=shift
            d=src[donor,y0-dy:y1-dy,x0-dx:x1-dx,:3].copy()
        else:d=donor
        c=join(a,d,m,reach=reach,feather=feather)
    else:c=a
    if keep is not None:
        u=F(keep[cut])*.00392156862745
        c=u8(out[cut]+(F(c)-out[cut])*u[...,None])
    out[cut]=c
def canvas():return np.zeros((H,W),np.uint8)
def roi(q,s=2):
    k=canvas()
    poly(k,q)
    return blur(k,s) if s else k
# Rear finial tip, length, tassel. The real projected axis does not run
# through the centre of the (partly foreshortened) hand.
DRIVE={
 28:([257,328,338,368,430,408],[327,367,342,361,351,396,341,426,291,415,272,405,261,387,282,389,306,396],72,(-14,-20)),
 29:([256,328,336,368,430,405],[322,363,341,361,351,398,335,435,287,422,261,415,259,388,293,398,312,392],73,(-14,-18)),
 30:([246,325,328,363,430,404],[316,360,332,354,346,396,328,449,297,454,294,441,254,435,257,415,297,403],74,(-15,-8)),
 31:([244,322,325,358,430,403],[315,358,332,352,351,401,329,452,295,465,291,446,255,448,254,423,298,403],74,(-12,-4)),
 32:([238,316,321,352,431,401],[305,350,325,348,342,398,323,448,297,463,297,438,277,452,256,454,258,430,292,404],75,(-7,3)),
 33:([224,288,302,326,428,393],[294,323,310,325,328,372,325,423,294,441,287,422,271,448,255,448,260,411,279,392,280,360],75,(-5,11)),
 50:([274,348,350,385,430,426],[339,382,359,385,366,428,345,444,296,436,286,412,315,419,323,398],72,(-19,-23)),
 51:([274,348,349,385,430,426],[337,382,358,385,364,428,343,447,294,443,284,418,313,420,321,398],73,(-17,-21)),
 52:([270,348,345,386,430,424],[336,381,354,391,362,425,346,446,320,451,291,445,288,422,310,419,320,404],73,(-14,-16)),
 53:([265,350,338,386,426,423],[331,384,350,390,357,426,338,445,291,444,289,427,308,414],74,(-11,-11)),
 23:([278,402,338,418,416,434], [341,415,355,457,347,455,338,450,328,431],22,(-7,-5)),
 24:([273,358,342,384,422,416], [331,383,352,385,357,418,354,447,339,475,320,472,320,442,325,422],22,(-17,-15)),
 25:([268,327,343,365,430,407], [331,361,349,368,356,409,341,426,300,432,299,403,317,396],69,(0,-30)),
 26:([261,325,341,364,430,407], [333,359,349,364,354,403,335,418,280,403,276,387,298,389,310,394],70,(-6,-24)),
 27:([258,326,338,365,429,408], [329,361,347,363,351,404,331,423,276,402,264,384,283,386,306,394],71,(-13,-24)),
 46:([292,362,357,396,428,424], [349,389,366,390,375,441,363,473,353,478,341,464,347,427],69,(-19,-30)),
 47:([285,346,354,380,431,413], [347,377,363,385,374,420,357,445,344,451,317,431,316,416,333,413],69,(-20,-31)),
 48:([283,347,354,381,432,414], [345,379,364,386,371,426,345,447,312,433,306,416,331,417],69,(-21,-31)),
 49:([281,347,354,381,430,415], [347,379,364,386,371,428,341,437,308,433,301,413,331,419],69,(-22,-30)),
}
def drive(i,src,out):
    line,tassel,j,d=DRIVE[i]
    m=canvas()
    # The finial is broad in the middle. Tighten towards the narrow shaft.
    ink(m,line,20)
    ink(m,line[:4],30)
    poly(m,tassel)
    if i==23:
        ink(m,[336,424,345,455],17)
    keep=roi([13,210,385,209,451,265,468,327,468,445,424,481,376,508,53,521,13,486],2)
    if i in (28,29,30,31,32,33,50,51,52,53):
        # Stay above the donor's moving weapon. The lower tip of the
        # *recorded* tassel can approach the upper edge of that weapon.
        dx,dy=d
        donor=src[j,181-dy:540-dy,-dx:490-dx,:3].copy()
        bottom=469+dy-181
        donor[bottom:]=donor[bottom-1]
        restore(src,i,out,(0,181,490,540),m,donor,None,keep,5,26)
    else:restore(src,i,out,(0,181,490,540),m,j,d,keep,6,31)
def lift(i,src,out):
    g,t,b=pose(i)[:3]
    m=canvas()
    lines={14:[160,496,206,455,291,362,371,276],15:[174,548,215,488,289,383,368,276],
           16:[176,584,223,507,290,399,368,277],17:[188,620,233,534,293,419,369,277]}
    ln=lines[i]
    ink(m,ln,26 if i!=14 else 30)
    ink(m,ln[:4],32)
    if i==14:poly(m,[194,371,213,370,216,448,210,457,197,451,195,412])
    if i==15:poly(m,[187,432,202,436,222,474,213,493,195,476])
    if i==16:poly(m,[198,486,209,477,222,489,223,510,199,512])
    keep=roi([60,293,309,296,343,307,357,352,388,415,299,518,274,560,222,593,85,582],3)
    # The point sweeps out of the lower hair at F16–17.
    if i==17:poly(m,[179,574,251,504,229,544,229,606,181,623])
    dx=[7,16,22,30][i-14];dy=[0,2,5,8][i-14]
    # F12's original pole is above this set of locks. Exclude it from the solve.
    d=src[12,266-dy:640-dy,50-dx:406-dx,:3].copy()
    d[:63]=BG
    restore(src,i,out,(50,266,406,640),m,d,None,keep,5,29)
    poly(out,[267,286,329,284,344,300,342,322,316,332,273,329],BG)
    if i==14:
        clear=roi([358,315,378,350,383,369,344,364,320,361],2)
        restore(src,i,out,(284,267,417,443),canvas(),keep=clear)
def idle(i,src,out):
    # The two ends of the shot expose opposite sides of this silver loop.
    # F00 sees the upper arc; in F95 the pole is 24 px higher and the
    # lower arc is exposed. Fill the 6 px band in between along the lock.
    x0,y0,x1,y1=264,155,478,403
    uv=xygrid(y1-y0,x1-x0)
    u,v=(uv+[x0,y0]).transpose(2,0,1).astype(F)
    cut=np.s_[y0:y1,x0:x1]
    side=v-(277+.746*(u-365))
    top=src[0][cut][:,:,:3].copy()
    lower=src[95][cut][:,:,:3].copy()
    # Compress the corridor on the y axis, keeping both real banks.
    lut1=uv.copy();lut1[:,:,1]-=np.maximum(0,side+9)*.82
    lut2=uv.copy();lut2[:,:,1]+=np.maximum(0,8-side)*.76
    a=pull(top,lut1,cv.INTER_CUBIC);b=pull(lower,lut2,cv.INTER_CUBIC)
    donor=u8(a+(F(b)-a)*smooth((side+5)/10)[...,None])
    # This ribbon is in front of BOTH passes. Its centreline survives
    # either recording, so keep its real profile without compressing it.
    offset=v-(299.7-.535*(u-378))
    blend=smooth((u-369)/15)*smooth((394-u)/14)
    dr=lower+(F(top)-lower)*smooth((u-376)/8)[...,None]
    weight=smooth((u-354)/13)*smooth((offset+8)/5)*smooth((8+blend*6-offset)/4)
    donor=u8(donor+(dr-donor)*weight[...,None])
    bare=smooth((u-372)/3)*smooth((385-u)/5)*smooth((-offset-3)/3)*smooth((offset+19)/6)
    donor=u8(donor+(F(BG)-donor)*bare[...,None])
    left=smooth((u-343)/9)*smooth((u-351)/7)
    # Limit this erase to the obstructed y band. Keep the underside curl.
    tower=(1-left)*smooth((303-v)/15)
    donor=u8(donor+(F(BG)-donor)*tower[...,None])
    # The anchor follows this curl, never the eyes, which turn sooner.
    dx,dy={5:(0,-1),6:(2,-2),7:(5,-4),8:(7,-2),9:(8,1),82:(-4,9),83:(-9,5),84:(-14,1),
        85:(-21,-10),86:(-24,-19),87:(-22,-20),88:(-17,-20),89:(-13,-18),90:(-10,-15),
        91:(-7,-10),92:(-5,-7),93:(-3,-3),94:(-2,-2),95:(0,-2)}.get(i,(0,0))
    donor=pull(donor,uv-F([dx,dy]))
    g,t,b=pose(i)[:3]
    mids={0:289,1:289,2:289,3:289,4:289,5:287,6:282,7:279,8:280,9:283,
          82:316,83:304,84:296,85:279,86:267,87:266,88:265,89:264,90:263,91:263,92:263,93:264,94:264,95:265}
    slope=(g[1]-b[1])/(g[0]-b[0])
    y=mids[i]
    end=409 if i not in (82,83,84,85) else 403
    m=canvas()
    ink(m,[270,round(y-95*slope),end,round(y+(end-365)*slope)],28)
    if 82<=i<=85:ink(m,[377,round(y+12*slope),413,round(y+48*slope)],21)
    # The original ribbons end before the curls. Keep a continuous negative
    # field under them and join the native silhouette outside the shaft.
    keep=roi([299,177,456,158,468,353,441,383,303,393,276,350,292,299,309,261],2)
    if i>=82 and i<=85:
        keep=roi([268,221,443,155,469,230,455,387,289,393,271,309],2)
    if 82<=i<=85:
        # The recorded rear pole ends in fur on this hand-off. F80's
        # shoulder shows clean clumps in place of F00's golden collar.
        dy=[4,0,-5,-10][i-82]
        shoulder=src[80,y0-dy:y1-dy,x0+24:x1+24,:3].copy()
        fur=smooth((u-386)/14)*smooth((v-282)/21)
        donor=u8(donor+(F(shoulder)-donor)*fur[...,None])
    restore(src,i,out,(x0,y0,x1,y1),m,donor,None,keep,4,22)
    if 82<=i<=85:
        v,u=np.mgrid[314:513,120:477].astype(F)
        w=smooth((v-[370,350,339,327][i-82]-np.maximum(0,u-360)*.36)/7)
        w*=smooth((505-v)/10)
        cut=np.s_[314:513,120:477]
        out[cut]=u8(out[cut]+(F(src[i][cut][:,:,:3])-out[cut])*w[...,None])
    # Avoid any cut-off ribbon entering from the extreme left at the join.
    poly(out,[259,189,321,202,323,261,314,285,288,306,260,293],BG)
def hem(i,src,out):
    """Keep the exposed skirt plates below the resting hand, incl. F91.

    Old hand clearances ended at a square on the outer fur; the red tether
    never occupies the gold metal. Follow the true silhouette to the point
    where the ribbon is tangent, keeping it out of the restored plate.
    """
    if i in (12,13):below(i,src,out)
    if i in (19,20,38,39,40,41):arc(i,src,out)
    if i==20:
        v,u=np.mgrid[160:319,309:557].astype(F)
        z=np.s_[160:319,309:557]
        boundary=413+.246*(v-302)
        # The small guard hair above the crossing is independent of the tip.
        visible=smooth((u-boundary-13)/9)*smooth((303-v)/20)*smooth((v-188)/14)*smooth((534-u)/26)
        left=smooth((boundary-24-u)/8)*smooth((v-199)/8)*smooth((309-v)/8)
        w=np.maximum(visible,left)
        out[z]=u8(out[z]+(F(src[i][z][:,:,:3])-out[z])*w[...,None])
    if not (i<10 or i>=82):return
    x,y=map(int,pose(i)[0])
    v,u=np.mgrid[460:730,595:736].astype(F)
    roi=np.s_[460:730,595:736]
    tmp=out[roi]
    photo=src[i][roi][:,:,:3].copy()
    # Rightmost visible edge, camera X at the measured Y positions.
    borders={
       82:[645,650,655,663,667,673,678,680,683,686],
       83:[652,656,659,663,666,666,673,682,685,685],
       84:[660,660,660,662,667,668,676,685,687,687],
       85:[672,673,665,669,674,670,674,681,683,683],
       86:[689,683,682,677,682,678,676,678,683,685],
       87:[689,684,681,680,684,681,676,681,685,685],
       88:[688,688,688,682,685,682,678,679,686,690],
       89:[689,690,689,689,688,684,681,681,688,690]
    }
    edge=np.interp(v,[505,541,570,596,619,630,643,661,681,706],
                   borders.get(i,[705,706,706,706,696,696,694,692,694,694])).astype(F)
    if i in (8,9):edge+=5
    if i in (0,1,2,3,4,5):edge-=2
    live=smooth((edge-u)/3.1)
    surface=photo+(F(BG)-photo)*(1-live[...,None])
    # End on the real dark mantle below the fingers. Vary the continuation
    # relative to the bracer, never the wrist or socket.
    depth=v-y
    if not (82<=i<=87):
        fur=F(pull(photo,np.dstack((u-595,np.maximum(v-y,30+np.maximum(0,u-x)*.85)+y-460))))
        cover=smooth((v-y-23-(u-x)*.8)/7)*smooth((depth-21)/7)
        root=(1-cover)*smooth((u-x+20)/8)
        tint=smooth((v-y-1)/10)*smooth((x+10-u+np.minimum(7,depth-31)*.33)/11)
        surface=surface+(fur*tint[...,None]+F(BG)*(1-tint[...,None])-surface)*root[...,None]
        weight=smooth((depth-7-2*smooth((u-x)/7))/6)*smooth((u-605)/16)
    else:
        weight=smooth((depth-37)/8)*smooth((u-605)/16)
    tmp[:]=u8(tmp+(surface-tmp)*weight[...,None])
# Two turns have similar-looking red curls at different heights. The spear
# is on opposite sides of each curl. Use that opportunity, with two separate
# motion fields: hair and pauldron must not be registered as one sheet.
TURN={
 34:([171,230,251,273,393,344,510,403,610,460],
     [242,270,273,272,298,331,306,389,278,403,260,402,254,349,236,308],76,(-5,12)),
 35:([135,232,212,267,326,316,443,363,555,413],
     [201,264,231,270,275,317,288,367,260,358,259,377,247,376,226,333,198,295],76,(-3,19)),
 36:([110,271,192,295,326,330,420,356,529,387],
     [180,291,216,300,259,312,271,351,250,345,249,379,228,375,219,337,180,313],77,(-2,20)),
 37:([102,375,186,377,315,362,408,352,470,347],
     [141,403,155,361,188,328,218,318,244,316,245,342,219,349,203,370,219,409,178,411],77,(-5,26)),
 54:([203,369,287,399,404,434,470,454],
     [279,391,295,393,309,430,321,446,303,457,281,430],35,(-1,-23)),
 55:([174,393,257,411,375,443,462,465],
     [248,409,266,410,300,443,284,457,254,439],34,(0,-15)),
 56:([145,401,235,421,377,449,447,466],
     [226,413,246,413,266,462,247,469,224,444],35,(2,-6)),
 57:([145,418,225,434,356,454,445,470],
     [182,417,223,424,263,454,225,464,201,449],36,(6,-2))
}
def turn(i,src,out):
    line,tassel,j,delta=TURN[i]
    m=canvas()
    ink(m,line,24 if i not in (36,37,57) else 29)
    ink(m,line[:4],38 if i in (36,37,57) else 34)
    poly(m,tassel)
    if i==37:
        ink(m,[164,373,154,418],14)
    if i<=37:
        xa=436 if i!=37 else 394
        clip=roi([3,120,410,120,436,216,xa,346,396,537,27,557,3,478],3)
        if i==37:
            clip=roi([4,128,346,128,384,206,386,335,390,467,374,535,54,538,3,486],2.8)
        dx,dy=delta
        donor=src[j,116-dy:564-dy,2-dx:458-dx,:3].copy()
        # A ribbon hanging through clear green must not introduce the
        # halo of the strand above it. Continue the open sky to that strand.
        if i<=36:
            v,u=np.mgrid[116:564,2:458]
            donor[(u<302)&(v<310)]=BG
        # The open silver loops against green are visible in F55–57.
        # A second curl above the shoulder is moving in a different direction.
        v,u=np.mgrid[116:564,2:458].astype(F)
        ref,dx,dy=[(55,-5,-21),(56,-8,-24),(57,-10,-24),(57,-18,-24)][i-34]
        knot=src[ref,116-dy:564-dy,2-dx:458-dx,:3].copy()
        w=smooth((u-290)/43)*smooth((398-v)/23)
        if i==37:
            # Keep the gap between the two loops clear.
            w=smooth((u-327)/16)*smooth((398-v)/23)
            donor[(u>276)&(u<348)&(v<373)]=BG
        donor=u8(donor+(F(knot)-donor)*w[...,None])
        restore(src,i,out,(2,116,458,564),m,donor,None,clip,5,27)
        if i==37:
            # The hand is already rising behind these banked strands.
            return
        # Register the *same* plate above the later sweeping rod. No change
        # to wrist, hand, socket or the bracer in front of the character.
        x,y=pose(i)[0]
        donor,dx,dy,limit={34:(56,-7,-50,564),35:(56,-33,-58,524),
                            36:(57,-17,-60,487)}[i]
        cut=np.s_[222:495,310:613]
        v,u=np.mgrid[222:495,310:613].astype(F)
        sample=src[donor,222-dy:495-dy,310-dx:613-dx,:3].copy()
        # Keep its own pole out of the motion estimator.
        stop=(401+.202*(u-dx-143)+dy-18 if donor==56 else 420+.16*(u-dx-147)+dy-22)
        sample=pull(sample,np.dstack((u-310,np.minimum(v,stop)-222)))
        photo=src[i][cut][:,:,:3].copy()
        a=join(photo,sample,m[cut],reach=26,feather=4)
        wt=smooth((u-397)/21)*smooth((limit-u)/27)*smooth((v-238)/18)*smooth((475-v)/12)
        # Let the same exposure cover every unobstructed pixel near the wrist.
        z=cv.distanceTransform(np.uint8(m[cut]==0),cv.DIST_L2,5)
        wt+=smooth((z-4)/5)*smooth((x-u-17)/12)*smooth((v-280)/20)*smooth((y+36-v)/22)*(1-wt)
        out[cut]=u8(out[cut]+(F(a)-out[cut])*wt[...,None])
    else:
        edge={54:431,55:414,56:399,57:377}[i]
        clip=roi([7,197,429,202,438,325,edge,444,edge-22,507,229,559,28,560,7,528],4)
        dx,dy=delta
        donor=src[j,165-dy:580-dy,6-dx:478-dx,:3].copy()
        v,u=np.mgrid[165:580,6:478].astype(F)
        # No diagonal from the dark underside of the drape in the flowing hair.
        dy2,dx2=[(-16,27),(-9,12),(0,8),(0,4)][i-54]
        seg=smooth((u-308)/62)
        # Pull the hair-mantle boundary to the current exposure.
        donor=pull(donor,np.dstack((u-6-seg*dx2,v-165-seg*(dy2-dy))),cv.INTER_CUBIC)
        restore(src,i,out,(6,165,478,580),m,donor,None,clip,5,26)
# Reverse sweep. Height and phase of the upper red hook are visible even
# when the blade is crossing the entire lower curl. Register the obscured
# lower part independently, using the corresponding arc from the first pass.
SWEEP={
 58:(37,2,1, [245,420,295,407,345,411,354,440,353,453,384,464,393,529,377,575,291,571,284,527,220,509,214,487,276,458]),
 59:(39,25,-23, [2,386,156,392,192,398,236,397,256,429,211,445,252,454,328,466,370,466,382,549,286,549,267,574,119,594,21,552,1,522]),
 60:(40,29,-15, [0,392,140,385,182,395,227,414,216,440,185,432,226,449,246,463,370,460,381,538,239,549,194,578,0,567]),
 61:(40,39,-7, [0,386,142,388,201,401,212,426,182,435,221,453,253,460,363,461,385,531,298,537,241,558,203,558,115,567,0,556]),
 62:(41,43,1, [0,376,128,389,192,398,205,420,178,430,214,448,244,461,362,465,362,495,248,495,228,570,193,582,161,560,40,556,0,510]),
 63:(41,49,3, [0,376,133,392,199,402,207,424,184,430,209,448,244,461,361,465,361,496,250,496,234,586,217,596,170,592,145,564,0,550]),
 64:(42,46,3, [0,380,135,396,198,402,213,431,183,431,215,447,250,465,364,465,370,499,250,497,233,581,211,599,172,602,130,571,0,552]),
 65:(42,44,1, [0,378,135,391,199,403,220,428,186,431,213,449,252,466,368,466,373,499,259,499,242,583,209,605,166,610,111,598,0,548]),
 66:(43,49,5, [0,400,115,417,190,422,244,432,259,448,211,458,247,471,320,482,399,477,399,514,301,521,287,558,269,576,194,615,60,590,0,561]),
 67:(44,40,10, [0,467,165,469,200,449,239,443,300,455,308,479,397,495,451,481,455,534,389,551,352,562,345,608,239,639,139,590,0,556]),
 68:(45,41,14, [0,489,112,504,216,534,291,546,294,501,336,463,409,468,466,503,526,492,534,528,485,589,437,644,307,646,191,571,0,524]),
 69:(45,30,5, [0,494,166,520,272,535,281,485,314,477,337,470,407,458,524,461,541,581,322,611,222,569,0,529])
}
def sweep(i,src,out):
    j,dx,dy,bound=SWEEP[i]
    m=canvas()
    poly(m,bound)
    x,y=pose(i)[0]
    # A vertical clearance at the palm stops the underdrawing at its cuff.
    pad={58:32,59:22,60:22,61:21,62:20,63:20,64:20,65:21,66:22,67:24,68:26,69:29}[i]
    l=min(498,x-pad)
    if i<=65:
        q=[2,295,393,281,x+5,367,x+13,427,x-8,451,l,465,l-1,489,
          min(l+36,349),529,293,611,213,664,4,664]
    else:
        q=[2,248,l-25,251,l+12,357,l+12,413,l,475,l,536,l-32,596,
           max(236,l-121),668,5,649]
    clip=roi(q,4)
    # Blank beyond the original frame + outside the actor only; no mirror
    # of the blade across the green screen or the crop border.
    w=545
    donor=np.full((445,w,3),BG,np.uint8)
    donor[:,dx:]=src[j,234-dy:679-dy,:w-dx,:3]
    if i==58:
        # This hook is still slightly higher at the beginning of the sweep.
        # F37 exposes the curls below its own shaft. Never sample above them.
        v,u=np.mgrid[234:679,0:w].astype(F)
        donor=pull(donor,np.dstack((u,np.maximum(v,400)-234)))
    if i>=59 and i<=66:
        # The opposite blade's specular glow extends beyond the gold by 20–45
        # px. Keep the empty part of that halo out of the feathering band.
        e={59:146,60:152,61:157,62:172,63:176,64:178,65:181,66:184}[i]
        poly(m,[0,354,e-18,362,e,402,e,589,e-27,619,0,617])
    if i in (65,66,67):
        # F68 exposes the inner coil and both upper filaments that are
        # under the spear head during the reverse swing; the matching lock
        # on the first pass is split into a different fork. Retain the
        # first-pass donor only below the blade and on the cuff side.
        u,v=cv.split(xygrid(*donor.shape[:2]));v+=234
        dx0,dy0={65:(8,31),66:(11,17),67:(4,7)}[i]
        wx=u-dx0;wy=v-dy0
        # Keep the base of the red lock on its own lower arc.
        wx+=((68-i)*3+10)*smooth((wy-450)/48)*smooth((282-wx)/57)
        wy+=smooth((wy-423)/45)*smooth((300-wx)/54)*{65:10,66:2,67:2}[i]
        mask=smooth((wy-374)/15)*smooth((wx-142)/23)*smooth((316-wx)/21)
        stop=np.interp(wx,[130,212,227,249,276,298,321],[502,502,500,502,506,498,481])
        a=mask*smooth((stop-wy)/21)
        back=pull(src[68,:,:,:3],np.dstack((wx,wy)))
        donor=u8(donor+(F(back)-donor)*a[...,None])
    restore(src,i,out,(0,234,w,679),m,donor,None,clip,5,15)
# The returning stroke clears the near end of the cloak. A narrow insert
# from the same phase on the first drive avoids a new, unconnected red curl.
BACK={
 70:(25,-21,19,[281,490,367,492,505,492],[364,490,393,489,405,517,371,536,345,521,335,494]),
 71:(25,-31,18,[284,495,370,492,505,490],[356,482,395,482,405,529,361,539,339,508]),
 72:(30,29,5,[295,496,379,493,505,488],[373,489,410,484,401,540,374,550,340,539,341,509]),
 73:(31,23,11,[312,495,400,492,505,486],[392,489,423,482,433,531,413,552,371,553,351,529,351,516]),
 74:(31,16,3,[320,495,412,491,505,484],[405,486,430,481,442,526,427,563,388,574,355,573,351,545,384,535,391,508]),
 75:(31,6,7,[322,492,416,490,505,483],[408,482,433,483,445,537,419,574,375,588,374,557,394,527]),
 76:(32,5,3,[322,489,417,486,505,482],[407,481,436,478,448,537,415,588,383,591,380,550,391,524]),
 77:(33,3,1,[316,477,405,474,505,469],[393,469,422,462,448,524,428,565,405,587,380,579,378,521]),
 78:(34,7,4,[270,406,366,418,501,429],[354,406,390,411,409,453,429,492,413,534,394,496,365,512,351,466]),
 79:(35,8,8,[244,372,337,389,478,415],[328,377,353,385,408,447,394,492,376,470,374,520,338,476,322,432]),
 80:(36,9,10,[211,325,300,357,463,408],[290,345,323,356,379,432,384,470,363,482,343,485,331,471,303,442,284,411,275,381]),
 81:(36,12,18,[164,256,257,294,459,380],[250,286,276,297,335,384,321,399,305,385,312,422,278,404,237,334])
}
def returning(i,src,out):
    j,dx,dy,line,tassel=BACK[i]
    m=canvas()
    ink(m,line,23 if i<=77 else 27)
    ink(m,line[:4],34 if i<=77 else 38)
    poly(m,tassel)
    if i<=77:
        # Do not change the clean upper silhouette, the arm, or the flare in
        # the original lower cape. Include the hanging silk at its longest.
        y=[553,565,570,583,592,599,606,613][i-70]
        clip=roi([183,396,454,396,499,431,474,y,293,y-1,230,y-3,188,513],3)
        # A second call to the first-drive hole repair is confined to the
        # reference cut. It prevents a tip from its own blade sneaking in.
        bank=src[j,:,:,:3].copy()
        drive(j,src,bank)
        donor=bank[386-dy:631-dy,151-dx:521-dx]
        v,u=np.mgrid[386:631,151:521].astype(F)
        if i in (70,71):
            # In these views the upper drape crosses the lower one. Never
            # put transparent space or a second drape between their banks.
            near=smooth((v-486)/36)*smooth((548-v)/13)*smooth((384-u)/40)
            other=bank[386-dy+15:631-dy+15,151-dx:521-dx]
            donor=u8(donor+(F(other)-donor)*near[...,None])
        restore(src,i,out,(151,386,521,631),m,donor,None,clip,4,17)
    else:
        bank=src[j,:,:,:3].copy()
        turn(j,src,bank)
        edge=[451,436,424,412][i-78]
        clip=roi([34,161,391,181,edge,269,edge+16,386,edge-3,480,398,531,321,589,70,597,36,463],3)
        donor=bank[131-dy:624-dy,24-dx:494-dx]
        if i<=80:
            # In F81 the returning weapon is high above the junction between
            # the lapel and the black lining. Track that junction separately.
            ax,ay=[(36,16),(21,4),(11,0)][i-78]
            v,u=np.mgrid[131:624,24:494].astype(F)
            r=src[81,:,:,:3].copy()
            bottom=np.maximum(v-ay,258+.421*(u-ax-166)+18)
            a=pull(r,np.dstack((u-ax,bottom)),cv.INTER_CUBIC)
            w=smooth((u-[370,357,343][i-78])/32)*smooth((v-[388,365,336][i-78])/28)
            donor=u8(donor+(F(a)-donor)*w[...,None])
        restore(src,i,out,(24,131,494,624),m,donor,None,clip,5,24)
        # The previous broad hair patch reached the earlobe. The bared
        # ear and pauldron are intact all the way to the upper rod bank.
        v,u=np.mgrid[215:535,340:573].astype(F)
        tile=out[215:535,340:573]
        plate=src[i,215:535,340:573,:3]
        pole=line[3]+(u-line[2])*(line[5]-line[3])/(line[4]-line[2])
        keep=smooth((pole-14-v)/7)*smooth((u-354)/42)
        # Below the return, a cuff from another exposure can reach the
        # middle of the red fur. Use the bank directly below the real shaft.
        silk=dil(m,3)[215:535,340:573]
        distance=cv.distanceTransform(np.uint8(silk==0),cv.DIST_L2,5)
        wt=smooth((distance-2)/5)*smooth((v-pole-8)/6)*smooth((u-355)/16)
        wt*=np.maximum(smooth((line[4]-u)/11),smooth((v-pole-26)/10))
        wt*=smooth(([545,531,516,472][i-78]-u)/10)
        wt*=smooth((525-v)/11)
        keep=np.maximum(keep,wt)
        tile[:]=u8(tile+(F(plate)-tile)*keep[...,None])
# The leading curl is uncovered on different sides of the rod in the two
# raises. Preserve its own moving silhouette (including the empty loops).
def handoff(i,src,out):
    x,y=pose(i)[0]
    if i in (10,11,12):
        line=[[268,233,433,344],[248,249,412,325],[254,272,401,318]][i-10]
        m=canvas()
        ink(m,line,26)
        keep=roi([280,189,434,192,430,258,x-8,y-32,
                 x-24,y-11,x-27,y+28,387,408,298,430,263,348,284,301],2)
        bank=src[9,:,:,:3].copy()
        idle(9,src,bank)
        dx=[5,10,14][i-10];dy=[1,4,7][i-10]
        donor=bank[131-dy:478-dy,220-dx:476-dx]
        restore(src,i,out,(220,131,476,478),m,donor,None,keep,4,18)
        # The dark silk tips much further left never cross the silhouette.
        poly(out,[50,126,288,125,306,269,290,329,75,345],BG)
    else:
        # The small end cap is tangent to the highest red arc at F13. The
        # contour at F12 is two pixels higher and exposes the tip.
        m=canvas()
        ink(m,[143,337,208,327,364,302],25)
        poly(m,[139,316,172,307,183,281,276,290,275,314,260,343,207,364,130,355])
        keep=roi([43,271,317,252,357,261,356,322,378,376,373,418,245,473,87,484,31,360],2)
        donor=src[12,209:526,15:399,:3].copy()
        donor[:121]=BG
        restore(src,i,out,(19,212,403,529),m,donor,None,keep,4,13)
    # Only the unobstructed silver arch below the hand may cross the
    # generous rectangular negative space in the earlier grip clean-up.
def arc(i,src,out):
    # Restore the very fine upper ring over the cleaned-out hand corridor.
    # The top edge of the new palm is opaque and rendered separately.
    x,y=pose(i)[0]
    ax,ay={19:(21,5),20:(15,0),38:(8,15),39:(2,12),40:(-3,8),41:(-7,1)}[i]
    z=np.s_[214:332,275:457]
    v,u=np.mgrid[214:332,275:457].astype(F)
    a=src[45,214-ay:332-ay,275-ax:457-ax,:3].copy()
    left=328+ax-np.maximum(v-ay-288,0)*.4
    use=smooth((u-left+10)/10)*smooth((x+50-u)/16)*smooth((v-225)/8)
    use*=smooth((y+9-v)/9)
    # Keep the original lower arch to the left of the hand.
    keep=smooth((v-y-1)/6)*smooth((x-19-u)/8)
    if i==20:
        keep=np.maximum(keep,smooth((x-20-u+.21*(v-y))/6))
        use*=smooth((y-9-v)/9)*smooth((421-u)/10)
    out[z]=u8(out[z]+(F(a)-out[z])*(use*(1-keep))[...,None])
    if i in (19,38,39,40,41):
        # Where the active hand intersects the first curl, protect its
        # surviving outer lip to avoid a sheared white corner on the grip.
        adv={19:0.,38:-.26,39:0.,40:.14,41:.37}[i]
        rel=v-y
        cut=smooth((x+adv*rel-u-20)/5)*smooth((rel+12)/10)*smooth((48-rel)/18)
        out[z]=u8(out[z]+(F(src[i][z][:,:,:3])-out[z])*cut[...,None])
    if i==20:
        native=smooth((x-24-u+.21*(v-y))/8)*smooth((v-233)/6)
        out[z]=u8(out[z]+(F(src[i][z][:,:,:3])-out[z])*native[...,None])
def below(i,src,out):
    x,y=pose(i)[0]
    v,u=np.mgrid[296:540,247:428].astype(F)
    if i==12:
        w=smooth((v-332)/7)*smooth((394-u)/5)
        w*=smooth((v-303-.31*(u-318))/9)
    elif i==13:
        w=smooth((v-326)/10)*smooth((v-321+.16*(u-334))/7)*smooth((392-u)/7)
        w*=smooth((u-263)/14)
    else:return
    w*=smooth((540-v)/16)
    z=np.s_[296:540,247:428]
    out[z]=u8(out[z]+(F(src[i][z][:,:,:3])-out[z])*w[...,None])
    if i==12:
        z=np.s_[250:367,314:422]
        v,u=np.mgrid[250:367,314:422].astype(F)
        bank=src[9,:,:,:3].copy()
        idle(9,src,bank)
        a=bank[243:360,302:410]
        w=smooth((v-253)/8)*smooth((x+6-u)/11)*smooth((354-v)/10)
        w*=np.maximum(smooth((x-u-4)/10),smooth((y-7-v)/8))
        out[z]=u8(out[z]+(F(a)-out[z])*w[...,None])
    else:
        poly(out,[311,201,435,194,416,235,388,264,313,273],BG)
def raise_arm(i,src,out):
    x,y=pose(i)[0]
    m=canvas()
    if i in (18,38):
        # The lower bank is fully open one exposure later, during the
        # vertical hold. Use the falling ribbon only below the grip.
        line=[370,285,326,432,276,594] if i==18 else [375,284,335,423,290,561]
        ink(m,line,25)
        if i==38:ink(m,[304,502,277,602],43)
        top=291 if i==18 else 300
        right=367 if i==18 else 360
        keep=roi([20,top,322,top,right,top+14,right+4,360,right+11,410,right-7,518,340,565,217,585,72,577],3)
        dx=-6 if i==18 else -3
        dy=-6 if i==18 else -7
        donor=src[i+1,260-dy:615-dy,6-dx:418-dx,:3].copy()
        if i==18:
            v,u=np.mgrid[260:615,6:418].astype(F)
            # The top of the loop is only starting to emerge from the cuff.
            dx=17*smooth((403-v)/49)
            donor=pull(donor,np.dstack((u-6-dx,v-260)))
        a=376 if i==18 else 351
        donor[:,a:]=donor[:,a-1:a]
        keep[560:]=0
        keep[516:560]=u8(F(keep[516:560])*smooth((554-F(np.arange(516,560))[:,None])/33))
        restore(src,i,out,(6,260,418,615),m,donor,None,keep,5,18)
    if i in (19,20,38,39,40,41):
        # All pixels to the left of the raised hand are visible. The
        # previous plate borrowed the very same overhanging tip six times.
        # Restore through the top of the hand, following the slanted shaft.
        slope={19:.02,20:.24,38:-.255,39:.015,40:.14,41:.375}[i]
        v,u=np.mgrid[208:435,232:455].astype(F)
        edge=x+(v-y)*slope
        margin=15+10*smooth((37-np.abs(v-y))/18)
        w=smooth((edge-u-margin)/5)
        if i==38:w*=smooth((393-v)/10)
        w*=smooth((v-218)/6)
        if i==41:w*=smooth((418-u)/15)
        w*=smooth((431-v)/11)
        z=np.s_[208:435,232:455]
        out[z]=u8(out[z]+(F(src[i][z][:,:,:3])-out[z])*w[...,None])
        # Restore the hole in the high sliver behind the grip using the one fully
        # exposed high loop. Its centre is measured independently in each
        # exposure. Stop at the wrist, never across the front of it.
        ax,ay={19:(22,4),20:(14,-1),38:(15,11),39:(6,10),40:(-1,6),41:(-7,1)}[i]
        z=np.s_[212:397,265:465]
        v,u=np.mgrid[212:397,265:465].astype(F)
        airy=src[45,212-ay:397-ay,265-ax:465-ax,:3].copy()
        # Body-side edge in each view; the outboard rim is the native curl.
        right=x+34+.31*(v-y)
        use=smooth((v-223)/14)*smooth((right-u)/16)
        use*=smooth((y+2-v)/14)*smooth((u-331-ax)/8)
        out[z]=u8(out[z]+(F(airy)-out[z])*use[...,None])
        if i in (19,38,39,40,41):
            # Protect the lower half of the open ring from a horizontal
            # cut across the matte on the forearm side.
            z=np.s_[258:379,290:405]
            v,u=np.mgrid[258:379,290:405].astype(F)
            reach=x-18+smooth((v-y-18)/20)*5
            edge=x+(v-y)*slope
            weight=smooth((np.minimum(edge-14,reach)-u)/4)*smooth((v-y+4)/18)*smooth((371-v)/22)
            out[z]=u8(out[z]+(F(src[i][z][:,:,:3])-out[z])*weight[...,None])
        if i==40:
            # A dark vertical donor pole was visible through this aperture.
            z=np.s_[302:411,320:387]
            v,u=np.mgrid[302:411,320:387].astype(F)
            clean=src[41,296:405,314:381,:3]
            use=smooth((v-304)/12)*smooth((394-v)/17)*smooth((375-u)/10)*smooth((u-328)/19)
            out[z]=u8(out[z]+(F(clean)-out[z])*use[...,None])
    if i in (21,42,43,44):
        # The upper glint and hair-tip shape come from this very frame.
        edge=[(424,217,.651),(366,215,.83),(405,226,.78),(474,260,.81)][[21,42,43,44].index(i)]
        v,u=np.mgrid[224:479,130:515].astype(F)
        hx,hy,k=edge
        w=smooth((hx+(v-hy)*k-19-u)/8)*smooth((v-[233,240,252,259][[21,42,43,44].index(i)])/6)
        w*=smooth((x-18-u)/7)*smooth((469-v)/15)
        z=np.s_[224:479,130:515]
        out[z]=u8(out[z]+(F(src[i][z][:,:,:3])-out[z])*w[...,None])
        if i in (43,44):
            z=np.s_[229:299,285:452]
            v,u=np.mgrid[229:299,285:452].astype(F)
            a=src[45,233:303,291:458,:3]
            w=smooth((v-232)/8)*smooth((275-v)/12)*smooth((436-u)/21)
            out[z]=u8(out[z]+(F(a)-out[z])*w[...,None])
    if i in (40,41):
        # Under the lifted arm the same dark cloak is exposed at F42.
        # This avoids introducing a pale hair across solid burgundy fur.
        line=[385,382,399,486,413,600] if i==40 else [416,365,472,475,517,578]
        ink(m,line,36)
        mask=roi([320,372,391,375,441,403,473,494,491,569,419,578,344,514],4)
        if i==41:mask=roi([328,387,434,396,491,444,495,545,459,565,400,521,353,468],4)
        restore(src,i,out,(284,334,528,631),m,42,(-4,6),mask,5,16)
def paint(i,src,out):
    if i in (22,45):
        # The flyaway inclining toward the left horn is not covered.
        keep=roi([353,173,476,163,497,204,474,277,381,298,329,265],3)
        restore(src,i,out,(294,128,532,322),canvas(),keep=keep)
    if 10<=i<=13:handoff(i,src,out)
    if 18<=i<=21 or 38<=i<=44:raise_arm(i,src,out)
    if i in BACK:returning(i,src,out)
    if i in SWEEP:sweep(i,src,out)
    if i in TURN:turn(i,src,out)
    if i<10 or i>=82:idle(i,src,out)
    if i in DRIVE:drive(i,src,out)
    if 14<=i<=17:lift(i,src,out)

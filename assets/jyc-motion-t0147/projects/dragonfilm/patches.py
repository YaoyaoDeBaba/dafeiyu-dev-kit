"""Per-view source correspondences for occlusion repairs. All donors refer to the same film.
Matrices map destination screen landmarks to visible patches in another exposure."""
import numpy as np, cv2 as cv
from isolate import pose,cut,poly,dil,blur,W,H

def paint(i,src,out,mask,front,fist):
    g,t,b,e,k,o=pose(i); x,y=g
    def patch(j,box,ref=None,d=(0,0),m=None,s=4,scale=(1,1),protect=True,angle=0,shift=None):
        # d = translation of donor into the target frame (after landmark registration).
        q=np.int32(box).reshape(-1,2)
        x0,y0=np.maximum(q.min(0)-int(3*s+2),[0,0]);x1,y1=np.minimum(q.max(0)+int(3*s+3),[W,H])
        dest=out[y0:y1,x0:x1]
        w=np.zeros(dest.shape[:2],np.uint8)
        poly(w,q-[x0,y0])
        if m is not None:w=cv.bitwise_and(m[y0:y1,x0:x1],w)
        if s>0:w=blur(w,s)
        if protect:w[fist[y0:y1,x0:x1]>0]=0
        a=w[:,:,None].astype(np.float32)/255
        if ref is not None:base=pose(j)[ref]
        else:base=np.array([0,0])
        dx,dy=(pose(i)[ref]-base if ref!=None else np.array([0,0]))+d
        if shift is not None:dx,dy=shift
        ca,sa=np.cos(angle),np.sin(angle)
        M=np.array([[scale[0]*ca,-scale[1]*sa],[scale[0]*sa,scale[1]*ca]])
        p=base-(M@base)+[dx-x0,dy-y0]
        o2=cv.warpAffine(src[j,:,:,:3].copy(),np.c_[M,p],(x1-x0,y1-y0),flags=cv.INTER_LINEAR,borderValue=(60,106,51))
        dest[:]=np.clip((1-a)*dest+a*o2+.5,0,255)
    def neg(*p):poly(out,p,(60,106,51))
    def rect(x0,y0,x1,y1):return [x0,y0,x1,y0,x1,y1,x0,y1]
    def rightend():neg(x+26,y-10, x+54,y-12,x+57,y+39,x+27,y+32)
    if i<10 or i>=82:
        if i>=82 and i<86:neg(x+23,556,847,541,887,738,x+24,713,x+16,624)
        # Fill the narrow gap between belt and glove with the free arm's open
        # background from the same attack. Its gauntlet meets the real cuff.
        left=max(-104,int(k[0]+(22 if i in (82,83,84,85,86) else 28)-x))
        top=int(.69*left)
        area=[left-3,top-13,-27,-37,-8,-17,1,-5,-9,7,-25,2,left,top+10]
        patch(40,(np.array(area).reshape(-1,2)+g).ravel(),5,tuple(g-o),s=2.8,protect=False,angle=.24)
        if i in (8,9):
            r0=-70 if i==8 else -96
            # The grip passes behind the gold belt just before the handoff.
            patch(18,(np.int32([r0,-72,r0+38,-44,-33,-21,-39,-11,r0,-59]).reshape(-1,2)+g).ravel(),5,tuple(g-o),s=3.4,protect=False)
        # Restore the curved, white strands crossing the rear shaft.
        if i in (82,83,84,85):
            patch(22,[288,196,382,213,421,285,428,338,341,354,282,304],3,(-10,15),s=6)
            neg(82,277,241,274,271,365,117,365)
        if i in (8,9):
            patch(22,[285,228,388,237,424,311,421,346,336,339,268,314],3,(-7,16),s=6)
            neg(704,581,819,565,788,739,694,716,683,654)
        # Uninterrupted curl from the next turn. Track it through the rear-pole hand-off.
        dx,dy={8:(-5,1),9:(-9,3),82:(-25,23),83:(-18,17),84:(-12,13),85:(-8,8),86:(-6,6),87:(-4,4),88:(-2,2)}.get(i,(0,0))
        patch(22,[175,198,385+dx,165+dy,429+dx,209+dy,435+dx,269+dy,412+dx,318+dy,365+dx,369+dy,304+dx,343+dy,210,330+dy],shift=(65+dx,24+dy),scale=(.86,.9),s=5)
        if i in (82,83,84):
            patch(22,[238,304,331,294,388,329,389,384,315,414,218,378],shift=(65+dx,24+dy),scale=(.86,.9),s=4)
        if 82<=i<=87:
            patch(22,[228,143,416,140,461,196,458,242,424,286,367,311,249,280],scale=(.86,.90),shift=(65+dx,24+dy),s=5)
            patch(0,[369,154,439,162,478,201,469,247,436,268,383,246],shift=(int(dx*.42),int(dy*.22)),s=5)
        if i in (83,84,85):
            step=(i-83)*5
            neg(649+step,531,718,539,713,645,666+step,643,657+step,608)
        return
    if 10<=i<=13:
        # A clear torso from the same lift, aligned at the clasp.
        dx=[54,44,32,17][i-10];dy=[-9,-5,3,3][i-10]
        patch(16,[x+21,y+1,531,365,586,353,667,310,778,329,847,446,871,641,758,697,690,588,609,536,515,476,x-6,y+29],shift=(dx,dy),s=6)
        patch(16,[x-28,y+13,x-4,y+15,x+40,y+15,530,436,501,498,432,427],shift=(dx,dy),s=5)
        if i<13:patch(16,[599,354,665,313,727,311,769,388,744,447,629,406],shift=(dx,dy),s=4)
        if i==13:
            patch(9,[38,281,324,299,357,350,354,453,110,468,45,416],shift=(41,12),s=6)
            neg(117,235,319,247,352,304,329,335,209,349,132,337)
        if i==12:neg(209,220,356,256,382,305,378,333,278,296)
        if i==12:neg(257,238,337,202,357,270,367,303,365,342,315,325)
        if i==13:neg(241,311,316,291,365,348,325,354)
        if i in (12,13):neg(313,314,368,320,382,355,356,348,311,343)
    if i in (10,11):
        # Keep the lower bracer native to the pose. It is visible underneath the shaft.
        edge=[-58,-8,-31,2,-7,14,38,40,59,69,14,84,-49,89,-74,32] if i==10 else [-51,-4,-26,0,-1,16,36,35,67,67,31,87,-55,48]
        patch(i,(np.int32(edge).reshape(-1,2)+g).ravel(),s=2,protect=False)
        if i==10:
            patch(i,[417,311,474,299,514,324,493,356,471,340,437,335],s=3,protect=False)
            patch(11,[429,357,445,368,461,389,448,401,434,390],shift=(24,27),s=2.5,protect=False)
    if i==12:
        # Cover both sides of the moving shaft. F16 shows the full left pauldron.
        patch(16,[415,292,466,291,501,315,536,347,535,376,487,374,441,344,418,324],shift=(28,0),s=5,protect=False)
        patch(14,[478,279,527,306,592,317,659,302,650,352,588,380,514,394,493,368],3,s=4,protect=False)
    if i==13:
        # A thin piece of the old pole crosses an open lock of hair here. Restore the lock
        # from the next clear lift. Keep the occluded palm in front of the recovered contour.
        patch(17,[394,284,400,257,412,224,483,227,485,304,458,317,434,316,422,308,397,304],3,s=3,protect=False)
        neg(302,282,373,293,378,309,374,330,355,333,331,322)
    if 14<=i<=18:
        dy=(i-14)*7
        patch(12,[95,317,294,317,374,352,342,445,273,545+dy,153,558+dy,82,465],shift=(-3+(i-14)*7,dy),s=6)
        neg(264,213,353,223,345,276,376,303,328,350,251,341)
        if i in (14,15,16,17):
            neg(348,211,408,218,399,264,386,277,374,252,344,275)
        if i==18:neg(141,221,313,216,302,352,148,350)
        if i==18:
            patch(42,[196,495,315,404,366,432,320,656,289,716,194,710],shift=(1,-3),s=7)
            neg(302,261,355,251,375,295,379,333,381,356,358,368,309,345)
    if 18<=i<=21 or 38<=i<=44:
        # Use a clear horn cutout. Let the mouth and eyes follow their own exposure.
        j=41 if i in (18,19,20,38,39,40,41) else 42
        u,v=e
        neg(195,0,u-104,0,u-155,163,u-169,220,194,197)
        patch(j,[u-163,v-282,u+44,v-282,u+30,v-102,u-121,v-64,u-160,v-81],3,s=4)
        if i not in (21,42,43,44):neg(126,20,u-158,12,u-152,152,u-160,196,156,143)
        else:
            # Clean drifting lock over the pauldron from the turn.
            patch(22,[230,153,u-123,164,u-54,256,u-75,290,352,345,199,308],3,(6,13),s=6)
            neg(180,25,u-160,14,u-156,171,317,226,158,216)
    if i==18:
        patch(12,[292,196,406,167,458,229,426,280,381,277,342,265,292,235],3,s=5,protect=False)
    if i in (19,20,38,39,40,41):
        donor=41 if i in (19,38,39) else 18
        cx={19:373,20:433,38:335,39:363,40:395,41:443}[i]
        # Register the left side of the cloak and slide the lower leg separately.
        if i in (38,39):donor=41
        if i in (40,41):donor=18
        s1=tuple((pose(i)[4]-pose(donor)[4])//2)
        if i in (19,20,38,39,40):patch(donor,[cx-45,301,cx+37,303,cx+47,497,cx-54,513],shift=s1,m=dil(mask,8),s=4)
        if i==41:patch(18,[332,294,431,306,526,520,416,514],shift=(19,2),m=dil(mask,8),s=4)
        if i in (19,38,39):
            patch(42,[cx-109,476,cx+53,485,cx+42,720,cx-108,711],shift=(1,0),m=dil(mask,9),s=5)
        else:
            patch(17,[cx-35,428,cx+182,453,cx+186,696,cx-45,718],ref=4,m=dil(mask,10),s=5)
        patch(22,[x-113,y-91,x-24,y-123,x+59,y-104,x+88,y-67,x+64,y-31,x+42,y-14,x+5,y-2,x-32,y+17,x-114,y+25],scale=(.74,.89),shift=(x-275,y-260),s=3)
        patch(41,[e[0]-145,e[1]-223,e[0]+4,e[1]-217,e[0]+46,e[1]-110,e[0]-87,e[1]-101,e[0]-128,e[1]-129],3,s=4)
        if i==20:neg(260,292,364,302,366,324,345,355,340,370,275,354)
        if i==38:patch(22,[402,241,458,219,462,270,411,297],scale=(.74,.89),shift=(x-275,y-260),s=5)
    if i in (42,43,44):
        patch(21,[x-32,y+26,x+22,y+12,621,407,669,504,558,550,476,441],4,m=dil(mask,8),s=4)
        patch(21,[505,490,662,447,757,652,728,795,549,771],None,m=dil(mask,10),s=5)
        if i==42:
            patch(21,[400,304,441,307,515,338,550,422,457,446,394,357],shift=(-37,-42),s=5)
        if i==43:neg(693,653,745,618,791,608,795,727,712,721)
        if i==44:
            patch(43,[471,213,531,205,579,294,544,341,495,325],3,(0,0),m=dil(mask,7),s=4)
    if i in (22,45):
        patch(28,[395,24,737,25,749,317,679,297,553,223,437,249],3,(0,1),s=6)
        neg(704,42,873,67,864,424,713,416,716,277,698,215)
        neg(648,372,727,352,757,463,x+20,y+13,x+18,y-9,650,y-24)
        neg(x+19,y-29,x+72,y-44,x+80,y+17,x+26,y+24)
        if i==22:
            neg(669,482,745,463,775,517,774,554,736,550,717,542,697,519,685,504,658,494)
        else:
            neg(651,471,672,467,710,463,788,530,753,595,679,549,658,525,645,513,647,499,640,485)
    if 23<=i<=33 or 46<=i<=53:
        patch(28 if i<34 else 52,rect(389,42,756,233),3,s=5)
        neg(706,181,735,185,758,303,709,359,701,279)
        # The old shaft is behind the torso. Fill the crossing from the flowing back hair.
        z=i-23 if i<34 else i-45
        if z<=1:
            j=22 if i==23 else 45
            patch(j,[131,262,348,268,453,307,456,456,341,477,193,479,129,431],shift=(-13*z,-6*z),s=9)
        else:
            j=70 if z==2 else 72 if z<=4 else 73 if z<=6 else 75
            dx=6 if z==2 else -9-min(53,(z-2)*8)
            dy=13 if z==2 else 5-min(27,(z-2)*4)
            # Leave the moving ends of the outer curls and the raised cloak intact.
            patch(j,[32,276,283,253,397,269,461,338,453,421,384,454+dy,252,461+dy,58,446+dy],shift=(dx,dy),s=8)
            if z==2:neg(47,398,165,421,186,457,175,495,45,482)
            if z>=6:patch(j,[51,322,196,310,240,351,207,427,59,463],shift=(dx,dy),s=5)
        if i==33:neg(x+24,y+4,x+99,y+9,x+113,y+68,x+25,y+65)
        if i in (23,24,25,26,46,47,48):
            neg(x+21,y-8,804,423,851,563,761,570,x+26,y+10)
            # The tip of the right drape is visible below the shaft in these frames.
            # Keep that actual edge instead of cropping to a rectangular mask.
            line0={23:544,24:562,25:581,26:592,46:575,47:592,48:592}[i]
            patch(i,[672,line0-8,732,line0-11,777,line0+10,785,line0+32,793,726,658,725],s=2)
            if i==23:neg(773,450,869,429,882,572,794,593,775,574)
            if i==24:neg(718,540,863,527,857,724,790,719,780,639,764,598,751,581)
            if i==25:neg(706,547,846,535,845,698,782,689,754,626,743,613,739,594)
            if i in (26,46,47,48):neg(714,546,864,566,836,743,748,730,728,645,711,604,703,586)
    if 34<=i<=37:
        patch(9,[9,303,244,291,349,306,358,405,331,494,181,508,12,501],shift=(-6,12),s=7)
        if i!=37:
            patch(43,[281,147,383,173,493,282,492,388,413,394,350,369,259,354],3,(-19,31),m=dil(mask,14),s=7)
            patch(21,[x-148,y-96,x-11,y-12,x-1,y+27,434,437,381,392],4,m=dil(mask,6),s=4)
        else:patch(19,[329,315,441,278,452,378,413,391],shift=(53,29),m=dil(mask,11),s=5)
        if i in (34,35,36):
            patch(21,[x+16,y-24,x+165,y-31,782,478,813,735,710,693,637,582,x+6,y+28],4,m=dil(mask,11),s=4)
            # Expose the free arm across the second lift, with a shrinking sleeve opening.
            patch(i,[552,499,614,509,639,535,658,595,671,633,717,705,607,720],s=3)
            neg(661,407,881,426,858,715,722,711,685,602,651,515)
            patch(40,[596,417,635,402,778,427,787,560,707,599,685,573,665,555,651,536,623,505,611,470],5,s=5)
            neg(638,544,655,539,690,527,840,543,843,694,700,706,662,604,641,553)
            neg(274,188,392,206,342,273,324,291,291,296,264,273)
            patch(22,[184,174,343,154,436,195,443,272,410,315,328,345,218,337],shift=(-31,9),s=4)
            if i==34:neg(656,537,715,518,744,562,684,600,664,576)
        else:
            patch(40,[556,349,628,326,796,318,788,459,781,614,693,617,608,465],4,s=6)
            patch(21,[281,325,416,297,443,325,444,396,381,427,307,411],shift=(4,1),s=5)
            neg(25,253,219,283,286,345,79,359)
    if 54<=i<=57 or 78<=i<=81:
        # Swept back hair, taken before the next stroke.
        if i<=57:
            dx=(i-54)*5-60
            patch(74,[16,283,222,259,385,303,419,413,364,465,150,474,33,456],shift=(dx,6),s=9)
            patch(68,[306,366,440,350,507,440,494,490,405,481,318,456],shift=(-23,13),m=dil(mask,8),s=6)
            patch(53,[441,413,577,455,x-8,y-5,x-32,y+65,472,500],shift=(-15-(i-54)*15,-12),m=dil(mask,4),s=4)
            if i==57:
                patch(75,[14,312,199,318,231,400,205,472,125,516,15,524],shift=(-42,9),s=5)
                neg(6,308,72,314,83,526,3,514)
            if i in (56,57):
                neg(663,442,821,461,829,715,727,715,683,594,656,549)
                patch(40,[603,458,644,431,736,438,767,600,731,616,687,596,660,567,651,541,629,529,611,488],5,s=5)
                if i==56:patch(40,[621,446,678,439,738,500,728,560,675,549,625,517],shift=(-29,32),s=4)
        else:
            patch(68,[152,178,336,197,479,324,478,410,343,461,150,439,75,329],3,(-19,38),s=10)
            patch(69,[374,299,489,321,552,444,418,486],3,(-13,20),m=dil(mask,6),s=5)
            patch(53,[485,356,x-11,y-17,x,y+10,530,475],shift=(x-695,y-528),m=dil(mask,5),s=4)
            if i==81:
                neg(657,411,741,420,826,662,727,653,650,511)
                patch(51,[431,385,532,393,585,418,575,474,467,451,429,417],shift=(-95,-98),s=5)
            if i==79:neg(681,451,750,451,755,494,688,477)
            if i==81:
                neg(620,412,701,420,707,520,641,516,610,460)
                # Retain the actual abdomen, inner sleeve and the curved lock behind the fist.
                patch(i,[452,399,476,401,536,415,555,419,578,445,604,461,618,481,633,523,591,549,450,507],s=2)
                patch(i,[612,355,688,355,675,446,643,443,606,419],s=2)
            if i in (78,79,80,81):
                # Keep the real clasp and extend the exposed section of the waist
                # only under the pole. A donor arm may not bring its own belt across.
                j=i-78
                xa=[451,437,405,404][j];xb=[630,614,596,570][j]
                ax,ay,bx,by=[(449,429,628,451),(433,411,606,440),(400,387,590,421),(392,355,545,406)][j]
                sy,sx=np.mgrid[335:535,xa:xb].astype(np.float32)
                rod=ay+(sx-ax)*((by-ay)/(bx-ax))
                knee=rod+14
                h=np.clip((sy-rod+14)/66,0,1)
                sy2=knee+38*h*(.79+.21*h)
                cloth=cv.remap(src[i,:,:,:3].copy(),sx,sy2,cv.INTER_CUBIC)
                dst=out[335:535,xa:xb]
                a=np.clip((sy-rod+18)/6,0,1)*np.clip((rod+53-sy)/8,0,1)
                a*=np.clip((sx-xa)/13,0,1)*np.clip((xb-sx)/8,0,1)
                dst[:]=np.uint8(dst*(1-a[:,:,None])+cloth*a[:,:,None]+.5)
                # Unobstructed burgundy fur. The target's own elbow remains in front.
                xa1=[516,510,489,482][j]
                patch(74,[xa-50,ay-41,xa1-21,ay-36,xa1+9,ay-18,xa1-3,ay+44,xa-29,ay+65,xa-55,ay+26],shift=(xa1-572,ay-398),s=10,protect=False)
                arm=[
                   [493,357,607,351,669,378,683,428,688,460,669,456,632,446,599,441,565,426,537,409,509,405],
                   [489,343,606,348,660,415,671,440,647,452,613,439,578,433,530,411,494,397],
                   [479,341,576,342,634,384,645,428,617,445,586,433,544,409,501,390],
                   [433,311,564,341,602,398,600,431,570,444,523,425,497,412,476,383,454,375]][j]
                patch(i,arm,s=2.2,protect=False)
                if i!=81:
                    # Remove the last diagonal below the exposed wrist.
                    u=[625,609,584][j];v=[445,435,426][j]
                    neg(u,v,x-15,y-6,x-9,y+9,x-26,y+8,u,v+14)
                    if i==80:neg(579,432,590,435,603,446,608,459,597,457,589,451,581,449,576,437)
                else:
                    patch(45,[428,366,470,367,505,397,485,417,436,406],shift=(-23,-32),s=4,protect=False)
    if i==57:
        # During the reverse sweep the original pole crosses the dragon clasp. F60
        # exposes the lower chest. Register on the belt, keeping the hand and other bracer.
        patch(60,[485,488,518,479,561,466,612,478,641,504,631,527,579,557,506,554,481,515],4,s=5,protect=False)
    if 58<=i<=67:
        # Recover left hair loops, fur and right sleeve behind the transverse shaft.
        dx=(i-62)*7
        if i<66:
            patch(40,[33,338,239,338,353,411,x-26,461,x-36,545,274,639,173,646,39,565],shift=(dx,12),s=8)
            patch(40,[598,421,712,396,833,566,770,626,671,571,598,511],ref=5,s=6)
            neg(750,364,879,432,967,581,758,585)
            patch(39,[405,470,467,465,483,516,407,539],4,m=dil(mask,10),s=5)
            if i in (58,59,60):patch(42,[x-83,488,x-1,498,x+52,488,x+65,561,x-88,559],shift=(x-353,0),s=6)
        else:
            patch(45,[63,364,335,349,x-20,460,x-35,515,303,634,115,632,47,561],3,(1,-6),s=10)
            patch(42,[686,417,758,407,810,517,736,558,681,524],5,s=6)
    if i in (68,69):
        neg(0,457,104,471,203,544,200,614,0,619)
        patch(45,[214,410,361,420,475,440,478,544,409,603,248,639,174,560],3,(11,12),s=10)
        patch(53,[309,519,491,497,675,554,682,627,403,644,342,602],4,m=dil(mask,10),s=5)
        if i==69:
            patch(46,[541,497,606,489,660,518,748,563,794,672,643,647,580,604,547,568],shift=(21,14),s=6)
            neg(700,439,938,430,922,607,761,604,690,560,659,532)
            neg(653,527,760,527,762,577,731,583,664,557)
            neg(728,533,859,533,849,744,735,744,709,636)
            patch(45,[632,527,665,534,713,549,736,572,748,614,677,650,653,593],shift=(12,3),s=4)
            patch(69,[649,587,690,585,727,597,785,651,826,722,679,750],s=3)
            patch(45,[347,437,485,428,545,476,550,517,491,528,366,524,285,511],shift=(15,24),s=7)
            neg(707,515,852,509,837,713,805,709,786,646,769,615,743,589,711,570)
            neg(654,405,777,412,732,495,687,493,665,465)
            neg(662,518,691,514,777,544,807,637,768,608,731,578,708,571,701,554,681,545)
            # A taper under the glove follows the outside edge of the mantle.
            neg(654,526,675,531,709,547,736,570,767,608,726,580,715,563,704,566,693,557,670,548,651,543,647,538)
            patch(45,[516,469,545,475,646,502,651,520,632,525,583,509,528,497],shift=(10,36),s=6,protect=False)
    if 70<=i<=77:
        z=i-70
        j=45 if z<3 else 69
        # Bridge the swept cape and the section running behind the gauntlet.
        patch(j,[208,391,393,392,530,450,490,532,283,535,211,474],shift=(13-8*z,-7),m=dil(mask,10),s=8)
        patch(52,[202,465,420,452,506,473,558,546,493,590,248,593],shift=(27-4*z,20),m=dil(mask,7),s=7)
        patch(50,[464,449,598,448,604,508,520,542],4,m=dil(mask,5),s=4)
        if i in (70,71,72):
            neg(0,511,201,524,198,620,0,639)
            neg(703,511,931,517,929,629,794,618,731,563)
            patch(46,[545,552,702,535,789,671,577,644],shift=(21,9),m=dil(mask,11),s=6)
            neg(653,507,891,505,889,618,769,615,684,544)
        neg(x+20,y-18,827,413,914,515,x+20,y+20)
        if i<=73:
            # Smooth the opening under the outstretched arm, away from fingers.
            neg(641,y-6,695,y-5,x-17,y-3,x-14,y+15,703,y+22,646,y+24,637,y+7)

    # Remove the dark continuation crossing the raised arm and the scales.
    # Use the unobstructed waist at F45, registered to the clasp. Keep the outer glove native.
    if i==22:
        patch(45,[390,458,460,461,538,454,578,464,570,477,528,489,458,511,386,503],4,(0,-4),s=5,protect=False)
    if 23<=i<=33 or 46<=i<=56:
        sx,sy=k
        if i==23: local=[-80,-56,-48,-49,-21,-40,17,-30,17,-18,-25,-20,-76,-34,-99,-43]
        else:
            rise={24:3,30:-3,31:-4,32:-6,33:-17,54:-5,55:-9,56:-10}.get(i,0)
            local=[-92,-78+rise,-59,-65+rise,-31,-55+rise,6,-38+rise,15,-23+rise,-27,-30+rise,-70,-47+rise,-98,-56+rise]
        patch(45,(np.int32(local).reshape(-1,2)+k).ravel(),4,(0,-3),s=4,protect=False)

    if 58<=i<=67:
        # Extend the lower mantle up to the individual rounded contour of the raised
        # bracer. This removes the horizontal echo of the former weapon below it.
        tile=out[y-44:y+51,x:x+135]
        org=tile.copy()
        v,u=np.mgrid[-44:51,:135].astype(np.float32)
        rise=-.16 if i>=67 else -.03
        line=np.interp(u,[0,18,27,39,52,61,78,98,116,134],[7,6,2,-5,-9,-7,-8,-12,-21,-24])+rise*u
        yy=14+(v-line)*25/(39-line)
        restore=cv.remap(org,u,np.float32(yy+44),cv.INTER_CUBIC,borderMode=cv.BORDER_REPLICATE)
        stop=63 if i==67 else 94 if i==66 else 121
        w=np.clip((u-6)/19,0,1)*np.clip((stop-u)/22,0,1)*np.clip((v-line+4)/8,0,1)*np.clip((34-v)/13,0,1)
        tile[:]=np.uint8((1-w[:,:,None])*org+w[:,:,None]*restore+.5)

    # Secondary hand registration. Earlier wide torso repairs also carried
    # a fully raised free fist that was 12–49 pixels off its camera mark.
    # Restore the same left arm in its own pose, behind the right wrist.
    if 10<=i<=13:
        # B is hidden by the head during the handoff, already uncovered by
        # F13. Use that B arm only within the pauldron, never the weapon head.
        q=np.int32([-73,-63,-16,-96,57,-79,67,23,46,78,2,83,-47,43,-61,-11])
        patch(13,(q.reshape(-1,2)+o).ravel(),5,s=4.25,protect=False)
    if i in (34,35,36,37):
        # On the second turn the hair clears the arm, leaving a wedge of
        # negative space under the fist. Do not end the fur on a tile border.
        cx,cy=o
        if i<37:
            neg(cx-31,cy+6,cx-9,cy+9,cx+54,cy+1,cx+64,cy+79,cx+12,cy+78,
                cx-11,cy+61,cx-36,cy+27)
        scale={34:.73,35:.78,36:.91,37:1.0}[i]
        q=np.int32([-38,-23,-8,-47,53,-32,59,32,36,54,-12,49,-26,20,-28,0])
        patch(37,(q.reshape(-1,2)+o).ravel(),5,s=2.7,scale=(scale,scale),angle=.03*(37-i))
    if i in (56,57):
        cx,cy=o
        if i==56:
            # The whole knuckle line does not appear beside the near arm
            # until the next exposure. Use the silhouette of the filmed cuff.
            neg(628,478,683,456,725,501,734,588,659,579,628,551,616,529)
            patch(i,[583,427,610,422,659,470,652,493,622,483,588,461],s=3)
        else:
            neg(645,516,717,523,726,580,671,583,632,564,620,552)
        q=np.int32([-48,-29,-27,-50,50,-42,61,16,35,44,-17,41,-23,9,-30,-3])
        if i==56:
            patch(i,[591,412,612,421,625,445,645,483,635,488,608,472,594,466],s=2)
            q=np.int32([-36,-28,-20,-36,43,-29,48,21,23,30,-12,34,-21,12,-20,-7])
        scale=.66 if i==56 else .88
        patch(37,(q.reshape(-1,2)+o).ravel(),5,s=2.3,scale=(scale,scale),angle=.10)
    if 60<=i<=67:
        # Maintain the actual off-side fingers whenever unobstructed. The
        # weapon butt travels above them. Do not pull its gold ferrule back.
        q=np.int32([-27,-17,-5,-21,20,-11,27,-2,26,19,12,28,-10,26,-26,10])
        patch(i,(q.reshape(-1,2)+o).ravel(),s=2,protect=False)

    if i in (34,35,36,37,56,57):
        # Restore the original, uncovered hem from its photographed contour.
        # The lower boundary of an occluder must not become a straight diagonal
        # across the skirt. These guides sit in the negative space at the hem.
        guides={34:[612,628,632,640,644,654,656,664,666,670,674],
                35:[616,628,632,642,646,656,666,668,664,672,680],
                36:[624,628,632,642,648,662,668,670,668,674,684],
                37:[648,636,634,644,650,668,674,678,674,682,690],
                56:[614,622,632,638,650,658,664,672,672,676,682],
                57:[620,630,634,636,652,668,676,682,682,684,690]}
        start={34:519,35:513,36:513,37:505,56:529,57:533}[i]
        sy,sx=np.mgrid[start-6:659,579:772]
        edge=np.interp(sy,[519,532,544,557,570,584,593,607,621,642,656],guides[i])
        v=out[start-6:659,579:772]
        fore=src[i,start-6:659,579:772,:3].copy()
        fore[sx>edge+5]=(60,106,51)
        a=np.clip((sx-edge+39)/12.,0,1)*np.clip((sy-start+4)/7.,0,1)*np.clip((657-sy)/10,0,1)
        # Preserve the narrow taper of fur prior to the outstretched hand.
        if i in (34,35,36):
            cu={34:607,35:623,36:640}[i]
            c0=max(cu+12,o[0]-34)
            m0=out[472:start+5,cu:c0+28]
            cy0,cx0=np.mgrid[472:start+5,cu:c0+28]
            keepEdge=np.interp(cy0,[472,486,494,501,509,start+4],
                [o[0]-34,o[0]-38,o[0]-40,cu+2,cu-4,cu-7])
            blend=np.clip((cx0-keepEdge+2.5)/5,0,1)*np.clip((cy0-o[1]+23+(cx0-o[0]+32)*-.66)/5,0,1)
            blend*=np.clip((o[0]-20-cx0)/5,0,1)
            m0[:]=np.uint8(m0*(1-blend[:,:,None])+np.array([60,106,51])*blend[:,:,None]+.5)
        v[:]=np.uint8(v*(1-a[:,:,None])+fore*a[:,:,None]+.5)

    if i in (35,36,37):
        # Rejoin the small curved wedge of fur below the elbow on this turn.
        # F37's lower arm and free hand are both clear of the head here.
        if i==37:
            patch(37,[586,430,632,439,741,432,755,502,693,547,640,560,614,536,598,504],
                  s=2.5,protect=False)
        else:
            cx,cy=o
            q=np.int32([-70,-32,-42,-32,-20,1,6,25,-4,51,-41,47,-55,24,-66,8])
            patch(37,(q.reshape(-1,2)+o).ravel(),5,s=2.7,scale=(.78,.82) if i==35 else (.89,.94),angle=.02)
            if i==36:patch(36,[566,498,615,518,633,527,631,543,590,546,561,540],s=1.8)
    if i==56:
        # Upper rim of the second bracer sits immediately behind the lead
        # wrist. Source here is above the traced shaft, including the lining.
        patch(56,[579,408,617,416,645,437,671,477,662,496,639,491,629,485,602,481,583,473],s=1.6)
        neg(648,469,665,469,675,514,658,506)

    if 34<=i<=36:
        # The near arm moves in front of the pauldron. A broad repair
        # from the raised pose carried a second glove into the shoulder.
        # Use this exposure on both banks of its traced rod. Only interpolate
        # the occluded strip inside the silhouette.
        lx=393 if i!=36 else 396
        ry=496
        tile=out[275:ry,lx:x+4]
        reference=src[i,275:ry,lx:x+4,:3].copy()
        yy,xx=np.mgrid[275:ry,lx:x+4]
        slope=(y-b[1])/(x-b[0])
        pos=y+(xx-x)*slope
        delta=yy-pos
        mx=np.uint8((delta>=-8.5)&(delta<=21.5))*255
        hidden=cv.inpaint(reference,mx,4.2,cv.INPAINT_NS)
        # Close the banks smoothly without borrowing the other hand.
        sdf=np.minimum(delta+10.,24.-delta)
        t=np.clip((sdf+1.)/6,0,1)
        # Follow both banks as they bend around the arm. Removing the
        # linear shading too prevents an empty shaft appearing in bare mode.
        region=src[i,:,:,:3].copy()
        def bank(s):
            return cv.remap(region,np.float32(xx),np.float32(pos+s),cv.INTER_LINEAR)
        up=bank(-11).astype(float)
        dn=bank(24).astype(float)
        curved=np.clip((delta+11-3.1*np.sin(.078*xx))/35.,0,1)
        curved=(curved*curved*(3-2*curved))[:,:,None]
        clean=up+(dn-up)*curved
        fill=blur(hidden.astype(float)*.18+clean*.82,2.6)
        hidden=hidden*(1-t[:,:,None])+fill*t[:,:,None]
        strength=np.clip((xx-lx)/15.,0,1)*np.clip((x-xx-13)/9.,0,1)
        strength*=np.clip((49-np.abs(delta))/12.,0,1)
        strength*=np.clip((484-yy)/22,0,1)
        tile[:]=np.uint8(tile*(1-strength[:,:,None])+hidden*strength[:,:,None]+.5)
    if i==56:
        # Complete the small connecting strip between the two visible
        # portions of the off-side sleeve under A, using the upper rim of
        # this exposure's bracer. Keep both fists on their separate wrists.
        tile=out[462:503,590:662]
        yy,xx=np.mgrid[462:503,590:662]
        upper=np.interp(xx,[590,607,617,631,642,657,662],[454,462,469,475,488,502,510])
        yy0=np.minimum(yy,483+np.clip((xx-618)*.27,0,4))
        plate=cv.remap(src[i,:,:,:3].copy(),np.float32(xx),np.float32(yy0),cv.INTER_LINEAR)
        gain=np.clip(1-(yy-yy0)*.041,.42,1.)
        w=np.clip((yy-upper+6)/6,0,1)*np.clip((xx-603)/8,0,1)*np.clip((503-yy)/5.,0,1)
        w*=np.clip((652-xx)/7,0,1)
        tile[:]=np.uint8(tile*(1-w[:,:,None])+plate*(gain*w)[:,:,None]+.5)

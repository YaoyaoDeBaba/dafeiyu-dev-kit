"""Photo-plane holdouts for the two weapons.
The grip is the split point, never a reference to the order of the head mesh.
These boundaries are on the *actor* in capture space. At runtime each piece
of the holdout inherits the same two joint transform as its parent material.
"""
import math, numpy as np, cv2 as cv
from isolate import H,W,settled_pose,poly
from palm import center,angle

def range_name(i):
    if i<10 or i>=82:return 'rest'
    # User annotation 03 (14:58). This exposure has a broken projected
    # shaft IN THE MOVIE. It has already cleared the torso, forearm and
    # cloak. Only the grasping fingers sit above the shaft on this frame.
    if i==69:return 'foreground'
    if i in (21,22,45):return 'edge'
    if 23<=i<=33 or 46<=i<=53:return 'mantle'
    if 58<=i<=68:return 'reverse'
    if 70<=i<=81 or 54<=i<=56 or i==34:return 'brace'
    return 'clear'

def reach(i):
    g=center(i);a=angle(i)
    if i==69:
        # Screen registration of the annotated left end (x≈326 on the
        # 1112-wide source). Preserve the axis through the live socket.
        return round(float((g[0]-326.)/math.cos(a)),3)
    b=settled_pose(i)[2]
    # Project the recorded heel of the weapon onto the live axis. At F68 the
    # heel recedes behind the far upper arm. An invariant front/back ratio
    # would invent an exposed tail beyond the outside shoulder.
    return round(float(np.clip((g-b)@[math.cos(a),math.sin(a)],140.,596.)),3)

def exposure(i,fore):
    q=np.zeros((H,W),np.uint8)
    def add(*v):poly(q,v)
    g=center(i);x,y=map(int,g)
    tag=range_name(i)
    if tag=='foreground':
        return np.zeros_like(q,dtype=bool)
    if tag=='rest':
        # The pole appears in the locks above the far shoulder. At the far hand
        # there is a short visible grip running beside the waist.
        L=398 if i<8 or i>=86 else {8:409,9:417,82:418,83:412,84:407,85:402}[i]
        # The near edge of the breastplate occludes the handle along its diagonal seam.
        over=38 if i in (8,9,82,83) else 34
        add(L-30,50,850,40,838,y-116,x-over+10,y-77,x-over+5,y-49,x-over,y-24,
            x-over-3,y+11,x-over+3,y+49,960,779,327,770,L-21,400,L,285)
    elif tag=='edge':
        # Nearly edge-on in these four frames, the trailing end is lost
        # behind the silhouette. Negative space remains transparent.
        q[:]=255
    elif tag=='mantle':
        # Trace the outer rim of the wine red collar, the pauldron and bracer.
        # The visible metallic length exits at the fingers, not on the breastplate.
        base={23:414,24:412,25:414,26:416,27:416,28:417,29:416,30:416,31:418,32:419,33:423,
              46:414,47:419,48:420,49:420,50:421,51:423,52:425,53:426}[i]
        add(base+35,150,808,133,850,750,base-65,743,base-39,508,
            base-15,458,base-5,432,base+1,402,base+11,391,base+3,382,base+14,361,base+9,336,base+40,297)
    elif tag=='reverse':
        # F58-F68. The strand and chest interrupt the mid-shaft. Right of the
        # interruption the far arm hides it again before the ferrule can emerge.
        left={58:459,59:464,60:470,61:475,62:476,63:476,64:473,65:468,66:489,67:507,68:536}[i]
        arm={58:762,59:739,60:739,61:702,62:706,63:707,64:709,65:713,66:735,67:718,68:770}[i]
        add(left+48,144,arm-53,162,arm-22,392,arm-14,447,arm-2,461,arm+6,472,
            arm+29,493,arm+40,511,arm+24,551,arm+5,578,arm+32,758,left-15,738,
            left+7,510,left-1,495,left+1,482,left+8,465,left+14,443,left+10,415)
        # Only a thin strip below the metal vambrace is in front of the mantle.
        if i<67:
            add(x+13,y-30,x+18,y-51,left+15,y-93,left+22,y-24,left+12,y-15,
                x+98,y-11,x+72,y-8,x+60,y-7,x+51,y-9,x+27,y-5,x+16,y-2)
        elif i==67:
            add(x+8,y-48,left+12,y-80,left+15,y-10,x+45,y-11,x+21,y-9,x+15,y-3)
        else:
            add(x-10,y-55,left+20,y-69,left+35,y+42,x-2,y+30)
    elif tag=='brace':
        # Sweeps in front of the breastplate still go behind the bracer.
        if i==81:
            # Rear half of the passing shaft disappears below the elbow and
            # the gilded rim of the extended forearm before the B catch.
            add(x-93,y-62,x-38,y-80,x+22,y-35,x+14,y-7,x+4,y+8,
                x-16,y+6,x-33,y-4,x-51,y-10,x-60,y-18,x-71,y-30,x-81,y-40)
        elif i in (34,54,55,56):
            add(x-99,y-75,x-25,y-87,x-8,y-8,x-15,y+3,x-50,y-10,x-76,y-21)
        else:
            shift={70:-2,71:-1,72:0,73:1,74:2,75:2,76:2,77:2,78:0,79:0,80:0}[i]
            if i<=77:
                add(x-140,y-81,x-32,y-72,x-12,y-8,x-18,y+6+shift,x-43,y+3+shift,x-70,y+1+shift,
                    x-86,y+4+shift,x-100,y+3+shift,x-115,y+1+shift,x-119,y-3+shift)
            else:
                add(x-122,y-96,x-55,y-89,x-11,y-11,x-14,y+3,x-48,y-6,x-73,y-9,x-95,y-13,x-110,y-21)
    # If the projected rear length passes UNDER the cuff or is foreshortened
    # away from the viewer, put the palm pad on this same side of the cut.
    # The thumb / four fingers remain on top in either orientation.
    near=tag in ('edge','mantle') or i in (34,54,55,56,68,81)
    q[fore!=0]=255 if near else 0
    q[y-4:y+5,x-4:x+5]=255 if near else 0
    return q>0

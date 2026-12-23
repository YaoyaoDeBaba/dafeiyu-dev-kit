"""R3b frame tests, independent of the z-planes and contact artist.
Images are decoded in OpenCV's B,G,R,A order; coordinates are source pixels.
These are regression tests, not a classifier of anatomical plausibility.
"""
import cv2 as cv,numpy as np,math,csv,hashlib,json
from pathlib import Path
cv.setNumThreads(1)
def read(p):
    return cv.imdecode(np.fromfile(p,np.uint8),-1)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def load(p):return json.loads(p.read_text('utf8'))
def edge(im):
    b,g,r,a=cv.split(im)
    # 4-pixel internal and translucent band. This first test never exempts
    # an opaque pixel, the second is a conservative olive-colour diagnostic.
    masks=cv.erode(a,np.ones((9,9),np.uint8))
    band=(a>=16)&(masks<230)
    G=g.astype(np.int16)
    direct=(g>np.maximum(r,b))&(a>0)
    olive=band&(G-b>=9)&(G-r>=-9)&(2*G-r-b>=7)
    solid=np.uint8(a>127)
    n,_,st,_=cv.connectedComponentsWithStats(solid)
    # A large 4-neighbour alpha Laplacian at the 50% contour flags isolated
    # bright/dark steps. Report also visible area, so a blur is not a pass.
    seam=cv.morphologyEx(solid,cv.MORPH_GRADIENT,np.ones((3,3),np.uint8))!=0
    lap=np.abs(cv.Laplacian(a,cv.CV_16S))[seam]
    return dict(visible=int((a>0).sum()),area=round(int(a.sum())/255,2),band=int(band.sum()),
        green=int(direct.sum()),greenBand=int((direct&band).sum()),olive=int(olive.sum()),
        specks=int(np.sum(st[1:,-1]<20)),lapMean=round(float(lap.mean()),3),
        lap95=round(float(np.quantile(lap,.95)),3),lapHigh=int((lap>90).sum()))
def aggregate(rows):
    return {k:(round(sum(z[k] for z in rows)/len(rows),3) if k in ('lap95','lapMean','area') else sum(z[k] for z in rows))
             for k in rows[0]}
def rectprobe(i):
    # Fixed manual corridors in the ORIGINAL camera. For a given pose
    # these protect the torso, hair front and far arm between the two
    # visible ends. 45-degree turns are not extrapolated from F65.
    if i<=9 or i>=82:return [(455,621,244,514)] if i<=9 or i>=86 else [(440,576,238,484)]
    if 23<=i<=33 or 46<=i<=53:return [(475,605,331,521)]
    if 58<=i<=66:return [(507,690,417,545)]
    if i==67:return [(535,683,421,544)]
    if i==68:return [(549,691,419,547)]
    return []
def art(exports,i,s):
    q='F%02d.png'%i
    path=exports/'unlit'/s/q
    if not path.exists():path=exports/'alpha'/s/q
    return read(path)[158:992,128:1240]
def changed(a,b):return np.any(a!=b,axis=2)
def blocked(bare,arm,i):
    total=0
    for l,r,t,b in rectprobe(i):
        mask=np.s_[t:b,l:r]
        total+=np.count_nonzero(changed(bare[mask],arm[mask])&(bare[mask][:,:,3]==255))
    return int(total)
def pair(bare,arm,v):
    y,x=np.ogrid[:834,:1112]
    u,t=v
    reg=np.s_[t-32:t+32,u-32:u+32]
    diff=changed(bare[reg],arm[reg])
    return int(diff.sum())
def frame_points(i,marks):
    # Camera landmarks are measured independently of the hand art in palm.py.
    a=marks[i,1:3]
    if i>88:
        q=(i-88)/8.
        a=np.rint(a+(marks[0,1:3]-a)*(q*q*(3-2*q))).astype(int)
    return a
def csvout(p,rows):
    with p.open('x',encoding='utf-8-sig',newline='') as fp:
        wr=csv.DictWriter(fp,fieldnames=list(rows[0]));wr.writeheader();wr.writerows(rows)

def sequence(d,s,model,probe,marks):
    from concurrent.futures import ThreadPoolExecutor
    d=Path(d)
    camera=Path(__file__).resolve().parents[1]/'references/film-contacts.tsv'
    assert sha(camera)=='e883f464473120476f5ff6b9b15c6664f384670e3a02455ec26e6eb9f8d92225'
    with camera.open(encoding='utf8') as fp:coords=list(csv.DictReader(fp,delimiter='\t'))
    assert len(coords)==96
    sprite=load(d/'matte/sprite.json')
    assert sprite['tool']=='sprite-t0143' and len(sprite['frames'])==96 and sprite['plate']['edge']=='natural'
    assert sprite['plate']['samples']==[0,9,17,26,35,43,52,60,69,78,86,95]
    assert sprite['plate']['plateSHA']==sha(d/'matte/plate.rgba')
    assert len(sprite['pins'])==6 and sprite['pins']==load(d/'build.json')['sprite']['hashes']
    assert sprite['cleanup']['ground']==774
    assert probe['stats']['verifiedGripDepth']==192 and probe['stats']['actorGreenOutsideGear']==0
    records={(r['f'],r['weapon']):r for r in probe['rows']}
    states=['bare','sword','halberd']
    def test(i):
        name='F%02d.png'%i
        record=sprite['frames'][i]
        assert record['index']==i and record['leak']==0 and record['rgba']==sha(d/'matte'/('M%d.rgba'%i))
        assert record['counters']['refined']>0
        v=model['views'][str(i)]
        t=model['timeline'][i]
        track=model['equipment']['tracks'][i]
        hand='B' if i<10 or i>=82 else 'A'
        other='A' if hand=='B' else 'B'
        j=coords[i]
        assert i==int(j['frame']) and t['hand']==hand==j['hand']
        g=np.array(v['points']['palm'+hand])-[128,158]
        w=np.array(v['points']['wrist'+hand])-[128,158]
        assert tuple([*g,*w])==tuple(int(j[k]) for k in ('gripX','gripY','wristX','wristY'))
        rawDelta=g-frame_points(i,marks)
        assert math.hypot(*rawDelta)<=5.001
        assert 14.9<=math.dist(g,w)<=22
        path=np.rint(np.linspace(g,w,32)).astype(int)
        offhand='palm'+other not in v['hidden']
        alt=np.array(v['points']['palm'+other])-[128,158]
        assert math.dist(g,alt)>26
        contact=v['grasp']
        assert contact['offset']==[-36,-36]
        assert set(contact['cells'])=={'sword','halberd'} and set(contact['landmarks'])==set(states)
        # Separate physical finger surfaces. Test distinct pixel data, not simply
        # different metadata. Each component has its own four pad landmarks.
        atlas=read(d/'rig'/v['file'])
        digests=set();pixels=[];opens=[];orientation=[];digits=0
        lead=np.rint(g+np.array([math.cos(track['theta']),math.sin(track['theta'])])*35).astype(int)
        reg=np.s_[g[1]-36:g[1]+36,g[0]-36:g[0]+36]
        bare=art(d/'exports',i,'bare')
        results=dict(frame=i,hand=hand,aspect=j['aspect'],plane=track['depth'],x=int(g[0]),y=int(g[1]),
               wristX=int(w[0]),wristY=int(w[1]),correctionX=int(rawDelta[0]),correctionY=int(rawDelta[1]),
               otherVisible=int(offhand),otherX=int(alt[0]),otherY=int(alt[1]),
               hit=t['hit'] or 0,guarded=int(bool(rectprobe(i))))
        if offhand:
            a,b=alt
            assert np.max(bare[b-3:b+4,a-3:a+4,3])>=223,('floating second palm',i)
        for state in states:
            info=contact['landmarks'][state];digit=np.array(info['digits']);thumb=np.array(info['thumb'])
            assert info['hand']==hand and info['aspect']==j['aspect']
            assert thumb.shape==(2,) and digit.shape==(4,2) and np.isfinite(digit).all()
            points=np.vstack([thumb,digit])
            assert np.max(np.linalg.norm(points,axis=1))<26
            ds=np.diff(digit,axis=0);span=digit[-1]-digit[0]
            # Consecutive projected pads have to follow the same arc. A
            # mirrored hand or duplicate point cannot satisfy both checks.
            assert np.all(ds@span>0) and np.min(np.linalg.norm(ds,axis=1))>=5.3
            assert np.linalg.norm(span)>15
            if j['aspect']=='reverse':assert span[0]>16
            if j['aspect'] in ('drive','catch','sweep','low'):assert span[0]<-9
            digits+=5;opens.append(info['opening'])
            r=records[(i,state)]
            assert r['hand']==hand and r['hit']==t['hit'] and math.dist(r['grip'],g+[128,158])<1.e-6
            p=bare if state=='bare' else art(d/'exports',i,state)
            arm=int(np.min(p[path[:,1],path[:,0],3]))
            results[state+'WristAlpha']=arm
            assert arm>=230,(i,state,'cuff',arm)
            if state=='bare':plate=p[reg]
            else:
                for key,rec in contact['cells'][state].items():
                    x,y,c,h=rec
                    assert c==h==72 and y+h<=len(atlas) and x+c<=atlas.shape[1]
                    mt=atlas[y:y+h,x:x+c]
                    digest=hashlib.sha256(mt.tobytes()).hexdigest();digests.add(digest)
                    assert 80<int((mt[:,:,3]>32).sum())<2390
                    if key=='pad':plate=mt
                assert not r['comparison']['spill'] and not r['comparison']['foreError'] and not r['comparison']['clipError']
                assert not r['comparison']['lost'] and r['comparison']['distToCover']==0
                leak=blocked(bare,p,i)
                assert leak==0,('actor should occlude rear',i,state,leak)
                results[state+'Intrusion']=leak
                for key in ('forePixels','behind','reveal','visibleMetal','contactInk','fingerChanges','handArea','radius2','peakRear','greenOutside','paletteGreen'):
                    results[state+'_'+key]=r['comparison'][key]
                # Independent contact at the exit from the grip, ahead of
                # the palm, outside the deliberately variable hand aperture.
                u,v0=lead
                assert pair(bare,p,g)>120 and np.count_nonzero(changed(p[v0-3:v0+4,u-3:u+4],bare[v0-3:v0+4,u-3:u+4]))>9,(i,state,'missing front')
                if state=='halberd' and 58<=i<=68:
                    # A separately authored visible interval to prevent a false
                    # pass from simply deleting the complete shaft on the turn.
                    L,R={58:(414,442),59:(377,441),60:(365,442),61:(367,447),62:(369,445),63:(368,443),
                         64:(368,443),65:(375,447),66:(413,459),67:(461,488),68:(441,476)}[i]
                    xx=np.arange(L,R)
                    yy=np.rint(g[1]+(xx-g[0])*math.tan(track['theta'])).astype(int)
                    hits=int(np.sum(np.any(p[yy,xx]!=bare[yy,xx],axis=1)))
                    assert hits==R-L,('broken visible rod',i,hits,R-L)
                    results['reverseVisible']=hits
                if state=='halberd' and i==69:
                    assert track['depth']=='foreground' and not any(q['shield'] for q in model['views']['69']['pieces'])
                    assert abs(r['butt'][0]-128-326)<.01
                    # Third annotation. Fixed endpoints from the user's arrow.
                    xx=np.arange(391,645);yy=np.rint(512+(xx-677)*(42./311.)).astype(int)
                    hits=int(np.sum(np.any(p[yy,xx]!=bare[yy,xx],axis=1)))
                    assert hits==254,('F69 missing rod',hits)
                    assert r['comparison']['behind']==0 and r['comparison']['reveal']>0 and r['comparison']['visibleMetal']>1500
                    # The original metal has alpha 251–253. Counting only alpha
                    # 255 tests a few pixels on the knot, not the visible shaft.
                    # Demand contrast on all 254 columns, in the shaft itself,
                    # with at least 1,500 visibly changed pixels and no cut.
                    contrast=np.stack([np.max(np.abs(p[yy+j,xx,:3].astype(int)-bare[yy+j,xx,:3]),axis=1) for j in range(-9,10)])
                    strong=contrast>40
                    assert strong.sum()>=1500 and strong.sum(0).min()>=4
                    results['F69contrast']=int(strong.sum())
                    results['F69front']=hits
            xy=np.rint(points+36).astype(int)
            assert np.all(plate[xy[:,1],xy[:,0],3]>=110),(i,state,'digit outside silhouette')
            pixels.append(p[reg])
            results[state+'Opening']=round(info['opening'],3)
            results[state+'Digits']=len(points)
        assert len(digests)==4 and digits==15 and opens[0]==0<opens[1]<opens[2]
        changes=[int(np.count_nonzero(changed(pixels[j],pixels[(j+1)%3]))) for j in range(3)]
        assert min(changes)>145
        results['gripDiffMin']=min(changes)
        results.setdefault('reverseVisible',0);results.setdefault('F69front',0);results.setdefault('F69contrast',0)
        edges=edge(bare)
        assert not edges['green'],('remaining green',i,edges)
        assert edges['lap95']<62 and 182000<edges['area']<304000,(i,edges)
        return results,edges
    with ThreadPoolExecutor(3) as executor:rows,edges=zip(*executor.map(test,range(96)))
    csvout(d/'contacts.csv',rows)
    csvout(d/'edges.csv',[dict(frame=i,**v) for i,v in enumerate(edges)])
    return dict(style='video exposure contact and holdout, not anatomical recognition',
        poses=96,handStates=288,thumbPlusFourProfiles=288,distinctSurfaceCells=384,
        minWristAlpha=min(r[t+'WristAlpha']for r in rows for t in states),
        visibleSecondPalms=sum(r['otherVisible'] for r in rows),minStatePatchDifference=min(r['gripDiffMin']for r in rows),
        nearHoldoutPoses=sum(r['guarded']for r in rows),intrusion=sum(r[t+'Intrusion'] for r in rows for t in states[1:]),
        reverseVisible=sum(r['reverseVisible']for r in rows),frontF69=rows[69]['F69front'],
        edge=aggregate(edges),refinedBySprite=sum(r['counters']['refined'] for r in sprite['frames']),
        plate=sprite['plate'],contactTable=sha(camera))

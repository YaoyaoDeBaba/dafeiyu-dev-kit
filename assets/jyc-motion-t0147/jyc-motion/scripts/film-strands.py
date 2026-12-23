"""Offline 1:1 comparison for dragonfilm. Never writes to either take.
Optional R3b work/film directory allows fixed-band matching before and after.
No user-specific paths. See references/film-strands.md for samples.
"""
import json,numpy as np,cv2 as cv,sys,hashlib,argparse
from pathlib import Path as P
from functools import lru_cache
cv.setNumThreads(1)
H=834;W=1112
PALE=(237,233,223)
DIM=(20,27,34)
PILOT=[*range(5,8),*range(14,18),*range(22,28),*range(45,50),*range(88,96)]
ARMS=('bare','sword','halberd')
def lum(a):return cv.cvtColor(a[:,:,:3],cv.COLOR_RGB2GRAY)
def blend(a,bg=PALE):
    alpha=np.float32(a[:,:,3:])/255
    return np.uint8(.5+a[:,:,:3]*alpha+(1-alpha)*np.float32(bg))
def read(p):
    return cv.cvtColor(cv.imdecode(np.fromfile(p,np.uint8),-1),cv.COLOR_BGRA2RGBA)
def binary(p):return np.fromfile(p,np.uint8).reshape(H,W,4)
def load(p):return json.loads(p.read_text(encoding='utf8'))
def rect(box):
    x,y,w,h=box;return np.s_[y:y+h,x:x+w]
def hf(a):
    y=np.float32(lum(a))
    return float(np.abs(y-cv.GaussianBlur(y,(0,0),1))[2:-2,2:-2].mean())
def gap(a):
    y=lum(a)
    return round(float(np.percentile(y,95)-np.percentile(y,5)),3)
def weak(a):
    s=a[:,:,3]
    d=cv.distanceTransform(np.uint8(s<190),cv.DIST_L2,5)
    return int(((s>=14)&(s<120)&(d>=4))[318:509,108:228].sum())
def marker(a,T=18):
 r,g,b,t=cv.split(a.astype(np.int16))
 z=(r-g>T)&(r-b>=T)&(b-g>=-3)&(r>75)&(t>=126)
 n,l,s,j=cv.connectedComponentsWithStats(np.uint8(z))
 return np.isin(l,np.where(s[1:,4]>=26)[0]+1)
def red(a,T=18):
 m=marker(a,T)
 if m.sum()<15:return [-999,-999]
 yy,xx=np.where(m)
 return [int(np.partition(q,9)[9])for q in [xx,yy]]
# X=232 excludes the red haft ribbon which crosses X=240, Y=326 in F81.
# The final hook itself is fully within X=130..231 on all seven exposures.
regions=[('first',list(range(22,28)),[101,286,176,168]),('second',list(range(45,51)),[95,272,175,170]),('return',list(range(30,38)),[60,308,190,195]),('rebound',list(range(52,59)),[65,265,198,193]),('swing',list(range(64,70)),[125,312,174,145]),('last',list(range(76,83)),[130,325,102,148])]

def arc(src,t):
 w=rect([164,309,59,74])
 a=src[w][:,:,3]
 if (np.max(a,axis=0)<t).any():return None
 y=(a>=t).argmax(0)
 ix=np.arange(len(y))
 f0=a[y-1,ix].astype(float);f1=a[y,ix].astype(float)
 assert y.min()>0
 g=y+(t-f0)/(f1-f0)-1
 drift=g[1:-1]-(g[2:]+g[:-2])/2
 return np.round([g.min()+309,g.max()+309,np.mean(np.abs(drift)),np.sum(np.abs(drift)>.75),np.max(np.abs(drift))],4)

class Take:
    def __init__(self,base,extra=None):
        self.base=P(base)
        self.matte=(P(extra) if extra else self.base)/'matte'
        self.pilot=bool(extra)
        self.model=load(self.base/'rig/dragonfilm.json')
    @lru_cache(18)
    def get(self,i,n='Q'):
        i=i%96
        if n=='P':return binary(self.matte/f'P{i}.rgba')
        if n=='Q':
            name='preloop' if self.pilot and i not in PILOT else 'qc'
            return read(self.base/name/f'F{i:02}.png')
        if n.startswith('u-'):d=self.base/'exports/unlit'/n[2:]
        else:d=(self.base/'exports' if self.pilot else self.base/'exports/alpha')/n
        return read(d/f'F{i:02}.png')[158:158+H,128:128+W]
def edge(raw,take,baseline):
    w=rect([112,315,174,179])
    def band(a):
        k=np.ones((5,5),np.uint8)
        return (cv.dilate(a,k)>24)&(cv.erode(a,k)<235)
    def roll(mask,a,b):
        def bright(bg):return cv.absdiff(lum(blend(a,bg)),lum(blend(b,bg)))[mask]
        da=cv.absdiff(a[:,:,3],b[:,:,3])[mask]
        lp=bright(PALE);dp=bright(DIM)
        return np.array([mask.sum(),(da>=16).sum(),(lp>=9).sum(),(dp>=9).sum(),da.sum(),lp.sum(),dp.sum()],dtype='int64')
    def summary(z):
        out=np.sum(z,0);names='samples alpha16 pale9 dark9 absAlpha absPale absDark'.split()
        return dict(zip(names,out.tolist()),alphaPercent=round(float(100*out[1]/out[0]),4),pairs=[q.tolist() for q in z])
    native=[];same=[];prev=[];sample=[];arcRows=[]
    for i in range(10):
        im=take.get(i)
        sample.append(dict(i=i,alpha=[int(im[y,x,3]) for x,y in [(259,487),(244,405)]],pale=[int(lum(blend(im))[y,x]) for x,y in [(259,487),(244,405)]]))
        arcRows.append({str(t):arc(im,t).tolist() for t in [48,128]})
        if i==9:break
        j=i+1
        a,b=im[w],take.get(j)[w]
        x,y=take.get(i,'P')[w],take.get(j,'P')[w]
        near=cv.absdiff(x,y).max(2)
        steady=(near<=3)&(cv.blur(np.float32(near),(3,3))<=5)
        steady&=(x==raw[i][w]).all(2)&(y==raw[j][w]).all(2)
        native.append(roll(steady&(band(a[:,:,3])|band(b[:,:,3])),a,b))
        if baseline:
            m,n=baseline.get(i)[w],baseline.get(j)[w]
            old=(baseline.get(i,'P')[w]==raw[i][w]).all(2)&(baseline.get(j,'P')[w]==raw[j][w]).all(2)
            use=steady&old&(band(m[:,:,3])|band(n[:,:,3]))
            same.append(roll(use,a,b));prev.append(roll(use,m,n))
    out=dict(perTake=summary(native),trace=sample,arc=arcRows)
    if baseline:out.update(currentSame=summary(same),oldSame=summary(prev))
    return out
def tips(raw,current,baseline,trial):
    res={}
    for key,ids,box in (regions[:2] if trial else regions):
        w=rect(box)
        axis=int(key=='last')
        vals=[]
        for i in ids:
            if trial and i not in PILOT:continue
            def get(im):return box[axis]+red(im[w])[axis]
            r=dict(i=i,raw=get(raw[i]),plate=get(current.get(i,'P')),q=get(current.get(i)))
            if baseline:r.update(previous=get(baseline.get(i)))
            vals.append(r)
        res[key]=dict(axis='xy'[axis],box=box,rows=vals)
    return res

def details(raw,cur,old,ids):
    fingers=[];loop=[]
    for i in [14,15,16,17,38,39,40,41]:
        if i not in ids:continue
        x,y=cur.model['views'][str(i)]['points']['palmA']
        w=rect([x-128-12,y-158-6,14,12])
        a=rect([413,329,83,86])
        control=int((cur.get(i)[a]==raw[i][a]).all(2).sum())
        u=rect([x-128-13,y-158-14,27,28])
        # Wider window includes the thumb and a small strip of the grip.
        # It is an auxiliary texture measure, not the finger spacing check.
        detail={'raw':round(hf(raw[i][u]),4)}
        f=dict(i=i,raw=gap(raw[i][w]),nativeShoulder=control,handDetail=detail)
        for state in ARMS:
            f[state]=gap(cur.get(i,state)[w])
            detail[state]=round(hf(cur.get(i,state)[u]),4)
            if old:
                f['old_'+state]=gap(old.get(i,state)[w])
                detail['old_'+state]=round(hf(old.get(i,state)[u]),4)
        fingers.append(f)
    for i in range(88,96):
        w=rect([422,398,81,156])
        pos=raw[i][w];r=dict(i=i,rawHF=hf(pos))
        for prefix,t in [('',cur),('old_',old)]:
            if not t:continue
            q=t.get(i);nxt=t.get(i+1)
            r[prefix+'weak']=weak(q)
            r[prefix+'hf']=hf(q[w])
            r[prefix+'lossPct']=round(100*(1-hf(q[w])/hf(pos)),4)
            r[prefix+'step']=round(float(cv.absdiff(lum(blend(q)),lum(blend(nxt)))[244:475,73:393].mean()),4)
            if not prefix:
                assert all(np.array_equal(q[w],t.get(i,s)[w])for s in ARMS)
                r['sameCropAllStates']=True
        loop.append(r)
    return fingers,loop
def scans(cur,base,ids):
    import film_checks as fc
    core=cur.model
    assert core['keys']==list(range(96)) and core['fps']==24 and len(core['parent'])==35
    if base:
        for k in ('parent','chains','events','keys','ground','equipment','frames','fps','sourceRect'):
            assert core[k]==base.model[k],k
    lit=None
    if not cur.pilot:
        lit={(r['f'],r['weapon']) for r in load(cur.base/'exports/inspect.json')['rows'] if
              r['f']<96 and r['weapon']!='bare' and r.get('fx')}
        assert len(lit)==50
    rows=[]
    for i in ids:
        p=core['views'][str(i)];t=core['timeline'][i]
        g=t['hand'];sock=np.int32(p['points']['palm'+g])-[128,158]
        wrist=np.int32(p['points']['wrist'+g])-[128,158]
        xx,yy=np.rint(np.linspace(sock,wrist,32)).astype(int).T
        if base:
            view=base.model['views'][str(i)]
            assert p['grasp']['landmarks']==view['grasp']['landmarks']
            assert all(t[k]==base.model['timeline'][i][k] for k in ('key','hand','hit','hold'))
            for point in set(view['points'])-{'curl','tail','flow','cape'}:
                assert p['points'][point]==view['points'][point]
        full=cur.get(i,'bare');q=cur.get(i)
        assert np.array_equal(full[:,:,3],q[:,:,3])
        opaque=q[:,:,3]==255
        assert not np.any(cv.absdiff(full,q)[opaque])
        arm={};minAlpha=255;leaks=0
        skin=fc.edge(cv.cvtColor(q,cv.COLOR_RGBA2BGRA))
        for state in ARMS:
            a=cur.get(i,state)
            # The standard renderer writes a separate unlit image only when
            # light is live. Otherwise the emitted PNG is already unlit.
            unlit=cur.get(i,'u-'+state) if state!='bare' and (cur.pilot or (i,state) in lit) else a
            if state!='bare':
                leaks+=fc.blocked(full,unlit,i)
                assert fc.pair(full,unlit,sock)>120
            minAlpha=min(minAlpha,int(unlit[yy,xx,3].min()))
            lm=p['grasp']['landmarks'][state]
            assert len(lm['digits'])==4 and len(lm['thumb'])==2
            arm[state]=dict(open=lm['opening'],alpha=int(a[sock[1],sock[0],3]))
        assert minAlpha>=230 and leaks==0 and not skin['green'],(i,leaks,minAlpha,skin)
        assert len(set(k['open']for k in arm.values()))==3
        rows.append(dict(i=i,hand=g,depth=core['equipment']['tracks'][i]['depth'],hit=t['hit'],arm=arm,wristAlpha=minAlpha,leak=leaks,skin=skin))
    return rows
def census(raw,cur,base):
    """Companion table. A comparison only on native pixels of BOTH plates.
    RGB, alpha and matte measurements are from one camera at unit scale.
    Exclude the artificial F95 to F00 join; see loop[] instead.
    """
    w=rect([52,248,323,317])
    kernel=np.ones((5,5),np.uint8)
    def get(i):
        p=raw[i][w]
        def metrics(t):
            a=t.get(i)[w].copy()
            direct=(t.get(i,'P')[w]==p).all(2)
            alpha=a[:,:,3]
            band=(cv.dilate(alpha,kernel)>24)&(cv.erode(alpha,kernel)<235)
            return (direct,band,alpha,lum(blend(a,PALE)),lum(blend(a,DIM)))
        return p,metrics(cur),metrics(base)
    def diff(row0,row1,mask):
        names=['alpha16','pale9','dark9']
        return {k:int((cv.absdiff(row0[j+2],row1[j+2])[mask]>=thr).sum())
                for j,(k,thr) in enumerate(zip(names,(16,9,9)))}
    rows=[];samples=0
    before=get(0)
    for i in range(1,96):
        after=get(i)
        near=cv.absdiff(before[0],after[0]).max(2)
        steady=(near<=3)&(cv.blur(np.float32(near),(3,3))<=5)
        same=steady&before[1][0]&before[2][0]&after[1][0]&after[2][0]
        mask=same&(before[2][1]|after[2][1])
        cnt=int(mask.sum())
        samples+=cnt
        rows.append(dict(f=i,samples=cnt,
            current=diff(before[1],after[1],mask),
            previous=diff(before[2],after[2],mask)))
        before=after
    def total(k):return {key:sum(row[k][key] for row in rows) for key in ('alpha16','pale9','dark9')}
    return dict(box=[52,248,323,317],pairs=rows,samples=samples,current=total('current'),previous=total('previous'))
def verify_base(take):
    b=load(take.base/'build.json')
    assert b['shaDecoded']=='016d5f529dfa538ce278e0207a5b65f67a5299867ab0696887d972824adf79ac'
    assert len(b['runtime'])==119 and len(b['recipe'])==12
    assert load(take.base/'measure.json')['pass']
    for r in b['runtime']:
        f=take.base/r['path']
        assert f.resolve().is_relative_to(take.base.resolve())
        with f.open('rb') as file:assert hashlib.file_digest(file,'sha256').hexdigest()==r['sha256'].lower()
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('source',type=P,help='A3 source.rgba, 97 x 1112 x 834 x 4')
    ap.add_argument('take',type=P)
    ap.add_argument('out',type=P,help='new .json, outside the measured folders')
    ap.add_argument('--baseline',type=P,help='optional R3b working take, not its release ZIP')
    ap.add_argument('--pilot',type=P,help='only for the T0153 26-frame pilot, path to folder containing matte/')
    args=ap.parse_args()
    assert not args.out.exists() and args.out.suffix=='.json'
    assert all(not args.out.resolve().is_relative_to(p.resolve()) for p in [args.take,args.baseline,args.pilot,args.source.parent] if p)
    m=hashlib.sha256()
    with args.source.open('rb')as f:
        for piece in iter(lambda:f.read(1<<21),b''):m.update(piece)
    assert m.hexdigest()=='016d5f529dfa538ce278e0207a5b65f67a5299867ab0696887d972824adf79ac'
    raw=np.memmap(args.source,np.uint8,'r',shape=(97,H,W,4))
    sys.path.insert(0,str(P(__file__).resolve().parent))
    ids=PILOT if args.pilot else list(range(96))
    cur=Take(args.take,args.pilot)
    base=Take(args.baseline) if args.baseline else None
    if base:verify_base(base)
    E=edge(raw,cur,base)
    T=tips(raw,cur,base,args.pilot)
    f,l=details(raw,cur,base,ids)
    r=scans(cur,base,ids)
    def avg(rows,k):return float(np.mean([x[k]for x in rows]))
    mag={s:round(100*avg(f,s)/avg(f,'raw'),3)for s in ['sword','halberd']}
    loss=avg(l[1:],'lossPct')
    delta={tag:max(abs(row['q']-row['raw'])for row in v['rows'])for tag,v in T.items()}
    passed=dict(trajectory=all(max(np.diff([w['q'] for w in T[k]['rows']]))<=0 and delta[k]<=5 for k in ('first','second')),
                fringe=E['perTake']['alphaPercent']<=7.24,creases=min(mag.values())>=90,bracer=abs(loss)<=5)
    if base:passed['matched']=E['currentSame']['alpha16']<=E['oldSame']['alpha16']*.5
    if not args.pilot:
        passed['sixRegions']=max(delta.values())<=5 and len(delta)==6
        passed['edge95']=max(x['skin']['lap95'] for x in r)<62
        passed['motion']=([x['i'] for x in r if x['hit']]==[24,46,58,70] and
                          [i for i in range(1,len(r))if r[i]['hand']!=r[i-1]['hand']]==[10,82])
    summary=dict(exposures=3*len(ids),rawSha256=m.hexdigest(),mode='pilot' if args.pilot else 'full',
                 gapPct=mag,meanBracerLossPct=round(loss,3),maxTipDelta=delta,lowChange=E['perTake']['alphaPercent'],
                 green=sum(x['skin']['green']for x in r),worstWrist=min(x['wristAlpha']for x in r),criteria=passed)
    if not args.pilot:
        summary['buildSha256']=hashlib.sha256((args.take/'build.json').read_bytes()).hexdigest()
    out=dict(summary=summary,tips=T,fingers=f,loop=l,edge=E,frames=r)
    if base and not args.pilot:out['commonBand']=census(raw,cur,base)
    with args.out.open('x',encoding='utf8',newline='\n')as file:json.dump(out,file,ensure_ascii=False,indent=2)
    print(json.dumps(summary))
    assert all(passed.values()),'review candidate before delivery'
if __name__=='__main__':main()

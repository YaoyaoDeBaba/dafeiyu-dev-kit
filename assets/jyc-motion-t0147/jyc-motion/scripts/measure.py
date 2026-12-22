"""Native-resolution scoring in the source plane. No warping or best-fit alignment.
Source labels must be frozen before scoring. Shared marks are flagged, never
reported as independent motion tracking. All bounds use [x0,y0,x1,y1)."""
import json,sys,math
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import numpy as np
from collections import deque

def roi(box,W,H):
    x,y,r,b=map(int,box)
    if not (0<=x<r<=W and 0<=y<b<=H):raise ValueError(('invalid region',box,W,H))
    return (slice(y,b),slice(x,r))

def inset(t):
    h,w=t.shape;q=np.zeros_like(t)
    if min(h,w)<5:return q
    # exactly the five by five solid reference test used in the two examples
    a=t[:,2:-2]&t[:,1:-3]&t[:,:-4]&t[:,3:-1]&t[:,4:]
    q[2:-2,2:-2]=a[2:-2]&a[1:-3]&a[:-4]&a[3:-1]&a[4:]
    return q

def island(mask):
    y,x=np.nonzero(mask)
    pix=set(zip(y.tolist(),x.tolist()))
    winner=(0,[])
    while pix:
        j,i=pix.pop();stack=[(j,i)];size=0;l=r=i;t=b=j
        while stack:
            y,x=stack.pop();size+=1;l=min(l,x);r=max(r,x);t=min(t,y);b=max(b,y)
            for v in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)):
                if v in pix:pix.remove(v);stack.append(v)
        winner=max(winner,(size,[l,t,r+1,b+1]))
    return winner

def counts(M):return int(np.count_nonzero(M))
def rate(a,b,box):
    aa=a[box];bb=b[box];n=counts(aa|bb)
    if n==0:raise ValueError('empty IoU ROI')
    return counts(aa&bb)/n

def neck(src,mask,x,y,t):
    def longest(row):
        best=run=0
        for u in row:
            run=run+1 if u else 0;best=max(best,run)
        return best
    def skin(x):
        r,g,b=src[y:t,x,:3].astype(np.int16).T
        return longest(mask[y:t,x]&(r>85)&(r>g+10)&(g>b-9))
    gap=sorted(longest(~mask[y:t,x+dx]) for dx in [-2,-1,0,1,2])[2]
    return [gap,skin(x),skin(x+4)]

def ground(mask,box):
    x,y,r,b=box
    row=(mask[y:b,x:r]).sum(axis=1)
    indices=np.flatnonzero(row>=3)
    return int(indices[-1]+y) if indices.size else None

def defects(a,b):
    lost=inset(a)&~b;extra=inset(b)&~a
    return lost,extra

def selftest():
    a=np.zeros((64,80),bool);a[4:60,5:75]=True
    b=a.copy();b[20:26,22:29]=False
    lost,extra=defects(a,b)
    if not(rate(a,b,np.s_[:,:])>.98 and counts(lost)==42 and island(lost)==(42,[22,20,29,26]) and not extra.any()):raise ValueError('missing piece')
    if not ground(a,[5,50,15,64])==59:raise ValueError('ground')
    print('High IoU + 42-pixel missing island and sole check OK')

def main(job):
    payload=json.loads(job.read_bytes())
    cfg=payload['cfg'];w,h,N=cfg['width'],cfg['height'],cfg['frames']
    l,t,r,b=cfg['bounds']
    plane=roi(cfg['bounds'],w,h)
    src=np.memmap(Path(payload['input'])/'source.rgba',mode='r',dtype='uint8',shape=(N+1,h,w,4))
    output=Path(payload['output'])
    rows=json.loads((output/'proof/capture.json').read_bytes())['rows']
    def one(f):
        lab=payload['labels'][f];z=rows[f];raw=src[f]
        ref=np.zeros((h,w),bool);im=np.zeros_like(raw)
        im[plane]=np.asarray(Image.open(output/'work/matte'/f'F{f:02}.png').convert('RGBA'))
        g=raw[plane][:,:,1].astype(np.int16)-np.maximum(raw[plane][:,:,0],raw[plane][:,:,2])
        ref[plane]=(g<=cfg.get('maskGreen',6))
        cut=im[:,:,3]>=128
        areas={name:roi(v,w,h) for name,v in lab['regions'].items()}
        if not areas:raise ValueError('no part regions')
        missed,extra=defects(ref,cut)
        vals={k:dict(lost=counts(missed[window]),extra=counts(extra[window]),valid=counts(ref[window])) for k,window in areas.items()}
        solids=[];holes=[];failure=[];invalid=[]
        for k in ('solid','open'):
            for x,y in lab.get(k,[]):
                if not(0<=x<w and 0<=y<h):raise ValueError('probe outside frame')
                yes=k=='solid'
                if bool(ref[y,x])!=yes:invalid.append([k,x,y]);continue
                (solids if yes else holes).append([x,y])
                if bool(cut[y,x])!=yes:failure.append([k,x,y])
        soles=[]
        for j,box in enumerate(lab['feet']):
            roi(box,w,h)
            a=ground(ref,box);o=ground(cut,box)
            groundY=lab['floor'][j];tol=cfg.get('soleTolerance',1)
            soles.append(dict(ref=a,actual=o,delta=None if None in [a,o] else abs(a-o),
                              sourceContact=a is not None and abs(a-groundY)<=tol,
                              actualContact=o is not None and abs(o-groundY)<=tol))
        rays=[]
        for x,y,end in lab['neck']:
            if not (2<=x<w-4 and 0<=y<end<=h):raise ValueError(('neck ray',x,y,end))
            a=neck(raw,ref,x,y,end);o=neck(im,cut,x,y,end)
            rays.append([a,o,max(abs(v-u) for v,u in zip(a,o))])
        if not rays or len(soles)!=2:raise ValueError('neck / feet data required')
        points=lab.get('markers',{})
        delta={key:math.dist(z['points'][key],xy) for key,xy in points.items() if key not in lab.get('occluded',[])}
        black=skin=gold=0
        for key in lab.get('materials',[]):
            v=areas[key];old=raw[v][:,:,:3].astype('int16');new=im[v]
            R,G,B=old.transpose(2,0,1)
            s=(R>140)&(R>G+13)&(G>B-7)&(B>75)&ref[v]
            d=(R>135)&(G>69)&(R>G+11)&(G>B+26)&ref[v]
            skin+=counts(s);gold+=counts(d);black+=counts((s|d)&(new[:,:,3]>128)&(new[:,:,:3].max(2)<60))
        neckLeak=None
        if 'collar' in lab:
            v=roi(lab['collar'],w,h)
            def flesh(u):
                R,G,B,A=u[v].astype('int16').transpose(2,0,1)
                return (R>=140)&(R>G+13)&(G>B-7)&(B>75)&(A>=128)
            neckLeak=counts(flesh(im)&~flesh(raw))
        body=rate(ref,cut,roi(lab['body'],w,h));head=rate(ref,cut,roi(lab['head'],w,h))
        maxneck=max(zz[-1] for zz in rays)
        roiLost=sum(k['lost'] for k in vals.values())
        possibleGreen=counts(cut[plane]&((im[plane][:,:,1].astype('int16')-np.maximum(im[plane][:,:,0],im[plane][:,:,2]))>=16))
        fringe=cut&~inset(cut)
        iso=counts(fringe[1:-1,1:-1]&~cut[1:-1,:-2]&~cut[1:-1,2:]&~cut[:-2,1:-1]&~cut[2:,1:-1])
        return dict(f=f,ref=f+cfg.get('start',0),body=body,head=head,full=rate(ref,cut,plane),joint=max(delta.values()) if delta else None,markers=delta,
            neck=maxneck,rays=rays,collar=neckLeak,areas=vals,core=roiLost,fullLost=counts(missed),extra=counts(extra),
            island=island(missed),solid=len(solids),open=len(holes),invalid=invalid,probeFailures=failure,
            feet=soles,material=dict(skin=skin,gold=gold,black=black),green=possibleGreen,speck=iso,hand=lab.get('hand'))
    with ThreadPoolExecutor(3) as pool:results=list(pool.map(one,range(N+1)))
    with (output/'proof/coverage.json').open('x',encoding='utf-8') as fd:json.dump(results,fd,ensure_ascii=False,separators=(',',':'))
    print(len(results),'scored incl. seam; playback min IoU',min(q['body'] for q in results[:-1]))
if __name__=='__main__':
    if sys.argv[1]=='test':selftest()
    else:main(Path(sys.argv[1]))

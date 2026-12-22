"""RGBA-preserving WebP and same-slot residuals, derived from T-0142.
No staging image or extra pose is used to reconstruct a donor. All page/sequence
comparisons include alpha and RGB behind alpha=0. Only opaque RGB is predicted
for approximate matches. Identical rectangles can reference all four channels.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from collections import defaultdict
from PIL import Image
import sys, json, hashlib, shutil
import numpy as np

def check(cond, msg):
    if not cond:
        raise ValueError(str(msg))

def read(f):
    return json.loads(f.read_bytes())

def save(f, v):
    f.parent.mkdir(exist_ok=True, parents=True)
    with f.open('x', encoding='utf-8') as fd:
        json.dump(v, fd, ensure_ascii=False, separators=(',', ':'))

def safe(base, f):
    z=(base/f).resolve()
    check(z.is_relative_to(base.resolve()), f)
    return z

def rgba(f):
    with Image.open(f) as im:
        return np.array(im.convert('RGBA'))

def digest(pix):
    return hashlib.sha256(pix.tobytes()).hexdigest()

def encode(a, dst, old=None):
    dst.parent.mkdir(parents=True,exist_ok=True)
    Image.fromarray(a).save(dst, lossless=True, method=6, quality=100, exact=True)
    if old and old.suffix.lower()=='.webp' and old.stat().st_size<=dst.stat().st_size:
        shutil.copyfile(old,dst)
    check(np.array_equal(rgba(dst),a),'WebP RGBA mismatch '+str(dst))
    return dst.stat().st_size

def parts(views, pages):
    rec={}
    for key,v in views.items():
        page=Image.fromarray(pages[key])
        if 'parts' in v:
            slots=[(k,[[t['u'],t['v'],t['w'],t['h'],t['x'],t['y']]]) for k,t in v['parts'].items()]
        else:
            slots=[(part['id'],part['rects']) for part in v['pieces']]
        for k,rs in slots:
            check(rs and (key,k) not in rec, (key,k))
            x=min(t[4] for t in rs);y=min(t[5] for t in rs)
            w=max(t[4]+t[2] for t in rs)-x;h=max(t[5]+t[3] for t in rs)-y
            im=Image.new('RGBA',(w,h))
            for u,b,c,d,i,j in rs:
                check(0<=u<u+c<=page.width and 0<=b<b+d<=page.height,'atlas rectangle: '+k)
                im.paste(page.crop((u,b,u+c,b+d)),(i-x,j-y))
            box=im.getbbox() or (0,0,1,1)
            im=im.crop(box)
            rec[key,k]=(im,x+box[0],y+box[1],rs)
    return rec

def align(a,b):
    u=np.asarray(a.convert('RGBa'),dtype=np.int16);v=np.asarray(b.convert('RGBa'),dtype=np.int16)
    h,w=u.shape[:2]; H,W=v.shape[:2]
    total=int(u.sum()+v.sum());best=(-1,0,0)
    for dy in range(round((H-h)/2)-3,round((H-h)/2)+4):
        for dx in range(round((W-w)/2)-3,round((W-w)/2)+4):
            x=max(0,-dx);y=max(0,-dy);X=min(w,W-dx);Y=min(h,H-dy)
            if x>=X or y>=Y:continue
            common=int(np.minimum(u[y:Y,x:X],v[y+dy:Y+dy,x+dx:X+dx]).sum())
            best=max(best,(2*common/max(total,1),dx,dy))
    return best

def spans(t,s,dx,dy):
    _,x,y,rects=t;_,a,b,rs=s
    for u,v,w,h,X,Y in rects:
        for i,j,c,d,A,B in rs:
            l=X-x+dx+a-A;top=Y-y+dy+b-B
            L=max(0,-l);T=max(0,-top);R=min(w,c-l);D=min(h,d-top)
            if R>L and D>T:yield [u+L,v+T,R-L,D-T,i+l+L,j+top+T]

def plan(rec,pages):
    groups=defaultdict(list);seen={};similar=[];exact=[]
    for (key,k),(im,x,y,rs) in rec.items():
        sig=(k,im.size,digest(im))
        if sig in seen:
            exact.append((1.,k,seen[sig],key))
            continue
        seen[sig]=key
        t=np.asarray(im.resize((40,40),Image.Resampling.LANCZOS).convert('RGBa')).astype('float32')
        for prev,m,size in groups[k]:
            if any(abs(a-b)>.15*max(a,b) for a,b in zip(im.size,size)):continue
            score=float(1-np.abs(t-m).sum()/max(1,np.maximum(t,m).sum()))
            if score>=.95:similar.append((round(score,6),k,prev,key))
        groups[k].append((key,t,im.size))
    refs=defaultdict(list);assigned=set();donors=set();details=[]
    for index,(coarse,k,a,b) in enumerate(exact+sorted(similar,reverse=True)):
        if (a,k) in assigned or (b,k) in assigned or (b,k) in donors:continue
        target=rec[b,k];base=rec[a,k]
        same=index<len(exact)
        score,dx,dy=(1.,0,0) if same else align(target[0],base[0])
        if score<.95:continue
        boxes=list(spans(target,base,dx,dy))
        if not boxes:continue
        if same:
            same=all(np.array_equal(pages[b][v:v+h,u:u+w],pages[a][y:y+h,x:x+w]) for u,v,w,h,x,y in boxes)
        assigned.add((b,k));donors.add((a,k))
        refs[b].append([a,k,boxes]+([1] if same else []))
        details.append(dict(slot=k,base=a,target=b,score=score,exact=same))
    return refs,details,len(seen),len(similar)

def transform(out,refs,pages,inverse=False):
    pixels=0
    for a,k,boxes,*flag in refs:
        for u,v,w,h,x,y in boxes:
            q=out[v:v+h,u:u+w];t=pages[a][y:y+h,x:x+w]
            if flag:
                q[:]=t if inverse else 0; pixels+=w*h
                continue
            ok=(q[:,:,3]==255)&(t[:,:,3]==255);pixels+=int(ok.sum())
            q[ok,:3]=q[ok,:3]+t[ok,:3] if inverse else q[ok,:3]-t[ok,:3]
    return pixels

def decode(model,src,hashes,restore=None):
    pages={k:rgba(safe(src,v['file'])) for k,v in model['views'].items()}
    for k,v in model['views'].items():
        out=pages[k].copy()
        transform(out,v.get('predict',[]),pages,True)
        check(digest(out)==hashes[k]['sha256'] and list(out.shape)==hashes[k]['shape'],'restore mismatch '+k)
        if restore:
            f=safe(restore,v['file']).with_suffix('.png')
            f.parent.mkdir(exist_ok=True,parents=True)
            Image.fromarray(out).save(f,compress_level=3)
            check(digest(rgba(f))==hashes[k]['sha256'],'PNG roundtrip')
            v['file']=f.relative_to(restore).as_posix();v.pop('predict',None)
    return len(pages)

def build(cfg):
    root=Path(cfg['base'])/'rig';dst=Path(cfg['dest']);filename=cfg['file']
    model=read(root/filename);views=model['views']
    check(len({v['file'] for v in views.values()})==len(views),'one atlas per pose required')
    pages={k:rgba(safe(root,v['file'])) for k,v in views.items()}
    records=parts(views,pages)
    refs,details,exactUnique,coarse=plan(records,pages)
    hashes={k:dict(shape=list(a.shape),sha256=digest(a)) for k,a in pages.items()}
    def page(pair):
        key,v=pair;orig=pages[key];out=orig.copy()
        counts=transform(out,refs[key],pages)
        old=safe(root,v['file'])
        file='atlas/'+old.stem+'.webp';plain=dst/'plain'/file;shared=dst/'shared'/file
        enc=encode(orig,plain,old)
        v['file']=file
        if refs[key]:
            encode(out,shared);v['predict']=refs[key]
        else:
            shared.parent.mkdir(exist_ok=True,parents=True);shutil.copyfile(plain,shared)
        return [key,counts,enc,shared.stat().st_size,old.stat().st_size]
    with ThreadPoolExecutor(5) as pool:
        rows=list(pool.map(page,views.items()))
        n=decode(model,dst/'shared',hashes)
        save(dst/'shared'/filename,model)
        for v in views.values():v.pop('predict',None)
        save(dst/'plain'/filename,model)
        count=len(details)
        report=dict(pages=n,parts=len(records),exactUnique=exactUnique,exact=sum(d['exact'] for d in details),candidates=coarse,
            unique=len(records)-count,reused=count,predictedPixels=sum(r[1] for r in rows),
            atlas={k:sum(r[j] for r in rows) for j,k in [(4,'original'),(2,'plain'),(3,'shared')]},
            directVerified=n,inverseVerified=n,maxChannelDifference=0,details=details,hashes=hashes,checks=rows,series={})
        print('pages',n,'parts',len(records),'shared',count,report['atlas'],flush=True)
        def one(pair):
            src,d=pair
            a=rgba(src);enc=encode(a,d)
            return [src.name,src.stat().st_size,enc,[int(a[:,:,3].min()),int(a[:,:,3].max())],digest(a)]
        for s in cfg.get('series',[]):
            pairs=[(safe(Path(cfg['base']),s['folder'])/f'F{i:02}.png',dst/s['name']/f'F{i:02}.webp') for i in range(s['start'],s['start']+s['count'])]
            rr=list(pool.map(one,pairs))
            report['series'][s['name']]=dict(before=sum(r[1] for r in rr),after=sum(r[2] for r in rr),verified=len(rr),frames=rr)
            print(s['name'],len(rr),'RGBA verified',flush=True)
        save(dst/'codec.json',report)

def selftest():
    a=np.zeros((9,9,4),dtype='uint8');a[1:7,1:7]=[180,92,131,255];a[2,3,3]=3
    b=a.copy();c=a.copy();c[2,2,1]+=2
    pages={'a':a,'b':b,'c':c}
    rec={ (s,'s'):(Image.fromarray(t),0,0,[[0,0,9,9,0,0]]) for s,t in pages.items() }
    refs,det,n,_=plan(rec,pages)
    check(len(det)==2 and n==2 and sum(r['exact'] for r in det)==1,'exact and near fixture')
    coded={k:t.copy() for k,t in pages.items()}
    for k,t in coded.items():transform(t,refs[k],pages)
    for k,t in coded.items():
        out=t.copy();transform(out,refs[k],coded,True);check(np.array_equal(out,pages[k]),k)
    print('Exact and near-slot lossless fixtures OK')

if __name__=='__main__':
    if sys.argv[1]=='test':selftest()
    elif sys.argv[1]=='pack':build(read(Path(sys.argv[2])))
    elif sys.argv[1]=='restore':
        dest=Path(sys.argv[3]);d=Path(sys.argv[2]);cfg=read(d/'job.json')
        model=read(d/'shared'/cfg['file'])
        n=decode(model,d/'shared',read(d/'codec.json')['hashes'],dest)
        save(dest/cfg['file'],model)
        print('Restored RGBA pages',n)
    else:raise ValueError('pack, restore or test')

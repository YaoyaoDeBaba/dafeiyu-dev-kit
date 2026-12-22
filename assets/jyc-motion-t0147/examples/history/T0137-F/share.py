from pieces import *
import shutil
def align(a,b):
    u=np.asarray(a.convert('RGBa'),dtype=np.int16);v=np.asarray(b.convert('RGBa'),dtype=np.int16)
    h,w=u.shape[:2]; H,W=v.shape[:2]
    total=int(u.sum()+v.sum());best=(-1,0,0)
    for dy in range(round((H-h)/2)-3,round((H-h)/2)+4):
        for dx in range(round((W-w)/2)-3,round((W-w)/2)+4):
            x=max(0,-dx);y=max(0,-dy);X=min(w,W-dx);Y=min(h,H-dy)
            if x>=X or y>=Y:continue
            common=int(np.minimum(u[y:Y,x:X],v[y+dy:Y+dy,x+dx:X+dx]).sum())
            score=2*common/max(total,1)
            best=max(best,(score,dx,dy))
    return best
def spans(t,s,dx,dy):
    _,_,_,x,y,rects=t;_,_,_,a,b,rs=s
    for u,v,w,h,X,Y in rects:
        for i,j,c,d,A,B in rs:
            l=X-x+dx+a-A;top=Y-y+dy+b-B
            L=max(0,-l);T=max(0,-top);R=min(w,c-l);D=min(h,d-top)
            if R>L and D>T:yield [u+L,v+T,R-L,D-T,i+l+L,j+top+T]
def build(action):
    root=src[action]/'rig';dst=Path(action)/'rig';dst.mkdir(parents=True,exist_ok=True)
    model,records=read(action)
    bykey={(f,k):r for r in records for f,k in [r[:2]]}
    pages={k:np.asarray(Image.open(root/v['file']).convert('RGBA')) for k,v in model['views'].items()}
    refs=defaultdict(list);assigned=set();donors=set();details=[]
    for coarse,k,a,b in json.load(open(action+'/pairs.json')):
        if (a,k) in assigned or (b,k) in assigned or (b,k) in donors:continue
        target=bykey[b,k];base=bykey[a,k]
        score,dx,dy=align(target[2],base[2])
        if score<.95:continue
        boxes=list(spans(target,base,dx,dy))
        if not boxes:continue
        assigned.add((b,k));donors.add((a,k))
        refs[b].append([a,k,boxes]);details.append(dict(slot=k,base=a,target=b,score=score))
    def work(pair):
        key,v=pair;orig=pages[key];out=orig.copy();counts=0
        def transform(buf,inverse):
            pixels=0
            for a,k,rects in refs[key]:
                for u,z,w,h,x,y in rects:
                    q=buf[z:z+h,u:u+w];t=pages[a][y:y+h,x:x+w]
                    ok=(q[:,:,3]==255)&(t[:,:,3]==255)
                    pixels+=int(ok.sum())
                    q[ok,:3]=q[ok,:3]+t[ok,:3] if inverse else q[ok,:3]-t[ok,:3]
            return pixels
        counts=transform(out,False)
        filename='atlas/'+Path(v['file']).stem+'.webp'
        plain=Path(action)/'plain'/filename
        enc(Image.fromarray(orig),plain)
        if v['file'].endswith('.webp') and plain.stat().st_size>(root/v['file']).stat().st_size:shutil.copyfile(root/v['file'],plain)
        v['file']=filename
        if refs[key]:
            enc(Image.fromarray(out),dst/filename)
            v['predict']=refs[key]
        else:
            (dst/'atlas').mkdir(exist_ok=True);shutil.copyfile(plain,dst/filename)
        return [key,counts,plain.stat().st_size,(dst/filename).stat().st_size]
    with ThreadPoolExecutor(5) as pool: rows=list(pool.map(work,model['views'].items()))
    # Validate against the actual compressed donor pages, not any original in memory.
    old=pages
    pages={k:np.asarray(Image.open(dst/v['file']).convert('RGBA')) for k,v in model['views'].items()}
    for k,v in model['views'].items():
        out=pages[k].copy()
        for a,slot,rs in v.get('predict',[]):
            for u,z,w,h,x,y in rs:
                q=out[z:z+h,u:u+w];t=pages[a][y:y+h,x:x+w];ok=(q[:,:,3]==255)&(t[:,:,3]==255)
                q[ok,:3]=q[ok,:3]+t[ok,:3]
        assert np.array_equal(out,old[k]),k
    save=lambda p,o:p.write_text(json.dumps(o,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    file='jyc-'+action+'.json'
    save(dst/file,model)
    for v in model['views'].values():v.pop('predict',None)
    save(Path(action)/'plain'/file,model)
    data=dict(pages=len(rows),parts=len(records),unique=len(records)-len(assigned),reused=len(assigned),predictedPixels=sum(r[1] for r in rows),plain=sum(r[2] for r in rows),shared=sum(r[3] for r in rows),details=details,checks=rows)
    save(Path(action)/'sharing.json',data);print(action,str(data)[:230],flush=True)
if __name__=='__main__':
    for a in src:build(a)


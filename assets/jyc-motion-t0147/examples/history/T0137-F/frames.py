from pathlib import Path
from PIL import Image
import json, hashlib, os
from concurrent.futures import ThreadPoolExecutor
os.chdir(Path(__file__).parent)
src={'run':Path('../T0137-D/Loop'),'attack':Path('../T0137-E/attack')}
def enc(im,dst):
    dst.parent.mkdir(parents=True,exist_ok=True)
    im.save(dst,lossless=True,method=6,quality=100,exact=True)
    with Image.open(dst) as check:
        assert im.size==check.size and im.tobytes()==check.convert('RGBA').tobytes(),dst
def one(pair):
    f,d=pair
    im=Image.open(f).convert('RGBA')
    enc(im,d)
    return [f.name,f.stat().st_size,d.stat().st_size,im.getextrema()[-1],hashlib.sha256(im.tobytes()).hexdigest()]
if __name__=='__main__':
    results={}
    with ThreadPoolExecutor(5) as pool:
        for action,folder,target,start,count in [('run','render','run/frames',57,18),('attack','work/matte','attack/frames',0,96),('attack','work/render','attack/stage',0,96)]:
            rows=list(pool.map(one,[(src[action]/folder/f'F{i:02}.png',Path(target)/f'F{i:02}.webp') for i in range(start,start+count)]))
            results[target]=dict(before=sum(r[1] for r in rows),after=sum(r[2] for r in rows),alpha=list(set(r[3] for r in rows)),verified=len(rows),frames=rows)
            print(target,str(results[target])[:105],flush=True)
            Path('frames.json').write_text(json.dumps(results,indent=1))


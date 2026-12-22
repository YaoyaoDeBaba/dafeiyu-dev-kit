"""Compare stored image bytes before considering decoded pixels. Keep actor and background separate."""
import sys, json, hashlib
from pathlib import Path
from PIL import Image
import numpy as np
from concurrent.futures import ThreadPoolExecutor
def compare(row):
    base=Path(sys.argv[2])
    f=base/row['path']
    if not f.resolve().is_relative_to(base.resolve()):raise ValueError(f)
    match=hashlib.sha256(f.read_bytes()).hexdigest()==row['sha256']
    entry={'name':row['path'],'bytesEqual':match,'rgba':match,'max':0,'changed':0,'alpha':0}
    if not match:
        ref=Path(sys.argv[1]).parent/'frames'/row['path']
        if not ref.exists():ref=Path(row['absolute'])
        if not ref.is_file() or hashlib.sha256(ref.read_bytes()).hexdigest()!=row['sha256']:
            raise ValueError('Original input missing/changed. For portable use compare canonical RGBA hashes from verification record.')
        a,b=[np.asarray(Image.open(t).convert('RGBA'),dtype=np.int16) for t in (ref,f)]
        d=np.abs(a-b)
        entry.update(rgba=not bool(d.any()),max=int(d.max()),changed=int(np.any(d,axis=-1).sum()),alpha=int(d[:,:,3].max()))
    return entry
with ThreadPoolExecutor(4) as pool:
    print(json.dumps(list(pool.map(compare,json.loads(Path(sys.argv[1]).read_bytes())['frames']))))

"""Independent atlas reconstruction + browser readback. Run by motion.cjs film test."""
from pathlib import Path
import numpy as np
import cv2 as cv
import sys,json,math,hashlib
from concurrent.futures import ThreadPoolExecutor
cv.setNumThreads(1)
cv.ocl.setUseOpenCL(False)
import film_checks as checksB
d,s=map(Path,sys.argv[1:])
data=lambda p:json.loads(p.read_text('utf-8'))
read=lambda p:cv.imdecode(np.fromfile(p,np.uint8),cv.IMREAD_UNCHANGED)
model=data(d/'rig/dragonfilm.json')
probe=data(d/'exports/inspect.json')
checks=data(d/'review/controls.json')
live=data(d/'review/playback.json')
old=data(d/'old.json')
sample=data(s/'sample.json')
marks=np.loadtxt(s/'recipe/marks.tsv',dtype=np.int32)
raw=np.memmap(s/'input/source.rgba',dtype=np.uint8,mode='r',shape=(97,834,1112,4))
X,Y,W,H=model['sourceRect']
stats=probe['stats']
assert sample['source']['sha8']=='8FAA61B5' and sample['endCheck']==96 and sample['keys']==list(range(96))
assert stats['frames']==96 and stats['exposures']==288 and stats['cleanSwitches']==96 and stats['comparedMasks']==192
assert stats['maxGap']==0 and stats['maxResidual']<1e-6 and stats['repeatExact']==3
assert not (stats['outside'] or stats['missing'] or stats['requests'] or stats['runtimeErrors'] or stats['emptyLights'])
assert stats['hits']==[24,46,58,70] and stats['switches']==[10,82] and stats['lights']==50
assert stats['minContact']>=235 and not (checks['network'] or checks['errors'])
assert len(checks['passed'])>=41 and all(not r['outside'] for r in checks['list'])
# Timing is measured independently of frame-accurate export. A dropped frame in
# the live viewer must be reported, even if all generated files are intact.
assert len(live)==4 and all(q['unique']==96 and q['lost']==0 and q['cycleMs']>0 for q in live), 'See review/playback.json: missing or skipped display frames'
assert all(abs(q['cycleMs']-4000)<200 for q in live)
assert len(live[-1]['swaps'])==6
assert all(x['play'] and x['weapon']==x['expected'] for x in live[-1]['swaps'])
assert all(v['hold'] and v['key']==i for i,v in enumerate(model['timeline']))
assert model['fps']==24 and model['frames']==96 and len(model['views'])==96
assert len(model['parent'])==35 and model['keys']==list(range(96))
assert set(q['weapon'] for q in probe['rows'])=={'bare','sword','halberd'}
assert len(set(model['equipment']['files'].values()))==19
assert sum(int(bool(t['light'])) for t in model['equipment']['tracks'])==25
def diff(a,b):
    return float(cv.absdiff(a,b).mean())
def fr(i):return 'F%02d.png'%i
def view(i):return model['views'][str(i)]
def pic(i):return read(d/'qc'/fr(i))
def small(rgba):
    g=cv.resize(rgba,(278,209),interpolation=cv.INTER_AREA).astype(np.float32)
    return np.uint8((g[:,:,:3]*g[:,:,3:]+(255-g[:,:,3:])*180)/255+.5)
def premul(a):
    return ((a[:,:,:3].astype(np.uint16)*a[:,:,3:]+127)//255).astype(np.uint8)
def part_check(i):
    v=view(i);t=model['timeline'][i];q=pic(i)
    assert q.shape==(H,W,4)
    conn=model['parent'];points=v['points']
    assert set(points)==set(conn) and set(t['local'])==set(conn)
    for name,parent in conn.items():
        pt=np.array(t['local'][name])+(points[parent] if parent else np.zeros(2))
        assert np.allclose(points[name],pt,atol=1e-6)
    assert t['hand']==old[i]['e']['channel'] and t['hit']==old[i]['e']['hit']
    palm=points['palm'+t['hand']]
    assert math.dist(checksB.frame_points(i,marks)+[X,Y],palm)<=5.001
    grip=np.array(palm)-[X,Y]
    assert q[grip[1],grip[0],3]>=235
    ids=[z['id'] for z in v['pieces']]
    assert ids[-1]=='knuckles' and 'head' in ids and 'gauntlet' in ids
    assert len(ids)==len(set(ids)) and not any(x.startswith(('blade','edge','guard','ji','sword','light')) for x in ids)
    # A rig page must exactly tile clean body pixels with no full-figure fallback.
    atlas=read(d/'rig'/v['file']);out=np.zeros_like(q)
    assert list(atlas.shape)==[v['height'],v['width'],4]
    encoded=0;duplicate=0;rects=0
    for part in v['pieces']:
        assert part['from'] in points and part['to'] in points
        assert math.dist(points[part['from']],points[part['to']])>0
        cnt=0
        for u,y,w,h,px,py in part['rects']:
            left=px-X;top=py-Y
            assert 0<=u<u+w<=v['width'] and 0<=y<y+h<=v['height']
            assert 0<=left<left+w<=W and 0<=top<top+h<=H
            tile=atlas[y:y+h,u:u+w];block=out[top:top+h,left:left+w]
            take=tile[:,:,3]!=0
            repeat=take&(block[:,:,3]>0)
            if repeat.any():
                assert np.array_equal(tile[repeat],block[repeat]) and np.all(tile[:,:,3][repeat]==255)
                duplicate+=int(repeat.sum())
            cv.copyTo(tile,take.astype(np.uint8),block)
            cnt+=int(take.sum());rects+=1
        assert cnt>=part['count'] and cnt>0
        encoded+=cnt
    unique=int(np.count_nonzero(q[:,:,3]));assert unique+duplicate==encoded
    ink=q[:,:,3]>0
    exact=bool(np.array_equal(q[ink],out[ink]) and np.array_equal(q[:,:,3],out[:,:,3]))
    assert exact,'atlas reassembly F'+str(i)
    maxLayer=max(x['count'] for x in v['pieces'])/unique
    assert maxLayer<.5 and sum(x['count'] for x in v['pieces'])==unique
    # Browser pixels pass through a premultiplied surface: compare alpha and opaque RGB exactly.
    canvas=read(d/'exports/alpha/bare'/fr(i))
    paint=canvas[Y:Y+H,X:X+W]
    assert np.count_nonzero(canvas[:,:,3])==unique
    assert np.array_equal(q[:,:,3],paint[:,:,3])
    assert np.array_equal(q[q[:,:,3]==255],paint[q[:,:,3]==255])
    tol=int(cv.absdiff(premul(q),premul(paint)).max());assert tol<=1
    # Compare the visible centre of the face directly to the video. This is descriptive only:
    # the original spear, compression and reconstruction affect a number of these samples.
    x,y=marks[i,7:9];src=raw[i,y-32:y+30,x-61:x+61,:3]
    dst=q[y-32:y+30,x-61:x+61,:3][:,:,::-1]
    ma=diff(src,dst)
    # Screen-registered, fixed matte for motion measurements. Do not count the weapon as anatomy.
    return {'f':i,'pieces':len(ids),'rectangles':rects,'sharedOpaquePixels':duplicate,
      'largestLayerFraction':round(maxLayer,6),'coverage':unique,'exactAtlas':exact,'maxPremultError':tol,
      'palm':grip.tolist(),'facePatchMAE':round(ma,3),'rgba':hashlib.sha256(paint.tobytes()).hexdigest()},small(q)
with ThreadPoolExecutor(4) as pool: rows,images=zip(*pool.map(part_check,range(96)))
for i in range(96):
    rows[i]['stepMAE']=round(diff(images[i],images[i-1]),4)
def tip(k):return next(q['tip'] for q in probe['rows'] if q['f']==k and q['weapon']=='halberd')
raw0,raw95,raw96=[cv.resize(raw[i,:,:,:3],(278,209),interpolation=cv.INTER_AREA) for i in (0,95,96)]
evidence={'pass':True,'units':'px and 8-bit channels. Gaps measure the documented opaque joint pairs only.',
 'rig':stats,'atlas':{'exact':sum(int(q['exactAtlas']) for q in rows),'maxPremultError':max(q['maxPremultError'] for q in rows),
 'opaqueRGBAndAlphaExact':96,'maxLayerFraction':max(q['largestLayerFraction'] for q in rows),'rectangles':sum(q['rectangles'] for q in rows),
 'differentReadbacks':len(set(q['rgba'] for q in rows))},
 'observation':{'bodyStepMAE_95_00':rows[0]['stepMAE'],'measuredAt':[278,209],'matteRGB':[180,180,180],
 'rawStepMAE_95_00':round(diff(raw95,raw0),4),'rawStepMAE_96_00':round(diff(raw96,raw0),4),
 'seamPoleTravel':round(math.dist(tip(95),tip(0)),4),
 'largestSteps':[[q['f'],q['stepMAE']] for q in sorted(rows,key=lambda r:-r['stepMAE'])[:10]],
 'medianFaceMAE':round(float(np.median([q['facePatchMAE'] for q in rows])),3)},
 'controls':len(checks['passed']),'screens':len(checks['list']),
 'playback':[{k:v for k,v in item.items() if k not in ('swaps','stamp')} for item in live],
 'F24perturbation':[q for q in probe['rows'] if q['f']==24],'frames':rows}
assert evidence['observation']['seamPoleTravel']<3
evidence['contacts']=checksB.sequence(d,s,model,probe,marks)
with (d/'measure.json').open('x',encoding='utf8') as fp:json.dump(evidence,fp,ensure_ascii=False,indent=2)
print('exact pages, lookups, contact checks',evidence['atlas'],evidence['observation'])

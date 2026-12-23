"""Export phone-friendly reviews and double-check every MP4 by decoding it again."""
from pathlib import Path
import numpy as np, cv2 as cv
from PIL import Image,ImageDraw,ImageFont
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
import hashlib,json,os,sys,subprocess,math
cv.setNumThreads(1)
cv.ocl.setUseOpenCL(False)
d,src=map(Path,sys.argv[1:3])
work=d/'screening';dest=d/'media';stills=dest/'对照图';stack=work/'stack';slow=work/'slow';quad=work/'quad'
m=json.loads((d/'rig/dragonfilm.json').read_text('utf-8'))
source=json.loads((src/'sample.json').read_text('utf-8'))['source']
original=Path(os.environ.get('JYC_RAW',Path(source['absolute']).parent.parent))/source['path']
assert hashlib.sha256(original.read_bytes()).hexdigest()==source['sha256']
slots=['halberd','sword','bare']
labels=['方天画戟','原剑','徒手']
stops=[24,46,58,70]
ink='#143733';cream='#f3ecd9';gold='#f3cb89';vermilion='#b84b2b';smoke='#adc1b4'
FONTS=Path(os.getenv('WINDIR','C:/Windows'))/'Fonts'
@lru_cache(None)
def family(size,face='text'):
    f={'text':'msyh.ttc','b':'msyhbd.ttc','kai':'simkai.ttf','mono':'consolab.ttf'}[face]
    return ImageFont.truetype(str(FONTS/f),size)
def label(g,x,y,s,n=24,c=cream,face='text',anchor='lm'):
    g.text((x,y),s,font=family(n,face),fill=c,anchor=anchor)
def image(f):
    with Image.open(f) as q: return q.convert('RGB')
def refs(i):return image(src/'input/ref'/('F%02d.jpg'%i))
def paper(i,k):return image(d/'exports/paper'/slots[k]/('F%02d.jpg'%i))
def unlit(i,k,shade='#efeee5'):
    path=d/'exports/unlit'/slots[k]/('F%02d.png'%i)
    if not path.exists():path=d/'exports/alpha'/slots[k]/('F%02d.png'%i)
    with Image.open(path) as q:
        clean=Image.new('RGB',q.size,shade);clean.paste(q,(0,0),q);return clean
def jpg(im,fn,q=96):im.save(fn,quality=q,subsampling=0,optimize=False)
def resize(im,w,h):
    return Image.fromarray(cv.resize(np.asarray(im),(w,h),interpolation=cv.INTER_AREA if im.width>w else cv.INTER_LANCZOS4))
def phase(i):
    # All timecodes below use the source frame number, including the 1/4-speed section.
    if i<10:return '起势'
    if i==10:return '换至右手'
    if i<24:return '举起'
    if i<34:return '第一击'
    if i<46:return '回身'
    if i<54:return '第二击'
    if i<58:return '蓄势'
    if i<66:return '第三击'
    if i<70:return '转身'
    if i<78:return '第四击'
    if i<82:return '收势'
    if i==82:return '换回左手'
    return '归位'
def timebar(g,i,y,x0,x1):
    fx=lambda f:round(x0+(x1-x0)*f/95)
    g.line((x0,y,x1,y),fill='#57716b',width=5)
    g.line((x0,y,fx(i),y),fill=gold,width=5)
    for at in [10,24,46,58,70,82]:
        x=fx(at);w=10 if at in stops else 6
        g.polygon([(x-w,y),(x,y-w),(x+w,y),(x,y+w)],fill=gold if i>=at else smoke)
    x=fx(i)
    g.ellipse((x-9,y-9,x+9,y+9),fill=vermilion,outline=cream,width=3)
def panels(i,frames):
    # Same 4:3 actor framing on a landscape painted directly for the stacked comparison.
    page=Image.new('RGB',(864,1536),ink)
    for j,im in enumerate(frames):
        y=101+j*460
        card=resize(image(d/'exports/wide'/slots[j]/('F%02d.jpg'%i)),864,456)
        a=ImageDraw.Draw(card)
        a.rounded_rectangle((42,43,100,100),radius=10,fill=vermilion)
        label(a,71,74,'0'+str(j+1),32,'#fff6df','mono','mm')
        for k,c in enumerate(labels[j]):label(a,70,150+k*55,c,47,ink,'kai','mm')
        a.line((70,364,70,410),fill='#a69772',width=2)
        page.paste(card,(0,y))
    g=ImageDraw.Draw(page)
    label(g,30,49,'姜月初',51,'#ffefd0','kai')
    label(g,211,48,'龙铠',36,gold,'kai')
    label(g,331,50,'攻击动作',27,'#d3e0d8','text')
    label(g,834,50,'F%02d'%i,38,'#f8efd9','mono','rm')
    label(g,30,1506,'同一套动作',22,cream)
    timebar(g,i,1507,207,678)
    label(g,835,1506,phase(i),24,gold if i not in stops else '#fffcf2','b','rm')
    return page
def rate_label(page,slow):
    g=ImageDraw.Draw(page)
    g.rounded_rectangle((516,25,715,78),radius=15,fill='#244d47' if not slow else '#8e3a25')
    label(g,615,51,'慢放   0.25×' if slow else '原速   1×',26,'#fff4dd','b','mm')
def grid(i,frames):
    page=Image.new('RGB',(1600,1200),ink);g=ImageDraw.Draw(page)
    q=refs(i)
    ref=Image.new('RGB',(1368,1026),(54,96,50));ref.paste(q,(128,158))
    for k,im in enumerate([ref]+frames):
        x=800*(k%2);y=600*(k//2)
        page.paste(resize(im,800,600),(x,y))
        g.rounded_rectangle((x+16,y+15,x+216,y+74),radius=12,fill=ink if k else '#853820')
        label(g,x+116,y+44,(['原片']+labels)[k]+'  F%02d'%i,24,cream,'b','mm')
    g.line((799,0,799,1199),fill=ink,width=4);g.line((0,599,1599,599),fill=ink,width=4)
    return page
def card(i):
    frames=[paper(i,k) for k in range(3)]
    ph=panels(i,frames);name='F%02d.jpg'%i
    rate_label(ph,False);jpg(ph,stack/name,97)
    rate_label(ph,True);jpg(ph,slow/name,97)
    jpg(grid(i,frames),quad/name,97)
def titleboard(title,sub,rows,cols,fun,path,size=(388,291),frameLabel=True):
    w,h=size;pad=17;gap=8;W=pad*2+w*len(cols)+gap*(len(cols)-1);H=189+(h+gap)*len(rows)+10
    bg=Image.new('RGB',(W,H),ink);a=ImageDraw.Draw(bg)
    label(a,pad,43,title,40,'#fff2d7','b');label(a,pad,98,sub,25,'#d5dfd6')
    for k,word in enumerate(cols):label(a,pad+k*(w+gap),155,word,28,gold if k else '#b4dcd0','b')
    for j,i in enumerate(rows):
        top=189+j*(h+gap)
        for k,c in enumerate(cols):
            left=pad+k*(w+gap)
            im=fun(i,k)
            if isinstance(im,tuple):im,t=im
            else:t='F%02d'%i
            bg.paste(resize(im,w,h),(left,top))
            if (frameLabel and k==0) or frameLabel=='all':
                width=a.textlength(t,font=family(25,'mono'))+26
                a.rounded_rectangle((left+10,top+10,left+10+width,top+51),radius=6,fill=ink)
                label(a,left+23,top+31,t,25,cream,'mono')
    jpg(bg,path)
def boards():
    def focus(i,k):
        return unlit(i,k).crop((72,70,1300,991))
    titleboard('姜月初 · 龙铠    /    四击与换手','同一身体与动作    ·    关闭外层刀光    ·    保留原剑火纹',[10,22,24,46,58,70,82],labels,focus,stills/'01-三态关刀光.jpg')
    titleboard('转身挥击    /    F19 至 F26','左侧为原片，右侧为新骨架挂戟    ·    连续八帧，保留动作模糊',list(range(19,27)),['原片','骨架 · 方天画戟'],lambda f,k:paper(f,0).crop((128,158,1240,992)) if k else refs(f),stills/'02-转身对照.jpg',(488,366))
    def crop_sw(i,k):
        f=i+k-1
        return unlit(f,1 if i in [10,82] else 0).crop((60,65,1312,1004)),'F%02d'%f
    titleboard('换手与命中    /    前后各一帧','从左向右读    ·    两次换手用原剑，四击用方天画戟    ·    刀光关闭',[10,24,46,58,70,82],['前一帧','事件帧','后一帧'],crop_sw,stills/'03-换手四击前后.jpg',(399,299),'all')
    def hand(i,k):
        dx,dy=m['views'][str(i)]['points']['palm'+m['timeline'][i]['hand']]
        return unlit(i,k,'#c7d5d2').crop((dx-147,dy-106,dx+147,dy+115))
    titleboard('握拳与护手    /    局部放大','右手 A 与左手 B 依次交接    ·    看拇指、四指和护腕衔接',[9,10,14,24,45,58,65,68,69,70,81,82],labels,hand,stills/'04-握点局部.jpg',(374,281))
    def seam(i,k):return paper(i,k).crop((180,155,1216,932))
    titleboard('循环接缝    /    末帧回到起势','F96 只作核对    ·    实际循环是 F95 后直接播放 F00',[92,93,94,95,0,1],labels,seam,stills/'05-循环接缝.jpg',(395,296))
    detail={0:(272,108,652,393),19:(198,174,661,521),24:(318,537,678,807),57:(27,244,531,622),
            65:(118,325,498,610),68:(426,192,802,474),69:(396,374,813,687),81:(383,305,759,587),84:(410,361,796,651)}
    def clear(i,k):
        b=detail[i]
        if not k:return refs(i).crop(b)
        x,y,w,h=b
        return unlit(i,2,['','#f8f3e8','#344b55'][k]).crop((x+128,y+158,w+128,h+158))
    titleboard('徒手    /    遮挡与边缘','原片、浅底与深底    ·    检查发丝、龙角、披风、胸甲与腿侧',list(detail),['原片','徒手 · 浅底','徒手 · 深底'],clear,stills/'06-遮挡与双底.jpg',(392,294))
    def edit(i,k):
        p=d/'exports'/('edited' if k else 'alpha')/slots[i]/'F24.png'
        with Image.open(p) as im:
            out=Image.new('RGB',im.size,'#efeee5');out.paste(im,(0,0),im);return out
    # The edit below changes shoulderA, unlike the interactive palm-only slider.
    motion=json.loads((d/'measure.json').read_text('utf-8'))['F24perturbation'][0]['edit']['palmMotion']
    titleboard('关节传动测试    /    F24',f'持械肩骨转动 12°，手掌移动 {motion:.2f} px    ·    仅测试传动，未写入成片',[0,1,2],['原姿势','肩骨 +12°'],lambda i,k:edit(i,k).crop((204,240,1328,970)),stills/'07-关节传动.jpg',(558,362),False)
    for n,i in enumerate((24,58,70)):jpg(image(stack/('F%02d.jpg'%i)),stills/('%02d-同屏F%02d.jpg'%(8+n,i)))

def execute(args,**opts):
    return subprocess.check_output(list(map(str,args)),creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),**opts)
ff=['ffmpeg','-v','error','-xerror','-hide_banner','-nostdin','-threads','4']
trans='scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+full_chroma_inp+lanczos,format=yuv420p'
dst=['-threads','5','-c:v','libx264','-profile:v','high','-crf','15','-preset','fast','-pix_fmt','yuv420p','-r','24','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-movflags','+faststart']
def seq(dir,rate=24):return ['-framerate',rate,'-start_number',0,'-i',dir/'F%02d.jpg']
def encode(folder,n,frames=96,audio=False):
    cmd=ff+['-n']+seq(folder)
    if frames==480:
        filters='[0:v]'+trans+',fps=24,setpts=PTS-STARTPTS[normal];[1:v]'+trans+',fps=24,setpts=PTS-STARTPTS[slow];[normal][slow]concat=n=2:v=1:a=0[combined]'
        cmd+=seq(slow,6)+['-filter_complex',filters,'-map','[combined]','-an','-frames:v',frames]
    else:
        if audio:cmd+=['-i',original]
        cmd+=['-vf',trans,'-map','0:v:0','-t','4']
        if audio:cmd+=['-map','1:a:0','-af','atrim=start=0:end=4,asetpts=PTS-STARTPTS','-c:a','aac','-b:a','160k']
        else:cmd+=['-an']
    execute(cmd+dst+[dest/n])
def verify(n,framecount,w,h,audio=False,source_dir=None):
    clip=dest/n
    meta=json.loads(execute(['ffprobe','-v','error','-show_streams','-show_format','-of','json',clip]))
    v=next(q for q in meta['streams'] if q['codec_type']=='video')
    a=[q for q in meta['streams'] if q['codec_type']=='audio']
    assert int(v['nb_frames'])==framecount and (v['width'],v['height'])==(w,h) and v['avg_frame_rate']=='24/1'
    assert abs(float(v['duration'])-framecount/24)<.0001 and v['codec_name']=='h264' and v['pix_fmt']=='yuv420p'
    assert abs(float(meta['format']['duration'])-framecount/24)<.0011
    assert bool(a)==audio
    if a:
        assert a[0]['codec_name']=='aac' and abs(float(a[0]['duration'])-4)<.001
        execute(ff+['-i',clip,'-map','0:a:0','-f','null','-'])
    # Decode every image, in presentation order, and compare with independently decoded source JPEGs.
    rw,rh=w//4,h//4
    buf=execute(ff+['-i',clip,'-map','0:v:0','-vf',f'zscale=matrixin=709:rangein=limited:matrix=gbr:range=full:w={rw}:h={rh}:filter=bilinear,format=gbrp','-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','-'])
    arr=np.frombuffer(buf,np.uint8).reshape((-1,rh,rw,3))
    assert len(arr)==framecount
    err=[];last=None
    for j in range(framecount):
        i=j if j<96 else (j-96)//4
        base=source_dir if j<96 else slow
        if last!=(i,base):
            exp=np.asarray(resize(image(base/('F%02d.jpg'%i)),rw,rh))
            last=(i,base)
        err.append(round(float(cv.absdiff(arr[j],exp).mean()),4))
    assert max(err)<3.0,(n,'difference from reference',max(err))
    return dict(file=n,sha256=hashlib.sha256(clip.read_bytes()).hexdigest(),bytes=clip.stat().st_size,frames=len(arr),seconds=float(v['duration']),
      outputSize=[w,h],fps=v['avg_frame_rate'],codec=v['codec_name'],pix_fmt=v['pix_fmt'],audio='AAC 4s' if a else None,verificationSize=[rw,rh],
      meanMAE=round(float(np.mean(err)),4),maxMAE=max(err),perFrameMAE=err)
def run():
    for folder in (work,stack,slow,quad,stills):folder.mkdir(parents=True,exist_ok=False)
    with ThreadPoolExecutor(4) as pool:list(pool.map(card,range(96)))
    boards()
    defs=[('01-方天画戟.mp4',96,1368,1026,True,d/'exports/paper/halberd'),
          ('02-原剑.mp4',96,1368,1026,True,d/'exports/paper/sword'),
          ('03-徒手.mp4',96,1368,1026,False,d/'exports/paper/bare'),
          ('04-三态同屏-原速与慢放.mp4',480,864,1536,False,stack),
          ('05-原片与三态对照.mp4',96,1600,1200,True,quad)]
    video=[]
    for t in defs:
        n,frames,w,h,audio,base=t
        encode(base,n,frames,audio)
        q=verify(*t);video.append(q)
        print(n,q['frames'],q['seconds'],q['sha256'][:8],'max frame MAE',q['maxMAE'],flush=True)
    with (dest/'video-check.json').open('x',encoding='utf8') as file:json.dump(dict(video=video,passAll=len(video)==5,**{'pass':True}),file,indent=2,ensure_ascii=False)
if __name__=='__main__':run()

// Read-only playback of the sealed B and the two development regressions. Never opens a new stride.
import I from '../tools/io.cjs';
import {ticket,stable,loadRig,ensure} from '../T0137-A/driver.mjs';
import {dir,prev,assemble} from './adapter.mjs';
import {uri} from '../tools/board.mjs';
const {read,write,sha}=I;
export default async function(api){
 const b=read(prev+'first.result.json'),same=read(dir+'same/result.json'),event=read(dir+'event/result.json');
 stable(read(prev+'production.lock.json').lock);stable(b.evidence);
 const runs=[b,same,event];for(let run of runs)stable(run.evidence);
 const {ev}=api;
 await loadRig(api,ticket(prev+'job.json'));
 await ev('window.rigs=[live]; window.film={};true');
 for(const f of b.rows.map(z=>z.f))await ev('(async()=>{const i=new Image();i.src='+JSON.stringify(uri(prev+I.file(f)))+';await i.decode();const c=live.R.make();live.R.ctx(c).drawImage(i,0,0);film['+f+']=c;return true})()');
 for(const [folder,run] of [['same',same],['event',event]]){
   await assemble(api,ticket((folder==='same'?prev:dir+'event/')+'job.json'),run.plan);
   await ev('rigs.push(live);true')
 }
 const old=await ev('('+function(contacts){
    const {R,seq}=rigs[0],audit=live.inspectMotion(R,seq,{contacts});
    for(let f=19;f<=37;f+=.25)audit.sample(f,seq.frame(f),film[f]);
    return audit.finish()
 }+')('+JSON.stringify(read(dir+'same/contacts.json'))+')');
 for(const z of read(prev+'diagnosis.json')){
   const row=old.lower.find(a=>a.f===z.f);ensure(z.maxLost===row.maxLost&&z.total===row.total,'old mask definition changed '+z.f)
 }
 function summarize(r,ins){
   const total=rows=>({
     n:rows.length,body:rows.filter(z=>z.body>=.90).length,head:rows.filter(z=>z.head>=.85).length,
     joint:rows.filter(z=>z.joint<=8).length,neck:rows.filter(z=>z.neck<=5).length,travel:rows.filter(z=>z.extra<=4).length,
     core:rows.filter(z=>!Object.values(r.tracked.source.find(q=>q.f===z.f).fixed).some(v=>v.lost)).length,
     probes:rows.filter(z=>!r.tracked.source.find(q=>q.f===z.f).bad.length).length,
     unique:rows.reduce((s,z)=>s+ins.lower.find(q=>q.f===z.f).total,0)
   });
   const select=r.rows.filter(z=>!z.control);
   return {mode:'seen only',keys:r.rows.filter(z=>z.control).map(z=>z.f),all:total(r.rows),nonkey:total(select),split:r.summary,
    errors:r.rows.map(z=>({...z,missing:ins.lower.find(x=>x.f===z.f).total,bootA:r.tracked.source.find(x=>x.f===z.f).fixed.bootA.lost})),
    samples:r.samples,math:r.math,boundary:r.boundary,straight:r.straight,det:r.minDet,feet:ins.contact,warnings:ins.warnings,worst:ins.worst,
    automatic:r.automatic??r.pass}
 }
 const report={original:summarize(b,old),same:summarize(same,same.inspection),event:summarize(event,event.inspection)};
 const files=[prev+'first.result.json',prev+'diagnosis.json',dir+'event/result.json',dir+'same/result.json'];
 const proof=await ev('('+function(reports){
   const {R}=live,board=R.make(1544,1444),g=R.ctx(board);
   const title=(text,x,y,size=16,color='#d8e7e7')=>{g.font=size+'px Microsoft YaHei';g.fillStyle=color;g.fillText(text,x,y)};
   g.fillStyle='#112630';g.fillRect(0,0,board.width,board.height);
   title('跑步方法回归    /    F19–37 已见样本    ·    每版 10 张制作图',22,39,24,'#8be6cb');
   title('缺口为下身原片内缩 2 px 后未覆盖的像素，含位移差。橙色为制作帧。',918,36,16);
   const columns=['原片  ·  同坐标','B 首测  ·  固定隔帧','B2  ·  原制作图与新求解','B2  ·  事件选键与新拆件'];
   for(let i=0;i<4;i++)title(columns[i],20+382*i,77,18,'#b9d8da');
   for(let [row,f] of [34,24,32,33.5].entries()){
     for(let i=0;i<4;i++){
        const x=14+382*i,y=92+row*337;
        g.fillStyle='#98ada6';g.fillRect(x,y,372,288);
        let src=film[f],text='F'+f+'   原片',color='#e3fbff';
        if(i){
           const rig=rigs[i-1];rig.seq.frame(f);src=rig.R.surface;
           const z=reports[i-1].find(a=>a.f===f);
           if(z?.control)color='#ffbf72';
           text=z?'F'+f+(z.control?'  制作':f===34?'  非制作':'  补间')+'   关节 '+z.joint.toFixed(2)+' px    缺口 '+z.missing:'F'+f+'  换腿过程  ·  仅目视';
        }else if(!src){
           g.drawImage(film[33],354,470,372,288,x,y+70,186,144);g.drawImage(film[34],354,470,372,288,x+186,y+70,186,144);
           text='F33 与 F34    原片无半帧';
        }
        if(src)g.drawImage(src,354,470,372,288,x,y,372,288);
        title(text,x+2,y+315,16,color);
     }
   }
   return R.snap(board)
 }+')('+JSON.stringify(Object.values(report).map(d=>d.errors))+')');
 I.fs.writeFileSync(dir+'compare.png',Buffer.from(proof,'base64'));
 report.sha256=Object.fromEntries([...files,dir+'compare.png'].map(f=>[f,sha(f)]));
 write(dir+'compare.json',report);
 for(let k of ['original','same','event'])console.log(k,JSON.stringify(report[k].nonkey),report[k].feet.pass,report[k].warnings)
}

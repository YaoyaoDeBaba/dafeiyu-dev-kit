'use strict';
// Encode only freshly rendered PNGs, no source film. The 97th probe is a loop check.
const C=require('./core.cjs'),W=require('./wardrobe.cjs');
const {p,fs,run,write,guard,record,assert,id,fresh,json,root}=C;
module.exports=function encode(tag,boards,slot='media'){
 const dir=W.batch(tag),src=p.join(dir,'proof/main'),q=json(p.join(src,'frames.json')).summary;
 const out=fresh(p.join(dir,id(slot))),b=guard(root,C.full(boards));
 const cut=q.start===14,n=cut?13:96;assert.equal(q.n,n);
 const target={cycle:n,slow:4*n,attack:3*n,compare:cut?11*n:5*n},report={tag,frames:n,start:q.start,outputs:{}};
 const name=(s,ext='.mp4')=>p.join(out,s+ext),real='real',slow='slow';
 const options=['-pix_fmt','yuv420p','-c:v','libx264','-preset','fast','-crf','14','-threads','4','-movflags','+faststart'];
 const ff=(...a)=>run('ffmpeg',['-hide_banner','-loglevel','error','-n',...a],root,{stdio:'inherit'});
 const seq=(folder,hz=24)=>['-framerate',String(hz),'-start_number',String(q.start),'-i',p.join(src,folder,'F%02d.png')];
 function probe(kind){
   const file=name(kind),out=JSON.parse(run('ffprobe',['-v','error','-select_streams','v:0','-count_frames','-show_entries','stream=width,height,r_frame_rate,nb_read_frames,duration','-of','json',file])).streams[0];
   assert.equal(+out.nb_read_frames,target[kind],kind+' frame count');assert.equal(out.r_frame_rate,'24/1');
   report.outputs[kind]={...record(file),...out};console.log(kind,out.nb_read_frames,out.width,out.height,report.outputs[kind].sha8);
 }
 const concat=(dest,list)=>{
   const file=name(dest,'.list');
   write(file,list.map(k=>"file '"+k+".mp4'").join('\n')+'\n');
   ff('-f','concat','-safe','1','-i',file,'-c','copy','-movflags','+faststart',name(dest));
 };
 for(const speed of [real,slow]){
   const rate=speed===real?24:6,num=speed===real?n:n*4,count=['-frames:v',String(num)];
   const key=speed===real?'cycle':'slow';
   ff(...seq('render',rate),'-vf','fps=24',...count,...options,name(key));probe(key);
   const cap=p.join(b,speed+'.png');
   ff('-loop','1','-framerate',String(rate),'-i',cap,...seq('matte',rate),...seq('default',rate),'-filter_complex_threads','2','-filter_complex',
    '[0:v]format=rgba[bg];[1:v]scale=824:632:flags=lanczos,format=rgba[hero];[2:v]scale=824:632:flags=lanczos,format=rgba[old];[bg][hero]overlay=20:118:format=auto:eof_action=repeat[box];[box][old]overlay=20:823:format=auto:eof_action=repeat,fps=24,format=yuv420p',
    ...count,...options,name('panel-'+speed));
 }
 concat('attack',['cycle','cycle','cycle']);probe('attack');
 concat('compare',cut?['panel-real','panel-real','panel-real','panel-slow','panel-slow']:['panel-real','panel-slow']);probe('compare');
 write(p.join(out,'media.json'),report);
};
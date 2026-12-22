// The only sources for performance footage are full alpha and background
// captures of the assembled character in the offline HTML.
const {fs,ff,ref}=require('./source.cjs');
const dst=['-an','-c:v','libx264','-profile:v','high','-preset','fast','-crf','15','-pix_fmt','yuv420p','-color_trc','bt709','-color_primaries','bt709','-colorspace','bt709','-movflags','+faststart','-threads','6'];
const sequence=(name,ext='png',fps=24)=>['-framerate',String(fps),'-start_number','0','-i','work/'+name+'/F%02d.'+ext];
if(process.argv.includes('--ref')){
   fs.mkdirSync('work/ref',{recursive:true});
   ff(['-i',ref,'-frames:v','97','-start_number','0','work/ref/F%02d.png']);
}else{
   ff([...sequence('render'),'-vf','scale=out_color_matrix=bt709,format=yuv420p','-frames:v','96',...dst,'cycle.mp4']);
   ff(['-stream_loop','2','-i','cycle.mp4','-map','0:v:0','-c','copy','-movflags','+faststart','attack.mp4']);
   const filter='scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,fps=24,setpts=PTS-STARTPTS';
   ff([...sequence('normal','jpg',24),...sequence('slow','jpg',6),'-filter_complex','[0:v]'+filter+'[one];[1:v]'+filter+'[slow];[one][slow]concat=n=2:v=1:a=0[out]','-map','[out]','-r','24',...dst,'compare.mp4']);
}


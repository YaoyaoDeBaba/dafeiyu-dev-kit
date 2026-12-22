// Take the existing left-start four-hit clip only. Keep all old packages read-only.
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto');
process.chdir(__dirname);
const original='../../../角色骨骼动画-T0129/ref/',art='../../../../_资产/参考-2D骨骼动画-jyc-Spine-20261215/switchable/',baseline='../../../角色骨骼动画-T0133-B1/';
const {png}=require('../../tools/pixels.cjs');
const W=1112,H=834,N=W*H,ref=original+'attack_slash_4hits.mp4',pad=f=>'F'+String(f).padStart(2,'0');
const json=n=>JSON.parse(fs.readFileSync(n,'utf8')),write=(f,a,tab=2)=>fs.writeFileSync(f,JSON.stringify(a,null,tab)+'\n'),sha=n=>crypto.createHash('sha256').update(fs.readFileSync(n)).digest('hex');
const ff=(args,opt={})=>cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{windowsHide:true,maxBuffer:400e6,...opt});
const frame=f=>fs.readFileSync('work/src/'+pad(f)+'.rgba');
const rig=()=>{
 const x=json(original+'original.json'),clip=x.animations.attack_slash_4hits;
 const fn=Function(fs.readFileSync(baseline+'src/actor-rig.js','utf8')+'\nreturn actorRig')();
 const a=fn({bones:x.bones,slots:[],clip,duration:4});
 const scatter=f=>{
    a.sample(f/24,false);
    const b={}; for(const [name,i] of a.boneIDs){
      let [u,v,,,x,y]=a.poses[i];let L=a.boneIDs.has(name)?Number((name.startsWith('sword')?332:0)):0;
      b[name]=[x,-y,...(L?[x+u*L,-y-v*L]:[])].map(z=>Math.round(z*100)/100)
    }return b
 };
 const events=(f)=>{
    const slots={};for(const k of ['blade_A','blade_B','fire_arc','fire_sweep','handle_A','handle_B','grasp_A','grasp_B','knuckle_A','knuckle_B']){
      const slot=clip.slots[k];let t=f/24+1.e-6;
      let attachment=slot.attachment.findLast(z=>z.time<=t)?.name,alpha=slot.rgba?.findLast(z=>z.time<=t)?.color;
      if(attachment)slots[k]={attachment,alpha:alpha?parseInt(alpha.slice(-2),16)/255:1}
    }
    const hits=clip.events.filter(z=>Math.round(z.time*24)===f).map(z=>z.int);
    if(!!slots.blade_A===!!slots.blade_B)throw Error('attachment '+f);
    let channel=slots.blade_A?'A':'B';
    return {f,channel,hits,slots}
 };
 return {scatter,events,x,clip}
}
const rawMask=(p,k)=>p[k+1]-Math.max(p[k],p[k+2])<=1;
if(require.main===module){
 for(const p of ['work/src','work/check','rig/atlas','rig/light','art','proof'])fs.mkdirSync(p,{recursive:true});
 const b=rig(),anchors=[],cue=[],scores=[];
 const all=ff(['-i',ref,'-frames:v','97','-f','rawvideo','-pix_fmt','rgba','-']);
 if(all.length!==97*N*4)throw Error('unexpected # frames');
 let last;
 for(let f=0;f<=96;f++){
   let p=all.subarray(f*N*4,(f+1)*N*4);fs.writeFileSync('work/src/'+pad(f)+'.rgba',p);
   anchors.push(b.scatter(f));cue.push(b.events(f));
   if(last){
     let d=0,m=0,n=0,soft=0;
     for(let y=0;y<776;y+=2)for(let x=0;x<W;x+=2){let k=4*(y*W+x),v=+rawMask(p,k),w=+rawMask(last,k);
       if(!v&&!w||x<135&&y<100)continue;
       let delta=Math.abs(p[k]-last[k])+Math.abs(p[k+1]-last[k+1])+Math.abs(p[k+2]-last[k+2]);
       n++;d+=delta;m+=v!==w;soft+=+(delta>50);
     }
     scores.push({f,change:+(d/3/n).toFixed(2),outline:+(m/n).toFixed(4),detail:+(soft/n).toFixed(4)})
   }
   last=p
 }
 const attachments=Object.assign({},b.x.skins[0].attachments.fire_sweep,b.x.skins[0].attachments.fire_arc);
 for(const name of new Set(Object.values(attachments).map(v=>v.path)))fs.copyFileSync(art+'images/'+name+'.png','rig/light/'+name+'.png');
 write('work/bases.json',anchors,0);write('work/motion.json',scores);
 write('rig/attack-source.json',{fps:24,duration:4,name:'attack_slash_4hits',sources:{mp4:sha(ref),json:sha(original+'original.json')},bones:b.x.bones,clip:b.clip,attachments,events:cue},0);
 console.log(scores.map(q=>q.f+':'+q.change).join(' '));
}
module.exports={fs,path,W,H,N,ref,pad,json,write,frame,ff,sha,rig,png,rawMask};

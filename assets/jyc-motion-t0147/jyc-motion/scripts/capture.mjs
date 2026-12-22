import {pathToFileURL} from 'node:url';
import C from './core.cjs';
import L from './layers.cjs';
const {fs,p,assert,write,sha,mkdir}=C;
function studio(cfg){
 const M=motion,D=M.review.desk,E=M.engine,m=M.model,{bounds:[l,t,r,b],frames:n}=m,W=r-l,H=b-t;
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';return g};
 const snap=(g,jpg=false)=>g.canvas.toDataURL(jpg?'image/jpeg':'image/png',.968).split(',')[1];
 const pic=canvas(W,H),footage=canvas(W,H),shadow=paperStage(W/H),paper=canvas(W,H),raw=canvas(W,H);
 const stages={},geom=E.geometry();
 const text=(g,s,x,y,size,color,align='left',bold=false)=>{
   g.fillStyle=color;g.font=(bold?'600':'400')+' '+size+'px "Microsoft YaHei","PingFang SC",sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillText(s,x,y)
 };
 const fill=(g,color,x,y,w,h,R=0)=>{g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,R);g.fill()};
 const fit=(g,im,x,y,w,h,box=[0,0,W,H])=>{
   let [u,v,c,d]=box;const k=Math.min(w/c,h/d);
   g.drawImage(im,u,v,c,d,x+(w-c*k)*.5,y+(h-d*k)*.5,c*k,d*k)
 };
 const frameLabel=f=>'F'+String(f+(cfg.start||0)).padStart(2,'0');
 function badge(g,title,x,y,w){fill(g,'#112c28df',x,y,w,43,9);text(g,title,x+w/2,y+22,22,'#fffef5','center',true)}
 function sync(f,speed){
   const g=canvas(864,1536);fill(g,'#17322f',0,0,864,1536);
   for(const [y,img,s] of [[0,footage.canvas,'原片'],[796,paper.canvas,'骨骼动画']]){
     fill(g,y?'#e9ede6':'#1c4940',0,y,864,740);fit(g,img,0,y,864,740);badge(g,s,22,y+22,y?138:92);
   }
   text(g,speed?'原速  1×':'慢放  ¼×',24,768,23,'#fffaf0','left',true);
   fill(g,'#45605b',175,765,548,6,3);fill(g,'#ffc9a0',175,765,548*(f+1)/n,6,3);
   g.beginPath();g.arc(175+548*(f+1)/n,768,7,0,7);g.fillStyle='#fc9361';g.fill();
   text(g,frameLabel(f),838,768,24,'#fff9ef','right',true);return snap(g,true)
 }
 const chosen=new Set([...D.show,...D.detail,...D.seam].map(v=>v[0]));
 const draw=async(f,ref)=>{
   const im=new Image();im.src=ref;await im.decode();footage.drawImage(im,-l,-t);
   await M.seek(f);
   const z=E.pose(f),img=await E.page(z.key),view=document.getElementById('ink');
   pic.clearRect(0,0,W,H);E.draw(pic,img,z);let mismatch=0;
   const a=pic.getImageData(0,0,W,H).data,arr=view.getContext('2d').getImageData(0,0,W,H).data;
   for(let k=0;k<a.length;k+=4)if(a[k]!=arr[k]||a[k+1]!=arr[k+1]||a[k+2]!=arr[k+2]||a[k+3]!=arr[k+3])mismatch++;
   raw.clearRect(0,0,W,H);raw.drawImage(view,0,0);
   paper.drawImage(shadow,0,0,W,H);M.shadow(paper,z);paper.drawImage(view,0,0);
   if(chosen.has(f)){
     const keep=g=>{const copy=canvas(W,H);copy.drawImage(g.canvas,0,0);return copy.canvas};
     stages[f]=[keep(footage),keep(paper)]
   }
   let samples=f===n?1:32,math=0,boundary=0,straight=0,det=Infinity,pairs=0,fail=[];
   for(let s=0;s<samples;s++){
     const v=E.pose(f+s/32),res=geom(v,img);
     math=Math.max(math,res.math);boundary=Math.max(boundary,res.boundary);straight=Math.max(straight,res.straight);
     det=Math.min(det,res.det);pairs+=res.pairs;
     if(res.fail.length||res.det<=0||res.straight>1e-6)fail.push({at:f+s/32,details:res.fail,det:res.det,straight:res.straight})
   }
   const changes={};if(cfg.weapon?.length){
     pic.clearRect(0,0,W,H);E.draw(pic,img,z,{hidden:new Set(cfg.weapon)});
     const mask=pic.getImageData(0,0,W,H).data;
     let total=0,body=0;
     for(let k=3;k<a.length;k+=4){if(mask[k]!==a[k])total++;if(mask[k]>=128)body++}
     changes.withoutWeaponDelta=total;changes.remaining=body;
     if(cfg.editProbe){
       const {root,end,degrees,distal}=cfg.editProbe;
       const trial=E.pose(f,{[root]:degrees}),moved=geom(trial,img);
       const [u,v]=z.b[root],rad=degrees*Math.PI/180,cs=Math.cos(rad),sn=Math.sin(rad);
       let residual=0;
       for(const [name,[x,y]]of Object.entries(z.b)){
         const [a,b]=trial.b[name],turn=distal.includes(name);
         const tx=turn?u+(x-u)*cs-(y-v)*sn:x,ty=turn?v+(x-u)*sn+(y-v)*cs:y;
         residual=Math.max(residual,Math.hypot(tx-a,ty-b));
       }
       if(f===0){
         stages.gear=canvas(W,H);stages.gear.drawImage(raw.canvas,0,0);
         stages.noGear=canvas(W,H);stages.noGear.drawImage(pic.canvas,0,0);
       }
       pic.clearRect(0,0,W,H);E.draw(pic,img,trial,{hidden:new Set(cfg.weapon)});
       const bodyAfter=pic.getImageData(0,0,W,H).data;let bodyDelta=0;
       for(let i=0;i<bodyAfter.length;i++)if(mask[i]!==bodyAfter[i])bodyDelta++;
       pic.clearRect(0,0,W,H);E.draw(pic,img,trial);
       if(f===0){stages.angled=canvas(W,H);stages.angled.drawImage(pic.canvas,0,0)}
       const pix=pic.getImageData(0,0,W,H).data;
       let delta=0;for(let i=0;i<pix.length;i+=4)if(a[i]!==pix[i]||a[i+1]!==pix[i+1]||a[i+2]!==pix[i+2]||a[i+3]!==pix[i+3])delta++;
       changes.edit={residual,bodyDelta,delta,tipTravel:Math.hypot(trial.b[end][0]-z.b[end][0],trial.b[end][1]-z.b[end][1]),boundary:moved.boundary,
         ok:residual<.1&&bodyDelta===0&&delta>0&&moved.boundary<=1&&!moved.fail.length&&moved.det>0};
     }
   }
   return {matte:snap(raw),render:snap(paper),normal:f<n?sync(f,true):null,slow:f<n?sync(f,false):null,
    row:{f,key:z.key,hand:z.hand,points:z.b,hidden:z.view.hidden,layers:z.layers.map(q=>q.id),samples,pairs,math,boundary,straight,det,fail,mismatch,...changes}}
 };
 function board(kind){
   if(kind==='edit'){
     const g=canvas(1340,575);fill(g,'#f5f3ec',0,0,1340,575);
     text(g,D.character+'   /   装备槽复核',34,42,31,'#142f2b','left',true);
     text(g,frameLabel(0)+'     编辑测试',1306,42,25,'#6e736b','right');
     for(let i=0;i<3;i++){
       const x=25+i*434;fill(g,'#e2e6df',x,82,418,404,12);
       const part=[stages.gear.canvas,stages.noGear.canvas,stages.angled.canvas][i];
       fit(g,part,x,82,418,404);
       const caption=['持刀原姿','隐藏刀柄、刀刃与刀焰','绕握点转动 '+cfg.editProbe.degrees+'°'][i];
       text(g,caption,x+209,526,23,'#18352f','center',true);
     }
     return snap(g)
   }
   const seam=kind==='seam',detail=kind==='detail',list=D[kind];
   const h=detail?326:Math.round(Math.min(580,556*H/W)),step=h+75;
   const g=canvas(1200,128+step*list.length+38);
   fill(g,'#f5f3ec',0,0,1200,g.canvas.height);
   fill(g,'#ba442c',36,33,8,42,3);
   text(g,D.character+'   /   '+m.title,63,55,35,'#142f2b','left',true);
   text(g,seam?'循环接缝':detail?'局部放大':'关键姿势',1164,55,29,'#314946','right',true);
   text(g,'原片',310,109,24,'#516561','center');text(g,'骨骼动画',890,109,24,'#516561','center');
   for(let [i,[f,label,box]] of list.entries()){
     const y=136+i*step;for(let j=0;j<2;j++){
       const x=32+j*580;
       let crop=box?[box[0]-l,box[1]-t,box[2],box[3]]:null;
       let sw=crop?.[2]||W,sh=crop?.[3]||H;
       if(box){const a=556/h,ww=Math.max(sw,a*sh),hh=ww/a;crop=[Math.max(0,Math.min(W-ww,crop[0]-(ww-sw)/2)),Math.max(0,Math.min(H-hh,crop[1]-(hh-sh)/2)),ww,hh]}
       g.save();g.beginPath();g.roundRect(x,y,556,h,14);g.clip();fill(g,'#e2e7df',x,y,556,h);fit(g,stages[f][j],x,y,556,h,crop||undefined);g.restore()
     }
     text(g,frameLabel(f),35,y+h+30,25,'#ac412b','left',true);text(g,label,136,y+h+30,23,'#18352f');
   }
   return snap(g);
 }
 return {draw,board};
}
export default async function({call,ev,network,errors,delay}){
 const [a,b]=process.argv.slice(3),ctx=L.get(a,b),{cfg,output:out}=ctx,N=cfg.frames,HTML=p.join(out,'index.html');
 const path=n=>p.join(out,n);
 for(let name of ['proof','work/matte','work/render','work/normal','work/slow'])mkdir(path(name));
 const put=(n,v)=>write(path(n),Buffer.from(v,'base64'));
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await call('Page.navigate',{url:pathToFileURL(HTML).href});
 let ready=false;for(let i=0;i<350;i++){if(await ev('!!window.motion?.ready')){ready=true;break}await delay(60)}
 if(!ready)throw Error('offline viewer: '+await ev('document.body.innerText.slice(0,200)'));
 const checks=[];
 async function test(code,label){const ok=await ev(code);checks.push({label,ok});assert(ok,label)}
 await test('motion.playing','autoplay');
 await ev('motion.play(false);motion.seek(0)');
 const click=async id=>{await ev('document.getElementById("'+id+'").click();true');await delay(70)};
 await click('prev');await test('motion.frame==='+String(N-1),'wrap back');await click('next');await test('motion.frame===0','wrap forward');
 await ev('document.getElementById("seek").value=2;document.getElementById("seek").dispatchEvent(new Event("input"));true');await delay(90);
 await test('motion.frame===2&&!motion.playing','slider + pause');
 for(const v of [.25,.5,1])await test('document.querySelector(' +JSON.stringify('[data-rate="'+v+'"]')+').click();motion.speed==='+v,'speed '+v);
 const layouts={};
 async function layout(name,width,height){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});await delay(190);
   layouts[name]=await ev('('+function(){
     const bounds=id=>{const b=document.getElementById(id).getBoundingClientRect();return [b.width,b.height,b.x,b.y]};
     return {size:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],views:[bounds('left'),bounds('right')]}
   }+')()');
   const layout=layouts[name];assert(layout.document[0]<=width+1&&layout.views[1][0]>0&&layout.views[1][1]>0,name);
   const img=await call('Page.captureScreenshot',{format:'png'});put('proof/'+name+'.png',img.data);
 }
 await layout('portrait',390,844);await click('compare');await test('motion.comparison','comparison');
 await layout('paired',390,844);await layout('landscape',844,390);await layout('desktop',1366,860);
 await click('bone');await test('motion.bones','skeleton');await click('alpha');await test('motion.transparent','alpha');
 await layout('bones',390,844);await click('bone');await click('alpha');await test('!motion.bones&&!motion.transparent','reset');
 const perf=await ev('('+async function(ms){
   await motion.seek(0);const start=performance.now(),seen=new Set(),v=motion.draws;
   motion.play(true);await new Promise(ok=>{function next(t){seen.add(motion.frame);if(t-start>=ms)ok();else requestAnimationFrame(next)}requestAnimationFrame(next)});
   motion.play(false);const elapsed=performance.now()-start;
   return {ms:elapsed,draws:motion.draws-v,hz:(motion.draws-v)*1000/elapsed,seen:seen.size}
 }+')('+Math.max(2100,Math.ceil((N+12)*1000/cfg.fps))+')');
 await click('compare');await click('alpha');await test('motion.transparent&&!motion.comparison','capture surface');
 await ev('window.sheet=('+studio+')('+JSON.stringify(cfg)+');true');
 const rows=[];
 for(let f=0;f<=N;f++){
   const png=fs.readFileSync(p.join(ctx.input,'src',L.pad(f)+'.png')).toString('base64');
   const data=await ev('sheet.draw('+f+',"data:image/png;base64,'+png+'")');
   for(const key of ['matte','render','normal','slow'])if(data[key])put('work/'+key+'/'+L.pad(f)+(['matte','render'].includes(key)?'.png':'.jpg'),data[key]);
   rows.push(data.row);if(f%16===0)console.log('captured',f,'of',N);
 }
 const boards=[['compare','show'],['detail','detail'],['seam','seam']];
 if(cfg.editProbe){boards.push(['slots','edit']);checks.push({label:'editable articulated equipment, isolated from the body',ok:rows.every(v=>v.edit?.ok)})}
 for(const [name,kind] of boards){
   console.log('board',name);
   const length=await ev('window.bufferBoard=sheet.board("'+kind+'");window.bufferBoard.length');
   const chunks=[];for(let i=0;i<length;i+=524288)chunks.push(await ev('bufferBoard.slice('+i+','+(i+524288)+')'));
   await ev('delete window.bufferBoard');put(name+'.png',chunks.join(''));
 }
 const proof={html:sha(HTML),layouts,checks,perf,network,errors,rows};
 write(path('proof/capture.json'),proof);assert.equal(sha(path('work/matte/F00.png')),sha(path('work/matte/'+L.pad(N)+'.png')),'loop');
}

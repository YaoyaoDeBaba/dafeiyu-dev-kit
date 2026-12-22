import open from './open.mjs';import I from './io.cjs';
export default async function(o){
 const {size,snap}=await open(o),{ev}=o;
 const live=await ev(`(async()=>{
   let p=A.g.getExtension('WEBGL_debug_renderer_info'),gl=A.g;
   let result={gpu:p?gl.getParameter(p.UNMASKED_RENDERER_WEBGL):'undisclosed',ua:navigator.userAgent,keys:DATA.keys};
   let mismatch=[];
   for(let f=0;f<19;f++){
    seek(f);compare(f,3);const v=bg.getImageData(0,0,1112,834).data;let ct=0;
    for(let i=3;i<v.length;i+=4)ct+=+(v[i]>0);
    if(ct<10000)mismatch.push(f)
   }
   result.empty=mismatch;seek(0);result.dim=[art.width,art.height];result.gl=gl.getError();
   return result
 })()`);
 await snap('overview');await ev("el('worst').children[0].click();true");await snap('F13');
 await ev("choose(3);el('zoom').click();el('zoom').click();el('zoom').click();true");await snap('F13-error');
 await ev("el('zoom').click();choose(4);seek(8);el('bones').click();el('mesh').click();true");await snap('F08-bones');
 await ev("el('bones').click();el('mesh').click();choose(0);seek(4);true");
 let mobile=[];
 for(let w of [360,390,430,820,980,1280]){
  await size(w,w<800?844:850);let r=await ev('[innerWidth,document.body.scrollWidth,el("view").clientWidth,el("view").clientHeight]');mobile.push(r);
  if(w===390){await snap('mobile');await ev('choose(1);seek(6);true');await snap('mobile-C');await ev('choose(0);true')}
 }
 await size(1440,900);
 const test=await ev(`(async()=>{
   let click=id=>el(id).click(),test=[];
   seek(10);click('prev');test.push(time===9);click('next');test.push(time===10);
   el('speeds').children[2].click();test.push(speed===.25);el('speeds').children[0].click();
   click('loop');seek(16);play(true);await new Promise(ok=>setTimeout(ok,350));test.push(time===18&&!playing);
   click('loop');seek(0);play(true);
   const arr=[];for(let i=0;i<=155;i++)arr.push(await new Promise(ok=>requestAnimationFrame(ok)));
   play(false);let a=arr.slice(5),t=a.slice(1).map((v,k)=>v-a[k]).sort((a,b)=>a-b);
   return {test,fps:Math.round(1500000/(a.at(-1)-a[0]))/10,p95ms:+t[142].toFixed(2),gl:A.g.getError()}
 })()`);
 let report={...live,...test,mobile,http:o.network.length,errors:o.errors.length,html:I.sha('index.html')};
 console.log(report);I.write('proof/offline.json',report);
 if(live.gl||test.gl||live.empty.length||test.test.includes(false)||mobile.some(x=>x[1]>x[0]))throw Error('smoke')
}

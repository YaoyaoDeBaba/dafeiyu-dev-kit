// Offline verification and film export. Drives the same actorEngine as the single-file viewer.
import {open,file} from './film-screen.mjs';
import C from './core.cjs';
const {p,fresh,full,guard,root,id,write,assert,json}=C;
function setup(){
  const M=window.motion,E=M.engine,m=M.model,ar=E.armory,W=m.width,H=m.height,margin=210;
  function make(w=W,h=H){const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})}
  const wide=make(W+2*margin,H+2*margin),ctx=make(),tmp=make(),stage=make(),bg=paperStage(W/H),check=E.geometry(),poster=make(1728,912),sky=paperStage(864/456);
  const image=c=>c.canvas.toDataURL().split(',')[1];
  const pix=c=>c.getImageData(0,0,c.canvas.width,c.canvas.height).data;
  const aabb=c=>{
    const w=c.canvas.width,h=c.canvas.height,rgba=pix(c);
    let x0=w,x1=-1,y0=h,y1=-1,out=0,strong=0,count=0;
    for(let j=0,t=3;j<h;j++)for(let i=0;i<w;i++,t+=4){
      const a=rgba[t];if(!a)continue;
      if(i<margin||j<margin||i>=w-margin||j>=h-margin){out++;if(a>32)strong++}
      if(a<5)continue;
      count++;if(i<x0)x0=i;if(i>x1)x1=i;if(j<y0)y0=j;if(j>y1)y1=j;
    }
    return {box:[x0-margin,y0-margin,x1-margin,y1-margin],padding:[x0-margin,y0-margin,w-1-x1-margin,h-1-y1-margin],out,strong,count}
  };
  const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])n++;return n};
  const invariant=(v,msg)=>{if(!v)throw Error(msg)};
  const norm=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const start={};let body;
  // Strict, independent readback of contact, coverage and depth. Never
  // waive a whole bounding box at the hand: only actual painted alpha counts.
  const local=make(80,80),scratch=make();
  function independence(base,art,mask,z,img,it,unlit){
    const grip=z.layers.find(q=>q.id==='knuckles'),gx=Math.round(it.g[0]),gy=Math.round(it.g[1]);
    function hand(fn){
      local.clearRect(0,0,80,80);local.save();local.translate(40-gx,40-gy);
      fn();local.restore();return pix(local)
    }
    const tips=hand(()=>ar.fingers(local,img,z,it,grip,'fingers'));
    const support=hand(()=>{
      E.drawPart(local,img,grip);ar.fingers(local,img,z,it,grip,'pad');ar.fingers(local,img,z,it,grip,'fingers')
    });
    function alpha(fn){
      scratch.clearRect(0,0,W,H);fn();return pix(scratch)
    }
    const rear=alpha(()=>ar.paint(scratch,it,'rear')),front=alpha(()=>ar.paint(scratch,it,'front'));
    const block=alpha(()=>{for(const q of z.layers)if(q.shield&&q!==grip)E.drawPart(scratch,img,q)});
    // Independent visibility oracle. An antialiased knot over a shaft
    // can round to 255 alpha after TWO source-over operations. Compare
    // the actual composite on the same body, and also record rounding
    // relative to the isolated asset on transparent black.
    const onBody=alpha(()=>{
      E.draw(scratch,img,z,{weapon:'bare'});ar.paint(scratch,it,'rear')
    });
    let changes=0,spill=0,maskPixels=0,fingerChanges=0,greenOutside=0,paletteGreen=0,forePixels=0,behind=0,reveal=0,
        clipError=0,foreError=0,lost=0,visibleMetal=0,peakRear=0,roundedRear=0,handArea=0,radius2=0,contactInk=0,distToCover=9999;
    function equal(a,k,b,t){return a[k]===b[t]&&a[k+1]===b[t+1]&&a[k+2]===b[t+2]&&a[k+3]===b[t+3]}
    for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k+=4){
      const u=x-gx,v=y-gy,inside=u>=-40&&v>=-40&&u<40&&v<40;
      const j=inside?4*((v+40)*80+u+40):-4;
      const on=mask[k+3]>0,skin=inside&&support[j+3]>0;
      if(skin){handArea++;radius2=Math.max(radius2,u*u+v*v)}
      if(on)maskPixels++;
      if(art[k+3]&&art[k+1]>Math.max(art[k],art[k+2])){
        if(on)paletteGreen++;else greenOutside++;
      }
      if(!equal(base,k,art,k)){
        changes++;if(!on&&!skin)spill++;
        if(!on&&skin)fingerChanges++;
      }
      if(!rear[k+3]&&!front[k+3])continue;
      if(inside&&tips[j+3]>=235&&(rear[k+3]>100||front[k+3]>100)){
        contactInk++;distToCover=Math.min(distToCover,u*u+v*v);
        if(tips[j+3]===255){
          forePixels++;if(!equal(tips,j,unlit,k))foreError++;
        }
      }
      // A fully opaque foreground limb must reproduce its original pixels.
      // An uncovered opaque rear fitting must reproduce the fitting instead.
      if(skin||front[k+3]||rear[k+3]<32)continue;
      if(block[k+3]===255&&base[k+3]===255){
        behind++;if(!equal(base,k,unlit,k))clipError++;
      }else if(!block[k+3]&&rear[k+3]>=230){
        // The source pole's metal usually carries alpha 251-253.
        visibleMetal++;if(!equal(onBody,k,unlit,k))lost++;
        if(rear[k+3]!==255)continue;
        reveal++;
        if(!equal(rear,k,unlit,k)){
          const delta=Math.max(...[0,1,2,3].map(c=>Math.abs(rear[k+c]-unlit[k+c])));
          if(delta>peakRear)peakRear=delta;
          roundedRear++;
        }
      }
    }
    return {changes,spill,maskPixels,greenOutside,paletteGreen,fingerChanges,handArea,radius2,contactInk,distToCover,forePixels,
      foreError,behind,reveal,visibleMetal,clipError,lost,peakRear,roundedRear}
  }
  async function inspect(f,weapon,exportFiles){
    const z=E.pose(f),img=await E.page(z.key),isBare=weapon==='bare';
    ar.choose(weapon);const it=ar.at(z);
    const mark=m.timeline[z.f],key='palm'+z.hand;
    invariant(it.id===weapon&&norm(it.g,z.b[key])<1e-6,'socket');
    invariant(isBare?it.fx===null&&it.L===0:Math.abs(it.L-norm(it.tip,it.g))<.0001,'gear');
    const ink=(c,o={},b=0)=>{
      c.clearRect(0,0,c.canvas.width,c.canvas.height);
      c.save();c.translate(b,b);E.draw(c,img,z,o);c.restore()
    };
    ink(wide,{},margin);
    const extent=aabb(wide);
    ink(ctx);
    const ref=pix(ctx);
    if(!f)start[weapon]=ref;
    if(f===m.frames)invariant(!diff(ref,start[weapon]),'loop');
    const report={f,weapon,hand:z.hand,hit:mark.hit,grip:it.g,tip:it.tip,butt:it.butt,fx:it.fx?.id||null,...extent};
    report.contact=ref[4*(Math.round(it.g[0])+W*Math.round(it.g[1]))+3];
    const payload={report};
    if(weapon==='halberd'){
      // Compare on the same physical surface. The first drawImage(canvas)
      // can switch a target's readback path (e.g. 127 vs 128 at alpha 4).
      // Never excuse an off-mask difference, even at the soft edge.
      ink(ctx,{weapon:'bare'});body=pix(ctx);ink(ctx);
      invariant(!diff(ref,pix(ctx)),'redraw after removing pole F'+f);
    }
    if(!isBare){
      ink(tmp,{hidden:new Set(z.layers.map(q=>q.id))});
      const gearOnly=pix(tmp);
      if(it.fx)ink(tmp,{light:false});
      const r=report.comparison=independence(body,ref,gearOnly,z,img,it,it.fx?pix(tmp):ref);
      invariant(r.changes>500&&!r.spill&&r.handArea>400&&r.handArea<2600&&r.radius2<33**2,
        'unexpected change beyond attachment F'+f+' '+JSON.stringify(r));
      invariant(!r.clipError&&!r.foreError&&!r.lost&&r.peakRear<=1&&r.forePixels>=6&&r.contactInk>40&&r.distToCover===0,
        'depth/contact failed F'+f+' '+weapon+' '+JSON.stringify(r));
    }else invariant(diff(body,ref)===0,'direct and switched bare differ');
    if(isBare){
      report.geometry=check(z,img);
      ink(tmp,{light:false});report.lightResidue=diff(ref,pix(tmp));
      invariant(!report.lightResidue,'light remained on unarmed exposure '+f+' '+report.lightResidue);
      // Toggle repeatedly, including different full frame and back, and compare the clean target.
      ar.choose('sword');E.draw(tmp,img,z);ar.choose('halberd');E.draw(tmp,img,z);ar.choose('bare');
      ink(tmp);report.residue=diff(ref,pix(tmp));invariant(!report.residue,'weapon residue');
    }
    if(!isBare&&it.fx){
      ink(wide,{light:false},margin);
      report.withoutLight=aabb(wide);
      ink(tmp,{light:false});report.lightPixels=diff(ref,pix(tmp));
      if(exportFiles)payload.unlit=image(tmp)
    }
    if(f===24){
      const adjusted=E.pose(f,{palmA:12}),prop=ar.at(adjusted);
      tmp.clearRect(0,0,W,H);E.draw(tmp,img,adjusted,{weapon:'bare'});
      report.pivot={armMotion:norm(it.g,prop.g),tipMotion:norm(it.tip,prop.tip),bodyDiff:diff(body,pix(tmp))};
      invariant(report.pivot.armMotion===0&&!report.pivot.bodyDiff&&(isBare?report.pivot.tipMotion===0:report.pivot.tipMotion>30),'pivot test');
      const a=E.pose(f,{shoulderA:12}),u=ar.at(a);
      report.edit={palmMotion:norm(it.g,u.g),wristGap:norm(u.g,a.b.palmA),rootMotion:norm(a.b.root,z.b.root)};
      tmp.clearRect(0,0,W,H);E.draw(tmp,img,a);report.edit.changed=diff(ref,pix(tmp));
      invariant(report.edit.palmMotion>8&&report.edit.changed>300&&report.edit.wristGap<1e-7&&!report.edit.rootMotion,'edit');
      if(exportFiles)payload.edited=image(tmp);
    }
    if(exportFiles){
      payload.alpha=image(ctx);
      stage.drawImage(bg,0,0,W,H);M.shadow(stage,z);E.draw(stage,img,z);
      // JPEG previews use the exact same paint order as the desk with a fixed paper stage.
      payload.paper=stage.canvas.toDataURL('image/jpeg',.982).split(',')[1];
      // Wider, independently painted landscape for a phone screen. Keep camera aspect unchanged.
      poster.drawImage(sky,0,0,1728,912);poster.save();
      const scale=912/H;
      poster.translate(864-W*scale/2,0);poster.scale(scale,scale);M.shadow(poster,z);
      poster.imageSmoothingQuality='high';poster.drawImage(ctx.canvas,0,0);poster.restore();
      payload.wide=poster.canvas.toDataURL('image/jpeg',.982).split(',')[1];
    }
    return payload
  }
  // Transfer each artifact separately so a heavy hit pose never exceeds the local
  // debugging transport's message size. Drop the prior frame before painting the next.
  let pending={};
  window.filmInspect=async (...args)=>{
    pending={};const {report,...data}=await inspect(...args);pending=data;
    return {report,sizes:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,v.length]))}
  };
  window.filmRead=(key,start)=>pending[key].slice(start,start+768000);
  let invalidRejected=false;
  try{ar.choose('invalid')}catch{invalidRejected=true}
  invariant(invalidRejected,'unrecognized weapon silently accepted');
  const order=['halberd','sword','bare'];
  let checks=0;
  for(let k=0;k<96*32;k++){
    const z=E.pose(k/32),f=Math.floor(k/32);
    invariant(z.f===f&&z.key===String(f)&&z.hand===m.timeline[f].hand,'retime');
    for(const name of order){
      const t=ar.at(z,{weapon:name});
      invariant(norm(t.g,z.b['palm'+t.hand])<1e-6&&t.hit===m.timeline[f].hit,'socket timing');
      checks++;
    }
  }
  return {invalidRejected,checks,width:W,height:H,frames:m.frames,fps:m.fps,pins:Object.keys(m.parent).length,pieces:Object.values(m.views).reduce((s,v)=>s+v.pieces.length,0)}
}
export default async function(ctx){
  const {ev,errors,network}=ctx,src=guard(root,full(process.argv[3])),dest=fresh(p.join(src,id(process.argv[4]))),preview=process.argv.includes('--probe');
  await open(ctx,src);
  const stats=await ev('('+setup.toString()+')()'),rows=[],old=json(p.join(src,'old.json'));
  assert(stats.frames===96&&stats.fps===24&&stats.checks===9216);
  for(let f=0;f<=stats.frames;f++){
    for(const name of ['halberd','sword','bare']){
      const {sizes,report:r}=await ev('filmInspect('+f+',"'+name+'",'+(!preview&&f<96)+')');
      const parts={};
      for(const [key,n] of Object.entries(sizes)){
        parts[key]='';
        for(let from=0;from<n;from+=768000)parts[key]+=await ev('filmRead('+JSON.stringify(key)+','+from+')');
        assert.equal(parts[key].length,n,'truncated offline transfer');
      }
      const {alpha,paper,wide,edited,unlit}=parts;
      assert.equal(r.hand,old[f%96].e.channel);assert.equal(r.hit,old[f%96].e.hit);
      if(r.geometry)assert(!r.geometry.fail.length&&r.geometry.det>0,'joint gap F'+f);
      if(alpha)write(file(p.join(dest,'alpha',name),f),Buffer.from(alpha,'base64'));
      if(paper)write(file(p.join(dest,'paper',name),f,'.jpg'),Buffer.from(paper,'base64'));
      if(wide)write(file(p.join(dest,'wide',name),f,'.jpg'),Buffer.from(wide,'base64'));
      if(edited)write(file(p.join(dest,'edited',name),f),Buffer.from(edited,'base64'));
      if(unlit)write(file(p.join(dest,'unlit',name),f),Buffer.from(unlit,'base64'));
      rows.push(r);
    }
    if(f%24===0)console.log('inspected through F'+f)
  }
  const take=rows.filter(r=>r.f<96),bare=take.filter(r=>r.geometry),joints=bare.map(r=>r.geometry);
  Object.assign(stats,{
    exposures:take.length,repeatExact:3,oldEventsChecked:take.length,runtimeErrors:errors.length,requests:network.length,
    hits:bare.filter(r=>r.hit).map(r=>r.f),switches:bare.filter((r,i)=>i&&r.hand!==bare[i-1].hand).map(r=>r.f),
    overlaps:joints.reduce((s,j)=>s+j.pairs,0),maxGap:Math.max(...joints.map(q=>q.boundary)),maxResidual:Math.max(...joints.map(q=>q.math)),
    outside:take.filter(r=>r.out).map(r=>[r.weapon,r.f,r.out,r.strong,r.withoutLight?.out||0]),
    minMargins:[0,1,2,3].map(i=>Math.min(...take.map(r=>r.padding[i]))),
    minContact:Math.min(...take.map(r=>r.contact)),missing:take.filter(r=>r.contact<128).map(r=>[r.weapon,r.f]),
    lights:take.filter(r=>r.fx).length,emptyLights:take.filter(r=>r.fx&&!r.lightPixels).map(r=>[r.weapon,r.f]),
    comparedMasks:take.filter(r=>r.comparison?.spill===0).length,
    actorGreenOutsideGear:take.reduce((t,r)=>t+(r.comparison?.greenOutside||0),0),
    verifiedGripDepth:take.filter(r=>r.comparison&&!r.comparison.foreError&&!r.comparison.clipError&&!r.comparison.lost).length,
    occludedPixels:take.reduce((t,r)=>t+(r.comparison?.behind||0),0),
    visibleRearPixels:take.reduce((t,r)=>t+(r.comparison?.reveal||0),0),
    visibleMetalPixels:take.reduce((t,r)=>t+(r.comparison?.visibleMetal||0),0),
    verifiedFingerPixels:take.reduce((t,r)=>t+(r.comparison?.forePixels||0),0),
    lightlessMin:Math.min(...take.filter(r=>r.withoutLight).flatMap(r=>r.withoutLight.padding)),
    cleanSwitches:bare.filter(r=>r.residue===0&&r.lightResidue===0).length
  });
  write(p.join(dest,'inspect.json'),{stats,rows});console.log(JSON.stringify(stats));
  assert.deepEqual(stats.hits,[24,46,58,70]);assert.deepEqual(stats.switches,[10,82]);
  if(!preview)assert(!stats.outside.length&&!stats.missing.length&&!stats.emptyLights.length,'Inspect coverage, contact or empty light');
}

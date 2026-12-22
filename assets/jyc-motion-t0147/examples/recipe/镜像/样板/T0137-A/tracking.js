// Read-only diagnostic. Coordinates and area thresholds refer to the native film lattice.
function createTracking(config,R){
 const {ctx,make,surface,pieces,map,dist}=R,{width:W,height:H}=surface;
 const {regions,alpha,coreInsetPx:inset,review,top}=config;
 const scratch=ctx(make(W,H)),base=new Map(pieces.map(l=>[l.id,l]));
 const sockets=new Set(pieces.flatMap(l=>[l.from,l.to]).filter(Boolean));
 const worst={},warnings={},source=[],failures=[],byPart={};
 const round=x=>+x.toFixed(4),valid=p=>p&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
 let samples=0,failureCount=0,prev=null,older=null;
 function fail(f,id,why){
   if(++failureCount<=top)failures.push({f,id,why})
 }
 for(const [name,ids] of Object.entries(regions)){
   if(!ids.length||ids.some(id=>!base.has(id)))fail(null,name,'unbound region')
 }
 const covered=new Set(Object.values(regions).flat());
 if(!config.synthetic)for(const p of pieces)if(!covered.has(p.id))fail(null,p.id,'no region');
 for(const l of pieces)byPart[l.id]={minVisible:1,peakBlock:0,peakShape:0,peakCentroid:0};
 // Each table ranks distinct times. Ties keep the earliest sample, never a list of the
 // same instant repeated once per overlapping region or per attached layer.
 function rank(key,value,row,at){
   if(value>=at)warnings[key]=(warnings[key]||0)+1;
   if(!(value>0))return;
   const a=worst[key]||(worst[key]=[]),i=a.findIndex(v=>v.f===row.f);
   if(i>=0&&a[i].value>=value)return;
   if(i>=0)a.splice(i,1);
   a.push({value,...row});a.sort((a,b)=>b.value-a.value||a.f-b.f);a.length=Math.min(top,a.length)
 }
 // A scratch mask is consumed by an 8-connected flood. Boxes are [x0,y0,x1,y1).
 function largest(mask,w,x0=0,y0=0){
   let area=0,box=null;
   for(let i=0;i<mask.length;i++)if(mask[i]){
     const q=[i];mask[i]=0;let l=w,t=Infinity,r=0,b=0;
     for(let k=0;k<q.length;k++){
       const v=q[k],x=v%w,y=Math.floor(v/w);
       l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1);
       for(let j=v-w;j<=v+w;j+=w)for(let u=j-1;u<=j+1;u++)
         if(mask[u]&&Math.abs(u%w-x)<=1){mask[u]=0;q.push(u)}
     }
     if(q.length>area){area=q.length;box=[x0+l,y0+t,x0+r,y0+b]}
   }
   return {area,box}
 }
 const det=m=>m[0]*m[3]-m[1]*m[2];
 // Use the rig's own plate model, including three-point mounts.
 function project(l,B,b){
   return R.matrix({...l,B},b)
 }
 function corners(l,m){
   return [l.x,l.x+l.tile.width].flatMap(x=>[l.y,l.y+l.tile.height].map(y=>map(m,[x,y])))
 }
 function box(points,pad){
   const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
   return [Math.max(0,Math.floor(Math.min(...x))-pad),Math.max(0,Math.floor(Math.min(...y))-pad),
     Math.min(W,Math.ceil(Math.max(...x))+pad),Math.min(H,Math.ceil(Math.max(...y))+pad)]
 }
 // Reconstruct isolated layer support AND visible ownership. Traverse front to back.
 // A completely covered part can still have a healthy isolated mask.
 function raster(l,s,owner){
   const [x,y,r,b]=box(corners(l,l.M),1),w=r-x,h=b-y;
   if(w<=0||h<=0)return;
   scratch.resetTransform();scratch.clearRect(x,y,w,h);scratch.setTransform(...l.M);
   scratch.drawImage(l.tile,l.x,l.y);
   const rgba=scratch.getImageData(x,y,w,h).data,mask=new Uint8Array(w*h);
   let n=0,seen=0,sx=0,sy=0,left=r,right=x,up=b,down=y;
   for(let i=0;i<mask.length;i++)if(rgba[4*i+3]>=alpha){
     const X=x+i%w,Y=y+Math.floor(i/w),j=Y*W+X;
     mask[i]=1;n++;sx+=X;sy+=Y;
     left=Math.min(left,X);right=Math.max(right,X);up=Math.min(up,Y);down=Math.max(down,Y);
     if(!s.owner[j]){s.owner[j]=owner;seen++}
   }
   if(!n)return;
   return {x,y,w,h,mask,n,owner,seen,centroid:[sx/n+.5,sy/n+.5],bounds:[[left,up],[right+1,down+1]]}
 }
 function core(mask,x,y,w,h,v){
   if(x<inset||y<inset||x+inset>=w||y+inset>=h)return false;
   for(let j=y-inset;j<=y+inset;j++)for(let i=x-inset;i<=x+inset;i++)
     if(mask[j*w+i]!==v)return false;
   return true
 }
 function step(s,l,a,z){
   const id=l.id,T=project(l,prev.b,s.b),{w,h,x,y,mask}=a;
   const info={f:s.f,from:prev.f,id},part=byPart[id];
   const shape=round(Math.abs(z.n/(a.n*det(T))-1)),centroid=round(dist(map(T,a.centroid),z.centroid));
   rank('areaChange',shape,{...info,was:a.n,now:z.n},review.areaFraction);
   rank('centroid',centroid,info,review.centroidPx);
   part.peakCentroid=Math.max(part.peakCentroid,centroid);
   // Transport the previous interior texels by the bone, never by the detected image
   // centroid. Losing isolated material behind another plate is different from a new gap.
   const material=new Uint8Array(w*h),gap=new Uint8Array(w*h);
   let lost=0,uncovered=0;
   for(let i=0;i<mask.length;i++)if(mask[i]){
     const u=i%w,v=Math.floor(i/w),X=x+u,Y=y+v;
     const p=Math.floor(T[0]*(X+.5)+T[2]*(Y+.5)+T[4]),q=Math.floor(T[1]*(X+.5)+T[3]*(Y+.5)+T[5]);
     if(p<0||q<0||p>=W||q>=H)continue;
     const missing=p<z.x||p>=z.x+z.w||q<z.y||q>=z.y+z.h||!z.mask[(q-z.y)*z.w+p-z.x];
     const exposed=prev.owner[Y*W+X]===a.owner&&prev.out[4*(Y*W+X)+3]>=alpha&&s.out[4*(q*W+p)+3]<alpha;
     if(!(missing||exposed)||!core(mask,u,v,w,h,1))continue;
     if(missing){material[i]=1;lost++}
     if(exposed){gap[i]=1;uncovered++}
   }
   for(const [kind,count,data,field] of [['materialLoss',lost,material,'peakShape'],['gap',uncovered,gap,'peakBlock']]){
     if(!count)continue;
     const {area,box:before}=largest(data,w,x,y);
     rank(kind,area,{...info,count,before,visible:round(z.seen/z.n)},review.blockPx);
     part[field]=Math.max(part[field],area)
   }
 }
 function compare(s,ref,labels){
   const a=ctx(ref).getImageData(0,0,W,H).data,fg=new Uint8Array(W*H),err=new Uint8Array(W*H);
   for(let i=0;i<fg.length;i++){
     const k=i*4;fg[i]=a[k+1]-Math.max(a[k],a[k+2])<=config.maxGreenExcess
   }
   for(let i=0;i<fg.length;i++)if(!!fg[i]!== (s.out[4*i+3]>=alpha)){
     err[i]=(fg[i]?1:2)+(core(fg,i%W,Math.floor(i/W),W,H,fg[i])?2:0)
   }
   function measure(bounds){
     const [x,y,r,b]=bounds,w=r-x,minus=new Uint8Array(w*(b-y)),plus=new Uint8Array(minus.length);
     let miss=0,extra=0,lost=0,over=0;
     for(let j=y;j<b;j++)for(let i=x;i<r;i++){
       const v=err[j*W+i];if(!v)continue;
       if(v&1)miss++;else extra++;
       if(v===3){lost++;minus[(j-y)*w+i-x]=1}
       if(v===4){over++;plus[(j-y)*w+i-x]=1}
     }
     return {miss,extra,lost,over,minus:largest(minus,w,x,y),plus:largest(plus,w,x,y)}
   }
   const stats=measure([0,0,W,H]),moving={};
   for(const [name,ids] of Object.entries(regions)){
     // Include the projected rest envelope even if the currently drawn part shrinks.
     const pts=ids.flatMap(id=>s.bounds[id]||[]);
     if(!pts.length)continue;
     const roi=box(pts,config.paddingPx),m=measure(roi);
     moving[name]={box:roi,miss:m.miss,extra:m.extra,lost:m.lost,over:m.over,maxLost:m.minus.area,maxOver:m.plus.area,lossBox:m.minus.box,overBox:m.plus.box};
     rank('regionLoss',m.minus.area,{f:s.f,id:name,box:m.minus.box},review.blockPx);
     rank('regionOver',m.plus.area,{f:s.f,id:name,box:m.plus.box},review.blockPx)
   }
   // Fixed reference labels are never inferred from the current output. A region can
   // move with a misplaced leg and miss the very gap a fixed reference catches.
   const fixed={},bad=[],hits={solid:0,open:0};
   if(labels){
     for(const [name,b]of Object.entries(labels.boxes)){
       if(b.length!==4||!b.every(Number.isInteger)||b[0]<0||b[1]<0||b[0]>=b[2]||b[1]>=b[3]||b[2]>W||b[3]>H)throw Error('invalid box '+name);
       fixed[name]=measure(b);
       if(fixed[name].lost)fail(s.f,name,'lost core '+fixed[name].lost);
     }
     for(const key of ['solid','open'])for(let [x,y]of labels[key]){
       const n=y*W+x;
       if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=W||y<0||y>=H||!!fg[n]!== (key==='solid'))throw Error('contradictory reference label '+s.f+' '+[x,y]);
       if(!!fg[n]!== (s.out[4*n+3]>=alpha)){bad.push([key,x,y]);fail(s.f,key,'failed point '+[x,y])}
       else hits[key]++;
     }
   }
   source.push({f:s.f,...stats,moving,fixed,hits,bad});
   for(const [key,v] of [['sourceLoss',stats.minus],['sourceOver',stats.plus]]){
     rank(key,v.area,{f:s.f,box:v.box},review.blockPx)
   }
 }
 function sample(f,b,layers,ref,labels){
   samples++;
   if(prev&&Math.abs((f-prev.f)*config.stepsPerFrame-1)>1e-6)fail(f,'sample','step');
   const s={f,b,raw:{},bounds:{},owner:new Uint16Array(W*H),out:ctx(surface).getImageData(0,0,W,H).data};
   if(older)for(const id of sockets){
     if(!valid(older.b[id])||!valid(prev.b[id])||!valid(b[id]))continue;
     const predicted=prev.b[id].map((v,i)=>2*v-older.b[id][i]);
     rank('acceleration',round(dist(predicted,b[id])),{f:prev.f,id},review.accelerationPx)
   }
   const seen=new Set();
   for(let i=layers.length-1;i>=0;i--){
     const l=layers[i],id=l.id,p=base.get(id);
     if(!p||seen.has(id)){fail(f,id,'unexpected or duplicate layer');continue}
     seen.add(id);
     if(!l.tile||l.M?.length!==6||!l.M.every(Number.isFinite)||!(det(l.M)>0)){fail(f,id,'invalid tile or transform');continue}
     const anchors=[p.from,p.to].filter(Boolean);
     if(anchors.some(k=>!valid(l.B?.[k])||!valid(b[k])||dist(map(l.M,l.B[k]),b[k])>config.socketTolerancePx)){
       fail(f,id,'socket');continue
     }
     const z=s.raw[id]=raster(l,s,i+1);
     if(!z){fail(f,id,'no isolated coverage');continue}
     byPart[id].minVisible=Math.min(byPart[id].minVisible,round(z.seen/z.n));
     if(ref)s.bounds[id]=[...corners(p,project(p,p.B,b)),...z.bounds];
     if(prev?.raw[id])step(s,p,prev.raw[id],z)
   }
   for(const id of base.keys())if(!seen.has(id))fail(f,id,'absent layer');
   if(ref)compare(s,ref,labels);
   older=prev&&{b:prev.b};prev=s
 }
 function finish(){
   return {pass:samples>0&&!failureCount,samples,failureCount,failures,warnings,worst,byPart,source}
 }
 // Small deterministic canvas fixtures go through sample() and finish(), including
 // ownership, projection, source keying and connected components. Never redraw the take.
 function selfTest(){
   const tile=make(24,24),stage=make(80,40),bg=make(80,40);
   const B={rear:[8,8],front:[46,8]},parts=Object.keys(B).map(id=>({id,from:id,tile,x:B[id][0],y:8,B}));
   const matrix=(l,b)=>[1,0,0,1,b[l.from][0]-l.B[l.from][0],0];
   const test=()=>createTracking({...config,synthetic:true,regions:{leg:['rear']}},{ctx,make,surface:stage,pieces:parts,map,dist,matrix});
   function draw(t,i,x,front,issue){
     const b={rear:[x,8],front:[front,8]},g=ctx(stage),ref=ctx(bg),layers=[];
     g.clearRect(0,0,80,40);ref.fillStyle='#0f0';ref.fillRect(0,0,80,40);
     for(const p of parts){
       const X=b[p.id][0];ref.fillStyle='#000';ref.fillRect(X,8,24,24);
       if(!layers.length&&issue==='absent'&&p.id==='rear')continue;
       const c=make(24,24);ctx(c).fillRect(0,0,24,24);
       if(issue==='hole'&&p.id==='rear')ctx(c).clearRect(8,8,8,8);
       g.drawImage(c,X,8);layers.push({...p,tile:c,M:matrix(p,b)})
     }
     t.sample(i/config.stepsPerFrame,b,layers,bg)
   }
   const a=test(),h=test(),bad=test();
   draw(a,0,8,46);draw(a,1,9,9);
   draw(h,0,8,46);draw(h,1,9,46,'hole');draw(h,2,18,46);
   draw(bad,0,8,46,'absent');
   const control=a.finish(),loss=h.finish(),absent=bad.finish();
   const gap=loss.worst.gap?.[0]?.value,block=loss.worst.materialLoss?.[0]?.value;
   const acceleration=loss.worst.acceleration?.[0]?.value,sourceBlock=loss.source[1].moving.leg.maxLost;
   const occlusion=control.pass&&control.byPart.rear.minVisible===0&&!control.worst.gap&&!control.worst.materialLoss;
   const rejected=!absent.pass&&absent.failures[0]?.why==='absent layer';
   return {pass:loss.pass&&occlusion&&rejected&&gap===64&&block===64&&sourceBlock===64&&acceleration===8,
     occlusion,rejected,gap,block,sourceBlock,acceleration}
 }
 return {sample,finish,selfTest}
}

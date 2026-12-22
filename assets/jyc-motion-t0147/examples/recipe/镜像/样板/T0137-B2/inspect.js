// Independent readback on the film lattice. Does not consume the solver's predicted
// support, move bones, sample the next frame, change R.surface, or decide art approval.
// Call sample immediately after each seq.frame(). Boxes use exclusive right/bottom.
function inspectMotion(R,seq,options={}){
 const {W,H,make,ctx,surface}=R,brush=ctx(make(W,H)),output=ctx(surface);
 const feet=[],lower=[],events=[],warnings={},worst={},visibility={},unmeasurable=[];
 const types={sole:1,boot:1,thigh:1,rearSole:2,rearBoot:2,rearThigh:2,
   train:4,waistA:8,waistB:8,flap:16,skirt:32,blade:64,grip:64};
 const stamps=new WeakMap();
 let samples=0,previous=null;
 function rank(kind,value,limit,entry){
   if(value>=limit)warnings[kind]=(warnings[kind]||0)+1;
   if(!value)return;
   const r=worst[kind]||(worst[kind]=[]),i=r.findIndex(t=>t.f===entry.f);
   if(i>=0&&r[i].value>=value)return;
   if(i>=0)r.splice(i,1);
   r.push({...entry,value});r.sort((a,b)=>b.value-a.value||a.f-b.f);r.length=Math.min(r.length,5)
 }
 // 8-connected components, a single visit per pixel. `mask` is temporary.
 function components(mask,w,x0,y0,visit){
   for(let i=0;i<mask.length;i++)if(mask[i]){
     let q=[i],l=w,r=0,t=mask.length,b=0;
     mask[i]=0;
     for(let j=0;j<q.length;j++){
       const v=q[j],x=v%w,y=Math.floor(v/w);
       l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
       for(let a=v-w;a<=v+w;a+=w)for(let p=a-1;p<=a+1;p++)
         if(mask[p]&&Math.abs(p%w-x)<=1){mask[p]=0;q.push(p)}
     }
     visit(q,[x0+l,y0+t,x0+r+1,y0+b+1],!l||!t||r===w-1||(b+1)*w===mask.length)
   }
 }
 function largest(m,w,x,y){
   let size=0,box=null;
   components(m,w,x,y,(q,b)=>{if(q.length>size){size=q.length;box=b}});
   return {size,box}
 }
 // B/evidence.mjs: x=354..725, y=470..742. Erode the SOURCE by 2px before
 // differencing. An exterior displacement is not the same thing as an internal hole.
 function silhouette(f,ref){
   const x=354,y=470,w=372,h=273,n=w*h;
   const out=output.getImageData(x,y,w,h).data,empty=new Uint8Array(n),lost=new Uint8Array(n);
   const src=ref&&ctx(ref).getImageData(x-2,y-2,w+4,h+4).data;
   let total=0,maxHole=0,holeBox=null,enclosed=0;
   for(let i=0;i<n;i++)if(out[4*i+3]<128)empty[i]=1;
   if(src){
     const d=w+4,mask=new Uint8Array((h+4)*d);
     for(let j=0;j<mask.length;j++)mask[j]=+(src[j*4+1]-Math.max(src[j*4],src[j*4+2])<=6);
     outer:for(let i=0;i<n;i++)if(empty[i]){
       const first=i%w+Math.floor(i/w)*d;
       for(let s=first;s<=first+d*4;s+=d)for(let k=s;k<=s+4;k++)if(!mask[k])continue outer;
       lost[i]=1;total++
     }
   }
   components(empty,w,x,y,(q,box,border)=>{
     if(border)return;
     for(const p of q)enclosed+=lost[p];
     if(q.length>maxHole){maxHole=q.length;holeBox=box}
   });
   if(src){
     const r=largest(lost,w,x,y),maxLost=r.size,box=r.box;
     lower.push({f,total,maxLost,box,enclosed,exterior:total-enclosed});
     rank('lower',maxLost,16,{f,box,total,enclosed})
   }
   rank('hole',maxHole,16,{f,box:holeBox,sourceCoreInAllHoles:src?enclosed:null})
 }
 // Project heel/toe halves along the rendered sole direction, not screen X.
 function foot(z,l,b){
   if(!z)return null;
   const [ax,ay]=b[l.from],[tx,ty]=b[l.to],dx=tx-ax,dy=ty-ay;
   let heel=-1,toe=-1,pixels=0;
   for(let i=0;i<z.w*z.h;i++)if(z.rgba[4*i+3]>=150){
     const x=z.x+i%z.w,y=z.y+Math.floor(i/z.w);
     if((x+.5-ax)*dx+(y+.5-ay)*dy>=(dx*dx+dy*dy)/2)toe=Math.max(toe,y);
     else heel=Math.max(heel,y);
     if(y>=743)pixels++
   }
   const y=Math.max(heel,toe);
   if(y<0)return null;
   return {y,heel:heel<0?null:heel,toe:toe<0?null:toe,pixels,
     roll:y<743?'air':Math.abs(toe-heel)<=2?'flat':toe>heel?'toe':'heel',floorDelta:y-748}
 }
 function raster(l){
   const [a,b,c,d,u,v]=l.M,xx=[],yy=[];
   for(const x of [l.x,l.x+l.tile.width])for(const y of [l.y,l.y+l.tile.height]){
     xx.push(a*x+c*y+u);yy.push(b*x+d*y+v)
   }
   const x=Math.max(0,Math.floor(Math.min(...xx))-1),y=Math.max(0,Math.floor(Math.min(...yy))-1);
   const w=Math.min(W,Math.ceil(Math.max(...xx))+1)-x,h=Math.min(H,Math.ceil(Math.max(...yy))+1)-y;
   if(w<=0||h<=0)return null;
   brush.resetTransform();brush.clearRect(x,y,w,h);brush.setTransform(...l.M);
   brush.drawImage(l.tile,l.x,l.y);
   return {x,y,w,h,rgba:brush.getImageData(x,y,w,h).data}
 }
 // The overlap test is based on the retained plate's own donor. On a morph it is
 // only a provenance hint. A section-warped tile has no invertible donor mapping.
 function donorTest(l){
   const view=R.plates?.[l.view];
   if(!view||view[l.id]?.B!==l.B)return null;
   const [a,b,c,d,u,v]=l.M,q=a*d-b*c;
   if(!(q>0))return null;
   const masks=[view.blade,view.grip].filter(Boolean).map(t=>{
     if(!stamps.has(t.tile))stamps.set(t.tile,ctx(t.tile).getImageData(0,0,t.tile.width,t.tile.height).data);
     return {t,data:stamps.get(t.tile)}
   });
   return (X,Y)=>{
     const i=X+.5-u,j=Y+.5-v,x=Math.floor((i*d-j*c)/q),y=Math.floor((a*j-i*b)/q);
     if(x<l.B.grip[0]-16||y<l.B.grip[1]-20)return false;
     for(const {t,data} of masks){
       const xx=x-t.x,yy=y-t.y,w=t.tile.width;
       if(xx>=0&&xx<w&&yy>=0&&yy<t.tile.height&&data[4*(yy*w+xx)+3]>=248)return true
     }
     return false
   }
 }
 const ownerId=new Uint16Array(W*H),owned=new Uint8Array(W*H);
 function layerAudit(f,{layers,b}){
   ownerId.fill(0);owned.fill(0);
   const shoes={},swaps={near:0,far:0},issues={},swapBox=[W,H,0,0];
   // Inspect the draw stack front to back. Hidden material is counted separately.
   for(let i=layers.length-1;i>=0;i--){
     const l=layers[i],id=l.id,kind=types[id]||0;
     const z=raster(l);
     if(id==='sole'||id==='rearSole')shoes[id==='sole'?'A':'B']=foot(z,l,b);
     if(!z)continue;
     const {x,y,w,h,rgba}=z;
     const mask=kind&&kind!==64?new Uint8Array(w*h):null;
     const probe=kind&60?donorTest(l):null,echo=probe?new Uint8Array(w*h):null;
     let n=0,visible=0;
     for(let p=0;p<w*h;p++)if(rgba[p*4+3]>=128){
       const X=x+p%w,Y=y+Math.floor(p/w),j=Y*W+X,front=owned[j];n++;
       if(mask)mask[p]=1;
       if(!front){
         visible++;owned[j]=kind||128;ownerId[j]=i+1;
         if(probe&&probe(X,Y))echo[p]=1
       }
       // In this side view A must cover B and both legs must cover the train
       // and hip backing. The flap can intentionally pass in front or behind.
       if((kind===1&&(front&14))||(kind===2&&(front&12))||(kind===64&&(front&60))){
         const key=id+':'+front,t=issues[key]||(issues[key]={behind:id,frontMask:front,count:0,box:[W,H,0,0]});
         t.count++;const q=t.box;
         q[0]=Math.min(X,q[0]);q[1]=Math.min(Y,q[1]);q[2]=Math.max(X+1,q[2]);q[3]=Math.max(Y+1,q[3])
       }
       if(kind===16||kind===1||kind===2){
         for(let bit=1;bit<=2;bit++)if(kind===16&&(front&bit)||kind===bit&&front===16)
           {swaps[bit===1?'near':'far']++;if(bit===1){swapBox[0]=Math.min(X,swapBox[0]);swapBox[1]=Math.min(Y,swapBox[1]);swapBox[2]=Math.max(X+1,swapBox[2]);swapBox[3]=Math.max(Y+1,swapBox[3])}}
       }
     }
     if(!kind)continue;
     const m=visibility[id]||(visibility[id]={min:1,hiddenSamples:0});
     if(n){m.min=Math.min(m.min,Math.round(visible/n*10000)/10000);if(!visible)m.hiddenSamples++}
     if(echo){const r=largest(echo,w,x,y);rank('weapon',r.size,8,{f,id,box:r.box})}
     if(mask){
       // Ignore the largest component and keep a detached island as a review
       // candidate only if it has visible pixels and touches neither socket.
       const ends=[l.from,l.to].filter(Boolean).map(k=>b[k]),groups=[];
       components(mask,w,x,y,(q,box)=>{
         let pin=false,shown=0;
         for(let t of q){
           const X=x+t%w,Y=y+Math.floor(t/w);
           if(ownerId[Y*W+X]===i+1)shown++;
           if(!pin)for(let e of ends)if((X-e[0])**2+(Y-e[1])**2<=64){pin=true;break}
         }
         groups.push({count:q.length,shown,box,pin})
       });
       groups.sort((a,b)=>b.count-a.count);
       for(const t of groups.slice(1))if(!t.pin)rank('fragment',t.shown,16,{f,id,box:t.box,isolated:t.count})
     }
   }
   for(const t of Object.values(issues))rank('order',t.count,16,{f,...t});
   const stack=layers.map(l=>l.id),order=stack.indexOf('flap')>stack.indexOf('thigh');
   if(previous&&previous.order!==order)rank('swap',swaps.near,16,{f,from:previous.f,front:order,pair:'flap/near',box:swapBox});
   return {...shoes,order,swaps}
 }
 function sample(f,state,ref){
   if(!Number.isInteger(f*4))return;
   if(previous&&f<=previous.f)throw Error('inspectMotion requires ascending sample times');
   samples++;
   const {A,B,order,swaps}=layerAudit(f,state);
   if(!A||!B)unmeasurable.push({f,A:!A,B:!B});
   const contact=!A||!B?null:(((A.pixels?'A':'')+(B.pixels?'B':''))||'-');
   if(!previous||previous.contact!==contact)events.push({f,contact});
   if(Number.isInteger(f)){
     const expected=options.contacts?.[f]??null;
     if(expected!=null&&!['-','A','B','AB'].includes(expected))throw Error('invalid side at '+f);
     feet.push({f,A,B,contact,expected,overlap:swaps})
   }
   silhouette(f,ref);previous={f,order,contact}
 }
 function timing(){
   const mismatches=[],matches=[],missing=[],extra=[],unlabelled=[];
   const a=[],r=[];
   for(let i=0;i<feet.length;i++){
     const p=feet[i],last=feet[i-1];
     if(p.expected==null)unlabelled.push(p.f);
     else if(p.expected!==p.contact)mismatches.push({f:p.f,actual:p.contact,expected:p.expected});
     if(!last||last.f+1!==p.f)continue;
     for(const [prop,rows] of [['contact',a],['expected',r]]){
       if(p[prop]==null||last[prop]==null)continue;
       for(const side of ['A','B'])if(p[prop].includes(side)!==last[prop].includes(side))
          rows.push({side,f:p.f,event:p[prop].includes(side)?'down':'up'})
     }
   }
   // Match a physical transition at most once. First pair closest like events.
   const pairs=[];
   for(const t of r)for(const s of a)if(t.side===s.side&&t.event===s.event)pairs.push({t,s,delta:s.f-t.f});
   const observed=new Set(),labelled=new Set();
   for(const {t,s,delta} of pairs.sort((x,y)=>Math.abs(x.delta)-Math.abs(y.delta))){
     if(observed.has(s)||labelled.has(t))continue;
     observed.add(s);labelled.add(t);matches.push({...t,actual:s.f,delta})
   }
   for(const t of r)if(!labelled.has(t))missing.push(t);
   for(const s of a)if(!observed.has(s))extra.push(s);
   const maxDelta=Math.max(0,...matches.map(t=>Math.abs(t.delta)));
   const unexplained=mismatches.filter(t=>t.actual&&['A','B'].some(side=>t.actual.includes(side)!==t.expected.includes(side)&&
     !matches.some(m=>m.side===side&&t.f>=Math.min(m.f,m.actual)&&t.f<Math.max(m.f,m.actual))));
   // A quarter-frame bounce between equal endpoint states is invisible to an integer-only test.
   const flicker=[];
   for(let i=1;i<feet.length;i++){
      const L=feet[i-1],H=feet[i];
      if(H.f!==L.f+1)continue;
      for(const side of ['A','B']){
        const changes=events.filter((e,k)=>e.f>L.f&&e.f<=H.f&&k&&
          e.contact!=null&&events[k-1].contact!=null&&e.contact.includes(side)!==events[k-1].contact.includes(side));
        if(changes.length>1)flicker.push({side,interval:[L.f,H.f],events:changes})
      }
   }
   const pass=!feet.length||unlabelled.length?null:!unmeasurable.length&&!flicker.length&&!missing.length&&!extra.length&&!unexplained.length&&maxDelta<=1;
   return {pass,maxDelta,matches,missing,extra,mismatches,unmeasurable,unlabelled,events,unexplained,flicker}
 }
 function finish(){return {samples,feet,contact:timing(),lower,warnings,worst,visibility,manualReviewRequired:true}}
 return {sample,finish}
}

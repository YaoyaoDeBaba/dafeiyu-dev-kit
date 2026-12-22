async function load(model,urls) {
 function controlled(R,take,hooks){
 const {make,ctx,map,bind,keys,plates,order,actor,need,valid}=R;
 const {planes,buffers,parts,landmarks}=actor;
 const ease=t=>t*t*(3-2*t),sat=t=>Math.max(0,Math.min(1,t)),lerp=(x,y,u)=>x+(y-x)*u;
 const C=take.keys.map((k,i)=>{
   need(Number.isFinite(k.at)&&(!i||k.at>take.keys[i-1].at),'keys out of order');
   need(keys[k.pose],'unknown pose '+k.pose);
   const p=k.points?{...keys[k.pose],...k.points}:keys[k.pose];
   for(let [n,v]of Object.entries(p))need(valid(v)&&bind[n],k.at+' '+n);
   const stack=k.order||order;
   need(stack.length===order.length&&new Set(stack).size===order.length&&stack.every(n=>order.includes(n)),'layer order '+k.at);
   const views={};
   for(let id of order){
     let v=k.views?.[id]??(plates[k.pose][id]?k.pose:actor.rest);
     need(plates[v]?.[id],'missing view '+id+' at '+k.at);
     views[id]=plates[v][id]
   }
   for(const id of [...Object.keys(k.views||{}),...Object.keys(k.bend||{}),...Object.keys(k.next?.transition||{})])need(parts[id],'unknown layer '+id);
   return {...k,p,stack,views}
 });
 need(C.length>=2&&take.fps>0,'need timebase and controls');
 function exposure(n,id){
   const {s,u,right}=n,c=s.transition?.[id]||{};
   const v=right?1-u:u,duration=c.duration??s.duration??1;
   need(duration>0,'transition '+id);
   if(c.step!=null)return v>c.step?1:0;
   return ease(sat(c.align==='alt'?1-(1-v)/duration:v/duration))
 }
 function span(f){
   need(Number.isFinite(f)&&f>=C[0].at&&f<=C.at(-1).at,'outside take '+f);
   let i=1;while(i<C.length-1&&C[i].at<f)i++;
   let a=C[i-1],z=C[i],s=a.next||{},u=(f-a.at)/(z.at-a.at),right=s.primary==='right';
   return {a,z,s,u,right,primary:right?z:a,other:right?a:z}
 }
 function pose(n){
   let {a,z,u,s,primary,other}=n,L=a.p,H=z.p,b={};
   if(u===0||u===1)return u?H:L;
   if(s.hold)return L;
   for(let k of Object.keys(bind)){
     const lead=s.lead?.[k],t=lead!=null?u*(lead+(1-lead)*u):s.curve==='smooth'?ease(u):u;
     b[k]=L[k].map((v,i)=>lerp(v,H[k][i],t))
   }
   function arcs(phase){
     for(let q of s.arc||[])if((q.phase||'after')===phase){
       let r=q.ref==='rest'?bind:q.ref==='left'?L:H,d=R.dist(r[q.axis[0]],r[q.axis[1]]);
       let offset=(q.scale??1)*d*4*u*(1-u);
       b[q.joint]=b[q.joint].map((x,i)=>x+q.offset[i]*offset)
     }
   }
   arcs('before');
   for(const {part,guide,end,point,tip} of planes){
     const project=p=>{
       let T=R.matrix({from:guide,to:end,B:p},b);
       return [point,tip].map(k=>map(T,p[k]))
     };
     const A=project(primary.p),B=project(other.p),v=exposure(n,part);
     for(const [i,k] of [point,tip].entries())b[k]=A[i].map((x,j)=>lerp(x,B[i][j],v))
   }
   arcs('after');
   for(const {origin,tip,length,power} of s.roll||[]){
     let A=b[origin],T=b[tip],r=Math.atan2(T[1]-A[1],T[0]-A[0]);
     if(power!=null)r*=(1-u)**power;
     b[tip]=[A[0]+length*Math.cos(r),A[1]+length*Math.sin(r)]
   }
   return b
 }
 const work=new Map();
 function tile(l,w,h){
   let t=work.get(l);if(!t){t=make(w,h);work.set(l,t)}
   const g=ctx(t);g.resetTransform();g.clearRect(0,0,w,h);return [t,g]
 }
 // Register endpoint plates to one bone. Interpolate signed boundary distances rather
 // than stacking two translucent rims. Matching axial transforms make this cache pose-independent.
 const aligned=new Map();
 function signed(bytes,w,h){
   const field=new Float32Array(w*h);
   for(let i=0;i<field.length;i++){let a=bytes[4*i+3];field[i]=a===0||a===255?1e4:Math.abs(a/255-.5)}
   for(const d of [1,-1])for(let y=d>0?0:h-1;y>=0&&y<h;y+=d)for(let x=d>0?0:w-1;x>=0&&x<w;x+=d){
     let i=w*y+x,s=bytes[4*i+3]>=128;
     for(let k of [d,d*w,d*(w-1),d*(w+1)]){
       const j=i-k;if(j<0||j>=field.length||Math.abs(j%w-x)>1)continue;
       let len=Math.abs(k)===1||Math.abs(k)===w?1:Math.SQRT2;
       field[i]=Math.min(field[i],(bytes[4*j+3]>=128)===s?field[j]+len:.5*len)
     }
   }
   for(let i=0;i<field.length;i++)if(bytes[4*i+3]<128)field[i]*=-1;
   return field
 }
 function alignedLayer(l,alt,wgt){
   const key=l.id+":"+l.view+":"+alt.view;
   if(!aligned.has(key)){
     const M=R.matrix(alt,l.B),v=[l,alt].flatMap(t=>[t.x,t.x+t.tile.width].flatMap(x=>[t.y,t.y+t.tile.height].map(y=>t===l?[x,y]:map(M,[x,y]))));
     const X=v.map(t=>t[0]),Y=v.map(t=>t[1]),x=Math.floor(Math.min(...X))-2,y=Math.floor(Math.min(...Y))-2,
           w=Math.ceil(Math.max(...X))-x+2,h=Math.ceil(Math.max(...Y))-y+2;
     const canvas=make(w,h),p=ctx(canvas);
     function field(t){
       p.resetTransform();p.clearRect(0,0,w,h);p.translate(-x,-y);if(t===alt)p.transform(...M);
       p.drawImage(t.tile,t.x,t.y);let src=p.getImageData(0,0,w,h).data;
       return [src,signed(src,w,h)]
     }
     if(aligned.size>28)aligned.delete(aligned.keys().next().value);aligned.set(key,{x,y,w,h,canvas,p,A:field(l),B:field(alt),pic:p.createImageData(w,h)})
   }
   const {x,y,w,h,canvas,p,A:[a,sa],B:[b,sb],pic}=aligned.get(key),dst=pic.data;
   for(let i=0;i<w*h;i++){
     const k=i*4;dst[k+3]=255*(lerp(sa[i],sb[i],wgt)+.5);
     if(!dst[k+3])continue;
     const wa=a[k+3]*(1-wgt),wb=b[k+3]*wgt;
     for(let c=0;c<3;c++)dst[k+c]=(wa*a[k+c]+wb*b[k+c])/(wa+wb||1)
   }
   p.putImageData(pic,0,0);return {...l,tile:canvas,x,y}
 }
 function layer(id,b,n){
   const {primary,a,z,u}=n,l=primary.views[id],alt=n.other.views[id],mode=parts[id].mode;
   if(mode==='bend'){
     const dx=lerp(a.bend?.[id]||0,z.bend?.[id]||0,u);
     if(!dx)return l;
     const pad=Math.max(buffers.bendPadding,Math.ceil(Math.abs(dx))+1),[t,g]=tile(l,l.tile.width+2*pad,l.tile.height);
     let y0=l.B[l.from][1],y1=l.B[l.to][1];need(y1!==y0,'horizontal bend needs a vertical axis');
     for(let i=0;i<t.height;i++){
       const y=l.y+i,v=sat((y-y0)/(y1-y0));
       g.drawImage(l.tile,0,i,l.tile.width,1,pad+Math.sin(v*Math.PI)*dx,i,l.tile.width,1)
     }
     return {...l,x:l.x-pad,tile:t}
   }
   if(l===alt)return l;
   const weight=exposure(n,id);
   if(weight===1)return alt;if(weight===0)return l;
   if(mode==='distance')return alignedLayer(l,alt,weight);
   if(mode==='switch')return weight>=.5?alt:l;
   if(mode==='sections'){
     const [cw,ch,ox,oy,floor]=buffers.sections;
     // Skin the cloth on matching strips: register the top/bottom hem of each bone-space
     // column before blending fabric colors. One silhouette, even during a 90 degree turn.
     const [pic,g]=tile(l,cw,ch),x=Math.round(b[l.from][0])-ox,y=Math.round(b[l.from][1])-oy;
     function strip(a){
      const [tmp,p]=tile(a.id+(a===l?'A':'B'),cw,ch);
      p.save();p.translate(-x,-y);p.transform(...R.matrix(a,b));p.drawImage(a.tile,a.x,a.y);p.restore();
      let data=p.getImageData(0,0,cw,ch).data,edges=[];
      for(let i=0;i<cw;i++){
        let j=0,h=ch-1;
        while(j<ch&&data[4*(cw*j+i)+3]<floor)j++;
        while(h>=j&&data[4*(cw*h+i)+3]<floor)h--;
        if(h>=j)edges.push([i,j,h+1]);
      }
      need(edges.length>1,'cloth clipped '+id);return {tmp,edges}
     }
     const a=strip(l),q=strip(alt),lo=Math.round(lerp(a.edges[0][0],q.edges[0][0],weight)),hi=Math.round(lerp(a.edges.at(-1)[0],q.edges.at(-1)[0],weight));
     g.save();g.imageSmoothingEnabled=false;g.globalCompositeOperation='lighter';
     for(let i=lo;i<=hi;i++){
       let h=(i-lo)/(hi-lo),u=a.edges[Math.round(h*(a.edges.length-1))],v=q.edges[Math.round(h*(q.edges.length-1))];
       const top=Math.round(lerp(u[1],v[1],weight)),end=Math.round(lerp(u[2],v[2],weight));
       g.globalAlpha=1-weight;g.drawImage(a.tmp,u[0],u[1],1,u[2]-u[1],i,top,1,end-top);
       g.globalAlpha=weight;g.drawImage(q.tmp,v[0],v[1],1,v[2]-v[1],i,top,1,end-top)
     }g.restore();return {...l,tile:pic,x,y,B:b}
   }
   const main=weight>.5?alt:l,other=main===l?alt:l,ratio=main===l?weight:1-weight;
   const [cw,ch,ox,oy]=buffers.registered,[pic,g]=tile(l,cw,ch),x=Math.floor(main.B[main.from][0])-ox,y=Math.floor(main.B[main.from][1])-oy;
   g.save();g.globalCompositeOperation='lighter';
   g.translate(-x,-y);g.globalAlpha=1-ratio;g.drawImage(main.tile,main.x,main.y);
   const local=new DOMMatrix(R.matrix(main,b)).inverse().multiply(new DOMMatrix(R.matrix(other,b)));
   g.transform(local.a,local.b,local.c,local.d,local.e,local.f);g.globalAlpha=ratio;g.drawImage(other.tile,other.x,other.y);g.restore();
   return {...main,tile:pic,x,y}
 }
 function frame(f){
   let n=span(f);
   if(n.s.hold&&n.u<1)n.u=0;
   const b=hooks.jointCurve(pose(n),n),stack=n.u>=(n.s.swapOrderAt??1)?n.z.stack:n.a.stack;
   const layers=stack.map(id=>layer(id,b,hooks.view(id,n,C)));
   hooks.plant(b,layers,n);hooks.draw(b,layers,n);
   const test=R.check(b,layers),actual={};
   for(let [name,[id,point]]of Object.entries(landmarks)){
     let l=layers.find(t=>t.id===id);
     const target=l.markers?.[name]??point;
     actual[name]=map(l.M,typeof target==='string'?l.B[target]:target);
   }
   return {test,actual,b,layers}
 }
 return {frame,controls:C.map(k=>k.at)}
}

function strideCurve(keys,prior) {
 const names=['mouth','ankle','ankleB','palm'];
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const flat=p=>names.flatMap(k=>p[k]),limit=(x,r)=>Math.max(-r,Math.min(r,x));
 const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const track=prior.filter((p,i)=>!i||Math.hypot(...sub(flat(p),flat(prior[i-1])))>6);
 const distance=[0];for(let i=1;i<track.length;i++)distance.push(distance[i-1]+Math.hypot(...sub(flat(track[i]),flat(track[i-1]))));
 const phase=t=>distance[Math.floor(t)]+(t%1)*(distance[Math.ceil(t)]-distance[Math.floor(t)]);
 const time=x=>{let i=distance.findIndex(a=>a>=x);if(i<=0)return 0;return i-1+(x-distance[i-1])/(distance[i]-distance[i-1])};
 const project=p=>{
    const x=flat(p);
    let best={d:Infinity};
    for(let i=0;i<track.length-1;i++){
      let a=flat(track[i]),v=sub(flat(track[i+1]),a),q=sub(x,a);
      let t=Math.max(0,Math.min(1,dot(q,v)/dot(v,v)));
      let d=Math.hypot(...q.map((e,j)=>e-v[j]*t))/2;
      if(d<best.d)best={d,t:i+t}
    }
    return best
 };
 const loc=keys.map(project),at=(k,t)=>lerp(track[Math.floor(t)][k],track[Math.ceil(t)][k],t%1);
 function correct(i,u,k){
   let a=loc[i],b=loc[i+1];
   if(Math.max(a.d,b.d)>22||b.t<=a.t+.2||b.t-a.t>4.5||!(k in track[0]))return [0,0];
   let ref=lerp(at(k,a.t),at(k,b.t),u);
   return sub(at(k,time(phase(a.t)*(1-u)+phase(b.t)*u)),ref).map(x=>limit(x,16))
 }
 return {loc,correct}
}
// No source images at playback. The clock holds a pose across its inclusive exposure run.
// R and baseAnimator come from the frozen A template; optical landmarks stay in the plates.
function makeStride(R,take,plan,rule,baseAnimator,options={}) {
 const {keys}=take,{runs}=plan,{limbs,screen,timing}=rule,{need,map,dist,ctx,make}=R;
 const mix=(x,y,t)=>x+(y-x)*t, cap=(n,x,m)=>Math.min(m,Math.max(n,x));
 const smooth=x=>{let u=cap(0,x,1);return u*u*(3-2*u)};
 const clock=new Map(), events=new Map(plan.events.map(e=>[e.f,e]));
 const first=keys[0].at,last=keys.at(-1).at;
 runs.forEach((run,i)=>{for(let f=run.first;f<=run.last;f++){need(!clock.has(f),'overlap');clock.set(f,i)}});
 for(let f=first;f<=last;f++)need(clock.has(f)&&events.has(f),'incomplete timing F'+f);
 const times=keys.map(k=>clock.get(k.at));
 need(times.every((x,i)=>i===0||x>times[i-1]),'multiple controls in one exposure');
 const P=keys.map(k=>({...R.keys[k.pose],...k.points})),angle=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]);
 const delta=(x,y)=>Math.atan2(Math.sin(y-x),Math.cos(y-x));
 const phase=f=>mix(clock.get(Math.floor(f)),clock.get(Math.ceil(f)),f%1);
 const learned=strideCurve(P,rule.curve);
 const warped=r=>{
    const v=plan.phase16?.[runs[r].rep];if(v==null)return r;
    const j=times.findIndex(t=>t>r);need(j>0&&v>0&&v<16,'invalid timing quantization');
    return mix(times[j-1],times[j],v/16)
 };
 function interval(f){
   need(f>=first&&f<=last,'time outside clip');const q=phase(f),t=mix(warped(Math.floor(q)),warped(Math.ceil(q)),q%1);
   let i=0;while(i<keys.length-2&&times[i+1]<t)i++;
   const u=(t-times[i])/(times[i+1]-times[i]),a=keys[i],z=keys[i+1];
   return {i,u,f,renderAt:u===0?a.at:u===1?z.at:mix(a.at,z.at,u)}
 }
 function tangent(i,k,d){
    let rate=j=>(P[j+1][k][d]-P[j][k][d])/(times[j+1]-times[j]);
    if(!i)return rate(0);if(i===P.length-1)return rate(i-1);
    let l=rate(i-1),r=rate(i);if(l*r<=0)return 0;
    return 2*l*r/(l+r)
 }
 // Clamp every component to the interval of its two observations. No launcher arcs on a reversal.
 function cubic(i,k,d,u){
    let a=P[i][k][d],b=P[i+1][k][d],h=times[i+1]-times[i];
    let line=mix(a,b,u),curve=(b-a)*smooth(u)+a+h*u*(1-u)*((1-u)*tangent(i,k,d)-u*tangent(i+1,k,d));
    return cap(Math.min(a,b),line+cap(-timing.maxBendPx,(curve-line)*timing.tangentLimit,timing.maxBendPx),Math.max(a,b))
 }
 const makePair=(p,q,a,l)=>[p[0]+Math.cos(a)*l,p[1]+Math.sin(a)*l];
 function frameBasis(b,l,L,H,t){
    const {mouth:m,ankle:e,rim:r,lip:h}=l;
    const axis=angle(b[m],b[e]);
    function local(p){
       const u=angle(p[m],p[e]),x=p[r][0]-p[m][0],y=p[r][1]-p[m][1];
       return [x*Math.cos(u)+y*Math.sin(u),x*Math.sin(u)-y*Math.cos(u)]
    }
    const a=local(L),z=local(H),along=mix(a[0],z[0],t),wide=mix(a[1],z[1],t);
    need(wide>0,'inverted boot lip '+m);
    const X=along*Math.cos(axis)+wide*Math.sin(axis),Y=along*Math.sin(axis)-wide*Math.cos(axis);
    b[r]=[b[m][0]+X,b[m][1]+Y];b[h]=[b[m][0]-X,b[m][1]-Y]
 }
 function jointCurve(b,n){
    const {i,u}=cursor;
    if(!u||u===1)return b;
    const L=P[i],H=P[i+1];
    for(let k of Object.keys(b))b[k]=[cubic(i,k,0,u),cubic(i,k,1,u)];
    // Reuse the deviation from the chord only, bounded to 16 px. Reject large phase jumps.
    for(let k of Object.keys(rule.curve[0])){
       const delta=learned.correct(i,u,k);
       if(delta.some(x=>Math.abs(x)>.001))b[k]=delta.map((d,j)=>mix(mix(L[k][j],H[k][j],u)+d,b[k][j],.15))
    }
    for(const l of limbs){
      const {ankle:e,toe:t,mouth:m}=l;
      // Interpolate toe angle about the ankle. A linear chord would visibly shorten the shoe.
      const a=angle(L[e],L[t]),z=angle(H[e],H[t]),len=mix(dist(L[e],L[t]),dist(H[e],H[t]),u);
      b[t]=makePair(b[e],null,a+delta(a,z)*u,len);
      // Guard a bent knee against the chord collapse of a rapid direction change.
      const actual=dist(b[m],b[e]),rest=mix(dist(L[m],L[e]),dist(H[m],H[e]),u);
      const [min,max]=timing.projectionRatio,newLen=cap(min*rest,actual,max*rest);
      if(Math.abs(newLen-actual)>.01){
        const d=angle(b[e],b[m]);b[m]=makePair(b[e],null,d,newLen);
        for(let c=0;c<2;c++)b[m][c]=cap(Math.min(L[m][c],H[m][c])-timing.swingMargin,b[m][c],Math.max(L[m][c],H[m][c])+timing.swingMargin)
      }
      frameBasis(b,l,L,H,u)
    }
    return b
 }
 // Bottom support is measured on each isolated shoe, including the rotating heel and toe.
 // Keep a horizontal treadmill trajectory. Y is solved from rendered alpha, never from the ankle alone.
 const sole=make(260,245),g=ctx(sole);
 function bottom(plate,b){
    const [x,y]=b[plate.from].map(Math.floor),M=R.matrix(plate,b);
    g.resetTransform();g.clearRect(0,0,260,245);g.translate(118-x,104-y);g.transform(...M);
    g.drawImage(plate.tile,plate.x,plate.y);
    const bytes=g.getImageData(0,0,260,245).data;
    for(let j=244;j>=0;j--)for(let x0=0;x0<260;x0++)if(bytes[4*(260*j+x0)+3]>=screen.alpha)return y+j-104;
    throw Error('unmeasurable shoe '+plate.id)
 }
 const shoeAt=(k,id)=>R.plates[k.views?.[id]??(R.plates[k.pose][id]?k.pose:R.actor.rest)][id];
 const heights=keys.map((k,i)=>limbs.map(l=>bottom(shoeAt(k,l.shoe),P[i])));
 const supports={},anomalies=[];
 for(let f=first;f<=last;f++){
    const {i,u}=interval(f),h=heights[i].map((v,c)=>mix(v,heights[i+1][c],u));
    const event=events.get(f);
    // Optional discrete side tag is accepted only from the event manifest, never from test labels.
    supports[f]=event.contact?(event.side||limbs[h[0]>=h[1]?0:1].name):'-';
    if(u===0||u===1){
       const actual=Math.max(...h)>=screen.contact;
       if(event.contact!==actual)anomalies.push({f,why:'key sole disagrees with event',h});
       supports[f]=actual?limbs[h[0]>=h[1]?0:1].name:'-';
    }
 }
 const correction={max:0,clipped:0,issues:[],samples:0};
 function plant(b,layers,n){
   const {i,u,f}=cursor;if(!u||u===1)return;
   for(let j=0;j<limbs.length;j++){
     const l=limbs[j],{ankle:e,toe:t}=l,plate=layers.find(q=>q.id===l.shoe);
     const a=heights[i][j],z=heights[i+1][j];
     const active=k=>supports[k]===l.name?1:0;
     const weight=mix(active(Math.floor(f)),active(Math.ceil(f)),smooth(f%1));
     const base=mix(a,z,u),was=bottom(plate,b);
     // Heel strike -> full load -> toe-off. Ease into the ground band and release the other foot.
     const target=mix(Math.min(was,screen.airCeiling),cap(screen.contact+1,base,screen.floor),weight);
     const nearKey=smooth(Math.min(1,Math.min(u,1-u)*5));
     const amount=target-was;
     let dy=cap(-screen.travelCap,amount,screen.travelCap)*nearKey;
     if(weight===1&&was+dy<screen.contact)dy=Math.min(screen.travelCap,screen.contact-was+.25);
     correction.samples++;correction.max=Math.max(correction.max,Math.abs(dy));
     if(Math.abs(amount)>screen.travelCap&&Number.isInteger(f)){
       correction.clipped++;if(correction.issues.length<8)correction.issues.push({f,foot:l.name,was,target})
     }
     for(const k of [e,t])b[k][1]+=dy;
     frameBasis(b,l,P[i],P[i+1],u)
   }
 }
 let cursor;
 const hook=makeCover(R,rule);
 const safe={...take,keys:keys.map(k=>({...k,next:{primary:k.next?.primary||'left',transition:k.next?.transition||{},swapOrderAt:.5}}))};
 // A visible pose can reappear later in the same stride. Borrow only its registered lower
 // parts, not its joint values. The original arm/head clock and all anchors stay on the solved path.
 const viewMap=[];
 const groups=new Set(rule.cover.ownership);
 const compare=['palm','mouth','ankle','ankleB'];
 for(let i=0;i+1<P.length;i++){
   if(times[i+1]-times[i]<2)continue;
   const sq=t=>compare.reduce((s,k)=>s+P[t][k].reduce((v,x,j)=>v+(x-mix(P[i][k][j],P[i+1][k][j],.5))**2,0),0)/compare.length;
   let best=Math.min(sq(i)*.25,14*14);
   for(let h=0;h<P.length;h++)if(h!==i&&h!==i+1&&sq(h)<best){best=sq(h);viewMap[i]=h}
 }
 function view(id,n,C){
    const h=viewMap[cursor.i];
    if(h==null||!groups.has(id)||n.u===0||n.u===1)return n;
    return {...n,right:false,primary:n.u<.5?n.a:n.z,other:C[h],u:1-Math.abs(2*n.u-1),s:{duration:1}}
 }
 const seq=baseAnimator(R,safe,{jointCurve,plant,view,draw:hook.draw});
 function frame(f){cursor=interval(f);return seq.frame(cursor.renderAt)}
 return {...seq,frame,clock:interval,diagnostics:{reused:viewMap.map(k=>keys[k].at),curve:learned.loc,supports,heights,anomalies,correction,cover:hook.stats}}
}

// Preserve protected silhouettes. A disconnected cloth island can be real when a leg occludes
// the centre. Remove only the overlapping, opaque foreground weapon and tiny unattached fragments.
function makeCover(R,rule){
 const {make,ctx,map}=R,surface=R.surface,g=ctx(surface),size=rule.cover.swap;
 const stats={crossings:0,underlapSamples:0},aux=make(),second=make(),u=ctx(aux),v=ctx(second);
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 // Inner backing extends only under the joint. Draw it behind all opaque parts.
 // It is made from the inside of the current limb, not a black patch over the skin or gold rim.
 // Pick a complete shin from the *same* set of registered angles. At a crossover
 // its opaque central strip provides lining wherever the current view was occluded.
 const backup=rule.limbs.map(limb=>{
   const scores=Object.values(R.plates).map(view=>{
     const plate=view[limb.boot],p=plate.B[limb.mouth],q=plate.B[limb.ankle],len=R.dist(p,q);
     const g=ctx(plate.tile),{width:w,height:h}=plate.tile,data=g.getImageData(0,0,w,h).data;
     let score=0;
     for(let t=.1;t<1;t+=.05)for(let s=-12;s<=12;s+=3){
       const x=Math.round(p[0]+(q[0]-p[0])*t+(p[1]-q[1])*s/len)-plate.x;
       const y=Math.round(p[1]+(q[1]-p[1])*t+(q[0]-p[0])*s/len)-plate.y;
       if(x>=0&&x<w&&y>=0&&y<h&&data[4*(w*y+x)+3]>180)score++
     }
     return {plate,score}
   });
   return scores.sort((a,b)=>b.score-a.score)[0].plate
 });
 function lining(b,layers,u){
   g.save();g.globalCompositeOperation='destination-over';
   for(let [index,limb] of rule.limbs.entries()){
     const skirt=layers.find(t=>t.id===limb.thigh),boot=layers.find(t=>t.id===limb.boot);
     for(let [t,k,end,r]of [[skirt,limb.hip,limb.mouth,14],[boot,limb.mouth,limb.ankle,10],[boot,limb.ankle,limb.mouth,8]]){
       const p=b[k],q=b[end],phi=Math.atan2(q[1]-p[1],q[0]-p[0]);
       const cx=t.B[k][0]-t.x,cy=t.B[k][1]-t.y;
       g.save();g.translate(...p);g.rotate(phi);g.beginPath();g.ellipse(2,0,r*1.28,r,0,0,Math.PI*2);g.clip();
       g.rotate(-phi);g.drawImage(t.tile,cx-r*.52,cy-r*.52,r*1.04,r*1.04,-r*1.5,-r*1.5,r*3,r*3);g.restore()
     }
     const p=b[limb.mouth],q=b[limb.ankle],len=R.dist(p,q),plate=backup[index];
     const width=Math.min(13,len*.16)*smooth(Math.min(u,1-u)*3);
     g.save();g.beginPath();g.moveTo(p[0],p[1]);
     for(const [h,d]of [[.14,-1],[.8,-.72],[1,0],[.8,.72],[.14,1]]){
        g.lineTo(p[0]+(q[0]-p[0])*h+(q[1]-p[1])*d*width/len,p[1]+(q[1]-p[1])*h-(q[0]-p[0])*d*width/len)
     }
     g.closePath();g.clip();g.transform(...R.matrix(plate,b));g.drawImage(plate.tile,plate.x,plate.y);g.restore()
   }
   g.restore();stats.underlapSamples++
 }
 function draw(b,layers,n){
   R.draw(b,{layers});
   if(n.u===0||n.u===1)return;
   const {a,z}=n;
   // A single geometry at a single instant. Swap front/back only where the two stacks intersect.
   const t=smooth((n.u-size[0])/(size[1]-size[0]));
   if(t>0&&t<1&&a.stack.join()!==z.stack.join()){
     const ordered=new Map(layers.map(l=>[l.id,l]));
     function redraw(c,ids){
       c.resetTransform();c.clearRect(0,0,c.canvas.width,c.canvas.height);
       for(let id of ids){let l=ordered.get(id);c.setTransform(...l.M);c.drawImage(l.tile,l.x,l.y)}
       c.resetTransform()
     }
     redraw(u,a.stack);redraw(v,z.stack);
     g.save();g.clearRect(0,0,R.W,R.H);g.globalCompositeOperation='lighter';
     g.globalAlpha=1-t;g.drawImage(aux,0,0);g.globalAlpha=t;g.drawImage(second,0,0);g.restore();
     stats.crossings++
   }
   lining(b,layers,n.u)
 }
 return {draw,stats}
}

// Independent readback on the film lattice. Does not consume the solver's predicted
// support, move bones, sample the next frame, change R.surface, or decide art approval.
// Call sample immediately after each seq.frame(). Boxes use exclusive right/bottom.

 const {actor,keys,rules,take,plan,views}=model;
 const {size:[W,H],rest,order,planes,joints,parts}=actor,bind=keys[rest];
 const make=(w=W,h=H)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const ctx=c=>c.getContext('2d',{willReadFrequently:true}),surface=make(),g=ctx(surface),plates={};
 for(const [view,page] of Object.entries(views)){
   const img=new Image();img.src=urls[view];await img.decode();
   if(img.width!==page.width||img.height!==page.height)throw Error('atlas '+view);
   const list=plates[view]={};
   for(const [id,r] of Object.entries(page.parts)){
     const {x,y,u,v,w,h,markers}=r,tile=make(w,h);
     ctx(tile).drawImage(img,u,v,w,h,0,0,w,h);
     list[id]={id,view,x,y,markers,B:keys[view],tile,...parts[id]};
   }
   img.removeAttribute('src');
 }
 const pieces=order.map(k=>plates[rest][k]);
  const need=(x,what)=>{if(!x)throw Error('Rig: '+what)};
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 const area=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x);
 const tri=(p,a,b,c)=>{
    let [x,y]=p[a],q=p[b],r=p[c];
    need(Math.abs(area(p[a],q,r))>1e-6,'degenerate '+[a,b,c]);
    return new DOMMatrix([q[0]-x,q[1]-y,r[0]-x,r[1]-y,x,y])
 };
 const leading=new Map(planes.map(t=>[t.part,t]));
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const map=([a,b,c,d,e,h],[x,y])=>[a*x+c*y+e,b*x+d*y+h];
 const unit=[1,0,0,1,0,0],mix=(a,b,u)=>a+(b-a)*u;
 function matrix(l,b){
   const {from,to,B}=l,A=B[from],T=b[from];
   if(!to)return [1,0,0,1,T[0]-A[0],T[1]-A[1]];
   // For a plate whose angle changes, two sockets plus a rim tip define one planar
   // affine map. A line on a hard plate remains straight. All three points are shared
   // by the two local views when sampling the atlas.
   if(leading.has(l.id)){
     if(B===b)return unit;
     const {point,end,tip}=leading.get(l.id),basis=p=>tri(p,point,end,tip);
     let m=basis(b).multiply(basis(B).inverse());
     return [m.a,m.b,m.c,m.d,m.e,m.f]
   }
   let C=B[to],D=b[to],x=C[0]-A[0],y=C[1]-A[1],u=D[0]-T[0],v=D[1]-T[1],L=x*x+y*y;
   need(L>1e-10&&u*u+v*v>1e-10,'zero length '+l.id);
   const len=Math.sqrt(L/(u*u+v*v));
   let a=(u*x+v*y*len)/L,q=(v*x-u*y*len)/L,c=(u*y-v*x*len)/L,d=(v*y+u*x*len)/L;
   return [a,q,c,d,T[0]-a*A[0]-c*A[1],T[1]-q*A[0]-d*A[1]].map(t=>Math.abs(t-Math.round(t))<1e-9?Math.round(t):t)
 }
 const part=id=>pieces.find(p=>p.id===id);
 function draw(b,options={}){
   let layers=options.layers||pieces;
   g.clearRect(0,0,W,H);
   for(let l of layers){
     l.M=matrix(l,b);g.save();g.setTransform(...l.M);
     if(options.pre)options.pre(g,l,b);
     g.drawImage(l.tile,l.x,l.y);g.restore();if(options.after)options.after(g,l,b)
   }
   return surface
 }
 function check(b,layers=pieces){
   let result=[],straight=0,det=Infinity;const get=id=>layers.find(p=>p.id===id);
   for(let l of layers){
     let [a,c,d,e]=l.M;det=Math.min(det,a*e-c*d);
     if(l.type!=='H')continue;
     let P=l.B[l.from],Q=l.to?l.B[l.to]:[l.x+l.tile.width,l.y+l.tile.height];
     for(let j=1;j<8;j++)straight=Math.max(straight,dist(map(l.M,P.map((z,i)=>mix(z,Q[i],j/8))),map(l.M,P).map((z,i)=>mix(z,map(l.M,Q)[i],j/8))))
   }
   const zoom=make(18,18),z=ctx(zoom);
   function edge(l,pt){
    z.resetTransform();z.clearRect(0,0,18,18);
    // Render a patch at the actual output pixel lattice. Distance to solid material, not just to pivot.
    let X=Math.floor(pt[0])-9,Y=Math.floor(pt[1])-9;z.translate(-X,-Y);z.transform(...l.M);z.drawImage(l.tile,l.x,l.y);
    const v=z.getImageData(0,0,18,18).data;let min=99;
    for(let y=0;y<18;y++)for(let x=0;x<18;x++)if(v[4*(y*18+x)+3]>=128)
     min=Math.min(min,Math.hypot(Math.max(0,Math.abs(x+X+.5-pt[0])-.5),Math.max(0,Math.abs(y+Y+.5-pt[1])-.5)));
    return min
   }
   for(let [name,i,j]of joints){
    const a=get(i),q=get(j),p=b[name],u=map(a.M,a.B[name]),v=map(q.M,q.B[name]);
    let math=Math.max(dist(u,v),dist(p,u),dist(p,v)),left=edge(a,p),right=edge(q,p);
    result.push({name,i,j,math,left,right,seam:left+right})
   }
   return {math:Math.max(...result.map(x=>x.math)),boundary:Math.max(...result.map(x=>x.seam)),straight,det,joints:result}
 }

 const R={actor,plates,keys,surface,make,ctx,draw,map,dist,matrix,need,valid,order,joints,W,H,bind,pieces,check};
 const clip=makeStride(R,take,plan,rules,controlled);
 return {R,clip};
}
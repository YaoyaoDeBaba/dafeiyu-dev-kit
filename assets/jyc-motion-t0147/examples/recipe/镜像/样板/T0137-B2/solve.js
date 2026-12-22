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

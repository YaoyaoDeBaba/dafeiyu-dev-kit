// R2. The reference illustrations do not ship in this runtime. Each pose is a
// set of independent atlas attachments, authored pivots and an editable rig track.
// All joint coordinates here are top-left Y down in the 1240 by 952 review frame.
function createKeyActor(base,skin,sheets,legacy,donors){
 const rad=Math.PI/180,TAU=2*Math.PI;
 const mul=([a,b,c,d,e,f],[A,B,C,D,E,F])=>[a*A+c*B,b*A+d*B,a*C+c*D,b*C+d*D,a*E+c*F+e,b*E+d*F+f];
 const map=([a,b,c,d,e,f],[x,y])=>[a*x+c*y+e,b*x+d*y+f];
 const add=([a,b],[x,y])=>[a+x,b+y],sub=([a,b],[x,y])=>[a-x,b-y];
 const dist=(a,b)=>Math.hypot(...sub(a,b));
 const lerp=(a,b,t)=>a+(b-a)*t;
 const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
 const translate=(x,y)=>[1,0,0,1,x,y];
 const about=(M,[x,y],t=0,move=[0,0])=>{
   const a=Math.cos(rad*t),b=Math.sin(rad*t);
   return mul(M,[a,b,-b,a,x-a*x+b*y+move[0],y-b*x-a*y+move[1]]);
 };
 // A rigid cut with independent camera foreshortening along its long axis.
 function segment(A,B,U,V,scale){
   const length=dist(A,B),t=dist(U,V),[nx,ny]=sub(B,A).map(v=>v/length),[c,s]=sub(V,U).map(v=>v/t);
   if(length<1||t<1)throw Error('collapsing limb');
   const u=t/length;
   const a=u*c*nx+scale*s*ny,b=u*s*nx-scale*c*ny,d=u*c*ny-scale*s*nx,e=u*s*ny+scale*c*nx;
   return [a,b,d,e,U[0]-a*A[0]-d*A[1],U[1]-b*A[0]-e*A[1]];
 }
 function at(f){
   const i=Math.floor(f),[start,end]=skin.range;
   const a=skin.samples[i],b=skin.samples[i===end?start:i+1],t=f-i;
   if(!a)throw Error('unmapped exposure F'+i);
   if(!t||!b||a.side!==b.side||a.view!==b.view)return t>=.5&&a.side===b?.side?b:a;
   const turn={};for(const k of new Set([...Object.keys(a.turn),...Object.keys(b.turn)]))turn[k]=lerp(a.turn[k]||0,b.turn[k]||0,t);
   return {...a,x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),scale:lerp(a.scale,b.scale,t),feet:a.feet.map((q,j)=>mix(q,b.feet[j],t)),turn};
 }
 const tuning={turn:{},offset:{},hidden:{}};
 function resolve(z,opts={}){
   const a=at(z.f),s=a.scale,v=skin.views[a.view],u=v.pins;
   const root=[s,0,0,s,a.x,a.y],m={},joints={},welds=[],T=a.turn;
   const turn=k=>(T[k]||0)+(tuning.turn[k]||0)+(opts.turn?.[k]||0);
   const node=(id,p,k)=>m[id]=about(p,u[k],turn(id),tuning.offset[id]||a.move?.[id]);
   const connect=(A,B,key,label=key)=>{
      const x=map(A,u[key]),y=map(B,u[key]);welds.push([label,dist(x,y)]);joints[label]=x;
   };
   const torso=node('torso',root,'belt'),skirt=node('skirt',root,'skirt');
   m.lining=skirt;node('apron',skirt,'apron');node('head',torso,'neck');
   node('mantle',torso,'mantle');node('mane',m.head,'mane');
   if(v.bone?.liner==='mantle')m.lining=m.mantle;
   for(const k of ['chin','eye','head','nape','mane'])joints[k]=map(m.head,u[k]);
   joints.belt=map(root,u.belt);joints.neck=map(torso,u.neck);
   joints.crest=map(m.head,v.glow[0]||u.head);
   joints.hem=map(m.mantle,[u.mantle[0]-494,u.mantle[1]+310]);
   joints.curl=map(m.mane,[u.mane[0]-510,u.mane[1]+108]);
   joints.flap=map(m.apron,add(u.apron,[0,240]));
   connect(torso,m.head,'neck');connect(root,torso,'belt');
   connect(skirt,m.apron,'apron');
   for(const [i,h]of ['A','B'].entries()){
     const snd='shoulder'+h,elb='elbow'+h,wr='wrist'+h,palm='grip'+h;
     const upper=node('upper'+h,torso,snd),fore=node('arm'+h,upper,elb),hand=node('hand'+h,fore,wr);
     node('plate'+h,torso,snd);
     connect(torso,upper,snd);connect(upper,fore,elb);connect(fore,hand,wr);
     joints[palm]=map(hand,u[palm]);
     const hip='hip'+h,knee='knee'+h,ankle='ankle'+h,sole='sole'+h;
     const H=map(root,u[hip]),K=map(root,u[knee]),A=map(root,u[ankle]);
     const ground=a.feet[i];
     const boot=about([s,0,0,s,ground[0]-s*u[sole][0],ground[1]-s*u[sole][1]],u[sole],turn('boot'+h));
     const B=map(boot,u[ankle]),J=add(K,add(mix([0,0],sub(B,A),.46),a.knee?.[i]||[0,0]));
     const leg=m['thigh'+h]=segment(u[hip],u[knee],H,J,s);
     const shin=m['shin'+h]=segment(u[knee],u[ankle],J,B,s);
     m['boot'+h]=boot;
     connect(root,leg,hip);connect(leg,shin,knee);connect(shin,boot,ankle);
     joints[sole]=map(boot,u[sole]);welds.push([sole,dist(joints[sole],ground)]);
   }
   const side=z.e.channel;
   if(a.side!==side)throw Error('wrong hand F'+z.f);
   const grip=joints['grip'+side],offset=sub(grip,add(z.b.grip,[base.x0,base.y0]));
   for(const k of ['tip','pommel','hilt'])joints[k]=add(grip,sub(z.b[k],z.b.grip));
   const pieces=v.pieces.map(t=>({...t,m:m[t.id]}));
   if(a.order)pieces.sort((x,y)=>a.order.indexOf(x.id)-a.order.indexOf(y.id));
   return {a,v,root,pieces,m,joints,welds,side,grip,offset,s};
 }
 const lines={};
 function accent(g,k,path,f){
   if(!path?.length)return;
   const len=lines[k]??(lines[k]=path.slice(1).reduce((v,p,i)=>v+dist(p,path[i]),0));
   g.save();g.globalCompositeOperation='lighter';g.lineCap='round';g.lineJoin='round';
   g.beginPath();for(const [i,p]of path.entries())i?g.lineTo(...p):g.moveTo(...p);
   const t=(f/24+(k.endsWith('B')?.32:.04))%1;
   for(const [w,c,d] of [[19,'rgba(255,106,12,.27)',.35],[7,'rgba(255,188,70,.58)',.26],[2.2,'rgba(255,246,184,.93)',.17]]){
     g.lineWidth=w;g.strokeStyle=c;g.setLineDash([len*d,len*(1-d)]);g.lineDashOffset=-len*t;g.stroke();
   }
   g.restore();
 }
 function paint(g,r,l,f,fx){
   g.save();g.transform(...l.m);
   const page=sheets[r.a.view];
   for(const [x,y,w,h,u,v]of l.rects)g.drawImage(page,x,y,w,h,u,v,w,h);
   if(fx&&l.id==='head'){
     g.globalCompositeOperation='lighter';
     for(const [i,[x,y]]of r.v.glow.entries()){
       const t=.5+.5*Math.cos((f/32+i*.11)*TAU);
       const glow=g.createRadialGradient(x,y,5,x,y,118);
       glow.addColorStop(0,'rgba(255,176,38,'+(.06+.30*t)+')');
       glow.addColorStop(.52,'rgba(255,142,24,'+(.04+.08*t)+')');glow.addColorStop(1,'rgba(255,99,13,0)');
       g.fillStyle=glow;g.fillRect(x-118,y-118,236,236);
     }
   }
   if(fx)accent(g,r.a.view+'/'+l.id,r.v.runes[l.id],f);
   g.restore();
 }
 // During two edge-on sweeps the original page carries the smear, with fragments
 // of the old hand. Reproject a clean view of the SAME sword. Pin the guard and
 // tip independently so the short perspective does not shrink the whole grip.
 function bridge(g,z,lights,spec,layer){
   const k=spec.bladeFrom,img=donors[k],from=base.pose(k),u=from.b,v=z.b;
   const sel=from.layers.filter(p=>/^(blade_|handle_|guard_|edge_)/.test(p.id));
   const angle=p=>Math.atan2(p.tip[1]-p.grip[1],p.tip[0]-p.grip[0]);
   const axis=(p,n)=>dist(p[n],p.grip);
   const t=axis(v,'hilt'),s=axis(u,'hilt');
   const draw=(lo,hi,tx,sx,parts)=>{
     g.save();g.translate(...v.grip);g.rotate(angle(v));
     g.beginPath();g.rect(lo,-180,hi-lo,360);g.clip();
     g.translate(tx,0);g.scale(sx,spec.bladeThickness);g.rotate(-angle(u));
     g.translate(-u.grip[0],-u.grip[1]);
     legacy.sword(g,img,from,{sword:parts},lights,{vfx:'film'});
     g.restore();
   };
   if(layer!=='steel')draw(-90,0,0,axis(v,'pommel')/axis(u,'pommel'),sel.filter(l=>l.id.startsWith('handle_')));
   if(layer!=='pommel'){
     const k=(axis(v,'tip')-t)/(axis(u,'tip')-s);
     const steel=sel.filter(l=>!l.id.startsWith('handle_'));
     draw(0,t+.7,0,t/s,steel);
     draw(t-.7,650,t-k*s,k,steel);
   }
 }
 function weapon(g,img,z,r,lights,options,layer='all'){
   const sweep=z.view.f===58||z.view.f===69;
   const spec=skin.poses[z.view.f],borrow=Number.isInteger(spec.bladeFrom);
   const parts=z.layers.filter(l=>(layer==='all'||(layer==='pommel')===l.id.startsWith('handle_'))&&/^(blade_|handle_|guard_|edge_|trace$)/.test(l.id)&&
     !(l.id==='trace'&&options.vfx!=='film')&&!(sweep&&/^(guard_|edge_|handle_)/.test(l.id)));
   g.save();g.translate(r.offset[0]+base.x0,r.offset[1]+base.y0);
   const rad=r.a.radius||20,[x,y]=z.b.grip;
   g.beginPath();g.rect(-1500,-1300,4400,3600);g.moveTo(x+rad,y);g.arc(x,y,rad,0,TAU);
   for(const [dx,dy,size]of skin.poses[z.view.f].exclude||[]){
     g.moveTo(x+dx+size,y+dy);g.arc(x+dx,y+dy,size,0,TAU);
   }
   g.clip('evenodd');
   if(borrow)bridge(g,z,lights,spec,layer);
   legacy.sword(g,img,z,{sword:borrow?parts.filter(l=>l.id==='trace'):parts},lights,layer==='pommel'?{...options,vfx:'film'}:options);
   g.restore();
 }
 function draw(g,img,z,lights,options={}){
   const r=resolve(z,options);
   g.save();g.imageSmoothingQuality='high';
   const armed=!options.excludeWeapon&&!tuning.hidden.sword&&(!options.solo||options.solo.includes('sword'));
   const tuck=armed&&z.f>=34&&z.f<=80&&r.side==='A';
   const behind=r.a.steelBehind;
   for(const layer of r.pieces){
     if(armed&&behind===layer.id)weapon(g,img,z,r,lights,options,tuck?'steel':'all');
     if(tuck&&layer.id==='armA')weapon(g,img,z,r,lights,options,'pommel');
     if(tuning.hidden[layer.id]||options.solo&&!options.solo.includes(layer.id))continue;
     paint(g,r,layer,z.f,options.fx!==false);
   }
   if(armed&&!behind)weapon(g,img,z,r,lights,options,tuck?'steel':'all');
   g.restore();
 }
 function overlayKeys(g,z){
   const r=resolve(z),nodes=r.joints;
   g.save();g.lineCap='round';g.lineJoin='round';
   function chain(path,color){
    const a=path.split(' ');g.beginPath();
    for(const [i,k]of a.entries())i?g.lineTo(...nodes[k]):g.moveTo(...nodes[k]);
    g.lineWidth=6;g.strokeStyle='#132323de';g.stroke();g.strokeStyle=color;g.lineWidth=2.6;g.stroke();
    for(const k of a){g.beginPath();g.arc(...nodes[k],5,0,TAU);g.fillStyle=color;g.fill();g.lineWidth=1.7;g.strokeStyle='#14272d';g.stroke()}
   }
   for(const h of ['B','A']){
     const c=h==='A'?'#fee490':'#66e8d6';chain('belt hip'+h+' knee'+h+' ankle'+h+' sole'+h,c);
     if(r.pieces.some(l=>l.id==='hand'+h))chain('neck shoulder'+h+' elbow'+h+' wrist'+h+' grip'+h,c);
   }
   chain('belt neck chin eye crest','#fff9e8');chain('nape curl','#d6bcff');chain('neck hem','#c1a4fa');chain('belt flap','#ffbfda');
   chain('pommel grip'+r.side+' hilt tip','#fa6633');g.restore();
 }
 function measure(z){
   const r=resolve(z);let minArea=1e6,straight=0;
   for(const l of r.pieces){
     const M=l.m;minArea=Math.min(minArea,M[0]*M[3]-M[1]*M[2]);
     const [,,w,h,x,y]=l.rects[0],A=[x,y],B=[x+w,y+h];
     straight=Math.max(straight,dist(map(M,mix(A,B,.48)),mix(map(M,A),map(M,B),.48)));
   }
   return {minArea,straight,sockets:r.welds.length,residual:Math.max(...r.welds.map(x=>x[1]))};
 }
 return {resolve,draw,paint,measure,weapon,tuning,overlay:overlayKeys};
}
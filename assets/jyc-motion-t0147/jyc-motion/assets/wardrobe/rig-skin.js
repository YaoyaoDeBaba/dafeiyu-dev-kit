// Wardrobe extension, T‑0153. Attachment plans are evaluated in the original
// 1112x834 film coordinate space, then translated by T-0137-E's display offset.
// No character movie, frame composites, per-frame AI renders or pose estimation.
function createSkin(base,skin,sheets,donors) {
 const tau=2*Math.PI,half=Math.PI/2;
 const add=([x,y],u,v)=>[x+u,y+v],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
 const dist=(a,b)=>Math.hypot(...sub(a,b)),arg=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 const limit=(x,l,h)=>Math.max(l,Math.min(h,x));
 const map=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 const resolve=(z)=>{
   const b=z.b,f=z.view.f,P=skin.poses[f],side=P.side,slots=P.slots,layers=[];
   const held=z.e.channel,old=Object.fromEntries(z.layers.map(l=>[l.id,l]));
   function addPart(id,A,scaleX,scaleY,angle,attach){
     const name=slots[id],q=skin.items[name];
     if(!q)throw Error('F'+f+' missing material '+id);
     const k={...skin.adjust[id],...P.adjust[id]};
     if(k.hidden)return;
     A=add(A,k.x||0,k.y||0);angle+=(k.angle||0);scaleX*=k.sx??1;scaleY*=k.sy??1;
     const [u,v]=q.anchors[0],c=Math.cos(angle),s=Math.sin(angle);
     const a=c*scaleX,h=s*scaleX,e=-s*scaleY,d=c*scaleY;
     const M=[a,h,e,d,A[0]-a*u-e*v,A[1]-h*u-d*v];
     const layer={id,name,q,M,attach:attach||[[u,v,A]],alpha:k.alpha??1};
     layers.push(layer);return layer;
   }
   function pin(id,A,s,angle=0,sy=s){return addPart(id,A,s,sy,angle)}
   // Map two local hinge points to their sampled joint pair. Keep the orthogonal
   // dimension independent, especially for a wrist foreshortened toward the camera.
   function axis(id,A,T,width=1,mirror=1){
     const [u,v]=skin.items[slots[id]].anchors,dx=v[0]-u[0],dy=v[1]-u[1];
     const L=Math.hypot(dx,dy),nx=dx/L,ny=dy/L;
     const k={...skin.adjust[id],...P.adjust[id]};
     const shift=(xy)=>add(xy,k.x||0,k.y||0);
     const t=arg(A,T)+(k.angle||0),x=Math.cos(t),y=Math.sin(t);
     const scale=dist(A,T)/L*(k.sy??1),w=width*mirror*(k.sx??1);
     const a=scale*x*nx+w*y*ny,b1=scale*y*nx-w*x*ny,c=scale*x*ny-w*y*nx,d=scale*y*ny+w*x*nx;
     const pt=shift(A);
     if(k.hidden)return;
     const l={id,name:slots[id],q:skin.items[slots[id]],M:[a,b1,c,d,pt[0]-a*u[0]-c*u[1],pt[1]-b1*u[0]-d*u[1]],attach:[[...u,A],[...v,T]],alpha:k.alpha??1};
     layers.push(l);return l;
   }
   function inherited(id,clip){
     if(id==='handB'&&P.freeHand!=null){
       const donor=base.pose(P.freeHand).view;
       const part=donor.pieces.find(x=>x.id===id);
       const source={...part,B:donor.points};
       source.M=matrix(source,b);layers.push({id,source,clip,donor:P.freeHand});
     }else if(old[id])layers.push({id,source:old[id],clip});
   }
   const roll=P.headRoll;
   const nape=b.nape,neck=b.collar,belt=b.belt,waist=b.waist;
   const drop=(a,theta,len)=>[a[0]+Math.sin(theta)*len,a[1]+Math.cos(theta)*len];
   // The old cloak and hair bones remain guides. Local response curves describe
   // the heavier material. Additional offsets only affect the new attachments.
   const motion=(key)=>sub(b[key],z.view.points[key]);
   const dc=motion('curl'),ds=motion('strand'),dh=motion('hem');
   const ca=add(nape,-10-side*16,18);
   const far=drop(ca,P.wind*.59-.018-side*.28,Math.min(325-63*side,697-ca[1]));
   axis('cape',ca,add(far,dh[0]*.36,dh[1]*.43),.249-.061*side);
   const outer=drop(add(ca,-8,0),P.wind*1.32-.041-side*.055,Math.min(369,355+(365-ca[1])*.5));
   axis('outer',add(ca,-8,0),add(outer,dh[0]*.72,dh[1]*.66),.258+.048*side);
   const root=add(b.chin,-66-side*9,-112);
   const hairTip=drop(root,P.hair*1.36-.087-side*.065,360);
   axis('mane',root,add(hairTip,dc[0]*.55,dc[1]*.48),.329);
   const flyTip=drop(root,P.fly*1.27-.097,422);
   axis('fly',add(root,-10,4),add(flyTip,ds[0]*.25+dc[0]*.42,ds[1]*.3+dc[1]*.36),.323);
   function arm(s){
     const shoulder=b['shoulder'+s],elbow=b['elbow'+s],wrist=b['wrist'+s];
     pin('fur'+s,add(shoulder,0,-9),.408,.12,.362);
     axis('upper'+s,shoulder,elbow,.327);
     pin('joint'+s,elbow,.151);
   }
   function lower(s){
     const elbow=b['elbow'+s],wrist=b['wrist'+s];
     axis('under'+s,elbow,add(wrist,0,0),.224);
     axis('bracer'+s,elbow,wrist,.219);
   }
   function shoulder(s){
     const A=b['shoulder'+s],T=b['plate'+s],dir=arg(A,T)-half;
     const shift=s==='A'?1:-1;
     pin('pauldron'+s,add(A,-shift*(s==='B'?18:7),4),s==='A'?.282:.26,limit(dir,-1.1,1.1)*.23,s==='A'?.219:.212);
   }
   function leg(s){
     const hip=b['hip'+s],knee=b['knee'+s],ankle=b['ankle'+s];
     // The original skin between the new tassets and knees is retained in its
     // own visibility window. New boots follow the original sole height measured
     // on the default alpha plane. Use toe yaw for the planted center.
     axis('thigh'+s,hip,knee,.364,s==='A'?-1:1);
     inherited('thigh'+s,[mix(hip,knee,.34),mix(hip,knee,.77),22]);
     const front=s==='A',toe=b['toe'+s],sole=P.sole[front?0:1];
     const spread=toe[0]-ankle[0],width=front?.284:.257+.00082*(spread-37);
     const cx=front?spread*.62-1.2:1+(spread-46)*.38;
     const sy=(sole+1-ankle[1])/141;
     pin('boot'+s,add(ankle,cx,0),width,0,sy);
     axis('shin'+s,knee,ankle,.35);
     pin('knee'+s,knee,.203,arg(knee,ankle)-half,.14);
   }
   const hiddenB=z.view.hidden.includes('palmB')&&held!=='B';
   if(!hiddenB){arm('B');lower('B');if(held==='A')inherited('handB',[b.wristB,b.palmB,23])}
   const liningEnd=mix(b.hem,b.flap,.49);
   axis('lining',add(waist,-18,0),liningEnd,.51);
   leg('B');leg('A');
   pin('hip',add(waist,0,-3),.32,0,.211);
   axis('torso',nape,add(waist,1,-5),.459-.04*side);
   axis('collar',add(nape,0,-11),add(neck,0,13),.255);
   for(let s of ['B','A']){
     const sign=s==='A'?-1:1;
     const hip=b['hip'+s],knee=b['knee'+s];
     const a=add(waist,sign*(39-11*side)-8*side,1);
     const k=mix(hip,knee,.65),t=add(k,sign*(41-7*side)-10*side,12);
     axis('tasset'+s,a,t,.317,s==='A'?1:-1);
   }
   const apronRoot=add(waist,18*side,0);
   const apronEnd=add(b.flap,27*side,0);
   axis('apron',apronRoot,apronEnd,.392);
   const swing=(b.flap[0]-belt[0])*.37;
   for(const s of ['A','B']){
     const a=add(apronRoot,(s==='A'?-1:1)*(29-7*side),6);
     axis('tassel'+s,a,add(a,swing+(s==='A'?-5:3),85),.162);
   }
   pin('belt',add(belt,4*side,8),.335,(waist[0]-belt[0])/-140,.276);
   if(!hiddenB)shoulder('B');
   arm('A');shoulder('A');
   const face=slots.head;
   const tilt=roll+(face==='strike'?-.055:0);
   const head=pin('head',b.chin,.404,tilt,.401);
   if(head)head.decor=true;
   lower('A');
   if(held==='B')inherited('handA',[b.wristA,b.palmA,24]);
   layers.push({id:'sword',sword:z.layers.filter(l=>l.id==='hand'+held||/^(blade_|handle_|guard_|edge_|trace$)/.test(l.id))});
   return layers;
 };
 const pathLengths={};
 const isolate=document.createElement('canvas');isolate.width=base.w;isolate.height=base.h;
 const tint=isolate.getContext('2d',{willReadFrequently:true});
 // Legacy sweep exposures include old black bangs or a cheek in what should
 // be a translucent fire ribbon. Key only the red/orange channel of that slot,
 // never the R6 light textures or the character's original hand and sword.
 function fireMatte(g,img,z,r){
   tint.clearRect(0,0,base.w,base.h);tint.save();tint.translate(base.x0,base.y0);
   base.layer(tint,img,r);tint.restore();
   const minX=Math.max(0,Math.floor(Math.min(...r.rects.map(t=>t[4]))+base.x0-2));
   const minY=Math.max(0,Math.floor(Math.min(...r.rects.map(t=>t[5]))+base.y0-2));
   const maxX=Math.min(base.w,Math.ceil(Math.max(...r.rects.map(t=>t[4]+t[2]))+base.x0+2));
   const maxY=Math.min(base.h,Math.ceil(Math.max(...r.rects.map(t=>t[5]+t[3]))+base.y0+2));
   if(maxX<=minX||maxY<=minY)return;
   const px=tint.getImageData(minX,minY,maxX-minX,maxY-minY),data=px.data;
   const s=z.view.f,b=z.b,v=arg(b.grip,b.tip),c=Math.cos(v),d=Math.sin(v);
   const offX=minX-base.x0-b.grip[0]+.5,offY=minY-base.y0-b.grip[1]+.5;
   const rim=r.id.startsWith('edge_')&&s!==58&&s!==69;
   const step=(u,lo,hi)=>limit((u-lo)/(hi-lo),0,1);
   for(let j=0;j<data.length;j+=4){
     if(!data[j+3])continue;
     if(rim){
       const dx=(j>>2)%px.width+offX,dy=Math.floor((j>>2)/px.width)+offY;
       const x=c*dx+d*dy,y=-d*dx+c*dy;
       // A small band next to the blade belongs to the original flame. Widen
       // only where the underlying plate has no face, old hair or spare fist.
       let W=55,start=56;
       if(s===10){start=91;W=16+39*step(x,318,366)}
       if(s===12){start=53;W=16+5*step(x,64,116)-6*step(x,272,317)}
       if(s===13){start=47;W=16.5+10*step(x,241,281)}
       if(s===34){start=94;W=18+35*step(x,91,143)}
       if(s===36){start=67;W=19+38*step(x,165,213)}
       if(s===37){start=70;W=16+46*step(x,194,246)}
       if(s===45){start=67;W=17+70*step(x,94,182)}
       if(s===68){start=76;W=17+36*step(x,125,187)}
       if(s===44||s===21||s===42)W=20+79*step(x,102,183);
       data[j+3]*=step(x,start,start+11)*(1-step(Math.abs(y),W-6,W));
     }
     const lum=limit((data[j]-116)/85,0,1),warm=limit((data[j]-data[j+2]-10)/46,0,1);
     data[j+3]*=lum*Math.max(warm,limit((data[j+1]-126)/98,0,1)*limit((data[j]-201)/43,0,1));
   }
   tint.putImageData(px,minX,minY);g.drawImage(isolate,minX,minY,maxX-minX,maxY-minY,minX-base.x0,minY-base.y0,maxX-minX,maxY-minY);
 }
 function rune(g,l,f){
   const trails=skin.runes[l.name];if(!trails)return;
   const t=f/96,phase=['A','B'].includes(l.id.at(-1))?(l.id.endsWith('A')?0.0:.28):.11;
   g.save();g.lineCap='round';g.lineJoin='round';g.globalCompositeOperation='lighter';
   for(let i=0;i<trails.length;i++){
     const p=trails[i],k=l.name+i;
     const L=pathLengths[k]??(pathLengths[k]=p.slice(1).reduce((s,a,j)=>s+dist(p[j],a),0));
     const offset=(t*4+phase+i*.13)%1;
     g.beginPath();for(let j=0;j<p.length;j++)j?g.lineTo(...p[j]):g.moveTo(...p[j]);
     for(const [w,length,c] of [[29,.35,'rgba(252,91,0,.21)'],[14,.29,'rgba(255,151,19,.56)'],[5,.23,'rgba(255,245,174,.87)']]){
       g.strokeStyle=c;g.lineWidth=w;g.setLineDash([L*length,L*(1-length)]);g.lineDashOffset=-offset*L;g.stroke();
     }
   }
   g.restore();
 }
 function horn(g,l,f){
   g.save();g.globalCompositeOperation='lighter';
   for(const [i,[x,y]] of (skin.glow[l.name]||[]).entries()){
     const u=.5+.5*Math.cos((f*3/96+i*.09)*tau);
     const glow=g.createRadialGradient(x,y,2,x,y,136);
     glow.addColorStop(0,'rgba(255,171,49,'+(.06+.25*u)+')');
     glow.addColorStop(.6,'rgba(255,146,12,'+(.03+.083*u)+')');glow.addColorStop(1,'rgba(255,112,0,0)');
     g.fillStyle=glow;g.fillRect(x-136,y-136,272,272);
   }
   g.restore()
 }
 function paint(g,img,z,l,o){
    if(l.source){
      g.save();
      if(l.clip){const [a,b,r]=l.clip;
        g.translate(...a);const t=arg(a,b);g.rotate(t);g.beginPath();g.roundRect(-r,-r,dist(a,b)+r*2,r*2,r);g.clip();g.rotate(-t);g.translate(-a[0],-a[1]);
      }
      base.layer(g,donors[l.donor]||img,l.source);g.restore();return;
    }
    const page=sheets[l.q.page];
    const [x,y,w,h]=l.q.rect;
    g.save();g.transform(...l.M);g.globalAlpha=l.alpha;
    g.drawImage(page,x,y,w,h,x,y,w,h);
    if(o.fx!==false){
      if(l.decor)horn(g,l,z.f);
      if(skin.runes[l.name])rune(g,l,z.f);
    }
    g.restore();
 }
 // Visibility windows operate in sword coordinates. The old strip was cut
 // from a film: parts of the old face and outfit were assigned to its bright
 // rim during fast crossings. Preserve the original texture, key and matrix.
 function sword(g,img,z,l,lights,options){
   const b=z.b,f=z.view.f,theta=arg(b.grip,b.tip),a=b.grip;
   const [guard,rim,limitX]=skin.poses[f].mask;
   const sweep=f===58||f===69;
   const impact=base.lightKey(z)&&options.vfx!=='film';
   const pieces=l.sword;
   const mask=(cb)=>{g.save();g.translate(...a);g.rotate(theta);g.beginPath();cb();g.clip();g.rotate(-theta);g.translate(-a[0],-a[1])};
   for(const r of pieces){
     if(r.id==='trace'){
       if(impact&&(z.e.arc||z.e.f>=70))continue;
       if(!sweep&&f<70&&z.e.channel==='A'&&!impact&&r.count<5000)continue;
       if(z.e.channel==='B')continue;
     }
     const h=r.id.startsWith('hand')&&!r.id.startsWith('handle_');
     if(h){
       mask(()=>g.ellipse(0,0,23,22,0,0,tau));
     }else if(r.id.startsWith('handle_')){
       mask(()=>{g.roundRect(-67,-11,85,22,10);g.ellipse(-2,0,21,20,0,0,tau)});
     }else if(!sweep&&r.id!=='trace'&&rim<60&&!r.id.startsWith('edge_')){
       mask(()=>{
         g.moveTo(3,-13);g.lineTo(19,-guard);g.lineTo(80,-guard);
         g.lineTo(91,-rim);g.lineTo(limitX,-rim);g.lineTo(limitX+20,-78);
         g.lineTo(620,-103);g.lineTo(620,103);g.lineTo(limitX+20,78);
         g.lineTo(limitX,rim);g.lineTo(91,rim);g.lineTo(80,guard);
         g.lineTo(19,guard);g.lineTo(3,13);g.closePath();
       });
     }else if(!sweep&&r.id==='edge_'+z.e.channel&&rim>=60){
       mask(()=>{g.rect(35,-18,57,36);g.rect(76,-340,680,680)});
     }else g.save();
     if(impact&&r.id==='edge_'+z.e.channel&&z.e.arc&&['arc_cut','arc_start'].includes(base.lightKey(z).id))g.globalAlpha=.72;
     if((sweep&&/^(trace|blade_|guard_|edge_)/.test(r.id))||(rim<60&&r.id.startsWith('edge_')))fireMatte(g,img,z,r);
     else base.layer(g,img,r);
     g.restore();
   }
   if(impact){
     g.save();g.translate(-base.x0,-base.y0);
     base.draw(g,img,{...z,layers:[]},lights,{vfx:'rig'});g.restore();
   }
 }
 function draw(g,img,z,lights,options={}){
    const ls=resolve(z);
    g.save();g.translate(base.x0,base.y0);g.imageSmoothingQuality='high';
    for(const l of ls){
      if(options.solo&&!options.solo.includes(l.id))continue;
      if(l.sword){
        if(options.excludeWeapon)continue;
        sword(g,img,z,l,lights,options);
      }else paint(g,img,z,l,options);
    }
    g.restore();
 }
 function measure(z){
   let residual=0,straight=0,minArea=1e6,sockets=0;
   for(const l of resolve(z)){
     if(!l.M)continue;
     const m=l.M;
     const det=Math.abs(m[0]*m[3]-m[1]*m[2]);minArea=Math.min(minArea,det);
     for(const [u,v,target] of l.attach){residual=Math.max(residual,dist(target,map(m,[u,v])));sockets++}
     const [x,y,w,h]=l.q.rect,a=[x,y],b=[x+w,y+h];
     straight=Math.max(straight,dist(map(m,mix(a,b,.43)),mix(map(m,a),map(m,b),.43)));
   }
   return {residual,minArea,straight,sockets};
 }
 return {resolve,paint,draw,measure,sword};
}
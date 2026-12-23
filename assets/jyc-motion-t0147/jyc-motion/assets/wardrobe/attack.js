// Runtime for the features in the supplied Spine JSON only. Parent transforms operate in Y-up rig space.
function actorRig(data){
 const rad=Math.PI/180,layout=data.bones,aim=data.clip.bones,boneIDs=new Map(layout.map((b,i)=>[b.name,i]));
 const poses=layout.map(()=>[1,0,0,1,0,0]);
 function key(frames,t){
    let l=0,h=frames.length;
    while(l<h){let m=(l+h)>>1;if(frames[m].time<=t+1e-7)l=m+1;else h=m}
    return l-1
 }
 const skeleton=layout.map(b=>({...b,parentID:boneIDs.get(b.parent),timelines:aim[b.name]||{}}));
 function pose(t){
   for(let i=0;i<skeleton.length;i++){
     let b=skeleton[i],x=b.x,y=b.y,r=b.rotation,sx=b.scaleX,sy=b.scaleY;
     for(let k of ['translate','rotate','scale']){
       const list=b.timelines[k];if(!list)continue;
       let j=key(list,t);if(j<0)continue;
       const a=list[j],c=list[j+1]||a,u=c===a?0:(t-a.time)/(c.time-a.time);
       if(k==='rotate')r+=a.value+(c.value-a.value)*u;
       else if(k==='translate'){x+=a.x+(c.x-a.x)*u;y+=a.y+(c.y-a.y)*u}
       else{sx*=a.x+(c.x-a.x)*u;sy*=a.y+(c.y-a.y)*u}
     }
     const C=Math.cos(r*rad),S=Math.sin(r*rad),m=poses[i],p=poses[b.parentID]||[1,0,0,1,0,0];
     m[4]=p[0]*x+p[2]*y+p[4];m[5]=p[1]*x+p[3]*y+p[5];
     let ux=p[0]*C+p[2]*S,uy=p[1]*C+p[3]*S;
     if(b.inherit==='noScale'){
       const inv=1/Math.hypot(ux,uy),sign=p[0]*p[3]<p[1]*p[2]?-1:1;
       ux*=inv;uy*=inv;m[2]=-uy*sy*sign;m[3]=ux*sy*sign
     }else{m[2]=(p[2]*C-p[0]*S)*sy;m[3]=(p[3]*C-p[1]*S)*sy}
     m[0]=ux*sx;m[1]=uy*sx
   }
 }
 let count=0,skinCount=0;
 const points=[],uvs=[],color=[],ids=[],links=[],active={};
 for(let s of data.slots){
   const channel=data.clip.slots[s.name]?.attachment,rgba=data.clip.slots[s.name]?.rgba?.map(({time,color})=>({time,values:color.match(/../g).map(v=>parseInt(v,16)/255)}));
   for(let [name,o] of Object.entries(s.art)){
     const [page,x,y,w,h]=o.rect,i0=count,from=ids.length;
     let uv=o.uvs||[0,0,0,1,1,1,1,0],k=0;
     if(o.type==='mesh')skinCount++;
     const tint=s.color.match(/../g).map(v=>parseInt(v,16)/255);
     for(let i=0;i<uv.length;i+=2){
       const u=uv[i],v=uv[i+1],ws=[];
       if(o.vertices){
         const n=o.vertices[k++];
         for(let l=0;l<n;l++){
           const j=o.vertices[k++],a=o.vertices[k++],b=o.vertices[k++],t=o.vertices[k++];
           ws.push(j,a*t,b*t,t)
         }
       }else{
         const r=(o.rotation||0)*rad,dx=(u-.5)*o.width*(o.scaleX??1),dy=(.5-v)*o.height*(o.scaleY??1);
         ws.push(boneIDs.get(s.bone),dx*Math.cos(r)-dy*Math.sin(r)+(o.x||0),dy*Math.cos(r)+dx*Math.sin(r)+(o.y||0),1)
       }
       points.push(ws);uvs.push((x+w*u)/2048,(y+h*v)/2048,page);color.push(...tint);count++
     }
     if(o.vertices&&k!==o.vertices.length)throw Error('weight count '+name);
     for(let j of o.triangles||[0,1,2,0,2,3])ids.push(i0+j);
     links.push({setup:s.attachment,channel,rgba,name,slot:s.name,start:i0,end:count,from,to:ids.length})
   }
 }
 links.forEach((l,i)=>l.order=i);
 const tintBuffer=new Float32Array(color),vertices=new Float32Array(count*3),indices=new Uint16Array(ids.length);
 function sample(t,wrap=true){
   if(wrap)t=((t%data.duration)+data.duration)%data.duration;
   pose(t);let n=0;for(let slot of data.slots)active[slot.name]=null;
   for(const piece of links){
     if((piece.channel ? piece.channel[key(piece.channel,t)]?.name : piece.setup)!==piece.name)continue;
     active[piece.slot]=piece.name;
     if(piece.rgba){
       const j=key(piece.rgba,t),a=piece.rgba[j],b=piece.rgba[j+1]||a,u=a===b?0:(t-a.time)/(b.time-a.time);
       for(let i=piece.start;i<piece.end;i++)for(let k=0;k<4;k++)tintBuffer[4*i+k]=a.values[k]+u*(b.values[k]-a.values[k])
     }
     for(let i=piece.start;i<piece.end;i++){
       const a=points[i];let x=0,y=0;
       for(let j=0;j<a.length;j+=4){
         const m=poses[a[j]],u=a[j+1],v=a[j+2],s=a[j+3];
         x+=m[0]*u+m[2]*v+m[4]*s;y+=m[1]*u+m[3]*v+m[5]*s
       }
       vertices[3*i]=x;vertices[3*i+1]=y
     }
     for(let j=piece.from;j<piece.to;j++)indices[n++]=ids[j]
   }
   return n
 }
 return {vertices,uvs,color:tintBuffer,active,ids,indices,sample,poses,boneIDs,links,skinCount,count}
}

const leading=new Map(),need=(x,t)=>{if(!x)throw Error(t)};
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

// B2 view registration in Spine parent space. The right and left hands never
// receive a shared cross-fade. Body images are not decoded from the comparison.
function buildAttack(model,source){
 const [w,h,x0,y0]=model.display;
 const skeleton=actorRig({bones:source.bones,slots:[],clip:source.clip,duration:4});
 const units=source.fps, start=0;
 const nearInt=z=>Math.abs(z-Math.round(z))<1e-7?Math.round(z):z;
 const wrap=f=>((f%model.frames)+model.frames)%model.frames;
 const point=(m,p)=>[nearInt(m[0]*p[0]+m[2]*p[1]+m[4]+571),nearInt(769-m[1]*p[0]-m[3]*p[1]-m[5])];
 const time=f=>wrap(f)/units;
 const local=(f,k)=>{const a=source.clip.slots[k].attachment;for(let j=a.length-1;j>=0;j--)if(a[j].time<=time(f)+1e-6)return a[j].name;return null};
 const dmg=Object.fromEntries(source.clip.events.map(z=>[Math.round(z.time*units),z.int]));
 const cue=f=>{
   f=wrap(Math.floor(f));const a=local(f,'blade_A'),b=local(f,'blade_B');
   if(!a===!b)throw Error('blade count at '+f);
   return {f,channel:a?'A':'B',hit:dmg[f]||0,arc:local(f,'fire_arc'),sweep:local(f,'fire_sweep')}
 };
 const points=n=>{
   const v=model.views[n];
   skeleton.sample(n/units,false);
   const out={};
   for(const [k,[bone,x,y]] of Object.entries(v.local)){
     const ref=skeleton.poses[skeleton.boneIDs.get(bone)],p=point(ref,[x,y]);
     out[k]=p;
   }
   if(v.offsets)for(const [k,[x,y]] of Object.entries(v.offsets)){out[k][0]+=x;out[k][1]+=y}
   // Original film has no airborne leg. Each planted boot uses its measured
   // support track, allowing a lateral opening and a closing step.
   if(v.plant!==false)for(let id of ['ankleA','ankleB','toeA','toeB'])out[id]=v.plant[id].slice();
   out.grip=out['palm'+v.handed];
   return out
 };
 const keys=f=>model.production[wrap(Math.floor(f))].pose;
 const posed=n=>{
   const k=wrap(Math.floor(n)),p=points(keys(k)),δ=model.production[k].offsets;
   if(δ)for(const [key,d] of Object.entries(δ))p[key]=p[key].map((v,i)=>v+d[i]);
   return p
 };
 const pose=f=>{
    f=wrap(f);
    const e=cue(f),v=keys(f),next=keys(f+1),now=model.views[v];
    if(now.handed!==e.channel)throw Error('Wrong hand: '+f);
    const b=posed(f);
    const t=f%1;
    if(t>0&&(v!==next||model.production[Math.floor(f)].offsets||model.production[wrap(Math.floor(f)+1)].offsets)&&now.handed===model.views[next].handed){
      const end=posed(f+1);
      const interpol=(p,q,s)=>p.map((z,i)=>z+(q[i]-z)*s);
      const x=b.grip,y=end.grip;
      const marked={};
      for(const id of ['pommel','hilt','tip']){
         const a=b[id],c=end[id],ra=Math.atan2(a[1]-x[1],a[0]-x[0]),delta=Math.atan2(c[1]-y[1],c[0]-y[0])-ra;
         const rot=ra+Math.atan2(Math.sin(delta),Math.cos(delta))*t;
         const length=(1-t)*Math.hypot(a[0]-x[0],a[1]-x[1])+t*Math.hypot(c[0]-y[0],c[1]-y[1]);
         marked[id]=[Math.cos(rot)*length,Math.sin(rot)*length]
      }
      for(let k of Object.keys(b))b[k]=interpol(b[k],end[k],t);
      for(let [k,q] of Object.entries(marked))b[k]=[q[0]+b.grip[0],q[1]+b.grip[1]];
    }
    // Original event slots are sampled even during repeated donor exposures.
    const tile=t>=.5&&now.handed===model.views[next].handed?model.views[next]:now;
    const layers=tile.pieces.map(l=>({...l,B:tile.points,M:matrix({...l,B:tile.points},b)}));
    if(tile.f===94){
       // Lock the whole root section of the moving curl to its parent.
       const l=layers.find(t=>t.id==='tailTip'),a=l.B.strand,r=l.B.curl;
       const c=(b.curl[0]-b.strand[0]-(r[0]-a[0]))/(r[1]-a[1]);
       const d=(b.curl[1]-b.strand[1])/(r[1]-a[1]);
       l.M=[1,0,c,d,b.strand[0]-a[0]-c*a[1],b.strand[1]-d*a[1]]
    }
    return {f,view:tile,b,e,layers}
 };
 const handIds=/^(blade_|handle_|guard_|edge_|trace)/;
 function layer(g,im,l){
   g.save();g.transform(...l.M);
   for(let [x,y,ww,hh,u,v] of l.rects)g.drawImage(im,x,y,ww,hh,u,v,ww,hh);
   g.restore()
 }
 function lightKey(z){
   const {e,b}=z,name=e.arc||e.sweep;
   if(!name)return null;
   const plate=source.attachments[name],v=source.events[e.f].slots[e.arc?'fire_arc':'fire_sweep'];
   let x=571+plate.x-plate.width*.5,y=769-plate.y-plate.height*.5;
   const {path:id}=plate;
   // Register the existing effect by the extremity of its core. Preserve the
   // original frame alpha, texture and the two different arcs of the low sweep.
   let rim=({arc_cut:[630,705],arc_fade:[388,566],sweep_right:[1150,62],sweep_end:[700,65],
      sweep_left:[55,83],reverse_glow:[793,89]})[id];
   if(id==='arc_start')rim=[707,352];
   if(rim){
     let u=id==='arc_start'&&e.f===45?.70:1;
     x=b.grip[0]+(b.tip[0]-b.grip[0])*u-rim[0];
     y=b.grip[1]+(b.tip[1]-b.grip[1])*u-rim[1];
     if(id==='sweep_left')y-=1;
     if(id==='arc_start'&&e.f===22){x+=6;y-=3}
     if(id==='arc_fleck'){x+=8;y+=4}
   }else{
     x+=b.grip[0]-z.view.points.grip[0];y+=b.grip[1]-z.view.points.grip[1]
   }
   return {id,name,x,y,w:plate.width,h:plate.height,opacity:v.alpha};
 }
 const original=(g,lights,l)=>{
   if(!l)return;g.save();g.globalAlpha=l.opacity;g.drawImage(lights[l.id],l.x,l.y,l.w,l.h);g.restore()
 };
 function draw(g,im,z,lights,options={}){
    g.save();g.translate(x0,y0);g.imageSmoothingQuality='high';
    const {e}=z,k=lightKey(z),vfx=options.vfx||'rig';
    const impact=k&&vfx==='rig'&&!options.excludeWeapon;
    for(let l of z.layers){
       if(options.solo&&!options.solo.includes(l.id)||options.excludeWeapon&&handIds.test(l.id))continue;
       if(l.id==='trace'&&impact&&(e.arc||e.f>=70))continue;
       if(l.id==='edge_'+e.channel&&impact&&e.arc&&['arc_cut','arc_start'].includes(k.id)){
         g.save();g.globalAlpha=.72;layer(g,im,l);g.restore();continue
       }
       layer(g,im,l)
    }
    if(impact&&!options.solo)original(g,lights,k);
    g.restore()
 }
 return {pose,keys,points,draw,layer,cue,wrap,lightKey,w,h,x0,y0}
}

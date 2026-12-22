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

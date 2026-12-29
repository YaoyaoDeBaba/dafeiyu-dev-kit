// Tiny standalone Canvas player. The offline desk and exported packs use
// the same sampler. The optional legacy reference is supplied by the desk.
function createTakePlayer(data, images) {
  const {take:t}=data, first=t.rows[0].f;
  const add=([x,y],[u,v])=>[x+u,y+v], sub=([x,y],[u,v])=>[x-u,y-v];
  const times=([x,y],s)=>[x*s,y*s];
  const mid=(a,b)=>times(add(a,b),.5);
  const actors=new Map();
  function body(skin,e){
    if(!actors.has(skin)){
      const sheets=Object.fromEntries(Object.entries(skin.parts.views).map(([id,v])=>[id,images[v.image]]));
      actors.set(skin,createKeyActor({x0:0,y0:0},skin.parts,sheets));
    }
    const actor=actors.get(skin),p=e.points;
    const pose={f:e.f,e:{channel:e.hand},b:{hilt:p.grip,pommel:p.grip,...p}};
    const r=actor.resolve(pose);
    return {actor,r,points:{...r.joints,grip:r.grip},slots:skin.slots,pose};
  }
  function sample(sheet,tick,dense=false){
    let time=0;
    for (let i=0;i<sheet.length;i++){
      const {f,ticks}=sheet[i];
      if(tick>=time&&tick<time+ticks){
        // A focus range may end before the full exposure sheet. Never
        // stretch the last cell of the preview over the remaining attack.
        const end=sheet[i+1]?.f??t.sheet.find(q=>q.f>f)?.f??t.rows.at(-1).f+1;
        const source=dense?f+Math.floor((tick-time)*(end-f)/ticks):f;
        return {row:t.rows[source-first],start:time,entry:i,at:tick===time};
      }
      time+=ticks;
    }
    throw Error('tick out of range');
  }
  function events(sheet){
    let tick=0;
    return sheet.flatMap(({f,ticks})=>{
      const e=t.rows[f-first],old=t.rows[f-first-1];
      const hit=(e.hits||[]).map(id=>({tick,f,type:'hit',id}));
      if(old&&old.hand!==e.hand)hit.push({tick,f,type:'hand',id:e.hand});
      if(old&&old.contact!==e.contact)hit.push({tick,f,type:'contact',id:e.contact});
      tick+=ticks;return hit;
    });
  }
  function resolve(skin,e){
    const link=skin.track[e.f-first];
    if(!link)return {points:e.points,slots:skin.slots};
    const item=skin.items[link.id],s=item.scale,P=item.pins;
    const anchor=p=>item.align==='feet'?mid(p.soleA,p.soleB):item.align==='belt'?p.belt:[0,0];
    const offset=add(sub(anchor(e.points),times(anchor(P),s)),item.offset);
    const points=Object.fromEntries(Object.entries(P).map(([k,v])=>[k,add(offset,times(v,s))]));
    if(points['grip'+e.hand]&&e.points.grip){
      points.grip=points['grip'+e.hand];
      for(const k of ['tip','hilt','pommel'])if(e.points[k])points[k]=add(points.grip,sub(e.points[k],e.points.grip));
    }
    return {link,item,offset,points:{...e.points,...points},slots:skin.slots};
  }
  // Cache only the small regions used by a local expression, never a
  // rasterized pose. Keep the actor's rigid part transform and layer order.
  const patches=new WeakMap();
  function patch(ctx,layer,f){
    const n=layer.frames[f];
    if(n==null)return;
    if(!patches.has(layer))patches.set(layer,new Map());
    const cache=patches.get(layer);
    if(!cache.has(n)){
      const [w,h]=layer.cell,col=n%layer.grid[0],row=Math.floor(n/layer.grid[0]);
      const list=layer.regions.map(({source:[x,y,u,v],target})=>{
        const tile=ctx.canvas.ownerDocument?.createElement('canvas')??
          (typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(u,v):new ctx.canvas.constructor(u,v));
        tile.width=u;tile.height=v;
        const g=tile.getContext('2d'),a=layer.feather;
        g.drawImage(images[layer.image],x+col*w,y+row*h,u,v,0,0,u,v);
        if(a>0)for(const p of [[u,0],[0,v]]){
          const fade=g.createLinearGradient(0,0,...p);
          fade.addColorStop(0,'transparent');fade.addColorStop(a,'black');
          fade.addColorStop(1-a,'black');fade.addColorStop(1,'transparent');
          g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,u,v);
        }
        return {tile,target};
      });
      if(cache.size>=16)cache.delete(cache.keys().next().value);
      cache.set(n,list);
    }
    for(const {tile,target} of cache.get(n))ctx.drawImage(tile,...target);
  }
  function draw(ctx,skin,e,armed=true,parts=false){
    const z=parts?body(skin,e):resolve(skin,e),p=z.points;
    function slot(v){
      if(!armed&&v.from==='grip')return;
      if(v.fallback&&skin.borrowSword)return;
      ctx.save();ctx.translate(...p[v.from]);
      if(v.radius){
        ctx.beginPath();ctx.rect(-16384,-16384,32768,32768);ctx.moveTo(v.radius,0);
        ctx.arc(0,0,v.radius,0,2*Math.PI);ctx.clip('evenodd');
      }
      let s=v.scale,axis=0;
      if(v.to){
        const a=sub(p[v.to],p[v.from]),b=sub(v.end,v.pin);
        axis=Math.atan2(b[1],b[0]);
        ctx.rotate(Math.atan2(a[1],a[0]));s*=Math.hypot(...a)/Math.hypot(...b);
      }
      ctx.scale(s,Math.max(s,v.minimumWidth||0));ctx.rotate(-axis);
      ctx.drawImage(images[v.image],-v.pin[0],-v.pin[1]);ctx.restore();
    }
    for(const v of z.slots)if(v.behind)slot(v);
    if(parts)for(const layer of z.r.pieces){
      z.actor.paint(ctx,z.r,layer,e.f,true);
      for(const a of skin.items[z.r.a.view].overlays??[])if(a.part===layer.id){
        ctx.save();ctx.transform(...layer.m);patch(ctx,a,e.f);ctx.restore();
      }
    }
    if(z.item){
      ctx.save();ctx.translate(...z.offset);ctx.scale(z.item.scale,z.item.scale);
      const {rect,image}=z.item;
      if(rect)ctx.drawImage(images[image],...rect,0,0,rect[2],rect[3]);
      else ctx.drawImage(images[image],0,0);
      for(const a of z.item.overlays??[])patch(ctx,a,e.f);
      ctx.restore();
    }
    for(const v of z.slots)if(!v.behind)slot(v);
    return z;
  }
  return {sample,events,resolve,body,draw};
}
if(typeof module!=='undefined')module.exports={createTakePlayer};

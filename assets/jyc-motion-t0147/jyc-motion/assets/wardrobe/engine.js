// Adapter for T-0137-E. Character motion is sampled once, both panes use the same pose.
// Never use a movie, composite or comparison frame to draw the character.
function wardrobeEngine(bundle) {
  const {model,images,light,plates}=bundle,rig=model.rig,base=buildAttack(rig,model.source);
  const keyOf=f=>base.keys(f);
  const cache=new Map(),lights={},sheets={},material=model.skin;
  const originalDecode=async url=>{
      if(typeof createImageBitmap==='function'){
        try{
           const i=url.indexOf(','),raw=atob(url.substring(i+1)),buf=new Uint8Array(raw.length);
           for(let k=0;k<buf.length;k++)buf[k]=raw.charCodeAt(k);
           return await createImageBitmap(new Blob([buf],{type:url.substring(5,url.indexOf(';'))}),{premultiplyAlpha:'premultiply'})
        }catch{}
      }
      const img=new Image();img.src=url;await img.decode();return img
   };
   const decode=async url=>{
    if(material?.schema==='jyc/key-pose-1'||url.startsWith('data:image/webp;'))return readStraight(url);
    const im=new Image();im.src=url;await im.decode();return im;
  };
  const donors={};
  async function donor(k){
    donors[k]=rig.views[k].predict?await restorePage(rig,k,key=>originalDecode(images[key])):await originalDecode(images[k]);
  }
  const ready=Promise.all([...Array.from(new Set(Object.values(material?.poses||{}).flatMap(x=>[x.freeHand,x.bladeFrom]).filter(Number.isInteger)),donor),...[light,plates].flatMap((list,i)=>Object.entries(list).map(async ([k,url])=>{
    const group=i?sheets:lights;
    group[k]=!i?await originalDecode(url):material.views[k].predict?await restoreSlots(material,k,q=>decode(plates[q])):await decode(url);
  }))]);
  const load=async key=>{
    await ready;
    const page=rig.views[key].predict?await restorePage(rig,key,k=>originalDecode(images[k])):await originalDecode(images[key]);
    return page;
  };
  function page(key){
    if(!cache.has(key))cache.set(key,load(key));
    const result=cache.get(key);
    cache.delete(key);cache.set(key,result);
    if(cache.size>6)cache.delete(cache.keys().next().value);
    return result;
  }
  const pose=f=>{
    const z=base.pose(f+(model.first||0));
    z.key=z.view.f;
    return z;
  };
  const legacy=material?createSkin(base,material,sheets,donors):null;
  const cloth=material?.schema==='jyc/key-pose-1'?createKeyActor(base,material,sheets,legacy,donors):legacy;
  const state={use:!!cloth,fx:true,originalArc:false};
  function draw(ctx,img,z,options={}){
    const vfx=state.originalArc?'film':'rig';
    if(cloth&&(options.skin??state.use))cloth.draw(ctx,img,z,lights,{vfx,fx:state.fx,...options});
    else base.draw(ctx,img,z,lights,{...options,vfx});
    if(options.bones){if(cloth?.overlay&&(options.skin??state.use))cloth.overlay(ctx,z);else overlay(ctx,z)}
  }
  function shadow(ctx,z,skin=state.use){
    ctx.save();
    const custom=cloth?.overlay&&skin;
    if(!custom)ctx.translate(base.x0,base.y0);
    const feet=custom?cloth.resolve(z).a.feet.map(([x,y],i)=>[x,y-2,i?67:51]):['A','B'].map(s=>{const h=z.b['heel'+s],t=z.b['toe'+s];return [(h[0]+t[0])/2,Math.max(h[1],t[1])+4,Math.abs(h[0]-t[0])]});
    function ellipse(x,y,w,h,a){
      ctx.save();ctx.translate(x,y);ctx.scale(w,h);
      const grad=ctx.createRadialGradient(0,0,0,0,0,1);grad.addColorStop(0,'rgba(41,25,25,'+a+')');grad.addColorStop(1,'rgba(41,25,25,0)');
      ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    const [a,b]=feet;ellipse((a[0]+b[0])/2,(a[1]+b[1])/2,290,23,.23);
    for(const [x,y,w] of feet)ellipse(x,y,Math.max(56,w*1.18),10,.64);
    ctx.restore();
  }
  return {base,page,pose,draw,shadow,state,cache,sheets,cloth,lights,ready,keyOf};
}
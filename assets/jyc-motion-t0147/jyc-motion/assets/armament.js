// Optional equipment layer for jyc/2. All textures are external to the body atlases.
// Coordinate convention matches actorEngine. Event slots are read in frame time, not wall time.
function equipmentRig(model,urls) {
  const {order,tracks}=model.equipment,images={};
  let weapon='halberd',light=true;
  // The jacket and front bracer shadow the rear shaft. Preserve the original
  // alpha silhouette (including the teal knot). Prepare three lighting
  // variants once, outside the frame loop. Never darken the skin or blade.
  const litPole={};
  function shade(name,f,t){
    const img=images.ji,c=document.createElement('canvas');
    c.width=img.width;c.height=img.height;
    // Keep the three shade textures on the same readback path as the
    // reference renderer. A GPU-backed source canvas can silently migrate
    // a CPU target the first time a pole follows an unarmed or sword pose.
    const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(img,0,0);g.globalCompositeOperation='source-atop';
    const pivot=52+2078*(1-f),ramp=g.createLinearGradient(pivot-25,0,27,0);
    for(const [x,a] of t)ramp.addColorStop(x,'rgba(22,8,15,'+a+')');
    g.fillStyle=ramp;g.fillRect(0,0,pivot-23,c.height);litPole[name]=c;
  }
  const ready=Promise.all(Object.entries(model.equipment.files).map(async([key,file])=>{
    const im=images[key]=new Image();im.src=urls[key]||file;await im.decode()
  })).then(()=>{
    shade('reverse',.455,[[0,0],[.075,.18],[.19,.58],[.305,.86],[.68,.89],[.84,.31],[.92,0],[1,0]]);
    shade('brace',.455,[[0,.04],[.043,.16],[.16,.68],[.265,.54],[.425,.06],[.56,0],[1,0]]);
    shade('rest',.397,[[0,0],[.06,.45],[.2,.67],[.49,.50],[.65,.08],[.75,0],[1,0]]);
  });
  function choose(name){if(!order.includes(name))throw Error('Unknown weapon: '+name);weapon=name}
  function at(z,opt={}){
    const id=opt.weapon??weapon;
    if(!order.includes(id))throw Error('Unknown weapon: '+id);
    const g=z.b['palm'+z.hand],u=z.b['axis'+z.hand],tr=tracks[z.f];
    const th=Math.atan2(u[1]-g[1],u[0]-g[0]),L=tr.lengths[id]||0;
    const tip=[g[0]+Math.cos(th)*L,g[1]+Math.sin(th)*L];
    const back=id==='halberd'?tr.rear:id==='sword'?75*Math.sqrt(L/380):0;
    const butt=[g[0]-Math.cos(th)*back,g[1]-Math.sin(th)*back];
    const fx=id!=='bare'&&(opt.light??light)?tr.light:null;
    return {id,tr,g,tip,butt,th,L,fx,hand:z.hand,hit:model.timeline[z.f].hit};
  }
  function paint(ctx,item,part){
    const {id,tr,g,tip,th,L,fx}=item;
    if(id==='bare')return;
    ctx.save();ctx.imageSmoothingQuality='high';
    if(part==='fx'){
      if(fx){
        const x=fx.x+tip[0]-fx.oldTip[0],y=fx.y+tip[1]-fx.oldTip[1];
        ctx.globalAlpha=fx.opacity;
        const extra=Math.atan2(Math.sin(th-tr.theta),Math.cos(th-tr.theta));
        if(Math.abs(extra)>.000001){ctx.translate(...tip);ctx.rotate(extra);ctx.translate(-tip[0],-tip[1])}
        if(fx.pin){
          ctx.translate(...tip);ctx.rotate(fx.rotate);
          ctx.drawImage(images[fx.id],-fx.pin[0],-fx.pin[1],fx.w,fx.h)
        }else ctx.drawImage(images[fx.id],x,y,fx.w,fx.h);
      }
    }else{
      ctx.translate(...g);ctx.rotate(th);
      const head=part==='front',tail=part==='rear';
      if(id==='sword'){
        const reach=Math.hypot(item.butt[0]-g[0],item.butt[1]-g[1]);
        // Compress the blade in perspective while keeping the hilt in the palm.
        // The guard must never pass through the fingers, even on the shortest view.
        const sy=.79+.17*L/380,shoulder=25;
        const h=.80;
        if(tail)ctx.drawImage(images[tr.blade],0,0,75,170,-reach,-86*h,reach,170*h);
        if(head){
          ctx.drawImage(images[tr.blade],74,0,23,170,-1,-86*h,shoulder+1,170*h);
          ctx.drawImage(images[tr.blade],96,0,359,170,shoulder-1,-86*sy,L-shoulder+1,170*sy);
        }
      }else if(head||tail){
        // Each half has its own projection. Both halves meet under the thumb.
        // Projecting the same factor down the whole shaft exposed the hidden
        // ferrule beyond the opposite arm at F68.
        const span=2078,pivot=52+span*(1-tr.ratio);
        const sx=head?L/(2130-pivot):tr.rear/(pivot-52);
        const sy=.43*Math.max(.80,Math.min(1.03,Math.sqrt(L/((2130-pivot)*.43))));
        const u=25,v=2155;
        const x0=tail?u:pivot-1,x1=head?v:pivot;
        const metal=tail&&litPole[tr.depth]||images.ji;
        ctx.drawImage(metal,x0-u,0,x1-x0,379,(x0-pivot)*sx,-201*sy,(x1-x0)*sx,379*sy);
        function ribbon(key,x,ax,ay){
          ctx.save();ctx.translate((x-pivot)*sx,13*sy);
          ctx.rotate(tr[key]-th);
          ctx.scale(sy,sy);ctx.drawImage(images[key],-ax,-ay);ctx.restore();
        }
        if(tail)ribbon('knot',321,271,27);
        if(head)ribbon('silk',1586,178,31);
      }
    }
    ctx.restore();
  }
  function fingers(ctx,img,z,item,q,part) {
    const contact=z.view.grasp;
    if(item.id==='bare'||!contact)return;
    const [x,y,w,h]=contact.cells[item.id][part],g=z.view.points['palm'+z.hand];
    ctx.save();
    ctx.transform(...q.M);
    ctx.drawImage(img,x,y,w,h,g[0]+contact.offset[0],g[1]+contact.offset[1],w,h);
    ctx.restore();
  }
  function axes(ctx,it){
    if(it.id==='bare')return;
    ctx.save();ctx.lineCap='round';ctx.lineWidth=6;ctx.strokeStyle='#0c2033';ctx.beginPath();ctx.moveTo(...it.butt);ctx.lineTo(...it.tip);ctx.stroke();
    ctx.strokeStyle='#ffbc60';ctx.lineWidth=2;ctx.stroke();
    for(const p of [it.butt,it.g,it.tip]){ctx.fillStyle='#ffe6a1';ctx.beginPath();ctx.arc(...p,5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#282e39';ctx.stroke()}
    ctx.restore()
  }
  return {at,choose,ready,paint,fingers,axes,get weapon(){return weapon},get light(){return light},set light(v){light=!!v}};
}
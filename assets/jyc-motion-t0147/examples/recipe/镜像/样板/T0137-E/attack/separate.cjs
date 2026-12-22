// Partition the visible pixels and add underlap on the interior of neighbouring
// articulated pieces only. Source belongs to one part at the outer silhouette.
const {W,H,N}=require('./source.cjs'),blueprint=require('./slots.cjs');
const {overhang}=require('./matte.cjs');
function separate(view,{rgba,flame}){
 const {points:b,f,handed:c,side,dropped}=view;
 const {layers,links,order}=blueprint(view),map=Object.fromEntries(order.map((n,i)=>[n,i+1]));
 const owner=new Uint8Array(N),cost=new Float32Array(N).fill(1e4),visible=[];
 const [gx,gy]=b.grip,[tx,ty]=b.tip,L=Math.hypot(tx-gx,ty-gy),ux=(tx-gx)/L,uy=(ty-gy)/L;
 const [bx,by]=b.belt,[jx,jy]=b.chin,[ex,ey]=b.ear;
 const effect={blade:map['blade_'+c],rim:map['edge_'+c],guard:map['guard_'+c],pommel:map['handle_'+c],trace:map.trace};
 const narrow=[10,12,13,34,36,37,58,68,69].includes(f);
 const special=(f>=22&&f<=29)||(f>=45&&f<=53);
 const extra=new Map();
 for(let i=0;i<N;i++)if(rgba[4*i+3])visible.push(i);
 for(let n of order){
  let {r,bias,from,to}=layers[n],a=b[from],z=b[to],dx=z[0]-a[0],dy=z[1]-a[1],dd=dx*dx+dy*dy||1;
  if([effect.blade,effect.rim,effect.guard,effect.pommel,effect.trace].includes(map[n]))continue;
  const id=map[n],pad=Math.ceil(r*2.1),
    l=Math.max(0,Math.floor(Math.min(a[0],z[0])-pad)),t=Math.max(0,Math.floor(Math.min(a[1],z[1])-pad)),
    h=Math.min(W,Math.ceil(Math.max(a[0],z[0])+pad)),d=Math.min(H,Math.ceil(Math.max(a[1],z[1])+pad));
  const hair=n.startsWith('tail'),head=n==='head',coat=n==='lining'||n==='rearCoat',sash=n==='apron',
   flesh=n.startsWith('thigh'),boot=n.startsWith('boot'),metal=n.startsWith('shin'),arm=n.startsWith('upper')||n.startsWith('bracer')||n.startsWith('pauldron')||n.startsWith('hand'),
   hand=n.startsWith('hand'),cuff=n.startsWith('bracer'),guard=n.startsWith('pauldron');
  for(let y=t;y<d;y++)for(let x=l,i=y*W+l;x<h;x++,i++){
   const alpha=rgba[i*4+3];if(!alpha)continue;
   let u=x-a[0],v=y-a[1],q=Math.max(0,Math.min(1,(u*dx+v*dy)/dd)),du=u-q*dx,dv=v-q*dy,dist=Math.sqrt(du*du+dv*dv),m=dist/r+bias;
   if(head){
    const xx=(x-ex-81)/112,yy=(y-ey+43)/110;
    m=Math.sqrt(xx*xx+yy*yy)-.82;
    if(y>jy+2||y>jy-7&&x<jx-18)m+=2;
    if(x<ex-16&&y>ey+7)m+=1;
    if(y<jy-7&&y>ey-40&&x>ex+3&&x<ex+141)m-=.7;
   }
   if(hair){
    if(y>by+23&&x>bx-130)m+=1;
    if(x<ex-55&&y<by+34)m-=.65;
    if(y<ey-52&&x<ex+9)m-=.28;
    if(n==='tailTip'&&y>by-11&&x<bx-115)m-=.38;
   }
   if(n==='hairpin'&&y>b.tie[1]+11)m=10;
   if(n==='collar'&&y<jy-6)m+=.97;
   if((n==='yoke'||n==='torso')&&y<jy-9)m+=.68;
   if(n==='belt'){
     m=(Math.abs(y-by+(side?-.18:.015)*(x-bx))/18)**1.5+Math.abs(x-bx)/95-.63;
     if(Math.abs(x-bx)>60)m+=1
   }
   if(n==='hip'&&y>by+60)m+=1;
   if(arm){
     const c2=n.slice(-1);
     if(dropped&&c2==='B'&&(x>bx-29||y>by+5))m+=2.5;
     if(guard&&(y>b['shoulder'+c2][1]+35||y<b['shoulder'+c2][1]-33))m+=.65;
     if(guard&&dist<26)m-=.16;
     if(cuff&&dist<17)m-=.39;
     if(hand&&dist<20)m-=.65;
     if(c2==='A'&&f>=10&&f<=45&&x<jx-17&&dist<21)m-=.25;
     if(!hand&&dist>38)m+=1.8;
     if(hand&&dist>24)m+=1.5;
     if(c2==='A'&&n==='upperA'&&dist<27&&q>.6)m-=.21;
   }
   if(boot){
     if(y>=a[1]-7)m-=.34;
     if(y<a[1]-20)m+=1;
   }
   if(coat){if(y>by+32&&x<bx-117)m-=.35;if(y>713)m+=1.25}
   if(flesh&&y<a[1]+7)m+=.85;
   if(metal&&dist<25)m-=.2;
   if(sash){
     if(y<by+16)m+=1;
     if(y>by+59&&dist<29)m-=.34;
     if(y>b.flap[1]+23)m+=1.5;
   }
   if(m<cost[i]){owner[i]=id;cost[i]=m}
  }
 }
 for(const i of visible){
   const x=i%W,y=i/W|0,k=4*i,r=rgba[k],g=rgba[k+1],v=rgba[k+2],
      along=(x-gx)*ux+(y-gy)*uy,across=Math.abs((x-gx)*uy-(y-gy)*ux),red=r>g+40&&r>v+46,
      hot=flame[i]&&(r>g+31||r>167),outside=cost[i]>.95;
   let who=owner[i];
   // Separate the painted wake from the hot edge. The red ribbon passes behind
   // the head in the overhead cuts. Do not key out its crown or the hair strands.
   let outer=false;
   if(f===22)outer=(y<110+Math.max(0,x-519)*.32||x>705&&y<431||x>770);
   else if(f===45)outer=y<111+Math.max(0,x-522)*.47+Math.max(0,x-618)*.47||x>677&&y<340;
   else outer=x>754||y<106||x>593&&y<163;
   const farArc=special&&outer&&(flame[i]||r>g+20||r>182)&&r>72;
   // The low R6 arc replaces the film's wake. Reflected light on the
   // far leg, knee plate and hip is still opaque flesh/metal in both modes.
   const leg=f>=70&&f<=77&&x>=b.hipB[0]-41&&x<=b.kneeB[0]+37&&y>b.hipB[1]-32&&y<722;
   const frontSweep=(f===58&&x>=216&&y>457&&Math.abs(y-((x-240)*.089+493))<31)||(f===69&&x>34&&Math.abs(y-(548+(x-570)*(-.009)))<32);
   if(leg&&(x<649||y>b.hipB[1]-26+(x-b.hipB[0])*.54)){
      if(!who||who===effect.trace)who=y>b.kneeB[1]?map.shinB:map.thighB;
   }
   else if(farArc&&across>22){
     const shallow=f===45?12:f===22?11:0;
     const turbulence=8*Math.sin(.093*along+.035*across)+8*Math.cos(.185*along+.086*across)+2*Math.sin(.39*along);
     const v=(across-31-shallow-turbulence)/(38+shallow);
     if(v>=1)who=effect.trace;
     else if(v<=0)who=effect.rim;
     else{
       who=effect.trace;extra.set(i,1-v*v*(3-2*v));
     }
   }
   else if(frontSweep&&(hot||outside||r>175&&v<142))who=effect.trace;
   else if(f>=70&&f<=77&&y>502&&x>636&&(outside||hot)&&across>37)who=effect.trace;
   else if(along>15&&along<L+38&&across<68&&
     (outside||across<(narrow?13:21)||red||hot||!who||r>220&&g>110&&v>85)){
      if(along<83&&across<48&&!narrow&&(across<32||r<191))who=effect.guard;
      else if(across<(narrow?13:22)||along<76&&across<29)who=effect.blade;
      else who=effect.rim
   }else if(along<-10&&along>-75&&across<14&&(r>g*1.15||outside||across<9))who=effect.pommel;
   else if(outside&&flame[i]&&(along>0||special||frontSweep)&&!special)who=across<63?effect.rim:effect.trace;
   else if(!who)who=y>by+55?(x<bx?map.rearCoat:map.lining):map.tailTip;
   if(Math.abs(x-gx)**2+Math.abs(y-gy)**2<11**2)who=map['hand'+c];
   if((x-b.hilt[0])**2+(y-b.hilt[1])**2<8**2&&(!frontSweep||r<215))who=effect.guard;
   // Join the two visible lengths of the last free lock on a horizontal
   // section. Its distal end continues to swing during the held return pose.
   if(f===94){
     // Free ends curl towards the coat. Below y=550 the border follows the
     // negative space all the way down, keeping both ends on the distal bone.
     let right=y<551?464:465-.65*(y-565);
     if(y>=b.strand[1]&&y<612&&x<right)who=map.tailTip;
     else if(who===map.tailTip)who=map.tailMid;
   }
   owner[i]=who
 }
 const pieces=Array.from({length:order.length+1},()=>({x0:W,y0:H,x1:0,y1:0,ids:[]}));
 function include(id,i){
   const x=i%W,y=i/W|0,p=pieces[id];p.x0=Math.min(x,p.x0);p.y0=Math.min(y,p.y0);
   p.x1=Math.max(x,p.x1);p.y1=Math.max(y,p.y1);p.ids.push(i)
 }
 for(let i of visible)include(owner[i],i);
 for(let i of extra.keys())include(effect.rim,i);
 const under=new Map();
 // Genuine shared joint area rather than an edge ending at a pivot. Never duplicate
 // the silhouette alpha. Hidden sockets retain a small interior margin for posing.
 for(let [key,left,right] of links){
   let [cx,cy]=b[key],r=key==='sway'||key==='strand'?7:key.startsWith('palm')||key==='hilt'?6:10;
   for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){
     const i=y*W+x;if(rgba[4*i+3]!==255||(x-cx)**2+(y-cy)**2>r*r)continue;
     for(let id of [map[left],map[right]])if(owner[i]!==id)include(id,i)
   }
 }
 const cap=overhang(view,rgba);
 for(let [x,y,r,g,d,a,fringe] of cap){
    const id=fringe?effect.rim:effect.blade,p=pieces[id];
    p.x0=Math.min(p.x0,x);p.y0=Math.min(p.y0,y);p.x1=Math.max(p.x1,x);p.y1=Math.max(p.y1,y);
    if(!under.has(id))under.set(id,[]);under.get(id).push([x,y,r,g,d,a]);
 }
 const tiles=[];
 for(const name of order){
   let id=map[name],{x0:x,y0:y,x1,y1,ids}=pieces[id],width=x1-x+1,height=y1-y+1;
   if(!ids.length&&!under.has(id))continue;
   const data=Buffer.alloc(width*height*4);
   for(let i of ids){
     const j=4*((i/W|0)-y)*width+4*(i%W-x);
     let alpha=rgba[4*i+3];
     if(extra.has(i)){
        let a=Math.round(alpha*extra.get(i));
        if(id===effect.rim)alpha=a;
        if(id===effect.trace)alpha=a===255?0:Math.min(255,Math.round((alpha-a)*255/(255-a)));
     }
     data.writeUInt32LE((rgba[4*i]|rgba[4*i+1]<<8|rgba[4*i+2]<<16|alpha<<24)>>>0,j);
   }
   if(under.has(id))for(let [xx,yy,r,g,d,a]of under.get(id))data.set([r,g,d,a],((yy-y)*width+xx-x)*4);
   tiles.push({...layers[name],x,y,width,height,data,count:ids.length});
 }
 return {tiles,links,owner};
}
module.exports=separate;

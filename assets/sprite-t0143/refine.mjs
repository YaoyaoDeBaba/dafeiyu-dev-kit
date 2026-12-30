// Optional recovery on source pixels. Never alter the pinned keyer or its cached images.
import {ensure,byte,clamp} from './lib/base.mjs';
import {alpha,bounds,edgeContact,smooth} from './lib/masks.mjs';

const modes=['silver','material','sole'];
function fields(v,names){
  ensure(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>names.includes(k)),'Invalid refine fields','REFINE');
}
const index=n=>Number.isSafeInteger(n)&&n>=0&&n<1600;
function box(b){
  ensure(Array.isArray(b)&&b.length===4&&b.every((v,i)=>Number.isSafeInteger(v)&&v>=(i<2?0:1)),'Expected [x,y,width,height]','REFINE');
}
export function validateRefine(v){
  fields(v,[...modes,'diff','reuse']);
  const has=k=>Object.hasOwn(v,k);
  ensure(modes.some(has)||has('diff'),'No refinement requested','REFINE');
  if(has('diff'))ensure(Array.isArray(v.diff)&&v.diff.length>0&&v.diff.length<=24&&v.diff.every(index)&&
    new Set(v.diff).size===v.diff.length,'Choose 1–24 distinct difference frames','REFINE');
  if(has('reuse'))ensure(has('diff')&&typeof v.reuse==='string'&&v.reuse.trim()===v.reuse&&v.reuse,'Expected previous analysis directory','REFINE');
  for(const mode of modes)if(has(mode)){
    const zones=v[mode];
    ensure(Array.isArray(zones)&&zones.length&&zones.length<=128,'Expected 1–128 protection zones','REFINE');
    for(const z of zones){
      fields(z,['box','from','to','endBox','strength',...(mode==='material'?['color','tolerance']:[])]);
      box(z.box);
      if('from' in z||'to' in z)ensure(index(z.from)&&index(z.to)&&z.to>=z.from,'Invalid inclusive frame interval','REFINE');
      if('endBox' in z){box(z.endBox);ensure(z.to>z.from,'Moving box requires from < to','REFINE')}
      if('strength' in z)ensure(Number.isFinite(z.strength)&&z.strength>0&&z.strength<=1,'strength must be in (0,1]','REFINE');
      if(mode==='material'){
        ensure(Array.isArray(z.color)&&z.color.length===3&&z.color.every(c=>Number.isInteger(c)&&c>=0&&c<=255),'Expected source material RGB','REFINE');
        if('tolerance' in z)ensure(Number.isFinite(z.tolerance)&&z.tolerance>=1&&z.tolerance<=128,'Invalid color tolerance','REFINE');
      }
    }
  }
  return v;
}
export function checkWindow(v,part){
  const {width:w,height:h,index:start}=part[0],last=part.at(-1).index;
  const inside=i=>i>=start&&i<=last;
  ensure((v.diff??[]).every(inside),'Difference frame outside trim','REFINE');
  ensure((v.diff?.length??0)*w*h<=64000000,'Split large matte previews into smaller jobs','RESOURCE');
  for(const k of modes)for(const z of v[k]??[]){
    ensure(z.from===undefined||inside(z.from)&&inside(z.to),'Zone outside trim','REFINE');
    for(const [x,y,a,b] of [z.box,z.endBox].filter(Boolean))
      ensure(a<=w-x&&b<=h-y,'Zone outside source','REFINE');
  }
}
function zonesAt(cfg,i){
  const list=[];
  for(const mode of modes)for(const z of cfg[mode]??[]){
    if(i<z.from||i>z.to)continue;
    const t=z.endBox?(i-z.from)/(z.to-z.from):0;
    const [x,y,w,h]=z.box.map((v,j)=>z.endBox?Math.round(v+(z.endBox[j]-v)*t):v);
    list.push({mode,z,x,y,w,h});
  }
  return list;
}

// Two spatial scales of unobstructed green samples. Interpolate tile estimates
// rather than cutting the screen into visibly discontinuous blocks.
function localScreen({width:w,height:h,rgba:p},a,q){
  const step=12,W=Math.ceil(w/step)+1,H=Math.ceil(h/step)+1;
  const field=new Float32Array(W*H*3);
  for(let v=0;v<H;v++)for(let u=0;u<W;u++){
    const x=u*step,y=v*step,at=4*(Math.min(y,h-1)*w+Math.min(x,w-1));
    let n=0,r=0,g=0,b=0;
    for(let j=Math.max(0,y-54);j<Math.min(h,y+55);j+=4){
      for(let i=Math.max(0,x-54);i<Math.min(w,x+55);i+=4){
        const k=4*(j*w+i);
        if(a[k+3]>4||Math.abs(p[k+1]-q[k+1])>25||p[k+1]-Math.max(p[k],p[k+2])<
          Math.max(12,.78*(q[k+1]-Math.max(q[k],q[k+2]))))continue;
        const weight=Math.max(Math.abs(x-i),Math.abs(y-j))<24?8:1;
        n+=weight;r+=p[k]*weight;g+=p[k+1]*weight;b+=p[k+2]*weight;
      }
    }
    const pos=3*(v*W+u);
    for(let c=0;c<3;c++)field[pos+c]=([r,g,b][c]+q[at+c]*16)/(16+n);
  }
  return (x,y,c)=>{
    const u=Math.floor(x/step),v=Math.floor(y/step),t=x/step-u,s=y/step-v;
    const k=3*(v*W+u)+c,l=k+3*W;
    return (field[k]*(1-t)+field[k+3]*t)*(1-s)+(field[l]*(1-t)+field[l+3]*t)*s;
  };
}
function supported(a,x,y,w,radius){
  // Look up into the boot, never down into a reflection.
  for(let v=y-1;v>=Math.max(0,y-radius);v--)
    for(let u=Math.max(0,x-2);u<=Math.min(w-1,x+2);u++)
      if(a[4*(v*w+u)+3]>=150)return true;
  return false;
}

export function recover(frame,key,clean,matte,state,cfg){
  const {width:w,height:h,rgba:p,index:i}=frame,areas=zonesAt(cfg,i);
  if(!areas.length)return clean;
  const old=clean.rgba,a=Buffer.from(old),k=key.rgba;
  const screen=areas.some(s=>s.mode!=='sole')?localScreen(frame,k,matte.plate):null;
  const marks=state.marks.filter(m=>m.accepted);
  for(const {x:X,y:Y,w:W,h:H,z,mode} of areas){
    for(let y=Y;y<Math.min(h,Y+H);y++)for(let x=X;x<Math.min(w,X+W);x++){
      const j=4*(y*w+x),A=old[j+3];
      if(A===255||marks.some(m=>x>=m.x&&y>=m.y&&x<m.x+m.w&&y<m.y+m.h))continue;
      const r=p[j],g=p[j+1],b=p[j+2];
      let target=0,R,G,B;
      if(mode==='sole'){
        // Only undo loss of an already keyed, connected, dark shoe.
        if(state.line==null||y>state.line+Math.ceil(h*.004)||k[j+3]<=A||g>68||g-r>9||b>79||
          !supported(old,x,y,w,Math.ceil(h*.022)))continue;
        target=k[j+3]*(1-smooth(g,54,69))*(1-smooth(g-r,6,10));
        R=k[j];G=k[j+1];B=k[j+2];
      }else{
        const l=screen(x,y,0),m=screen(x,y,1),n=screen(x,y,2);
        const bg=m-.55*l-.45*n,signal=bg-(g-.55*r-.45*b);
        if(Math.max(Math.abs(r-matte.plate[j]),Math.abs(g-matte.plate[j+1]),Math.abs(b-matte.plate[j+2]))<9)continue;
        const border=smooth(Math.min(x-X+1,X+W-x,y-Y+1,Y+H-y),0,Math.min(5,W/2,H/2));
        if(mode==='silver'){
          const rb=r-l,blue=b-n;
          if(blue<6||rb<3||g<m-28||r-b>35||b-r>32||signal<4)continue;
          const light=clamp(.5*rb/Math.max(44,218-l)+.5*blue/Math.max(44,221-n));
          const coverage=clamp(signal/Math.max(20,bg+14));
          target=255*(.62*light+.38*coverage)*smooth(blue,6,21)*smooth(signal,4,17)*border;
        }else{
          const [cr,cg,cb]=z.color,tol=z.tolerance??62;
          const dist=Math.hypot(r-cr,g-cg,b-cb);
          if(dist>=tol||Math.hypot(r-l,g-m,b-n)<18||signal<5)continue;
          const dr=cr-l,dg=cg-m,db=cb-n,norm=dr*dr+dg*dg+db*db;
          if(norm<900)continue;
          const amount=clamp(((r-l)*dr+(g-m)*dg+(b-n)*db)/norm);
          target=255*amount*(1-smooth(dist,tol*.65,tol))*smooth(signal,5,20)*border;
        }
        if(target<=A)continue;
        // Estimate straight foreground from the source, regularize weak alpha.
        const t=Math.max(.32,target/255);
        R=l+(r-l)/t;G=m+(g-m)/t;B=n+(b-n)/t;
        if(mode==='silver'){
          const mix=1-smooth(t,.32,.78);
          R+=(218-R)*mix;G+=(202-G)*mix;B+=(221-B)*mix;
        }else{
          const mix=.8*(1-smooth(t,.5,.95));
          R+=(z.color[0]-R)*mix;G+=(z.color[1]-G)*mix;B+=(z.color[2]-B)*mix;
        }
      }
      // Overlapping boxes compete for maximum coverage, never stack opacity.
      const next=byte(A+(target-A)*(z.strength??1));
      if(next<=a[j+3]||next<6)continue;
      const t=A/next*(mode==='material'?1-.55*(z.strength??1):1);
      a[j]=byte(old[j]*t+R*(1-t));a[j+2]=byte(old[j+2]*t+B*(1-t));
      a[j+1]=Math.min(byte(old[j+1]*t+G*(1-t)),Math.max(a[j],a[j+2]));
      a[j+3]=next;
    }
  }
  let pixels=0,added=0,leak=0,partial=0;
  for(let j=0;j<a.length;j+=4){
    const A=a[j+3];
    if(A>old[j+3]){pixels++;added+=A-old[j+3]}
    if(A>0&&A<250)partial++;
    if(A>=16&&a[j+1]>Math.max(a[j],a[j+2])+8)leak++;
  }
  const result={...clean,rgba:a},mask=alpha(result);
  result.report={...clean.report,box:bounds(mask,w,h),edge:edgeContact(mask,w,h),leak,partial,
    post:clean.report.post+added,refine:{cleanPost:clean.report.post,pixels,added}};
  return result;
}

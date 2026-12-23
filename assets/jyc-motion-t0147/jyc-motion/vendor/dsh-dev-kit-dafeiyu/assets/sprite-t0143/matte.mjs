// Conservative opaque materials and emissive color reconstruction are
// intentionally distinct. All intermediate masks use the source pixel grid.
import { byte, clamp, ensure, median, round, sha } from './lib/base.mjs';
import { sampleEven, smooth, distanceMap } from './lib/masks.mjs';
import { keyModule, originalParams } from './lib/upstream.mjs';

function screenRows(frames){
  const {width:w,height:h}=frames[0];
  const samples=sampleEven(frames,5),step=Math.max(1,Math.floor(w/125));
  const rows=[],R=[],G=[],B=[],D=[];
  let total=0,green=0;
  for(let y=0;y<h;y++){
    const rs=[],gs=[],bs=[],ds=[];
    for(const im of samples)for(let x=0;x<w;x+=step){
      if(x>=.2*w&&x<.8*w&&y>.14*h&&y<.86*h)continue;
      const i=(y*w+x)*4,b=im.rgba,r=b[i],g=b[i+1],v=b[i+2],d=g-Math.max(r,v);
      total++;
      if(d<12||d<g*.085||g<24)continue;
      rs.push(r);gs.push(g);bs.push(v);ds.push(d);green++;
    }
    const row=[rs,gs,bs,ds].map(arr=>Math.round(median(arr)));
    if(rs.length>=3){R.push(row[0]);G.push(row[1]);B.push(row[2]);D.push(row[3]);}
    rows.push(row);
  }
  const color=[R,G,B].map(arr=>byte(median(arr))),chroma=median(D),coverage=green/total;
  ensure(color[1]>Math.max(color[0],color[2])+11&&coverage>.33,'No reliable green backdrop. Check color, matte or shot boundary.','SCREEN');
  const smoothed=rows.map((r,y)=>[0,1,2,3].map(c=>{
    const set=rows.slice(Math.max(0,y-4),y+5).filter(t=>t[3]>.57*chroma);
    return Math.round(set.length?median(set.map(x=>x[c])):c===3?chroma:color[c]);
  }));
  return {color,chroma,coverage:round(coverage),rows:smoothed};
}
// Two-dimensional median polish. A stable translucent effect can fool the
// per-pixel time test, while a varying green field can fool a single key
// color. Estimate the row + column lighting from many independent positions.
function trend(frames,screen){
  const {width:w,height:h}=frames[0],pitch=Math.max(3,Math.round(Math.min(w,h)/110));
  const X=Math.ceil(w/pitch),Y=Math.ceil(h/pitch);
  const rows=Array.from({length:Y},()=>[]),cols=Array.from({length:X},()=>[]);
  for(const f of sampleEven(frames,5)){
    const p=f.rgba;
    for(let v=0;v<Y;v++)for(let u=0;u<X;u++){
      const x=Math.min(w-1,Math.round((u+.5)*pitch)),y=Math.min(h-1,Math.round((v+.5)*pitch)),k=4*(y*w+x);
      const r=p[k],g=p[k+1],b=p[k+2],d=g-Math.max(r,b);
      if(d<Math.max(11,screen.chroma*.48)||g<screen.color[1]*.52||b>r+31)continue;
      rows[v].push([r,g,b,u]);cols[u].push([r,g,b,v]);
    }
  }
  let H=rows.map(()=>[0,0,0]),V;
  function update(line,other,fallback){
    const raw=line.map(samples=>samples.length<other.length*.27?null:[0,1,2].map(c=>median(samples.map(v=>v[c]-other[v[3]][c]))));
    return raw.map((item,i)=>{
      const near=raw.slice(Math.max(0,i-1),i+2).filter(Boolean);
      if(near.length)return [0,1,2].map(c=>median(near.map(r=>r[c])));
      let j=1;
      while(j<raw.length&&!raw[i-j]&&!raw[i+j])j++;
      return raw[i-j]||raw[i+j]||fallback;
    });
  }
  for(let t=0;t<3;t++){V=update(cols,H,screen.color);H=update(rows,V,[0,0,0]);}
  function expand(arr,len){
    return Array.from({length:len},(_,i)=>{
      const pos=clamp(i/pitch-.5,0,arr.length-1),j=Math.floor(pos);
      return [0,1,2].map(c=>arr[j][c]+(arr[Math.min(arr.length-1,j+1)][c]-arr[j][c])*(pos-j));
    });
  }
  return {column:expand(V,w),row:expand(H,h)};
}
// Start with the pinned tool's smooth plate. Replace contaminated samples
// where stable shadows, ground reflections or text would become "background".
export function prepareMatte(frames,options={}) {
  ensure(frames.length,'No source frames');
  const {width:w,height:h}=frames[0],n=w*h;
  ensure(frames.every(f=>f.width===w&&f.height===h&&f.rgba?.length===4*n),'Inconsistent RGBA sizes');
  const samples=sampleEven(frames,12);
  const screen=screenRows(samples),engine=keyModule(),{color,rows}=screen;
  const bg=engine.buildAutoPlate(samples.map(f=>f.rgba),w,h,{r:color[0],g:color[1],b:color[2]});
  ensure(bg?.plate?.length===4*n,'RGBA plate length mismatch','PLATE');
  const plate=bg.plate,field=trend(samples,screen);
  let revised=0;
  for(let y=0;y<h;y++){
    const line=field.row[y];
    for(let i=4*y*w,x=0;i<4*(y+1)*w;i+=4,x++){
      const base=field.column[x],r=base[0]+line[0],g=base[1]+line[1],b=base[2]+line[2],d=Math.max(12,g-Math.max(r,b));
      const pd=plate[i+1]-Math.max(plate[i],plate[i+2]);
      const chroma=Math.abs(plate[i]-plate[i+2]-r+b);
      const err=Math.max(Math.abs(pd-d),Math.abs(plate[i+1]-g)*.8,chroma);
      if(err<=6&&pd>=.82*d)continue;
      const t=(1-smooth(err,6,20))*smooth(pd/d,.55,.86);
      plate[i]=byte(plate[i]*t+(1-t)*r);plate[i+1]=byte(plate[i+1]*t+(1-t)*g);
      plate[i+2]=byte(plate[i+2]*t+(1-t)*b);revised++;
    }
  }
  const edge=options.edge??'natural';
  ensure(['natural','hard'].includes(edge),'edge must be natural or hard');
  return {engine,plate,rows,width:w,height:h,edge,
    info:{samples:samples.map(f=>f.index),color,chroma:screen.chroma,confidence:screen.coverage,
      measured:bg.known,interpolated:bg.repaired,refined:revised,plateSHA:sha(plate),length:plate.length,edge}};
}
export function pluginMatte(frame,state,{amount=25}={}){
  return state.engine.effectivePixels(frame.rgba,frame.width,frame.height,originalParams(state.info.color,amount,state.plate));
}
const ink=1,ember=2,mist=3,edge=4;
export const material={ink,ember,mist,edge};
// Return a nearby uncontaminated material sample along a short outward
// normal. Never borrow a pixel from across the frame boundary.
function nearest(i,seeds,w,h,radius){
  const y=(i/w)|0,x=i-y*w;
  let best=Infinity,result=-1;
  for(let v=Math.max(0,y-radius);v<=Math.min(h-1,y+radius);v++){
    const dy=(v-y)**2;
    if(dy>=best)continue;
    for(let u=Math.max(0,x-radius);u<=Math.min(w-1,x+radius);u++){
      const d=dy+(u-x)**2;
      if(d<best&&seeds[v*w+u]){best=d;result=v*w+u;}
    }
  }
  return result;
}
export function keyFrame(frame,state){
  const {width:w,height:h,rgba:p}=frame, {plate:q,edge:edgeMode}=state,n=w*h;
  ensure(state.width===w&&state.height===h,'Mismatched plate and frame');
  const base=pluginMatte(frame,state);
  const solid=new Uint8Array(n),fx=new Uint8Array(n),outside=new Uint8Array(n);
  const smokeCore=new Uint8Array(n),opaqueInk=new Uint8Array(n);
  const out=Buffer.alloc(4*n),kind=new Uint8Array(n);
  for(let i=0,j=0;i<n;i++,j+=4){
    const r=p[j],g=p[j+1],b=p[j+2],br=q[j],bg=q[j+1],bb=q[j+2];
    const d=g-Math.max(r,b),gd=Math.max(12,bg-Math.max(br,bb));
    const excess=r-b-br+bb;
    // Orange-red mixed with a green screen: red minus blue is more
    // discriminating than red minus green for very faint sparks.
    const warm=excess>10&&r>br+7&&g>Math.min(.55*bg,70)&&g-b>9&&r>b+13;
    const smoke=(Math.min(r-br,b-bb)>17&&d>1&&g>bg+11&&Math.abs(excess)<22
      &&Math.abs(1-d/gd-(b-bb)/Math.max(40,245-bb))<.15);
    if(warm)fx[i]=ember;
    else if(smoke){
      fx[i]=mist;
      if((b-bb)/Math.max(50,245-bb)>.245&&r-br>35&&d<gd*.73)smokeCore[i]=1;
    }
    const skin=b>70&&b>.66*g&&g-b<57&&r>g+22&&r>150&&(b>bb+15||g<.79*bg);
    const olive=d>-10&&g-b>13&&g>bg*.48;
    if(!olive&&(d<=3||d<=6&&g<bg*.66)&&(!fx[i]||skin||g<52))solid[i]=1;
    opaqueInk[i]=+(d<=3&&g<Math.max(45,Math.min(87,bg*.71))&&g-b<33);
    if(d>gd*.62&&g>bg*.72&&fx[i]!==ember)outside[i]=1;
  }
  const toBody=distanceMap(solid,w,h),exposure=distanceMap(outside,w,h);
  const nearMist=smokeCore.some(Boolean)?distanceMap(smokeCore,w,h):null,nearInk=distanceMap(opaqueInk,w,h);
  const detail=Math.max(1,Math.min(w,h)/720);
  let filled=0,filledEnergy=0,semiFx=0,semiContour=0,spill=0,cloud=0,solidCount=0;
  for(let i=0,j=0;i<n;i++,j+=4){
    const r=p[j],g=p[j+1],b=p[j+2],br=q[j],bg=q[j+1],bb=q[j+2];
    const d=g-Math.max(r,b),gd=Math.max(12,bg-Math.max(br,bb));
    const stock=base[j+3]/255,dist=toBody[i]/3,reach=exposure[i]/3;
    const warm=fx[i]===ember,neutral=fx[i]===mist&&nearMist&&nearMist[i]<detail*36;
    let a=0,R=r,G=g,B=b,tag=0;
    // Specular armor is warm too. Fill resolved details supported by ink
    // or completely enclosed by opaque material before the FX solve.
    const metal=nearInk[i]<=3*7*detail&&g-b<55&&d<0&&(r-g>7||reach>1.4*detail);
    const enclosed=dist<=2.7*detail&&reach>4*detail&&d<=6;
    const reinforced=solid[i]||metal||enclosed||(d<=4&&dist<=3.4*detail&&reach>2.6*detail&&g<bg*1.07);
    if(reinforced){
      a=1;tag=ink;
    }else if(warm){
      // One-sided color-line solve. A saturated red core constrains the
      // minimum alpha. The R-B term recovers a low-opacity orange skirt.
      const chroma=r-b-(br-bb);
      const diff=(r-br)/Math.max(45,248-br);
      const balance=chroma/Math.max(54,216-(br-bb));
      a=clamp(Math.max(diff,balance*.94));
      if(a<.25)a*=smooth(chroma,10,33)*smooth(r-br,7,25);
      if(a>.95)a=Math.max(a,stock);
      if(a>.025){
        R=clamp((r-br*(1-a))/a,0,255);
        const green=(g-bg*(1-a))/a,blue=(b-bb*(1-a))/a;
        const f=smooth(a,.1,.69);
        G=clamp(green*f+108*(1-f),0,R*(.74+.26*f));
        B=clamp(blue*f+31*(1-f),0,Math.max(G,87));
        tag=ember;
      }
    }else if(neutral&&dist>1.5*detail){
      const rise=(Math.max(0,r-br)/Math.max(32,247-br)+Math.max(0,b-bb)/Math.max(32,247-bb))*.5;
      a=clamp(.48*rise+.52*(1-d/gd))*smooth(Math.min(r-br,b-bb),14,32);
      if(a>.035){
        R=(r-br*(1-a))/a;G=(g-bg*(1-a))/a;B=(b-bb*(1-a))/a;tag=mist;
      }
    }else if(d<gd*.82||g<bg*.75){
      // Thin hair can be only a fraction of a pixel. Keep an antialias
      // band supported by nearby material or an independently dark stroke.
      const coverage=clamp((gd-d)/(gd-2));
      const dark=clamp((bg-g)/Math.max(1,bg-8));
      const support=1-smooth(dist,1.1*detail,4.5*detail);
      const deep=clamp(1-(g/(bg+.01)))*smooth(bg-g,12,36);
      const blend=Math.max(coverage,dark);
      a=Math.max(stock,support*blend,deep*smooth(coverage,.15,.5));
      if(d<=4&&g<bg*.85)a=1;
      if(g>bg*.76)a*=1-smooth(d/gd,.1,.52)*smooth(g/bg,.76,1);
      if(g>bg*.64&&g-b>12&&d>-10&&reach<=detail*3)a*=1-.88*smooth(d,-10,6);
      if(a>.04){
        const idx=dist<=4*detail?nearest(i,solid,w,h,Math.ceil(Math.min(4*detail,dist+.5))):-1;
        const baseG=idx<0?0:p[idx*4+1];
        if(baseG<bg*.68&&d>-8&&g>baseG){
          const darkFraction=clamp((bg-g)/(bg-baseG));
          a=clamp(Math.min(a*.33+darkFraction*.67,darkFraction+.12*support));
        }
        if(g<bg*.74&&d>4)a=clamp(a+.28*a*(1-a));
        // Restore edges using a foreground neighbor. Dividing the residual
        // of a mismatched plate by a tiny alpha would create purple fringes.
        const t=1-a,weight=smooth(a,.18,.88);
        const ref=idx<0?0:idx*4;
        R=weight*clamp((r-br*t)/Math.max(.17,a),0,255)+(1-weight)*(idx<0?8:p[ref]);
        G=weight*clamp((g-bg*t)/Math.max(.17,a),0,255)+(1-weight)*(idx<0?7:p[ref+1]);
        B=weight*clamp((b-bb*t)/Math.max(.17,a),0,255)+(1-weight)*(idx<0?8:p[ref+2]);
        if(idx>=0&&d>-8&&g-b>12&&g>bg*.59){
          const leak=smooth(d,-8,1)*.82;
          R=R*(1-leak)+p[ref]*leak;G=G*(1-leak)+p[ref+1]*leak;B=B*(1-leak)+p[ref+2]*leak;
        }
        if(edgeMode==='hard')a=+(a>=.5);
        tag=edge;
      }
    }
    if(!tag||a<.032)continue;
    a*=p[j+3]/255;
    if(a<=.01)continue;
    const cap=Math.max(R,B);
    if(G>cap){spill++;G=cap;}
    const A=byte(255*a);
    out[j]=byte(R);out[j+1]=byte(G);out[j+2]=byte(B);out[j+3]=A;
    kind[i]=tag;
    if(tag===ink){
      solidCount++;
      if(A>base[j+3]){filled++;filledEnergy+=A-base[j+3];}
    }
    if(tag===mist)cloud++;
    if(tag===ember||tag===mist)semiFx+=+(A<250);
    else semiContour+=+(A<250);
  }
  const ridges=edgeMode==='natural'?recoverStrokes(out,kind,p,q,w,h):0;
  const refined=edgeMode==='natural'?refineRim(out,kind,p,q,w,h):0;
  return {width:w,height:h,index:frame.index,pts:frame.pts,rgba:out,kind,base,
    counters:{solidCount,filled,filledEnergy,semiFx,semiContour,spill,cloud,refined,ridges}};
}

// A dark, subpixel stroke can be separated from its parent by a short
// compression dropout. Recover only when both banks are green and the
// same valley persists along the tangent. Exclude broad ground shadows.
function recoverStrokes(out,kind,p,q,w,h){
  const stride=Math.max(2,Math.min(7,Math.round(Math.min(w,h)*.0055))),margin=stride+1;
  const probes=[[1,w],[w,1],[w+1,w-1],[w-1,w+1]];
  let k=0;
  for(let y=margin;y<h-margin;y++)for(let x=margin;x<w-margin;x++){
    const i=y*w+x,j=i*4,a=out[j+3];
    if(a>198||kind[i]===ember||kind[i]===mist)continue;
    const r=p[j],g=p[j+1],b=p[j+2];
    if(g>q[j+1]*1.01||g-Math.max(r,b)<5||g<17||r-b>30)continue;
    let best=0;
    for(const [normal,tan] of probes){
      const d=4*normal*stride;
      const left=j-d,right=j+d;
      const floor=Math.min(p[left+1],p[right+1]);
      if(floor-g<13||floor<q[j+1]*.8)continue;
      if(p[left+1]-Math.max(p[left],p[left+2])<11||p[right+1]-Math.max(p[right],p[right+2])<11)continue;
      const adjacent=Math.max(p[j-tan*4+1],p[j+tan*4+1]);
      if(floor-adjacent<8||adjacent-g>22)continue;
      const ref=Math.min(floor+5,(p[left+1]+p[right+1])*.5);
      const t=clamp((ref-g)/(ref-9))*smooth(floor-g,12,26);
      best=Math.max(best,t);
    }
    const v=byte(255*best);
    if(v<=a||v<12)continue;
    const weight=1-a/v;
    out[j]=byte(out[j]*(1-weight)+13*weight);out[j+1]=byte(out[j+1]*(1-weight)+8*weight);out[j+2]=byte(out[j+2]*(1-weight)+10*weight);
    out[j+3]=v;kind[i]=edge;k++;
  }
  return k;
}

// Solve the local foreground/background color line on contaminated contour
// pixels. Use the inward normal to avoid matching an unrelated highlight
// across a narrow lock of hair. Work in a scratch copy to avoid scan bias.
function refineRim(out,kind,p,plate,w,h){
  const src=Buffer.from(out),n=w*h;
  let changed=0;
  for(let i=w*2;i<n-w*2;i++){
    const j=i*4,A=src[j+3];
    if(!A||kind[i]===ember||kind[i]===mist)continue;
    const x=i%w,y=(i/w)|0;
    if(x<2||x>=w-2)continue;
    const R=p[j],G=p[j+1],B=p[j+2],D=G-Math.max(R,B);
    if(D<-17||G<19||G>plate[j+1]*1.44)continue;
    let vx=0,vy=0,low=0,high=0;
    for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
      const f=src[(i+u+w*v)*4+3],weight=1/(1+u*u+v*v);
      vx+=weight*u*f;vy+=weight*v*f;
      low+=+(f<=52);high+=+(f>=215);
    }
    if(low<3||high<4)continue;
    const len=Math.hypot(vx,vy);
    if(len<60)continue;
    vx/=len;vy/=len;
    let f=-1,b=-1;
    for(let l=1;l<=6;l++){
      const u=Math.round(l*vx),v=Math.round(l*vy);
      if(x+u>=0&&x+u<w&&y+v>=0&&y+v<h&&f<0){
        const k=4*(i+u+v*w);
        if(src[k+3]===255&&p[k+1]-Math.max(p[k],p[k+2])<4&&
          (p[k+1]<plate[k+1]*.54||p[k]>p[k+1]+12||Math.abs(p[k+1]-p[k+2])<10))f=k;
      }
      if(x-u>=0&&x-u<w&&y-v>=0&&y-v<h){
        const k=4*(i-u-v*w);
        if(src[k+3]<49&&p[k+1]-Math.max(p[k],p[k+2])>9&&b<0)b=k;
      }
      if(f>=0&&b>=0)break;
    }
    if(f<0||b<0)continue;
    const d0=p[f]-p[b],d1=p[f+1]-p[b+1],d2=p[f+2]-p[b+2];
    const norm=d0*d0+1.6*d1*d1+d2*d2;
    if(norm<800)continue;
    const x0=R-p[b],x1=G-p[b+1],x2=B-p[b+2];
    const t=clamp((x0*d0+1.6*x1*d1+x2*d2)/norm);
    const residual=(x0-t*d0)**2+(x1-t*d1)**2+(x2-t*d2)**2;
    const mix=(1-smooth(residual,92,1700))*smooth(low,1,8);
    if(mix<.03)continue;
    const v=byte(A+(255*t-A)*mix);
    if(v===A)continue;
    if(v<9){out.fill(0,j,j+4);kind[i]=0;}
    else{
      const weight=mix*(1-smooth(v,50,230));
      for(let c=0;c<3;c++)out[j+c]=byte(out[j+c]*(1-weight)+p[f+c]*weight);
      out[j+1]=Math.min(out[j+1],Math.max(out[j],out[j+2]));out[j+3]=v;kind[i]=edge;
    }
    changed++;
  }
  return changed;
}

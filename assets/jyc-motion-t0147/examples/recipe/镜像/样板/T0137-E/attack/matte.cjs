// Same B2 supported-edge/ink protection on the camera gate. Isolate emissive
// fragments before despill. Floor reflection is reconstructed on the stage only.
const {fs,W,H,N,json}=require('./source.cjs');
const profile=json('../../T0137-A/materials.json');
Object.assign(profile,{crop:[0,0,W,779],fire:null,warmByTag:{},protected:{head:[{}]}});
profile.screen.bands=[[144,175],[911,940]];
Object.assign(profile.key,{shadowBelow:730,darkOffset:16,darkBase:54,greenLow:2,greenHigh:18});
const factory=Function(fs.readFileSync('../../T0137-A/matte.js','utf8').replace('return {cut, paint, stats, selfTest};','return {keyImage,stats};')+';return createMaterial')();
const material=factory(profile,W,H);
const sat=x=>Math.min(1,Math.max(0,x));
const endcaps={
 14:['top',601,6],16:['top',579,22],17:['top',568,29],18:['top',487,59],20:['top',385,58],
 38:['top',439,72],40:['top',349,67],41:['top',295,44],
 61:['left',472,23],62:['left',477,25],64:['left',481,23],65:['left',485,19],
 70:['right',471,40],72:['right',463,30]
};
function extend(view){
 const spec=endcaps[view.f];
 if(!spec)return;
 let [side,at,depth]=spec,p=view.points,g=p.grip,e=side==='top'?[at,0]:side==='left'?[0,at]:[W-1,at],a=side==='top'?1:0,u=1+depth/Math.abs(e[a]-g[a]);
 p.tip=e.map((x,i)=>Math.round(g[i]+(x-g[i])*u));
 p.hilt=g.map((v,i)=>+(v+48*(p.tip[i]-v)/Math.hypot(p.tip[0]-g[0],p.tip[1]-g[1])).toFixed(3));
 view.end={side,at,depth,axis:p.tip[1-a]};
}
function cut(view,p){
 const {f,points:b}=view; const g=b.grip,e=b.tip,dx=e[0]-g[0],dy=e[1]-g[1],L=Math.hypot(dx,dy);
 profile.screen.bands=f>=58&&f<=69?[[901,922],[962,974]]:[[134,146],[160,175]];
 const offsets=[4,8,16,24].flatMap(t=>[t,-t,W*t,-W*t,W*t+t,-W*t-t,W*t-t,-W*t+t]);
 const out=material.keyImage({width:W,height:H,data:p}).data,flame=new Uint8Array(N),longArc=f===22||f>=24&&f<=29||f>=45&&f<=53;
 for(let y=0;y<779;y++)for(let x=0;x<W;x++){
  const i=y*W+x,k=4*i,r=p[k],gg=p[k+1],bb=p[k+2],d=gg-Math.max(r,bb);
  if((x<125&&y<91)||(y>728&&(x<344||x>728)&&!(f<=9||f>=82)||y>773)||(y>721&&(x<344||x>728)&&y>e[1]+16)){
    out[k+3]=0;continue
  }
  const u=((x-g[0])*dx+(y-g[1])*dy)/L,v=Math.abs((x-g[0])*dy-(y-g[1])*dx)/L;
  let zone=(u>23&&u<L+56&&v<110)||(longArc&&(f===45?y<400:y<240||x>780))||
      (f===58&&x>213&&y>455&&y<561)||(f===69&&x>50&&y>470&&y<601)||
      (f>=70&&f<=74&&y>413&&y<595&&x>655)||(f===68&&x<500&&y>432&&y<612)||
      ((f===10||f===12||f===34||f===36||f===37||f===57||f===78||f===80||f===81)&&u>L-50&&v<148);
  // A fire glow is additive against green. An ordinary opaque chroma key leaves
  // rectangular brown smoke. Recover coverage from red excess, preserving dark steel.
  const halo=(zone||x>778||x<215||y<98||longArc&&(x>348||y<400)||(f===58||f===69)&&y>420&&y<611)&&r>=53&&gg>63&&bb<gg-10&&gg-r<39&&r<226;
  const lighting=zone&&r>=69&&bb<gg+9&&r-bb>20&&gg>=48;
  if(lighting&&(gg>bb+15||r-gg>23)&&r>=gg-34){
    // Preserve the yellow core and translucent ember fringe even on dark ink.
    if(r-gg>18||r>184&&r>bb+31)flame[i]=1;
  }
  if(halo&&(r-gg<60||gg>=88&&r<209&&r-gg<91)){
    const t=sat((r-gg+6)/93),a=t*t*(3-2*t);
    const skin=(x>303&&x<817&&y>94&&y<738&&r>gg+3&&bb>54&&bb>gg*.74);
    const ink=r-gg>14&&bb>gg*.48&&offsets.some(m=>p[k+m+1]<53&&p[k+m+1]<p[k+m]+6);
    const onTrim=gg<148&&r>gg+9&&((x-b.belt[0])**2+(y-b.belt[1])**2<46**2||(x-b.tie[0])**2+(y-b.tie[1])**2<20**2||(x-b.shoulderA[0])**2+(y-b.shoulderA[1])**2<32**2||(x-b.shoulderB[0])**2+(y-b.shoulderB[1])**2<30**2);
    const isSolid=onTrim||skin||ink||(r-gg>12&&x>352&&x<734&&y>115&&y<719&&u<12&&Math.abs(x-g[0])+Math.abs(y-g[1])<137&&bb>gg*.54);
    if(!isSolid){
      out[k]=239+16*t;out[k+1]=96+Math.max(0,gg-104)*.77;out[k+2]=29+Math.max(0,bb-54)*.8;
      out[k+3]=Math.round(255*a);
      if(a<.023)out[k+3]=0;else flame[i]=1
    }
  }
  if(!out[k+3])continue;
  if(gg>=64&&gg-bb>=14&&r-gg<8){out[k+3]*=sat((r-gg+6)/14)*sat((r-gg+5)/12)}
  if(y>717){
    const xa=b.ankleA[0],xb=b.ankleB[0],near=x<=(xa+xb)/2;
    // Mask shadow/reflection *behind* feet, never shorten the toe to the shin.
    // The embroidered apron swings between the feet, below the reflection line.
    // Use its socket and warm ink, including dark folds, independently of both boots.
    const cloth=Math.abs(x-b.flap[0])<76 && x>452 && x<642 && y<b.flap[1]+46 && (r>gg+1||r>33&&gg<r+3&&bb>gg-13);
    if(x<734&&y>733&&!cloth){
      const left=near?xa-(f<10||f>=86?30:38):xb-26;
      const right=near?xa+25:xb+(f<13||f>=82?57:64);
      const floor=near?(f<10||f>=85?772:769):761;
      const t=sat(Math.min(x-left+1,right-x+1,floor-y+1)/2.3);
      if(gg>31)out[k+3]*=sat((6-(gg-r))/6);
      if(gg>53&&r<gg+7&&bb<gg-14)out[k+3]*=sat((r-gg-1)/6);
      out[k+3]*=t;
    }
    if(x>730&&y>e[1]-9&&gg>=73&&v>8)out[k+3]*=sat((e[1]+2-y)/11)*sat((30-v)/22);
    if(y>740&&x>731&&v>20)out[k+3]*=sat((44-v)/24);
  }
  if(d>27&&gg>63&&!flame[i])out[k+3]=0;
  if(gg>=r+16&&gg>=bb+16&&gg>52&&!flame[i])out[k+3]*=sat((27-d)/11);
 }
 // Recover fine dark locks in the green gradient. Require local contrast on a
 // crossing and at least one adjacent ink sample. Avoid the ground and fire.
 const directions=[1,W,W+1,W-1];
 for(let y=94;y<Math.min(645,b.belt[1]+191);y++)for(let x=166;x<b.ear[0]-24;x++){
   const i=y*W+x,k=4*i,r=p[k],v=p[k+1],q=p[k+2];
   if(out[k+3]>234||v>=94||v<21||v-r<8||r>59||q>61||flame[i])continue;
   let max=0,min=256;
   for(let step of directions){
     min=Math.min(min,p[k+1-step*4],p[k+1+step*4]);
     max=Math.max(max,p[k+1-20*step],p[k+1+20*step])
   }
   if(min>v+7||min>63||max<69||max-v<23)continue;
   let a=sat((max-v-9)/(max-16));
   if(a<.24||out[k+3]>=255*a)continue;
   out[k]=Math.max(8,r-(1-a)*36);out[k+2]=Math.max(10,q-(1-a)*28);
   out[k+1]=Math.min((out[k]+out[k+2])/2,Math.max(7,v-(1-a)*max));
   out[k+3]=Math.round(a*255)
 }
 // B2 pinholes and islands. Do not erode the edge of the ponytail or points.
 const seen=new Uint8Array(N),q=new Int32Array(N);
 for(let i=0;i<N;i++){
  if(seen[i]||!out[i*4+3])continue;
  let bright=0,n=1,solid=0,mid=0;q[0]=i;seen[i]=1;
  for(let j=0;j<n;j++){
   let k=q[j];solid+=out[4*k+3]>=127;bright+=flame[k];mid+=out[4*k+3];
   for(let h of [k-1,k+1,k-W,k+W]){
      if(!out[4*h+3]||seen[h]||Math.abs(h%W-k%W)>1)continue;
      seen[h]=1;q[n++]=h
   }
  }
  if((n<10||solid<2)&&bright<3||n<80&&!solid&&mid/n<86&&!bright||n>160&&!solid&&!bright||n<120&&bright<1&&mid/n<83)for(let j=0;j<n;j++)out[4*q[j]+3]=0
 }
 // Subpixel coverage only on the outer silhouette. The premultiplied
 // contribution of a neighbour carries its own colour, never green plate RGB.
 const startAlpha=out.slice();
 for(let y=57;y<772;y++)for(let x=169;x<809;x++){
   const i=y*W+x,k=4*i,a=startAlpha[k+3];
   if(flame[i]||a===255&&startAlpha[k-1]+startAlpha[k+7]+startAlpha[k+3-W*4]+startAlpha[k+3+W*4]===1020)continue;
   if(a===0&&!(startAlpha[k-1]||startAlpha[k+7]||startAlpha[k+3-W*4]||startAlpha[k+3+W*4]))continue;
   let sum=a*12,rr=startAlpha[k]*sum,gg=startAlpha[k+1]*sum,bb=startAlpha[k+2]*sum;
   for(let step of [-4,4,-W*4,W*4]){
      const j=k+step,t=startAlpha[j+3];
      sum+=t;rr+=startAlpha[j]*t;gg+=startAlpha[j+1]*t;bb+=startAlpha[j+2]*t;
   }
   if(!sum)continue;
   out[k+3]=sum/16;
   if(a<180){out[k]=rr/sum;out[k+1]=gg/sum;out[k+2]=bb/sum}
 }
 for(let k=0;k<out.length;k+=4)if(!out[k+3])out[k]=out[k+1]=out[k+2]=0;
 return {rgba:out,flame};
}
// Extend only clipped ends, attached to the same rigid blade. Pull back individual
// edge samples along the blade axis, taper them to a point and add a hot bevel.
function overhang(view,rgba){
 if(!view.end)return [];
 const {side,at,depth,axis}=view.end,rows=[];
 const horizontal=side==='top',dir=side==='right'?1:-1;
 for(let step=1;step<=depth;step++){
   let t=step/depth,scale=1-Math.pow(t,1.22),center=at+(axis-at)*t;
   let m=Math.max(1,Math.ceil(95*scale));
   for(let z=Math.floor(center)-m;z<=Math.ceil(center)+m;z++){
     let s=(z-center)/scale;if(!Number.isFinite(s)){if(Math.abs(z-center)>.5)continue;s=0;}
     const sample=at+s-Math.sign(s)*Math.max(0,Math.abs(s)-19)*.14*Math.sin(.19*step)*t,base=Math.floor(sample),w=sample-base;
     let i=horizontal?base:base*W+(dir===1?W-1:0),j=i+(horizontal?1:W);
     if(Math.abs(s)>94)continue;
     const px=k=>rgba[4*i+k]*(1-w)+rgba[4*j+k]*w;
     const fireTaper=1-sat((Math.abs(s)-17)*Math.pow(t,.94)/24);
     const oscillation=.93+.11*Math.sin(.46*step+.08*s);
     let a=px(3)*(Math.abs(s)>17?Math.min(1,fireTaper*fireTaper*(1-t)*1.42*oscillation):1);if(a<6)continue;
     let q=dir===1?W-1+step:-step;
     const heat=sat(t*.64+sat((Math.abs(s)-8)/10)*t*.28);
     rows.push([horizontal?z:q,horizontal?q:z,Math.round(px(0)+(255-px(0))*heat),Math.round(px(1)+(226-px(1))*heat),Math.round(px(2)+(188-px(2))*heat),Math.round(a),Math.abs(s)>19])
   }
 }
 return rows;
}
module.exports={cut,extend,overhang,profile};

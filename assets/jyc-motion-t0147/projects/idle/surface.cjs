'use strict';
// Film-specific key. The two grounded soles and the emissive blade are measured
// in the original camera, not inferred from an atlas height. No temporal patches.
const sat=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=sat(x),x*x*(3-2*x));
const W=1280;
function refine(f,out,src,points){
 const [gx,gy]=points.grip,[ex,ey]=points.tip,dx=ex-gx,dy=ey-gy,L=Math.hypot(dx,dy);
 for(let y=0;y<720;y++)for(let x=10;x<810;x++){
   const i=y*W+x+240,k=i*4,R=src[k],G=src[k+1],B=src[k+2],d=G-Math.max(R,B),hot=R-G;
   const s=((x-gx)*dx+(y-gy)*dy)/L,v=((x-gx)*dy-(y-gy)*dx)/L;
   // Chroma subsampling puts a 2x2 grid over the nearly black heel. In this
   // band only, darken the spill and use the actual boot luminance as support.
   const boot=(y>602&&y<=686&&((x>307&&x<374)||(x>437&&x<532)));
   if(boot&&G<108&&d>=2&&d<=30){
     const support=smooth((112-G)/69);
     if(out[k+3]<support*255){
       out[k]=Math.max(7,R-(1-support)*63);out[k+2]=Math.max(5,B-(1-support)*60);
       out[k+1]=Math.min(G,(out[k]+out[k+2])*.5);out[k+3]=support*255;
     }
   }
   if(y>675&&x<535){
     // Raw green shadows bridge both boot soles. Preserve the warm lit bevel;
     // follow the contact line on each side independently of the tabard.
     const near=x<410;
     const left=near?313+Math.max(0,(686-y)*.22)+Math.max(0,(y-701)*1.3):443.3+Math.max(0,(y-689)*1.5);
     const right=near?363.5-Math.max(0,(y-700)*.6):525.5-Math.max(0,(y-689)*.86);
     const floor=near?704.2-Math.max(0,(336-x)*.074)-Math.max(0,(x-353)*.068):693.5-Math.max(0,(483-x)*.096)-Math.max(0,(x-518)*.3);
     let fade=sat(Math.min(x-left+1,right-x,floor-y+.5));
     if(G>41&&d>0)fade*=Math.max(sat((9-d)/8),smooth((100-G)/59));
     if(G>=88&&hot<6)fade*=sat((hot+1)/6);
     out[k+3]*=fade;
     continue
   }
   const garment=x<562&&y>=495&&y<=636&&v<-49;
   if(x>=530&&y>=351&&!garment){
     const zone=s>=5&&s<=L+12&&v>-66&&v<139;
     if(!zone&&x<564&&y>=397&&y<505&&d<12)continue;
     if(!zone){out[k+3]=0;continue}
     const core=(s<79&&v>-42&&v<40)||(s>=79&&Math.abs(v)<(14+18*sat((L-s)/150)));
     const guard=s<70&&x<596&&y<488&&v<38&&v>-33;
     // Continuously mix spill recovery into the warm halo. A hard colour
     // branch used to replace polished red metal with isolated orange blocks.
     if(G>47&&R<250&&hot<139&&B<G+28){
        const coverage=smooth((hot+22)/87),bright=sat((R-180)/54);
        const u=Math.max(coverage,bright*smooth((hot+12)/42))*sat((L+4-s)/5);
        const warm=smooth((G-47)/85)*smooth((139-hot)/92)*smooth((250-R)/44)*smooth((G+28-B)/16);
        const shade=guard?1-smooth((hot+1)/22):core?1-smooth((B-G*.53)/19)*smooth((152-G)/39)*smooth((hot+2)/27):1;
        const mix=warm*shade;
        const a=out[k+3]/255,blend=u*mix+a*(1-mix);
        if(blend>.001){
          const t=u*mix/blend;
          out[k]+=(239+16*bright-out[k])*t;
          out[k+1]+=(80+Math.min(157,Math.max(0,G-78)*.89)-out[k+1])*t;
          out[k+2]+=(18+Math.min(188,Math.max(0,B-67)*.97)-out[k+2])*t;
        }
        out[k+3]=blend*255;
     }
     if(d>26&&G>78&&R<205)out[k+3]=0;
     // Softly terminate the halo before the projected orange floor reflection.
     if(s>L-105&&v<-4&&G>90)out[k+3]*=smooth((.65*(L-s)+v+6)/14);
     if(s>L-39&&G>91&&v>4)out[k+3]*=smooth((L+3-s)/13)*smooth((.63*(L-s)+6-v)/12);
     if(y>ey+2)out[k+3]=0;
     continue
   }
   if(!out[k+3])continue;
   // Recover fine dark hair from green contamination without an opaque light rim.
   const darkHair=((x<306&&y<581)||(x<540&&y<272))&&G<129&&R<107&&B<108;
   if(boot&&G<85&&d>=2&&d<=30)continue;
   if(d>=2&&darkHair){
      let u=sat((160-G)/144);
      if(G<50)u=Math.max(u,sat(1-(d-2)/43));
      u*=sat((40-d)/12);
      out[k]=Math.max(6,R-(1-u)*109);out[k+2]=Math.max(8,B-(1-u)*104);
      out[k+1]=Math.max(6,Math.min((out[k]+out[k+2])*.5,G-156*(1-u)));
      out[k+3]=255*u;
   }else if(d>3&&G>60){
      out[k+3]*=sat((29-d)/18);
      if(d>10&&x<310&&G>114)out[k+3]*=sat((135-G)/20);
   }
 }
 // Reduce chroma stair-stepping only on the external contour. Fully opaque
 // interior details (pupils, outlines, lettering, trim) keep their source RGB.
 const old=out.slice();
 for(let y=1;y<706;y++)for(let x=252;x<1048;x++){
   const i=(x+y*W)*4,A=old[i+3];if(!A)continue;
   const l=old[i-1],r=old[i+7],t=old[i-W*4+3],b=old[i+W*4+3];
   if(l+r+t+b===1020&&A===255)continue;
   const lo=Math.min(l,r,t,b,A),hi=Math.max(l,r,t,b,A);
   if(hi-lo<28)continue;
   // Do not invent exterior pixels. Repair chroma pinholes between solid
   // surfaces; blend the edge toward spatial coverage by less than one pixel.
   const inner=Math.min(l,r,t,b)>192,thin=Math.max(Math.min(l,r),Math.min(t,b))>162;
   const weight=inner ? .7 : thin ? .23 : .49;
   out[i+3]=A+((l+r+t+b)*.25-A)*weight;
   if(A<=20&&inner)for(let c=0;c<3;c++)out[i+c]=(old[i+c-4]+old[i+c+4]+old[i+c-W*4]+old[i+c+W*4])*.25
 }
 // Remove unsupported single particles. Fine warm sparks are retained.
 const seen=new Uint8Array(W*720),queue=new Int32Array(W*720);
 for(let y=1;y<719;y++)for(let x=251;x<1049;x++){
   const i=y*W+x;if(seen[i]||out[i*4+3]<9)continue;
   let first=0,last=1;queue[0]=i;seen[i]=1;
   while(first<last){
     const t=queue[first++];
     for(const j of [t-1,t+1,t-W,t+W,t-W-1,t-W+1,t+W-1,t+W+1]){
       if(!seen[j]&&out[j*4+3]>=9){seen[j]=1;queue[last++]=j}
     }
   }
   if(last<=(x>780?2:5))for(let u=0;u<last;u++)out[queue[u]*4+3]=0
 }
 for(let i=0;i<out.length;i+=4)if(out[i+3]<9)out[i]=out[i+1]=out[i+2]=out[i+3]=0;
}
module.exports=refine;

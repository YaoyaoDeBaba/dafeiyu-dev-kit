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

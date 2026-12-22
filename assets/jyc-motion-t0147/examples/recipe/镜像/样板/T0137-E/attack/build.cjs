const {W,H,fs,json,write,frame,ff,pad,sha,png}=require('./source.cjs');
const {views,keys,production}=require('./pose.cjs');
const {cut,extend,profile}=require('./matte.cjs'),separate=require('./separate.cjs');
const plan=json('rig/attack-source.json'),traces=json('work/bases.json');
const parent={belt:'waist',waist:'pelvis',chest:'chest',nape:'neck',collar:'neck',chin:'head',eye:'head',ear:'head',face:'head',tie:'hair_1',crest:'hair_1',sway:'hair_2',strand:'hair_3',curl:'hair_3',hem:'coat',flap:'tabard'};
for(let c of ['A','B'])for(const [k,v]of Object.entries({hip:'thigh',knee:'shin',ankle:'boot',toe:'boot',heel:'boot',rim:'shin',shoulder:'arm',plate:'arm',elbow:'forearm',wrist:'hand',palm:'grip'}))parent[k+c]=v+'_'+c;
const refs={};
function atlas(tiles,f){
  // Split sparse bounding boxes at runs of empty cells. The atlas descriptors
  // stay attached to the named part. Rotations occur around the shared socket.
  const pieces=[],blocks=[];
  for(let tile of tiles){
    const {width:w,height:h,data:b,x,y,id,label,from,to,type,count}=tile;
    const part={id,label,type,from,to,count,rects:[]};pieces.push(part);
    const step=(f===94&&id==='tailTip')?h:96;
    for(let j=0;j<h;j+=step){
      let x0=w,y0=h,x1=-1,y1=-1;
      for(let v=j;v<Math.min(j+step,h);v++)for(let u=0;u<w;u++)if(b[4*(v*w+u)+3]){
        x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v)
      }
      if(x1<x0)continue;
      blocks.push({part,x0,y0,w:x1+1-x0,h:y1+1-y0,tile});
    }
  }
  const width=Math.max(1024,Math.ceil(Math.max(...blocks.map(v=>v.w+4))/64)*64);
  const skyline=new Uint16Array(width);let total=0;
  for(let item of blocks.sort((a,b)=>b.h-a.h||b.w-a.w)){
    const {tile:{x,y},x0,y0,w,h,part}=item;
    let min=1e6,left=0;
    for(let s=0;s<=width-w-4;){
      let m=0;for(let i=s;i<s+w+4;i++)m=Math.max(m,skyline[i]);
      if(m<min){min=m;left=s}
      if(m===0)break;
      s++;while(s<width&&skyline[s]===skyline[s-1])s++;
    }
    item.X=left+2;item.Y=min+2;skyline.fill(min+h+4,left,left+w+4);total=Math.max(total,min+h+4);
    part.rects.push([item.X,item.Y,w,h,x+x0,y+y0])
  }
  const height=(total+1)&~1,buf=Buffer.alloc(width*height*4);
  for(let {x0,y0,w,h,X,Y,tile} of blocks)for(let i=0;i<h;i++){
    let start=4*((y0+i)*tile.width+x0);
    tile.data.copy(buf,4*((Y+i)*width+X),start,start+4*w);
  }
  const file='atlas/'+pad(f)+'.webp';
  ff(['-pix_fmt','rgba','-s',width+'x'+height,'-f','rawvideo','-i','-','-frames:v','1','-c:v','libwebp','-lossless','1','-compression_level','3','-quality','75','rig/'+file],{input:buf});
  return {file,width,height,pieces}
}
const arg=process.argv.slice(2).map(Number),tasks=arg.length?arg:keys;
const model={name:plan.name,gate:[W,H],display:[1240,952,64,102],fps:24,frames:96,source:'attack-source.json',parent,production,keys:[],views:{}};
let start=Date.now(),count=0;
for(let f of tasks){
 const pose=views[f];extend(pose);
 const src=frame(f),matte=cut(pose,src),{tiles,links,owner}=separate(pose,matte);
 const page=atlas(tiles,f);
 // Fully invisible attachment pairs are omitted, not certified as passing probes.
 let active=links.filter(r=>r.slice(1).every(k=>page.pieces.some(t=>t.id===k)));
 const base={};for(let n of Object.values(parent))base[n]=traces[f][n];
 const c=pose.handed;base['sword_'+c]=traces[f]['sword_'+c];
 model.views[f]={...page,...pose,joints:active,bind:base};
 model.keys.push(f);
 count+=tiles.length;
 if(arg.length||[0,10,13,14,22,24,38,45,58,62,69,70,90].includes(f)){
    png('work/check/'+pad(f)+'.png',W,H,matte.rgba);
    const colors=['715444','512573','5851b7','314f69','726786','a37c5c','6a5167','65466c','9d6885','b27061','a091a5','4491ad','75a9bb','51938a','4d7d55','75842a','9a463b','ce5040','55777e','2f899f','587c84','858b46','b16b80','b99057','ad7d4a','b24764','485887','c9ac79','c56293','f17036','c09836','ce5627','c97221','f8c4ae','a9f1d8','d36243'];
    const rgb=Buffer.alloc(W*H*4);for(let i=0;i<owner.length;i++){
     if(!owner[i])continue;let n=parseInt(colors[owner[i]-1],16);let a=matte.rgba[4*i+3];
     for(let j=0;j<3;j++)rgb[4*i+j]=Math.round((n>>(16-j*8)&255)*.68+matte.rgba[4*i+j]*.32);
     rgb[4*i+3]=a
    }
    png('work/check/'+pad(f)+'-plate.png',W,H,rgb)
 }
 if(arg.length||model.keys.length%10===0)console.log(pad(f),tiles.length,links.length,active.length,page.width,page.height,Date.now()-start);
}
write(arg.length?'work/pilot.json':'work/atlas.json',model,0);
console.log('atlas',count,'pieces',Math.round(Object.values(model.views).reduce((k,v)=>k+v.width*v.height*4,0)/1048576),'MiB RGBA',Date.now()-start,'ms');
if(!arg.length){
 ff(['-i',require('./source.cjs').ref,'-vf','scale=912:684:flags=lanczos','-q:v','2','-frames:v','97','-start_number','0','work/src/F%02d.jpg']);
 write('work/alpha-settings.json',profile)
}

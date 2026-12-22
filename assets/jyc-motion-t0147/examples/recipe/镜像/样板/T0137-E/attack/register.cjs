const {fs,json,write}=require('./source.cjs');
const read=n=>fs.readFileSync(n,'utf8');
const base=read('../../../角色骨骼动画-T0133-B1/src/actor-rig.js');
const b2=read('../../T0137-A/rig.js'),core=b2.slice(b2.indexOf(' function matrix('),b2.indexOf(' const part=id'));
if(!core.includes('return [a,q,c,d,'))throw Error('B2 contract changed');
const api=base+'\nconst leading=new Map(),need=(x,t)=>{if(!x)throw Error(t)};\n'+core+'\n'+read('player.js');
const src=json('rig/attack-source.json'),rig=Function(base+';return actorRig')()({bones:src.bones,slots:[],clip:src.clip,duration:4});
const model=json('work/atlas.json');
for(let view of Object.values(model.views)){
  rig.sample(view.f/24,false);view.local={};view.plant={};
  for(let [id,[x,y]]of Object.entries(view.points)){
    const c=view.handed;
    const bone=model.parent[id]||(id==='grip'?'grip_':'sword_')+c;
    const [a,b,k,d,h,l]=rig.poses[rig.boneIDs.get(bone)];
    const det=a*d-b*k,u=x-h-571,v=769-l-y;
    if(Math.abs(det)<1e-9)throw Error('bad bone '+bone);
    view.local[id]=[bone,+((u*d-k*v)/det).toFixed(10),+((a*v-b*u)/det).toFixed(10)];
    if(id.startsWith('toe')||id.startsWith('ankle'))view.plant[id]=[x,y];
  }
  delete view.bind;
}
// The last exposure repeats F94 in the film. The hanging lock closes the
// remaining distance halfway at F95. Body, face, grip and planted boots stay put.
const strandEnd=model.views[94].points.curl,firstEnd=model.views[0].points.curl;
model.production[95].offsets={curl:firstEnd.map((v,i)=>(v-strandEnd[i])/2)};
const player=Function(api+';return buildAttack')()(model,src);
for(let f=0;f<=96;f++){
 let {view,b,layers}=player.pose(f);
 for(let [k,p]of Object.entries(view.points)){
   const off=model.production[f%96].offsets?.[k]||[0,0];
   if(Math.hypot(b[k][0]-p[0]-off[0],b[k][1]-p[1]-off[1])>1e-6)throw Error('bad anchor '+f+' '+k);
 }
 if(layers.some(l=>!(f===95&&l.id==='tailTip')&&l.M.some((x,i)=>Math.abs(x-[1,0,0,1,0,0][i])>1e-6)))throw Error('deformed rest '+f)
}
fs.writeFileSync('rig/player.js',api);
write('rig/jyc-attack.json',model,0);
console.log('F0–96 bind OK',model.keys.length,'views,',src.bones.length,'bones');

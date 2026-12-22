// Reference labels only. No rig or preview inputs.
const I=require('../tools/io.cjs');
function labels(marks,B){
 let labels={};
 for(let [f,{points:p}] of Object.entries(marks)){
  const pix=I.load(B+I.file(f)),inside=(x,y)=>{let i=(y*1112+x)*4;return pix[i+1]-Math.max(pix[i],pix[i+2])<=6};
  const roi={},solid=[],open=[];
  const zone=(id,r,...points)=>{
    let xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    roi[id]=[Math.min(...xs)-r,Math.min(...ys)-r,Math.max(...xs)+r+1,Math.min(743,Math.max(...ys)+r+1)];
  };
  for(let side of ['A','B']){
   const k=p['knee'+side],a=p['ankle'+side],t=p[side==='A'?'toe':'toeB'];
   zone('sole'+side,32,a,t);zone('boot'+side,30,k,a);
   for(let [x,y]of [a,t,k])if(inside(x,y))solid.push([x,y])
  }
  zone('lining',32,p.hipA,p.hipB);zone('rear',31,p.tail,[510,553]);zone('front',27,[607,521],p.tab);
  zone('cross',20,p.kneeA,p.kneeB);
  for(let pt of [p.hipA,p.hipB,p.tail,p.tab])if(inside(...pt))solid.push(pt);
  for(let y of [574,606,634,665,690,706]){
   const line=[];
   for(let x=365;x<730;x++)if(inside(x,y))line.push(x);
   for(let j=1;j<line.length;j++)if(line[j]-line[j-1]>=8)open.push([Math.floor((line[j]+line[j-1])/2),y])
  }
  labels[f]={boxes:roi,solid,open}
 }
 return labels
}
module.exports=labels;

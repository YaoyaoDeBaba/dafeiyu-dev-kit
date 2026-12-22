const {keys,load,file,png,reference}=require('./io.cjs'),M=require('../src/metric.js'),ids=process.argv.length>2?process.argv.slice(2).map(Number):keys;
const ref=reference([...ids].sort((a,b)=>a-b));
for(let f of ids){
 let a=ref[f],b=load('stage1/snap-'+file(f)),P=M.mask(a,true),Q=M.mask(b,false);
 let z=Buffer.alloc(820*700*4),bins={};
 for(let y=0;y<700;y++)for(let x=0;x<410;x++){
    let u=x+342,v=y+75,i=(v*1112+u),j=(y*820+x)*4;
    if(Q[i])b.copy(z,j,4*i,4*i+4);else z.set([175,187,196,255],j)
    j+=410*4;
    if(P[i]&&Q[i]){for(let k=0;k<3;k++)z[j+k]=(a[4*i+k]+b[4*i+k])*.37;z[j+3]=255}
    else if(!P[i]&&!Q[i])z.set([28,35,48,255],j);
    else {z.set(P[i]?[22,255,246,255]:[255,109,82,255],j);
    if(M.area(u,v)){let k=v<326?'head':v<493?'arm':v<605?'hip':'leg';bins[k]??=[0,0];bins[k][Q[i]]++}}
 }
 console.log(f,bins);png('work/d'+f+'.png',820,700,z)
}

const I=require('../../tools/io.cjs'),D='T0137-D/Loop/',B=D+'data/',source='T0137-B2/';
const reg=I.read(B+'plan.json'),author=require('./poses.cjs');
if(reg.keys.join()!==Object.keys(author).join())throw Error('donor mismatch');
I.write(B+'author.json',author);
I.write(B+'split.lock.json',{lock:Object.fromEntries(['plan.json','author.json',...reg.keys.map(f=>I.file(f))].map(n=>[B+n,I.sha(B+n)]))});
function template(n){return I.fs.readFileSync(source+n,'utf8').replaceAll('\r','')}
const make=template('plates.cjs').replace("D='T0137-B2/'","D='T0137-D/Loop/'").replace("name=process.argv[2]||'event'","name='data'").replace("['event','next']","['data']");
if(!make.includes("D='T0137-D/Loop/'"))throw Error('output');
new Function('require',make)(n=>n==='../tools/io.cjs'?I:require(n));
const take=I.read(B+'take.json'),job=I.read(B+'job.json');
take.keys.push({...structuredClone(take.keys[0]),at:75});take.id='jyc-run';take.cycle={start:57,endExclusive:75};
I.write(B+'take.json',take);
Object.assign(job,{keyBudget:15,mode:'seen-regression',holdout:[],closure:75});
I.write(B+'job.json',job);
// Suppress the studio floor's green shadow at the toe and retain the fading flame rim.
const mat=I.read(B+'materials.json');
Object.assign(mat.key,{shadowBelow:721,shadowLow:0,shadowHigh:9,greenHigh:13,darkOffset:38});
Object.assign(mat.fire,{redBias:25,redRange:40,greenExcessMin:-30,greenBias:13,greenRange:13});
const warm=Object.values(I.read('T0137-A/materials.json').warmByTag)[0];
for(let f of reg.keys)mat.warmByTag[f+':blade']={...warm,origin:[719,401],fade:[40,30],sampleMinX:711,redBias:33,redRange:85,redGain:93,redCeiling:252,greenGain:3,blueGain:9,greenAbove:121,alphaBelow:252};
I.write(B+'materials.json',mat);
const marks=I.read(B+'key-labels.json');
for(let f of reg.holdout)marks[f]=structuredClone(marks[f-1]);
I.write(B+'marks.json',marks);
I.write(B+'calibration.json',require('../../T0137-B2/calibrate.cjs')(marks,B));
const split=template('split.mjs').replace("'../tools/io.cjs'","'../../tools/io.cjs'").replace("['event','next']","['data']").replace("name==='next'","name==='data'").replace("B='T0137-B2/'","B='T0137-D/Loop/'");
if(!split.includes("B='T0137-D/Loop/'"))throw Error('output');
// Only areas covered by the fist may receive the textile underpaint. Keep source gold outside it.
const protect=`for(const c of Object.values(cuts))if(c.paint)for(const op of c.paint){
  g.clearRect(0,0,W,H);g.fill(new Path2D(op.path));g.globalCompositeOperation='destination-in';g.fill(new Path2D(cuts.palm.path));g.globalCompositeOperation='source-over';
  const m=g.getImageData(0,0,W,H).data;
  let path='';
  for(let y=0;y<H;y++){let t=-1;for(let x=0;x<=W;x++){
    let present=x<W&&m[(y*W+x)*4+3]===255;
    if(present&&t<0)t=x;
    if(!present&&t>=0){path+='M'+(t+x0)+' '+(y+y0)+'H'+(x+x0)+'v1H'+(t+x0)+'Z';t=-1}
  }}
  op.path=path||'M0 0Z'
 }
 return cuts`;
I.fs.writeFileSync(D+'split.mjs',split.slice(0,split.lastIndexOf('return cuts'))+protect+'\n}\n');
console.log(take.id,reg.keys.length,'donors',take.keys.length,'keys, incl. return');

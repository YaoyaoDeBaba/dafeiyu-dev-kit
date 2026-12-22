// Local extension points into the validated A renderer. Fail closed on a changed template.
import I from '../tools/io.cjs';
import {ensure,loadRig} from '../T0137-A/driver.mjs';
export const dir='T0137-B2/',prev='T0137-B/';
export const rule=I.read(dir+'rules.json');
// Reuse only the previous step's *geometry* as a curvature prior. No new texture donors or timing keys.
const curve=Object.values(I.read('validation/combined-marks.json')).map(({points:p})=>({
  palm:p.fist,wrist:p.wristA,elbow:p.elbowA,ankle:p.ankleA,ankleB:p.ankleB,mouth:p.kneeA,mouthB:p.kneeB
}));
ensure(curve.length===19,'prior limited to the old development stride');
function extend(code,from,to){
 ensure(code.split(from).length===2,'incompatible playback template at '+from);return code.replace(from,to)
}
function playback(){
 ensure(I.sha('T0137-A/animation.js')==='693ecb75100d04bd8c9957bdb17b42aa0206b4a41149f14d31c20e2b6227a904','unexpected A template');
 let s=I.fs.readFileSync('T0137-A/animation.js','utf8');
 s=extend(s,'function animator(R,take)','function controlled(R,take,hooks)');
 s=extend(s,'const b=pose(n),stack=','const b=hooks.jointCurve(pose(n),n),stack=');
 s=extend(s,'stack.map(id=>layer(id,b,n))','stack.map(id=>layer(id,b,hooks.view(id,n,C)))');
 return extend(s,'R.draw(b,{layers});','hooks.plant(b,layers,n);hooks.draw(b,layers,n);')
}
export function prepare(job){
 const {character:c,take}=job.conf;
 // Three-point boot plane: ankle and two sides of the mouth. The original socket is their midpoint.
 c.planes=[];
 for(const l of rule.limbs){
   c.planes.push({part:l.boot,point:l.mouth,end:l.ankle,tip:l.rim,lip:l.lip,guide:l.guide});
   for(const [id,d]of Object.entries(c.donors)){
     const p=d.points,m=p[l.mouth],e=p[l.ankle],len=Math.hypot(e[0]-m[0],e[1]-m[1]);
     ensure(len>10,'collapsed shin '+id);
     const profile=d.mounts?.[l.name]||{},wide=profile.halfWidth??24,lean=profile.shear??0;
     ensure(wide>=12&&wide<=40&&Math.abs(lean)<wide,'invalid lip width or tilt');
     const x=((e[1]-m[1])*wide+(e[0]-m[0])*lean)/len,y=(-(e[0]-m[0])*wide+(e[1]-m[1])*lean)/len;
     p[l.rim]=[m[0]+x,m[1]+y];p[l.lip]=[m[0]-x,m[1]-y];
   }
 }
 c.parts.hair.mode='distance';c.parts.train.mode='sections';c.parts.flap.mode='sections';
 c.buffers.sections=[496,436,258,141,80];
 // Remap a change of facing to a small window near the crossing rather than dragging both poses.
 for(let i=0;i<take.keys.length-1;i++){
    const cur=take.keys[i],next=take.keys[i+1],p=c.donors[cur.pose].points,q=c.donors[next.pose].points;
    const opening=a=>Math.abs(a.ankle[0]-a.ankleB[0])+Math.abs(a.ankle[1]-a.ankleB[1]);
    const front=k=>k.order.indexOf('flap')>k.order.indexOf('boot');
    // At a depth crossing, register the incoming view at the handoff rather than dragging the old hem.
    const primary=front(cur)!==front(next)?'left':opening(p)<opening(q)?'left':'right';
    const transition={};
    for(let id of ['boot','sole','thigh','rearBoot','rearSole','rearThigh','waistA','waistB'])transition[id]={duration:.49};
    for(let id of ['palm','head','grip','blade','cuff','guard','hair','skirt','sleeve','train','flap'])transition[id]={duration:.49};
    cur.next={primary,transition,...cur.exposure}
 }
}
export async function assemble(api,t,plan,viewOnly=false){
 prepare(t);
 await loadRig(api,t);
 const code=['solve.js','cover.js',...viewOnly?[]:['inspect.js']].map(f=>api.read(dir+f)).join('\n');
 const setup=playback()+'\n'+code+'\n'+
 'const plan='+JSON.stringify(plan)+',rule='+JSON.stringify({...rule,curve})+';'+
 'const cleaned=cleanViews(live.R,rule);const clip=makeStride(live.R,cfg.take,plan,rule,controlled);'+
 'Object.assign(live,{cleaned,clip,seq:clip,inspectMotion:typeof inspectMotion==="function"?inspectMotion:null,plan,rule});return true';
 await api.ev('(()=>{'+setup+'})()')
}
export async function monitor(api,contacts){
 await api.ev('('+function(contacts){
   const {R,seq,inspectMotion}=live,inst=inspectMotion(R,seq,{contacts});
   live.inspector=inst;
   live.seq={...seq,frame(f){
     const s=seq.frame(f);inst.sample(f,s,window.refBank?.[f]||null);
     if(Number.isInteger(f))live.actual[f]=s.actual;
     return s
   }};live.actual={};return true
 }+')('+JSON.stringify(contacts)+')')
}
export async function finish(api){
 return api.ev('(()=>{const {R,inspector,clip,cleaned,actual}=live;live.seq=clip;return {inspection:inspector.finish(),diagnostics:clip.diagnostics,cleaned,actual}})()')
}
export async function check(api,t,full){
 return api.ev('('+function(rate){
    let seam=0,math=0,straight=0,det=Infinity,failed=0,issues=[],samples=0;
    const {seq,plan,R}=live,keys=seq.controls,holds=[];
    const times=rate?Array.from({length:(keys.at(-1)-keys[0])*rate+1},(_,n)=>keys[0]+n/rate):keys;
    for(let f of times){
       let {test:t}=seq.frame(f);
       samples++;math=Math.max(math,t.math);seam=Math.max(seam,t.boundary);straight=Math.max(straight,t.straight);det=Math.min(det,t.det);
       if(!(t.math<=.1&&t.boundary<=1&&t.straight<1e-6&&t.det>0)){
         failed++;if(issues.length<5)issues.push({f,joints:t.joints.filter(j=>j.seam>1||j.math>.1)})
       }
    }
    for(const h of plan.runs)if(h.last>h.first){
       function grab(f){seq.frame(f);return R.ctx(R.surface).getImageData(0,0,R.W,R.H).data}
       let a=grab(h.first),bad=0;
       for(let f=h.first+.5;f<=h.last;f+=.5){let b=grab(f);for(let i=0;i<a.length;i++)bad+=+(a[i]!==b[i])}
       holds.push([h.first,h.last,bad])
    }
    return {samples,math,seam,straight,det,failed,issues,holds,pass:!failed&&holds.every(h=>!h[2]),supports:seq.diagnostics.supports}
 }+')('+(full?t.steps:0)+')')
}

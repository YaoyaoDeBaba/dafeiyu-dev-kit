// Compile endpoint controls into a parent-relative 2-D skeleton. All dimensions are in source pixels.
// Direct edits to rig/keys.json drive entire chains. Binds, segmentation and mesh weights stay independent.
const {read,write,keys}=require('./io.cjs'),R=read('rig/regions.json'),pose=read('rig/keys.json');
const parent={
 buckle:null,sternum:'buckle',collar:'sternum',chin:'collar',ear:'chin',eye:'chin',tie:'chin',fall:'tie',curl:'fall',
 shoulderA:'sternum',elbowA:'shoulderA',wristA:'elbowA',fist:'wristA',
 shoulderB:'sternum',elbowB:'shoulderB',wristB:'elbowB',grip:'wristB',tip:'grip',
 hipA:'buckle',kneeA:'hipA',ankleA:'kneeA',toeA:'ankleA',hipB:'buckle',kneeB:'hipB',ankleB:'kneeB',toeB:'ankleB',
 hem:'buckle',train:'hem',tab:'buckle',ribbon:'tab',shoulderTrim:'shoulderB',neckTop:'chin',nape:'collar'
};
const score=[];const p=(a,b)=>a.map((v,k)=>v+b[k]);
const extra=read('rig/style.json');
for(let [i,f]of keys.entries()){
 const a=pose[f],v=extra[i],pick=(X,Y)=>[a.chin[0]+X-651,a.chin[1]+Y-341];
 a.sternum=p(a.buckle,[-10,-66]);a.collar=pick(619,349);a.neckTop=pick(614,323);a.nape=pick(606,338);a.tie=pick(580,145);
 a.fall=v.fall;a.curl=v.curl;a.train=v.train;a.hem=p(a.buckle,[-86,30]);
 a.ribbon=v.tab;a.tab=p(a.buckle,[-26,30]);a.shoulderTrim=p(a.collar,v.plate);
 for(let s of ['A','B']){let r=v['toe'+s]*Math.PI/180;a['toe'+s]=p(a['ankle'+s],[55*Math.cos(r),55*Math.sin(r)])}
 let delta={};for(let [k,pr]of Object.entries(parent))delta[k]=pr?a[k].map((z,d)=>z-a[pr][d]):a[k];
 score.push({f,delta,turn:v.turn,lace:v.lace})
}
const layers=[];
function rigid(name,img,from,srcA,to,srcB,w=1,opts={}){
 layers.push({name,img,from,srcA,to,srcB,w,...opts})
}
function pin(name,img,from,srcA,opts={}){layers.push({name,img,from,srcA,...opts})}
pin('ponytail','plume','tie',[580,145],{curve:'plume'});
rigid('innerCoat','lining','hem',[523,513],'train',[394,605],1.08,{curve:'lining'});
rigid('backSkirt','tail','hem',[537,494],'train',[394,605],1.03,{curve:'tail'});
function leg(s){
 const h='hip'+s,k='knee'+s,u='ankle'+s,v='toe'+s;
 rigid('thigh'+s,'thigh',h,[40,30],k,[40,108],s==='A'?.96:.91);
 rigid('boot'+s,'sole',u,[619,707],v,[674,707],1,{curve:'shoe'});
 rigid('shin'+s,'greave',k,[604,609],u,[636,700],s==='A'?.99:1,{curve:'shin'});
}
leg('B');
rigid('farSleeve','fabric','shoulderB',[40,24.5],'elbowB',[40,108],.67);
pin('farElbow','patch','elbowB',[33,33],{factor:.72});
rigid('farCuff','farBracer','elbowB',[663,427],'wristB',[687,466],1);

rigid('torso','chest','sternum',[611,400],'buckle',[621,466],1,{curve:'torso'});
pin('farGuard','farPlate','shoulderTrim',[643,350],{curve:'plate'});
pin('neck','throat','chin',[651,341]);
pin('lapels','collar','chin',[651,341],{curve:'collar'});
rigid('tabard','sash','tab',[597,494],'ribbon',[606,630],.92,{curve:'tab'});
rigid('tabReverse','reverse','tab',[597,494],'ribbon',[606,630],.92,{curve:'tab',turnOver:true});
leg('A');
pin('hipGuard','waist','buckle',[621,466],{curve:'belt'});
pin('nearLappet','skirt','buckle',[623,464],{curve:'belt'});
rigid('nearSleeve','fabric','shoulderA',[40,26],'elbowA',[40,107],.80);
pin('elbow','patch','elbowA',[33,33],{factor:.79});
pin('nearGuard','shoulder','shoulderA',[570,364],{curve:'pauldron'});
rigid('cuff','bracer','elbowA',[488,414],'wristA',[474,460],1);
rigid('backOfHand','fist','wristA',[593,445],'fist',[611,449],1,{fixed:true});
rigid('handBack','fistBack','wristA',[474,460],'fist',[470,478],1,{fixed:true,turnOver:true});
rigid('blade','sword','grip',[665,472],'tip',[939,649]);
rigid('holdingHand','grip','wristB',[654,463],'grip',[665,472],1,{fixed:true});
pin('head','face','chin',[651,341],{curve:'face'});
write('rig/runner.json',{name:'run_D_00_18',fps:24,rest:[1112,834],parent,score,layers,regions:R,holds:[2,10,14]});
console.log('bones',Object.keys(parent).length,'layers',layers.length);

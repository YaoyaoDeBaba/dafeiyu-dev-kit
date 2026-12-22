'use strict';
// F7 and F59 have the same open-eye phase. Only exposures F7..58 play.
const source=require('./survey.json');
const config={id:'idle',character:'姜月初',title:'持刀待机',subtitle:'呼吸 · 单循环',source:source.source,sha256:source.sha256,width:1280,height:720,
 start:7,frames:52,fps:24,bounds:[250,0,1050,720],pageWidth:800,columns:4,rows:4,repeats:4,
 hand:'B',H:200,independentLabels:false,maskGreen:6,events:[0,2,3,4,5,7,9,11,13,17,24,32,41,47,48,51],
 motion:{mae:3.2,outline:.012,detail:.04},
 material:{screen:{bands:[[242,270],[1035,1062]],redDrop:55,blueDrop:56},key:{greenLow:1,greenHigh:16,darkOffset:18,darkBase:54,shadowBelow:664,shadowLow:1,shadowHigh:14}},
 show:[[0,'起势 · 左手持刀'],[6,'闭眼 · 发尾回摆'],[24,'抬肩 · 衣摆扬起'],[41,'呼吸回落 · 刀焰']],
 detail:[[0,'下颌、前领和肩甲',[551,202,200,160]],[6,'闭眼与鬓发',[566,120,203,142]],[24,'左腕、虎口和刀镡',[721,370,132,130]],[38,'膝甲、裙摆和靴口',[558,485,192,165]]],
 chains:[['pelvis','waist','neck','jaw','ear','eye'],['jaw','tie','tailTop','tailMiddle','tailFork','curl'],['neck','shoulderA','crestA','elbowA','wristA','palmA'],['neck','shoulderB','crestB','elbowB','wristB','grip'],
 ['pelvis','hipA','kneeA','ankleA','heelA','toeA'],['pelvis','hipB','kneeB','ankleB','heelB','toeB'],['pelvis','lap','apron'],['pelvis','fold','trail','sweep'],['grip','guard','blade','tip']],
 ground:[['heelA','toeA'],['heelB','toeB']],weapon:['hilt','steel','ember']};
// Base pose and moving hierarchy are separate. A grip rotation carries
// the guard, blade, ember and tip together without moving the wrist socket.
config.editProbe={root:'grip',end:'tip',degrees:-8,distal:['guard','blade','tip','spark']};
config.parent={pelvis:null};
for(const path of config.chains)for(let i=1;i<path.length;i++)config.parent[path[i]]=path[i-1];
// Cuffs follow the arm axis. The shoulder trim is a child branch.
Object.assign(config.parent,{elbowA:'shoulderA',elbowB:'shoulderB'});
Object.assign(config.parent,{chin:'jaw',scalp:'tie',buckle:'waist',tab:'pelvis',flap:'pelvis',rearB:'pelvis',tabB:'rearB',spark:'blade'});
const track=require('./tracks.cjs'),cut=require('./cut.cjs'),surface=require('./surface.cjs'),label=require('./label.cjs');
let reference,latest;
function refine(f,data,raw){
 if(f===0)reference=raw;
 latest=track(f,raw,reference);surface(f,data,raw,latest)
}
function pose(){return cut(latest)}
module.exports={config,refine,pose,label};

// Synthetic articulated blocks in a measured green field. Unit test only.
const config={id:'fixture',character:'装配自检',title:'连接测试',subtitle:'几何小样',start:0,frames:6,fps:24,width:320,height:240,bounds:[0,0,320,240],pageWidth:320,keys:[0,2,4],events:[0,2,4],repeats:2,
 material:{screen:{rgb:[22,200,22]},key:{greenLow:1,greenHigh:14,shadowBelow:240}},
 chains:[['top','middle','low','base'],['heel','toe']],ground:[['heel','toe']],hand:'B',weapon:['bar'],
 show:[[0,'初始'],[2,'转向'],[4,'回摆'],[5,'停顿']],
 detail:[[0,'上部',[120,50,65,55]],[2,'中部',[125,85,65,55]],[4,'下部',[125,155,65,55]]],
 parent:{top:null,middle:'top',low:'middle',base:'low',heel:'base',toe:'heel',grip:'middle',tip:'grip'},
 editProbe:{root:'grip',end:'tip',degrees:-8,distal:['tip']},
 H:60,maskGreen:6,independentLabels:true};
function fixture(f){
 const b=Buffer.alloc(320*240*4),offset=f<2?0:f<4?3:0;
 for(let y=0;y<240;y++)for(let x=0;x<320;x++){
   const piece=x>=130&&x<190&&y>=35&&y<205;
   const rgb=piece?(y<90?[237,173,135]:y<135?[65,30,25]:[120,37,26]):x>=190&&x<237+offset&&y>=109&&y<121?[242,164,32]:[22,200,22];
   b.set([...rgb,255],(y*320+x)*4)
 }return b
}
const rect=(l,t,r,b)=>[[l,t],[r,t],[r,b],[l,b]];
function pose(f){
 const points={top:[160,35],middle:[160,90],low:[160,135],base:[160,205],heel:[130,205],toe:[190,205],grip:[190,115],tip:[f===2?240:237,115]};
 const parts=[['head','top','middle',rect(0,0,190,90)],['middle','middle','low',rect(0,90,190,135)],['leg','low','base',rect(0,135,190,240)],['bar','grip','tip',rect(190,0,320,240)]].map(([id,from,to,m])=>({id,from,to,kind:'hard',masks:[m]}));
 return {points,parts,joints:[['middle','head','middle'],['low','middle','leg']]}
}
function label(f){
 return {regions:{head:[127,30,192,91],arm:[186,104,248,124],leg:[124,132,197,210]},head:[128,30,192,105],body:[124,25,250,212],
  solid:[[145,75],[150,112],[178,170]],open:[[201,50],[201,145]],feet:[[131,192,156,214],[161,192,188,214]],floor:[204,204],markers:{middle:[160,90],low:[160,135]},neck:[[160,85,98]],hand:'B'}
}
module.exports={config,fixture,pose,label};

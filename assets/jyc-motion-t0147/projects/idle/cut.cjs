'use strict';
// X values refer to the 800px source review crop (full x minus 240).
// Receivers are listed first; the last visible piece owns each matching texel.
const poly=(...args)=>args.map(q=>[q[0]+240,q[1]]);
const box=(x,y,r,b)=>poly([x,y],[r,y],[r,b],[x,b]);
module.exports=function cut(b){
 const parts=[],joints=[],byName={};
 const part=(id,kind,from,to,masks,pivot)=>{
   const q={id,kind,from,to,masks,under:[]};if(pivot)q.pivot=pivot;
   parts.push(q);byName[id]=q;
 };
 function join(at,a,c){
   const [x,y]=b[at],size=2.2;joints.push([at,a,c]);
   // Socket guards never replace colour. They retain up to two original
   // opaque texels on each side, including behind the plate at the wrist.
   for(const k of [a,c])byName[k].under.push(box(x-size,y-size,x+size,y+size));
 }
 const P=b,dx=P.shoulderA[0]-381,dy=P.shoulderA[1]-301,
      xx=P.grip[0]-524,yy=P.grip[1]-440,lx=P.sweep[0]-275,ly=P.sweep[1]-627;
 const near=(x,y)=>[x+dx,y+dy],held=(x,y)=>[x+xx,y+yy];
 const [tx,ty]=b.tip;
 // The hair has its own continuous chain through the tie. Curled ends
 // and the thin outline are never keyed against the paper backing.
 part('hairEnd','cloth','tailFork','curl',[box(0,423,323,621)]);
 part('hairLower','cloth','tailMiddle','tailFork',[box(0,346,329,423)]);
 part('hairMiddle','cloth','tailTop','tailMiddle',[box(0,215,347,346)]);
 part('hairRoot','cloth','tie','tailTop',[box(0,0,443,215)]);
 part('coatBack','cloth','pelvis','fold',[poly([378,382],[486,390],[538,476],[578,626],[435,645],[380,649],[290+lx,663],[241+lx*.9,648],
    [215+lx*.8,560+ly],[286+lx*.69,520+ly*.86],[323+lx*.36,477+ly*.7],[335,469])],'rearB');
 part('coatTail','cloth','fold','trail',[poly([362,448],[380,468],[358+lx*.37,525],[326+lx*.5,561],P.trail,[256+lx*.77,589+ly*.65],
     [231+lx*.62,563+ly*.87],[295+lx*.4,502+ly*.58],[322,476])]);
 part('coatTip','cloth','trail','sweep',[poly([208+lx*.7,576+ly*.70],[302+lx*.74,522+ly*.45],P.trail,[341+lx*.28,553],[321+lx*.43,591],
     [288+lx*.95,655],[206+lx*.78,637+ly*.55])]);
 part('rearFlare','cloth','rearB','tabB',[poly([486,451],[515,462],[582,570],[566,635],[508,630],[476,572])]);
 part('farHip','cloth','pelvis','hipB',[poly([409,383],[486,385],[506,438],[503,478],[461,488],[415,463])]);
 part('farThigh','joint','hipB','kneeB',[poly([447,459],P.hipB,[502,470],[500,524],P.kneeB,[453,564])]);
 part('farGreave','hard','kneeB','ankleB',[poly([441,573],[492,531],[505,516],[497,574],[491,609],[497,645],[497,654],[421,654])]);
 part('farBoot','hard','ankleB','toeB',[box(406,649,545,720)]);
 part('nearThigh','joint','hipA','kneeA',[poly([362,459],[431,452],[434,485],[409,542],[399,554],[375,568],[362,553],[374,502])]);
 part('nearGreave','hard','kneeA','ankleA',[poly([335,632],[361,573],[368,556],[364,531],[371,518],[380,534],P.kneeA,[396,531],[406,540],
   [401,563],[387,595],[365,640],[359,658],[318,657])]);
 part('nearBoot','hard','ankleA','toeA',[poly([270,651],[372,651],[393,678],[393,720],[263,720])]);
 const dd=P.apron[0]-428;
 part('apron','cloth','lap','apron',[poly([429,411],[480,435],[483+dd*.12,507],[491+dd*.16,566],[482+dd*.55,607],
    [453+dd*.79,610],[415+dd,625],[421+dd*.8,573],[430+dd*.3,508])]);
 part('tasset','cloth','pelvis','hipA',[poly([382,390],[445,393],[430,432],[411,463],[395,476],[367,481],[342,473],[353,450])],'fold');
 part('hipGuard','hard','pelvis','lap',[poly([395,387],[483,380],[509,431],[487,417],[465,460],[427,426],[387,443],[358,446],[367,424])]);
 part('trunk','cloth','waist','neck',[poly(near(350,271),near(390,265),P.neck,[475,274],[495,345],[488,380],[397,388],[379,350],near(351,345))],'shoulderA');
 part('farSleeve','cloth','shoulderB','elbowB',[poly([468,279],[531,309],[529,392],P.elbowB,[483,390],[482,361],[489,337])],'crestB');
 part('farPlate','hard','shoulderB','crestB',[poly([448+dx,274+dy],P.shoulderB,[482,325],[490,345],[520,337],[492,282],[476,266])]);
 part('farCuff','hard','elbowB','wristB',[poly([482,382],P.elbowB,[518,370],[541,417],P.wristB,[504,428])]);
 part('farPalm','joint','wristB','grip',[poly(held(497,421),P.wristB,held(539,410),held(540,438),held(534,459),held(511,451))]);
 part('belt','hard','waist','pelvis',[poly([389,363],P.waist,[465,357],[486,361],[489,397],[458,398],[420,394],[385,398])]);
 part('nearSleeve','cloth','shoulderA','elbowA',[poly(near(323,302),P.shoulderA,near(387,332),near(387,355),near(382,395),near(355,405),P.elbowA,
    near(307,392),near(301,359))],'crestA');
 part('nearCuff','hard','elbowA','wristA',[poly(near(321,383),P.elbowA,near(361,392),[368,390],[353,P.wristA[1]+5],P.wristA,[302,444])]);
 part('nearPalm','joint','wristA','palmA',[poly([298,P.wristA[1]+3],P.wristA,[352,P.wristA[1]-3],[354,464],[339,481],[299,482])]);
 part('pauldron','hard','shoulderA','crestA',[poly(near(301,317),near(345,269),near(367,260),near(395,278),near(396,305),near(385,332),
    near(369,331),near(363,342),P.crestA,near(316,351),near(306,348))]);
 part('collar','cloth','neck','shoulderB',[poly(near(365,250),near(383,237),near(429,255),near(459,278),P.shoulderB,near(472,312),
    near(452,300),near(413,280),near(389,276))],'jaw');
 part('face','hard','jaw','tie',[poly([414,28],P.tie,[348,82],[324,112],[318,155],[322,202],[337,242],[366,273],
    [394+dx,277+dy],[384+dx,249+dy],P.jaw,[435+dx,272+dy],[451+dx,271+dy],[474+dx,274+dy],[482+dx,289+dy],[540,268],[558,53],[441,28])]);
 // Handle terminates at the grip. The metal guard and blade stay separate
 // from emissive pixels and the wrist. One equipment slot can hide all three.
 part('ember','light','guard','tip',[poly(held(538,420),[565,368],[797,386],[801,709],[600,709],[550,540],held(516,510),held(509,482))]);
 part('steel','hard','guard','tip',[poly(held(544,461),held(576,459),held(608,506),[tx-41,ty-86],[tx-11,ty-29],
     [tx+2,ty+2],[tx-42,ty-25],[tx-78,ty-58],held(551,506),held(533,488))]);
 part('hilt','hard','grip','guard',[poly(held(508,458),held(516,459),held(521,448),held(521,440),held(525,434),held(528,434),held(532,437),held(536,435),held(544,426),held(560,427),
     held(574,414),held(586,443),held(595,449),held(583,456),held(590,472),held(599,487),held(585,485),held(567,506),
     held(546,510),held(524,492),held(508,487))]);
 const path=(...values)=>{for(let j=1;j+1<values.length;j+=2)join(values[j],values[j-1],values[j+1])};
 path('hairEnd','tailFork','hairLower','tailMiddle','hairMiddle','tailTop','hairRoot','tie','face','jaw','collar','neck','trunk','waist','belt','pelvis','hipGuard','lap','apron');
 path('trunk','shoulderA','pauldron','crestA','nearSleeve','elbowA','nearCuff','wristA','nearPalm');
 path('collar','shoulderB','farPlate','crestB','farSleeve','elbowB','farCuff','wristB','farPalm','grip','hilt','guard','steel');
 join('guard','hilt','ember');
 path('belt','pelvis','tasset','hipA','nearThigh','kneeA','nearGreave','ankleA','nearBoot');
 path('belt','pelvis','farHip','hipB','farThigh','kneeB','farGreave','ankleB','farBoot');
 path('tasset','fold','coatBack','rearB','rearFlare');
 path('coatBack','fold','coatTail','trail','coatTip');
 const points=Object.fromEntries(Object.entries(b).map(([id,[x,y]])=>[id,[x+240,y]]));
 return {points,parts,joints,hidden:['hipB','rearB','tabB','fold']};
};

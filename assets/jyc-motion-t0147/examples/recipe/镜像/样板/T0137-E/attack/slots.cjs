// Editable visible-surface template. Anatomical right=A. Retain the original weapon slot
// names so the old hand switch can be evaluated without duplicating a blade.
const hard='H',soft='S',link='L';
function blueprint(view){
 const {points:b,side,handed:c,f,dropped}=view;
 const layers={},links=[];
 function add(id,label,type,from,to,r,bias=0){
    layers[id]={id,label,type,from,to,r,bias}
 }
 const pair=(p,i,j)=>{if(!layers[i]||!layers[j])throw Error('missing joint '+[p,i,j]);links.push([p,i,j])};
 add('tailRoot','高束发髻',soft,'tie','sway',57,.08);
 add('tailMid','马尾中段',soft,'sway','strand',65,.12);
 add('tailTip','发梢',soft,'strand','curl',62,.13);
 pair('sway','tailRoot','tailMid');pair('strand','tailMid','tailTip');
 add('lining','后摆内衬',soft,'waist','hem',86,.25);
 add('rearCoat','侧摆金边',soft,'hipA','hem',38,-.13);
 add('thighB','左大腿',link,'hipB','kneeB',32,-.10); add('shinB','左胫甲',hard,'kneeB','ankleB',26,-.19);
 add('bootB','左足',hard,'ankleB','toeB',24,-.34);
 add('thighA','右大腿',link,'hipA','kneeA',31,-.16);add('shinA','右胫甲',hard,'kneeA','ankleA',25,-.25);
 add('bootA','右足',hard,'ankleA','toeA',23,-.38);
 add('hip','腰甲',hard,'belt','waist',55,-.08);
 add('tassetB','左裙甲',hard,'waist','hipB',31,-.16);add('tassetA','右裙甲',hard,'waist','hipA',33,-.21);
 add('apron','前摆',soft,'belt','flap',36,-.34);
 add('torso','胸衣',soft,'belt','chest',57,-.08);
 add('yoke','领肩',soft,'chest','nape',46,-.09);
 add('collar','颈与前领',link,'nape','collar',21,-.34);
 add('belt','束带',hard,'belt','waist',48,-.12);
 add('head','脸与鬓发',hard,'nape','face',111,-.46);
 add('hairpin','发冠',hard,'tie','crest',19,-.32);
 for(let j of ['B','A']){
  const side=j==='A'?'右':'左';
  add('bridge'+j,side+'肩衬',soft,'chest','shoulder'+j,29,-.09);
  add('upper'+j,side+'衣袖',soft,'shoulder'+j,'elbow'+j,30,-.29);
  add('pauldron'+j,side+'肩甲',hard,'shoulder'+j,'plate'+j,35,-.45);
  add('bracer'+j,side+'护腕',hard,'elbow'+j,'wrist'+j,22,-.35);
  add('hand'+j,side+(j===c?'握拳':'手掌'),hard,'wrist'+j,'palm'+j,20,-.63);
  pair('hip'+j,'tasset'+j,'thigh'+j);pair('knee'+j,'thigh'+j,'shin'+j);pair('ankle'+j,'shin'+j,'boot'+j);
  pair('shoulder'+j,'bridge'+j,'pauldron'+j);
  pair('shoulder'+j,'upper'+j,'pauldron'+j);pair('elbow'+j,'upper'+j,'bracer'+j);pair('wrist'+j,'bracer'+j,'hand'+j)
 }
 add('handle_'+c,'刀柄',hard,'palm'+c,'pommel',14,-.3);
 add('guard_'+c,'护手',hard,'palm'+c,'hilt',28,-.25);
 add('blade_'+c,'刀身',hard,'hilt','tip',27,-.33);
 add('edge_'+c,'刃焰',soft,'hilt','tip',58,.04);
 add('trace','原片弧光',soft,'grip','tip',85,.14);
 pair('palm'+c,'hand'+c,'handle_'+c);pair('palm'+c,'hand'+c,'guard_'+c);
 pair('hilt','guard_'+c,'blade_'+c);
 pair('chest','yoke','torso');pair('nape','head','collar');pair('nape','yoke','collar');
 pair('belt','torso','hip');pair('belt','hip','belt');pair('waist','hip','tassetA');pair('waist','hip','tassetB');
 const order=['tailTip','tailMid','tailRoot','lining','rearCoat','bridgeB','upperB','bracerB','pauldronB','thighB','shinB','bootB','thighA','shinA','bootA','hip','torso','yoke','collar','tassetB','tassetA','apron','belt','bridgeA','upperA','pauldronA','hairpin','head','bracerA','handle_'+c,'guard_'+c,'blade_'+c,'edge_'+c,'handB','handA','trace'];
 if(c==='B'){
    const far=order.splice(order.indexOf('handle_B'),5);
    order.splice(order.indexOf('thighB'),0,...far)
 }
 if(order.length!==Object.keys(layers).length||new Set(order).size!==order.length)throw Error('slot order');
 return {layers,links,order}
}
module.exports=blueprint;

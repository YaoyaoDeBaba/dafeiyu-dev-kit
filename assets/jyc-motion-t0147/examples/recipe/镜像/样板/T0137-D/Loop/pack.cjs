const I=require('../../tools/io.cjs'),D='T0137-D/Loop/',R=D+'rig/',model=I.read(R+'jyc-run.json'),ref=I.read(R+'compare.json');
const src=(p,t)=>'data:image/'+t+';base64,'+I.fs.readFileSync(R+p).toString('base64');
const images=Object.fromEntries(Object.entries(model.views).map(([k,v])=>[k,src(v.file,'png')]));
const originals=Object.fromEntries(Object.entries(ref).map(([k,v])=>[k,src(v,'jpeg')]));
const feet=Object.fromEntries(I.read(D+'review.json').inspection.feet.map(r=>[r.f,{A:r.A,B:r.B}]));
const read=p=>I.fs.readFileSync(D+p,'utf8');
const out=read('viewer.html').replace('__DATA__',()=>JSON.stringify({model,images,originals,feet}).replaceAll('<','\\u003c')).replace('__STAGE__',()=>read('stage.js')).replace('__ENGINE__',()=>read('rig/player.js')).replace('__CONTROLLER__',()=>read('controls.js'));
I.fs.writeFileSync(D+'index.html',out);
console.log(I.sha(D+'index.html'),Buffer.byteLength(out));

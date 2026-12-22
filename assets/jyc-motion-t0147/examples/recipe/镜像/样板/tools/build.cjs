const {read,fs,file,sha,keys,frames}=require('./io.cjs');require('./reveal.cjs')();
const src=f=>fs.readFileSync('src/'+f,'utf8'),uri=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
let table=read('validation/all.json'),worst=frames.slice().sort((a,b)=>table[b].rank-table[a].rank).slice(0,5);
for(let v of Object.values(table)){delete v.pose;delete v.joints}
const DATA={keys,rig:read('rig/runner.json'),atlas:uri('rig/atlas.png'),table,worst,refs:frames.map(f=>uri((keys.includes(f)?'stage0/':'validation/')+file(f)))};
fs.writeFileSync('index.html',src('index.tmpl').replace('__DATA__',()=>JSON.stringify(DATA)).replace('__ENGINE__',()=>src('actor.js')).replace('__METER__',()=>src('metric.js')).replace('__UI__',()=>src('viewer.js')));
console.log('index.html',sha('index.html'),fs.statSync('index.html').size)

const fs=require('fs'),assert=require('assert/strict');
process.chdir(__dirname);
const text=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(text(p)),write=(p,t)=>fs.writeFileSync(p,t);
for(let name of process.argv.length>2?process.argv.slice(2):['run','attack']){
 const run=name==='run',D=run?'../T0137-D/Loop/':'../T0137-E/attack/';
 for(let mode of ['rig','plain']){
   const shared=mode==='rig',dir=name+'/'+mode+'/',file='jyc-'+name+'.json';
   let html=text(D+'index.html'),p=text(D+'rig/player.js'),model=json(dir+file);
   let old=p;
   if(shared){
     p=text('restore.js')+'\n'+p;
     if(run)p=p.replace('const img=new Image();img.src=urls[view];await img.decode();','const img=await restorePage(model,view,async key=>{const im=new Image();im.src=urls[key];await im.decode();return im});');
     else html=html.replace('entry.ready=decode(files[k]).then','entry.ready=(files===images?restorePage(model,k,id=>decode(files[id])):decode(files[k])).then');
   }
   if(run)p=text('run-decode.js')+'\n'+p.replace('async key=>{const im=new Image();im.src=urls[key];await im.decode();return im}','key=>readStraight(urls[key])').replace('const img=new Image();img.src=urls[view];await img.decode();','const img=await readStraight(urls[view]);');
   assert(html.includes(old));html=html.replace(old,()=>p);
   write(dir+'player.js',p);
   const header='<script id="bundle" type="application/json">',start=html.indexOf(header)+header.length,end=html.indexOf('</script>',start);assert(end>start);const m=[null,html.slice(start,end)];
   console.log(start,end);const data=JSON.parse(m[1]);data.model=model;
   console.log("data");for(let [key,v]of Object.entries(model.views))data.images[key]='data:image/webp;base64,'+fs.readFileSync(dir+v.file).toString('base64');
   if(!run){
     fs.mkdirSync(dir+'light',{recursive:true});for(const f of fs.readdirSync(D+'rig/light'))fs.copyFileSync(D+'rig/light/'+f,dir+'light/'+f);
     write(dir+'attack-source.json',JSON.stringify(json(D+'rig/attack-source.json')));
     data.source=json(dir+'attack-source.json')
   }
   html=html.slice(0,start)+JSON.stringify(data).replaceAll('<','\\u003c')+html.slice(end);
   write(name+'/'+mode+'.html',html);
   console.log(name,mode,html.length)
 }
}

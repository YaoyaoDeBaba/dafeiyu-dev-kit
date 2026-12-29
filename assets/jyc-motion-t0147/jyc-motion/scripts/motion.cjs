#!/usr/bin/env node
'use strict';
const C=require('./core.cjs'),{id,full,json,root,p,fs,sampleNames}=C;
const E=require('./examples.cjs');
const [cmd='help',a,b,...rest]=process.argv.slice(2);
const usage='node motion.cjs <doctor|inventory|baseline|manifest|check|survey|sample|preflight|build|export|measure|inspect|regions|review|viewer|viewer-check|optimize|restore|replay|bench|verify|deliver|audit> [action] [batch]\nNew jyc/2 review desk (offline, never overwrites sources):\n  viewer <action> <batch> <tag>\n  viewer --delivery <action> <version> <tag>\n  viewer --file <project-relative.html> <tag>\n  viewer-check <tag>   Test work/viewers/<tag>/index.html and WebP variants\nSee SKILL.md and references/commands.md. Use a fresh batch for every build.';
async function main(){
 if(cmd==='take')return require('./take.cjs').main(a,b,...rest);
 if(['help','--help','-h'].includes(cmd))return console.log(usage+'\n  take help    Reusable motion, exposure sheet and costume bindings\n  skin help    Offline wardrobe for T-0137-E (no video input)\n  film help    Sampled dragon attack with interchangeable sword / halberd / bare hands');
 if(cmd==='film')return require('./film.cjs').main(a,b,...rest);
 if(cmd==='skin')return require('./wardrobe.cjs').main(a,b,...rest);
 if(cmd==='viewer'){
   if(process.argv.length!==(a==='--delivery'?7:6))throw Error(usage);
   return require('./viewer.cjs').generate(a,b,...rest);
 }
 if(cmd==='viewer-check')return require('./viewer.cjs').test(id(a));
 if(cmd==='inventory')return E.acquire();
 if(cmd==='baseline')return console.log(E.audit());
 if(['doctor','manifest','check'].includes(cmd))return require('./check.cjs')[cmd](a,b);
 if(cmd==='survey')return require('./survey.cjs')(id(a),id(b));
 if(cmd==='sample'){id(a);return require('./action.cjs').sample(a,id(b),...rest)}
 id(a);id(b);
 if(['bench','regions'].includes(cmd)){
   if(Object.hasOwn(sampleNames,a))throw Error(cmd+' is for jyc/2 actions');
   return C.trace(C.actionDir(a,b),process.execPath,[p.join(__dirname,'edge.mjs'),cmd,a,b],root,cmd);
 }
 if(cmd==='inspect')return require('./inspect.cjs')(a,b);
 if(cmd==='preflight')return require('./preflight.cjs')(a,b,...rest);
 if(cmd==='build'&&Object.hasOwn(sampleNames,a))return E.rebuild(a,b);
 if(['build','export','measure','review','verify','deliver','audit'].includes(cmd))return require('./action.cjs')[cmd](a,b,...rest);
 if(['optimize','restore','replay'].includes(cmd))return require('./post.cjs')[cmd](a,b,...rest);
 throw Error(usage);
}
main().catch(e=>{console.error(e.stack||e);process.exitCode=1});

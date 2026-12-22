import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const root=path.resolve(import.meta.dirname,'..'),read=f=>fs.readFileSync(f,'utf8');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'jyc-test-'));
const exe=['C:/Program Files (x86)','C:/Program Files'].map(p=>p+'/Microsoft/Edge/Application/msedge.exe').find(p=>fs.existsSync(p));
const edge=spawn(exe,['--headless=new',...(process.argv.includes('--uncached')?['--disable-gpu-shader-disk-cache']:[]),'--disable-background-mode','--disable-background-timer-throttling','--no-first-run','--mute-audio','--disable-background-networking','--disable-features=msEdgeFirstRunExperience','--hide-scrollbars','--user-data-dir='+profile,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',windowsHide:true});
let seq=0; const waiters=new Map(); let ws;
function call(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;waiters.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})}
async function ev(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
const network=[],errors=[];
try{
  const f=profile+'/DevToolsActivePort'; for(let i=0;i<200&&!fs.existsSync(f);i++)await delay(100);
  const port=Number(fs.readFileSync(f,'utf8').split('\n')[0]);
  const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  ws.onerror=e=>console.error('transport',e.message);ws.onclose=e=>{if(waiters.size)console.error('closed',e.code,e.reason);for(const v of waiters.values())v.reject(Error('lost page response'))};
  ws.onmessage=({data})=>{const m=JSON.parse(data);
  if(m.method==='Network.requestWillBeSent'&&/^https?:/i.test(m.params.request.url))network.push(m.params.request.url);
  if(m.method==='Runtime.exceptionThrown'||(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error'))errors.push(m.method); if(m.method==='Runtime.exceptionThrown')console.log('EXC',m.params.exceptionDetails.exception?.description); if(m.method==='Runtime.consoleAPICalled' && m.params.type==='error')console.log('ERR',m.params.args.map(v=>v.value));if(m.method==='Log.entryAdded'&&m.params.entry.level!=='info')console.log(m.params.entry.text);if(m.id){const p=waiters.get(m.id);waiters.delete(m.id);if(p)m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}};
  await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no});
  await call('Log.enable');await call('Runtime.enable'); await call('Page.enable');await call('Network.enable');await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await (await import('./'+(process.argv[2]||'verify')+'.mjs')).default({root,read,ev,call,network,errors,delay});
 if(network.length||errors.length)throw Error(JSON.stringify({network,errors}));
 console.log('offline OK, no runtime errors / HTTP(S)');
}finally{
 if(ws?.readyState===WebSocket.OPEN){await Promise.race([call('Browser.close').catch(()=>{}),delay(900)]);ws.close()}
 for(let i=0;i<40&&edge.exitCode===null&&edge.signalCode===null;i++)await delay(100);
 if(edge.exitCode===null&&edge.signalCode===null)edge.kill();
 // Windows may keep the temporary profile locked briefly after Browser.close.
 // Only remove the exact private directory created by this invocation.
 for(let i=0;i<12&&fs.existsSync(profile);i++){
   await delay(220+90*i);
   if(!fs.existsSync(profile))break;
   if(fs.lstatSync(profile).isSymbolicLink()||path.dirname(fs.realpathSync(profile))!==fs.realpathSync(os.tmpdir())||!/^jyc-test-[a-zA-Z0-9]{6}$/.test(path.basename(profile)))throw Error('Unexpected cleanup target');
   try{await fs.promises.rm(profile,{recursive:true,force:true,maxRetries:2,retryDelay:140});break}
   catch(e){if(!['EBUSY','EPERM','EACCES','ENOTEMPTY'].includes(e.code)||i===11)throw e}
 }
}

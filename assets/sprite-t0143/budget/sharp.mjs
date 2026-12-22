import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
export function runtimeSharp(){
 const local=createRequire(import.meta.url);
 let resolved;
 try{resolved=local.resolve('sharp')}
 catch(e){
  if(e.code!=='MODULE_NOT_FOUND')throw e;
  // Unpacked add-on on a DSH desktop, before plugin-agent integration.
  const pinned=path.join(os.homedir(),'.dsh','profiles','desktop','node_modules','dsh-dev-kit-dafeiyu','package.json');
  if(!fs.existsSync(pinned))throw new Error('Resolve sharp in the plugin, or install its pinned dependency.');
  resolved=createRequire(pinned).resolve('sharp');
 }
 return local(resolved);
}

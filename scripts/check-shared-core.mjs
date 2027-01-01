// Compare only source code in an unpacked Windows build. No account files or
// running desktop installation are needed. Do not load modules from the target.
import {readFileSync, lstatSync} from 'node:fs';
import {resolve,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const [folder,...rest]=process.argv.slice(2);
if (!folder || rest.length) throw Error('Usage: node scripts/check-shared-core.mjs PATH_TO_DESKTOP_SOURCE');
const files=JSON.parse(readFileSync(resolve(root,'scripts/shared-core.json'),'utf8'));
const expected=new Map();
for (const name of files) {
 if (!/^(stream|public|worker|world-market-v1\/worker)\/[A-Za-z0-9_/-]+\.(?:mjs|test\.mjs|js|html|css)$/.test(name)) throw Error('Bad path in shared-core.json');
 const target=name.startsWith('world-market-v1/')?'stream/'+basename(name):name;
 if (expected.has(target)) throw Error('Duplicate '+target);
 const bytes=readFileSync(resolve(root,name));
 // Windows render.mjs adds a provenance line to the two generated modules.
 const header=Buffer.from('// Generated from 全球行情/worker/'+basename(name)+' by render.mjs.\n');
 expected.set(target,target.startsWith('stream/support-') && target!==name?Buffer.concat([header,bytes]):bytes);
}
const version=JSON.parse(readFileSync(resolve(root,'release.json'))).version;
if(JSON.parse(readFileSync(resolve(folder,'package.json'))).version!==version) throw Error('Release package mismatch');
const errors=[];
for (const [name,source] of expected) {
 const file=resolve(folder,name);
 try {
  if (!lstatSync(file).isFile()||!source.equals(readFileSync(file))) errors.push(name);
 } catch { errors.push(name); }
}
if (errors.length) throw Error('Missing or different shared sources: '+errors.join(', '));
console.log('PASS '+files.length+' shared sources match Windows build, including generated headers');

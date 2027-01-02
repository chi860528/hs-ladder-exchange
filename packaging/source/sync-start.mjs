// A local package integrity check and local snapshot. No network or code downloads.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=dirname(fileURLToPath(import.meta.url)), app=join(root,'正式串接');
const releaseVersion='V'+JSON.parse(readFileSync(join(root,'開發備份','release.json'),'utf8')).version;
const sha=b=>createHash('sha256').update(b).digest('hex');
const fail=m=>{throw new Error(m)};
function verify(){
  const m=JSON.parse(readFileSync(join(root,'版本與檔案校驗.json'),'utf8').replace(/^\uFEFF/,''));
  if(m.version!==releaseVersion||!m.sha256||typeof m.sha256!=='object'||Array.isArray(m.sha256))fail('版本或校驗清單不符。');
  const entries=Object.entries(m.sha256);
  for(const [file,expected] of entries){
    const parts=file.split('/');
    if(parts.some(p=>!p||p==='.'||p==='..'||/[\\:\x00-\x1f]/.test(p))||!/^[a-f0-9]{64}$/i.test(expected))fail('校驗清單含無效項目。');
    let path=root;
    for(const part of parts){
      path=join(path,part);
      if(lstatSync(path).isSymbolicLink())fail('套件內不應含符號連結。');
    }
    if(!lstatSync(path).isFile()||sha(readFileSync(path))!==expected.toLowerCase())fail('檔案校驗失敗，請重新解壓到新資料夾。檔案為 '+file);
  }
  // Do not execute any unlisted local module. Private data is outside this list.
  function checkFolder(dir){
    for(const item of readdirSync(join(app,dir),{withFileTypes:true})){
      const rel=dir+'/'+item.name;
      if(item.isSymbolicLink())fail('套件內不應含符號連結。');
      if(item.isDirectory())checkFolder(rel);
      else if(/\.(?:m?js|cjs|html|json|css)$/i.test(item.name)&&!Object.hasOwn(m.sha256,'正式串接/'+rel))fail('本機程式不在校驗清單內，請完整解壓新版。');
    }
  }
  for(const dir of ['scripts','stream','worker','public'])checkFolder(dir);
  for(const f of ['scripts/launch.mjs','stream/twitch-server.mjs','stream/issuer-admin.mjs','stream/data-dir.mjs','stream/loopback.mjs','stream/market-transaction.mjs','stream/market-store.mjs','worker/index.js','stream/market-core.mjs','public/scripts/session-chart.js']){
    if(!Object.hasOwn(m.sha256,'正式串接/'+f))fail('校驗清單缺少必要程式。');
  }
  console.log(releaseVersion+' 已核對 '+entries.length+' 個檔案。');
}
async function run(){
  const args=process.argv.slice(2),mode=args[0]||'';
  if(args.length>1||!['','--verify-only','--backup-only'].includes(mode))fail('可使用 --verify-only 或 --backup-only。');
  if(Number(process.versions.node.split('.')[0])<22)fail('請安裝 Node.js 24，最低版本為 22。');
  verify();
  if(mode==='--verify-only'){console.log('僅校驗套件，未存取私人資料、啟動服務或連線。');return}
  // Match the working directory of the previous Windows launcher, including relative NAGI_DATA_DIR.
  process.chdir(app);
  const {launch}=await import('./正式串接/scripts/launch.mjs');
  await launch({backupOnly:mode==='--backup-only'});
}
run().catch(e=>{
  console.error('未啟動 '+releaseVersion+'。'+(e.code==='ENOENT'?'找不到必要檔案，請完整解壓新版。':e.message));
  process.exitCode=1;
});

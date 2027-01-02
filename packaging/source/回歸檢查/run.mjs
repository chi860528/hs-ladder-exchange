import {releaseVersion} from '../正式串接/stream/version.mjs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
if(Number(process.versions.node.split('.')[0])<24){
 console.error('請用 Node.js 24 或更新版本執行離線回歸檢查。');process.exit(2);
}
console.log('爐石全球交易所 '+releaseVersion+'  ·  離線回歸檢查\n使用合成案例，無須登入或啟動網站。');
let status=0;
for(const [name,title] of [['global','天梯與跨月'],['support','六檔人氣'],['broker','券商與交易']]){
 console.log('\n【'+title+'】');
 const r=spawnSync(process.execPath,[fileURLToPath(new URL(name+'.mjs',import.meta.url)),root],{stdio:'inherit',cwd:root});
 if(r.error)console.error(r.error.message);
 status=Math.max(status,r.status??2);
}
console.log('\n【發行、增資、券商庫存與庫藏股】');
const capital=spawnSync(process.execPath,['--test','正式串接/stream/issuer-admin-test.mjs','正式串接/stream/credit-recovery-test.mjs','正式串接/stream/paper-roster-ui-test.mjs','開發備份/正式雲端/worker/test-roster-v337.mjs','開發備份/正式雲端/worker/test-credit-recovery.mjs','回歸檢查/support-sync.mjs',
 '開發備份/正式雲端/worker/test-viewer-login.mjs','開發備份/正式雲端/worker/test-mobile-nav.mjs','開發備份/正式雲端/worker/test-trial-ui.mjs','開發備份/正式雲端/worker/test-quote-plan.mjs','開發備份/正式雲端/worker/test-short-round.mjs','開發備份/正式雲端/worker/test-balance-sheet.mjs','開發備份/正式雲端/worker/test-issuance.mjs','開發備份/正式雲端/worker/test-capital.mjs'],{
 cwd:root,stdio:'inherit',env:{...process.env,
  ROSTER_TEST_WORKER:new URL('../離線驗收/worker/index.mjs',import.meta.url).href,
  SHORT_TEST_WORKER:new URL('../離線驗收/worker/index.mjs',import.meta.url).href,
  BALANCE_TEST_WORKER:new URL('../離線驗收/worker/index.mjs',import.meta.url).href,
  ISSUANCE_TEST_WORKER:new URL('../離線驗收/worker/index.mjs',import.meta.url).href,
  CAPITAL_TEST_WORKER:new URL('../離線驗收/worker/index.mjs',import.meta.url).href}});
if(capital.error)console.error(capital.error.message);
status=Math.max(status,capital.status??2);
console.log('\n【六檔撮合沙盒】');
const offline=spawnSync(process.execPath,[fileURLToPath(new URL('../離線驗收/server.mjs',import.meta.url)),'--self-test'],{stdio:'inherit',cwd:root});
if(offline.error)console.error(offline.error.message);
status=Math.max(status,offline.status??2);
console.log('\n【帳戶登入與天梯自動匡列】');
const discovery=spawnSync(process.execPath,['--test','worker/*test*.mjs'],{stdio:'inherit',cwd:fileURLToPath(new URL('../開發備份/全球行情/',import.meta.url))});
if(discovery.error)console.error(discovery.error.message);
status=Math.max(status,discovery.status??2);
console.log('\n【帳本移轉、匿名五檔與主播端行情】');
const handoff=spawnSync(process.execPath,['--test','開發備份/handoff/prepare-import.test.mjs','開發備份/mirror/test-mirror.mjs','正式串接/stream/official-display-test.mjs'],{stdio:'inherit',cwd:root});
if(handoff.error)console.error(handoff.error.message);
status=Math.max(status,handoff.status??2);
console.log('\n'+(status===0?'登入、行情、應援、發行與庫存、券商撮合及天梯匡列測試均已通過。':status===1?'有案例不符預期，請查看上方 FAIL。':'無法完整執行，請核對 Node.js 版本及解壓目錄。'));
process.exitCode=status;

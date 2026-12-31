// Local read-only audit; the reference figures are never credit grants.
import {readFileSync,readdirSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {validateLedger} from './migration.mjs';
import {activeLots} from './positions.mjs';
import {validateNagi2Ledger,nagi2ActiveLots} from './nagi2-ledger.mjs';
import {dataDir} from './data-dir.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const integer=(n)=>{if(!Number.isSafeInteger(n)||n<0)throw Error('股數超出安全範圍');return n};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const num=n=>n.toLocaleString('zh-TW');
export function reconcile(legacy,product=null,base=100){
 validateLedger(legacy);if(product){validateNagi2Ledger(product);if(product.broadcasterId!==legacy.broadcasterId)throw Error('名冊頻道不符')}
 if(!Number.isSafeInteger(base)||base<=0)throw Error('請提供正整數基準');
 const rows=new Map();
 const row=e=>{if(!rows.has(e.uid))rows.set(e.uid,{uid:e.uid,alias:e.alias??'',NAGI:0,NAGIR:0,NAGIL:0,pending:0,canceled:0,completed:0,reference:0});return rows.get(e.uid)};
 for(const e of [...Object.values(legacy.events),...Object.values(product?.events??{})]){
  const r=row(e);if(['pending','awaiting_quote'].includes(e.state))r.pending=integer(r.pending+e.units);if(e.state==='canceled')r.canceled=integer(r.canceled+e.units);if(e.state==='granted')r.completed=integer(r.completed+e.units);
 }
 for(const l of activeLots(legacy)){const r=row(l),s=l.instrument==='inverse'?'NAGIR':'NAGI';r[s]=integer(r[s]+l.units)}
 for(const l of nagi2ActiveLots(product)){const r=row(l);r.NAGIL=integer(r.NAGIL+l.units)}
 for(const r of rows.values())r.reference=integer((r.NAGI+r.NAGIR)*base);
 const list=[...rows.values()].sort((a,b)=>b.reference-a.reference||a.uid.localeCompare(b.uid));
 const total=Object.fromEntries(['NAGI','NAGIR','NAGIL','pending','canceled','completed','reference'].map(k=>[k,list.reduce((s,r)=>integer(s+r[k]),0)]));
 return {base,accounts:list,holders:list.filter(r=>r.NAGI+r.NAGIR+r.NAGIL>0).length,total};
}
function html(report,stamp,checks){
 return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>舊股東名冊｜唯讀核對</title><style>*{box-sizing:border-box}body{margin:0 auto;padding:clamp(16px,3vw,32px);max-width:1280px;font:16px/1.65 system-ui;background:#10151d;color:#e8edf5}h1,h2{line-height:1.3}section{padding:24px;border:1px solid #40536b;border-radius:12px;background:#192332;margin:26px 0}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.stat{padding:18px;background:#243246;border-radius:10px;border:1px solid #40536b}.stat b{font-size:24px;display:block;color:#efc56c}.warning{color:#ffdc9d}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;white-space:nowrap}td,th{padding:12px;border-bottom:1px solid #40536b;text-align:right}td:first-child,td:nth-child(2),th:first-child,th:nth-child(2){text-align:left}.muted{color:#adbed0}@media(max-width:760px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}section{padding:16px}}@media(max-width:420px){.grid{grid-template-columns:1fr}}</style><h1>舊股東名冊｜固定基準核對</h1><p class="muted">產生時間：${esc(stamp)} ｜ 私人資料，請勿公開、上傳或貼在直播畫面。</p><section class="warning"><strong>純試算，非入帳：</strong>正股及反1按每股 ${num(report.base)} 參考單位計算，不使用市價或已實現損益。正2只列股數。未完成及取消不納入。原資料、Twitch 點數及符文石帳戶均未改動；本頁不能執行轉換。</section><section><h2>核對總覽</h2><div class="grid">${[['有效持有人',report.holders],['正股股數',report.total.NAGI],['反1股數',report.total.NAGIR],['正2股數',report.total.NAGIL],['待完成股數',report.total.pending],['固定基準參考值',report.total.reference]].map(([k,v])=>`<div class="stat">${esc(k)}<b>${num(v)}</b></div>`).join('')}</div></section><section><h2>逐帳號核對</h2><div class="scroll"><table><thead><tr><th>Twitch ID</th><th>本機別名</th><th>正股</th><th>反1</th><th>正2</th><th>待完成</th><th>已取消</th><th>累計認列</th><th>固定基準參考值</th></tr></thead><tbody>${report.accounts.map(r=>`<tr><td>${esc(r.uid)}</td><td>${esc(r.alias)}</td>${['NAGI','NAGIR','NAGIL','pending','canceled','completed','reference'].map(k=>`<td>${num(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section><section><h2>原檔校驗</h2><ul class="muted">${checks.map(c=>`<li>${esc(c.name)} · SHA256 <code style="overflow-wrap:anywhere">${esc(c.digest)}</code></li>`).join('')}</ul><p>已認列但已平倉的股數不重算；轉倉不重複計入，僅計剩餘持倉。實際政策或基準尚未獲批准前，請勿用此數據發放符文石。</p></section></html>`;
}
function run(){
 const dir=process.argv[2]?resolve(process.argv[2]):dataDir(),base=process.argv[3]?Number(process.argv[3]):100;
 if(!existsSync(dir))throw Error('找不到本機名冊或備份資料夾。');
 const names=readdirSync(dir),main=names.filter(n=>/^twitch-\d+-multi\.json$/.test(n)),products=names.filter(n=>/^twitch-\d+-nagi2\.json$/.test(n));
 if(main.length!==1||products.length>1||products.length&&products[0]!==main[0].replace('-multi.json','-nagi2.json'))throw Error('沒有唯一相符的名冊，停止核對。');
 const files=[...main,...products].map(name=>{const data=readFileSync(resolve(dir,name));return{name,data,digest:hash(data)}});
 const legacy=JSON.parse(files[0].data);if(main[0]!==`twitch-${legacy.broadcasterId}-multi.json`)throw Error('主名冊頻道不符');
 const report=reconcile(legacy,files[1]?JSON.parse(files[1].data):null,base);
 for(const f of files)if(hash(readFileSync(resolve(dir,f.name)))!==f.digest)throw Error('名冊正在更新，先暫停操作後再執行。');
 const finalNames=readdirSync(dir).filter(n=>/^twitch-\d+-(?:multi|nagi2)\.json$/.test(n));if(finalNames.sort().join('|')!==files.map(f=>f.name).sort().join('|'))throw Error('名冊清單變更，請重新核對。');
 const output=resolve(process.env.NAGI_RECONCILE_DIR||resolve(process.env.USERPROFILE||process.cwd(),'NAGI-Reconciliation'));mkdirSync(output,{recursive:true,mode:0o700});
 const stamp=new Date().toISOString(),dest=resolve(output,'舊股東核對-'+stamp.replace(/[:.]/g,'-')+'.html');writeFileSync(dest,html(report,stamp,files),{flag:'wx',mode:0o600});
 console.log('核對完成（唯讀）。有效持有人 '+report.holders+' 位；正股 '+report.total.NAGI+' 股；反1 '+report.total.NAGIR+' 股；待完成 '+report.total.pending+' 股。');console.log('本機報表：'+dest);console.log('未改動任何股東、忠誠點數或符文石資料。');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)try{run()}catch(e){console.error('核對停止：'+e.message);process.exitCode=1}

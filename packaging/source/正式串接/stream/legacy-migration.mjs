// Frozen historical simulation accounting. No Twitch point operations.
import {createHash} from "node:crypto";
import {reconcile} from "./legacy-reconcile.mjs";
import {recognitionAccount} from "./recognition-broker.mjs";
import {adminCss,adminHeader} from "./admin-ui.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const n=x=>Number(x).toLocaleString("zh-TW");
export const DEFAULT_IPO_CENTS={long:10000,inverse:10000,leveraged:5408};
export function readIpoBasis(get){const out={};for(const k of ['long','inverse','leveraged']){const raw=get(k);if(raw==null){out[k]=DEFAULT_IPO_CENTS[k];continue}if(!/^\d{1,6}(?:\.\d{1,2})?$/.test(raw))throw Error("請輸入有效上市價（最多兩位小數）");const n=Math.round(Number(raw)*100);if(!Number.isSafeInteger(n)||n<1||n>100000000)throw Error("上市價超過範圍");out[k]=n;}return out}
export function legacyPlan(ledger,product,key,prices=DEFAULT_IPO_CENTS){
 if(!/^[A-Za-z0-9_-]{43}$/.test(key||""))throw Error("請先配對原網站，再準備結轉");
 if(!["long","inverse","leveraged"].every(k=>Number.isSafeInteger(prices[k])&&prices[k]>0&&prices[k]<=100000000))throw Error("各商品上市價格不符");prices={long:prices.long,inverse:prices.inverse,leveraged:prices.leveraged};
 const r=reconcile(ledger,product,100);
 const unsettled=[...Object.values(ledger.events),...Object.values(product?.events??{})].filter(e=>e.state==="pending").reduce((n,e)=>n+e.units,0);
 const fulfilledWaiting=Object.values(ledger.events).filter(e=>e.state==="awaiting_quote");
 const leveragedWaiting=Object.values(product?.events??{}).filter(e=>e.state==="awaiting_quote");
 const indexed=new Map(r.accounts.map(a=>[a.uid,{...a}]));for(const e of fulfilledWaiting){const a=indexed.get(e.uid),k=e.instrument==="inverse"?"NAGIR":"NAGI";a[k]+=e.units;}for(const e of leveragedWaiting){indexed.get(e.uid).NAGIL+=e.units;}
 const local=[...indexed.values()].filter(a=>a.NAGI+a.NAGIR+a.NAGIL>0).map(a=>({account:recognitionAccount(key,a.uid),long:a.NAGI,inverse:a.NAGIR,leveraged:a.NAGIL,alias:a.alias}));
 const rows=local.slice().sort((a,b)=>a.account.localeCompare(b.account)).map(({alias,...row})=>row);
 if(rows.length>1500||new Set(rows.map(r=>r.account)).size!==rows.length||rows.some(r=>![r.long,r.inverse,r.leveraged,r.long+r.inverse+r.leveraged].every(n=>Number.isSafeInteger(n)&&n>=0)))throw Error("股東帳戶或股數超過安全範圍");
 if(!rows.length)throw Error("沒有剩餘舊認股可結轉");
 const sourceHash=hash(JSON.stringify({broadcaster:ledger.broadcasterId,events:ledger.events,switches:ledger.switches||[],closes:ledger.closes||[],productEvents:product?.events||{},productCloses:product?.closes||[]}));
 const planHash=hash(JSON.stringify({version:2,prices,sourceHash,rows}));
 const totalCents=rows.reduce((n,r)=>n+r.long*prices.long+r.inverse*prices.inverse+r.leveraged*prices.leveraged,0);if(!Number.isSafeInteger(totalCents)||totalCents>100000000000000)throw Error("結轉總額超過安全範圍");
 return {version:2,prices,sourceHash,planHash,rows,local,totalCents,totalPoints:totalCents/100,totalShares:rows.reduce((n,r)=>n+r.long+r.inverse+r.leveraged,0),holders:rows.length,unsettled,fulfilledWaiting:[...fulfilledWaiting,...leveragedWaiting].reduce((n,e)=>n+e.units,0)};
}
const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),safe=n=>Number.isSafeInteger(n)&&n>=0;
export function validateMigrationIntent(intent){
 if(intent?.version!==2||!hex(intent.planHash)||!hex(intent.sourceHash)||!safe(intent.totalCents)||intent.totalCents<=0||!safe(intent.holders)||intent.holders<=0||!Array.isArray(intent.rows)||intent.rows.length!==intent.holders||intent.rows.length>1500||!["long","inverse","leveraged"].every(k=>safe(intent.prices?.[k])&&intent.prices[k]>0&&intent.prices[k]<=100000000))throw Error("本機待確認結轉計畫異常");
 let prev="",total=0;for(const r of intent.rows){if(!hex(r.account)||r.account<=prev||![r.long,r.inverse,r.leveraged].every(safe)||r.long+r.inverse+r.leveraged<=0)throw Error("本機待確認結轉帳戶異常");prev=r.account;total+=r.long*intent.prices.long+r.inverse*intent.prices.inverse+r.leveraged*intent.prices.leveraged}
 const prices={long:intent.prices.long,inverse:intent.prices.inverse,leveraged:intent.prices.leveraged},rows=intent.rows.map(({account,long,inverse,leveraged})=>({account,long,inverse,leveraged}));
 if(total!==intent.totalCents||!safe(total)||hash(JSON.stringify({version:2,prices,sourceHash:intent.sourceHash,rows}))!==intent.planHash)throw Error("本機待確認計畫校驗不符");
 return intent;
}
export function migrationIntent(plan,old=null){
 const next=validateMigrationIntent({version:2,prices:plan.prices,sourceHash:plan.sourceHash,planHash:plan.planHash,rows:plan.rows,totalCents:plan.totalCents,holders:plan.holders});
 if(old&&(validateMigrationIntent(old).planHash!==next.planHash||old.sourceHash!==next.sourceHash||old.totalCents!==next.totalCents))throw Error("已有不同的待核對結轉計畫；需以原價格與原名冊重試，請勿重新結算");
 return old??next;
}
export function verifyMigrationReceipt(response,plan=null){
 const m=response?.migration;
 if(!m||m.id!==1||!hex(m.plan_hash)||!safe(m.accounts)||m.accounts<=0||!safe(m.total_cents)||!safe(m.applied)||m.applied!==m.accounts||!safe(m.appliedCents)||m.appliedCents!==m.total_cents)throw Error("結轉收據未完整確認");
 if(plan&&(m.basis_version!==2||m.plan_hash!==plan.planHash||m.source_hash!==plan.sourceHash||m.accounts!==plan.holders||m.total_cents!==plan.totalCents||m.long_price_cents!==plan.prices.long||m.inverse_price_cents!==plan.prices.inverse||m.leveraged_price_cents!==plan.prices.leveraged))throw Error("雲端已有不同結轉，請保留原計畫並個別核對，不可重算");
 return m;
}
export async function migrationRequest(url,key,plan=null,{fetcher=fetch}={}){
 if(!/^[A-Za-z0-9_-]{43}$/.test(key||""))throw Error("尚未完成原網站配對");
 const u=new URL("/api/paper/migration/broker",url);if(u.protocol!=="https:")throw Error("結轉服務網址不符");
 const body=plan?{version:2,prices:plan.prices,sourceHash:plan.sourceHash,planHash:plan.planHash,rows:plan.rows,confirmed:true}:null;
 const response=await fetcher(u.href,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+key,...(body?{"Content-Type":"application/json",Origin:u.origin}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
 let r;try{r=await response.json()}catch{throw Error("結轉服務回覆無法驗證")}
 if(!response.ok)throw Error(typeof r.error==="string"?r.error:"結轉服務未確認");
 if(body){if(!r.ok)throw Error("雲端結轉尚未完整核對；請勿重設計畫");verifyMigrationReceipt(r,plan)}
 return r;
}
export function renderLegacyMigration({plan,remote,error="",key="",enabled=false,notice="",locked=false,issuerPrices=null,issuerReferences=null}){
 const m=remote?.migration;return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>V32.2 舊股東帳務結轉</title><style>${adminCss}section{border:1px solid #40536b;background:#152334;margin:26px 0;padding:24px;border-radius:12px}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.card{padding:16px;border:1px solid #40536b;background:#202d3e;border-radius:10px}.card b{display:block;font-size:25px;color:#efc56c}.scroll{overflow:auto}table{border-collapse:collapse;min-width:520px;width:100%;white-space:nowrap}th,td{padding:12px;border-bottom:1px solid #40536b;text-align:right}td:first-child,th:first-child{text-align:left}button{padding:13px 20px;font:inherit;font-weight:bold;border:0;border-radius:8px;background:#efc56c;color:#17202c;cursor:pointer}label{display:flex;align-items:flex-start;gap:9px;margin:18px 0}input[type=checkbox]{margin-top:5px}@media(max-width:630px){.grid{grid-template-columns:1fr}section{padding:16px}}</style>${adminHeader("V32.2｜舊股東一次性帳務結轉","/admin/migration")}<aside class="admin-note private-note"><p><strong>獨立免費模擬帳戶：</strong>本次按各商品剩餘股數 × 新上市價，與12月買入成本及漲跌無關。例如 1,000 股 × 10 = 10,000 符文石，新帳戶合計110,000。玩家 Twitch ID 只用於本機帳號配對，傳送的是帳戶雜湊；沒有讀寫 Twitch 點數、現金、獎品或退款。</p><p>原股東名冊與歷史成本永久留存，結轉後停止舊認股申請；新交易一律在網站進行。既有帳戶追加；未開戶的舊股東建立免費初始10萬符文石帳戶並追加。只可執行一次。</p><p><strong>平台限制：</strong>舊股本來源自忠誠點數，本次結轉可能仍被平台視為間接兌換虛擬貨幣。請在確認 Twitch 規則允許後才執行，不做持續點數兌換。<a href="https://legal.twitch.com/en/legal/channel-points-acceptable-use-policy/" rel="noopener noreferrer">官方點數規範</a></p></aside>${notice?`<p class="admin-banner">${esc(notice)}</p>`:""}${m?`<section><h2>${error?"雲端結轉紀錄｜需核對":"已完成結轉"}</h2>${error?`<p class="warn">${esc(error)}</p>`:""}${m.basis_version!==2?'<p>此批已按舊版固定100入帳；不能重新結轉，須先個別核對避免重複或扣錯已使用餘額。</p>':'<p>各商品上市價已鎖定於帳務收據。</p>'}<p>已成功入帳 ${n(m.applied)}／${n(m.accounts)} 人，合計 ${n(m.appliedCents/100)} 符文石。不能再次執行。</p><p>雲端確認時間 ${esc(new Date(m.confirmed_at).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"}))}</p></section>`:plan?`<section><h2>核對各商品上市定價</h2><p>預設採原先提出的 IPO 定價。設定中的發行價與當前正式行情並非同一數值；實際行情只供參考。預覽不入帳。</p>${locked?'<p class="admin-banner">已有待核對的確認計畫，原價格及原名冊已鎖定；只能依同一計畫重試，不可改價。</p>':""}${issuerPrices?`<div class="grid">${Object.entries({long:"皓賢正股",inverse:"皓賢反1",leveraged:"皓賢正2"}).map(([k,l])=>`<div class="card">${l}<p>核定發行價 <strong>${n(issuerPrices[k]/100)}</strong></p><p>當前行情 ${Number.isFinite(issuerReferences?.[k])?n(issuerReferences[k]/100):"待有效行情"}</p>${issuerPrices[k]!==plan.prices[k]?'<p style="color:#ffdc9d">目前結轉價不同於核定發行價，請確認明確覆寫。</p>':""}</div>`).join("")}</div>`:'<p>暫無雲端發行資料；以下仍按本機原定價預覽，請核對後才確認。</p>'}${locked?"":`<form action="/admin/migration" method="get"><div class="grid">${Object.entries({long:"皓賢正股",inverse:"皓賢反1",leveraged:"皓賢正2"}).map(([k,l])=>`<label class="card" style="display:grid">${l}上市價<input name="${k}" type="number" required min=".01" max="1000000" step=".01" value="${plan.prices[k]/100}"></label>`).join("")}</div><button type="submit">依上市價重新核算預覽</button></form>`}</section><section><h2>預覽及核對（尚未入帳）</h2><div class="grid"><div class="card">股東數<b>${n(plan.holders)}</b></div><div class="card">剩餘舊股總數<b>${n(plan.totalShares)}</b></div><div class="card">追加模擬符文石<b>${n(plan.totalPoints)}</b></div></div><p>${esc(error||"原始持股、成本、過往漲跌均不變更。")}</p><p>已完成但待行情的股數 ${n(plan.fulfilledWaiting)} 已按各商品上市價納入；尚未完成的 ${n(plan.unsettled)} 股不納入，需另於 Twitch 處理原請求。</p><div class="scroll"><table><thead><tr><th>私有名冊代號</th><th>核對碼</th><th>正股</th><th>反1</th><th>正2</th><th>追加符文石</th></tr></thead><tbody>${plan.local.map(r=>`<tr><td>${esc(r.alias)}</td><td>${esc(r.account.slice(-12))}</td><td>${n(r.long)}</td><td>${n(r.inverse)}</td><td>${n(r.leveraged)}</td><td>${n((r.long*plan.prices.long+r.inverse*plan.prices.inverse+r.leveraged*plan.prices.leveraged)/100)}</td></tr>`).join("")}</tbody></table></div>${enabled?`<form method="post" action="/admin/migration"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="plan" value="${esc(plan.planHash)}">${Object.entries(plan.prices).map(([k,v])=>`<input type="hidden" name="${k}" value="${v/100}">`).join("")}<label><input type="checkbox" name="confirmed" required value="yes">我已完成舊名冊備份，確認舊認購不再發股、未完成項目另行處理，確認平台規範許可，按上列金額一次性結轉。</label><button>確認一次性結轉全部股東</button></form>`:"<p>目前不可入帳；先完成舊獎勵停止、待審核對及原站配對。</p>"}</section>`:`<section><h2>尚無可核對計畫</h2><p>${esc(error||"請先完成原網站配對及舊名冊核對。")}</p></section>`}</html>`;
}

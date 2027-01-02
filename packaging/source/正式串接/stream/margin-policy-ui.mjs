import {adminCss,adminHeader,adminNotice} from "./admin-ui.mjs";
// Private streamer-only simulated margin policy. No automatic activation, no real credit,
// no cash or payout; one product, one confirmed CAS update.
export const marginSymbols=["NAGI","NAGIR","NAGI2"];
const isFlag=x=>x===0||x===1,validRevision=n=>Number.isSafeInteger(n)&&n>=0;
export function normalizeMarginPolicy(raw){
 const policy=raw?.policy;
 if(!policy||typeof policy!=="object"||Array.isArray(policy))throw Error("融資融券政策無法驗證");
 const cleaned={};
 for(const symbol of marginSymbols){const r=policy[symbol];if(r?.symbol!==symbol||![r.financing,r.margin_short,r.borrow].every(isFlag)||!validRevision(r.revision))throw Error("融資融券商品政策格式異常");cleaned[symbol]={symbol,financing:r.financing,margin_short:r.margin_short,borrow:r.borrow,revision:r.revision,updated_at:r.updated_at??null}}
 return cleaned;
}
export function validateMarginPolicyUpdate(raw){
 if(!marginSymbols.includes(raw?.symbol)||!validRevision(raw.revision)||![raw.financing,raw.margin_short,raw.borrow].every(v=>typeof v==="boolean"))throw Error("請確認單一商品政策及現行版本");
 return {symbol:raw.symbol,revision:raw.revision,financing:raw.financing,margin_short:raw.margin_short,borrow:raw.borrow};
}
async function paperPolicyRequest(base,key,path,body=null,{fetcher=fetch}={}){

 if(!/^[A-Za-z0-9_-]{43}$/.test(key||""))throw Error("尚未完成公開行情配對");
 const url=new URL(path,base);
 if(url.protocol!=="https:"||url.username||url.password)throw Error("政策服務網址異常");
 const payload=body,headers={Authorization:"Bearer "+key,...(payload?{"Content-Type":"application/json",Origin:url.origin}:{})};
 const res=await fetcher(url.href,{method:payload?"POST":"GET",headers,...(payload?{body:JSON.stringify(payload)}:{}),cache:"no-store",signal:AbortSignal.timeout(8000),redirect:"error"});
 if(!res.ok)throw Error("政策服務未確認（"+res.status+"）；請重新整理確認目前設定");
 return res.json();
}
export const marginPolicyRequest=(base,key,body=null,opts={})=>paperPolicyRequest(base,key,"/api/paper/margin/policy",body?validateMarginPolicyUpdate(body):null,opts);
const enabledFlag=x=>x===0||x===1||typeof x==="boolean";
const dayValue=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)||Number.isSafeInteger(x);
const accountHash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const safeAmount=x=>Number.isSafeInteger(x)&&x>=0;
export function normalizeDaytrade(raw){
 if(!raw||!Array.isArray(raw.policies)||!Array.isArray(raw.positions)||!dayValue(raw.today))throw Error("當沖政策資料無法驗證");
 const policies={};for(const symbol of marginSymbols){const r=raw.policies.find(x=>x?.symbol===symbol);if(!r||!enabledFlag(r.enabled)||!validRevision(r.revision))throw Error("當沖政策商品格式異常");policies[symbol]={symbol,enabled:!!r.enabled,revision:r.revision,updated_at:r.updated_at??null}}
 const positions=raw.positions.map(p=>{if(!accountHash(p.account_id)||!marginSymbols.includes(p.symbol)||!dayValue(p.day)||typeof p.day!==typeof raw.today||!Number.isSafeInteger(p.quantity)||p.quantity<=0||!safeAmount(p.collateral_cents)||!safeAmount(p.proceeds_cents))throw Error("當沖未平倉資料不符");return {account_id:p.account_id,symbol:p.symbol,day:p.day,quantity:p.quantity,collateral_cents:p.collateral_cents,proceeds_cents:p.proceeds_cents,overdue:p.day<raw.today}});
 return {today:raw.today,policies,positions};
}
export function validateDaytradeUpdate(x){
 if(!marginSymbols.includes(x?.symbol)||typeof x.enabled!=="boolean"||!validRevision(x.revision))throw Error("當沖政策需核對單一商品與版本");
 return {symbol:x.symbol,enabled:x.enabled,revision:x.revision};
}
export const daytradePolicyRequest=(base,key,body=null,opts={})=>paperPolicyRequest(base,key,"/api/paper/daytrade/broker"+(body?"/policy":""),body?validateDaytradeUpdate(body):null,opts);
export async function updateDaytradePolicy({body,read,write,authorized}){
 if(!authorized())throw Error("主播授權已失效");const data=validateDaytradeUpdate(body),before=normalizeDaytrade(await read());
 if(!authorized()||before.policies[data.symbol].revision!==data.revision)throw Error("當沖政策版本已更新，請重新整理並確認");return write(data);
}
const validCursor=x=>typeof x==="string"&&x.length>0&&x.length<=200&&/^[A-Za-z0-9_:.=-]+$/.test(x);
export const riskQueueRequest=(base,key,after=null,opts={})=>paperPolicyRequest(base,key,"/api/paper/margin/risk-queue"+(validCursor(after)?"?after="+encodeURIComponent(after):""),null,opts);
export function normalizeRiskQueue(raw){
 if(!raw||!Array.isArray(raw.items))throw Error("風險通知資料無法驗證");
 const txt=x=>typeof x==="string"?x.slice(0,180):"—",at=x=>Number.isFinite(x)?x:typeof x==="string"?x.slice(0,60):null;
 const items=raw.items.map(r=>{if(!r||typeof r.accountRef!=="string"||r.accountRef.length>180||!validRevision(r.revision)||!Array.isArray(r.notices)||!Array.isArray(r.matured))throw Error("風險紀錄格式異常");return {accountRef:r.accountRef,revision:r.revision,updatedAt:at(r.updatedAt),status:txt(r.status),notices:r.notices.map(n=>({group:txt(n?.group),noticeAt:at(n?.noticeAt),dueAt:at(n?.dueAt),overdue:n?.overdue===true||n?.overdue===1})),matured:r.matured.map(m=>({symbol:txt(m?.symbol),kind:txt(m?.kind),quantity:Number.isSafeInteger(m?.quantity)?m.quantity:null,maturityAt:at(m?.maturityAt)}))}});
 return {items,nextAfter:validCursor(raw.nextAfter)?raw.nextAfter:null,asOf:at(raw.asOf),note:txt(raw.note)};
}
export async function updateMarginPolicy({body,read,write,authorized}){
 if(!authorized())throw Error("主播授權已失效");
 const data=validateMarginPolicyUpdate(body),before=normalizeMarginPolicy(await read());
 if(!authorized()||before[data.symbol].revision!==data.revision)throw Error("政策版本已更新，請重新整理並確認");
 return write(data);
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const products={NAGI:"NAGI 皓賢正股",NAGIR:"NAGIR 皓賢反1",NAGI2:"NAGIL 皓賢正2（系統 NAGI2）"};
const facilities=[["financing","融資"],["margin_short","融券"],["borrow","借券"]];
const points=n=>safeAmount(n)?(n/100).toLocaleString("zh-TW",{minimumFractionDigits:2,maximumFractionDigits:2}):"—";
const dateText=t=>{if(t===null||t===undefined)return "—";const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false}):String(t).slice(0,60)};
function maskedAccount(account,aliases){return aliases?.get(account)??"帳戶 "+String(account??"").slice(0,8)+"…"}
export function normalizeApprovalQueue(raw){
 if(!Array.isArray(raw?.items)||!Number.isSafeInteger(raw.limitCents)||raw.limitCents<=0)throw Error("信用戶申請清單不能驗證");
 return {limitCents:raw.limitCents,nextAfter:accountHash(raw.nextAfter)?raw.nextAfter:null,items:raw.items.map(r=>{if(!accountHash(r.accountRef)||!["pending","approved","denied","suspended"].includes(r.status)||!validRevision(r.revision)||r.revision<1||!["financing_cents","short_cents","borrow_cents"].every(k=>safeAmount(r[k])&&r[k]<=raw.limitCents)||typeof r.reason!=="string")throw Error("信用戶資料異常");return r})};
}
export const approvalQueueRequest=(base,key,after=null,body=null,opts={})=>paperPolicyRequest(base,key,"/api/paper/margin/approval/broker"+(!body&&accountHash(after)?"?after="+encodeURIComponent(after):""),body,opts);
export function approvalPayload(f){
 const account=f.get("account"),revision=Number(f.get("revision")),status=f.get("decision"),reason=String(f.get("reason")||"").trim(),amounts={};
 for(const k of ["financing_cents","short_cents","borrow_cents"]){const v=f.get(k);if(!/^\d+$/.test(v||"")||Number(v)>1000000)throw Error("請填0至100萬整數符文石");amounts[k]=status==="approved"?Number(v)*100:0}
 if(!accountHash(account)||!validRevision(revision)||revision<1||!["approved","denied","suspended"].includes(status)||!reason||reason.length>160||status==="approved"&&!Object.values(amounts).some(n=>n>0))throw Error("請確認帳號、版本、核准額度與理由");
 return {account,revision,status,...amounts,reason};
}
function renderApprovalQueue(queue,key,aliases){
 if(!queue)return '<section><h2>個人信用戶審核</h2><p>新版信用戶服務尚未連通；勿認為個人權限已核准。</p></section>';
 const labels={pending:"待審",approved:"已核准",denied:"未核准",suspended:"已停用"};
 return `<section class="approval-section"><h2>個人信用戶審核</h2><p>免費申請，核准後才可使用該類交易額度。商品仍須另外開放；停用後可減倉，不強制結清。新股東可從自己頁面提供信用戶核對碼。</p>${queue.items.map(r=>`<section class="policy-panel"><h3>${esc(aliases.get(r.accountRef)??"模擬帳戶")} · ${esc(r.accountRef.slice(-12))} · ${labels[r.status]}</h3><p>申請時間 ${dateText(r.requested_at)} ｜ 最近審核 ${dateText(r.updated_at)} ｜ ${esc(r.reason||"尚未填寫")}</p><form class="approval-form" method="post" action="/admin/credit-approval"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="account" value="${esc(r.accountRef)}"><input type="hidden" name="revision" value="${r.revision}">${[["financing_cents","融資本金"],["short_cents","融券初始金額"],["borrow_cents","借券本金"]].map(([k,t])=>`<label>${t}（符文石）<input name="${k}" type="number" min="0" max="${Math.floor(queue.limitCents/100)}" step="1" required value="${Math.floor(r[k]/100)}"></label>`).join("")}<label>審核決定<select name="decision" required><option value="" disabled selected>請明確選擇</option><option value="approved">核准指定額度</option><option value="denied">不核准</option><option value="suspended">停用額度</option></select></label><label>理由<input name="reason" maxlength="160" required></label><label><input type="checkbox" name="confirmed" value="yes" required>確認此信用戶及符文石額度</label><button>儲存個人授信</button></form></section>`).join("")||"<p>暫無信用戶申請。</p>"}${queue.nextAfter?`<a href="/admin/margin-policy?approvalAfter=${encodeURIComponent(queue.nextAfter)}">下一頁信用戶</a>`:""}</section>`;
}

function renderDaytrade(daytrade,key,aliases){
 if(!daytrade)return "<section><h2>當沖政策</h2><p>服務目前未確認，未提供設定操作。</p></section>";
 return `<section><h2>當沖政策</h2><p>每商品獨立開關；關閉不會自動結算現有模擬部位，逾期部位只供主播查核，不在本頁強制平倉。</p>${marginSymbols.map(symbol=>{const row=daytrade.policies[symbol];return `<form method="post" action="/admin/daytrade-policy"><strong>${products[symbol]}：</strong><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="symbol" value="${symbol}"><input type="hidden" name="revision" value="${row.revision}"><label><input type="checkbox" name="enabled" value="yes" ${row.enabled?"checked":""}>開放當沖</label><label><input type="checkbox" name="confirmed" value="yes" required>確認只改此商品</label><button>確認儲存</button></form>`}).join("")}<h3>當沖未平倉／逾期狀態（唯讀）</h3><p>目前台北交易日：${esc(daytrade.today)}</p><div style="overflow:auto"><table><thead><tr><th>帳號</th><th>商品</th><th>建立日</th><th>未平倉量</th><th>擔保（符文石）</th><th>模擬所得（符文石）</th><th>狀態</th></tr></thead><tbody>${daytrade.positions.map(p=>`<tr><td>${esc(maskedAccount(p.account_id,aliases))}</td><td>${products[p.symbol]}</td><td>${esc(p.day)}</td><td>${p.quantity}</td><td>${points(p.collateral_cents)}</td><td>${points(p.proceeds_cents)}</td><td>${p.overdue?"逾期未平倉":"未平倉"}</td></tr>`).join("")||"<tr><td colspan='7'>尚無未平倉部位</td></tr>"}</tbody></table></div></section>`;
}
function renderRisk(risk,aliases){
 if(!risk)return "<section><h2>追繳／到期監控（唯讀）</h2><p>風險清單尚未取得。</p></section>";
 return `<section><h2>追繳／到期監控（唯讀）</h2><p>觀測時間：${esc(dateText(risk.asOf))}；${esc(risk.note)}。此清單只供查核，不自動強制清算或平倉，不會消耗任何真實點數或資產。</p>${risk.items.map(r=>`<section><strong>${esc(maskedAccount(r.accountRef,aliases))}｜${esc(r.status)}</strong><p>更新時間 ${esc(dateText(r.updatedAt))}</p>${r.notices.map(n=>`<p>通知：${esc(n.group)}｜發出 ${esc(dateText(n.noticeAt))}｜期限 ${esc(dateText(n.dueAt))}｜${n.overdue?"逾期":"期限內"}</p>`).join("")}${r.matured.map(m=>`<p>到期部位：${esc(products[m.symbol]??m.symbol)}｜${esc(m.kind)}｜數量 ${esc(m.quantity??"—")}｜${esc(dateText(m.maturityAt))}</p>`).join("")}</section>`).join("")||"<p>尚無風險通知或到期部位。</p>"}${risk.nextAfter?`<a href="/admin/margin-policy?after=${encodeURIComponent(risk.nextAfter)}">下一頁風險清單</a>`:""}</section>`;
}
export function renderMarginPolicy(policy,{key,notice="",daytrade=null,risk=null,approvalQueue=null,aliases=new Map()}={}){
 return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>正式交易所｜信用交易與當沖管理</title><style>:root{color-scheme:dark}body{background:#101722;color:#e8edf5;font:15px/1.65 system-ui;padding:20px;max-width:1100px;margin:auto}a{color:#efc56c}section{border:1px solid #34475b;padding:14px;border-radius:8px;margin:12px 0}button{font:inherit;padding:8px 13px;border-radius:6px;background:#efc56c;color:#17202c;border:0;cursor:pointer}form{display:flex;gap:12px;flex-wrap:wrap;align-items:center}.muted{color:#a7bacb}.warning{color:#f7c670}table{border-collapse:collapse;min-width:720px;width:100%}td,th{text-align:left;padding:8px;border-bottom:1px solid #34475b}${adminCss}section{padding:clamp(18px,2.5vw,26px);margin:24px 0}.policy-panel{background:#152334}.policy-panel form{margin-top:18px}form{gap:16px;align-items:center;padding:12px 0}form label{display:flex;gap:8px;align-items:center;min-height:44px;padding:10px 12px;background:#202d3e;border:1px solid #40536b;border-radius:9px}form label input{flex:none;margin:0}form button{min-height:44px}form label:has(input[name=confirmed]){flex-basis:100%;width:max-content;max-width:100%;background:transparent;border-color:transparent;padding-left:0}.approval-form{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.approval-form label{display:grid;background:transparent;border:0;padding:0;gap:8px}.approval-form input:not([type=checkbox]),.approval-form select{width:100%;min-height:42px;font:inherit;padding:9px;border-radius:8px}.approval-form label:has(input[name=reason]){grid-column:span 2}.approval-form label:has(input[name=confirmed]){display:flex;grid-column:1/-1}.approval-form button{justify-self:start;grid-column:1/-1}@media(max-width:700px){.approval-form{grid-template-columns:1fr}.approval-form label:has(input[name=reason]){grid-column:1}}
</style>${adminHeader("正式交易所｜信用交易與當沖管理","/admin/margin-policy")}<aside class="admin-note private-note"><p><strong>正式商品政策：</strong>本頁設定會套用於交易所的現行股東符文石帳戶；逐商品勾選、確認並儲存。</p><p>本交易所為娛樂模擬，所有金額以免費符文石計算，無真實放款、現金、Twitch 點數或兌現。關閉政策不會自動清除或結算既有虛擬部位。</p></aside><aside class="admin-note"><p><strong>正2與反1：</strong>本身已有槓桿或反向追蹤性質，再開融資會造成槓桿疊加。</p><p>若非明確需要，請維持關閉；模擬損益不代表實際獲利。</p></aside>${adminNotice(notice)}${renderApprovalQueue(approvalQueue,key,aliases)}${marginSymbols.map(symbol=>{const row=policy[symbol];return `<section class="policy-panel"><h2>${products[symbol]}</h2><p>目前：${facilities.map(([k,label])=>label+" "+(row[k]?"已開放":"關閉")).join(" ｜ ")}；設定版本 ${row.revision}</p><form method="post" action="/admin/margin-policy"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="symbol" value="${symbol}"><input type="hidden" name="revision" value="${row.revision}">${facilities.map(([k,label])=>`<label><input type="checkbox" name="${k}" value="yes" ${row[k]?"checked":""}>開放${label}</label>`).join("")}<label><input type="checkbox" name="confirmed" value="yes" required>確認僅修改此商品之信用政策</label><button>確認儲存</button></form></section>`}).join("")}${renderDaytrade(daytrade,key,aliases)}${renderRisk(risk,aliases)}</html>`;
}

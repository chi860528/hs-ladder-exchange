import {adminCss,adminHeader,adminNotice} from "./admin-ui.mjs";
// Explicit, starter-free simulated exchange credits only; never tied to Twitch or cash.
import {randomUUID} from "node:crypto";
import {recognitionAccount} from "./recognition-broker.mjs";
const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
export function localCreditAliases(publishKey,ledger,productLedger){
 const by=new Map();
 for(const e of [...Object.values(ledger?.events??{}),...Object.values(productLedger?.events??{})])if(/^\d+$/.test(e.uid||"")&&!by.has(recognitionAccount(publishKey,e.uid)))by.set(recognitionAccount(publishKey,e.uid),e.alias??"本機股東");
 return by;
}
export const newCreditAudit=()=>({version:1,intents:{},done:{}});
export function validCreditGrant(x){return !!x&&hex(x.account)&&uuid(x.grantId)&&Number.isSafeInteger(x.amountPoints)&&x.amountPoints>=1&&x.amountPoints<=100000&&Number.isSafeInteger(x.revision)&&x.revision>=0&&typeof x.reason==="string"&&x.reason.trim()===x.reason&&x.reason.length>0&&x.reason.length<=160}
export function validateCreditAudit(log){
 if(log?.version!==1||typeof log.intents!=="object"||!log.intents||Array.isArray(log.intents)||typeof log.done!=="object"||!log.done||Array.isArray(log.done))throw Error("符文石發放稽核資料異常");
 for(const [id,x] of Object.entries(log.intents))if(!validCreditGrant(x)||id!==x.grantId)throw Error("發放意圖資料異常");
 for(const [id,t] of Object.entries(log.done))if(!Object.hasOwn(log.intents,id)||!Number.isSafeInteger(t))throw Error("發放完成註記異常");
 return log;
}
const identical=(a,b)=>["account","grantId","amountPoints","reason","revision"].every(k=>a[k]===b[k]);
export async function submitCreditGrant({grant,aliases,readAudit,saveAudit,readAccount,post,authorized,now=Date.now()}){
 if(!authorized()||!validCreditGrant(grant)||!aliases.has(grant.account))throw Error("不是可核對的本機帳號或發放資料異常");
 let audit=validateCreditAudit(readAudit()),old=audit.intents[grant.grantId];
 if(old&&!identical(old,grant))throw Error("發放識別碼內容衝突；請使用原本的資料重試");
 if(Object.hasOwn(audit.done,grant.grantId))return {replayed:true};
 if(!old){
  const current=await readAccount(grant.account);if(!authorized()||current?.account?.account_id!==grant.account||current.account.revision!==grant.revision)throw Error("帳戶已更新，請重新整理並確認金額");
  audit=validateCreditAudit(readAudit());old=audit.intents[grant.grantId];if(old&&!identical(old,grant))throw Error("發放內容衝突");
  saveAudit(validateCreditAudit({...audit,intents:{...audit.intents,[grant.grantId]:grant}}));
 }
 if(!authorized())throw Error("授權已失效，發放意圖仍保留");
 const result=await post(grant);
 if(result?.ok!==true||result.account?.account_id!==grant.account||result.grant?.grant_id!==grant.grantId||result.grant.amount_cents!==grant.amountPoints*100)throw Error("發放回覆尚未確認；請只使用原識別碼重試");
 audit=validateCreditAudit(readAudit());saveAudit(validateCreditAudit({...audit,done:{...audit.done,[grant.grantId]:now}}));return result;
}
export async function creditRequest(url,key,path="",body){
 if(!/^[A-Za-z0-9_-]{43}$/.test(key||""))throw Error("尚未完成公開行情配對");
 const res=await fetch(url+"/api/paper/credits/broker"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+key,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",signal:AbortSignal.timeout(8000),redirect:"error"});
 if(!res.ok)throw Error("模擬點發放服務未確認（"+res.status+"）；若曾提交，請從待核對發放使用相同識別碼重試");
 return res.json();
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const points=n=>Number.isSafeInteger(n)?(n/100).toLocaleString("zh-TW",{minimumFractionDigits:2,maximumFractionDigits:2}):"—";
export function renderCredits({key,accounts,aliases,audit,notice="",next=null,unsafe=false}){
 const pending=Object.values(audit.intents).filter(x=>!Object.hasOwn(audit.done,x.grantId));
 const form=(a,retry=false)=>`<form method="post" action="/admin/credits/grant"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="account" value="${esc(retry?a.account:a.account_id)}"><input type="hidden" name="grantId" value="${retry?esc(a.grantId):randomUUID()}"><input type="hidden" name="revision" value="${a.revision}"><label>發放額度（符文石） <input type="number" name="amountPoints" min="1" max="100000" step="1" required ${retry?'readonly value="'+a.amountPoints+'"':""}></label><label>理由 <input name="reason" maxlength="160" required ${retry?'readonly value="'+esc(a.reason)+'"':""}></label><label><input type="checkbox" name="confirmed" value="yes" required>確認僅發放無價值模擬點</label><button>${retry?"重試原發放識別碼":"確認發放"}</button></form>`;
 return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>交易所符文石｜主播發放</title><style>:root{color-scheme:dark}body{background:#101722;color:#e8edf5;font:15px/1.65 system-ui;padding:20px;max-width:1100px;margin:auto}a{color:#efc56c}section{border:1px solid #34475b;padding:14px;border-radius:8px;margin:12px 0}input,button{font:inherit;padding:8px;border-radius:6px}button{background:#efc56c;color:#17202c;border:0;cursor:pointer}form{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.muted{color:#a7bacb}${adminCss}section{padding:clamp(18px,2.5vw,26px);margin:24px 0}section form{margin-top:18px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:18px;align-items:end}form label{display:grid;gap:8px}form label input:not([type=checkbox]){width:100%;min-height:44px}form label:has(input[type=checkbox]){display:flex;align-items:center;gap:8px;grid-column:1/-1}form button{grid-column:1/-1;justify-self:start;min-height:44px}@media(max-width:590px){section form{grid-template-columns:1fr}}
</style>${adminHeader("交易所符文石｜主播免費發放","/admin/credits")}<aside class="admin-note private-note"><p><strong>免費模擬點：</strong>與 Blizzard 遊戲貨幣、Twitch 忠誠點數及現金無關；不得兌現、退點、換獎或轉讓。</p><p><strong>發放條件：</strong>每筆1–100,000符文石，只能發給已開戶且對應本機股東的人。</p><p><strong>避免重覆：</strong>逐筆人工確認及備註。網路失敗時只使用原發放識別碼重試。</p></aside>${adminNotice(notice)}${unsafe?"<p>本機發放稽核異常，已停用發放。</p>":""}<section><h2>待核對發放</h2>${pending.map(x=>`<section><strong>${esc(aliases.get(x.account)??"未核對帳戶")}｜${esc(x.grantId)}</strong><p>${x.amountPoints} 符文石｜${esc(x.reason)}</p>${!unsafe&&aliases.has(x.account)?form(x,true):""}</section>`).join("")||"<p>尚無未確認發放。</p>"}</section><section><h2>已核對模擬帳戶</h2>${accounts.filter(a=>aliases.has(a.account_id)&&hex(a.account_id)&&Number.isSafeInteger(a.revision)).map(a=>`<section><strong>${esc(aliases.get(a.account_id))}</strong>｜餘額 ${points(a.balance_cents)} 符文石${!unsafe?form(a):""}</section>`).join("")||"<p>此頁沒有對應的本機股東帳戶。</p>"}${hex(next)?`<a href="/admin/credits?after=${next}">下一頁</a>`:""}</section></html>`;
}

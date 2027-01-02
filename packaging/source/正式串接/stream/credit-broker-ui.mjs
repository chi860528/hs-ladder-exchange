import {releaseVersion} from "./version.mjs"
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
// Resolve only requested account hashes. Use verified OAuth login or exact Twitch user ID,
 // never an unverified alias or a guessed username. Names stay in the authenticated local UI.
const validLogin=x=>typeof x==="string"&&/^[A-Za-z0-9_]{1,30}$/.test(x);
export async function resolveBrokerNames(publishKey,ledger,productLedger,accounts,helix){
 const names=new Map(),wanted=new Set();
 for(const a of accounts??[]){const hash=a?.account_id??a?.accountRef;if(!hex(hash))continue;wanted.add(hash);if(validLogin(a.login))names.set(hash,"@"+a.login)}
 if(!/^[A-Za-z0-9_-]{43}$/.test(publishKey||"")||typeof helix!=="function")return names;
 const uidToHash=new Map();
 for(const e of [...Object.values(ledger?.events??{}),...Object.values(productLedger?.events??{})]){
  if(typeof e.uid!=="string"||!/^\d{1,30}$/.test(e.uid))continue;
  const hash=recognitionAccount(publishKey,e.uid);if(wanted.has(hash)&&!names.has(hash))uidToHash.set(e.uid,hash);
 }
 const ids=[...uidToHash.keys()];
 for(let i=0;i<ids.length;i+=100){const batch=ids.slice(i,i+100),allowed=new Set(batch);try{
  const r=await helix("/users?"+new URLSearchParams(batch.map(id=>["id",id])));
  for(const u of Array.isArray(r?.data)?r.data:[])if(allowed.has(u?.id)&&validLogin(u.login))names.set(uidToHash.get(u.id),"@"+u.login);
 }catch{/* unresolved remains visibly disabled; viewer can sign in to refresh OAuth identity */}}
 return names;
}
export const newCreditAudit=()=>({version:1,intents:{},done:{},expired:{}});
const customer=id=>hex(id)&&id!=="0".repeat(64);
export function validCreditGrant(x){return !!x&&customer(x.account)&&uuid(x.grantId)&&Number.isSafeInteger(x.amountPoints)&&x.amountPoints>=1&&x.amountPoints<=100000&&Number.isSafeInteger(x.revision)&&x.revision>=0&&typeof x.reason==="string"&&x.reason.trim()===x.reason&&x.reason.length>0&&x.reason.length<=160&&!/[\u0000-\u001f\u007f]/.test(x.reason)}
export function validateCreditAudit(log){
 if(log?.version!==1||[log?.intents,log?.done,log?.expired===undefined?{}:log.expired].some(x=>typeof x!=="object"||!x||Array.isArray(x)))throw Error("符文石發放稽核資料異常");
 for(const [id,x] of Object.entries(log.intents))if(!validCreditGrant(x)||id!==x.grantId)throw Error("發放意圖資料異常");
 // V33.6 has no expired map. Keep all historical intents, including receipts
 // which can no longer be submitted due to a proven revision change.
 for(const map of [log.done,log.expired??{}])for(const [id,t] of Object.entries(map)){
  if(!Object.hasOwn(log.intents,id)||!Number.isSafeInteger(t)||Object.hasOwn(log.done,id)&&Object.hasOwn(log.expired??{},id))throw Error("發放完成註記異常");
 }
 return log;
}
export const pendingCredits=audit=>Object.values(audit.intents).filter(x=>!Object.hasOwn(audit.done,x.grantId)&&!Object.hasOwn(audit.expired??{},x.grantId));
const identical=(a,b)=>["account","grantId","amountPoints","reason","revision"].every(k=>a[k]===b[k]);
function receiptMatches(x,g){
 return g?.grant_id===x.grantId&&g.amount_cents===x.amountPoints*100&&g.reason===x.reason&&g.prior_revision===x.revision&&g.resulting_revision===x.revision+1&&Number.isSafeInteger(g.prior_balance_cents)&&g.prior_balance_cents>=0&&Number.isSafeInteger(g.resulting_balance_cents)&&g.resulting_balance_cents===g.prior_balance_cents+g.amount_cents;
}
function recordStatus({grant,readAudit,saveAudit,authorized,now=Date.now()},field){
 const audit=validateCreditAudit(readAudit()),id=grant.grantId;
 if(!authorized()||!audit.intents[id]||!identical(audit.intents[id],grant))throw Error("授權或發放內容已變更，請重新核對");
 try{saveAudit(validateCreditAudit({...audit,[field]:{...audit[field],[id]:now}}))}
 catch{throw Error("本機稽核檔無法更新，請保留原紀錄再查核，勿另開新單")}
}
// Read-only on the cloud. A restart cannot lose either a pending ID or its original terms.
export async function checkCreditGrant(options){
 const {grant,readReceipt,readAudit,authorized}=options;
 if(!authorized()||!validCreditGrant(grant))throw Error("查核資料異常");
 const audit=validateCreditAudit(readAudit()),id=grant.grantId;
 if(!audit.intents[id]||!identical(audit.intents[id],grant))throw Error("發放識別碼內容衝突");
 if(Object.hasOwn(audit.done,id))return {ok:true,replayed:true};
 if(Object.hasOwn(audit.expired??{},id))return {expired:true};
 const data=await readReceipt(grant);
 if(!authorized()||data?.account?.account_id!==grant.account)throw Error("原帳戶無法核對，請保留發放紀錄");
 const exact=data.checkedGrantId===id;
 // An older Worker only serves the 100 latest grants. A matching receipt is
 // evidence, but an omitted one is never evidence of non-payment.
 const receipt=exact?data.grant:data.grants?.find(g=>g.grant_id===id);
 if(receipt){
  if(!receiptMatches(grant,receipt))throw Error("原發放識別碼與雲端收據不符，已停止重送");
  recordStatus(options,"done");
  return {ok:true,replayed:true,account:data.account,grant:receipt};
 }
 if(!exact||data.grant!==null||!Number.isSafeInteger(data.account.revision)||data.account.revision<grant.revision)throw Error("未能精確查核原識別碼，請保留待核對紀錄");
 if(data.account.revision>grant.revision){
  recordStatus(options,"expired");
  return {expired:true};
 }
 return {pending:true};
}
export async function submitCreditGrant(options){
 const {grant,aliases,readAudit,saveAudit,readAccount,post,authorized,readReceipt}=options;
 if(!authorized()||!validCreditGrant(grant)||!aliases.has(grant.account))throw Error("不是可核對的本機帳號或發放資料異常");
 let audit=validateCreditAudit(readAudit()),old=audit.intents[grant.grantId];
 if(old&&!identical(old,grant))throw Error("發放識別碼內容衝突，請使用原本的資料重試");
 if(Object.hasOwn(audit.done,grant.grantId))return {ok:true,replayed:true};
 if(Object.hasOwn(audit.expired??{},grant.grantId))return {expired:true};
 if(old&&readReceipt){
  const check=await checkCreditGrant(options);
  if(check.ok||check.expired)return check;
 }
 if(!old){
  if(pendingCredits(audit).some(x=>x.account===grant.account))throw Error("此帳戶仍有待核對發放，請先查核原紀錄，勿另開新單");
  const current=await readAccount(grant.account);
  if(!authorized()||current?.account?.account_id!==grant.account||current.account.revision!==grant.revision)throw Error("帳戶已更新，請重新整理並確認金額");
  audit=validateCreditAudit(readAudit());
  if(audit.intents[grant.grantId]||pendingCredits(audit).some(x=>x.account===grant.account))throw Error("發放紀錄已變更，請重新整理並查核原紀錄");
  try{saveAudit(validateCreditAudit({...audit,intents:{...audit.intents,[grant.grantId]:grant}}))}
  catch{throw Error("本機稽核檔無法寫入，本次未送出")}
 }
 if(!authorized())throw Error("授權已失效，發放意圖仍保留");
 let result;
 try{
  result=await post(grant);
  if(result?.ok!==true||result.account?.account_id!==grant.account||!receiptMatches(grant,result.grant))throw Error("發放回覆無法核對");
 }catch(error){
  if(!readReceipt||!authorized())throw error;
  // No second POST. A cloud 503 can occur after the write has already committed.
  let check;
  try{check=await checkCreditGrant(options)}
  catch(lookup){throw Error(error.message+"。"+lookup.message)}
  if(check.ok||check.expired)return check;
  throw Error(error.message+"。暫未查到原收據，請稍後查核，勿另開新單");
 }
 recordStatus(options,"done");
 return result;
}
const stages={CREDIT_AUTH:"驗證券商",CREDIT_LIST:"讀取帳戶清單",CREDIT_ACCOUNT:"讀取帳戶",CREDIT_RECEIPT:"查核原收據",CREDIT_HISTORY:"讀取發放紀錄",CREDIT_WRITE:"寫入發放",CREDIT_VERIFY:"確認入帳"};
export async function creditRequest(url,key,path="",body,{fetcher=fetch}={}){
 if(!/^[A-Za-z0-9_-]{43}$/.test(key||""))throw Error("尚未完成公開行情配對");
 const u=new URL("/api/paper/credits/broker"+path,url);
 const read=path===""||/^\?after=[a-f0-9]{64}$/.test(path)||/^\?account=[a-f0-9]{64}(?:&current=1|&grantId=[a-f0-9-]{36})?$/.test(path);
 if(u.protocol!=="https:"||u.username||u.password||!(body?path==="/grant"&&validCreditGrant(body):read))throw Error("符文石服務路徑不符");
 const operation=body?"送出符文石發放":path.includes("&grantId=")?"查核原收據":path.includes("?account=")?"讀取受領帳戶":"讀取帳戶清單";
 const signal=AbortSignal.timeout(8500);
 for(let attempt=0;;attempt++){
  let status=0,code="",ray="";
  try{
   const res=await fetcher(u.href,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+key,...(body?{"Content-Type":"application/json",Origin:u.origin}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",signal,redirect:"error"});
   status=res.status;
   const id=res.headers?.get("cf-ray");if(/^[a-f0-9]{12,24}-[A-Z]{3}$/.test(id??""))ray="，追蹤碼 "+id;
   const data=await res.json();
   if(res.ok&&data&&typeof data==="object")return data;
   if(typeof data?.code==="string"&&Object.hasOwn(stages,data.code))code=data.code;
  }catch{/* Use bounded diagnostics only. No raw server HTML, credentials or account IDs. */}
  if(!body&&!attempt&&!signal.aborted&&[0,502,503,504].includes(status)){
   await new Promise(resolve=>setTimeout(resolve,220));
   continue;
  }
  const detail=code?stages[code]+" "+code:operation;
  const hint=status===401||status===403?"，請核對券商授權與站台配對":status===409?"，請查核原收據與帳戶版本":"";
  throw Error(detail+"未確認（"+(status||"連線中斷或逾時")+ray+"）"+hint);
 }
}
// The redirect carries only an opaque local reference. Reloads cannot POST a
// second top-up, and typing ?done=1 never manufactures a success notice.
const feedback=new Map();
export function creditRedirect(session,message,error=false){
 const id=randomUUID();
 if(feedback.size>=30)feedback.delete(feedback.keys().next().value);
 feedback.set(id,{session,message,error,until:Date.now()+600000});
 return "/admin/credits?result="+id;
}
export function creditFeedback(session,id){
 const x=feedback.get(id);
 if(!x||x.session!==session||Date.now()>=x.until)return {};
 return x.error?{warning:x.message}:{notice:x.message};
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const points=n=>Number.isSafeInteger(n)?(n/100).toLocaleString("zh-TW",{minimumFractionDigits:2,maximumFractionDigits:2}):"—";
export function renderCredits({key,accounts,aliases,audit,notice="",warning="",listError="",next=null,unsafe=false,legacyAliases=new Map()}){
 const who=id=>aliases.get(id)??legacyAliases.get(id)??"未提供 Twitch 帳號";
 const pending=pendingCredits(audit);
 const blocked=new Set(pending.map(x=>x.account));
 const hidden=(name,value)=>`<input type="hidden" name="${name}" value="${esc(value)}">`;
 const form=(a,retry=false)=>`<form method="post" action="/admin/credits/grant">
 ${hidden("key",key)}${hidden("account",retry?a.account:a.account_id)}${hidden("grantId",retry?a.grantId:randomUUID())}${hidden("revision",a.revision)}
 <label>發放額度（符文石） <input type="number" name="amountPoints" min="1" max="100000" step="1" required ${retry?'readonly value="'+a.amountPoints+'"':""}></label>
 <label>理由 <input name="reason" maxlength="160" required ${retry?'readonly value="'+esc(a.reason)+'"':""}></label>
 <label><input type="checkbox" name="confirmed" value="yes" required>確認僅發放無價值模擬點</label>
 <button>${retry?"重試原發放識別碼":"確認發放"}</button></form>`;
 const warningBox=message=>message?`<p role="alert" class="admin-note private-note">${esc(message)}</p>`:"";
 const pendingBox=x=>`<section><strong>${esc(who(x.account))}</strong>
 <p>${x.amountPoints.toLocaleString("zh-TW")} 符文石 · ${esc(x.reason)}</p><small>識別碼 ${esc(x.grantId)}</small>
 ${unsafe?"":`<form class="check-only" method="post" action="/admin/credits/check">${hidden("key",key)}${hidden("grantId",x.grantId)}<button>只查核收據，不重送</button></form>`}
 ${!unsafe&&aliases.has(x.account)?form(x,true):""}</section>`;
 const accountBox=a=>{
  const name=aliases.get(a.account_id),alias=legacyAliases.get(a.account_id);
  const status=unsafe?"本機稽核異常，發放已停用。":blocked.has(a.account_id)?"此帳戶有待核對發放，請先查核上方紀錄。":!name?"暫不可發放，請先確認 Twitch 帳號。":"";
  return `<section class="account-card" data-search="${esc([name,alias].filter(Boolean).join(" "))}">
  <strong>${esc(name??"Twitch 帳號待核對")}</strong>${alias?`<small>舊名冊　${esc(alias)}</small>`:""}
  <p>可用餘額 ${points(a.balance_cents)} 符文石</p>${status?`<p class="unverified">${status}</p>`:form(a)}</section>`;
 };
 const completed=Object.entries(audit.done).sort((a,b)=>b[1]-a[1]).slice(0,10);
 const recent=completed.length?`<details><summary>本機最近確認入帳的發放（最多 10 筆）</summary>
 ${completed.map(([id,at])=>{const x=audit.intents[id];return `<p>${esc(new Date(at).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"}))} · ${esc(who(x.account))} · ${x.amountPoints.toLocaleString("zh-TW")} 符文石 · ${esc(x.reason)}<br><small>識別碼 ${esc(id)}</small></p>`}).join("")}</details>`:"";
 return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>交易所符文石｜主播發放</title><style>
 ${adminCss}
 section{border:1px solid #40536b;background:#152333;border-radius:10px;padding:clamp(14px,2.5vw,24px);margin:18px 0}
 input,button{font:inherit;padding:8px 12px;border-radius:6px}input{min-width:0}button{background:#efc56c;color:#17202c;border:0;cursor:pointer;font-weight:700;min-height:44px}
 [hidden]{display:none!important}.account-search{width:min(100%,420px);min-height:44px;margin:8px 0}
 small{display:block;color:#a7bacb;overflow-wrap:anywhere}.account-card strong{font-size:19px}.unverified{color:#efc56c}.muted{color:#a7bacb}
 section form{margin-top:18px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:16px;align-items:end}
 form label{display:grid;gap:8px}form label input:not([type=checkbox]){width:100%;min-height:44px}
 form label:has(input[type=checkbox]){display:flex;align-items:center;gap:8px;grid-column:1/-1}
 form button{grid-column:1/-1;justify-self:start}form.check-only{display:block}form.check-only button{background:#9bc4eb;color:#142032}
 summary{cursor:pointer}details p{border-top:1px solid #40536b;padding-top:12px}
 @media(max-width:590px){section form{grid-template-columns:1fr}}
 </style>${adminHeader(releaseVersion+"｜交易所符文石發放","/admin/credits")}
 ${adminNotice(notice)}${warningBox(warning)}${warningBox(listError)}
 ${unsafe?warningBox("本機發放稽核異常，已停用發放。請保留原始稽核檔。"):""}
 <aside class="admin-note private-note"><p><strong>券商專用</strong>　每次可發放 1 至 100,000 符文石，限已開戶、可核對 Twitch 帳號的個人帳戶。</p>
 <p>符文石為免費模擬點，與 Blizzard 遊戲貨幣、Twitch 忠誠點數及現金無關，不得兌現、退點、換獎或轉讓。</p></aside>
 <section><h2>待核對發放</h2>
 ${pending.length?'<p>先查核原收據。若仍未確認，請保留原識別碼，切勿另開一筆。</p>'+pending.map(pendingBox).join(""):unsafe?"<p>無法讀取本機稽核紀錄。</p>":"<p>尚無未確認發放。</p>"}
 ${recent}</section>
 <section><h2>個人帳戶</h2><input type="search" id="creditSearch" class="account-search" placeholder="搜尋 Twitch 帳號／股東代號" aria-label="搜尋股東">
 <p class="muted">帳號已驗證時才可發放。名冊代號僅供輔助核對。</p>
 ${accounts.filter(a=>customer(a.account_id)&&Number.isSafeInteger(a.revision)).map(accountBox).join("")||(listError?"<p>請稍後重新整理帳戶清單。</p>":"<p>此頁尚無個人帳戶。</p>")}
 ${hex(next)?`<a href="/admin/credits?after=${next}">下一頁</a>`:""}</section>
 <script>const search=document.getElementById("creditSearch");function filter(){const q=search.value.normalize("NFKC").toLowerCase().trim().replace(/^@/,"");for(const row of document.querySelectorAll(".account-card"))row.hidden=!row.dataset.search.normalize("NFKC").toLowerCase().includes(q)}search.addEventListener("input",e=>{if(!e.isComposing)filter()});search.addEventListener("compositionend",filter);</script></html>`;
}

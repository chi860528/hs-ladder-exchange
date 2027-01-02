import {adminCss,adminHeader,adminNotice} from "./admin-ui.mjs";
import {sentimentEpoch} from "./sentiment.mjs";
// Authenticated local recognition execution. Nothing in this module returns Twitch points,
// money, prizes or transferable value. Public queue cannot mutate local holdings directly.
import {createHash,createHmac} from "node:crypto";
import {activeLots,planClose,planSwitch,SWITCH_COOLDOWN} from "./positions.mjs";
import {quoteForInstrument} from "./ledger.mjs";
import {executeSwitch,projectMarket} from "./execution.mjs";
import {validateLedger} from "./migration.mjs";
import {freshNagi2,nagi2ActiveLots,planNagi2Close,validateNagi2Ledger} from "./nagi2-ledger.mjs";
const symbols={NAGI:"long",NAGIR:"inverse",NAGIL:"leveraged"},validId=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const statuses=new Set(["pending","processing","executed","rejected","failed","canceled"]);
const accountOk=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export const recognitionAccount=(publishKey,uid)=>createHmac("sha256",createHash("sha256").update(publishKey).digest("hex")).update("paper-v1:account:"+uid).digest("hex");
export function normalizeRecognitionQueue(raw){
 const s=raw?.settings;if(typeof s?.paused!=="boolean"||!Number.isSafeInteger(s.revision)||s.revision<0||typeof s.reason!=="string"||!Array.isArray(raw.requests)||raw.requests.length>2000)throw Error("認列申請服務暫時不可驗證");
 const seen=new Set(),requests=raw.requests.map(r=>{const id=r?.id,account=r?.account_id??r?.account;if(!validId(id)||seen.has(id)||!accountOk(account)||!Object.hasOwn(symbols,r.symbol)||!["reduce","close","swap"].includes(r.action)||!Number.isSafeInteger(r.quantity)||r.quantity<=0||!statuses.has(r.status))throw Error("申請資料不符，已停止");seen.add(id);return {id,account,symbol:r.symbol,action:r.action,quantity:r.quantity,status:r.status,reason:typeof r.reason==="string"?r.reason.slice(0,180):"",createdAt:r.created_at??r.createdAt??null}});
 return {settings:{paused:s.paused,reason:s.reason.slice(0,180),revision:s.revision},requests};
}
function same(a,b){return a&&b&&["id","account","symbol","action","quantity"].every(k=>a[k]===b[k])}
export function recognitionReceipt(r,ledger,productLedger){
 const matches=[...(ledger?.recognitionReceipts||[]),...(productLedger?.recognitionReceipts||[])].filter(x=>x.id===r.id);
 if(matches.length>1||matches.length===1&&!same(matches[0],r))throw Error("申請收據衝突；請核對備份");
 return matches[0]??null;
}
export function recognitionOwner(r,publishKey,ledger,productLedger){
 const uids=new Set([...Object.values(ledger?.events??{}),...Object.values(productLedger?.events??{})].map(e=>e.uid).filter(u=>typeof u==="string"&&/^\d+$/.test(u)));
 const matches=[...uids].filter(u=>recognitionAccount(publishKey,u)===r.account);
 if(matches.length!==1)throw Error("申請帳號未對應本機認股人");
 return matches[0];
}
function requireQuantity(r,held){if(!Number.isSafeInteger(held)||held<=0||r.quantity>held||r.action==="reduce"&&r.quantity>=held||r.action!=="reduce"&&r.quantity!==held)throw Error("持股已變動；請股東重新提出正確數量的申請")}
export function prepareRecognition(r,{publishKey,ledger,productLedger,q,productMark,inverseState,model,support=null,now=Date.now()}){
 if(!validId(r?.id)||!accountOk(r.account)||!Object.hasOwn(symbols,r.symbol)||!["reduce","close","swap"].includes(r.action)||!Number.isSafeInteger(r.quantity)||r.quantity<=0)throw Error("申請內容不正確");
 const existing=recognitionReceipt(r,ledger,productLedger);if(existing)return {receipt:existing,replayed:true};
 const uid=recognitionOwner(r,publishKey,ledger,productLedger),side=symbols[r.symbol],operationId=(r.action==="swap"?"s:":"c:")+r.id;
 const receipt={id:r.id,account:r.account,action:r.action,symbol:r.symbol,quantity:r.quantity,operationId,at:now};
 if(side==="leveraged"){
  if(r.action==="swap")throw Error("正2不支援跨商品換邊；只能減股或清倉");
  if(!productLedger||!freshNagi2(productMark,now))throw Error("正2行情未更新");
  const held=nagi2ActiveLots(productLedger).filter(e=>e.uid===uid).reduce((n,e)=>n+e.units,0);requireQuantity(r,held);
  const close=planNagi2Close(productLedger,{id:operationId,uid,quantity:r.quantity,mark:productMark,now});
  if(!close)throw Error("已有平倉但缺少收據，停止以免重覆");
  const next=structuredClone(productLedger);(next.closes??=[]).push(close);(next.recognitionReceipts??=[]).push(receipt);validateNagi2Ledger(next);
  return {receipt,next,product:true,projected:null};
 }
 const held=activeLots(ledger).filter(e=>e.uid===uid&&e.instrument===side).reduce((n,e)=>n+e.units,0);requireQuantity(r,held);
 const sourceQuote=quoteForInstrument(q,side,now);if(!sourceQuote)throw Error("目前缺少有效行情");
 let projected=null;const next=structuredClone(ledger);
 if(r.action==="swap"){
  const sw=planSwitch(ledger,{id:operationId,uid,from:side,quantity:r.quantity,reference:quoteForInstrument(q,side==="long"?"inverse":"long",now),sourceQuote,sourceContinuity:q?.continuity,at:now,cooldownMs:SWITCH_COOLDOWN,dailyLimit:true});
  if(!sw||!Number.isFinite(sw.sourceAverage))throw Error("換邊舊基期無法估值或缺少收據；停止");
  projected=executeSwitch(next,sw,q,inverseState,now,model,support);
 }else{
  const close=planClose(ledger,{id:operationId,uid,from:side,quantity:r.quantity,sourceQuote,sourceContinuity:q?.continuity,at:now});
  if(!close)throw Error("已有平倉但缺少收據，停止以免重覆");
  close.sentimentEpoch=sentimentEpoch(next,now).id;(next.closes??=[]).push(close);projected=projectMarket(next,q,q,inverseState,{event:true,now,model,support});
 }
 (next.recognitionReceipts??=[]).push(receipt);validateLedger(next);return {receipt,next,product:false,projected};
}
export async function brokerRequest(url,key,path,body){
 if(!/^[A-Za-z0-9_-]{43}$/.test(key||""))throw Error("尚未完成公開行情配對");
 const res=await fetch(url+"/api/recognition/broker"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+key,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",signal:AbortSignal.timeout(8000),redirect:"error"});
 if(!res.ok)throw Error("申請服務暫未成功（"+res.status+"）；請重新整理確認，避免重覆執行");
 return res.json();
}
// read, claim and re-check remotely prior to synchronous local save; only then resolve.
export async function processRecognition({id,decision,expectedAccount,reason="",read,resolve,context,commit,authorized}){
 const checked=()=>{if(!authorized())throw Error("主播授權或配對已失效")};
 const get=async()=>{checked();const x=normalizeRecognitionQueue(await read());checked();const r=x.requests.find(r=>r.id===id);if(!r||r.account!==expectedAccount)throw Error("未找到相符申請");return {r,settings:x.settings}};
 let {r,settings}=await get();
 const transition=(r,status,reason)=>resolve({id:r.id,account:r.account,expectedStatus:r.status,status,reason});
 if(decision==="reject"){
  if(r.status!=="pending")throw Error("只能拒絕待處理申請");
  checked();await transition(r,"rejected",reason||"主播拒絕");return {status:"rejected"};
 }
 if(decision==="fail"){if(r.status!=="processing"||recognitionReceipt(r,context().ledger,context().productLedger))throw Error("僅能終止無本機收據的處理中申請");checked();await transition(r,"failed",reason||"本機未執行，請確認後重新申請");return {status:"failed"}}
 if(decision!=="approve")throw Error("無效操作");
 const receipt=recognitionReceipt(r,context().ledger,context().productLedger);
 if(receipt){
  if(r.status==="executed")return {status:"executed",replayed:true};
  if(r.status!=="processing")throw Error("本機收據與申請狀態不符，停止");
  checked();await transition(r,"executed","本機收據已核對");return {status:"executed",replayed:true};
 }
 if(settings.paused||!["pending","processing"].includes(r.status))throw Error("申請已暫停或狀態不符");
 // Preflight before claiming prevents changing the queue when the local operation can't execute.
 prepareRecognition(r,context());
 if(r.status==="pending"){checked();await transition(r,"processing","主播已核對");}
 const reread=await get();if(!same(r,reread.r)||reread.r.status!=="processing")throw Error("申請內容或狀態異動，停止");
 r=reread.r;checked();
 if(reread.settings.paused)throw Error("申請已暫停，保留處理中；解除暫停後重新核對");
 // No asynchronous gap between fresh revalidation and durable local write.
 const plan=prepareRecognition(r,context());if(!plan.replayed)commit(plan);
 // If this call fails or process crashes after save, durable receipt permits reconciliation.
 checked();await transition(r,"executed","本機已完成，無任何點數或獎品給付");return {status:"executed",replayed:!!plan.replayed};
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
export function renderRecognitionQueue(queue,{key,notice="",publishKey,ledger,productLedger,readOnly=false}){
 const settings=queue.settings;
 const form=(r,decision,label)=>`<form method="post" action="/admin/requests/action"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="id" value="${esc(r.id)}"><input type="hidden" name="account" value="${esc(r.account)}"><input type="hidden" name="decision" value="${decision}"><label><input type="checkbox" name="confirmed" value="yes" required>已核對本人申請</label><button>${label}</button></form>`;
 return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>認股申請｜主播審核</title><style>:root{color-scheme:dark}body{background:#101722;color:#e8edf5;font:15px/1.65 system-ui;max-width:1200px;margin:auto;padding:20px}a{color:#efc56c}section{border:1px solid #3a4b61;border-radius:8px;padding:14px;margin:12px 0}button,input{font:inherit;padding:9px;border-radius:6px}button{background:#efc56c;color:#17202c;border:0;cursor:pointer}form{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:8px 0}.muted{color:#a7bacb}${adminCss}.request-state{background:#152334}.request-state form{display:grid;grid-template-columns:minmax(160px,1fr) auto auto;gap:10px;align-items:end}.request-state label:first-of-type{display:grid;gap:4px}.request-state input[name=reason]{width:100%;background:#202d3e;color:#edf2f6;border:1px solid #40536b}.request-state button{min-height:42px;padding:10px 18px}.request-state .request-cta{white-space:nowrap}.request-state .state-reason{margin:4px 0 8px}.request-state .admin-status h2{margin:0}@media(max-width:650px){.request-state form{grid-template-columns:1fr}.request-state .request-cta{width:100%}}
</style>${adminHeader("認股申請｜主播審核","/admin/requests")}<aside class="admin-note private-note"><p><strong>申請資格：</strong>僅本人提出申請，主播核對後才生效；本機資料不得公開。</p><p><strong>減股／清倉：</strong>只終止觀察部位並記錄模擬損益，不退還 Twitch 忠誠點數，不兌換金錢或獎品。</p><p><strong>商品規則：</strong>正股、反1換邊每日一次；正2只支援減股或清倉。</p></aside>${adminNotice(notice)}<section class="request-state"><div class="admin-status"><h2>申請狀態</h2><span class="status-pill ${settings.paused?"paused":"open"}">${settings.paused?"已暫停":"已開放"}</span></div>${settings.reason?`<p class="state-reason">目前設定原因：${esc(settings.reason)}</p>`:""}<p class="admin-form-help">${settings.paused?"完成規則核對及功能驗收後，輸入原因並確認解除暫停；觀眾才能提交新申請。":"如需停止接受新申請，填寫原因並確認暫停；既有持股不受影響。"}</p>${readOnly?'<p class="admin-note">舊認股帳務已封存或結轉待核對；此頁完全唯讀。</p>':`<form method="post" action="/admin/requests/settings"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="revision" value="${settings.revision}"><input type="hidden" name="paused" value="${settings.paused?"no":"yes"}"><label>操作原因<input name="reason" maxlength="100" placeholder="例如：功能驗收" required></label><label><input type="checkbox" name="confirmed" value="yes" required>確認操作</label><button class="request-cta">${settings.paused?"確認解除暫停":"確認暫停申請"}</button></form>`}</section>${queue.requests.map(r=>{let alias="未核對",receipt=null;try{const uid=recognitionOwner(r,publishKey,ledger,productLedger);alias=[...Object.values(ledger?.events??{}),...Object.values(productLedger?.events??{})].find(e=>e.uid===uid)?.alias??"本機股東";receipt=recognitionReceipt(r,ledger,productLedger)}catch{}return `<section><strong>${esc(alias)}｜${esc(r.symbol)}｜${({reduce:"減股",close:"清倉",swap:"換邊"})[r.action]} ${r.quantity.toLocaleString("zh-TW")} 股</strong><p>${({pending:"待審核",processing:"處理中",executed:"完成",rejected:"已拒絕",failed:"失敗"})[r.status]} ・ ${esc(r.id)}<br>${esc(r.reason)}${receipt?"｜本機收據已保存":""}</p>${!readOnly&&r.status==="pending"&&!settings.paused?form(r,"approve","核准執行"):""}${!readOnly&&r.status==="pending"?form(r,"reject","拒絕申請"):""}${!readOnly&&r.status==="processing"&&(!settings.paused||receipt)?form(r,"approve",receipt?"核對收據並完成":"重新核對並繼續"):""}${!readOnly&&r.status==="processing"&&!receipt?form(r,"fail","確認未執行並終止"):""}</section>`}).join("")||"<p>目前沒有申請</p>"}</html>`;
}

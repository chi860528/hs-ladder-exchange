import {officialDisplay,historyView} from "./official-display.mjs";
import {minimumSeason,ladderStatus,ladderPanel,ladderStyle,ladderScript} from "./ladder-health.mjs";
import {issuerRequest,renderIssuer,normalizeIssuer,confirmIssuer,parseIssuerForm,issuerNotice} from "./issuer-admin.mjs";
import {fetchPaperRoster,renderPaperRoster} from "./paper-roster-ui.mjs";
import {legacyPlan,migrationRequest,renderLegacyMigration,readIpoBasis,migrationIntent,validateMigrationIntent,verifyMigrationReceipt} from "./legacy-migration.mjs";
import {GLOBAL_MARKET_ORIGIN,validGlobalPairing,requireDistinctGlobalPairing,createGlobalPublisher,createGlobalSupportPublisher} from "./global-stock-sync.mjs";
import {marginPolicyRequest,normalizeMarginPolicy,updateMarginPolicy,renderMarginPolicy,daytradePolicyRequest,normalizeDaytrade,updateDaytradePolicy,riskQueueRequest,normalizeRiskQueue,approvalQueueRequest,normalizeApprovalQueue,approvalPayload} from "./margin-policy-ui.mjs";
import {resolveBrokerNames,localCreditAliases,newCreditAudit,validateCreditAudit,submitCreditGrant,creditRequest,renderCredits,validCreditGrant,pendingCredits,checkCreditGrant,creditFeedback,creditRedirect} from "./credit-broker-ui.mjs";
import {supportAudit,findSupportReward,newSupportLedger,validateSupportLedger,setSupportListening,recordSupport,supportSummary,productSupportRewards,newProductSupportLedger,supportIds,matchProductSupport} from "./support-ledger.mjs";
import {newGapLog,validateGapLog,appendGap,checkpointGap,reviewGap} from "./gap-log.mjs";
import {renderSupportAdmin} from "./support-admin.mjs";
import {brokerRequest,normalizeRecognitionQueue,processRecognition,renderRecognitionQueue} from "./recognition-broker.mjs";
import {markSeasonClose,continuityState,continuityView,restoreLastQuote} from "./continuity.mjs";
import {searchRegional} from "./rank-search.mjs";
import {holderCode,holderFeed} from "./holder-access.mjs";
import {intradaySeries,breadthPoints} from "./intraday.mjs";
import {makePublicFeed,cleanPublicFeed} from "./public-feed.mjs";
import {archiveDaily,activitySummary,attribution} from "./market-tape.mjs";
import {reserve,ready} from "./loopback.mjs";
import {discoveryStatus} from "./discovery-health.mjs";
import {readFileSync,writeFileSync,renameSync,mkdirSync,existsSync,readdirSync,copyFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash,randomBytes} from "node:crypto";
import worker from "../worker/index.js";
import {newLedger,freshQuote as quoteWithinTTL,ingest,quoteForInstrument} from "./ledger.mjs";
import {scope,validAccount} from "./twitch-events.mjs";
import {createSocketManager} from "./twitch-socket.mjs";
import {sharesForTitle,productForTitle,selectedRewardUnits,selectedRewardProducts,mergeLegacy} from "./twitch-rewards.mjs";
import {newNagi2Ledger,validateNagi2Ledger,bindNagi2Rewards,nagi2Mark,recordNagi2,settleNagi2,nagi2Stats,nagi2Accounts} from "./nagi2-ledger.mjs";
import {accountNames,renderAdmin} from "./twitch-admin.mjs";
import {newInverse,advanceInverse} from "./inverse.mjs";
import {dataDir} from "./data-dir.mjs";
import {projectMarket,completeClaim,executeSwitch} from "./execution.mjs";
import {validateLedger} from "./migration.mjs";
import {planSwitch,SWITCH_COOLDOWN} from "./positions.mjs";
import {appendReset,confirmStance} from "./sentiment.mjs";
import {REGIONS,newRegions,validateRegionState,regionalStatus,processRegional,composeRegional,composeRegionalFair} from "./regions.mjs";

const freshQuote=(q,now=Date.now())=>quoteWithinTTL(q,now)&&q.season>=minimumSeason(now)&&minimumSeason(q.observedAt)===minimumSeason(now);
const host="127.0.0.1",port=8789,origin="http://localhost:"+port,redirect=origin+"/oauth/callback",home=dirname(fileURLToPath(import.meta.url));
await reserve();
const dir=dataDir();
mkdirSync(dir,{recursive:true});
const html=readFileSync(resolve(home,"overlay.html"),"utf8"),quotesHtml=readFileSync(resolve(home,"quotes.html"),"utf8"),tickerHtml=readFileSync(resolve(home,"ticker.html"),"utf8"),trendHtml=readFileSync(resolve(home,"trend.html"),"utf8");
const inverseFile=resolve(dir,"nagi-inverse-quotes-v1.json");let inverseState=newInverse();if(existsSync(inverseFile)){try{inverseState=JSON.parse(readFileSync(inverseFile,"utf8"));if(inverseState.version!==1||!Array.isArray(inverseState.points))throw Error()}catch{console.error("反1行情紀錄異常，停止以免覆寫。請保留備份。");process.exit(1)}}
if(existsSync(inverseFile)&&inverseState.continuity===undefined){try{copyFileSync(inverseFile,inverseFile+".before-v26-"+Date.now()+".bak")}catch(e){console.error("無法建立月結升級前行情備份，停止以免覆寫");process.exit(1)}}
const regionalFile=resolve(dir,"nagi-regional-quotes-v1.json");let regions=newRegions();if(existsSync(regionalFile)){try{regions=validateRegionState(JSON.parse(readFileSync(regionalFile,"utf8")))}catch{console.error("三區基準資料異常，停止避免覆寫。請保留備份。");process.exit(1)}}
// 2026-12-31: verified official US #481 (page 20); use only as search hint, never as a quote.
if(!regions.naHintV14){const t=regions.trackers.US;if(!t.last){t.hint=20;t.scanning=false}regions.naHintV14=true}
const holderSecretFile=resolve(dir,"nagi-holder-lookup-secret-v1.txt");let holderSecret=null;
try{if(!existsSync(holderSecretFile))writeFileSync(holderSecretFile,randomBytes(32).toString("base64url"),{flag:"wx",mode:0o600});const saved=readFileSync(holderSecretFile,"utf8").trim();if(!/^[A-Za-z0-9_-]{43}$/.test(saved))throw Error("invalid");holderSecret=Buffer.from(saved,"base64url");if(holderSecret.length!==32)throw Error("invalid")}catch{holderSecret=null;console.warn("個人查詢碼密鑰暫不可用，行情與股東資料不受影響。")}
const viewerClientFile=resolve(dir,"nagi-viewer-client-id.txt");let viewerClientId="";
try{const x=readFileSync(viewerClientFile,"utf8").trim();if(/^[A-Za-z0-9]{16,100}$/.test(x))viewerClientId=x}catch{}
const display=officialDisplay();
const previousOrigin="https://nagi-market-live.bloomycocoa1024.chatgpt.site";
// A closed choice prevents arbitrary forwarding of the broker authorization header.
const publicUrl=GLOBAL_MARKET_ORIGIN;
const publicKeyFile=resolve(dir,"nagi-public-publish-key.txt");
let publicKey="",publicStatus="尚未配對，不對外傳送",publicBusy=false;
if(existsSync(publicKeyFile)){try{const k=readFileSync(publicKeyFile,"utf8").trim();if(/^[A-Za-z0-9_-]{43}$/.test(k)){publicKey=k;publicStatus="已配對，等待行情同步"}}catch{}}
// Deliberately separate from old private holder publisher credentials.
const legacyMigrationFile=resolve(dir,"nagi-legacy-migration-v1.json"),legacyIntentFile=resolve(dir,"nagi-legacy-migration-intent-v2.json");
let legacyMigrated=false,legacyPending=false,legacyIntentUnsafe=false,legacyIntent=null,migrationBusy=false;
try{if(existsSync(legacyIntentFile)){legacyPending=true;legacyIntent=validateMigrationIntent(JSON.parse(readFileSync(legacyIntentFile,"utf8")))}}catch{legacyPending=true;legacyIntentUnsafe=true;console.warn("歷史結轉待核對計畫異常，禁止改變或重啟舊認股")}
try{if(existsSync(legacyMigrationFile)){verifyMigrationReceipt(JSON.parse(readFileSync(legacyMigrationFile,"utf8")));legacyMigrated=true}}catch{legacyMigrated=true;console.warn("歷史結轉收據待核對；禁止再啟用舊認股")}
function saveMigrationIntent(plan){if(legacyIntentUnsafe)throw Error("本機待核對計畫異常，不可覆寫");const next=migrationIntent(plan,legacyIntent);if(!legacyIntent){writeFileSync(legacyIntentFile+".tmp",JSON.stringify(next,null,2),{mode:0o600});renameSync(legacyIntentFile+".tmp",legacyIntentFile)}legacyIntent=next;legacyPending=true}
function saveMigrationReceipt(r){const m=verifyMigrationReceipt(r);legacyMigrated=true;if(legacyIntentUnsafe)throw Error("本機待核對計畫異常，請手動比對雲端收據");if(legacyIntent)verifyMigrationReceipt(r,legacyIntent);writeFileSync(legacyMigrationFile+".tmp",JSON.stringify(r,null,2),{mode:0o600});renameSync(legacyMigrationFile+".tmp",legacyMigrationFile)}
const globalStockKeyFile=resolve(dir,"nagi-global-stock-publish-key.txt");
let globalStockKey="",globalStatus="尚未配對，不傳送全球行情",globalSupportStatus="等待應援同步";
if(existsSync(globalStockKeyFile)){try{const k=readFileSync(globalStockKeyFile,"utf8").trim();if(validGlobalPairing(k)&&k!==publicKey){globalStockKey=k;globalStatus="已配對，等待全球行情同步"}else if(k&&k===publicKey)globalStatus="全球配對需使用獨立配對碼，尚未傳送"}catch{}}
function saveGlobalStockKey(key){writeFileSync(globalStockKeyFile+".tmp",key,{mode:0o600});renameSync(globalStockKeyFile+".tmp",globalStockKeyFile);globalStockKey=key}
const saveRegions=()=>{writeFileSync(regionalFile+".tmp",JSON.stringify(regions),{mode:0o600});renameSync(regionalFile+".tmp",regionalFile)};
const saveInverse=(state=inverseState)=>{writeFileSync(inverseFile+".tmp",JSON.stringify(state),{mode:0o600});renameSync(inverseFile+".tmp",inverseFile)};
let connection="尚未授權 Twitch",q=restoreLastQuote(inverseState),hint=2,busy=false,ledger=newLedger(),file=null,config=null,token=null,clientId="",auth=null,adminSession=null,rewards=[],refreshing=null,quoteTimer;
// Restore the existing ledger before requesting any quote; reauthorization never clears it.
try{const files=readdirSync(dir).filter(x=>/^twitch-\d+-multi\.json$/.test(x));if(files.length>1)throw Error("多個頻道名冊，請先檢查備份");if(files.length===1){file=resolve(dir,files[0]);ledger=validateLedger(JSON.parse(readFileSync(file,"utf8")));if(files[0]!=="twitch-"+ledger.broadcasterId+"-multi.json")throw Error("名冊檔名與頻道不符");connection="已載入既有股東；尚未授權 Twitch"}}catch(e){console.error("本機名冊無法安全載入："+e.message);process.exit(1)}
let productLedger=null,productFile=null,productMark=null,productBusy=false;
try{const roots=readdirSync(dir).filter(x=>/^twitch-\d+-nagi2\.json$/.test(x));if(roots.length>1)throw Error("有多個正2名冊");if(roots.length===1){productFile=resolve(dir,roots[0]);productLedger=validateNagi2Ledger(JSON.parse(readFileSync(productFile,"utf8")));if(roots[0]!=="twitch-"+productLedger.broadcasterId+"-nagi2.json"||file&&ledger.broadcasterId!==productLedger.broadcasterId)throw Error("正2與原有頻道不符")}}catch(e){console.error("無法安全載入正2名冊："+e.message);process.exit(1)}
function saveProduct(next){if(!productFile||!next)return;validateNagi2Ledger(next);writeFileSync(productFile+".tmp",JSON.stringify(next,null,2),{mode:0o600});renameSync(productFile+".tmp",productFile);productLedger=next}
function loadProduct(b,units){if(productLedger&&productLedger.broadcasterId!==b)throw Error("正2頻道不符");if(!productLedger&&!Object.keys(units).length)return;productFile=resolve(dir,"twitch-"+b+"-nagi2.json");saveProduct(bindNagi2Rewards(productLedger??newNagi2Ledger(b),units))}
async function pollProduct(){if(productBusy)return;productBusy=true;try{const r=await fetch("https://hs-global-indices.chi860528.workers.dev/api/summary",{redirect:"error",credentials:"omit",signal:AbortSignal.timeout(8000),cache:"no-store"});const summary=r.ok?await r.json():null,mark=nagi2Mark(summary);display.summary(summary);productMark=mark;
 if(productLedger&&mark&&!legacyMigrated&&!legacyPending&&!migrationBusy){const x=settleNagi2(productLedger,mark);if(x.count)saveProduct(x.ledger)}}catch{display.summary(null);productMark=null}finally{productBusy=false}}

let rewardsCheckedAt=null;
let supportLedger=null,supportFile=null,supportUnsafe=false,gapLog=newGapLog(),gapUnsafe=false;
const gapFile=resolve(dir,"nagi-event-gap-v1.json");
try{const f=readdirSync(dir).filter(x=>/^twitch-\d+-support\.json$/.test(x));if(f.length>1)throw Error("多個應援名冊");if(f.length){supportFile=resolve(dir,f[0]);supportLedger=validateSupportLedger(JSON.parse(readFileSync(supportFile,"utf8")));if(f[0]!=="twitch-"+supportLedger.broadcasterId+"-support.json"||file&&ledger.broadcasterId!==supportLedger.broadcasterId)throw Error("應援名冊頻道不符")}}catch{supportUnsafe=true;supportLedger=null;console.warn("應援名冊異常，停用應援；原股東資料不受影響")}
function saveSupport(next){if(supportUnsafe||!supportFile)throw Error("應援名冊不可寫");validateSupportLedger(next);writeFileSync(supportFile+".tmp",JSON.stringify(next,null,2),{mode:0o600});renameSync(supportFile+".tmp",supportFile);supportLedger=next}
function saveGap(next){if(gapUnsafe)throw Error("斷線稽核資料需人工處理");validateGapLog(next);writeFileSync(gapFile+".tmp",JSON.stringify(next,null,2),{mode:0o600});renameSync(gapFile+".tmp",gapFile);gapLog=next}
try{if(existsSync(gapFile)){gapLog=validateGapLog(JSON.parse(readFileSync(gapFile,"utf8")));saveGap(appendGap(gapLog,"本機程式重新啟動；停機區間可能漏接"))}else{saveGap(appendGap(gapLog,"首次建立斷線稽核；先前停機區間無法自動核對"))}}catch{gapUnsafe=true;console.warn("斷線稽核資料異常，請保留原始檔並人工檢查")}
function logGap(reason){try{saveGap(appendGap(gapLog,reason))}catch{gapUnsafe=true;console.warn("斷線稽核無法寫入；請人工核對")}}
function markGapCheckpoint(){try{saveGap(checkpointGap(gapLog))}catch{gapUnsafe=true}}
setInterval(()=>{if(token&&config&&connection.includes("官方監聽中"))markGapCheckpoint()},60*1000);
function configuredSupport(b){
 if(supportUnsafe||gapUnsafe||supportLedger?.broadcasterId!==b||!supportLedger.listening)return [];
 if(supportLedger.version===1)return findSupportReward(rewards,supportLedger.rewardId)?[supportLedger.rewardId]:[];
 const plan=matchProductSupport(supportLedger,productSupportRewards(rewards));
 if(plan.ledger!==supportLedger)saveSupport(plan.ledger);
 return plan.ids;
}
let creditAudit=newCreditAudit(),creditUnsafe=false,creditBusy=false;
const creditFile=resolve(dir,"nagi-credit-grant-audit-v1.json");
try{if(existsSync(creditFile))creditAudit=validateCreditAudit(JSON.parse(readFileSync(creditFile,"utf8")))}catch{creditUnsafe=true;console.warn("符文石發放稽核異常，停用免費發放")}
function saveCreditAudit(next){if(creditUnsafe)throw Error("發放稽核不可寫");validateCreditAudit(next);writeFileSync(creditFile+".tmp",JSON.stringify(next,null,2),{mode:0o600});renameSync(creditFile+".tmp",creditFile);creditAudit=next}
const random=()=>randomBytes(32).toString("base64url");
const controlKey=random();
const save=(candidate=ledger)=>{if(!file)return;writeFileSync(file+".tmp",JSON.stringify(candidate,null,2),{mode:0o600});renameSync(file+".tmp",file)};
const ensureInitialEpoch=l=>{if(l.sentimentResets?.some(r=>r.kind==="initial"))return false;appendReset(l,{id:random(),kind:"initial",reason:"比例人氣首次啟用"});return true};
if(ensureInitialEpoch(ledger)&&file){copyFileSync(file,file+".before-v10-epoch-"+Date.now()+".bak");save()}
const load=(b,units,products)=>{const p=resolve(dir,"twitch-"+b+"-multi.json");if(file&&file!==p)throw Error("本機股東名冊與授權頻道不符，停止避免清空");let l=newLedger();if(existsSync(p)){l=JSON.parse(readFileSync(p,"utf8"));if(l.version!==1||!l.events||typeof l.events!=="object"||Array.isArray(l.events)||l.broadcasterId!==b||!l.rewardUnits||typeof l.rewardUnits!=="object")throw Error("本機資料不符，停止避免覆寫")}else{l.broadcasterId=b;l.rewardUnits={};l.importedRewards=[]}
 l.rewardProducts??={};for(const [r,n] of Object.entries(units)){if(Object.hasOwn(l.rewardUnits,r)&&(l.rewardUnits[r]!==n||(l.rewardProducts[r]||"long")!==products[r]))throw Error("既有獎勵股數或商品不符，停止避免重算");l.rewardUnits[r]=n;l.rewardProducts[r]=products[r];if(!l.importedRewards?.includes(r)){const old=resolve(dir,"twitch-"+b+"-"+r+".json");if(existsSync(old)){if(products[r]!=="long")throw Error("反1獎勵不能移轉舊版多方紀錄");mergeLegacy(l,JSON.parse(readFileSync(old,"utf8")),r,n);}(l.importedRewards??=[]).push(r)}}
 ensureInitialEpoch(l);validateLedger(l);file=p;ledger=l;save();if(freshQuote(q))publishMarket(q,true);
};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const headers={"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"same-origin"};
function reply(res,body,status=200,content="text/html; charset=utf-8"){
 if(content.startsWith("text/html")&&typeof body==="string"&&publicUrl!==previousOrigin)body=body.replaceAll('href="'+previousOrigin+'/', 'href="'+publicUrl+'/');
 res.writeHead(status,{...headers,"content-type":content==="text/plain"?"text/plain; charset=utf-8":content,"content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(body)}
const adminError=(res,message,status=403)=>reply(res,`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>券商管理｜需要確認</title><style>*{box-sizing:border-box}body{background:#172536;color:#e8edf5;font:16px/1.6 system-ui;max-width:720px;margin:32px auto;padding:20px}section{border:1px solid #40536b;background:#152333;padding:24px;border-radius:12px}h1{font-size:25px;line-height:1.3;margin:0 0 16px}.reason{border-left:3px solid #e8bf6b;padding:10px 14px;background:#2a2926;color:#f7dcaa;margin:0 0 12px}p{margin:8px 0;line-height:1.5}.error-return{margin:20px 0 22px}.error-return a,.error-actions a{display:flex;align-items:center;justify-content:center;text-align:center;min-height:44px;padding:10px 14px;border-radius:8px;text-decoration:none;font-weight:700;line-height:1.4}.error-return a{width:max-content;max-width:100%;background:#294c70;color:#e4f2ff;border:1px solid #5e8bb7}.error-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.error-actions a{color:#e7edf5;background:#203348;border:1px solid #4c6783}.error-actions a.primary{background:#9bc4eb;color:#142032;border-color:#9bc4eb}@media(max-width:420px){body{padding:12px}section{padding:16px}.error-actions{grid-template-columns:1fr}}</style><section><h1>尚未符合操作條件</h1><p class="reason">${esc(message)}</p>${/授權|登入|同一瀏覽器|頻道/.test(message)?'<p>請使用同一瀏覽器及同一網址完成主播授權。</p>':"<p>完成上列條件後，即可返回相關功能重試。</p>"}<p>股東原始資料未更動。</p><nav class="error-return" aria-label="返回"><a href="/">← 返回券商大廳</a></nav><nav class="error-actions" aria-label="其他管理功能"><a class="primary" href="/admin/support">人氣聲援管理</a><a href="/admin">股東總名冊</a><a href="/admin/credits">符文石發放</a><a href="/admin/margin-policy">信用與當沖</a></nav></section></html>`,status);
const jump=(res,path,extra={})=>{res.writeHead(303,{...headers,"referrer-policy":"no-referrer",location:path,...extra});res.end()};
let latestScan=()=>null;
import {readFileSync as readScanHtml} from 'node:fs';
const scanHtml=readScanHtml(new URL('./ladder-scan.html',import.meta.url),'utf8');
import('./ladder-scan.mjs').then(m=>{latestScan=m.startWatch()}).catch(()=>console.error('本機匡列模組無法載入，請確認已解壓整包。'));
let discoveryText='正在讀取雲端匡列統計…';
async function checkDiscovery(){discoveryText=await discoveryStatus()}
checkDiscovery();setInterval(checkDiscovery,60000);
const statusPage=(message="")=>`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>皓賢 Twitch 官方串接</title><style>body{background:#172536;color:#e8edf5;font:17px/1.6 system-ui;max-width:940px;margin:32px auto;padding:24px}*{box-sizing:border-box}input,button,select{font:inherit;padding:10px 13px;max-width:100%;min-height:44px;border-radius:6px}input:not([type=checkbox]):not([type=hidden]),select{background:#f3f6fb;color:#15202f;border:1px solid #9eacbc}input[type=checkbox]{min-height:auto;margin-right:8px}form{margin:0}form[action="/authorize"],form[action="/region-hint"],form[action="/public-pair"]{display:flex;flex-wrap:wrap;align-items:center;gap:12px 16px}form[action="/authorize"],form[action="/select"],form[action="/region-hint"]{padding:16px 0;border-top:1px solid #334257;margin-top:16px}form[action="/authorize"] label,form[action="/public-pair"] label,form[action="/region-hint"] label{display:flex;align-items:center;gap:12px;flex-wrap:wrap}form[action="/region-hint"] p{flex-basis:100%;margin:0}form[action="/select"] button{margin-top:14px}.pair-actions{display:flex;gap:12px 16px;align-items:center;flex-wrap:wrap}.pair-actions form{margin:0}form[action="/public-pause"] button{background:#23344a;color:#e6effa;border:1px solid #526b86}button{cursor:pointer;min-width:150px;min-height:44px;font-weight:650}input[name=client],input[name=publishKey],input[name=globalStockKey]{width:250px}.sync-channel{border:1px solid #334257;border-radius:9px;padding:14px;margin:10px 0;background:#162334}.sync-channel h3{margin-top:0}.sync-channel .pair-actions form{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.sync-channel label{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.sync-channel form[action$="pause"] button{background:#23344a;color:#e6effa;border:1px solid #526b86}input[name=rank]{width:140px}button:hover{filter:brightness(1.1)}@media(max-width:600px){body{padding:14px;margin:12px auto}form[action="/authorize"],form[action="/region-hint"],form[action="/public-pair"]{align-items:stretch}form[action="/authorize"] label,form[action="/public-pair"] label{flex-basis:100%}.pair-actions{align-items:stretch}.nav{grid-template-columns:1fr}}a{color:#efc56c}button{background:#efc56c;color:#171616;border:0;border-radius:6px}p{color:#a9bacb}.nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:16px 0 22px}.nav.single{grid-template-columns:minmax(0,1fr)}.nav a{display:flex;justify-content:center;align-items:center;min-width:0;min-height:52px;background:#203650;border:1px solid #5279a6;border-radius:9px;color:#eef6ff;font-weight:700;padding:13px 15px;text-decoration:none;text-align:center;line-height:1.4;text-wrap:balance}.nav a:first-child{background:#9bc4eb;color:#172536;border-color:#9bc4eb}.block{border-top:1px solid #334257;padding-top:14px;margin-top:24px}.secondary{font-size:15px}b{color:#70d8a0}code{color:#efc56c}@media(max-width:600px){.nav{gap:10px}.nav a{font-size:14px;padding:12px 8px}}@media(max-width:370px){.nav{grid-template-columns:1fr}}${ladderStyle}</style><h1>皓賢 NAGI ｜ Twitch 官方串接</h1><p style="color:#efc56c;font-weight:700">V33.7 券商分帳版</p><p class="secondary">行情與 OBS 使用全球站官方天梯。帳務連線至 ${publicUrl===previousOrigin?"原交易站":"Workers 交易站"}。</p>${ladderPanel}<section class="sync-channel" aria-label="天梯自動匡列"><nav class="nav single" style="margin:0"><a href="https://hs-global-indices.chi860528.workers.dev/studio" target="_blank" rel="noopener noreferrer">自動匡列與手動補登｜開啟雲端工作室 ↗</a><a href="/ladder-scan" target="_blank" rel="noopener noreferrer">查看本機三服匡列 ↗</a></nav><p class="secondary" id="discoveryText" style="margin:10px 0 0" aria-live="polite">${esc(discoveryText)}</p></section><nav class="nav"><a href="https://hs-global-indices.chi860528.workers.dev/" target="_blank" rel="noreferrer">六大指數行情</a><a href="https://hs-global-indices.chi860528.workers.dev/stocks" target="_blank" rel="noreferrer">個股行情（六商品總覽）</a></nav><nav class="nav"><a href="${publicUrl}/book" target="_blank" rel="noreferrer">正式撮合簿（公開）</a><a href="${publicUrl}/holders" target="_blank" rel="noreferrer">正式股東交易頁</a></nav><nav class="nav single block"><a href="/admin">股東總名冊（券商）</a></nav><p>券商管理僅限本機授權；交易所使用免費符文石，不涉及真實金錢、回售或獎品。</p><p><b id="connection" aria-live="polite">${esc(connection)}</b></p><p>${legacyMigrated?"正式交易所帳戶管理採免費符文石。":(file?"必要時可由股東總名冊頁尾查看封存稽核資料。":"尚無舊認股名冊；新模擬帳戶不受影響。")}</p><p>${esc(message)}</p><form method="post" action="/authorize"><input type="hidden" name="key" value="${controlKey}"><label>Client ID（公開識別碼） <input required name="client" pattern="[A-Za-z0-9]{16,100}" value="${esc(clientId||viewerClientId)}"></label> <button>登入 Twitch 授權</button></form><section class="block"><h2>直播聲援與正式交易管理</h2><p>授權後可管理現行股東、人氣聲援及信用額度。</p><nav class="nav"><a href="/admin/support">人氣聲援管理</a><a href="/admin/margin-policy">券商信用戶審核</a></nav><nav class="nav"><a href="/admin/issuer">IPO 發行管理與券商庫存</a><a href="/admin/credits">符文石發放</a></nav></section><section class="block"><h2>觀眾入口與獨立同步</h2><div class="sync-channel"><h3>全球交易所｜匿名行情</h3><p class="secondary">個股行情入口（頁首）可放入 Nightbot 指令，無須登入。</p><p><b id="globalStatus">${esc(globalStatus)}</b></p><p><b id="globalSupportStatus">${esc(supportStatusText())}</b></p><div class="pair-actions"><form method="post" action="/global-stock-pair"><input type="hidden" name="key" value="${controlKey}"><label>全球行情私人配對碼 <input type="password" autocomplete="off" name="globalStockKey" pattern="[A-Za-z0-9_-]{43}" required></label><button>配對全球行情</button></form><form method="post" action="/global-stock-pause"><input type="hidden" name="key" value="${controlKey}"><button>停止全球行情同步</button></form></div><p class="secondary">只傳相同匿名行情合計，不傳加密或明文股東名冊。使用獨立配對碼，來源離線或過期只保留末筆並標示。</p></div><div class="sync-channel"><h3>原網站｜個人持股及行情</h3><p class="secondary">觀眾由頁首正式股東交易頁，以自己的 Twitch 帳號登入。</p><p><b id="publicStatus">${esc(publicStatus)}</b></p><div class="pair-actions"><form method="post" action="/public-pair"><input type="hidden" name="key" value="${controlKey}"><label>原網站私人配對碼 <input type="password" autocomplete="off" name="publishKey" pattern="[A-Za-z0-9_-]{43}" required></label><button>配對原網站</button></form><form method="post" action="/public-pause"><input type="hidden" name="key" value="${controlKey}"><button>停止原網站同步</button></form></div><p class="secondary">原網站仍接收匿名行情及加密個人持股，Twitch 驗證後只解密該觀眾的持倉。兩個同步通道各自配對、停止及自動重試；配對碼不要放直播或聊天室。</p></div></section><p class="secondary"><a href="https://www.hsguru.com/player-profile/Nagitololz" target="_blank" rel="noreferrer">D0nkey 玩家三服資料</a>（查找提示以官方驗證為準）</p><p>若獎勵設定為跳過申請佇列，Twitch 會直接回報 fulfilled；否則須於 Twitch 佇列完成才計入。關閉程式或斷線期間無法保證補回。請保持獎勵啟用但暫停，完成監聽後解除暫停；下播前先暫停人氣聲援。</p><p>連線狀態每 3 秒更新。股東資料（v7 起使用固定位置）：${esc(dir)}。升級沿用本機私人資料，不需要重新匯入或重複結轉；歷史帳務僅在稽核時查看。授權憑證只存記憶體、不寫入磁碟、不進 GitHub。</p><footer class="block"><h2>直播瀏覽器網址</h2><nav class="nav"><a href="/overlay" target="_blank">三商品漲幅 OBS</a><a href="/overlay?spark=arrow" target="_blank">箭頭版 OBS</a></nav><nav class="nav"><a href="/overlay?instrument=inverse" target="_blank">單獨反1 OBS</a><a href="/overlay?instrument=NAGIL" target="_blank">單獨正2 OBS</a></nav><nav class="nav"><a href="/dashboard" target="_blank">股東觀察面板</a><a href="/trend" target="_blank">人氣騰落／多空排列</a></nav></footer><script>${ladderScript}
let readingStatus=false;
async function readStatus(){
 if(readingStatus)return;
 readingStatus=true;
 const socket=document.getElementById("connection");
 try{
  const r=await fetch("/api/sync-status",{cache:"no-store",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error();
  const d=await r.json();
  document.getElementById("publicStatus").textContent=d.status;
  document.getElementById("globalStatus").textContent=d.globalStatus;
  document.getElementById("globalSupportStatus").textContent=d.globalSupportStatus;
  socket.textContent=d.connection;
  socket.dataset.state=d.connection.includes("官方監聽中")?"live":"waiting";
  drawLadder(d.ladder);
  document.getElementById("discoveryText").textContent=d.discoveryText||"暫無匡列統計";
 }catch{
  socket.dataset.state="waiting";socket.textContent="本機狀態未確認，請檢查直播程式是否開啟";
  for(const id of ["publicStatus","globalStatus","globalSupportStatus","ladderClock","discoveryText"])document.getElementById(id).textContent="本機未連線，狀態待確認";
  for(const reg of ["AP","US","EU"]){const c=document.getElementById("ladder-"+reg);c.dataset.state="delayed";c.textContent="等待更新"}
  document.getElementById("ladderHint").textContent="連線恢復後自動重新檢查。";
 }finally{readingStatus=false}
}
readStatus();setInterval(readStatus,3000);</script>`;
async function postToken(params){const r=await fetch("https://id.twitch.tv/oauth2/token",{method:"POST",body:new URLSearchParams(params),signal:AbortSignal.timeout(10000),redirect:"error"});if(!r.ok)throw Error("Twitch 授權失敗（"+r.status+"）");const t=await r.json();if(typeof t.access_token!=="string"||typeof t.refresh_token!=="string")throw Error("授權資料不完整");return t}
async function validate(t){const r=await fetch("https://id.twitch.tv/oauth2/validate",{headers:{Authorization:"OAuth "+t.access_token},signal:AbortSignal.timeout(10000),redirect:"error"});if(r.status===401)return null;if(!r.ok)throw Error("Twitch 驗證暫時失敗");return r.json()}
async function ensureToken(){
 if(!token)throw Error("請先授權");
 let v=await validate(token);
 if(!v){if(!refreshing)refreshing=(async()=>{const t=await postToken({client_id:clientId,grant_type:"refresh_token",refresh_token:token.refresh_token});const val=await validate(t);if(!validAccount(val,clientId))throw Error("頻道或權限驗證失敗");token=t;return val})().finally(()=>refreshing=null);v=await refreshing}
 if(!validAccount(v,clientId))throw Error("請使用西陵珩 @linheng0310 帳號授權，且需有讀取兌換權限");return v;
}
async function helix(path,opts={}){if(!token)throw Error("請先授權");const send=()=>fetch("https://api.twitch.tv/helix"+path,{...opts,headers:{"Client-Id":clientId,Authorization:"Bearer "+token.access_token,"Content-Type":"application/json"},signal:AbortSignal.timeout(8000),redirect:"error"});let r=await send();if(r.status===401){await ensureToken();r=await send()}if(!r.ok)throw Error("Twitch API "+r.status);return r.json()}
const sockets=createSocketManager({
 config:()=>config,canRetry:()=>Boolean(token&&config),
 subscribe:async body=>{const o=await helix("/eventsub/subscriptions",{method:"POST",body:JSON.stringify(body)});return o.data?.[0]},
 onStatus:text=>{connection=text;if(text.includes("官方監聽中"))markGapCheckpoint()},onGap:reason=>logGap(reason),
 onEvent:data=>{recordEvent(data);if(connection.includes("官方監聽中"))markGapCheckpoint()}
});
function halt(){if(config&&token)logGap("主播重新授權／調整獎勵／停止監聽；可能有接收缺口");sockets.stop()}
function connect(){
 if(!Object.keys(config?.rewardUnits||{}).length&&!config?.supportRewardIds?.length&&!config?.supportRewardId){
  sockets.stop();
  connection=supportUnsafe||gapUnsafe?"應援或稽核資料待核對，未監聽":supportLedger?.listening?"原獎勵 ID 或設定不符，未監聽，請核對人氣聲援管理":supportLedger?"已登入，應援已暫停":"已登入，應援尚未啟用，舊股東名冊保留";
  return;
 }
 sockets.start();
}
function commitQuote(projected){if(!projected)return;if(projected.changed){archiveDaily(projected.state);saveInverse(projected.state);inverseState=projected.state}q=projected.quote}
const marketModel=raw=>inverseState.marketModel==="v29"||raw?.season>158&&Date.now()>=Date.parse("2027-01-01T00:00:00+08:00")?"v29":"v22";
// Helix observations expire independently of the saved reward IDs. A failed
// refresh never rebinds rewards or silently changes the original ledger.
async function refreshRewardCheck(){
 const session=adminSession,broadcaster=config?.broadcasterId;
 if(!session||!token||!broadcaster||!supportLedger)return;
 try{
  const data=await helix("/channel_points/custom_rewards?broadcaster_id="+broadcaster+"&only_manageable_rewards=false");
  if(session!==adminSession||broadcaster!==config?.broadcasterId||!token||!Array.isArray(data.data))return;
  rewards=data.data.filter(r=>r.broadcaster_id===broadcaster);rewardsCheckedAt=Date.now();
 }catch{/* The last observation expires after two minutes. */}
}
setInterval(refreshRewardCheck,60000);
function supportView(now=Date.now()){
 if(!supportLedger)return null;
 const active=supportLedger.listening&&!supportUnsafe&&!gapUnsafe&&token&&adminSession&&config?.broadcasterId===supportLedger.broadcasterId;
 const socket=active?sockets.evidence(now):null;
 if(supportLedger.version===1)return {...supportLedger,listening:!!(socket?.add.includes(supportLedger.rewardId)&&socket.update.includes(supportLedger.rewardId))};
 const audit=supportAudit(supportLedger,rewards,token&&adminSession?rewardsCheckedAt:null,socket,now);
 const monitoring=audit.paired.filter(k=>audit.add.includes(k)&&audit.update.includes(k));
 return {...supportLedger,listening:monitoring.length>0,monitoring,audit};
}
function supportStatusText(){
 const current=supportView();
 if(!globalStockKey)return "人氣待全球配對，請在全球交易所欄位使用獨立配對碼";
 if(supportUnsafe||gapUnsafe)return "應援或稽核資料待核對，未通過驗收";
 if(!current)return "尚無應援名冊，請至人氣聲援管理核對獎勵並啟用應援";
 if(current.version===1)return globalSupportStatus+" ｜ 舊版單一獎勵"+(current.listening?"監聽中":"未監聽");
 const total=Object.keys(current.rewardMap).length,live=current.monitoring.length;
 const note=!current.listening?(supportLedger.listening?"監聽尚未就緒":"已暫停監聽"):live<total?"部分未監聽，請核對 ID":"監聽中";
 const a=current.audit,seen=Object.values(a.counted).filter(n=>n>0).length;
 return globalSupportStatus+" ｜ 名冊 "+total+"/6 · Twitch 配對 "+a.paired.length+"/6 · EventSub "+live+"/6（"+note+"） · 本次連線已計票 "+seen+"/6";
}
function publishMarket(n,event=false){commitQuote(projectMarket(ledger,n,q,inverseState,{event,model:marketModel(n),support:supportView()}))}
function recordEvent(data){
 if((config?.supportRewardIds||[]).includes(data?.reward?.id)){
  if(supportUnsafe||gapUnsafe||!supportLedger)return;
  const result=recordSupport(supportLedger,data);if(result.ledger!==supportLedger){saveSupport(result.ledger);if(result.result==="counted"&&freshQuote(q))publishMarket(q,true)}return;
 }
 if(legacyMigrated||legacyPending||migrationBusy)return;
 if(config?.rewardProducts?.[data?.reward?.id]==="leveraged"){
  if(!productLedger)return;const now=Date.now(),allowed=Object.fromEntries(Object.entries(config.rewardUnits).filter(([id])=>config.rewardProducts[id]==="leveraged")),aliases=new Map(Object.values(ledger.events).map(e=>[e.uid,e.alias]));
  const result=recordNagi2(productLedger,{data,allowed,mark:productMark,now,legacyAliases:aliases});
  if(result.ledger!==productLedger)saveProduct(result.ledger);
  return;
 }
 const now=Date.now(),key="r:"+data.redemptionId;
 // A fulfilled award waiting for a valid quote is already committed, not a new event.
 if(ledger.events[key]?.state==="awaiting_quote"&&data.status==="FULFILLED")return;
 const next=structuredClone(ledger),r=ingest(next,data,config,q,now);
 if(["ignored","duplicate","conflict"].includes(r.result))return;
 let projected=null;
 if(r.result==="granted"||r.result==="awaiting_quote"){const e=next.events[key];e.state="awaiting_quote";e.reference=null;projected=completeClaim(next,key,q,inverseState,now,marketModel(q),supportView())}
 save(next);ledger=next;commitQuote(projected);
}
function settlePending(){
 if(legacyMigrated||legacyPending||migrationBusy)return;
 const keys=Object.keys(ledger.events).filter(k=>ledger.events[k].state==="awaiting_quote").sort((a,b)=>(ledger.events[a].fulfilledAt||0)-(ledger.events[b].fulfilledAt||0));
 for(const key of keys){const next=structuredClone(ledger),projected=completeClaim(next,key,q,inverseState,Date.now(),marketModel(q),supportView());if(projected){save(next);ledger=next;commitQuote(projected)}}
}
let lastLadderCheck={regions:[],at:null};
const hintRevision=Object.fromEntries(REGIONS.map(r=>[r,0]));let repoll=false;
async function poll(){if(busy)return;busy=true;
 try{
  const observed=await Promise.all(REGIONS.map(async region=>{const t=structuredClone(regions.trackers[region]),rev=hintRevision[region];try{return [region,await searchRegional(worker,origin,region,t,{minSeason:minimumSeason()}),rev]}catch{return [region,null,rev]}}));
  if(observed.some(([region,,rev])=>rev!==hintRevision[region]))return;
  const at=Date.now(),floor=minimumSeason(at);
  for(const row of observed)if(row[1]?.data?.seasonId<floor)row[1]=null;
  lastLadderCheck={at,floor,regions:observed.map(([region,r])=>ladderStatus(region,r,at))};
  const verified={};for(const [region,r] of observed){const n=processRegional(regions,region,r);if(n)verified[region]=n}
  const last=inverseState.points.at(-1);
  // Even a valid leaderboard with no matching player can establish the new season.
  // AP is the season selector when it is an existing constituent; never infer a
  // new season from a transport error or make an old season fresh again after closing it.
  const official=Object.fromEntries(observed.filter(([region,r])=>(r?.ok||r?.status===404)&&r.data?.region===region&&Number.isSafeInteger(r.data.seasonId)).map(([region,r])=>[region,r.data.seasonId]));
  const pending=continuityState(inverseState).closes.find(c=>c.season===last?.season&&c.openedAt===null);
  const candidate=official.AP??(!regions.basket?.members?.includes("AP")?Math.max(0,...Object.values(official)):null);
  const seasonHint=Math.max(pending?.nextSeason??0,candidate??0)||null;
  if(last&&seasonHint>last.season&&markSeasonClose(inverseState,seasonHint)){saveInverse();if(q)q={...q,isFallback:true,continuity:continuityView(inverseState,q.season,q.inverse?.seriesId)}}
  const activateFair=!!regions.fairPricing||Date.now()>=Date.parse("2027-01-01T00:00:00+08:00")&&(seasonHint>158||Object.values(verified).some(x=>x.season>158));
  const cc=continuityState(inverseState),legacyScale=cc.scaleSeason===last?.season?cc.scale:1;
  const n=(activateFair?composeRegionalFair:composeRegional)(regions,verified,{legacyFundamental:last?.fundamental,legacySeason:last?.season,legacyScale,seasonHint});
  saveRegions();
  if(n){publishMarket(n);settlePending()}else if(q)q={...q,isFallback:true,continuity:continuityView(inverseState,q.season,q.inverse?.seriesId)}
 }catch{if(q)q={...q,isFallback:true}}finally{busy=false;if(repoll){repoll=false;setTimeout(poll,0)}}
}
display.poll();setInterval(()=>display.poll(),30000);
poll();quoteTimer=setInterval(poll,60000);pollProduct();setInterval(pollProduct,60000);
function publicAggregate(){
 if(!q)return null;
 const activity=activitySummary(ledger),payload=makePublicFeed(q,inverseState,regionalStatus(regions),activity,freshQuote(q)?attribution(q,inverseState.points):null,freshQuote(q),intradaySeries(q,inverseState,activity));payload.support=supportSummary(supportView());if(productLedger){const {holders,units,volume,events}=nagi2Stats(productLedger,productMark);payload.nagi2={holders,units,volume,events,at:Date.now()}}
 return cleanPublicFeed(payload);
}
const publishGlobal=createGlobalPublisher({getKey:()=>globalStockKey,getLegacyKey:()=>publicKey,makeFeed:publicAggregate,writeStatus:status=>globalStatus=status});
async function publishPublic(){
 if(!publicKey||publicBusy||!q)return;publicBusy=true;
 const key=publicKey;
 try{const payload=publicAggregate();
 const resp=await fetch(publicUrl+"/api/publish",{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+key},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000),redirect:"error"});
 if(publicKey===key)publicStatus=resp.ok?"已同步公開行情："+new Date().toLocaleTimeString("zh-TW",{timeZone:"Asia/Taipei",hour12:false}):resp.status===401?"配對碼無效":"公開同步暫時失敗（"+resp.status+"）";
 if(resp.ok&&publicKey===key){
  if(!viewerClientId||!file){publicStatus+=" ｜ 個人持股未上傳，請先完成 Twitch 登入並載入名冊";return}
  if(!holderSecret){publicStatus+=" ｜ 個人查詢暫不可用，保留原名冊";return}
  try{const encrypted=holderFeed(holderSecret,ledger,q,{publicKey:key,clientId:viewerClientId,productLedger,productMark}),body=JSON.stringify(encrypted);if(Buffer.byteLength(body)>1500000)throw Error("過大");const h=await fetch(publicUrl+"/api/publish-holders",{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+key},body,signal:AbortSignal.timeout(10000),redirect:"error"});if(publicKey===key)publicStatus+=h.ok?" ｜ 個人持股已加密同步":" ｜ 個人持股同步未完成（"+h.status+"）"}catch{if(publicKey===key)publicStatus+=" ｜ 個人持股同步暫失敗"}
 }

 }catch{if(publicKey===key)publicStatus="公開同步暫時失敗；下次自動重試"}finally{publicBusy=false}
}
setInterval(publishPublic,20000);
setInterval(publishGlobal,20000);
const sendSupport=createGlobalSupportPublisher({getKey:()=>globalStockKey,getLegacyKey:()=>publicKey,makeSupport:()=>{
 const now=Date.now(),view=supportView(now);
 return view?{...supportSummary(view,now),...(view.audit?{audit:view.audit}:{})}:null;
}});
async function publishSupport(){
 const key=globalStockKey;
 if(!key){globalSupportStatus="人氣待全球配對";return}
 if(!supportLedger){globalSupportStatus="人氣等待應援設定";return}
 const result=await sendSupport();
 if(!result||key!==globalStockKey)return;
 const stamp=new Date(result.at??Date.now()).toLocaleTimeString("zh-TW",{timeZone:"Asia/Taipei",hour12:false});
 const why={0:"連線失敗",400:"時間或摘要不符",401:"請核對獨立全球配對碼",403:"全球配對未授權",409:"資料時間衝突",503:"儲存暫時無法使用"};
 globalSupportStatus=!result.ok?"人氣同步未成功（"+(why[result.status]??result.status)+"）":
   result.verified===true?"人氣摘要已讀回比對 "+stamp:"已送出，雲端回讀尚未核對 "+stamp;
}
setInterval(publishSupport,20000);
setInterval(async()=>{if(!token)return;try{await ensureToken()}catch{halt();token=null;adminSession=null;rewards=[];rewardsCheckedAt=null;connection="Twitch 認證失效，請重新授權"}},30*60*1000);
async function form(req){const same="http://"+req.headers.host, source=req.headers.origin, site=req.headers["sec-fetch-site"];if(site==="cross-site"||site==="same-site"||!(source===same||((source==="null"||source===undefined)&&site==="same-origin")))throw Error("禁止跨站操作，請從 http://localhost:8789/ 重新開啟設定頁。");if(!req.headers["content-type"]?.startsWith("application/x-www-form-urlencoded"))throw Error("格式錯誤");let raw="";for await(const c of req){raw+=c;if(raw.length>4096)throw Error("輸入過長")}const f=new URLSearchParams(raw);if(f.get("key")!==controlKey)throw Error("請重新整理設定頁");return f}
let recognitionBusy=false;
let issuerFlash=null;
const operationTime=()=>[...(ledger.switches??[]),...(ledger.closes??[])].reduce((n,s)=>Math.max(n,s.at+1),Date.now());
ready(async(req,res)=>{
 try{
  if(!["localhost:"+port,"127.0.0.1:"+port].includes(req.headers.host))return reply(res,"Invalid Host",400,"text/plain");
  const u=new URL(req.url,origin);
  if(req.method==="GET"&&u.pathname==="/overlay"&&u.searchParams.get("view")!=="holders")return reply(res,tickerHtml);
  if(req.method==="GET"&&u.pathname==="/")return reply(res,statusPage());
  if(req.method==="GET"&&u.pathname==="/ladder-scan")return reply(res,scanHtml);
  if(req.method==="GET"&&u.pathname==="/api/ladder-scan")return reply(res,JSON.stringify(latestScan()),200,"application/json; charset=utf-8");
  if(req.method==="GET"&&u.pathname==="/quotes")return reply(res,quotesHtml);
  if(req.method==="GET"&&u.pathname==="/trend")return reply(res,trendHtml);
  if(req.method==="GET"&&u.pathname==="/api/sync-status"){
   const d=display.view(),at=d.quote?.observedAt;
   const ladder={source:d.source,at,floor:minimumSeason(),tradable:d.fresh,
    regions:d.regions.map(r=>({region:r.region,kind:!d.fresh?"unavailable":r.last?"found":r.status==="notFound"?"searching":"unavailable",season:d.quote?.season,rank:r.last?.rank,at:r.last?.observedAt??at}))};
   return reply(res,JSON.stringify({status:publicStatus,globalStatus,globalSupportStatus:supportStatusText(),connection,discoveryText,ladder,localScan:lastLadderCheck}),200,"application/json; charset=utf-8");
  }
  if(req.method==="GET"&&u.pathname==="/api/ticker"){
   const d=display.view();
   return reply(res,JSON.stringify({source:d.source,quote:d.quote,fresh:d.fresh,nagi2:d.nagi2,regions:d.regions,points:d.points.slice(-120)}),200,"application/json; charset=utf-8");
  }
  if(req.method==="GET"&&u.pathname==="/api/quotes"){
   const d=display.view();
   if(d.quote&&q?.season===d.quote.season){
    d.quote.market.breadth=q.market?.breadth;
    const byBucket=new Map(d.points.map(p=>[Math.floor(p.t/300000),p.long]));
    d.breadthPoints=breadthPoints(inverseState,q).map(({t,season,audienceBreadth})=>({t,season,audienceBreadth,long:byBucket.get(Math.floor(t/300000))}));
   }
   return reply(res,JSON.stringify({...d,activity:activitySummary(ledger),connection,
    long:historyView(ledger,d,connection,"long"),inverse:historyView(ledger,d,connection,"inverse")}),200,"application/json; charset=utf-8");
  }
  if(req.method==="GET"&&["/dashboard","/overlay"].includes(u.pathname)){return reply(res,html.replace('const MODE="site-demo";','const MODE="local-live";').replace('const OVERLAY=false;','const OVERLAY='+String(u.pathname==="/overlay")+';'))}
  if(["GET","POST"].includes(req.method)&&u.pathname==="/admin/margin-policy"||req.method==="POST"&&["/admin/daytrade-policy","/admin/credit-approval"].includes(u.pathname)){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin=")),key=publicKey,broadcaster=config?.broadcasterId;
   const authorized=()=>!!session&&session===adminSession&&!!token&&!!config&&config.broadcasterId===broadcaster&&ledger.broadcasterId===broadcaster&&publicKey===key;
   if(!authorized()||cookie!=="nagi_admin="+session)return reply(res,"請先使用主播帳號登入並啟動監聽。",403,"text/plain");
   const v=await ensureToken();if(!authorized()||v.user_id!==broadcaster)return reply(res,"授權已失效",403,"text/plain");
   const read=()=>marginPolicyRequest(publicUrl,key);
   if(req.method==="GET"){
    const policy=normalizeMarginPolicy(await read());if(!authorized())throw Error("主播授權已失效");
    const [daytrade,risk,approvalQueue,roster]=await Promise.all([daytradePolicyRequest(publicUrl,key).then(normalizeDaytrade).catch(()=>null),riskQueueRequest(publicUrl,key,u.searchParams.get("after")).then(normalizeRiskQueue).catch(()=>null),approvalQueueRequest(publicUrl,key,u.searchParams.get("approvalAfter")).then(normalizeApprovalQueue).catch(()=>null),fetchPaperRoster(publicUrl,key).catch(()=>null)]);if(!authorized())throw Error("主播授權已失效");
    const aliases=await resolveBrokerNames(key,ledger,productLedger,[...(roster?.rows??[]),...(approvalQueue?.items??[]),...(risk?.items??[])],helix);if(!authorized())throw Error("主播授權已失效");
    return reply(res,renderMarginPolicy(policy,{key:controlKey,daytrade,risk,approvalQueue,aliases,notice:u.searchParams.get("done")==="1"?"已提交單一商品政策，請核對目前設定。":""}));
   }
   const f=await form(req);if(f.get("confirmed")!=="yes"||!authorized()||!/^\d+$/.test(f.get("revision")||""))throw Error("請明確確認商品設定");
   if(u.pathname==="/admin/credit-approval"){const payload=approvalPayload(f);if(!authorized())throw Error("主播授權已失效");await approvalQueueRequest(publicUrl,key,null,payload);return jump(res,"/admin/margin-policy?done=1")}
   if(u.pathname==="/admin/daytrade-policy"){
    const enabled=f.getAll("enabled");if(enabled.length>1||enabled.length===1&&enabled[0]!=="yes")throw Error("當沖設定選項不符");
    await updateDaytradePolicy({body:{symbol:f.get("symbol"),revision:Number(f.get("revision")),enabled:enabled[0]==="yes"},read:()=>daytradePolicyRequest(publicUrl,key),write:body=>daytradePolicyRequest(publicUrl,key,body),authorized});
    return jump(res,"/admin/margin-policy?done=1");
   }
   const flags={};for(const name of ["financing","margin_short","borrow"]){const values=f.getAll(name);if(values.length>1||values.length===1&&values[0]!=="yes")throw Error("政策選項不符");flags[name]=values[0]==="yes"}
   await updateMarginPolicy({body:{symbol:f.get("symbol"),revision:Number(f.get("revision")),...flags},read,write:body=>marginPolicyRequest(publicUrl,key,body),authorized});
   return jump(res,"/admin/margin-policy?done=1");
  }
  if(req.method==="GET"&&u.pathname==="/admin/credits"||req.method==="POST"&&["/admin/credits/grant","/admin/credits/check"].includes(u.pathname)){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin=")),key=publicKey,broadcaster=config?.broadcasterId;
   const authorized=()=>!!session&&session===adminSession&&!!token&&!!config&&config.broadcasterId===broadcaster&&ledger.broadcasterId===broadcaster&&publicKey===key;
   if(!authorized()||cookie!=="nagi_admin="+session)return reply(res,"請先使用主播帳號登入並啟動監聽。",403,"text/plain");
   const v=await ensureToken();if(!authorized()||v.user_id!==broadcaster)return reply(res,"授權已失效",403,"text/plain");
   const legacyAliases=localCreditAliases(key,ledger,productLedger);
   const loadAccount=account=>creditRequest(publicUrl,key,"?account="+account+"&current=1");
   if(req.method==="GET"){
    const after=u.searchParams.get("after");
    let list={accounts:[]},listError="";
    try{
     const page=await creditRequest(publicUrl,key,after&&/^[a-f0-9]{64}$/.test(after)?"?after="+after:"");
     if(!Array.isArray(page?.accounts))throw Error("帳戶清單格式無法確認");
     list=page;
     if(list.identityUnavailable)listError="Twitch 帳號資料暫時無法讀取，僅可向能由原始 Twitch ID 核對的帳戶發放。";
    }catch(e){listError=e.message+"。這次只讀取清單，請依個別發放紀錄核對入帳。"}
    if(!authorized())throw Error("主播授權已失效");
    const visible=new Set(list.accounts.map(a=>a.account_id));
    const pending=[...new Set(pendingCredits(creditAudit).filter(x=>!visible.has(x.account)).map(x=>x.account))].slice(0,20);
    const targets=[...list.accounts];
    if(!listError)targets.push(...await Promise.all(pending.map(async account=>{try{const x=await loadAccount(account);return x.account?.account_id===account?x.account:{account_id:account}}catch{return {account_id:account}}})));
    const aliases=await resolveBrokerNames(key,ledger,productLedger,targets,helix);
    if(!authorized())throw Error("主播授權已失效");
    return reply(res,renderCredits({key:controlKey,accounts:list.accounts,aliases,legacyAliases,audit:creditAudit,unsafe:creditUnsafe,next:list.next,listError,...creditFeedback(session,u.searchParams.get("result"))}));
   }
   const f=await form(req);
   if(!authorized())return reply(res,"授權已失效",403,"text/plain");
   if(creditBusy||creditUnsafe)return jump(res,creditRedirect(session,"發放處理中或稽核異常，請稍後查核原紀錄。",true));
   const checkOnly=u.pathname==="/admin/credits/check",id=f.get("grantId");
   creditBusy=true;
   try{
    const stored=Object.hasOwn(creditAudit.intents,id)?creditAudit.intents[id]:null;
    if(checkOnly&&!stored)throw Error("找不到原發放紀錄，請確認資料目錄");
    const grant=checkOnly?stored:{account:f.get("account"),grantId:id,amountPoints:Number(f.get("amountPoints")),reason:String(f.get("reason")||"").trim(),revision:Number(f.get("revision"))};
    if(!validCreditGrant(grant))throw Error("請確認帳戶、正整數額度、理由及版本");
    const options={grant,readAudit:()=>creditAudit,saveAudit:saveCreditAudit,authorized,readReceipt:x=>creditRequest(publicUrl,key,"?account="+x.account+"&grantId="+x.grantId)};
    let result;
    if(checkOnly)result=await checkCreditGrant(options);
    else{
     if(f.get("confirmed")!=="yes"||!/^\d+$/.test(f.get("amountPoints")||"")||!/^\d+$/.test(f.get("revision")||""))throw Error("請先確認本次發放內容");
     const current=await loadAccount(grant.account);
     if(!authorized()||current.account?.account_id!==grant.account)throw Error("股東帳戶尚未確認");
     const aliases=await resolveBrokerNames(key,ledger,productLedger,[current.account],helix);
     if(!authorized()||!aliases.has(grant.account))throw Error(current.account.identityUnavailable?"Twitch 帳號資料暫時無法讀取，請稍後再試":"Twitch 帳號尚未核對，請由股東重新登入交易所");
     result=await submitCreditGrant({...options,aliases,readAccount:async()=>current,post:x=>creditRequest(publicUrl,key,"/grant",x)});
    }
    const label=grant.amountPoints.toLocaleString("zh-TW")+" 符文石 · "+id;
    if(result.expired)return jump(res,creditRedirect(session,"未入帳，原帳戶版本已更新，舊單已失效。請核對目前餘額再決定是否重新發放。"+label,true));
    if(result.pending)return jump(res,creditRedirect(session,"目前查無收據，本次查核沒有重送。確認仍需發放時，請使用原識別碼重試。"+label,true));
    return jump(res,creditRedirect(session,(result.replayed?"已核對原收據，確認入帳一次。":"符文石發放已確認。")+label));
   }catch(e){
    if(!authorized())return reply(res,"授權已失效，請登入後查核原發放紀錄。",403,"text/plain");
    const state=Object.hasOwn(creditAudit.intents,id)?"請查核原發放紀錄，勿另開新單。":checkOnly?"本次僅查核，沒有重送。":"本次未送出新發放。";
    return jump(res,creditRedirect(session,state+" "+e.message,true));
   }finally{creditBusy=false}
  }
  if(req.method==="GET"&&u.pathname==="/admin/support"||req.method==="POST"&&["/admin/support/control","/admin/support/review"].includes(u.pathname)){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
   if(!session||!token||cookie!=="nagi_admin="+session)return adminError(res,"請先在同一瀏覽器以主播帳號登入。");
   const v=await ensureToken();if(session!==adminSession||!token)return adminError(res,"主播授權已失效，請重新登入。");
   if(req.method==="GET"){
    let notice=u.searchParams.get("done")==="1"?"操作已儲存":"";
    try{const latest=await helix("/channel_points/custom_rewards?broadcaster_id="+v.user_id+"&only_manageable_rewards=false");if(!Array.isArray(latest.data))throw Error("invalid rewards");if(session===adminSession&&token){rewards=latest.data.filter(r=>r.broadcaster_id===v.user_id);rewardsCheckedAt=Date.now()}}catch{notice="目前未能重新取得 Twitch 獎勵；以下是前次讀取的設定，請稍後重新整理。"}
    if(session!==adminSession||!token||config?.broadcasterId!==v.user_id)return adminError(res,"主播授權已失效，請重新登入。");
    const current=supportView();
    return reply(res,renderSupportAdmin({key:controlKey,rewards,ledger:supportLedger,gapLog,connection,audit:current?.audit,syncText:supportStatusText(),monitoring:!!current?.listening,monitoringIds:current?.monitoring?.map(k=>current.rewardMap[k])??[],unsafe:supportUnsafe||gapUnsafe,notice,marketReady:inverseState.marketModel==="v29"&&marketModel(q)==="v29"&&freshQuote(q),legacyClear:!Object.values(ledger.events).some(e=>["pending","awaiting_quote"].includes(e.state))&&!Object.values(productLedger?.events??{}).some(e=>["pending","awaiting_quote"].includes(e.state))}));
   }
   const f=await form(req);if(f.get("confirmed")!=="yes"||session!==adminSession)throw Error("請先確認操作");
   if(u.pathname.endsWith("/review")){if(gapUnsafe)throw Error("稽核檔不可寫，請人工檢查");saveGap(reviewGap(gapLog,f.get("id"),f.get("note")));return jump(res,"/admin/support?done=1")}
   if(!config||config.broadcasterId!==v.user_id||supportUnsafe||gapUnsafe)throw Error("請先在首頁完成 Twitch 登入，並確認應援及稽核檔可用");
   const action=f.get("action"),now=Date.now();
   if(action==="pause"){
    if(!supportLedger||supportLedger.broadcasterId!==v.user_id||!supportLedger.listening)throw Error("應援未啟用");
    saveSupport(setSupportListening(supportLedger,false,now));halt();config={...config,supportRewardId:null,supportRewardIds:[]};connect();
   }else if(action==="enable"||action==="resume"){
    const latest=await helix("/channel_points/custom_rewards?broadcaster_id="+v.user_id+"&only_manageable_rewards=false");
    if(session!==adminSession||config?.broadcasterId!==v.user_id)throw Error("授權已失效");
    const available=(latest.data||[]).filter(r=>r.broadcaster_id===v.user_id);
    const legacy=supportLedger?.version===1;
    const map=legacy?{}:productSupportRewards(available);
    const plan=supportLedger?.version===2?matchProductSupport(supportLedger,map):null;
    const ids=legacy?(findSupportReward(available,supportLedger.rewardId)?[supportLedger.rewardId]:[]):plan?.ids??Object.values(map);
    if(!ids.length)throw Error("未找到可安全綁定的獎勵，請核對原獎勵 ID 與設定");
    if(ids.some(id=>Object.hasOwn(config.rewardUnits,id)))throw Error("先停止舊認股監聽，再選擇每檔商品專屬應援");
    if(action==="enable"){
     if(supportLedger)throw Error("已有原應援名冊，請先暫停並核對，避免覆寫");
     
     if(Object.values(ledger.events).some(e=>["pending","awaiting_quote"].includes(e.state))||Object.values(productLedger?.events||{}).some(e=>["pending","awaiting_quote"].includes(e.state)))throw Error("本機仍有未處理的舊認股，先核對，不啟用");
     const enabledAt=Date.now(),next=newProductSupportLedger(v.user_id,map,enabledAt);if(freshQuote(q)&&marketModel(q)==="v29"){const before=projectMarket(ledger,q,q,inverseState,{event:true,now:enabledAt,model:"v29"}),after=projectMarket(ledger,q,q,inverseState,{event:true,now:enabledAt,model:"v29",support:next});if(!before||!after||Math.abs(before.quote.market.price-after.quote.market.price)>1e-9||Math.abs(q.market.price-after.quote.market.price)>1e-7)throw Error("價格連續性尚未確認，請等下一筆行情再試");}
     supportFile=resolve(dir,"twitch-"+v.user_id+"-support.json");if(existsSync(supportFile))throw Error("已有原始應援名冊，停止覆寫");saveSupport(next);
    }else{
     if(!supportLedger||supportLedger.listening||supportLedger.broadcasterId!==v.user_id)throw Error("請先確認原應援名冊與暫停狀態");
     saveSupport(setSupportListening(plan?.ledger??supportLedger,true,Date.now()));
    }
    rewards=available;rewardsCheckedAt=Date.now();halt();config={...config,supportRewardId:legacy?ids[0]:null,supportRewardIds:ids};connect();
   }else throw Error("無效設定");
   return jump(res,"/admin/support?done=1");
  }
  if((req.method==="GET"&&u.pathname==="/admin/requests")||(req.method==="POST"&&["/admin/requests/action","/admin/requests/settings"].includes(u.pathname))){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin=")),key=publicKey,broadcaster=config?.broadcasterId;
   const authorized=()=>!!session&&session===adminSession&&token&&config?.broadcasterId===broadcaster&&ledger.broadcasterId===broadcaster&&publicKey===key&&!!file;
   if(!authorized()||cookie!=="nagi_admin="+session)return reply(res,"請先以主播帳號登入並啟動監聽。",403,"text/plain; charset=utf-8");
   const v=await ensureToken();if(!authorized()||v.user_id!==broadcaster)return reply(res,"授權已失效",403,"text/plain");
   const read=()=>brokerRequest(publicUrl,key,"");
   if(req.method==="GET"){
    const queue=normalizeRecognitionQueue(await read());if(!authorized())throw Error("主播授權已失效");
    return reply(res,renderRecognitionQueue(queue,{key:controlKey,readOnly:legacyMigrated||legacyPending||migrationBusy,notice:u.searchParams.get("done")==="1"?"操作已完成，請核對名冊。":"",publishKey:key,ledger,productLedger}));
   }
   if(legacyMigrated||legacyPending||migrationBusy)throw Error("舊認股帳務已封存或結轉待核對，禁止修改舊申請");
   if(recognitionBusy)throw Error("已有申請執行中，請稍後重新整理");
   recognitionBusy=true;try{
    const f=await form(req);if(f.get("confirmed")!=="yes"||!authorized())throw Error("請先確認操作");
    if(u.pathname==="/admin/requests/settings"){
     const q=normalizeRecognitionQueue(await read());if(!authorized())throw Error("主播授權已失效");
     const revision=Number(f.get("revision")),paused=f.get("paused")==="yes",reason=(f.get("reason")||"").trim();
     if(!Number.isSafeInteger(revision)||revision!==q.settings.revision||!["yes","no"].includes(f.get("paused"))||!reason||reason.length>100)throw Error("申請設定已變動或內容不正確");
     await brokerRequest(publicUrl,key,"/settings",{paused,reason,revision});
    }else{
     await processRecognition({id:f.get("id"),decision:f.get("decision"),expectedAccount:f.get("account"),read,resolve:body=>brokerRequest(publicUrl,key,"/resolve",body),authorized,
      context:()=>({publishKey:key,ledger,productLedger,q,productMark,inverseState,model:marketModel(q),support:supportView(),now:operationTime()}),
      commit:plan=>{
       if(!authorized())throw Error("主播授權已失效");
       if(plan.product){if(!productFile||!productLedger)throw Error("正2名冊未就緒");saveProduct(plan.next)}
       else{if(!file)throw Error("名冊未就緒");save(plan.next);ledger=plan.next;commitQuote(plan.projected)}
      }});
    }
    return jump(res,"/admin/requests?done=1");
   }finally{recognitionBusy=false}
  }
  if(req.method==="GET"&&u.pathname==="/admin/nagi2"){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
   if(!session||!token||!config||cookie!=="nagi_admin="+session)return reply(res,statusPage("請先使用主播帳號登入。"),403);
   const auth=await ensureToken();if(auth.user_id!==config.broadcasterId||session!==adminSession)return reply(res,"授權已失效",403,"text/plain");
   const rows=nagi2Accounts(productLedger,productMark),stats=nagi2Stats(productLedger,productMark);
   const format=n=>Number.isFinite(n)?n.toLocaleString("zh-TW",{maximumFractionDigits:2}):"—";
   const title=rows.length?("已認列 "+stats.units+" 股・"+stats.holders+" 位股東"):"尚無正2正式認購";
   const productTimes=t=>Number.isFinite(t)?new Date(t).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false}):"—";const transactionRows=rows.flatMap(a=>a.history.map(e=>({...e,alias:a.alias}))).sort((a,b)=>(b.redeemedEventAt??b.seenAt)-(a.redeemedEventAt??a.seenAt)).slice(0,200);
   return reply(res,`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>皓賢正2｜私人名冊</title><style>:root{color-scheme:dark}body{background:#172536;color:#e8edf5;font:15px/1.6 system-ui;max-width:1160px;margin:auto;padding:20px}a{color:#8ecbff}h1{margin:0}table{border-collapse:collapse;width:100%;min-width:680px}th,td{border-bottom:1px solid #34475b;text-align:right;padding:10px}th:first-child,td:first-child{text-align:left}.up{color:#ff667d}.down{color:#32d3ba}input,button,select{padding:8px;background:#202d3e;color:white;border:1px solid #34475b;border-radius:6px}.table-wrap{overflow:auto}.rule{color:#acbfd0}</style><a href="/admin">‹ 原股／反1私人名冊</a><h1>皓賢正2｜NAGIL 私人名冊</h1><p>${esc(title)} ｜ 今日認購觀測量 ${stats.volume} ｜ 行情 ${stats.fresh?format(productMark.price):"待有效IPO報價"}</p><p class="rule">此頁僅主播可見；不包含金錢、回售、可兌換價值。待有效報價的認購不計入持倉。</p><label>搜尋 <input id="search2" placeholder="股東代號"></label> <label>排序 <select id="sort2"><option value="units">持股高→低</option><option value="cost">成本高→低</option><option value="gain">損益高→低</option><option value="pct">報酬率高→低</option></select></label> <button id="reverse2">反向排序</button><div class="table-wrap"><table><thead><tr><th>股東</th><th>持股</th><th>均價</th><th>成本</th><th>市值</th><th>損益</th><th>報酬率</th><th>待認列</th></tr></thead><tbody id="rows2">${rows.map(a=>{const p=a.position;return '<tr data-units="'+a.units+'" data-cost="'+a.cost+'" data-gain="'+(p.change??'')+'" data-pct="'+(p.pct??'')+'"><td>'+esc(a.alias)+'</td><td>'+format(a.units)+'</td><td>'+format(p.avg)+'</td><td>'+format(a.cost)+'</td><td>'+format(p.marketValue)+'</td><td class="'+(p.change>0?'up':p.change<0?'down':'')+'">'+format(p.change)+'</td><td>'+format(p.pct)+(Number.isFinite(p.pct)?'%':'')+'</td><td>'+format(a.pending)+'</td></tr>'}).join("")}</tbody></table></div><h2>最近認購時間與買點（最多200筆）</h2><div class="table-wrap"><table><thead><tr><th>股東</th><th>Twitch兌換時間</th><th>系統接收</th><th>正式認列</th><th>來源行情</th><th>股數</th><th>買點</th><th>狀態</th></tr></thead><tbody>${transactionRows.map(e=>'<tr><td>'+esc(e.alias)+'</td><td>'+productTimes(e.redeemedEventAt)+'</td><td>'+productTimes(e.seenAt)+'</td><td>'+productTimes(e.referenceAt)+'</td><td>'+productTimes(e.reference?.observedAt)+'</td><td>'+format(e.units)+'</td><td>'+format(e.reference?.price)+'</td><td>'+esc(({granted:"已認列",pending:"待完成",awaiting_quote:"待有效行情",canceled:"取消"})[e.state])+'</td></tr>').join("")}</tbody></table></div><script>let desc=true;const rows=document.getElementById("rows2"),sort=document.getElementById("sort2"),q=document.getElementById("search2");function draw(){let all=[...rows.children],key=sort.value;const n=r=>r.dataset[key]===""?null:Number(r.dataset[key]);all.sort((a,b)=>n(a)===null?1:n(b)===null?-1:desc?n(b)-n(a):n(a)-n(b));for(const a of all){a.hidden=!a.firstElementChild.textContent.toLowerCase().includes(q.value.toLowerCase());rows.append(a)}}sort.onchange=draw;q.oninput=e=>{if(!e.isComposing)draw()};q.oncompositionend=draw;document.getElementById("reverse2").onclick=()=>{desc=!desc;draw()};draw()</script></html>`);}
  if(["GET","POST"].includes(req.method)&&u.pathname==="/admin/issuer"){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin=")),key=publicKey;
   if(!session||!token||cookie!=="nagi_admin="+session)return adminError(res,"請先完成主播 Twitch 授權");
   const v=await ensureToken(),authorized=()=>session===adminSession&&!!token&&publicKey===key&&v.user_id===ledger.broadcasterId&&String(v.login).toLowerCase()==="linheng0310";
   if(!authorized())return adminError(res,"授權或頻道不符");
   const read=()=>issuerRequest(publicUrl,key),write=body=>issuerRequest(publicUrl,key,body);
   let selected=u.searchParams.get("symbol"),sent=false;
   try{
    if(req.method==="POST"){
     const input=parseIssuerForm(await form(req));selected=input.symbol;
     const result=await confirmIssuer({input,read,write:body=>{sent=true;return write(body)},authorized});
     if(!authorized())return adminError(res,"交易站已回覆，請重新授權核對收據");
     const nonce=random().slice(0,16);
     issuerFlash={session,nonce,message:issuerNotice(result),expires:Date.now()+60000};
     return jump(res,"/admin/issuer?symbol="+selected+"&receipt="+nonce);
    }
    const data=normalizeIssuer(await read());if(!authorized())return adminError(res,"授權或配對已失效");
    const notice=issuerFlash?.session===session&&issuerFlash.nonce===u.searchParams.get("receipt")&&issuerFlash.expires>Date.now()?issuerFlash.message:"";
    if(notice)issuerFlash=null;
    return reply(res,renderIssuer({data,key:controlKey,selected,notice}));
   }catch(e){
    if(!authorized())return adminError(res,"授權或配對已失效，請重新核對庫存。");
    return reply(res,renderIssuer({error:e.message||"無法完成操作。",selected,checkRecords:sent}),req.method==="POST"?409:503);
   }
  }
  if(["GET","POST"].includes(req.method)&&u.pathname==="/admin/migration"){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin=")),key=publicKey;
   if(!session||!token||cookie!=="nagi_admin="+session)return adminError(res,"先完成主播 Twitch 授權");
   const v=await ensureToken(),authorized=()=>!!session&&session===adminSession&&!!token&&!!file&&v.user_id===ledger.broadcasterId&&publicKey===key;
   if(!authorized())return adminError(res,"頻道或舊名冊尚未核對");
   const f=req.method==="POST"?await form(req):u.searchParams;
   let remote=null,plan=null,error="",issuerPrices=null,issuerReferences=null;
   try{remote=await migrationRequest(publicUrl,key);if(!authorized())throw Error("授權已失效");if(remote.migration)saveMigrationReceipt(remote)}catch(e){error=e.message}
   if(!authorized())return adminError(res,"授權已失效");
   try{const issuer=await issuerRequest(publicUrl,key);if(!authorized())throw Error("授權已失效");const lookup={long:"NAGI",inverse:"NAGIR",leveraged:"NAGI2"};issuerPrices=Object.fromEntries(Object.entries(lookup).map(([k,s])=>[k,issuer.products?.find(p=>p.symbol===s)?.ipoPriceCents]));issuerReferences=Object.fromEntries(Object.entries(lookup).map(([k,s])=>[k,issuer.products?.find(p=>p.symbol===s)?.reference?.priceCents??null]));if(!Object.values(issuerPrices).every(n=>Number.isSafeInteger(n)&&n>0))issuerPrices=null}catch{}
   if(!authorized())return adminError(res,"授權已失效");
   let planMismatch=false;
   if(!remote?.migration)try{
    if(legacyIntentUnsafe)throw Error("本機待核對結轉計畫異常，請保留原始檔人工核對");
    let prices=legacyIntent?.prices??readIpoBasis(k=>f.get(k));
    if(legacyIntent&&["long","inverse","leveraged"].some(k=>f.has(k))){const requested=readIpoBasis(k=>f.get(k));if(["long","inverse","leveraged"].some(k=>requested[k]!==prices[k])){planMismatch=true;error="已有原結轉計畫；已鎖定原價格，不能改價"}}
    plan=legacyPlan(ledger,productLedger,key,prices);if(legacyIntent)migrationIntent(plan,legacyIntent)
   }catch(e){error=e.message;plan=null;planMismatch=true}
   const enabled=!!remote&&!remote.migration&&!!plan&&!legacyMigrated&&!legacyIntentUnsafe&&!planMismatch&&!Object.keys(config?.rewardUnits||{}).length&&!migrationBusy;
   const view={plan,remote,error,key:controlKey,enabled,locked:legacyPending,issuerPrices,issuerReferences};
   if(req.method==="GET")return reply(res,renderLegacyMigration(view));
   if(!enabled||!authorized()||f.get("confirmed")!=="yes"||f.get("plan")!==plan.planHash)throw Error("結轉條件或預覽已變更，請重新整理核對");
   if(recognitionBusy||migrationBusy)throw Error("正在處理舊認購申請，請稍後");
   recognitionBusy=true;migrationBusy=true;
   try{
    const old=normalizeRecognitionQueue(await brokerRequest(publicUrl,key,""));if(old.requests.some(x=>x.status==="processing"))throw Error("仍有處理中的舊申請，請先完整核對其本機收據。");
    if(!authorized())throw Error("授權已失效");if(!old.settings.paused)await brokerRequest(publicUrl,key,"/settings",{paused:true,reason:"一次性歷史帳務結轉",revision:old.settings.revision});if(!authorized())throw Error("授權已失效");
    const current=legacyPlan(ledger,productLedger,key,plan.prices);migrationIntent(current,migrationIntent(plan));saveMigrationIntent(current);
    const result=await migrationRequest(publicUrl,key,current);
    // A completed cloud write must be durably remembered even if the browser auth changed.
    saveMigrationReceipt(result);if(!authorized())return adminError(res,"操作收據已保留，請重新授權核對");
    return reply(res,renderLegacyMigration({remote:result,notice:"已完成雲端原子結轉，原名冊仍保留供歷史核對。",locked:true}));
   }catch(e){return reply(res,renderLegacyMigration({...view,error:e.message,locked:legacyPending,enabled:!!legacyIntent&&!legacyMigrated&&!legacyIntentUnsafe&&authorized()}),409)}
   finally{recognitionBusy=false;migrationBusy=false}
  }
  if(req.method==="GET"&&u.pathname==="/admin"){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
   if(!session||!token||cookie!=="nagi_admin="+session)return adminError(res,"請先在同一瀏覽器完成主播 Twitch 授權，再開啟私人名冊。");
   const v=await ensureToken();if(file&&v.user_id!==ledger.broadcasterId||session!==adminSession)return adminError(res,"本機頻道或授權不符");
   const rosterKey=publicKey;let roster=null,error="";try{roster=await fetchPaperRoster(publicUrl,rosterKey,{authorized:()=>session===adminSession&&!!token&&publicKey===rosterKey})}catch(e){error=e.message}
   if(session!==adminSession||!token||publicKey!==rosterKey)return adminError(res,"授權或配對已變更");
   const aliases=localCreditAliases(rosterKey,ledger,productLedger),names=await resolveBrokerNames(rosterKey,ledger,productLedger,roster?.rows??[],helix);
   if(session!==adminSession||!token||publicKey!==rosterKey)return adminError(res,"授權或配對已變更");
   if(roster)roster={...roster,rows:roster.rows.map(r=>({...r,login:r.login??names.get(r.accountRef)?.slice(1)??null}))};
   return reply(res,renderPaperRoster({roster,error,aliases,migrated:legacyMigrated}));
  }
  if(req.method==="GET"&&u.pathname==="/admin/history"){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
   if(!session||!token||cookie!=="nagi_admin="+session)return adminError(res,"請先在同一瀏覽器完成主播 Twitch 授權，再開啟私人名冊。");
   const v=await ensureToken();if(file&&v.user_id!==ledger.broadcasterId||config&&v.user_id!==config.broadcasterId||productLedger&&v.user_id!==productLedger.broadcasterId)return adminError(res,"已授權頻道與本機名冊不符。");const legacyEditable=!legacyMigrated&&!legacyPending&&!migrationBusy&&!!config&&Object.keys(config.rewardUnits||{}).length>0;
   const copy=structuredClone(ledger),lookup=await accountNames({...copy,events:{...copy.events,...Object.fromEntries(Object.entries(productLedger?.events??{}).map(([k,e])=>["product:"+k,e]))}},helix);
   if(session!==adminSession||!token)return reply(res,"授權已失效",403,"text/plain");
   return reply(res,renderAdmin(copy,q,{...lookup,historical:true,productLedger,productMark,lookupCodes:holderSecret?new Map([...Object.values(copy.events),...Object.values(productLedger?.events??{})].filter(e=>e.state==="granted"&&e.reference).map(e=>[e.uid,holderCode(holderSecret,e.uid)])):new Map(),controlKey:legacyEditable?controlKey:"",dailyLimit:true,notice:!legacyEditable?"目前舊認購已停止或尚未啟動；名冊仍可完整查詢（唯讀），不需要先開啟舊獎勵。":u.searchParams.get("switched")==="1"?"換邊成功，原始兌換與總股數均已保留。":u.searchParams.get("reset")==="1"?"人氣週期已重置。所有人的股數、買點與操作歷史保持不變。":u.searchParams.get("confirmed")==="1"?"已確認本期股東立場；股數與買點不變。":""}));
  }
  if(req.method==="POST"&&["/admin/sentiment-reset","/admin/stance"].includes(u.pathname)){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
   if(!session||!token||!config||!file||legacyMigrated||legacyPending||migrationBusy||!Object.keys(config.rewardUnits||{}).length||cookie!=="nagi_admin="+session)return reply(res,"舊認購尚未啟動或已停止，歷史名冊唯讀。",403,"text/plain; charset=utf-8");
   const f=await form(req),v=await ensureToken();if(session!==adminSession||!config||v.user_id!==config.broadcasterId||v.user_id!==ledger.broadcasterId)throw Error("主播授權已失效，請重新登入。");
   const next=structuredClone(ledger),reset=u.pathname==="/admin/sentiment-reset",now=Date.now();
   if(f.get("confirmed")!=="yes")throw Error("請確認操作。");
   const changed=reset?appendReset(next,{id:f.get("requestId"),reason:f.get("reason"),at:now}):confirmStance(next,{id:f.get("requestId"),uid:f.get("uid"),now});
   if(changed){validateLedger(next);if(reset)copyFileSync(file,file+".before-sentiment-reset-"+now+".bak");save(next);ledger=next;if(freshQuote(q))publishMarket(q,true)}
   return jump(res,reset?"/admin/history?reset=1":"/admin/history?confirmed=1");
  }
  if(req.method==="POST"&&u.pathname==="/admin/switch"){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
   if(!session||!token||!config||!file||legacyMigrated||legacyPending||migrationBusy||!Object.keys(config.rewardUnits||{}).length||cookie!=="nagi_admin="+session)return reply(res,"舊認購尚未啟動或已停止，歷史名冊唯讀。",403,"text/plain; charset=utf-8");
   const f=await form(req),v=await ensureToken();if(session!==adminSession||!config||v.user_id!==config.broadcasterId||v.user_id!==ledger.broadcasterId)throw Error("主播授權已失效，請重新登入。");
   const from=f.get("from"),to=from==="long"?"inverse":"long",quantityText=f.get("quantity")||"";
   if(f.get("confirmed")!=="yes"||!/^\d+$/.test(quantityText))throw Error("請確認觀眾本人要求並輸入正整數股數。");
   const operationAt=operationTime(),sw=planSwitch(ledger,{id:"s:"+f.get("requestId"),uid:f.get("uid"),from,quantity:Number(quantityText),reference:quoteForInstrument(q,to),sourceQuote:quoteForInstrument(q,from),sourceContinuity:q?.continuity,at:operationAt,cooldownMs:SWITCH_COOLDOWN,dailyLimit:true});
   if(sw){
    const next=structuredClone(ledger);const projected=executeSwitch(next,sw,q,inverseState,operationAt,marketModel(q),supportView());validateLedger(next);
    if(!ledger.switches?.length)copyFileSync(file,file+".before-v8-switches-"+Date.now()+".bak");
    save(next);ledger=next;commitQuote(projected);
   }
   return jump(res,"/admin/history?switched=1");
  }
  if(req.method==="GET"&&u.pathname==="/api/state")return reply(res,JSON.stringify(historyView(ledger,display.view(),connection,u.searchParams.get("instrument")==="inverse"?"inverse":"long")) ,200,"application/json; charset=utf-8");
  if(req.method==="POST"&&u.pathname==="/global-stock-pair"){const f=await form(req),k=requireDistinctGlobalPairing(f.get("globalStockKey")||"",publicKey);saveGlobalStockKey(k);globalStatus="已配對，等待全球行情同步";publishGlobal();publishSupport();return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/global-stock-pause"){await form(req);saveGlobalStockKey("");globalStatus="已停止全球匿名行情同步";globalSupportStatus="已停止人氣同步";return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/public-pair"){const f=await form(req),k=f.get("publishKey")||"";if(!/^[A-Za-z0-9_-]{43}$/.test(k))throw Error("配對碼格式不正確");if(globalStockKey&&k===globalStockKey)throw Error("原網站與全球匿名行情需使用不同配對碼");writeFileSync(publicKeyFile+".tmp",k,{mode:0o600});renameSync(publicKeyFile+".tmp",publicKeyFile);publicKey=k;publicStatus="已設定配對碼，等待驗證同步";publishPublic();return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/public-pause"){await form(req);publicKey="";writeFileSync(publicKeyFile,"",{mode:0o600});publicStatus="已停止公開同步";return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/region-hint"){const f=await form(req),region=f.get("region"),rank=Number(f.get("rank"));if(!REGIONS.includes(region)||!Number.isSafeInteger(rank)||rank<1||rank>125000)throw Error("無效排名提示");regions.trackers[region].hint=Math.ceil(rank/25);regions.trackers[region].scanning=false;hintRevision[region]++;saveRegions();if(busy)repoll=true;else setTimeout(poll,0);return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/authorize"){const f=await form(req),id=f.get("client");if(!/^[A-Za-z0-9]{16,100}$/.test(id||""))throw Error("Client ID 格式錯誤");halt();token=null;adminSession=null;rewards=[];rewardsCheckedAt=null;config=null;connection="正在等待 Twitch 授權，尚未監聽";clientId=id;auth={state:random(),verifier:random(),expires:Date.now()+300000};const p=new URLSearchParams({client_id:id,response_type:"code",redirect_uri:redirect,scope,state:auth.state,code_challenge:createHash("sha256").update(auth.verifier).digest("base64url"),code_challenge_method:"S256",force_verify:"true"});const target="https://id.twitch.tv/oauth2/authorize?"+p;return reply(res,`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>前往 Twitch 授權</title><style>body{background:#172536;color:#e8edf5;font:17px/1.6 system-ui;max-width:700px;margin:40px auto;padding:20px}a{display:inline-block;background:#efc56c;color:#171616;padding:12px 20px;border-radius:6px;font-weight:bold;text-decoration:none}</style><h1>登入連結已準備好</h1><p>請確認登入自己的西陵珩 Twitch 帳號，授權讀取忠誠點數兌換。這會開啟 Twitch 官方網站，並於授權完成後回到本機。</p><a rel="noreferrer" href="${esc(target)}">前往 Twitch 官方授權</a><p>如逾時，<a href="/">返回設定</a> 重新開始。</p>`)}
  if(req.method==="GET"&&u.pathname==="/oauth/callback"){if(u.searchParams.get("error")==="redirect_mismatch")return reply(res,statusPage("Twitch 未接受登入回呼網址。請到開發人員主控台的 NAGI Ladder Exchange 右側按「管理」，保留現有網址並核對新站的 https://hs-global-indices.chi860528.workers.dev/holders 。儲存後請從原驗證頁重新開始。"),400);if(!auth||auth.expires<Date.now()||u.searchParams.get("state")!==auth.state)return reply(res,statusPage("授權已逾時或不符，請重新開始。"),400);const a=auth;auth=null;const code=u.searchParams.get("code");if(!code)return reply(res,statusPage("未授權，請重試。"),400);token=await postToken({client_id:clientId,grant_type:"authorization_code",code,redirect_uri:redirect,code_verifier:a.verifier});const v=await ensureToken();let d=await helix("/channel_points/custom_rewards?broadcaster_id="+v.user_id+"&only_manageable_rewards=false");rewards=(d.data||[]).filter(r=>/^[0-9a-f-]{36}$/i.test(r.id)&&r.broadcaster_id===v.user_id);rewardsCheckedAt=Date.now();adminSession=random();load(v.user_id,{},{});loadProduct(v.user_id,{});config={broadcasterId:v.user_id,rewardUnits:{},rewardProducts:{},showNames:false,sentiment:true,supportRewardIds:configuredSupport(v.user_id)};if(supportLedger?.version===1)config.supportRewardId=config.supportRewardIds[0]??null;viewerClientId=clientId;try{writeFileSync(viewerClientFile+".tmp",viewerClientId,{mode:0o600});renameSync(viewerClientFile+".tmp",viewerClientFile)}catch{}connect();return jump(res,"/",{"set-cookie":"nagi_admin="+adminSession+"; Path=/admin; HttpOnly; SameSite=Strict"})}
  if(req.method==="POST"&&u.pathname==="/select")return adminError(res,"舊認股入口已停用，請由新版人氣聲援管理操作。",410);
  return reply(res,"Not found",404,"text/plain");
 }catch(e){if(req.url?.startsWith("/oauth/callback")){halt();token=null;adminSession=null;rewards=[];rewardsCheckedAt=null;connection="授權未完成，請重新登入"}if(String(req.url||"").startsWith("/admin"))return adminError(res,e instanceof Error?e.message:"私人管理頁暫時無法載入",400);return reply(res,statusPage(e instanceof Error?e.message:"操作未完成"),400)}
});
console.log("NAGI Twitch 官方串接：請在瀏覽器開啟 "+origin+" ；OBS "+origin+"/overlay");

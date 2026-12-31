import {GLOBAL_MARKET_ORIGIN,validGlobalPairing,requireDistinctGlobalPairing,createGlobalPublisher} from "./global-stock-sync.mjs";
import {marginPolicyRequest,normalizeMarginPolicy,updateMarginPolicy,renderMarginPolicy,daytradePolicyRequest,normalizeDaytrade,updateDaytradePolicy,riskQueueRequest,normalizeRiskQueue,approvalQueueRequest,normalizeApprovalQueue,approvalPayload} from "./margin-policy-ui.mjs";
import {localCreditAliases,newCreditAudit,validateCreditAudit,submitCreditGrant,creditRequest,renderCredits} from "./credit-broker-ui.mjs";
import {findSupportReward,newSupportLedger,validateSupportLedger,setSupportListening,recordSupport,supportSummary,productSupportRewards,newProductSupportLedger,supportIds} from "./support-ledger.mjs";
import {newGapLog,validateGapLog,appendGap,checkpointGap,reviewGap} from "./gap-log.mjs";
import {renderSupportAdmin} from "./support-admin.mjs";
import {brokerRequest,normalizeRecognitionQueue,processRecognition,renderRecognitionQueue} from "./recognition-broker.mjs";
import {markSeasonClose,continuityState,continuityView,restoreLastQuote} from "./continuity.mjs";
import {searchRegional} from "./rank-search.mjs";
import {holderCode,holderFeed} from "./holder-access.mjs";
import {intradaySeries,breadthPoints} from "./intraday.mjs";
import {makePublicFeed,cleanPublicFeed} from "./public-feed.mjs";
import {archiveDaily,activitySummary,attribution} from "./market-tape.mjs";
import http from "node:http";
import {readFileSync,writeFileSync,renameSync,mkdirSync,existsSync,readdirSync,copyFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash,randomBytes} from "node:crypto";
import worker from "../worker/index.js";
import {newLedger,freshQuote,ingest,snapshot,quoteForInstrument} from "./ledger.mjs";
import {scope,validAccount} from "./twitch-events.mjs";
import {createSocketManager} from "./twitch-socket.mjs";
import {sharesForTitle,productForTitle,selectedRewardUnits,selectedRewardProducts,mergeLegacy} from "./twitch-rewards.mjs";
import {newNagi2Ledger,validateNagi2Ledger,bindNagi2Rewards,nagi2Mark,recordNagi2,settleNagi2,nagi2Stats,nagi2Accounts,freshNagi2} from "./nagi2-ledger.mjs";
import {accountNames,renderAdmin} from "./twitch-admin.mjs";
import {newInverse,advanceInverse} from "./inverse.mjs";
import {dataDir} from "./data-dir.mjs";
import {projectMarket,completeClaim,executeSwitch} from "./execution.mjs";
import {validateLedger} from "./migration.mjs";
import {planSwitch,SWITCH_COOLDOWN} from "./positions.mjs";
import {appendReset,confirmStance} from "./sentiment.mjs";
import {REGIONS,newRegions,validateRegionState,regionalStatus,processRegional,composeRegional,composeRegionalFair} from "./regions.mjs";

const host="127.0.0.1",port=8789,origin="http://localhost:"+port,redirect=origin+"/oauth/callback",home=dirname(fileURLToPath(import.meta.url));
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
const publicUrl="https://nagi-market-live.bloomycocoa1024.chatgpt.site",publicKeyFile=resolve(dir,"nagi-public-publish-key.txt");
let publicKey="",publicStatus="尚未配對，不對外傳送",publicBusy=false;
if(existsSync(publicKeyFile)){try{const k=readFileSync(publicKeyFile,"utf8").trim();if(/^[A-Za-z0-9_-]{43}$/.test(k)){publicKey=k;publicStatus="已配對，等待行情同步"}}catch{}}
// Deliberately separate from old private holder publisher credentials.
const globalStockKeyFile=resolve(dir,"nagi-global-stock-publish-key.txt");
let globalStockKey="",globalStatus="尚未配對，不傳送全球行情";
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
async function pollProduct(){if(productBusy)return;productBusy=true;try{const r=await fetch("https://hs-global-indices.chi860528.workers.dev/api/summary",{signal:AbortSignal.timeout(8000),cache:"no-store"});const mark=r.ok?nagi2Mark(await r.json()):null;productMark=mark;if(productLedger&&mark){const x=settleNagi2(productLedger,mark);if(x.count)saveProduct(x.ledger)}}catch{productMark=null}finally{productBusy=false}}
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
 const found=productSupportRewards(rewards);return JSON.stringify(Object.entries(found).sort())===JSON.stringify(Object.entries(supportLedger.rewardMap).sort())?supportIds(supportLedger):[];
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
function reply(res,body,status=200,content="text/html; charset=utf-8"){res.writeHead(status,{...headers,"content-type":content,"content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(body)}
const jump=(res,path,extra={})=>{res.writeHead(303,{...headers,"referrer-policy":"no-referrer",location:path,...extra});res.end()};
const statusPage=(message="")=>`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>皓賢 Twitch 官方串接</title><style>body{background:#101722;color:#e8edf5;font:17px/1.6 system-ui;max-width:940px;margin:32px auto;padding:24px}*{box-sizing:border-box}input,button,select{font:inherit;padding:10px 13px;max-width:100%;min-height:44px;border-radius:6px}input:not([type=checkbox]):not([type=hidden]),select{background:#f3f6fb;color:#15202f;border:1px solid #9eacbc}input[type=checkbox]{min-height:auto;margin-right:8px}form{margin:0}form[action="/authorize"],form[action="/region-hint"],form[action="/public-pair"]{display:flex;flex-wrap:wrap;align-items:center;gap:12px 16px}form[action="/authorize"],form[action="/select"],form[action="/region-hint"]{padding:16px 0;border-top:1px solid #334257;margin-top:16px}form[action="/authorize"] label,form[action="/public-pair"] label,form[action="/region-hint"] label{display:flex;align-items:center;gap:12px;flex-wrap:wrap}form[action="/region-hint"] p{flex-basis:100%;margin:0}form[action="/select"] button{margin-top:14px}.pair-actions{display:flex;gap:12px 16px;align-items:center;flex-wrap:wrap}.pair-actions form{margin:0}form[action="/public-pause"] button{background:#23344a;color:#e6effa;border:1px solid #526b86}button{cursor:pointer;min-width:150px;min-height:44px;font-weight:650}input[name=client],input[name=publishKey],input[name=globalStockKey]{width:250px}.sync-channel{border:1px solid #334257;border-radius:9px;padding:14px;margin:10px 0;background:#162334}.sync-channel h3{margin-top:0}.sync-channel .pair-actions form{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.sync-channel label{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.sync-channel form[action$="pause"] button{background:#23344a;color:#e6effa;border:1px solid #526b86}input[name=rank]{width:140px}button:hover{filter:brightness(1.1)}@media(max-width:600px){body{padding:14px;margin:12px auto}form[action="/authorize"],form[action="/region-hint"],form[action="/public-pair"]{align-items:stretch}form[action="/authorize"] label,form[action="/public-pair"] label{flex-basis:100%}.pair-actions{align-items:stretch}.nav{grid-template-columns:1fr}}a{color:#efc56c}button{background:#efc56c;color:#171616;border:0;border-radius:6px}p{color:#a9bacb}.nav{display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:10px;margin:16px 0 22px}.nav a{display:block;background:#203650;border:1px solid #5279a6;border-radius:9px;color:#eef6ff;font-weight:700;padding:16px;text-decoration:none;text-align:center}.nav a:first-child{background:#efc56c;color:#171616;border-color:#efc56c}.block{border-top:1px solid #334257;padding-top:14px;margin-top:24px}.secondary{font-size:15px}b{color:#70d8a0}code{color:#efc56c}</style><h1>皓賢 NAGI ｜ Twitch 官方串接</h1><nav class="nav"><a href="https://hs-global-indices.chi860528.workers.dev/" target="_blank" rel="noreferrer">六大指數行情</a><a href="https://hs-global-indices.chi860528.workers.dev/stocks" target="_blank" rel="noreferrer">個股行情（上市商品總覽）</a></nav><nav class="nav"><a href="/trend" target="_blank">人氣騰落／多空排列</a><a href="/overlay" target="_blank">OBS 直播顯示</a></nav><nav class="nav block" style="grid-template-columns:1fr"><a href="/admin" target="_blank" rel="noreferrer">股東總名冊／換倉／個人查詢碼</a><a href="/admin/requests" target="_blank" rel="noreferrer">股東交易申請審核</a></nav><p>只讀、僅本機，匿名統計；未完成或取消的兌換不列入。無真實金錢、回售或獎品。</p><p><b>${esc(connection)}</b></p><p>本機已認列：皓賢 ${snapshot(ledger,q).units.toLocaleString("zh-TW")} 股 ｜ 反1 ${snapshot(ledger,q,{instrument:"inverse"}).units.toLocaleString("zh-TW")} 股 ｜ 正2 ${nagi2Stats(productLedger,productMark).units.toLocaleString("zh-TW")} 股。${file?"已載入名冊":"尚無名冊，舊版請先匯入"}</p><p>${esc(message)}</p><form method="post" action="/authorize"><input type="hidden" name="key" value="${controlKey}"><label>Client ID（公開識別碼） <input required name="client" pattern="[A-Za-z0-9]{16,100}" value="${esc(clientId)}"></label> <button>登入 Twitch 授權</button></form>${rewards.length?`<form method="post" action="/select"><input type="hidden" name="key" value="${controlKey}"><p>以下只供舊認股事件核對。完成舊待審後，請停止舊認股，改用每商品一項應援。勿同時啟用兩種用途。</p>${rewards.filter(r=>sharesForTitle(r.title)).sort((a,b)=>(["long","inverse","leveraged"].indexOf(productForTitle(a.title)))-(["long","inverse","leveraged"].indexOf(productForTitle(b.title)))||sharesForTitle(a.title)-sharesForTitle(b.title)).map(r=>`<label style="display:block"><input type="checkbox" name="reward" value="${esc(r.id)}" ${r.is_enabled&&(config?.rewardUnits?Object.hasOwn(config.rewardUnits,r.id):true)?"checked":""} ${r.is_enabled?"":"disabled"}> ${productForTitle(r.title)==="leveraged"?"【正2】":productForTitle(r.title)==="inverse"?"【反1】":"【皓賢】"} ${esc(r.title)} · ${esc(r.cost)} 點 · <strong>${sharesForTitle(r.title).toLocaleString("zh-TW")} 股</strong> · ${r.should_redemptions_skip_request_queue?"直接完成":"待審"}${r.is_enabled?(r.is_paused?" · 暫停，仍可監聽":""):" · 停用"}</label>`).join("")||"<p>尚未找到名稱相符的皓賢獎勵。</p>"} <button>暫時監聽舊獎勵／核對待審</button></form><form method="post" action="/select" style="margin:24px 0;padding:20px;border:1px solid #40536b;border-radius:12px"><input type="hidden" name="key" value="${controlKey}"><input type="hidden" name="mode" value="retire"><p>完成 Twitch 舊待審核對、已備份並暫停六項原認購後，停止舊認股監聽；保留全部股數與成本。</p><label style="display:block;margin:14px 0"><input type="checkbox" required name="confirmed" value="yes">已備份且核對舊待審，確認轉為新應援</label><button>停止舊認股並初始化應援</button></form>`:""}<form method="post" action="/region-hint"><input type="hidden" name="key" value="${controlKey}"><label>三區查找輔助（選填）<select name="region"><option value="AP">亞太 AP</option><option value="US">美洲 NA</option><option value="EU">歐洲 EU</option></select></label> <input name="rank" type="number" min="1" max="125000" required placeholder="已知大致排名"><button>更新查找位置</button><p>只用於查找頁碼，實際價格仍須官方榜單核對。</p></form><section class="block"><h2>觀眾入口與獨立同步</h2><div class="sync-channel"><h3>全球交易所｜匿名行情</h3><p><a href="${GLOBAL_MARKET_ORIGIN}/stocks" target="_blank" rel="noreferrer">全球上市商品行情</a>（可放 Nightbot 指令）</p><p><b id="globalStatus">${esc(globalStatus)}</b></p><div class="pair-actions"><form method="post" action="/global-stock-pair"><input type="hidden" name="key" value="${controlKey}"><label>全球行情私人配對碼 <input type="password" autocomplete="off" name="globalStockKey" pattern="[A-Za-z0-9_-]{43}" required></label><button>配對全球行情</button></form><form method="post" action="/global-stock-pause"><input type="hidden" name="key" value="${controlKey}"><button>停止全球行情同步</button></form></div><p class="secondary">只傳相同匿名行情合計，不傳加密或明文股東名冊。使用獨立配對碼，來源離線或過期只保留末筆並標示。</p></div><div class="sync-channel"><h3>原網站｜個人持股及行情</h3><p><a href="${publicUrl}/holders" target="_blank" rel="noreferrer">觀眾個人持股查詢</a>（Twitch 登入；亦可使用主播私下提供的查詢碼）</p><p><b id="publicStatus">${esc(publicStatus)}</b></p><div class="pair-actions"><form method="post" action="/public-pair"><input type="hidden" name="key" value="${controlKey}"><label>原網站私人配對碼 <input type="password" autocomplete="off" name="publishKey" pattern="[A-Za-z0-9_-]{43}" required></label><button>配對原網站</button></form><form method="post" action="/public-pause"><input type="hidden" name="key" value="${controlKey}"><button>停止原網站同步</button></form></div><p class="secondary">原網站仍接收匿名行情及加密個人持股，Twitch 驗證後只解密該觀眾的持倉。兩個同步通道各自配對、停止及自動重試；配對碼不要放直播或聊天室。</p></div></section><p class="secondary"><a href="https://www.hsguru.com/player-profile/Nagitololz" target="_blank" rel="noreferrer">D0nkey 玩家三服資料</a>（查找提示以官方驗證為準）</p><p>若獎勵設定為跳過申請佇列，Twitch 會直接回報 fulfilled；否則須於 Twitch 佇列完成才計入。關閉程式或斷線期間無法保證補回。請保持獎勵啟用但暫停，完成監聽後解除暫停；下播前先暫停認購。</p><p>此頁可重新整理查看連線狀態。股東資料（v7 起使用固定位置）：${esc(dir)}。舊版請先關閉程式並用「匯入舊股東.cmd」合併。授權憑證只存記憶體、不寫入磁碟、不進 GitHub。</p><footer class="block"><h2>直播瀏覽器網址</h2><p><a href="/overlay" target="_blank">雙向漲幅 OBS</a> ｜ <a href="/overlay?instrument=inverse" target="_blank">單獨反1 OBS</a> ｜ <a href="/overlay?spark=arrow" target="_blank">箭頭版 OBS</a> ｜ <a href="/dashboard" target="_blank">股東面板</a></p></footer><script>setInterval(async()=>{try{const r=await fetch("/api/sync-status",{cache:"no-store"});if(r.ok){const d=await r.json(),el=document.getElementById("publicStatus");if(el)el.textContent=d.status;const g=document.getElementById("globalStatus");if(g)g.textContent=d.globalStatus}}catch{}},3000)</script>`;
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
 onEvent:data=>{recordEvent(data);markGapCheckpoint()}
});
function halt(){if(config&&token)logGap("主播重新授權／調整獎勵／停止監聽；可能有接收缺口");sockets.stop()}
function connect(){if(!Object.keys(config?.rewardUnits||{}).length&&!config?.supportRewardIds?.length&&!config?.supportRewardId){sockets.stop();connection="西陵珩帳號已驗證；新應援尚未啟用，舊股東名冊保留";return}sockets.start()}
function commitQuote(projected){if(!projected)return;if(projected.changed){archiveDaily(projected.state);saveInverse(projected.state);inverseState=projected.state}q=projected.quote}
const marketModel=raw=>inverseState.marketModel==="v29"||raw?.season>158&&Date.now()>=Date.parse("2027-01-01T00:00:00+08:00")?"v29":"v22";
function supportView(){return supportLedger?{...supportLedger,listening:!!(supportLedger.listening&&supportIds(supportLedger).every(id=>(config?.supportRewardIds||[]).includes(id))&&!supportUnsafe&&!gapUnsafe&&connection.includes("官方監聽中"))}:null}
function publishMarket(n,event=false){commitQuote(projectMarket(ledger,n,q,inverseState,{event,model:marketModel(n),support:supportView()}))}
function recordEvent(data){
 if((config?.supportRewardIds||[]).includes(data?.reward?.id)){
  if(supportUnsafe||gapUnsafe||!supportLedger)return;
  const result=recordSupport(supportLedger,data);if(result.ledger!==supportLedger){saveSupport(result.ledger);if(result.result==="counted"&&freshQuote(q))publishMarket(q,true)}return;
 }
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
 const keys=Object.keys(ledger.events).filter(k=>ledger.events[k].state==="awaiting_quote").sort((a,b)=>(ledger.events[a].fulfilledAt||0)-(ledger.events[b].fulfilledAt||0));
 for(const key of keys){const next=structuredClone(ledger),projected=completeClaim(next,key,q,inverseState,Date.now(),marketModel(q),supportView());if(projected){save(next);ledger=next;commitQuote(projected)}}
}
const hintRevision=Object.fromEntries(REGIONS.map(r=>[r,0]));let repoll=false;
async function poll(){if(busy)return;busy=true;
 try{
  const observed=await Promise.all(REGIONS.map(async region=>{const t=structuredClone(regions.trackers[region]),rev=hintRevision[region];try{return [region,await searchRegional(worker,origin,region,t),rev]}catch{return [region,null,rev]}}));
  if(observed.some(([region,,rev])=>rev!==hintRevision[region]))return;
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
 if(resp.ok&&holderSecret&&publicKey===key){
  try{const encrypted=holderFeed(holderSecret,ledger,q,{publicKey:key,clientId:viewerClientId,productLedger,productMark}),body=JSON.stringify(encrypted);if(Buffer.byteLength(body)>1500000)throw Error("過大");const h=await fetch(publicUrl+"/api/publish-holders",{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+key},body,signal:AbortSignal.timeout(10000),redirect:"error"});if(publicKey===key)publicStatus+=h.ok?" ｜ 個人持股已加密同步":" ｜ 個人持股同步未完成（"+h.status+"）"}catch{if(publicKey===key)publicStatus+=" ｜ 個人持股同步暫失敗"}
 }

 }catch{if(publicKey===key)publicStatus="公開同步暫時失敗；下次自動重試"}finally{publicBusy=false}
}
setInterval(publishPublic,20000);
setInterval(publishGlobal,20000);
setInterval(async()=>{if(!token)return;try{await ensureToken()}catch{halt();token=null;adminSession=null;rewards=[];connection="Twitch 認證失效，請重新授權"}},30*60*1000);
async function form(req){const same="http://"+req.headers.host, source=req.headers.origin, site=req.headers["sec-fetch-site"];if(site==="cross-site"||site==="same-site"||!(source===same||((source==="null"||source===undefined)&&site==="same-origin")))throw Error("禁止跨站操作，請從 http://localhost:8789/ 重新開啟設定頁。");if(!req.headers["content-type"]?.startsWith("application/x-www-form-urlencoded"))throw Error("格式錯誤");let raw="";for await(const c of req){raw+=c;if(raw.length>4096)throw Error("輸入過長")}const f=new URLSearchParams(raw);if(f.get("key")!==controlKey)throw Error("請重新整理設定頁");return f}
let recognitionBusy=false;
const operationTime=()=>[...(ledger.switches??[]),...(ledger.closes??[])].reduce((n,s)=>Math.max(n,s.at+1),Date.now());
const server=http.createServer(async(req,res)=>{
 try{
  if(!["localhost:"+port,"127.0.0.1:"+port].includes(req.headers.host))return reply(res,"Invalid Host",400,"text/plain");
  const u=new URL(req.url,origin);
  if(req.method==="GET"&&u.pathname==="/overlay"&&u.searchParams.get("view")!=="holders")return reply(res,tickerHtml);
  if(req.method==="GET"&&u.pathname==="/")return reply(res,statusPage());
  if(req.method==="GET"&&u.pathname==="/quotes")return reply(res,quotesHtml);
  if(req.method==="GET"&&u.pathname==="/trend")return reply(res,trendHtml);
  if(req.method==="GET"&&u.pathname==="/api/sync-status")return reply(res,JSON.stringify({status:publicStatus,globalStatus}),200,"application/json; charset=utf-8");
  if(req.method==="GET"&&u.pathname==="/api/ticker")return reply(res,JSON.stringify({quote:q,fresh:freshQuote(q),regions:regionalStatus(regions),points:inverseState.points.slice(-120).map(({t,season,seriesId,long,inverse})=>({t,season,seriesId,long,inverse}))}),200,"application/json; charset=utf-8");
  if(req.method==="GET"&&u.pathname==="/api/quotes"){const activity=activitySummary(ledger);return reply(res,JSON.stringify({quote:q,regions:regionalStatus(regions),fresh:freshQuote(q),points:inverseState.points.slice(-2000),breadthPoints:breadthPoints(inverseState,q),intraday:intradaySeries(q,inverseState,activity),dailyBars:inverseState.dailyBars??[],attribution:freshQuote(q)?attribution(q,inverseState.points):null,activity,connection,long:snapshot(ledger,q,{instrument:"long",connection}),inverse:snapshot(ledger,q,{instrument:"inverse",connection})}),200,"application/json; charset=utf-8");}
  if(req.method==="GET"&&["/dashboard","/overlay"].includes(u.pathname)){return reply(res,html.replace('const MODE="site-demo";','const MODE="local-live";').replace('const OVERLAY=false;','const OVERLAY='+String(u.pathname==="/overlay")+';'))}
  if(["GET","POST"].includes(req.method)&&u.pathname==="/admin/margin-policy"||req.method==="POST"&&["/admin/daytrade-policy","/admin/credit-approval"].includes(u.pathname)){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin=")),key=publicKey,broadcaster=config?.broadcasterId;
   const authorized=()=>!!session&&session===adminSession&&!!token&&!!config&&config.broadcasterId===broadcaster&&ledger.broadcasterId===broadcaster&&publicKey===key;
   if(!authorized()||cookie!=="nagi_admin="+session)return reply(res,"請先使用主播帳號登入並啟動監聽。",403,"text/plain");
   const v=await ensureToken();if(!authorized()||v.user_id!==broadcaster)return reply(res,"授權已失效",403,"text/plain");
   const read=()=>marginPolicyRequest(publicUrl,key);
   if(req.method==="GET"){
    const policy=normalizeMarginPolicy(await read());if(!authorized())throw Error("主播授權已失效");
    const [daytrade,risk,approvalQueue]=await Promise.all([daytradePolicyRequest(publicUrl,key).then(normalizeDaytrade).catch(()=>null),riskQueueRequest(publicUrl,key,u.searchParams.get("after")).then(normalizeRiskQueue).catch(()=>null),approvalQueueRequest(publicUrl,key,u.searchParams.get("approvalAfter")).then(normalizeApprovalQueue).catch(()=>null)]);if(!authorized())throw Error("主播授權已失效");
    return reply(res,renderMarginPolicy(policy,{key:controlKey,daytrade,risk,approvalQueue,aliases:localCreditAliases(key,ledger,productLedger),notice:u.searchParams.get("done")==="1"?"已提交單一商品政策，請核對目前設定。":""}));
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
  if(req.method==="GET"&&u.pathname==="/admin/credits"||req.method==="POST"&&u.pathname==="/admin/credits/grant"){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin=")),key=publicKey,broadcaster=config?.broadcasterId;
   const authorized=()=>!!session&&session===adminSession&&!!token&&!!config&&config.broadcasterId===broadcaster&&ledger.broadcasterId===broadcaster&&publicKey===key;
   if(!authorized()||cookie!=="nagi_admin="+session)return reply(res,"請先使用主播帳號登入並啟動監聽。",403,"text/plain");
   const v=await ensureToken();if(!authorized()||v.user_id!==broadcaster)return reply(res,"授權已失效",403,"text/plain");
   const aliases=localCreditAliases(key,ledger,productLedger);
   if(req.method==="GET"){
    const after=u.searchParams.get("after"),list=await creditRequest(publicUrl,key,after&&/^[a-f0-9]{64}$/.test(after)?"?after="+after:"");
    if(!authorized()||!Array.isArray(list.accounts))throw Error("帳戶清單尚未確認");
    return reply(res,renderCredits({key:controlKey,accounts:list.accounts,aliases,audit:creditAudit,unsafe:creditUnsafe,next:list.next,notice:u.searchParams.get("done")==="1"?"免費模擬點發放已確認":""}));
   }
   if(creditBusy||creditUnsafe)throw Error("發放處理中或稽核異常");
   creditBusy=true;try{
    const f=await form(req);if(f.get("confirmed")!=="yes"||!authorized())throw Error("請先確認");
    await submitCreditGrant({grant:{account:f.get("account"),grantId:f.get("grantId"),amountPoints:Number(f.get("amountPoints")),reason:String(f.get("reason")||"").trim(),revision:Number(f.get("revision"))},aliases,readAudit:()=>creditAudit,saveAudit:saveCreditAudit,authorized,readAccount:a=>creditRequest(publicUrl,key,"?account="+a),post:x=>creditRequest(publicUrl,key,"/grant",x)});
    return jump(res,"/admin/credits?done=1");
   }finally{creditBusy=false}
  }
  if(req.method==="GET"&&u.pathname==="/admin/support"||req.method==="POST"&&["/admin/support/control","/admin/support/review"].includes(u.pathname)){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
   if(!session||!token||cookie!=="nagi_admin="+session)return reply(res,"請先在同一瀏覽器以主播帳號登入。",403,"text/plain");
   const v=await ensureToken();if(session!==adminSession||!token)return reply(res,"授權已失效",403,"text/plain");
   if(req.method==="GET"){
    return reply(res,renderSupportAdmin({key:controlKey,rewards,ledger:supportLedger,gapLog,connection,monitoring:!!config?.supportRewardIds?.length,unsafe:supportUnsafe||gapUnsafe,notice:u.searchParams.get("done")==="1"?"操作已儲存":""}));
   }
   const f=await form(req);if(f.get("confirmed")!=="yes"||session!==adminSession)throw Error("請先確認操作");
   if(u.pathname.endsWith("/review")){if(gapUnsafe)throw Error("稽核檔不可寫，請人工檢查");saveGap(reviewGap(gapLog,f.get("id"),f.get("note")));return jump(res,"/admin/support?done=1")}
   if(!config||config.broadcasterId!==v.user_id||supportUnsafe||gapUnsafe)throw Error("請先在首頁初始化名冊／停止舊認股，並確認應援及稽核檔可用");
   const action=f.get("action"),now=Date.now();
   if(action==="pause"){
    if(!supportLedger||supportLedger.broadcasterId!==v.user_id||!supportLedger.listening)throw Error("應援未啟用");
    saveSupport(setSupportListening(supportLedger,false,now));halt();config={...config,supportRewardId:null,supportRewardIds:[]};connect();
   }else if(action==="enable"||action==="resume"){
    const latest=await helix("/channel_points/custom_rewards?broadcaster_id="+v.user_id+"&only_manageable_rewards=false");
    if(session!==adminSession||config?.broadcasterId!==v.user_id)throw Error("授權已失效");
    const available=(latest.data||[]).filter(r=>r.broadcaster_id===v.user_id);
    const map=productSupportRewards(available),ids=Object.values(map);
    if(!ids.length||ids.some(id=>Object.hasOwn(config.rewardUnits,id)))throw Error("先停止舊認股監聽，再選擇每檔商品專屬應援");
    if(action==="enable"){
     if(supportLedger)throw Error("已有原應援名冊，請先暫停並核對，避免覆寫");
     if(inverseState.marketModel!=="v29"||marketModel(q)!=="v29"||!freshQuote(q))throw Error("尚未完成新賽季行情遷移；等有效正股報價再啟用");
     if(Object.values(ledger.events).some(e=>["pending","awaiting_quote"].includes(e.state))||Object.values(productLedger?.events||{}).some(e=>["pending","awaiting_quote"].includes(e.state)))throw Error("本機仍有未處理的舊認股，先核對，不啟用");
     const enabledAt=Date.now(),next=newProductSupportLedger(v.user_id,map,enabledAt),before=projectMarket(ledger,q,q,inverseState,{event:true,now:enabledAt,model:"v29"}),after=projectMarket(ledger,q,q,inverseState,{event:true,now:enabledAt,model:"v29",support:next});
     if(!before||!after||Math.abs(before.quote.market.price-after.quote.market.price)>1e-9||Math.abs(q.market.price-after.quote.market.price)>1e-7)throw Error("價格連續性尚未確認，請等下一筆行情再試");
     supportFile=resolve(dir,"twitch-"+v.user_id+"-support.json");if(existsSync(supportFile))throw Error("已有原始應援名冊，停止覆寫");saveSupport(next);
    }else{
     if(!supportLedger||supportLedger.listening||supportLedger.broadcasterId!==v.user_id||supportLedger.version!==2||!Object.entries(supportLedger.rewardMap).every(([symbol,id])=>map[symbol]===id))throw Error("恢復時須保留原商品獎勵ID，可增加新商品；不重置票數");
     saveSupport(setSupportListening({...supportLedger,rewardMap:map},true,Date.now()));
    }
    rewards=available;halt();config={...config,supportRewardId:null,supportRewardIds:ids};connect();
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
    return reply(res,renderRecognitionQueue(queue,{key:controlKey,notice:u.searchParams.get("done")==="1"?"操作已完成，請核對名冊。":"",publishKey:key,ledger,productLedger}));
   }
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
   return reply(res,`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>皓賢正2｜私人名冊</title><style>:root{color-scheme:dark}body{background:#101722;color:#e8edf5;font:15px/1.6 system-ui;max-width:1160px;margin:auto;padding:20px}a{color:#8ecbff}h1{margin:0}table{border-collapse:collapse;width:100%;min-width:680px}th,td{border-bottom:1px solid #34475b;text-align:right;padding:10px}th:first-child,td:first-child{text-align:left}.up{color:#ff667d}.down{color:#32d3ba}input,button,select{padding:8px;background:#202d3e;color:white;border:1px solid #34475b;border-radius:6px}.table-wrap{overflow:auto}.rule{color:#acbfd0}</style><a href="/admin">‹ 原股／反1私人名冊</a><h1>皓賢正2｜NAGIL 私人名冊</h1><p>${esc(title)} ｜ 今日認購觀測量 ${stats.volume} ｜ 行情 ${stats.fresh?format(productMark.price):"待有效IPO報價"}</p><p class="rule">此頁僅主播可見；不包含金錢、回售、可兌換價值。待有效報價的認購不計入持倉。</p><label>搜尋 <input id="search2" placeholder="股東代號"></label> <label>排序 <select id="sort2"><option value="units">持股高→低</option><option value="cost">成本高→低</option><option value="gain">損益高→低</option><option value="pct">報酬率高→低</option></select></label> <button id="reverse2">反向排序</button><div class="table-wrap"><table><thead><tr><th>股東</th><th>持股</th><th>均價</th><th>成本</th><th>市值</th><th>損益</th><th>報酬率</th><th>待認列</th></tr></thead><tbody id="rows2">${rows.map(a=>{const p=a.position;return '<tr data-units="'+a.units+'" data-cost="'+a.cost+'" data-gain="'+(p.change??'')+'" data-pct="'+(p.pct??'')+'"><td>'+esc(a.alias)+'</td><td>'+format(a.units)+'</td><td>'+format(p.avg)+'</td><td>'+format(a.cost)+'</td><td>'+format(p.marketValue)+'</td><td class="'+(p.change>0?'up':p.change<0?'down':'')+'">'+format(p.change)+'</td><td>'+format(p.pct)+(Number.isFinite(p.pct)?'%':'')+'</td><td>'+format(a.pending)+'</td></tr>'}).join("")}</tbody></table></div><h2>最近認購時間與買點（最多200筆）</h2><div class="table-wrap"><table><thead><tr><th>股東</th><th>Twitch兌換時間</th><th>系統接收</th><th>正式認列</th><th>來源行情</th><th>股數</th><th>買點</th><th>狀態</th></tr></thead><tbody>${transactionRows.map(e=>'<tr><td>'+esc(e.alias)+'</td><td>'+productTimes(e.redeemedEventAt)+'</td><td>'+productTimes(e.seenAt)+'</td><td>'+productTimes(e.referenceAt)+'</td><td>'+productTimes(e.reference?.observedAt)+'</td><td>'+format(e.units)+'</td><td>'+format(e.reference?.price)+'</td><td>'+esc(({granted:"已認列",pending:"待完成",awaiting_quote:"待有效行情",canceled:"取消"})[e.state])+'</td></tr>').join("")}</tbody></table></div><script>let desc=true;const rows=document.getElementById("rows2"),sort=document.getElementById("sort2"),q=document.getElementById("search2");function draw(){let all=[...rows.children],key=sort.value;const n=r=>r.dataset[key]===""?null:Number(r.dataset[key]);all.sort((a,b)=>n(a)===null?1:n(b)===null?-1:desc?n(b)-n(a):n(a)-n(b));for(const a of all){a.hidden=!a.firstElementChild.textContent.toLowerCase().includes(q.value.toLowerCase());rows.append(a)}}sort.onchange=draw;q.oninput=e=>{if(!e.isComposing)draw()};q.oncompositionend=draw;document.getElementById("reverse2").onclick=()=>{desc=!desc;draw()};draw()</script></html>`);}
  if(req.method==="GET"&&u.pathname==="/admin"){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
   if(!session||!token||cookie!=="nagi_admin="+session)return reply(res,statusPage("請先在同一瀏覽器登入 Twitch 授權，再開啟私人名冊。"),403);
   const v=await ensureToken();if(!config||v.user_id!==config.broadcasterId)return reply(res,statusPage("請先選擇認購獎勵，載入本機名冊。"),403);
   const copy=structuredClone(ledger),lookup=await accountNames({...copy,events:{...copy.events,...Object.fromEntries(Object.entries(productLedger?.events??{}).map(([k,e])=>["product:"+k,e]))}},helix);
   if(session!==adminSession||!token)return reply(res,"授權已失效",403,"text/plain");
   return reply(res,renderAdmin(copy,q,{...lookup,productLedger,productMark,lookupCodes:holderSecret?new Map([...Object.values(copy.events),...Object.values(productLedger?.events??{})].filter(e=>e.state==="granted"&&e.reference).map(e=>[e.uid,holderCode(holderSecret,e.uid)])):new Map(),controlKey,dailyLimit:true,notice:u.searchParams.get("switched")==="1"?"換邊成功，原始兌換與總股數均已保留。":u.searchParams.get("reset")==="1"?"人氣週期已重置。所有人的股數、買點與操作歷史保持不變。":u.searchParams.get("confirmed")==="1"?"已確認本期股東立場；股數與買點不變。":""}));
  }
  if(req.method==="POST"&&["/admin/sentiment-reset","/admin/stance"].includes(u.pathname)){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
   if(!session||!token||!config||!file||cookie!=="nagi_admin="+session)return reply(res,"請先使用主播帳號登入並啟動監聽。",403,"text/plain; charset=utf-8");
   const f=await form(req),v=await ensureToken();if(session!==adminSession||!config||v.user_id!==config.broadcasterId||v.user_id!==ledger.broadcasterId)throw Error("主播授權已失效，請重新登入。");
   const next=structuredClone(ledger),reset=u.pathname==="/admin/sentiment-reset",now=Date.now();
   if(f.get("confirmed")!=="yes")throw Error("請確認操作。");
   const changed=reset?appendReset(next,{id:f.get("requestId"),reason:f.get("reason"),at:now}):confirmStance(next,{id:f.get("requestId"),uid:f.get("uid"),now});
   if(changed){validateLedger(next);if(reset)copyFileSync(file,file+".before-sentiment-reset-"+now+".bak");save(next);ledger=next;if(freshQuote(q))publishMarket(q,true)}
   return jump(res,reset?"/admin?reset=1":"/admin?confirmed=1");
  }
  if(req.method==="POST"&&u.pathname==="/admin/switch"){
   const session=adminSession,cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
   if(!session||!token||!config||!file||cookie!=="nagi_admin="+session)return reply(res,"請先使用主播帳號登入並啟動監聽。",403,"text/plain; charset=utf-8");
   const f=await form(req),v=await ensureToken();if(session!==adminSession||!config||v.user_id!==config.broadcasterId||v.user_id!==ledger.broadcasterId)throw Error("主播授權已失效，請重新登入。");
   const from=f.get("from"),to=from==="long"?"inverse":"long",quantityText=f.get("quantity")||"";
   if(f.get("confirmed")!=="yes"||!/^\d+$/.test(quantityText))throw Error("請確認觀眾本人要求並輸入正整數股數。");
   const operationAt=operationTime(),sw=planSwitch(ledger,{id:"s:"+f.get("requestId"),uid:f.get("uid"),from,quantity:Number(quantityText),reference:quoteForInstrument(q,to),sourceQuote:quoteForInstrument(q,from),sourceContinuity:q?.continuity,at:operationAt,cooldownMs:SWITCH_COOLDOWN,dailyLimit:true});
   if(sw){
    const next=structuredClone(ledger);const projected=executeSwitch(next,sw,q,inverseState,operationAt,marketModel(q),supportView());validateLedger(next);
    if(!ledger.switches?.length)copyFileSync(file,file+".before-v8-switches-"+Date.now()+".bak");
    save(next);ledger=next;commitQuote(projected);
   }
   return jump(res,"/admin?switched=1");
  }
  if(req.method==="GET"&&u.pathname==="/api/state")return reply(res,JSON.stringify(snapshot(ledger,q,{mode:"live",connection,instrument:u.searchParams.get("instrument")==="inverse"?"inverse":"long"})) ,200,"application/json; charset=utf-8");
  if(req.method==="POST"&&u.pathname==="/global-stock-pair"){const f=await form(req),k=requireDistinctGlobalPairing(f.get("globalStockKey")||"",publicKey);saveGlobalStockKey(k);globalStatus="已配對，等待全球行情同步";publishGlobal();return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/global-stock-pause"){await form(req);saveGlobalStockKey("");globalStatus="已停止全球匿名行情同步";return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/public-pair"){const f=await form(req),k=f.get("publishKey")||"";if(!/^[A-Za-z0-9_-]{43}$/.test(k))throw Error("配對碼格式不正確");if(globalStockKey&&k===globalStockKey)throw Error("原網站與全球匿名行情需使用不同配對碼");writeFileSync(publicKeyFile+".tmp",k,{mode:0o600});renameSync(publicKeyFile+".tmp",publicKeyFile);publicKey=k;publicStatus="已設定配對碼，等待驗證同步";publishPublic();return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/public-pause"){await form(req);publicKey="";writeFileSync(publicKeyFile,"",{mode:0o600});publicStatus="已停止公開同步";return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/region-hint"){const f=await form(req),region=f.get("region"),rank=Number(f.get("rank"));if(!REGIONS.includes(region)||!Number.isSafeInteger(rank)||rank<1||rank>125000)throw Error("無效排名提示");regions.trackers[region].hint=Math.ceil(rank/25);regions.trackers[region].scanning=false;hintRevision[region]++;saveRegions();if(busy)repoll=true;else setTimeout(poll,0);return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/authorize"){const f=await form(req),id=f.get("client");if(!/^[A-Za-z0-9]{16,100}$/.test(id||""))throw Error("Client ID 格式錯誤");halt();token=null;adminSession=null;rewards=[];config=null;clientId=id;auth={state:random(),verifier:random(),expires:Date.now()+300000};const p=new URLSearchParams({client_id:id,response_type:"code",redirect_uri:redirect,scope,state:auth.state,code_challenge:createHash("sha256").update(auth.verifier).digest("base64url"),code_challenge_method:"S256",force_verify:"true"});const target="https://id.twitch.tv/oauth2/authorize?"+p;return reply(res,`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>前往 Twitch 授權</title><style>body{background:#101722;color:#e8edf5;font:17px/1.6 system-ui;max-width:700px;margin:40px auto;padding:20px}a{display:inline-block;background:#efc56c;color:#171616;padding:12px 20px;border-radius:6px;font-weight:bold;text-decoration:none}</style><h1>登入連結已準備好</h1><p>請確認登入自己的西陵珩 Twitch 帳號，授權讀取忠誠點數兌換。這會開啟 Twitch 官方網站，並於授權完成後回到本機。</p><a rel="noreferrer" href="${esc(target)}">前往 Twitch 官方授權</a><p>如逾時，<a href="/">返回設定</a> 重新開始。</p>`)}
  if(req.method==="GET"&&u.pathname==="/oauth/callback"){if(!auth||auth.expires<Date.now()||u.searchParams.get("state")!==auth.state)return reply(res,statusPage("授權已逾時或不符，請重新開始。"),400);const a=auth;auth=null;const code=u.searchParams.get("code");if(!code)return reply(res,statusPage("未授權，請重試。"),400);token=await postToken({client_id:clientId,grant_type:"authorization_code",code,redirect_uri:redirect,code_verifier:a.verifier});const v=await ensureToken();let d=await helix("/channel_points/custom_rewards?broadcaster_id="+v.user_id+"&only_manageable_rewards=false");rewards=(d.data||[]).filter(r=>/^[0-9a-f-]{36}$/i.test(r.id)&&r.broadcaster_id===v.user_id);connection="西陵珩帳號已驗證；選擇專用獎勵";adminSession=random();return jump(res,"/",{"set-cookie":"nagi_admin="+adminSession+"; Path=/admin; HttpOnly; SameSite=Strict"})}
  if(req.method==="POST"&&u.pathname==="/select"){const f=await form(req),retire=f.get("mode")==="retire",units=retire?{}:selectedRewardUnits(rewards,f.getAll("reward")),products=retire?{}:selectedRewardProducts(rewards,f.getAll("reward"));const v=await ensureToken();if(retire&&(f.get("confirmed")!=="yes"||Object.values(ledger.events).some(e=>["pending","awaiting_quote"].includes(e.state))||Object.values(productLedger?.events||{}).some(e=>["pending","awaiting_quote"].includes(e.state))))throw Error("請先確認備份及舊待審核對；有未完成股數時不能切換");if(!retire&&supportLedger?.version===2)throw Error("已採商品應援制度，禁止重新啟用舊認股");if(Object.values(products).includes("leveraged")&&!productLedger&&!freshNagi2(productMark))throw Error("正2尚未取得正式IPO有效報價；暫勿啟用新獎勵。");halt();const productUnits=Object.fromEntries(Object.entries(units).filter(([id])=>products[id]==="leveraged")),baseUnits=Object.fromEntries(Object.entries(units).filter(([id])=>products[id]!=="leveraged")),baseProducts=Object.fromEntries(Object.entries(products).filter(([,p])=>p!=="leveraged"));load(v.user_id,baseUnits,baseProducts);loadProduct(v.user_id,productUnits);config={broadcasterId:v.user_id,rewardUnits:units,rewardProducts:products,showNames:false,sentiment:true,supportRewardIds:configuredSupport(v.user_id)};viewerClientId=clientId;try{writeFileSync(viewerClientFile+".tmp",viewerClientId,{mode:0o600});renameSync(viewerClientFile+".tmp",viewerClientFile)}catch{}connect();return jump(res,"/")}
  return reply(res,"Not found",404,"text/plain");
 }catch(e){if(req.url?.startsWith("/oauth/callback")){halt();token=null;adminSession=null;rewards=[];connection="授權未完成，請重新登入"}return reply(res,statusPage(e instanceof Error?e.message:"操作未完成"),400)}
});
server.listen(port,host,()=>console.log("NAGI Twitch 官方串接：請在瀏覽器開啟 "+origin+" ；OBS "+origin+"/overlay"));

import http from "node:http";
import {readFileSync,writeFileSync,renameSync,mkdirSync,existsSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash,randomBytes} from "node:crypto";
import worker from "../worker/index.js";
import {newLedger,freshQuote,ingest,settleAwaiting,snapshot} from "./ledger.mjs";
import {scope,kinds,WS,validAccount,subscription,eventData,reconnectURL} from "./twitch-events.mjs";

const host="127.0.0.1",port=8789,origin="http://localhost:"+port,redirect=origin+"/oauth/callback",home=dirname(fileURLToPath(import.meta.url));
const dir=resolve(process.env.NAGI_DATA_DIR||".nagi-local");
mkdirSync(dir,{recursive:true});
const html=readFileSync(resolve(home,"overlay.html"),"utf8");
let connection="尚未授權 Twitch",q=null,hint=2,busy=false,ledger=newLedger(),file=null,config=null,token=null,clientId="",auth=null,rewards=[],ws=null,watch=null,retry=null,epoch=0,subs=new Map(),ready=false,refreshing=null,hadGap=false,quoteTimer;
const random=()=>randomBytes(32).toString("base64url");
const controlKey=random();
const save=()=>{if(!file)return;writeFileSync(file+".tmp",JSON.stringify(ledger,null,2),{mode:0o600});renameSync(file+".tmp",file)};
const load=(b,r)=>{const p=resolve(dir,"twitch-"+b+"-"+r+".json");let l=newLedger();if(existsSync(p)){l=JSON.parse(readFileSync(p,"utf8"));if(l.version!==1||!l.events||typeof l.events!=="object"||Array.isArray(l.events)||l.broadcasterId!==b||l.rewardId!==r)throw Error("本機資料不符，停止避免覆寫")}l.broadcasterId=b;l.rewardId=r;file=p;ledger=l;};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const headers={"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"same-origin"};
function reply(res,body,status=200,content="text/html; charset=utf-8"){res.writeHead(status,{...headers,"content-type":content,"content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(body)}
const jump=(res,path)=>{res.writeHead(303,{...headers,"referrer-policy":"no-referrer",location:path});res.end()};
const statusPage=(message="")=>`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>皓賢 Twitch 官方串接</title><style>body{background:#101722;color:#e8edf5;font:17px/1.6 system-ui;max-width:760px;margin:40px auto;padding:20px}input,button,select{font:inherit;padding:10px;max-width:100%}a{color:#efc56c}button{background:#efc56c;color:#171616;border:0;border-radius:6px}p{color:#a9bacb}b{color:#70d8a0}code{color:#efc56c}</style><h1>皓賢 NAGI ｜ Twitch 官方串接</h1><p>只讀、僅本機，匿名統計；未完成或取消的兌換不列入。無真實金錢、回售或獎品。</p><p><b>${esc(connection)}</b></p><p>${esc(message)}</p><form method="post" action="/authorize"><input type="hidden" name="key" value="${controlKey}"><label>Client ID（公開識別碼） <input required name="client" pattern="[A-Za-z0-9]{16,100}" value="${esc(clientId)}"></label> <button>登入 Twitch 授權</button></form>${rewards.length?`<form method="post" action="/select"><input type="hidden" name="key" value="${controlKey}"><p>請選擇專用的「皓賢」觀察股東席獎勵（1 次 = 1 單位）。其餘獎勵不會計入。</p><select name="reward" required><option value="">選擇獎勵</option>${rewards.map(r=>`<option value="${esc(r.id)}" ${r.id===config?.rewardId?"selected":""}>${esc(r.title)} · ${esc(r.cost)} 點 · ${r.should_redemptions_skip_request_queue?"直接完成":"待審"}${r.is_enabled?"":" · 停用"}</option>`).join("")}</select> <button>開始監聽此獎勵</button></form>`:""}<p>直播網址：<a href="/overlay" target="_blank">OBS Overlay</a> ｜ <a href="/dashboard" target="_blank">股東面板</a></p><p>若獎勵設定為跳過申請佇列，Twitch 會直接回報 fulfilled；否則須於 Twitch 佇列完成才計入。關閉程式或斷線期間無法保證補回。</p><p>此頁可重新整理查看連線狀態。授權憑證只存記憶體、不寫入磁碟、不進 GitHub。</p>`;
async function postToken(params){const r=await fetch("https://id.twitch.tv/oauth2/token",{method:"POST",body:new URLSearchParams(params),signal:AbortSignal.timeout(10000),redirect:"error"});if(!r.ok)throw Error("Twitch 授權失敗（"+r.status+"）");const t=await r.json();if(typeof t.access_token!=="string"||typeof t.refresh_token!=="string")throw Error("授權資料不完整");return t}
async function validate(t){const r=await fetch("https://id.twitch.tv/oauth2/validate",{headers:{Authorization:"OAuth "+t.access_token},signal:AbortSignal.timeout(10000),redirect:"error"});if(r.status===401)return null;if(!r.ok)throw Error("Twitch 驗證暫時失敗");return r.json()}
async function ensureToken(){
 if(!token)throw Error("請先授權");
 let v=await validate(token);
 if(!v){if(!refreshing)refreshing=(async()=>{const t=await postToken({client_id:clientId,grant_type:"refresh_token",refresh_token:token.refresh_token});const val=await validate(t);if(!validAccount(val,clientId))throw Error("頻道或權限驗證失敗");token=t;return val})().finally(()=>refreshing=null);v=await refreshing}
 if(!validAccount(v,clientId))throw Error("請使用西陵珩 @linheng0310 帳號授權，且需有讀取兌換權限");return v;
}
async function helix(path,opts={}){if(!token)throw Error("請先授權");const send=()=>fetch("https://api.twitch.tv/helix"+path,{...opts,headers:{"Client-Id":clientId,Authorization:"Bearer "+token.access_token,"Content-Type":"application/json"},signal:AbortSignal.timeout(8000),redirect:"error"});let r=await send();if(r.status===401){await ensureToken();r=await send()}if(!r.ok)throw Error("Twitch API "+r.status);return r.json()}
function halt(){epoch++;ready=false;clearTimeout(watch);clearTimeout(retry);watch=retry=null;const old=ws;ws=null;if(old)old.close();subs.clear()}
function fail(msg,reconnect=true){hadGap=true;halt();connection=msg;if(reconnect&&token&&config)retry=setTimeout(()=>connect(),7000)}
function connect(url=WS,transfer=false){
 const generation=++epoch,previous=ws,oldSubs=new Map(subs);if(!transfer){ready=false;subs.clear();connection="正在訂閱 Twitch 兌換事件…"}else {hadGap=true;connection="Twitch 服務交接中（需核對交接期間）"}
 let socket;try{socket=new WebSocket(url)}catch{fail("WebSocket 連接失敗，等待重試");return}ws=socket;let timer=10000;
 const isCurrent=()=>generation===epoch&&ws===socket;
 function heartbeat(){clearTimeout(watch);watch=setTimeout(()=>{if(isCurrent())fail("Twitch 訊號逾時，重連中（可能漏接）")},timer+2000)}
 heartbeat();
 socket.onmessage=async(ev)=>{if(!isCurrent())return;try{const m=JSON.parse(typeof ev.data==="string"?ev.data:await ev.data.text()),t=m.metadata?.message_type;heartbeat();
  if(t==="session_welcome"){
   const s=m.payload?.session;if(!s?.id||!Number.isFinite(s.keepalive_timeout_seconds)||s.keepalive_timeout_seconds<1)throw Error("bad welcome");
   timer=s.keepalive_timeout_seconds*1000;heartbeat();
   if(transfer){subs=oldSubs;ready=true;previous?.close()}else{
    for(const kind of kinds){const o=await helix("/eventsub/subscriptions",{method:"POST",body:JSON.stringify(subscription(kind,config.broadcasterId,config.rewardId,s.id))});if(!isCurrent())return;const a=o.data?.[0];if(!a?.id||a.type!==kind||a.condition?.reward_id!==config.rewardId||a.condition?.broadcaster_user_id!==config.broadcasterId||a.status!=="enabled")throw Error("subscription rejected");subs.set(kind,a.id)}
    ready=true;
   }
   connection="西陵珩 · Twitch 官方監聽中"+(hadGap?"（曾斷線，缺口需核對）":"");return
  }
  if(t==="session_reconnect"){const next=reconnectURL(m.payload?.session?.reconnect_url);if(!next)throw Error("invalid reconnect");connect(next,true);return}
  if(t==="revocation"){fail("Twitch 已撤銷訂閱，請重新授權",false);return}
  if((ready||subs.size>0)&&t==="notification"){const data=eventData(m,config,subs);if(!data)return;const r=ingest(ledger,data,config,q);if(!["ignored","duplicate","conflict"].includes(r.result))save()}
 }catch{if(isCurrent())fail("Twitch 事件或訂閱異常，重連中（可能漏接）")}};
 socket.onerror=()=>{if(isCurrent())fail("Twitch 連線異常，重試中（可能漏接）")};
 socket.onclose=()=>{if(isCurrent())fail("Twitch 已斷線，重連中（可能漏接）")};
}
async function poll(){if(busy)return;busy=true;try{const r=await worker.fetch(new Request(origin+"/api/stock/nagitololz?hint="+hint)),d=await r.json();if(r.ok&&!d.isFallback&&d.rows?.length===1&&d.rows[0].accountid==="Nagitololz"){const n={region:d.region,player:d.rows[0].accountid,season:d.seasonId,rank:d.rows[0].rank,observedAt:d.observedAt,isFallback:false};if(freshQuote(n)){q=n;hint=d.foundPage||hint;if(settleAwaiting(ledger,q))save()}}}catch{}finally{busy=false}}
poll();quoteTimer=setInterval(poll,60000);
setInterval(async()=>{if(!token)return;try{await ensureToken()}catch{halt();token=null;rewards=[];connection="Twitch 認證失效，請重新授權"}},30*60*1000);
async function form(req){const same="http://"+req.headers.host, source=req.headers.origin, site=req.headers["sec-fetch-site"];if(site==="cross-site"||site==="same-site"||!(source===same||((source==="null"||source===undefined)&&site==="same-origin")))throw Error("禁止跨站操作，請從 http://localhost:8789/ 重新開啟設定頁。");if(!req.headers["content-type"]?.startsWith("application/x-www-form-urlencoded"))throw Error("格式錯誤");let raw="";for await(const c of req){raw+=c;if(raw.length>4096)throw Error("輸入過長")}const f=new URLSearchParams(raw);if(f.get("key")!==controlKey)throw Error("請重新整理設定頁");return f}
const server=http.createServer(async(req,res)=>{
 try{
  if(!["localhost:"+port,"127.0.0.1:"+port].includes(req.headers.host))return reply(res,"Invalid Host",400,"text/plain");
  const u=new URL(req.url,origin);
  if(req.method==="GET"&&u.pathname==="/")return reply(res,statusPage());
  if(req.method==="GET"&&["/dashboard","/overlay"].includes(u.pathname)){return reply(res,html.replace('const MODE="site-demo";','const MODE="local-live";').replace('const OVERLAY=false;','const OVERLAY='+String(u.pathname==="/overlay")+';'))}
  if(req.method==="GET"&&u.pathname==="/api/state")return reply(res,JSON.stringify(snapshot(ledger,q,{mode:"live",connection})) ,200,"application/json; charset=utf-8");
  if(req.method==="POST"&&u.pathname==="/authorize"){const f=await form(req),id=f.get("client");if(!/^[A-Za-z0-9]{16,100}$/.test(id||""))throw Error("Client ID 格式錯誤");halt();token=null;rewards=[];config=null;file=null;ledger=newLedger();clientId=id;auth={state:random(),verifier:random(),expires:Date.now()+300000};const p=new URLSearchParams({client_id:id,response_type:"code",redirect_uri:redirect,scope,state:auth.state,code_challenge:createHash("sha256").update(auth.verifier).digest("base64url"),code_challenge_method:"S256",force_verify:"true"});return jump(res,"https://id.twitch.tv/oauth2/authorize?"+p)}
  if(req.method==="GET"&&u.pathname==="/oauth/callback"){if(!auth||auth.expires<Date.now()||u.searchParams.get("state")!==auth.state)return reply(res,statusPage("授權已逾時或不符，請重新開始。"),400);const a=auth;auth=null;const code=u.searchParams.get("code");if(!code)return reply(res,statusPage("未授權，請重試。"),400);token=await postToken({client_id:clientId,grant_type:"authorization_code",code,redirect_uri:redirect,code_verifier:a.verifier});const v=await ensureToken();let d=await helix("/channel_points/custom_rewards?broadcaster_id="+v.user_id+"&only_manageable_rewards=false");rewards=(d.data||[]).filter(r=>/^[0-9a-f-]{36}$/i.test(r.id)&&r.broadcaster_id===v.user_id);connection="西陵珩帳號已驗證；選擇專用獎勵";return jump(res,"/")}
  if(req.method==="POST"&&u.pathname==="/select"){const f=await form(req),reward=rewards.find(r=>r.id===f.get("reward")&&r.is_enabled);if(!reward)throw Error("請選擇已啟用的專用獎勵");const v=await ensureToken();halt();load(v.user_id,reward.id);config={broadcasterId:v.user_id,rewardId:reward.id,showNames:false};hadGap=false;connect();return jump(res,"/")}
  return reply(res,"Not found",404,"text/plain");
 }catch(e){if(req.url?.startsWith("/oauth/callback")){halt();token=null;rewards=[];connection="授權未完成，請重新登入"}return reply(res,statusPage(e instanceof Error?e.message:"操作未完成"),400)}
});
server.listen(port,host,()=>console.log("NAGI Twitch 官方串接：請在瀏覽器開啟 "+origin+" ；OBS "+origin+"/overlay"));

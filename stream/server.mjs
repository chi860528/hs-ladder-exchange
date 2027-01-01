import http from "node:http";
import {readFileSync,writeFileSync,renameSync,mkdirSync,existsSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash,randomUUID} from "node:crypto";
import {fetchLeaderboard} from "../worker/leaderboard-service.mjs";
import {locatePlayerByQuery} from "../worker/player-locator.mjs";
import {freshQuote} from "./quote.mjs";
import {newLedger,ingest,settleAwaiting} from "./ledger-core.mjs";
import {snapshot} from "./ledger-snapshot.mjs";
const demo=!process.argv.includes("--live"),port=Number(process.env.NAGI_PORT||8789),host="127.0.0.1",origin="http://"+host+":"+port;
const expectedLogin="linheng0310", expectedBroadcaster=process.env.TWITCH_BROADCASTER_ID||"";const config={rewardId:process.env.NAGI_REWARD_ID||"",broadcasterId:"",showNames:process.env.NAGI_SHOW_NAMES==="1"};
if(!demo&&!config.rewardId){console.error("LIVE未啟用：請先設定西陵珩頻道的 NAGI_REWARD_ID；Demo 預設不會讀取 Twitch。");process.exit(1)}
const dir=resolve(process.env.NAGI_DATA_DIR||".nagi-local");mkdirSync(dir,{recursive:true});
const file=resolve(dir,demo?"demo.json":"live.json");let ledger=newLedger();
if(existsSync(file)){try{ledger=JSON.parse(readFileSync(file,"utf8"));if(ledger.version!==1||!ledger.events||typeof ledger.events!=="object"||Array.isArray(ledger.events))throw Error("invalid");}catch{console.error("本機紀錄異常，停止以免覆寫。請備份後再檢查。");process.exit(1)}}
const save=()=>{let tmp=file+".tmp";writeFileSync(tmp,JSON.stringify(ledger,null,2),{mode:0o600});renameSync(tmp,file)};
let q=demo?{region:"AP",player:"Nagitololz",season:158,rank:26,observedAt:Date.now(),isFallback:false}:null,connection=demo?"DEMO · 不扣實際點數":"等待 Streamer.bot",hint=2;
let busy=false;
async function poll(){if(busy||demo)return;busy=true;try{
 const res=await locatePlayerByQuery({hint},fetchLeaderboard),d=res.data;
 if(res.ok&&!d.isFallback&&d.rows?.length===1&&d.rows[0].accountid==="Nagitololz"){let n={region:d.region,player:d.rows[0].accountid,season:d.seasonId,rank:d.rows[0].rank,observedAt:d.observedAt,isFallback:false};if(freshQuote(n)){q=n;hint=d.foundPage||hint;if(settleAwaiting(ledger,q))save()}}
 }catch{ /* retain only last verified quote; snapshots mark it stale */ }finally{busy=false}}
if(!demo){poll();setInterval(poll,60000)}
let ws,reconnectTimer,subscribed=false;
function connect(){
 if(demo)return;
 const url=process.env.SB_WS_URL||"ws://127.0.0.1:8080/";
 const u=new URL(url);if(u.protocol!=="ws:"||!["127.0.0.1","localhost"].includes(u.hostname)){console.error("只允許本機 Streamer.bot WebSocket。");return}
 try{ws=new WebSocket(url)}catch{connection="連線失敗";reconnectTimer=setTimeout(connect,5000);return}
 connection="連接 Streamer.bot...";
 const send=o=>ws.send(JSON.stringify(o)), checkBroadcaster=()=>send({request:"GetBroadcaster",id:"nagi-check-channel"}), subscribe=()=>send({request:"Subscribe",id:"nagi-subscribe",events:{Twitch:["RewardRedemption","RewardRedemptionUpdated"]}});subscribed=false;config.broadcasterId="";
 ws.addEventListener("message",async ev=>{try{
  const msg=JSON.parse(typeof ev.data==="string"?ev.data:await ev.data.text());
  if(msg.request==="Hello"){if(msg.authentication){const password=process.env.SB_PASSWORD;if(!password){connection="需要本機 WebSocket 連線密碼";ws.close();return}let hash=s=>createHash("sha256").update(s,"utf8").digest("base64");send({request:"Authenticate",id:"nagi-auth",authentication:hash(hash(password+msg.authentication.salt)+msg.authentication.challenge)})}else checkBroadcaster();return}
  if(msg.id==="nagi-auth"){if(msg.status==="ok")checkBroadcaster();else{connection="驗證失敗";ws.close()}return}
  if(msg.id==="nagi-check-channel"){const b=msg.platforms?.twitch,login=String(b?.broadcastUser||b?.broadcastUserName||"").toLowerCase(),id=String(b?.broadcastUserId||"");if(msg.status!=="ok"||login!==expectedLogin||!/^\d+$/.test(id)||(expectedBroadcaster&&id!==expectedBroadcaster)||!(b?.broadcasterIsAffiliate||b?.broadcasterIsPartner)){connection="頻道驗證未通過：必須是西陵珩 @linheng0310 且具有頻道點數資格";return}config.broadcasterId=id;subscribe();return}
  if(msg.id==="nagi-subscribe"){subscribed=msg.status==="ok";connection=subscribed?"西陵珩 @linheng0310 · 指定獎勵監聽中":"訂閱失敗";return}
  if(subscribed&&msg.event?.source==="Twitch"&&["RewardRedemption","RewardRedemptionUpdated"].includes(msg.event.type)){let r=ingest(ledger,msg.data,config,q);if(!["ignored","duplicate","conflict"].includes(r.result))save()}
 }catch{connection="事件處理異常，請檢查本機紀錄"}});
 ws.addEventListener("error",()=>{connection="Streamer.bot 連線異常"});
 ws.addEventListener("close",()=>{subscribed=false;config.broadcasterId="";connection="已斷線 · 5 秒後重連（中斷期間需核對兌換）";clearTimeout(reconnectTimer);reconnectTimer=setTimeout(connect,5000)});
}
if(!demo)connect();
const home=dirname(fileURLToPath(import.meta.url)),html=readFileSync(resolve(home,"overlay.html"),"utf8");
const respond=(res,obj,status=200)=>{res.writeHead(status,{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"});res.end(JSON.stringify(obj))};
const server=http.createServer(async(req,res)=>{
 try{
  if(![host+":"+port,"localhost:"+port].includes(req.headers.host)){return respond(res,{error:"unsupported host"},400)}
  const u=new URL(req.url,origin);
  if(req.method==="GET"&&["/","/overlay"].includes(u.pathname)){res.writeHead(200,{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"});return res.end(html.replace('const MODE="site-demo";','const MODE="'+(demo?"local-demo":"local-live")+'";').replace('const OVERLAY=false;','const OVERLAY='+String(u.pathname==="/overlay")+';'))}
  if(req.method==="GET"&&u.pathname==="/api/state"){if(demo)q.observedAt=Date.now();return respond(res,snapshot(ledger,q,{mode:demo?"demo":"live",connection}))}
  if(req.method==="POST"&&demo&&["/api/demo/claim","/api/demo/rank"].includes(u.pathname)){
   if(req.headers["x-nagi-demo"]!=="1"||!req.headers["content-type"]?.startsWith("application/json")||![origin,"http://localhost:"+port].includes(req.headers.origin))return respond(res,{error:"禁止跨站操作"},403);
   let raw="";for await(const chunk of req){raw+=chunk;if(raw.length>2048)return respond(res,{error:"payload too large"},413)}
   let x=JSON.parse(raw||"{}");q.observedAt=Date.now();
   if(u.pathname==="/api/demo/rank"){if(!Number.isSafeInteger(x.rank)||x.rank<1||x.rank>10000)return respond(res,{error:"invalid demo rank"},400);q.rank=x.rank}
   else{const index=Number(x.viewer);if(![1,2,3,4].includes(index))return respond(res,{error:"invalid demo viewer"},400);ingest(ledger,{redemptionId:randomUUID(),user:{id:"demo"+index,name:"測試觀眾 "+index},reward:{id:"demo"},broadcaster:{id:"test"},status:"FULFILLED"},{rewardId:"demo",broadcasterId:"test",showNames:true},q);save()}
   return respond(res,snapshot(ledger,q,{mode:"demo",connection}))
  }
  return respond(res,{error:"not found"},404);
 }catch{return respond(res,{error:"local server error"},500)}
});
server.listen(port,host,()=>{console.log("NAGI",demo?"DEMO":"LIVE","主持台:",origin,"OBS:",origin+"/overlay","本機資料:",file)});

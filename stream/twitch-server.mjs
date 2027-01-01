import http from "node:http";
import {readFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {randomBytes} from "node:crypto";
import worker from "../worker/index.js";
import {holderCode} from "./holder-crypto.mjs";
import {intradaySeries,breadthPoints} from "./intraday.mjs";
import {activitySummary,attribution} from "./market-tape.mjs";
import {freshQuote} from "./quote.mjs";
import {snapshot} from "./ledger-snapshot.mjs";
import {createSocketManager} from "./twitch-socket.mjs";
import {selectedRewardUnits,selectedRewardProducts} from "./twitch-rewards.mjs";
import {accountNames} from "./twitch-users.mjs";
import {renderAdmin} from "./twitch-admin.mjs";
import {dataDir} from "./data-dir.mjs";
import {regionalStatus} from "./regions.mjs";
import {createStore} from "./store.mjs";
import {createTwitchAuth} from "./twitch-auth.mjs";
import {createMarketEngine} from "./market-engine.mjs";
import {createPublicSync,PUBLIC_URL} from "./public-sync.mjs";
import {reply,jump,validHost,form,adminSession,isAdminCurrent,requireAdmin} from "./http-middleware.mjs";
import {renderStatusPage,renderOAuthPage} from "./views/status-page.mjs";

const home=dirname(fileURLToPath(import.meta.url));
export function createTwitchServer({dir=dataDir(),port=8789,fetchFn=(...args)=>fetch(...args),marketWorker=worker}={}){
 const host="127.0.0.1",origin="http://localhost:"+port,redirect=origin+"/oauth/callback";
 const html=readFileSync(resolve(home,"overlay.html"),"utf8"),quotesHtml=readFileSync(resolve(home,"quotes.html"),"utf8"),tickerHtml=readFileSync(resolve(home,"ticker.html"),"utf8"),trendHtml=readFileSync(resolve(home,"trend.html"),"utf8");
 const store=createStore(dir),initial=store.readInitialState(),holderSecret=initial.holderSecret;
 const controlKey=randomBytes(32).toString("base64url"),auth=createTwitchAuth({redirect,fetchFn}),engine=createMarketEngine({store,initial,worker:marketWorker,origin}),sync=createPublicSync({store,initial,engine,fetchFn});
 let rewards=[],timers=[];
 const sockets=createSocketManager({
  config:engine.getConfig,canRetry:()=>Boolean(auth.hasToken()&&engine.getConfig()),
  subscribe:async body=>{const o=await auth.helix("/eventsub/subscriptions",{method:"POST",body:JSON.stringify(body)});return o.data?.[0]},
  onStatus:engine.setConnection,onGap:()=>{},onEvent:engine.recordEvent
 });
 function statusPage(message=""){
  const {connection,ledger,q}=engine.getSnapshot();
  return renderStatusPage({connection,hasLedger:store.hasLedger(),snapshotLong:snapshot(ledger,q),snapshotInverse:snapshot(ledger,q,{instrument:"inverse"}),rewards,config:engine.getConfig(),clientId:auth.getClientId(),publicStatus:sync.getStatus(),controlKey,publicUrl:PUBLIC_URL,dir,message});
 }
 const readForm=req=>form(req,controlKey);
 const adminForm=req=>requireAdmin({req,auth,engine,store,controlKey});
 const noAdmin=res=>reply(res,"請先使用主播帳號登入並啟動監聽。",403,"text/plain; charset=utf-8");
 function revoke(g,message){if(auth.invalidate(g)){sockets.stop();rewards=[];engine.setConnection(message)}}
 const server=http.createServer(async(req,res)=>{
  const callbackGeneration=auth.getGeneration();
  try{
   if(!validHost(req,port))return reply(res,"Invalid Host",400,"text/plain");
   const u=new URL(req.url,origin);
   if(req.method==="GET"&&u.pathname==="/overlay"&&u.searchParams.get("view")!=="holders")return reply(res,tickerHtml);
   if(req.method==="GET"&&u.pathname==="/")return reply(res,statusPage());
   if(req.method==="GET"&&u.pathname==="/quotes")return reply(res,quotesHtml);
   if(req.method==="GET"&&u.pathname==="/trend")return reply(res,trendHtml);
   if(req.method==="GET"&&u.pathname==="/api/sync-status")return reply(res,JSON.stringify({status:sync.getStatus()}),200,"application/json; charset=utf-8");
   if(req.method==="GET"&&u.pathname==="/api/ticker"){
    const {q,regions,inverseState}=engine.getSnapshot();
    return reply(res,JSON.stringify({quote:q,fresh:freshQuote(q),regions:regionalStatus(regions),points:inverseState.points.slice(-120).map(({t,season,seriesId,long,inverse})=>({t,season,seriesId,long,inverse}))}),200,"application/json; charset=utf-8");
   }
   if(req.method==="GET"&&u.pathname==="/api/quotes"){
    const {q,regions,inverseState,ledger,connection}=engine.getSnapshot(),activity=activitySummary(ledger);
    return reply(res,JSON.stringify({quote:q,regions:regionalStatus(regions),fresh:freshQuote(q),points:inverseState.points.slice(-2000),breadthPoints:breadthPoints(inverseState,q),intraday:intradaySeries(q,inverseState,activity),dailyBars:inverseState.dailyBars??[],attribution:freshQuote(q)?attribution(q,inverseState.points):null,activity,connection,long:snapshot(ledger,q,{instrument:"long",connection}),inverse:snapshot(ledger,q,{instrument:"inverse",connection})}),200,"application/json; charset=utf-8");
   }
   if(req.method==="GET"&&["/dashboard","/overlay"].includes(u.pathname))return reply(res,html.replace('const MODE="site-demo";','const MODE="local-live";').replace('const OVERLAY=false;','const OVERLAY='+String(u.pathname==="/overlay")+';'));
   if(req.method==="GET"&&u.pathname==="/admin"){
    const session=adminSession(req,auth);
    if(!session)return reply(res,statusPage("請先在同一瀏覽器登入 Twitch 授權，再開啟私人名冊。"),403);
    const v=await auth.ensureToken(),config=engine.getConfig();
    if(!isAdminCurrent(auth,session))return reply(res,"授權已失效",403,"text/plain");
    if(!config||v.user_id!==config.broadcasterId)return reply(res,statusPage("請先選擇認購獎勵，載入本機名冊。"),403);
    const copy=structuredClone(engine.getSnapshot().ledger),lookup=await accountNames(copy,auth.helix);
    if(!isAdminCurrent(auth,session))return reply(res,"授權已失效",403,"text/plain");
    return reply(res,renderAdmin(copy,engine.getSnapshot().q,{...lookup,lookupCodes:holderSecret?new Map(Object.values(copy.events).filter(e=>e.state==="granted"&&e.reference).map(e=>[e.uid,holderCode(holderSecret,e.uid)])):new Map(),controlKey,dailyLimit:true,notice:u.searchParams.get("switched")==="1"?"換邊成功，原始兌換與總股數均已保留。":u.searchParams.get("reset")==="1"?"人氣週期已重置。所有人的股數、買點與操作歷史保持不變。":u.searchParams.get("confirmed")==="1"?"已確認本期股東立場；股數與買點不變。":""}));
   }
   if(req.method==="POST"&&["/admin/sentiment-reset","/admin/stance"].includes(u.pathname)){
    const proof=await adminForm(req);if(!proof)return noAdmin(res);
    const reset=u.pathname==="/admin/sentiment-reset";const f=proof.f;engine.updateSentiment({confirmed:f.get("confirmed"),requestId:f.get("requestId"),uid:f.get("uid"),reason:f.get("reason"),reset});
    return jump(res,reset?"/admin?reset=1":"/admin?confirmed=1");
   }
   if(req.method==="POST"&&u.pathname==="/admin/switch"){
    const proof=await adminForm(req);if(!proof)return noAdmin(res);const f=proof.f;engine.switchPosition({confirmed:f.get("confirmed"),requestId:f.get("requestId"),uid:f.get("uid"),from:f.get("from"),quantity:f.get("quantity")});return jump(res,"/admin?switched=1");
   }
   if(req.method==="GET"&&u.pathname==="/api/state"){
    const {ledger,q,connection}=engine.getSnapshot();
    return reply(res,JSON.stringify(snapshot(ledger,q,{mode:"live",connection,instrument:u.searchParams.get("instrument")==="inverse"?"inverse":"long"})),200,"application/json; charset=utf-8");
   }
   if(req.method==="POST"&&u.pathname==="/public-pair"){const f=await readForm(req);sync.pair(f.get("publishKey")||"");return jump(res,"/")}
   if(req.method==="POST"&&u.pathname==="/public-pause"){await readForm(req);sync.pause();return jump(res,"/")}
   if(req.method==="POST"&&u.pathname==="/region-hint"){const f=await readForm(req);engine.setHint(f.get("region"),Number(f.get("rank")));return jump(res,"/")}
   if(req.method==="POST"&&u.pathname==="/authorize"){
    const f=await readForm(req),target=auth.begin(f.get("client"));sockets.stop();rewards=[];engine.setConfig(null);
    return reply(res,renderOAuthPage(target));
   }
   if(req.method==="GET"&&u.pathname==="/oauth/callback"){
    const a=auth.consumeCallback(u);if(a.error)return reply(res,statusPage(a.error),400);
    const v=await auth.completeCallback(a),d=await auth.helix("/channel_points/custom_rewards?broadcaster_id="+v.user_id+"&only_manageable_rewards=false");
    if(!auth.isCurrent(a.generation))throw Error("授權已失效，請重新登入");
    rewards=(d.data||[]).filter(r=>/^[0-9a-f-]{36}$/i.test(r.id)&&r.broadcaster_id===v.user_id);
    engine.setConnection("西陵珩帳號已驗證；選擇專用獎勵");const session=auth.establishAdmin(a.generation);
    return jump(res,"/",{"set-cookie":"nagi_admin="+session+"; Path=/admin; HttpOnly; SameSite=Strict"});
   }
   if(req.method==="POST"&&u.pathname==="/select"){
    const f=await readForm(req),units=selectedRewardUnits(rewards,f.getAll("reward")),products=selectedRewardProducts(rewards,f.getAll("reward")),g=auth.getGeneration();
    const v=await auth.ensureToken();if(!auth.isCurrent(g))throw Error("授權已失效，請重新登入");
    sockets.stop();engine.load(v.user_id,units,products);engine.setConfig({broadcasterId:v.user_id,rewardUnits:units,rewardProducts:products,showNames:false,sentiment:true});sync.setViewerClientId(auth.getClientId());sockets.start();return jump(res,"/");
   }
   return reply(res,"Not found",404,"text/plain");
  }catch(e){if(req.url?.startsWith("/oauth/callback"))revoke(callbackGeneration,"授權未完成，請重新登入");return reply(res,statusPage(e instanceof Error?e.message:"操作未完成"),400)}
 });
 function startTimers(){
  if(timers.length)return;
  engine.poll();timers.push(setInterval(engine.poll,60000),setInterval(sync.publish,20000),setInterval(async()=>{if(!auth.hasToken())return;const g=auth.getGeneration();try{await auth.ensureToken()}catch{revoke(g,"Twitch 認證失效，請重新授權")}},30*60*1000));
 }
 function stopTimers(){for(const t of timers)clearInterval(t);timers=[];sockets.stop()}
 return {server,origin,host,port,startTimers,stopTimers};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const app=createTwitchServer();app.startTimers();app.server.listen(app.port,app.host,()=>console.log("NAGI Twitch 官方串接：請在瀏覽器開啟 "+app.origin+" ；OBS "+app.origin+"/overlay"))}
 catch(e){console.error(e.message);process.exit(1)}
}

import {marketReadModel} from "./market-read-model.mjs";
import {holderFeed} from "./holder-feed.mjs";
import {makePublicFeed} from "./public-feed.mjs";
import {independentConfig,sendIndependent} from "./independent-market.mjs";
import {sendFeed} from "./feed-transport.mjs";

export const PUBLIC_URL="https://nagi-market-live.bloomycocoa1024.chatgpt.site";
const ok=status=>status>=200&&status<300;
const reused=()=>Error("請為原站與獨立站使用不同的配對碼");
function channel(destination,send,status,failure){
 return {destination,send,status,failure,busy:false,revision:0};
}
function report({market,holders},independent,clock){
 if(!ok(market)){
  if(independent)return "獨立行情同步失敗（"+market+"）";
  return market===401?"配對碼無效":"公開同步暫時失敗（"+market+"）";
 }
 const text=independent?"獨立行情已同步":"已同步公開行情："+new Date(clock()).toLocaleTimeString("zh-TW",{timeZone:"Asia/Taipei",hour12:false});
 if(holders===null)return text;
 if(ok(holders))return text+" ｜ 個人持股已加密同步";
 return text+(holders?" ｜ 個人持股同步未完成（"+holders+"）":" ｜ 個人持股同步暫失敗");
}

export function createPublicSync({store,initial,engine,publicUrl=PUBLIC_URL,fetchFn=(...args)=>fetch(...args),clock=Date.now}){
 const {publicKey,holderSecret,independent,independentInvalid}=initial;
 let {viewerClientId}=initial;
 const primary=channel(publicKey?{origin:publicUrl,key:publicKey}:null,sendFeed,
  publicKey?"已配對，等待行情同步":"尚未配對，不對外傳送","公開同步暫時失敗，稍後自動重試");
 const secondary=channel(independent,sendIndependent,
  independentInvalid?"獨立站設定無效，未傳送資料":independent?"獨立站已配對，等待同步":"尚未配對，原網站照常運作",
  "獨立站暫時無法同步，原網站照常運作");
 const healthy=()=>engine.isHealthy?.()!==false;

 // One read per tick. The channels share market data but have separate
 // credentials, in-flight requests, revision guards and encrypted records.
 async function publishTo(...channels){
  const ready=channels.filter(c=>c.destination&&!c.busy);
  if(!ready.length||!healthy())return;
  let packet;
  try{
   const snapshot=engine.getSnapshot();
   if(!snapshot.q)return;
   const now=clock(),{ledger,q,inverseState}=snapshot,market=marketReadModel(snapshot,now);
   const payload=makePublicFeed(q,inverseState,market.regions,market.activity,market.attribution,market.fresh,market.intraday);
   packet={payload,ledger,q,now,clientId:viewerClientId};
  }catch{for(const c of ready)c.status=c.failure;return}
  await Promise.all(ready.map(c=>publishOne(c,packet)));
 }
 async function publishOne(c,{payload,ledger,q,now,clientId}){
  if(!healthy())return;
  const {destination,revision}=c;
  const current=()=>c.revision===revision&&healthy();
  const encrypted=holderSecret?()=>holderFeed(holderSecret,ledger,q,{publicKey:destination.key,clientId,now}):null;
  c.busy=true;
  try{
   const result=await c.send(destination,payload,encrypted,fetchFn,current);
   if(current())c.status=report(result,c===secondary,clock);
  }catch{if(current())c.status=c.failure}
  finally{
   c.busy=false;
   // A replacement pairing requested a refresh while the old call was busy.
   if(c.destination&&c.destination!==destination)await publishTo(c);
  }
 }
 function pair(key){
  if(!/^[A-Za-z0-9_-]{43}$/.test(key))throw Error("配對碼格式不正確");
  if(secondary.destination?.key===key)throw reused();
  store.savePublicKey(key);
  primary.destination={origin:publicUrl,key};primary.revision++;
  primary.status="已設定配對碼，等待驗證同步";
  return publishTo(primary);
 }
 function pairIndependent(origin,key){
  const destination=independentConfig(origin,key);
  if(primary.destination?.key===destination.key)throw reused();
  store.saveIndependent(destination);
  secondary.destination=destination;secondary.revision++;
  secondary.status="已配對，等待首次同步";
  return publishTo(secondary);
 }
 function pause(){
  primary.destination=null;primary.revision++;
  primary.status="已停止公開同步";store.savePublicKey("");
 }
 function pauseIndependent(){
  secondary.destination=null;secondary.revision++;
  secondary.status="已停止獨立站同步，原站不受影響";store.saveIndependent(null);
 }
 function setViewerClientId(id){
  if(viewerClientId!==id){primary.revision++;secondary.revision++}
  viewerClientId=id;try{store.saveViewerClientId(id)}catch{}
 }
 return {publish:()=>publishTo(primary,secondary),pair,pause,pairIndependent,pauseIndependent,setViewerClientId,
  getStatus:()=>primary.status,getIndependentStatus:()=>secondary.status,
  getIndependentOrigin:()=>secondary.destination?.origin};
}

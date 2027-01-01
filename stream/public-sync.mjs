import {marketReadModel} from "./market-read-model.mjs";
import {holderFeed} from "./holder-feed.mjs";
import {makePublicFeed} from "./public-feed.mjs";
export const PUBLIC_URL="https://nagi-market-live.bloomycocoa1024.chatgpt.site";
export function createPublicSync({store,initial,engine,publicUrl=PUBLIC_URL,fetchFn=(...args)=>fetch(...args),clock=Date.now}){
 let {publicKey,holderSecret,viewerClientId}=initial,publicStatus=publicKey?"已配對，等待行情同步":"尚未配對，不對外傳送",busy=false,revision=0;
 async function publish(){
  if(!publicKey||busy||engine.isHealthy?.()===false)return;
  const snapshot=engine.getSnapshot();if(!snapshot.q)return;
  busy=true;
  const key=publicKey,clientId=viewerClientId,rev=revision,current=()=>publicKey===key&&revision===rev;
  try{
   const now=clock(),{ledger,q,inverseState}=snapshot,market=marketReadModel(snapshot,now);
   const payload=makePublicFeed(q,inverseState,market.regions,market.activity,market.attribution,market.fresh,market.intraday);
   const resp=await fetchFn(publicUrl+"/api/publish",{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+key},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000),redirect:"error"});
   if(current())publicStatus=resp.ok?"已同步公開行情："+new Date(clock()).toLocaleTimeString("zh-TW",{timeZone:"Asia/Taipei",hour12:false}):resp.status===401?"配對碼無效":"公開同步暫時失敗（"+resp.status+"）";
   if(resp.ok&&holderSecret&&current()&&engine.isHealthy?.()!==false){
    try{
     // Reuse the quote/ledger pair from the market payload even if polling advances during fetch.
     const encrypted=holderFeed(holderSecret,ledger,q,{publicKey:key,clientId,now}),body=JSON.stringify(encrypted);
     if(Buffer.byteLength(body)>1500000)throw Error("過大");
     const h=await fetchFn(publicUrl+"/api/publish-holders",{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+key},body,signal:AbortSignal.timeout(10000),redirect:"error"});
     if(current())publicStatus+=h.ok?" ｜ 個人持股已加密同步":" ｜ 個人持股同步未完成（"+h.status+"）"
    }catch{if(current())publicStatus+=" ｜ 個人持股同步暫失敗"}
   }
  }catch{if(current())publicStatus="公開同步暫時失敗；下次自動重試"}finally{busy=false}
 }
 function pair(key){if(!/^[A-Za-z0-9_-]{43}$/.test(key))throw Error("配對碼格式不正確");store.savePublicKey(key);publicKey=key;revision++;publicStatus="已設定配對碼，等待驗證同步";publish()}
 function pause(){publicKey="";revision++;store.savePublicKey("");publicStatus="已停止公開同步"}
 function setViewerClientId(id){if(viewerClientId!==id)revision++;viewerClientId=id;try{store.saveViewerClientId(id)}catch{}}
 return {publish,pair,pause,setViewerClientId,getStatus:()=>publicStatus};
}

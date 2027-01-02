import {createSupportPublisher} from "./support-client.mjs";
// Anonymous direct market channel, independent of old quote/holder publishing.
// Never receives or serializes private holdings, Twitch IDs, OAuth tokens or lookup keys.
import {cleanPublicFeed} from "./public-feed.mjs";
import {GLOBAL_MARKET_ORIGIN} from "./site-links.mjs";
export {GLOBAL_MARKET_ORIGIN};
export const GLOBAL_MARKET_PATH="/api/stock-publish";
export const validGlobalPairing=key=>typeof key==="string"&&/^[A-Za-z0-9_-]{43}$/.test(key);
export function requireDistinctGlobalPairing(key,legacyKey){
 if(!validGlobalPairing(key))throw Error("跨區行情配對碼格式不正確");
 if(key===legacyKey)throw Error("全球匿名行情與原個人持股網站需使用不同配對碼");
 return key;
}
export async function postGlobalStock({key,legacyKey=null,feed,clock=Date.now,fetcher=fetch}){
 requireDistinctGlobalPairing(key,legacyKey);
 const clean=cleanPublicFeed(feed),syncedAt=clock();
 if(!Number.isSafeInteger(syncedAt)||syncedAt<=0||clean.observedAt>clean.quoteAt||clean.quoteAt>syncedAt)throw Error("行情來源時間尚未確認，請稍後同步");
 const res=await fetcher(GLOBAL_MARKET_ORIGIN+GLOBAL_MARKET_PATH,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},body:JSON.stringify({syncedAt,feed:clean}),cache:"no-store",signal:AbortSignal.timeout(10000),redirect:"error"});
 // Only inspect HTTP status. Never expose remote text, response secrets or key.
 return {ok:res.ok===true,status:res.status,syncedAt,quoteAt:clean.quoteAt,observedAt:clean.observedAt,fresh:clean.fresh};
}
export function createGlobalPublisher({getKey,getLegacyKey,makeFeed,writeStatus,getRevision=()=>0,clock=Date.now,fetcher=fetch}){
 let busy=false;
 return async function publish(){
  const key=getKey(),rev=getRevision(),current=()=>key===getKey()&&rev===getRevision();if(!key||busy)return;
  if(key===getLegacyKey()){writeStatus("全球配對需使用獨立配對碼，尚未傳送");return}
  busy=true;
  try{
   const feed=makeFeed();if(!feed){if(current())writeStatus("尚無可驗證行情，等待下一筆來源觀測");return}
   const r=await postGlobalStock({key,legacyKey:getLegacyKey(),feed,clock,fetcher});
   if(!current())return; // pause/re-pair while request pending; keep newer state
   if(r.ok){const t=new Date(r.syncedAt).toLocaleTimeString("zh-TW",{timeZone:"Asia/Taipei",hour12:false});writeStatus("全球匿名行情已同步："+t+(r.fresh?"｜來源有效":"｜來源離線／過期，保留末筆"))}
   else if(r.status===401||r.status===403)writeStatus("全球配對碼無效或未授權");
   else if(r.status===409)writeStatus("全球行情拒絕較舊來源時間；等待新行情再試");
   else writeStatus("全球行情同步暫失敗；下次自動重試");
  }catch{if(current())writeStatus("全球行情同步暫失敗／來源時間未確認；下次自動重試")}finally{busy=false}
 };
}

export function createGlobalSupportPublisher(options){
 return createSupportPublisher({...options,origin:GLOBAL_MARKET_ORIGIN});
}

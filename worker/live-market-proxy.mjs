import {result} from "./http.mjs";
export async function fetchLiveMarket(){
 try{
  const r=await fetch("https://nagi-market-live.bloomycocoa1024.chatgpt.site/api/market?t="+Math.floor(Date.now()/10000),{headers:{"Accept":"application/json"},cache:"no-store",redirect:"error"});
  if(!r.ok)throw Error();
  const d=await r.json();if(!d||!("feed" in d))throw Error();
  return result(d);
 }catch{return result({error:"公開行情來源暫不可用"},503)}
}

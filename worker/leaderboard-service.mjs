import {result} from "./http.mjs";
import {validRegion,validPage,validSeason,rankInPage} from "./leaderboard-page.mjs";
import {SEED} from "./seeds.mjs";
const TTL=20000,MAX_ENTRIES=100;

export function validateBlizzardPayload(d,{region,page,season,age,now}){
 const lb=d.leaderboard;
 if(d.region!==region||!Number.isSafeInteger(d.seasonId)||(season&&d.seasonId!==Number(season))||!Array.isArray(lb?.rows)||!lb.rows.length)throw Error("官方回傳的區域、賽季或名單未通過檢查");
 const rows=lb.rows.filter(r=>Number.isSafeInteger(r.rank)&&r.rank>0&&typeof r.accountid==="string").map(r=>({rank:r.rank,accountid:r.accountid}));
 if(!rows.length||!Number.isSafeInteger(lb.pagination?.totalPages)||!Number.isSafeInteger(lb.pagination?.totalSize))throw Error("排行榜欄位異常");
 if(rows.some(r=>!rankInPage(r.rank,page)))throw Error("頁碼與排名不一致");
 if(age!=null&&age>300)throw Error("來源回傳過期快取（"+age+" 秒）");
 return {region,seasonId:d.seasonId,rows,totalPages:lb.pagination.totalPages,totalSize:lb.pagination.totalSize,observedAt:now,age:isNaN(age)?null:age,isFallback:false};
}

export function createLeaderboardService({fetchImpl=(...args)=>fetch(...args),clock=()=>Date.now()}={}){
 const cache=new Map();
 const remember=(key,data)=>{
  cache.delete(key);cache.set(key,data);
  while(cache.size>MAX_ENTRIES)cache.delete(cache.keys().next().value);
 };
 return async function fetchLeaderboard({region,page,season=""}){
  if(!validRegion(region)||!validPage(page)||!validSeason(season))return result({error:"無效的伺服器、頁碼或賽季"},400);
  const key=region+"-"+season+"-"+page,prior=cache.get(key);
  if(prior&&clock()-prior.observedAt<TTL){remember(key,prior);return result(prior)}
  try{
   const source=new URL("https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData");
   source.searchParams.set("region",region);source.searchParams.set("leaderboardId","standard");source.searchParams.set("page",String(page));if(season)source.searchParams.set("seasonId",season);
   const res=await fetchImpl(source,{headers:{"Accept":"application/json","User-Agent":"HS-Ladder-Exchange/1.0","Cache-Control":"no-cache"},signal:AbortSignal.timeout(12000)});
   if(!res.ok)throw Error("Blizzard HTTP "+res.status);
   const d=await res.json(),rawAge=res.headers.get("Age"),age=rawAge!=null?Number(rawAge):null;
   const data=validateBlizzardPayload(d,{region,page,season,age,now:clock()});
   remember(key,data);return result(data);
  }catch(e){
   if(prior)return result({...prior,isFallback:true,error:String(e.message||e)});
   if(region==="AP"&&page===1&&(!season||season==="158"))return result({...SEED,error:String(e.message||e)});
   return result({error:"官方排行榜無法取得，請稍後再試。"+String(e.message||e).slice(0,150)},503);
  }
 };
}
export const fetchLeaderboard=createLeaderboardService();

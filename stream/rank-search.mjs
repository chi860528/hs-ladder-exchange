// Bounded, nearby-first official leaderboard search. No synthetic ranks.
import {validPage,verifiedPage,playerMatches,PAGE_SIZE} from "../worker/leaderboard-page.mjs";
import {result} from "../worker/http.mjs";
import {fetchLeaderboard} from "../worker/leaderboard-service.mjs";

// Compatibility adapter for Response-based test workers and older callers.
// Production can supply the same structured provider used by the public Worker.
export function searchRegional(worker,origin,region,tracker,options){
 const provider=typeof worker==="function"?worker:worker?async({region,page,season})=>{
  const url=new URL("/api/leaderboard",origin);url.searchParams.set("region",region);url.searchParams.set("page",page);if(season)url.searchParams.set("season",season);
  const r=await worker.fetch(new Request(url));return {ok:r.ok,status:r.status,data:await r.json()};
 }:fetchLeaderboard;
 return searchRegionalFromProvider(provider,region,tracker,options);
}
export async function searchRegionalFromProvider(provider,region,tracker,{minSeason=null}={}){
 const hint=tracker.hint, previous=tracker.last?.foundPage||Math.ceil((tracker.last?.rank||0)/PAGE_SIZE);
 // When already scanning globally, continue to check the last known neighbourhood first.
 const anchor=tracker.scanning&&previous>0?previous:hint;
 const checked=new Map();let currentSeason=null,maxPages=Infinity;
 async function page(p){
  if(!validPage(p)||p>maxPages)return null;
  if(checked.has(p))return checked.get(p);
  const pending=(async()=>{try{
   const query={region,page:p,season:currentSeason===null?"":String(currentSeason)};
   const d=verifiedPage(await provider(query),query);
   return d?{p,d,matches:playerMatches(d)}:null;
  }catch{return null}})();
  checked.set(p,pending);return pending;
 }
 async function group(pages){
  const rows=(await Promise.all([...new Set(pages)].map(page))).filter(Boolean);
  const matches=rows.flatMap(x=>x.matches.map(row=>({x,row})));
  if(matches.length>1)return {conflict:true,rows};
  return {rows,found:matches[0]};
 }
 function found(match){return result({...match.x.d,rows:[match.row],foundPage:match.x.p})}
 // Obtain each region's current season from page 1 before consulting the old
 // rank page. A cached or historical nearby page cannot open a new-season quote.
 let first=await group([1]);
 if(first.conflict)return result({error:'跨頁資料暫時不一致'},503);
 let firstData=first.rows[0]?.d;
 const floor=Math.max(...[minSeason,tracker.scanSeason,tracker.last?.season,0].filter(Number.isSafeInteger));
 if(floor&&(!firstData||firstData.seasonId<floor)){
  currentSeason=floor;checked.clear();
  first=await group([1]);
  if(first.conflict||!first.rows.length)return result({region,error:'指定新季官方首頁尚未確認，舊季僅留存'},503);
  firstData=first.rows[0].d;
 }
 if(!firstData)return result({region,error:'官方首頁季別尚未確認'},503);
 currentSeason=firstData.seasonId;maxPages=Math.max(1,firstData.totalPages);
 if(tracker.last?.season>currentSeason)return result({region,error:'官方首頁季別倒退'},503);
 if(first.found)return found(first.found);
 const oldAnchor=Number.isSafeInteger(tracker.last?.season)&&tracker.last.season!==currentSeason;
 const reset=Number.isSafeInteger(tracker.scanSeason)?tracker.scanSeason!==currentSeason:oldAnchor;
 if(maxPages===1)return result({region,seasonId:currentSeason,totalPages:firstData.totalPages,totalSize:firstData.totalSize,checkedPages:[1],error:'已查找新季榜單，尚未找到選手'},404);
 const hasAnchor=!reset&&!oldAnchor&&(!tracker.scanning||previous>0)&&anchor<=maxPages;
 let seen=[...first.rows];
 if(hasAnchor){
  const a=await group([anchor]);seen.push(...a.rows);
  if(a.conflict)return result({error:'跨頁資料暫時不一致'},503);
  if(a.found)return found(a.found);
  // Check BOTH directions, in small parallel batches, before a full sweep.
  for(let d=1;d<=6;d+=2){
   const near=await group([anchor-d,anchor+d,anchor-d-1,anchor+d+1]);seen.push(...near.rows);
   if(near.conflict)return result({error:'跨頁資料暫時不一致'},503);
   if(near.found)return found(near.found);
  }
 }
 // Retain the existing bounded progressive sweep; explicit hint stays useful.
 const sweep=!reset&&tracker.scanning&&hint<=maxPages?hint:1;
 const scan=await group([sweep,sweep+1,sweep+2]);
 if(scan.conflict)return result({error:'跨頁資料暫時不一致'},503);
 if(scan.found)return found(scan.found);
 let valid=tracker.scanning&&scan.rows.length?scan.rows:[...seen,...scan.rows];
 if(!valid.length)return result({region,error:'官方排行榜暫時無法取得'},503);
 const d=valid[0].d;
 return result({region,seasonId:d.seasonId,totalPages:d.totalPages,totalSize:firstData.totalSize,checkedPages:[...new Set(valid.map(x=>x.p))],error:'已查找附近與掃描頁面，尚未找到選手'},404);
}

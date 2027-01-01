// Bounded, nearby-first official leaderboard search. No synthetic ranks.
import {openLeaderboard, locatedPlayer} from "../worker/leaderboard-query.mjs";
import {PAGE_SIZE} from "../worker/leaderboard-page.mjs";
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
 const floor = Math.max(...[minSeason, tracker.scanSeason, tracker.last?.season, 0].filter(Number.isSafeInteger));
 const board = await openLeaderboard(provider, region, {floor});
 if (!board) return result({region,error:"官方首頁季別尚未確認"},503);
 const {group, seasonId: currentSeason, maxPages} = board;
 const first = await group([1]);
 if (first.conflict) return result({error:"跨頁資料暫時不一致"},503);
 const firstData = first.rows[0].d;
 const found = match => result(locatedPlayer(match));
 if(first.found)return found(first.found);
 const oldAnchor=Number.isSafeInteger(tracker.last?.season)&&tracker.last.season!==currentSeason;
 const reset=Number.isSafeInteger(tracker.scanSeason)?tracker.scanSeason!==currentSeason:oldAnchor;
 // The first page can establish the season even with no listed player.
 // Only report the pages we can vouch for, never a presumed absence from the full board.
 function missing(checkedPages, swept = false) {
  return result({
   region, seasonId: currentSeason, totalPages: firstData.totalPages, totalSize: firstData.totalSize,
   checkedPages, ...(swept ? {sweepStarted: true} : {}),
   error: "在已核實的頁面尚未找到選手"
  }, 404);
 }
 if (maxPages === 1) return missing([1]);
 const hasAnchor=!reset&&!oldAnchor&&(!tracker.scanning||previous>0)&&anchor<=maxPages;
 const seen=[...first.rows];
 if(hasAnchor){
  const a=await group([anchor]);seen.push(...a.rows);
  if(a.conflict || a.incomplete)return result({error:'跨頁資料暫時不一致'},503);
  if(a.found)return found(a.found);
  // Check BOTH directions, in small parallel batches, before a full sweep.
  for(let d=1;d<=6;d+=2){
   const near=await group([anchor-d,anchor+d,anchor-d-1,anchor+d+1]);seen.push(...near.rows);
   if(near.conflict || near.incomplete)return result({error:'跨頁資料暫時不一致'},503);
   if(near.found)return found(near.found);
  }
 }
 // Retain the existing bounded progressive sweep; explicit hint stays useful.
 const sweep=!reset&&tracker.scanning&&hint<=maxPages?hint:1;
 const scan=await group([sweep,sweep+1,sweep+2]);
 if(scan.conflict)return result({error:'跨頁資料暫時不一致'},503);
 // During rollover the other pages may still belong to the previous
 // season. Preserve the verified first-page observation without advancing
 // beyond it. In an ongoing sweep retry the same window on a gap.
 if (scan.incomplete) {
  if (reset && !scan.found) return missing([1]);
  return result({region, error: "本輪榜單頁面不完整，保留原查榜位置"}, 503);
 }
 if (scan.found) return found(scan.found);
 const valid = tracker.scanning || reset ? scan.rows : [...seen, ...scan.rows];
 return missing([...new Set(valid.map(x => x.p))], reset);
}

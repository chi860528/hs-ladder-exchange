// Bounded, nearby-first official leaderboard search. No synthetic ranks.
const MAX_PAGE=5000;
const result=(data,status=200)=>({ok:status===200,status,data});
export async function searchRegional(worker,origin,region,tracker){
 const hint=tracker.hint, previous=tracker.last?.foundPage||Math.ceil((tracker.last?.rank||0)/25);
 // When already scanning globally, continue to check the last known neighbourhood first.
 const anchor=tracker.scanning&&previous>0?previous:hint;
 const checked=new Map();
 async function page(p){
  if(!Number.isSafeInteger(p)||p<1||p>MAX_PAGE)return null;
  if(checked.has(p))return checked.get(p);
  const pending=(async()=>{try{
   const url=new URL('/api/leaderboard',origin);url.searchParams.set('region',region);url.searchParams.set('page',p);
   const r=await worker.fetch(new Request(url)),d=await r.json();
   if(!r.ok||d.isFallback||d.region!==region||!Number.isSafeInteger(d.seasonId)||!Number.isSafeInteger(d.totalPages)||!Array.isArray(d.rows))return null;
   return {p,d,matches:d.rows.filter(row=>row.accountid==='Nagitololz')};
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
 const hasAnchor=!tracker.scanning||previous>0;
 let seen=[];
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
 const sweep=tracker.scanning?hint:1;
 const scan=await group([sweep,sweep+1,sweep+2]);
 if(scan.conflict)return result({error:'跨頁資料暫時不一致'},503);
 if(scan.found)return found(scan.found);
 let valid=tracker.scanning?scan.rows:[...seen,...scan.rows];
 // Season reset may shrink the leaderboard below every previous page. Probe page 1
 // once, and if valid re-anchor the progressive scan; don't invent a missing rank.
 if(!valid.length&&!checked.has(1)){const first=await group([1]);if(first.conflict)return result({error:'跨頁資料暫時不一致'},503);if(first.found)return found(first.found);valid=first.rows}
 if(!valid.length)return result({region,error:'官方排行榜暫時無法取得'},503);
 const d=valid[0].d;
 return result({region,seasonId:d.seasonId,totalPages:d.totalPages,checkedPages:[...new Set(valid.map(x=>x.p))],error:'已查找附近與掃描頁面，尚未找到選手'},404);
}

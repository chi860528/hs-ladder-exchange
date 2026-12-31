const api='https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData';
import {readLinkedMarket,readDirectMarket} from './linked-public.mjs';
const REGIONS={AP:'AP',NA:'US',EU:'EU'};
const MAX_PAGE=10; // up to 250, bounded; outside range doesn't mean not Legend.
async function requestJson(url,fetcher){
 const res=await fetcher(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error('HTTP '+res.status);
 return await res.json();
}
async function getPage(server,page,season,fetcher){
 const u=new URL(api);u.searchParams.set('region',REGIONS[server]);u.searchParams.set('leaderboardId','standard');u.searchParams.set('page',String(page));if(season!==undefined)u.searchParams.set('seasonId',String(season));
 const d=await requestJson(u,fetcher);
 if(d.region!==REGIONS[server]||!Number.isInteger(d.seasonId)||!Array.isArray(d.leaderboard?.rows))throw Error('invalid page');
 if(season!==undefined&&d.seasonId!==season)throw Error('season changed');
 const rows=d.leaderboard.rows.map(r=>({name:r.accountid,rank:r.rank}));if(rows.some(x=>typeof x.name!=='string'||!Number.isInteger(x.rank)||x.rank<1))throw Error('invalid row');
 const pg=d.leaderboard.pagination;
 if(!pg||!Number.isInteger(pg.totalPages)||pg.totalPages<0)throw Error('invalid pagination');
 if(rows.some(x=>x.rank<1+(page-1)*25||x.rank>page*25)||new Set(rows.map(x=>x.rank)).size!==rows.length)throw Error('unreliable rank page');
 return {season:d.seasonId,rows,totalPages:pg.totalPages};
}
export async function collectRegion(server,fetcher=fetch){
 try{
 const first=await getPage(server,1,undefined,fetcher),end=Math.min(MAX_PAGE,first.totalPages),pages=[first];
 for(let i=2;i<=end;i+=4){const group=await Promise.all(Array.from({length:Math.min(4,end-i+1)},(_,n)=>getPage(server,i+n,first.season,fetcher)));pages.push(...group);}
 let rows=pages.flatMap(x=>x.rows);
 if(new Set(rows.map(x=>x.rank)).size!==rows.length)throw Error('cross-page rank conflicts');
 // A mutable board can overlap by name as actual same-name accounts. Engine handles duplicates conservatively.
 return {season:first.season,at:Date.now(),rows,limit:Math.min(end*25,first.totalPages*25),totalPages:first.totalPages};
 }catch(e){return {error:String(e.message).slice(0,100)}}
}
export async function collectLinked(fetcher=fetch,env){
 try{
  const now=Date.now(),direct=await readDirectMarket(env,now,true);let d=direct;
  if(!direct?.feed.fresh){try{const fallback=await readLinkedMarket(fetcher,now,true);if(!direct||fallback.syncedAt>=direct.syncedAt&&fallback.feed.quoteAt>=direct.feed.quoteAt&&fallback.feed.observedAt>=direct.feed.observedAt)d=fallback}catch{}}
  if(!d)return null;const f=d.feed;
  if(!f||!Number.isFinite(f.long?.price)||f.long.price<=0||!Number.isSafeInteger(f.quoteAt)||!Number.isSafeInteger(d.syncedAt)||!Number.isInteger(f.season))return null;
  if(!f.fresh||Date.now()-d.syncedAt>12*60000||Date.now()-f.quoteAt>12*60000)return {...f,fresh:false};
  return {price:f.long.price,at:f.quoteAt,season:f.season,fresh:true,nagi2:f.nagi2??null,support:f.support??null,ranks:Object.fromEntries((f.regions||[]).filter(r=>r.status==='found').map(r=>[r.region==='US'?'NA':r.region,r.rank]))};
 }catch{return null}
}
export async function collectAll(fetcher=fetch,env){
 const raw={}; // sequential regions, each page group at most four external requests, 31 external subrequests total.
 for(const s of Object.keys(REGIONS))raw[s]=await collectRegion(s,fetcher);
 const linked=await collectLinked(fetcher,env);return {raw,linked,at:Date.now()};
}

// Bound extra lookups to one known prior page plus adjacent pages, never infer absence.
export async function collectProductTargets(raw,products,fetcher=fetch){
 const extras={};let budget=12;
 for(const k of ['JS5','SHAXY']){
  extras[k]={};const p=products.products[k],name=k==='JS5'?'js5':'Shaxy';
  for(const s of Object.keys(REGIONS)){
   const snap=raw[s],last=p.regions?.[s]??p.references?.[s];
   if(!snap||snap.error||!last||last.rank<=250||snap.rows.some(r=>r.name===name))continue;
   const page=Math.ceil(last.rank/25),rows=[];let at=0;
   for(const n of [page,page-1,page+1].filter(n=>n>10&&n<=snap.totalPages)){
    if(budget<=0)break;budget--;
    try{const r=await getPage(s,n,snap.season,fetcher);rows.push(...r.rows.filter(x=>x.name===name));at=Date.now();}catch{}
   }
   if(rows.length)extras[k][s]={season:snap.season,at,rows};
  }
 }
 return extras;
}

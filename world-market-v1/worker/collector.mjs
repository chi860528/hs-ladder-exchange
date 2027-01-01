import {PRODUCTS} from './products.mjs';
// Derive supplementary lookups from the active products, with the linked
// stock included only when its current observation record is available.
const targetCatalog=[...Object.entries(PRODUCTS).map(([symbol,p])=>({symbol,lookup:p.lookup,quoteEngine:'ladder'})),
 {symbol:'NAGI',lookup:'Nagitololz',quoteEngine:'linked'}];
import {minimumSeason} from './season.mjs';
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
 if(d.region!==REGIONS[server]||!Number.isSafeInteger(d.seasonId)||d.seasonId<1||!Array.isArray(d.leaderboard?.rows))throw Error('invalid page');
 if(season!==undefined&&d.seasonId!==season)throw Error('season changed');
 const rows=d.leaderboard.rows.map(r=>({name:r.accountid,rank:r.rank}));if(rows.some(x=>typeof x.name!=='string'||!Number.isInteger(x.rank)||x.rank<1))throw Error('invalid row');
 const pg=d.leaderboard.pagination;
 if(!pg||!Number.isInteger(pg.totalPages)||pg.totalPages<0)throw Error('invalid pagination');
 if(rows.length&&pg.totalPages<page)throw Error('page exceeds total');
 if(!rows.length&&(page!==1||pg.totalSize!==0||![0,1].includes(pg.totalPages)))throw Error('unverified empty page');
 if(rows.some(x=>x.rank<1+(page-1)*25||x.rank>page*25)||new Set(rows.map(x=>x.rank)).size!==rows.length)throw Error('unreliable rank page');
 return {season:d.seasonId,rows,totalPages:pg.totalPages,totalSize:pg.totalSize};
}
export async function collectRegion(server,fetcher=fetch,{minSeason=null}={}){
 try{
 let first,explicitSeasonProbe=false;
 try{first=await getPage(server,1,undefined,fetcher)}
 catch(e){
  if(!Number.isInteger(minSeason))throw e;
  first=await getPage(server,1,minSeason,fetcher);explicitSeasonProbe=true;
 }
 // Defaults switch only after the first player appears in a realm. The exact
 // requested current season can already be valid and EMPTY. Query the official
 // season explicitly, verify the response, and keep old header only on failure.
 if(Number.isInteger(minSeason)&&first.season<minSeason){
   try{const current=await getPage(server,1,minSeason,fetcher);first=current;explicitSeasonProbe=true}catch{}
 }
 const oldSeason=Number.isInteger(minSeason)&&first.season<minSeason,end=oldSeason?1:Math.max(1,Math.min(MAX_PAGE,first.totalPages)),pages=[first];
 for(let i=2;i<=end;i+=4){const group=await Promise.all(Array.from({length:Math.min(4,end-i+1)},(_,n)=>getPage(server,i+n,first.season,fetcher)));pages.push(...group);}
 let rows=pages.flatMap(x=>x.rows);
 if(new Set(rows.map(x=>x.rank)).size!==rows.length)throw Error('cross-page rank conflicts');
 // A mutable board can overlap by name as actual same-name accounts. Engine handles duplicates conservatively.
 return {season:first.season,at:Date.now(),rows,limit:Math.min(end*25,first.totalPages*25),totalPages:first.totalPages,totalSize:first.totalSize,oldSeasonProbe:oldSeason,explicitSeasonProbe};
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
export async function collectAll(fetcher=fetch,env,options={}){
 const raw={};
 for(const s of Object.keys(REGIONS)){
  const minSeason=Math.max(options.minSeason??0,options.previousSeasons?.[s]??0,minimumSeason(Date.now()));
  raw[s]=await collectRegion(s,fetcher,{minSeason});
 }
 // Formal quotes use only the official observations. Broker uploads can
 // still report activity separately, but cannot replace a missing rank.
 return {raw,at:Date.now()};
}

// Search the named listed candidates below the normal top 250. A
// four-page per region budget includes nearby known rank pages and a durable
// rotating scan; every fetched page serves all names. No full-board absence
// claim, no querying old seasons, no fabricated ranks.
export async function collectProductTargets(raw,products,fetcher=fetch,catalog=targetCatalog){
 const names=Object.fromEntries(catalog.filter(p=>p.lookup&&(p.quoteEngine==='ladder'||products.products?.[p.symbol])).map(p=>[p.symbol,p.lookup])),
 extras=Object.fromEntries(Object.keys(names).map(k=>[k,{}])),scan={...products.targetScan};
 for(const s of Object.keys(REGIONS)){
  const snap=raw[s];if(!snap||snap.error||snap.oldSeasonProbe||snap.season<Math.max(159,minimumSeason(snap.at),products.regionSeasons?.[s]??0)||snap.totalPages<=MAX_PAGE)continue;
  const pending=Object.keys(names).filter(k=>!snap.rows.some(r=>r.name===names[k]));
  if(!pending.length)continue;
  const previous=scan[s],max=snap.totalPages,first=MAX_PAGE+1;
  let cursor=previous?.season===snap.season&&Number.isInteger(previous.nextPage)&&previous.nextPage>=first&&previous.nextPage<=max?previous.nextPage:first;
  const cycle=(previous?.season===snap.season?previous.cycle??0:0)+1,chosen=new Set();
  // Precedence: last observed pages, neighboring pages, then a rolling scan.
  const rows=Object.fromEntries(Object.keys(names).map(k=>[k,[]])),times={},near=new Map();let failed=0;
  async function probe(page){
   if(chosen.size>=4||chosen.has(page)||page<first||page>max)return;
   chosen.add(page);
   try{
    const r=await getPage(s,page,snap.season,fetcher),at=Date.now();
    for(const k of Object.keys(names)){
     const found=r.rows.filter(x=>x.name===names[k]);
     if(found.length){rows[k].push(...found);times[k]=at}
    }
   }catch{failed++}
  }
  // Reserve one page for discovery even when many listed names occupy
  // different deep pages; rotate the pinned priority across polls.
  const known=pending.filter(k=>{const p=products.products[k],last=p?.regions?.[s]??p?.references?.[s];return last?.rank>250});
  const start=previous?.season===snap.season&&known.includes(previous.nextTarget)?known.indexOf(previous.nextTarget):0;
  const ordered=[...known.slice(start),...known.slice(0,start)];
  let considered=0;
  for(const k of ordered){
   if(chosen.size>=3)break;
   const p=products.products[k],last=p?.regions?.[s]??p?.references?.[s],page=Math.min(max,Math.ceil(last.rank/25));
   near.set(k,page);await probe(page);considered++;
  }
  const nextTarget=ordered.length?ordered[considered%ordered.length]:null;
  for(const [k,page] of near){
   if(rows[k].length||chosen.size>=3)continue;
   const direction=cycle%2?-1:1;
   const n=page+direction;
   await probe(n<first||n>max||chosen.has(n)?page-direction:n);
  }
  // A pinned page may coincide with the rolling cursor. Do not waste the
  // reserved discovery slot or probe a page twice in one pass.
  const goal=Math.min(4,chosen.size+2);
  for(let n=0;n<max-first+1&&chosen.size<goal;n++){
   const p=cursor;cursor=p>=max?first:p+1;await probe(p);
  }
  for(const k of Object.keys(names))if(rows[k].length)extras[k][s]={season:snap.season,at:times[k],rows:rows[k]};
  scan[s]={season:snap.season,nextPage:cursor,nextTarget,cycle,checkedPages:[...chosen],failedPages:failed};
 }
 return {extras,scan};
}

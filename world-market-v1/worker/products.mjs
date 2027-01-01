import {startFair,stepFair} from './fairness-state.mjs';
export const PRODUCTS={JS5:{name:'賊克股',lookup:'js5',type:'stock',memberId:'H291'},SHAXY:{name:'薛喜股',lookup:'Shaxy',type:'stock'},TW10:{name:'台灣Top10 ETF',type:'etf',size:10}};
const servers=['AP','NA','EU'],day=t=>new Date(t+28800000).toISOString().slice(0,10),month=t=>day(t).slice(0,7);
const copy=x=>structuredClone(x),good=(x,at)=>x&&x.season>=159&&x.at<=at+10000&&at-x.at<=720000;
const CREATE='CREATE TABLE IF NOT EXISTS gx_products(id INTEGER PRIMARY KEY CHECK(id=1),at INTEGER NOT NULL,payload TEXT NOT NULL)';
const prior=(seed,raw,k)=>{
 let rows={};const cfg=PRODUCTS[k];if(!cfg.lookup)return rows;
 for(const s of servers){const r=raw[s];const found=r?.rows?.filter(v=>v.name===cfg.lookup)||[];if(found.length===1)rows[s]={rank:found[0].rank,season:r.season,at:r.at,source:'official snapshot'};}
 return rows;
};
export function initializeProducts(seed,raw,shaxyEvidence=null){
 const products=Object.fromEntries(Object.keys(PRODUCTS).map(k=>[k,{symbol:k,price:null,prevClose:null,status:'pending-season',regions:{},references:prior(seed,raw,k),history:[],daily:[],listing:null}]));
 products.SHAXY.references.AP=shaxyEvidence??{rank:436,season:158,at:Date.parse('2026-12-31T16:59:40.394Z'),source:'官方 AP 第18頁'};
 return {at:0,products};
}
function observations(raw,lookup,at,extra={}){
 const out={};for(const s of servers){
   const snap=raw[s];if(!good(snap,at))continue;
   const extras=extra[s];const all=[...(snap.rows||[]),...(extras&&extras.season===snap.season?extras.rows||[]:[])];
   const candidates=[...new Set(all.filter(x=>x.name===lookup).map(x=>x.rank))];
   if(candidates.length===1&&Number.isSafeInteger(candidates[0])&&candidates[0]>0)out[s]={rank:candidates[0],season:snap.season,at:Math.max(snap.at,extras?.at||0)};
 }
 return out;
}
function append(p,at){
 if(!Number.isFinite(p.price)||p.status==='stale'||p.status==='pending-season')return;
 p.history=[...p.history,{at,v:p.price}].slice(-1728);
 const d=day(at),bars=p.daily,prev=bars.at(-1);
 if(prev?.day===d){prev.h=Math.max(prev.h,p.price);prev.l=Math.min(prev.l,p.price);prev.c=p.price}else bars.push({day:d,at,o:p.price,h:p.price,l:p.price,c:p.price});
 p.daily=bars.slice(-60);
}
function supportFor(s,k){const v=s?.symbols?.[k];return s?.fresh&&s.enabled&&s.configured?.includes(k)&&Number.isFinite(v?.adjustment)?v:null}
function applySupport(p,fundamental,support,first=false){
 p.fundamentalPrice=fundamental;
 const v=supportFor(support,p.symbol);
 p.supportAdjustment=first?0:v?Math.max(-.02,Math.min(.02,v.adjustment)):(p.supportAdjustment??0);
 if(v&&!first)p.supportAppliedAt=support.at;
 p.price=fundamental*(1+p.supportAdjustment);
}
function stepStock(p,incoming,at,support){
 const regs=Object.fromEntries(Object.entries(p.regions).map(([s,r])=>[s,{...r,status:'unobserved'}]));
 for(const [s,o] of Object.entries(incoming))if(!regs[s]||o.at>regs[s].at)regs[s]={...o,status:'active'};
 p.regions=regs;
 const accepted=Object.fromEntries(Object.entries(incoming).filter(([s])=>regs[s]?.status==='active'));
 if(!Object.keys(accepted).length){p.status=p.listing?'stale':'pending-season';return p}
 if(!p.listing){p.listing={at,season:Math.min(...Object.values(incoming).map(r=>r.season)),initialPrice:100,seriesId:p.symbol+':'+at,price:100};p.prevClose=100;p.fair=startFair({price:100,at,observations:incoming});applySupport(p,100,support,true);}
 else{if(day(at)!==day(p.history.at(-1)?.at??p.listing.at))p.prevClose=p.price;p.fair=stepFair(p.fair,accepted,at);applySupport(p,p.fair.value,support);}
 p.status=Object.values(regs).some(r=>r.status!=='active')?'partial':'active';append(p,at);return p;
}
function eligible(seed,raw,at,season){
 const result=[],seen=new Set;for(const m of seed.members.filter(x=>x.country==='TW'&&x.type==='rank'&&!x.identityPolicy)){
  if(seen.has(m.lookup))continue;seen.add(m.lookup);const obs=Object.fromEntries(Object.entries(observations(raw,m.lookup,at)).filter(([,r])=>r.season===season));if(Object.keys(obs).length)result.push({id:m.id,name:m.name,obs,best:Math.min(...Object.values(obs).map(r=>r.rank))});
 }
 return result.sort((a,b)=>a.best-b.best||a.id.localeCompare(b.id));
}
function stepETF(p,seed,raw,at,support){
 const currentMonth=month(at);
 const latestSeason=Math.max(0,...servers.filter(s=>good(raw[s],at)).map(s=>raw[s].season));
 // Old stored versions had no selectionSeason. Preserve the selected season
 // from constituent observations (or their original fairness anchor/listing).
 if(p.listing&&!p.selectionSeason)p.selectionSeason=Math.max(p.listing.season??0,...(p.constituents??[]).flatMap(c=>Object.values(c.fair?.anchors??c.regions??{}).map(r=>r.season??0)));
 const reselect=p.selectionMonth!==currentMonth;
 const targetSeason=reselect?latestSeason:p.selectionSeason;
 const candidates=eligible(seed,raw,at,targetSeason),byId=new Map(candidates.map(x=>[x.id,x]));
 // Monthly fixed ten from approved Taiwan-only cohort. Never combine ranks
 // from different seasons or rebalance on a fresh snapshot of an OLD season.
 if(reselect){
   const newSeason=targetSeason>0&&(!p.selectionSeason||targetSeason>p.selectionSeason);
   if(!newSeason||candidates.length<PRODUCTS.TW10.size){
     p.status=p.listing?'stale':'pending-season';p.coverage=0;
     p.candidateCount=newSeason?candidates.length:0;p.candidateSeason=newSeason?targetSeason:null;p.selectionWaiting=true;
     for(const c of p.constituents??[])c.status='unobserved';
     return p;
   }
   const chosen=candidates.slice(0,PRODUCTS.TW10.size),price=p.fundamentalPrice??p.price??100,first=!p.listing;
   if(p.listing&&day(at)!==day(p.history.at(-1)?.at??p.listing.at))p.prevClose=p.price;
   p.constituents=chosen.map(x=>({id:x.id,name:x.name,best:x.best,regions:x.obs,fair:startFair({price:100,at,observations:x.obs}),price:100,status:'active'}));
   p.divisor=100*chosen.length/price;p.selectionMonth=currentMonth;p.selectionSeason=targetSeason;applySupport(p,price,support,first);p.prevClose??=p.price;
   p.listing??={at,season:targetSeason,initialPrice:100,seriesId:p.symbol+':'+at,price:100};
 }else{
   let active=0;for(const c of p.constituents){const fresh=byId.get(c.id);if(!fresh||!Object.entries(fresh.obs).some(([s,r])=>r.at>(c.fair.observations[s]?.at??-1))){c.status='unobserved';continue}
    c.fair=stepFair(c.fair,fresh.obs,at);c.price=c.fair.value;c.regions=fresh.obs;c.best=fresh.best;c.status='active';active++;
   }
   if(!active){p.status='stale';p.coverage=0;return p}
   if(day(at)!==day(p.history.at(-1)?.at??p.listing.at))p.prevClose=p.price;
   applySupport(p,p.constituents.reduce((s,c)=>s+c.price,0)/p.divisor,support);
 }
 p.selectionWaiting=false;p.candidateSeason=targetSeason;p.coverage=p.constituents.filter(c=>c.status==='active').length;p.candidateCount=candidates.length;p.status=p.coverage===PRODUCTS.TW10.size?'active':'partial';append(p,at);return p;
}
export function advanceProducts(seed,state,raw,at,extra={},targetScan=null,support=null){
 if(at<=state.at)return state;
 const next=copy(state);next.at=at;if(targetScan)next.targetScan=targetScan;
 for(const k of ['JS5','SHAXY'])next.products[k]=stepStock(next.products[k],observations(raw,PRODUCTS[k].lookup,at,extra[k]),at,support);
 next.products.TW10=stepETF(next.products.TW10,seed,raw,at,support);return next;
}
export async function readProducts(env,seed,initialRaw){
 try{const row=await env.DB.prepare('SELECT payload FROM gx_products WHERE id=1').first();if(row)return JSON.parse(row.payload)}catch{}
 return initializeProducts(seed,initialRaw);
}
export async function pollProducts(env,seed,raw,at,extra,initial,targetScan=null,support=null){
 const old=await readProducts(env,seed,initial);if(at<=old.at)return;
 const next=advanceProducts(seed,old,raw,at,extra,targetScan,support);
 await env.DB.prepare(CREATE).run();
 await env.DB.prepare('INSERT INTO gx_products(id,at,payload) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET at=excluded.at,payload=excluded.payload WHERE gx_products.at=? AND excluded.at>gx_products.at').bind(at,JSON.stringify(next),old.at).run();
}
export function publicProduct(state,k,now=Date.now(),support=null){
 const p=state.products[k];if(!p)return null;
 const {fair,divisor,history,daily,constituents,...out}=p;
 const stale=now-state.at>720000||p.status==='stale';
 const cheer=support?.symbols?.[k],popularity=cheer&&support?.configured?.includes(k)?{...cheer,at:support.at,fresh:support.fresh===true,listening:support.listening,enabled:support.enabled}:null;
 return {...PRODUCTS[k],...out,popularity,phase:p.listing?'listed':'pre-ipo',status:!p.listing?'pending':stale?'stale':p.status,asOf:state.at||null,at:p.history.at(-1)?.at??null,change:p.price!=null&&p.prevClose!=null?p.price-p.prevClose:null,pct:p.price!=null&&p.prevClose?p.price/p.prevClose*100-100:null,
   constituents:constituents?.map(({fair,...v})=>v)??[],history,daily};
}

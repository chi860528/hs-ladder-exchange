import {portfolioTotals} from "./valuation.mjs";
import {activeLots} from "./positions.mjs";
export const price = rank => 100 * Math.pow(100 / rank, 0.25);
const idOk = x => typeof x === "string" && /^[A-Za-z0-9_-]{1,90}$/.test(x);
export const unitsFor = (config,rewardId) => {const n=config.rewardUnits ? (Object.hasOwn(config.rewardUnits,rewardId)?config.rewardUnits[rewardId]:0) : rewardId===config.rewardId?1:0;return Number.isSafeInteger(n)&&n>0&&n<=100000?n:0};
export const zeroNoise=n=>Math.abs(n)<1e-10?0:n;
const entryUnits = e=>Number.isSafeInteger(e.units)&&e.units>0?e.units:1;
const rankOk = r => Number.isSafeInteger(r) && r > 0;
export const newLedger = () => ({version:1, events:{}});
export function freshQuote(q, now=Date.now()){
 return Boolean(q && (q.region==="AP"||(q.region==="GLOBAL"&&Number.isFinite(q.fundamentalPrice)&&q.fundamentalPrice>0)) && q.player==="Nagitololz" && !q.isFallback && rankOk(q.rank) && Number.isSafeInteger(q.season) && q.season>0 && Number.isFinite(q.observedAt) && now-q.observedAt>=-2000 && now-q.observedAt<=120000);
}
export const instrumentFor=(config,rewardId)=>config.rewardProducts?.[rewardId]==="inverse"?"inverse":"long";
export const entryInstrument=e=>e.instrument==="inverse"?"inverse":"long";
export function quoteForInstrument(q,instrument="long",now=Date.now()){
 if(!freshQuote(q,now))return null;
 if(instrument==="inverse"){const r=q.inverse;if(!r||r.season!==q.season||r.observedAt!==q.observedAt||!Number.isFinite(r.price)||r.price<=0||typeof r.seriesId!=="string")return null;return {rank:q.rank,season:q.season,price:r.price,observedAt:q.observedAt,seriesId:r.seriesId,...(q.region==="GLOBAL"?{region:q.region,primaryRegion:q.primaryRegion}: {})}}
 return {rank:q.rank,season:q.season,observedAt:q.observedAt,price:q.market?.price??q.fundamentalPrice??price(q.rank),...(q.region==="GLOBAL"?{region:q.region,primaryRegion:q.primaryRegion}:{})};
}
export function comparableReference(ref,q,instrument="long",now=Date.now()){
 const current=quoteForInstrument(q,instrument,now);if(!current||!ref)return null;
 if(instrument==="inverse")return (ref.season===current.season&&ref.seriesId===current.seriesId)||(q.continuity?.seasons?.includes(ref.season)&&q.continuity?.inverseSeriesIds?.includes(ref.seriesId))?current:null;
 return ref.season===current.season||q.continuity?.seasons?.includes(ref.season)?current:null;
}
// A claim is a non-transferable on-stream observation experience; no currency balance, payout, or exchange.
export function ingest(ledger,data,config,q,now=Date.now()){
 if(!data || data.isTest===true || data.isFromSharedChatGuest===true || !unitsFor(config,data.reward?.id) || data.broadcaster?.id!==config.broadcasterId) return {result:"ignored"};
 const id=data.redemptionId, uid=data.user?.id,rewardId=data.reward?.id,units=unitsFor(config,rewardId),instrument=instrumentFor(config,rewardId),status=String(data.status||"").toUpperCase();
 if(!idOk(id)||!idOk(uid)||!["UNFULFILLED","FULFILLED","CANCELED"].includes(status))return {result:"ignored"};
 const key="r:"+id, existing=ledger.events[key];
 if(existing && (existing.uid!==uid || (existing.rewardId&&existing.rewardId!==rewardId) || entryUnits(existing)!==units || entryInstrument(existing)!==instrument))return {result:"conflict"};
 if(existing?.state==="granted"||existing?.state==="canceled")return {result:"duplicate"};
 const list=Object.values(ledger.events);let alias=list.find(e=>e.uid===uid)?.alias;if(!alias){const used=new Set(list.map(e=>e.alias));let n=1;do{alias="股東 "+String(n++).padStart(3,"0")}while(used.has(alias))}
 const entry=existing||{uid,rewardId,units,instrument,alias,seenAt:now,reference:null,state:"pending"};
 // User names are not retained unless broadcaster has enabled opt-in display and disclosed it in the reward.
 if(config.showNames && typeof data.user?.name==="string")entry.alias=data.user.name.slice(0,40);
 if(Number.isFinite(data.redeemedEventAt)&&data.redeemedEventAt<=now+2000&&!Number.isFinite(entry.redeemedEventAt))entry.redeemedEventAt=Math.min(now,data.redeemedEventAt);
 if(!entry.reference)entry.reference=quoteForInstrument(q,instrument,now);
 if(status==="CANCELED"){entry.state="canceled";ledger.events[key]=entry;return{result:"canceled"}}
 if(status==="FULFILLED"){entry.state=entry.reference?"granted":"awaiting_quote";entry.fulfilledAt=now;if(Number.isFinite(data.fulfilledEventAt)&&data.fulfilledEventAt<=now+2000)entry.fulfilledEventAt=Math.min(now,data.fulfilledEventAt);if(config.sentiment===true)entry.sentimentEligible=true;}
 ledger.events[key]=entry;
 return {result:entry.state};
}
export function settleAwaiting(ledger,q,now=Date.now()){
 let n=0;for(const e of Object.values(ledger.events)){if(e.state==="awaiting_quote"){const ref=quoteForInstrument(q,entryInstrument(e),now);if(ref){e.reference=ref;e.state="granted";n++}}}return n;
}
export function snapshot(ledger,q,{mode="live",connection="offline",now=Date.now(),instrument="long"}={}){
 const entries=Object.values(ledger.events).filter(e=>entryInstrument(e)===instrument),grants=activeLots(ledger).filter(e=>entryInstrument(e)===instrument);
 const users=new Map(),current=quoteForInstrument(q,instrument,now),fresh=Boolean(current);
 for(const e of grants){const key=e.uid+"|"+e.reference.season+"|"+(e.reference.seriesId||"");let p=users.get(key);if(!p){p={alias:e.alias,season:e.reference.season,seriesId:e.reference.seriesId,units:0,total:0,latest:0};users.set(key,p)}const units=entryUnits(e);p.units+=units;p.total+=e.reference.price*units;p.latest=Math.max(p.latest,e.fulfilledAt||e.seenAt)}
 const positions=[...users.values()].map(p=>{const avg=p.total/p.units,same=Boolean(comparableReference(p,q,instrument,now));return{alias:p.alias,season:p.season,units:p.units,avg,cost:p.total,marketValue:same?current.price*p.units:null,nonComparable:fresh&&!same,change:same?zeroNoise((current.price-avg)*p.units):null,pct:same?zeroNoise((current.price/avg-1)*100):null,latest:p.latest}}).sort((a,b)=>b.latest-a.latest);
 const oldQuote=instrument==="inverse"?(q?.inverse&&Number.isFinite(q.inverse.price)?{rank:q.rank,season:q.season,observedAt:q.observedAt,price:q.inverse.price}:null):(q?{rank:q.rank,season:q.season,observedAt:q.observedAt,price:q.market?.price??q.fundamentalPrice??price(q.rank)}:null);
 return {mode,instrument,connection,fresh,quote:current||oldQuote,holders:new Set(grants.map(e=>e.uid)).size,units:grants.reduce((n,e)=>n+entryUnits(e),0),completedRedemptions:entries.filter(e=>e.state==="granted"&&e.reference).length,switchIns:(ledger.switches||[]).filter(e=>e.to===instrument).length,pending:entries.filter(e=>["pending","awaiting_quote"].includes(e.state)).length,portfolio:portfolioTotals(positions),positions:positions.slice(0,20),recent:positions[0]||null};
}

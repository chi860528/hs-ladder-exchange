export const price = rank => 100 * Math.pow(100 / rank, 0.25);
const idOk = x => typeof x === "string" && /^[A-Za-z0-9_-]{1,90}$/.test(x);
export const unitsFor = (config,rewardId) => {const n=config.rewardUnits ? (Object.hasOwn(config.rewardUnits,rewardId)?config.rewardUnits[rewardId]:0) : rewardId===config.rewardId?1:0;return Number.isSafeInteger(n)&&n>0&&n<=100000?n:0};
const entryUnits = e=>Number.isSafeInteger(e.units)&&e.units>0?e.units:1;
const rankOk = r => Number.isSafeInteger(r) && r > 0;
export const newLedger = () => ({version:1, events:{}});
export function freshQuote(q, now=Date.now()){
 return Boolean(q && q.region==="AP" && q.player==="Nagitololz" && !q.isFallback && rankOk(q.rank) && Number.isSafeInteger(q.season) && q.season>0 && Number.isFinite(q.observedAt) && now-q.observedAt>=-2000 && now-q.observedAt<=120000);
}
// A claim is a non-transferable on-stream observation experience; no currency balance, payout, or exchange.
export function ingest(ledger,data,config,q,now=Date.now()){
 if(!data || data.isTest===true || data.isFromSharedChatGuest===true || !unitsFor(config,data.reward?.id) || data.broadcaster?.id!==config.broadcasterId) return {result:"ignored"};
 const id=data.redemptionId, uid=data.user?.id,rewardId=data.reward?.id,units=unitsFor(config,rewardId),status=String(data.status||"").toUpperCase();
 if(!idOk(id)||!idOk(uid)||!["UNFULFILLED","FULFILLED","CANCELED"].includes(status))return {result:"ignored"};
 const key="r:"+id, existing=ledger.events[key];
 if(existing && (existing.uid!==uid || (existing.rewardId&&existing.rewardId!==rewardId) || entryUnits(existing)!==units))return {result:"conflict"};
 if(existing?.state==="granted"||existing?.state==="canceled")return {result:"duplicate"};
 const entry=existing||{uid,rewardId,units,alias:"股東 "+(Object.values(ledger.events).find(e=>e.uid===uid)?.alias?.replace(/^股東 /,"")||String(new Set(Object.values(ledger.events).map(e=>e.uid)).size+1).padStart(3,"0")),seenAt:now,reference:null,state:"pending"};
 // User names are not retained unless broadcaster has enabled opt-in display and disclosed it in the reward.
 if(config.showNames && typeof data.user?.name==="string")entry.alias=data.user.name.slice(0,40);
 if(freshQuote(q,now)&&!entry.reference) entry.reference={rank:q.rank,season:q.season,observedAt:q.observedAt,price:price(q.rank)};
 if(status==="CANCELED"){entry.state="canceled";ledger.events[key]=entry;return{result:"canceled"}}
 if(status==="FULFILLED"){entry.state=entry.reference?"granted":"awaiting_quote";entry.fulfilledAt=now;}
 ledger.events[key]=entry;
 return {result:entry.state};
}
export function settleAwaiting(ledger,q,now=Date.now()){
 if(!freshQuote(q,now))return 0;
 let n=0;for(const e of Object.values(ledger.events)){if(e.state==="awaiting_quote"){e.reference={rank:q.rank,season:q.season,observedAt:q.observedAt,price:price(q.rank)};e.state="granted";n++}}return n;
}
export function snapshot(ledger,q,{mode="live",connection="offline",now=Date.now()}={}){
 const grants=Object.values(ledger.events).filter(e=>e.state==="granted"&&e.reference);
 const users=new Map(), fresh=freshQuote(q,now);
 for(const e of grants){const key=e.uid+"|"+e.reference.season;let p=users.get(key);if(!p){p={alias:e.alias,season:e.reference.season,units:0,total:0,latest:0};users.set(key,p)}const units=entryUnits(e);p.units+=units;p.total+=e.reference.price*units;p.latest=Math.max(p.latest,e.fulfilledAt||e.seenAt)}
 const positions=[...users.values()].map(p=>{const avg=p.total/p.units,same=fresh&&q.season===p.season;return{alias:p.alias,season:p.season,units:p.units,avg,change:same?(price(q.rank)-avg)*p.units:null,pct:same?(price(q.rank)/avg-1)*100:null,latest:p.latest}}).sort((a,b)=>b.latest-a.latest);
 return {mode,connection,fresh,quote:q?{rank:q.rank,season:q.season,observedAt:q.observedAt,price:price(q.rank)}:null,holders:new Set(grants.map(e=>e.uid)).size,units:grants.reduce((n,e)=>n+entryUnits(e),0),completedRedemptions:grants.length,pending:Object.values(ledger.events).filter(e=>["pending","awaiting_quote"].includes(e.state)).length,positions:positions.slice(0,20),recent:positions[0]||null};
}

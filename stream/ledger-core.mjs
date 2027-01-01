import {quoteForInstrument} from "./quote.mjs";
const idOk = x => typeof x === "string" && /^[A-Za-z0-9_-]{1,90}$/.test(x);
export const unitsFor = (config,rewardId) => {const n=config.rewardUnits ? (Object.hasOwn(config.rewardUnits,rewardId)?config.rewardUnits[rewardId]:0) : rewardId===config.rewardId?1:0;return Number.isSafeInteger(n)&&n>0&&n<=100000?n:0};
export const entryUnits = e=>Number.isSafeInteger(e.units)&&e.units>0?e.units:1;
export const newLedger = () => ({version:1, events:{}});
export const instrumentFor=(config,rewardId)=>config.rewardProducts?.[rewardId]==="inverse"?"inverse":"long";
export const entryInstrument=e=>e.instrument==="inverse"?"inverse":"long";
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

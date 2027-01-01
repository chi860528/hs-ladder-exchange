// Immutable Twitch redemptions + append-only, same-account observation side changes.
// No cash/points, redemption status, transfer, payout or exchange of value.
import {entryUnits,entryInstrument} from "./ledger-core.mjs";
import {isValidReference} from "./quote.mjs";
const sides=new Set(["long","inverse"]);
const fail=()=>{throw Error("換邊紀錄不符或持股不足；停止以免改動舊名冊。")};
function assertValidSwitch(s,ids){
 if(!s||!/^s:[A-Za-z0-9_-]{16,90}$/.test(s.id||"")||ids.has(s.id)||!/^\d+$/.test(s.uid||"")||!sides.has(s.from)||!sides.has(s.to)||s.from===s.to||!Number.isSafeInteger(s.units)||s.units<=0||!Number.isFinite(s.at)||!isValidReference(s.reference,s.to)||!Array.isArray(s.consumed))fail();
}
export function activeLots(ledger){
 const lots=new Map();
 for(const [id,e] of Object.entries(ledger.events||{}))if(e.state==="granted"&&e.reference)lots.set(id,{...e,lotId:id,units:entryUnits(e),instrument:entryInstrument(e),effectiveAt:e.fulfilledAt||e.seenAt});
 if(ledger.switches!==undefined&&!Array.isArray(ledger.switches))fail();
 const ids=new Set();
 for(const s of ledger.switches||[]){
  assertValidSwitch(s,ids);
  ids.add(s.id);let count=0,alias=null;const consumed=new Set();
  for(const c of s.consumed){const lot=lots.get(c.lotId);if(!lot||lot.uid!==s.uid||lot.instrument!==s.from||consumed.has(c.lotId)||!Number.isSafeInteger(c.units)||c.units<=0||c.units>lot.units)fail();consumed.add(c.lotId);lot.units-=c.units;count+=c.units;alias??=lot.alias}
  if(count!==s.units||!alias)fail();
  lots.set(s.id,{lotId:s.id,uid:s.uid,alias,units:s.units,instrument:s.to,reference:s.reference,state:"granted",effectiveAt:s.at,fulfilledAt:s.at,seenAt:s.at,sentimentEligible:true,source:"switch",executionBasis:s.executionBasis,sentimentEpoch:s.sentimentEpoch});
 }
 return [...lots.values()].filter(l=>l.units>0);
}

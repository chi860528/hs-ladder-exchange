// Immutable Twitch redemptions + append-only, same-account observation side changes.
// No cash/points, redemption status, transfer, payout or exchange of value.
import {entryUnits,entryInstrument} from "./ledger-core.mjs";
import {isValidReference} from "./quote.mjs";
const sides=new Set(["long","inverse"]);
const fail=()=>{throw Error("換邊紀錄不符或持股不足；停止以免改動舊名冊。")};
function assertValidSwitch(s,ids){
 if(!s||!/^s:[A-Za-z0-9_-]{16,90}$/.test(s.id||"")||ids.has(s.id)||!/^\d+$/.test(s.uid||"")||!sides.has(s.from)||!sides.has(s.to)||s.from===s.to||!Number.isSafeInteger(s.units)||s.units<=0||!Number.isFinite(s.at)||!isValidReference(s.reference,s.to)||!Array.isArray(s.consumed))fail();
}
function assertValidClose(s,ids){
 if(!s||!/^c:[A-Za-z0-9_-]{16,90}$/.test(s.id||"")||ids.has(s.id)||!/^\d+$/.test(s.uid||"")||
   !sides.has(s.from)||!Number.isSafeInteger(s.units)||s.units<=0||!Number.isFinite(s.at)||
   !isValidReference(s.sourceQuote,s.from)||!Array.isArray(s.consumed))fail();
}

// Keep append order even if the system clock was adjusted between operations.
// Closes record the number of switches already persisted at the time.
function* operations(ledger){
 if(ledger.switches!==undefined&&!Array.isArray(ledger.switches)||
    ledger.closes!==undefined&&!Array.isArray(ledger.closes))fail();
 const switches=ledger.switches??[],closes=ledger.closes??[];
 let next=0;
 for(let i=0;i<=switches.length;i++){
  while(next<closes.length&&closes[next]?.afterSwitchCount===i)yield {s:closes[next++],close:true};
  if(i<switches.length)yield {s:switches[i],close:false};
 }
 if(next!==closes.length)fail();
}

function consume(lots,s,close){
 let count=0,cost=0,alias=null;
 const seen=new Set();
 for(const c of s.consumed){
  const lot=lots.get(c?.lotId);
  if(!lot||lot.uid!==s.uid||lot.instrument!==s.from||seen.has(c.lotId)||
     !Number.isSafeInteger(c.units)||c.units<=0||c.units>lot.units)fail();
  seen.add(c.lotId);
  if(close){
   if(!c.reference||c.reference.price!==lot.reference.price||c.reference.season!==lot.reference.season||
      c.reference.seriesId!==lot.reference.seriesId||lot.effectiveAt>s.at)fail();
   cost+=lot.reference.price*c.units;
  }
  lot.units-=c.units;
  count+=c.units;
  alias??=lot.alias;
 }
 if(count!==s.units)fail();
 if(close){
  if(!Number.isFinite(s.realizedPoints)||Math.abs(s.realizedPoints-(s.sourceQuote.price*count-cost))>1e-7*Math.max(1,cost))fail();
 }else if(!alias)fail();
 return alias;
}

export function activeLots(ledger){
 const lots=new Map();
 for(const [id,e] of Object.entries(ledger.events||{}))if(e.state==="granted"&&e.reference)lots.set(id,{...e,lotId:id,units:entryUnits(e),instrument:entryInstrument(e),effectiveAt:e.fulfilledAt||e.seenAt});
 const ids=new Set();
 for(const {s,close} of operations(ledger)){
  if(close)assertValidClose(s,ids);
  else assertValidSwitch(s,ids);
  ids.add(s.id);
  const alias=consume(lots,s,close);
  if(close)continue;
  lots.set(s.id,{lotId:s.id,uid:s.uid,alias,units:s.units,instrument:s.to,reference:s.reference,state:"granted",effectiveAt:s.at,fulfilledAt:s.at,seenAt:s.at,sentimentEligible:true,source:"switch",executionBasis:s.executionBasis,sentimentEpoch:s.sentimentEpoch});
 }
 return [...lots.values()].filter(l=>l.units>0);
}

import {activeLots} from "./lots.mjs";
import {price} from "./quote.mjs";
import {entryInstrument,entryUnits} from "./ledger-core.mjs";
// Fixed observation claims, not money, prizes or transferable positions.
// Historic claims are not replayed into prices. New completed claims and active switched lots count; historical redemptions are not replayed.
export function participation(ledger,season) {
 const accounts=new Map();
 for(const e of activeLots(ledger)){
  if(e.state!=="granted"||e.reference?.season!==season||e.sentimentEligible!==true)continue;
  const u=entryUnits(e);
  const a=accounts.get(e.uid)||{long:0,inverse:0};a[entryInstrument(e)]+=u;accounts.set(e.uid,a);
 }
 let long=0,inverse=0;
 for(const a of accounts.values()){long+=Math.min(a.long,1000);inverse+=Math.min(a.inverse,1000)}
 const net=long-inverse,adjustment=0.05*net/(5000+Math.abs(net));
 return {long,inverse,net,adjustment,accounts:accounts.size};
}
export function marketQuote(ledger,q){const crowd=participation(ledger,q.season),fundamental=price(q.rank);return {fundamental,crowd,price:fundamental*(1+crowd.adjustment)}}
// V9 uses capped net exposure per account, not a 1,000-share cap on each side.
// One whale cannot multiply influence by holding both sides or switching repeatedly.
export function participationV9(ledger,season){
 const accounts=new Map();let directNet=0,switchNet=0;
 for(const e of activeLots(ledger)){
  if(e.reference?.season!==season||e.sentimentEligible!==true)continue;
  const signed=(entryInstrument(e)==="long"?e.units:-e.units),isSwitch=e.source==="switch",weighted=signed*(isSwitch?0.5:1);
  if(isSwitch)switchNet+=weighted;else directNet+=weighted;
  accounts.set(e.uid,(accounts.get(e.uid)||0)+weighted);
 }
 let long=0,inverse=0;
 for(const n of accounts.values()){long+=Math.min(300,Math.max(0,n));inverse+=Math.min(300,Math.max(0,-n))}
 const net=long-inverse;return {long,inverse,net,adjustment:0.05*net/(5000+Math.abs(net)),accounts:accounts.size,perAccountLimit:300,directNet,switchNet,switchWeight:0.5};
}
export function marketQuoteV9(ledger,q){const crowd=participationV9(ledger,q.season),fundamental=price(q.rank);return {model:"v9",fundamental,crowd,price:fundamental*(1+crowd.adjustment)}}

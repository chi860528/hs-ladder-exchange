import {activeLots} from "./positions.mjs";
import {price,entryInstrument} from "./ledger.mjs";
// Fixed observation claims, not money, prizes or transferable positions.
// Historic claims are not replayed into prices. New completed claims and active switched lots count; historical redemptions are not replayed.
export function participation(ledger,season) {
 const accounts=new Map();
 for(const e of activeLots(ledger)){
  if(e.state!=="granted"||e.reference?.season!==season||e.sentimentEligible!==true)continue;
  const u=Number.isSafeInteger(e.units)&&e.units>0?e.units:1;
  const a=accounts.get(e.uid)||{long:0,inverse:0};a[entryInstrument(e)]+=u;accounts.set(e.uid,a);
 }
 let long=0,inverse=0;
 for(const a of accounts.values()){long+=Math.min(a.long,1000);inverse+=Math.min(a.inverse,1000)}
 const net=long-inverse,adjustment=0.05*net/(5000+Math.abs(net));
 return {long,inverse,net,adjustment,accounts:accounts.size};
}
export function marketQuote(ledger,q){const crowd=participation(ledger,q.season),fundamental=price(q.rank);return {fundamental,crowd,price:fundamental*(1+crowd.adjustment)}}

import {activeLots} from "./lots.mjs";
import {isValidReference,isSwitchSourceComparable} from "./quote.mjs";
const sides=new Set(["long","inverse"]);

// Retire existing observation shares FIFO at the current comparable mark. No payout.
export function planClose(ledger,{id,uid,from,quantity,sourceQuote,sourceContinuity=null,at=Date.now()}){
 if(!/^c:[A-Za-z0-9_-]{16,90}$/.test(id||"")||!/^\d+$/.test(uid||"")||!sides.has(from)||!Number.isSafeInteger(quantity)||quantity<=0||!isValidReference(sourceQuote,from))throw Error("平倉股數、帳號或有效行情不符。");
 const prior=(ledger.closes||[]).find(s=>s.id===id);
 if(prior){if(prior.uid!==uid||prior.from!==from||prior.units!==quantity)throw Error("平倉識別碼衝突");return null}
 const selected=activeLots(ledger).filter(l=>l.uid===uid&&l.instrument===from).sort((a,b)=>a.effectiveAt-b.effectiveAt||a.lotId.localeCompare(b.lotId));
 if(selected.reduce((sum,l)=>sum+l.units,0)<quantity)throw Error("已承認持股不足。");
 let left=quantity,sourceSum=0;const consumed=[];
 for(const l of selected){if(!left)break;if(!isSwitchSourceComparable(l.reference,sourceQuote,from,sourceContinuity))throw Error("持股缺少同基期有效行情，停止平倉。");const n=Math.min(left,l.units);consumed.push({lotId:l.lotId,units:n,reference:l.reference});left-=n;sourceSum+=n*l.reference.price}
 return {id,uid,from,units:quantity,at,afterSwitchCount:(ledger.switches||[]).length,consumed,sourceQuote,sourceAverage:sourceSum/quantity,sourcePct:(sourceQuote.price/(sourceSum/quantity)-1)*100,realizedPoints:quantity*sourceQuote.price-sourceSum};
}

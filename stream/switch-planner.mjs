import {activeLots} from "./lots.mjs";
import {isValidReference,isSwitchSourceComparable} from "./quote.mjs";
import {localDay} from "./time.mjs";
const sides=new Set(["long","inverse"]);
export const SWITCH_COOLDOWN=10*60*1000;
export {localDay} from "./time.mjs";
export const switchedToday=(ledger,uid,now=Date.now())=>(ledger.switches||[]).some(s=>s.uid===uid&&localDay(s.at)===localDay(now));
export const switchable=(lot,now=Date.now(),cooldownMs=SWITCH_COOLDOWN)=>lot.source!=="switch"||now-lot.effectiveAt>=cooldownMs;
export function planSwitch(ledger,{id,uid,from,quantity,reference,sourceQuote,sourceContinuity=null,at=Date.now(),cooldownMs=0,dailyLimit=false}){
 const to=from==="long"?"inverse":"long";
 if(!/^s:[A-Za-z0-9_-]{16,90}$/.test(id||"")||!/^\d+$/.test(uid||"")||!sides.has(from)||!Number.isSafeInteger(quantity)||quantity<=0)throw Error("請選擇有效方向及正整數股數。");
 const prior=(ledger.switches||[]).find(s=>s.id===id);
 if(prior){if(prior.uid!==uid||prior.from!==from||prior.units!==quantity)throw Error("換邊識別碼衝突，請重新整理。");return null}
 if(dailyLimit&&switchedToday(ledger,uid,at))throw Error("這位觀眾今天已成功換倉一次，台北時間隔日00:00重新開放。");
 if(!isValidReference(reference,to))throw Error("新方向行情暫未更新，請等有效報價再換邊。");
 const matching=activeLots(ledger).filter(e=>e.uid===uid&&e.instrument===from),selected=matching.filter(e=>switchable(e,at,cooldownMs)).sort((a,b)=>a.effectiveAt-b.effectiveAt||a.lotId.localeCompare(b.lotId));
 if(selected.reduce((sum,l)=>sum+l.units,0)<quantity)throw Error("可換邊股數不足；待確認、另一方向及換邊後冷卻中的持股不能使用。");
 let left=quantity;const consumed=[];let sourceSum=0,comparable=!!sourceQuote;
 for(const l of selected){if(left===0)break;const n=Math.min(left,l.units);consumed.push({lotId:l.lotId,units:n,reference:l.reference});left-=n;sourceSum+=n*l.reference.price;if(!isSwitchSourceComparable(l.reference,sourceQuote,from,sourceContinuity))comparable=false}
 return {id,uid,from,to,units:quantity,reference,at,consumed,sourceQuote:sourceQuote??null,sourceAverage:comparable?sourceSum/quantity:null,sourcePct:comparable?(sourceQuote.price/(sourceSum/quantity)-1)*100:null};
}

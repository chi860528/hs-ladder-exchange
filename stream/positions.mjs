// Immutable Twitch redemptions + append-only, same-account observation side changes.
// No cash/points, redemption status, transfer, payout or exchange of value.
const units=e=>Number.isSafeInteger(e.units)&&e.units>0?e.units:1;
const instrument=e=>e.instrument==="inverse"?"inverse":"long";
const sides=new Set(["long","inverse"]);
const validRef=(r,side)=>r&&Number.isSafeInteger(r.season)&&r.season>0&&Number.isFinite(r.price)&&r.price>0&&Number.isFinite(r.observedAt)&&(side!=="inverse"||typeof r.seriesId==="string");
const fail=()=>{throw Error("換邊紀錄不符或持股不足；停止以免改動舊名冊。")};
export function activeLots(ledger){
 const lots=new Map();
 for(const [id,e] of Object.entries(ledger.events||{}))if(e.state==="granted"&&e.reference)lots.set(id,{...e,lotId:id,units:units(e),instrument:instrument(e),effectiveAt:e.fulfilledAt||e.seenAt});
 if(ledger.switches!==undefined&&!Array.isArray(ledger.switches)||ledger.closes!==undefined&&!Array.isArray(ledger.closes))fail();
 const ids=new Set();
 // Preserve original switch order byte-for-byte, even under a legacy clock rewind.
 // Each new close records how many switches existed when it was appended.
 const switches=ledger.switches||[],closes=ledger.closes||[],operations=[];let cidx=0;
 for(let i=0;i<=switches.length;i++){while(cidx<closes.length&&closes[cidx]?.afterSwitchCount===i)operations.push({s:closes[cidx++],close:true});if(i<switches.length)operations.push({s:switches[i],close:false})}
 if(cidx!==closes.length)fail();
 for(const {s,close} of operations){
  if(close){
   if(!s||!/^c:[A-Za-z0-9_-]{16,90}$/.test(s.id||"")||ids.has(s.id)||!/^\d+$/.test(s.uid||"")||!sides.has(s.from)||!Number.isSafeInteger(s.units)||s.units<=0||!Number.isFinite(s.at)||!validRef(s.sourceQuote,s.from)||!Array.isArray(s.consumed))fail();
   ids.add(s.id);let count=0,cost=0;const seen=new Set();
   for(const c of s.consumed){const lot=lots.get(c.lotId);if(!lot||lot.uid!==s.uid||lot.instrument!==s.from||seen.has(c.lotId)||!Number.isSafeInteger(c.units)||c.units<=0||c.units>lot.units)fail();seen.add(c.lotId);if(!c.reference||c.reference.price!==lot.reference.price||c.reference.season!==lot.reference.season||c.reference.seriesId!==lot.reference.seriesId||lot.effectiveAt>s.at)fail();cost+=lot.reference.price*c.units;lot.units-=c.units;count+=c.units}
   if(count!==s.units||!Number.isFinite(s.realizedPoints)||Math.abs(s.realizedPoints-(s.sourceQuote.price*count-cost))>1e-7*Math.max(1,cost))fail();continue;
  }
  if(!s||!/^s:[A-Za-z0-9_-]{16,90}$/.test(s.id||"")||ids.has(s.id)||!/^\d+$/.test(s.uid||"")||!sides.has(s.from)||!sides.has(s.to)||s.from===s.to||!Number.isSafeInteger(s.units)||s.units<=0||!Number.isFinite(s.at)||!validRef(s.reference,s.to)||!Array.isArray(s.consumed))fail();
  ids.add(s.id);let count=0,alias=null;const consumed=new Set();
  for(const c of s.consumed){const lot=lots.get(c.lotId);if(!lot||lot.uid!==s.uid||lot.instrument!==s.from||consumed.has(c.lotId)||!Number.isSafeInteger(c.units)||c.units<=0||c.units>lot.units)fail();consumed.add(c.lotId);lot.units-=c.units;count+=c.units;alias??=lot.alias}
  if(count!==s.units||!alias)fail();
  lots.set(s.id,{lotId:s.id,uid:s.uid,alias,units:s.units,instrument:s.to,reference:s.reference,state:"granted",effectiveAt:s.at,fulfilledAt:s.at,seenAt:s.at,sentimentEligible:true,source:"switch",executionBasis:s.executionBasis,sentimentEpoch:s.sentimentEpoch});
 }
 return [...lots.values()].filter(l=>l.units>0);
}
export const SWITCH_COOLDOWN=10*60*1000;
export const localDay=t=>Math.floor((t+28800000)/86400000);
export const switchedToday=(ledger,uid,now=Date.now())=>(ledger.switches||[]).some(s=>s.uid===uid&&localDay(s.at)===localDay(now));
export const switchable=(lot,now=Date.now(),cooldownMs=SWITCH_COOLDOWN)=>lot.source!=="switch"||now-lot.effectiveAt>=cooldownMs;
export function planSwitch(ledger,{id,uid,from,quantity,reference,sourceQuote,sourceContinuity=null,at=Date.now(),cooldownMs=0,dailyLimit=false}){
 const to=from==="long"?"inverse":"long";
 if(!/^s:[A-Za-z0-9_-]{16,90}$/.test(id||"")||!/^\d+$/.test(uid||"")||!sides.has(from)||!Number.isSafeInteger(quantity)||quantity<=0)throw Error("請選擇有效方向及正整數股數。");
 const prior=(ledger.switches||[]).find(s=>s.id===id);
 if(prior){if(prior.uid!==uid||prior.from!==from||prior.units!==quantity)throw Error("換邊識別碼衝突，請重新整理。");return null}
 if(dailyLimit&&switchedToday(ledger,uid,at))throw Error("這位觀眾今天已成功換倉一次，台北時間隔日00:00重新開放。");
 if(!validRef(reference,to))throw Error("新方向行情暫未更新，請等有效報價再換邊。");
 const matching=activeLots(ledger).filter(e=>e.uid===uid&&e.instrument===from),selected=matching.filter(e=>switchable(e,at,cooldownMs)).sort((a,b)=>a.effectiveAt-b.effectiveAt||a.lotId.localeCompare(b.lotId));
 if(selected.reduce((sum,l)=>sum+l.units,0)<quantity)throw Error("可換邊股數不足；待確認、另一方向及換邊後冷卻中的持股不能使用。");
 let left=quantity;const consumed=[];let sourceSum=0,comparable=!!sourceQuote;
 for(const l of selected){if(left===0)break;const n=Math.min(left,l.units);consumed.push({lotId:l.lotId,units:n,reference:l.reference});left-=n;sourceSum+=n*l.reference.price;if(!sourceQuote||!(l.reference.season===sourceQuote.season||sourceContinuity?.seasons?.includes(l.reference.season))||(from==="inverse"&&!(l.reference.seriesId===sourceQuote.seriesId||sourceContinuity?.inverseSeriesIds?.includes(l.reference.seriesId))))comparable=false}
 return {id,uid,from,to,units:quantity,reference,at,consumed,sourceQuote:sourceQuote??null,sourceAverage:comparable?sourceSum/quantity:null,sourcePct:comparable?(sourceQuote.price/(sourceSum/quantity)-1)*100:null};
}

// Retire existing observation shares FIFO at the current comparable mark. No payout.
export function planClose(ledger,{id,uid,from,quantity,sourceQuote,sourceContinuity=null,at=Date.now()}){
 if(!/^c:[A-Za-z0-9_-]{16,90}$/.test(id||"")||!/^\d+$/.test(uid||"")||!sides.has(from)||!Number.isSafeInteger(quantity)||quantity<=0||!validRef(sourceQuote,from))throw Error("平倉股數、帳號或有效行情不符。");
 const prior=(ledger.closes||[]).find(s=>s.id===id);
 if(prior){if(prior.uid!==uid||prior.from!==from||prior.units!==quantity)throw Error("平倉識別碼衝突");return null}
 const selected=activeLots(ledger).filter(l=>l.uid===uid&&l.instrument===from).sort((a,b)=>a.effectiveAt-b.effectiveAt||a.lotId.localeCompare(b.lotId));
 if(selected.reduce((sum,l)=>sum+l.units,0)<quantity)throw Error("已承認持股不足。");
 let left=quantity,sourceSum=0;const consumed=[];
 for(const l of selected){if(!left)break;if(!(l.reference.season===sourceQuote.season||sourceContinuity?.seasons?.includes(l.reference.season))||(from==="inverse"&&!(l.reference.seriesId===sourceQuote.seriesId||sourceContinuity?.inverseSeriesIds?.includes(l.reference.seriesId))))throw Error("持股缺少同基期有效行情，停止平倉。");const n=Math.min(left,l.units);consumed.push({lotId:l.lotId,units:n,reference:l.reference});left-=n;sourceSum+=n*l.reference.price}
 return {id,uid,from,units:quantity,at,afterSwitchCount:(ledger.switches||[]).length,consumed,sourceQuote,sourceAverage:sourceSum/quantity,sourcePct:(sourceQuote.price/(sourceSum/quantity)-1)*100,realizedPoints:quantity*sourceQuote.price-sourceSum};
}

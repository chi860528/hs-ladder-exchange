import {freshQuote,quoteForInstrument,entryInstrument} from "./ledger.mjs";
import {marketQuoteV9} from "./market.mjs";
import {advanceInverse,taipeiDay} from "./inverse.mjs";
// Project exactly the quote pair that will be published, without touching live state.
export function projectMarket(ledger,raw,previous,inverseState,{event=false,now=Date.now()}={}){
 if(!freshQuote(raw,now))return null;
 const market=marketQuoteV9(ledger,raw);
 let transitionAt=inverseState.modelV9At;
 if(!Number.isFinite(transitionAt)&&inverseState.marketModel!=="v9"&&inverseState.points?.length)transitionAt=now;
 if(Number.isFinite(transitionAt)){market.modelTransitionAt=transitionAt;market.modelChangedToday=taipeiDay(transitionAt)===taipeiDay(now)}
 const same=previous&&previous.observedAt===raw.observedAt&&previous.rank===raw.rank&&previous.season===raw.season&&previous.market?.model==="v9"&&previous.market?.price===market.price;
 // Counts can change without moving the quote; update them, but don't manufacture a new chart point.
 if(same)return {quote:{...previous,market},state:inverseState,changed:false};
 const state=structuredClone(inverseState);state.marketModel="v9";if(Number.isFinite(transitionAt))state.modelV9At=transitionAt;
 const last=state.series?.lastAt??0,quoteAt=event?Math.max(now,last+1):Math.max(raw.observedAt,last+1);
 const quote={region:raw.region,player:raw.player,season:raw.season,rank:raw.rank,observedAt:raw.observedAt,isFallback:false,market,quoteAt};
 quote.inverse=advanceInverse(state,quote,now);return {quote,state,changed:true};
}
const ref=(q,side,now)=>{const r=quoteForInstrument(q,side,now);return r?{...r,quoteAt:q.quoteAt??q.observedAt}:null};
// Mutates only a disposable proposed ledger; an actual commit persists both the proposal and projected quote.
export function completeClaim(candidate,key,live,state,now=Date.now()){
 const e=candidate.events[key];if(e?.state!=="awaiting_quote")return null;
 const side=entryInstrument(e),before=ref(live,side,now);if(!before)return null;
 e.state="granted";e.reference=before;
 let projected=projectMarket(candidate,live,live,state,{event:true,now});
 const after=projected&&ref(projected.quote,side,now);
 if(!after){e.state="awaiting_quote";e.reference=null;return null}
 e.reference=after;e.executionBasis="afterImpact";e.referenceAt=now;return projected;
}
export function executeSwitch(candidate,sw,live,state,now=Date.now()){
 (candidate.switches??=[]).push(sw);const projected=projectMarket(candidate,live,live,state,{event:true,now});
 const after=projected&&ref(projected.quote,sw.to,now);
 if(!after)throw Error("人氣反映後新方向無有效行情，換邊尚未執行。請稍後再試。");
 sw.reference=after;sw.executionBasis="afterImpact";sw.referenceAt=now;return projected;
}

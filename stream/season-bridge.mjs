// Pure season-transition calculations. Only this module's private draft is mutated.
import {positive,validateContinuity} from "./continuity-schema.mjs";

function canClose(last,nextSeason){
 return !!last&&Number.isSafeInteger(nextSeason)&&nextSeason>last.season&&positive(last.long)&&positive(last.t);
}
function closeRecord(last,nextSeason,detectedAt){
 const inverse=positive(last.inverse)&&typeof last.seriesId==="string"?last.inverse:null;
 return {season:last.season,nextSeason,closeAt:last.t,observedAt:positive(last.sourceAt)?last.sourceAt:last.t,
  long:last.long,inverse,seriesId:inverse===null?null:last.seriesId,nextSeriesId:null,openedAt:null,detectedAt};
}
function appendToDraft(draft,last,nextSeason,detectedAt){
 if(!canClose(last,nextSeason)||draft.closes.some(x=>x.season===last.season))return false;
 draft.closes.push(closeRecord(last,nextSeason,detectedAt));
 return true;
}

// Null means the observation did not create a new close.
export function appendSeasonClose(continuity,lastPoint,nextSeason,detectedAt=Date.now()){
 if(!canClose(lastPoint,nextSeason))return null;
 const draft=structuredClone(validateContinuity(continuity));
 return appendToDraft(draft,lastPoint,nextSeason,detectedAt)?draft:null;
}
export function scaleMarket(market,continuity,season){
 const c=validateContinuity(continuity),scale=c.scaleSeason===season?c.scale:1;
 return scale===1?market:{...market,price:market.price*scale,fundamental:market.fundamental*scale};
}

export function prepareSeasonMarket({continuity,lastPoint:last},market,season,now){
 const draft=structuredClone(validateContinuity(continuity));
 if(last&&season<last.season)return null; // stale cross-server season, never rewind.
 if(last&&season>last.season){
  appendToDraft(draft,last,season,now);
  const close=draft.closes.find(c=>c.season===last.season&&c.openedAt===null);
  if(close&&positive(market.price)){
   // Skip unobserved seasons, never invent a quote.
   close.nextSeason=season;draft.scaleSeason=season;draft.scale=close.long/market.price;
   return {continuity:draft,market:{...scaleMarket(market,draft,season),price:close.long},bridge:close};
  }
 }
 return {continuity:draft,market:scaleMarket(market,draft,season),bridge:null};
}

export function finishSeasonBridge(continuity,bridge,quote){
 if(!bridge)return continuity;
 const draft=structuredClone(validateContinuity(continuity));
 const c=draft.closes.find(x=>x.season===bridge.season&&x.openedAt===null);
 if(!c)throw Error("月結橋接資料不一致");
 c.openedAt=quote.quoteAt;c.nextSeason=quote.season;
 c.nextSeriesId=positive(c.inverse)&&positive(quote.inverse?.price)&&quote.inverse.price===c.inverse?quote.inverse.seriesId:null;
 return draft;
}

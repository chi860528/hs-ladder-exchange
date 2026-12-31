// Explicit season bridging. Price observations are immutable; holdings and acquisition bases never change.
// Closing marks are the last accepted quotes, not synthetic midnight trades.
const positive=n=>Number.isFinite(n)&&n>0;
export function continuityState(state){
 const c=state.continuity;
 if(c===undefined)return {version:1,scaleSeason:null,scale:1,closes:[]};
 if(c?.version!==1||!Array.isArray(c.closes)||!(positive(c.scale)))throw Error("月結續倉基準資料異常");
 const seen=new Set();
 for(const r of c.closes){
  if(!Number.isSafeInteger(r.season)||!Number.isSafeInteger(r.nextSeason)||r.nextSeason<=r.season||seen.has(r.season)||!positive(r.long)||!positive(r.closeAt)||!positive(r.observedAt)||!(r.inverse===null||positive(r.inverse))||!(r.openedAt===null||positive(r.openedAt)))throw Error("月結紀錄不一致");
  seen.add(r.season);
 }
 return c;
}
export function markSeasonClose(state,nextSeason,detectedAt=Date.now()){
 const last=state.points?.at(-1);
 if(!last||!Number.isSafeInteger(nextSeason)||nextSeason<=last.season||!positive(last.long)||!positive(last.t))return false;
 const c=continuityState(state);
 if(c.closes.some(x=>x.season===last.season))return false;
 const inverse=positive(last.inverse)&&typeof last.seriesId==="string"?last.inverse:null;
 c.closes.push({season:last.season,nextSeason,closeAt:last.t,observedAt:positive(last.sourceAt)?last.sourceAt:last.t,
  long:last.long,inverse,seriesId:inverse===null?null:last.seriesId,nextSeriesId:null,openedAt:null,detectedAt});
 state.continuity=c;return true;
}
export function scaleMarket(market,state,season){
 const c=continuityState(state),scale=c.scaleSeason===season?c.scale:1;
 return scale===1?market:{...market,price:market.price*scale,fundamental:market.fundamental*scale};
}
// Returns a disposable continuity state. Existing quote/ledger remains untouched if projection fails.
export function prepareSeasonMarket(state,market,season,now){
 const draft={...state,continuity:structuredClone(continuityState(state))};
 const last=state.points?.at(-1);
 if(last&&season<last.season)return null; // stale cross-server season, never rewind.
 if(last&&season>last.season){
  markSeasonClose(draft,season,now);
  const close=draft.continuity.closes.find(c=>c.season===last.season&&c.openedAt===null);
  if(close&&positive(market.price)){
   // If an entire season had no valid observed price, skip it instead of inventing a quote.
   close.nextSeason=season;draft.continuity.scaleSeason=season;draft.continuity.scale=close.long/market.price;
   return {continuity:draft.continuity,market:{...scaleMarket(market,draft,season),price:close.long},bridge:close};
  }
 }
 return {continuity:draft.continuity,market:scaleMarket(market,draft,season),bridge:null};
}
export function finishSeasonBridge(state,bridge,quote){
 if(!bridge)return;
 const c=state.continuity.closes.find(x=>x.season===bridge.season&&x.openedAt===null);
 if(!c)throw Error("月結橋接資料不一致");
 c.openedAt=quote.quoteAt;c.nextSeason=quote.season;
 c.nextSeriesId=positive(c.inverse)&&positive(quote.inverse?.price)&&quote.inverse.price===c.inverse?quote.inverse.seriesId:null;
}
export function continuityView(state,season,seriesId){
 const {closes}=continuityState(state),seasons=[season],inverseSeriesIds=typeof seriesId==="string"?[seriesId]:[];
 let cursor=season,invCursor=seriesId;
 // Only an actual completed, explicitly anchored transition licenses comparison.
 for(let i=closes.length-1;i>=0;i--){
  const c=closes[i];if(c.openedAt===null||c.nextSeason!==cursor)continue;
  seasons.unshift(c.season);cursor=c.season;
  if(invCursor&&c.nextSeriesId===invCursor&&c.seriesId){inverseSeriesIds.unshift(c.seriesId);invCursor=c.seriesId}else invCursor=null;
 }
 return {seasons,inverseSeriesIds,closes:structuredClone(closes)};
}
export function restoreLastQuote(state){
 const p=state.points?.at(-1);
 if(!p||!positive(p.long)||!positive(p.t)||!positive(p.rank)||!Number.isSafeInteger(p.season))return null;
 const old=state.series?.lastQuote,inv=old?.season===p.season&&old?.seriesId===p.seriesId?old:positive(p.inverse)?{price:p.inverse,seriesId:p.seriesId,season:p.season,observedAt:p.sourceAt??p.t,quoteAt:p.t}:null;
 // A restarted app may show its last accepted quote, but never trade on it.
 return {region:"GLOBAL",player:"Nagitololz",rank:p.rank,season:p.season,observedAt:p.sourceAt??p.t,quoteAt:p.t,isFallback:true,fundamentalPrice:p.fundamental??p.long,market:{price:p.long,fundamental:p.fundamental??p.long,model:p.marketModel??"v22"},inverse:inv,continuity:continuityView(state,p.season,inv?.seriesId)};
}

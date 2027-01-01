import {positive,continuityView} from "./continuity-schema.mjs";

// Restore display-only prices; a fallback must never become a tradable quote.
export function restoreLastQuote({continuity,lastPoint:p,lastQuote:old},{region="GLOBAL",player="Nagitololz",defaultModel="v22"}={}){
 if(!p||!positive(p.long)||!positive(p.t)||!positive(p.rank)||!Number.isSafeInteger(p.season))return null;
 const inv=old?.season===p.season&&old?.seriesId===p.seriesId?old:positive(p.inverse)?{price:p.inverse,seriesId:p.seriesId,season:p.season,observedAt:p.sourceAt??p.t,quoteAt:p.t}:null;
 return {region,player,rank:p.rank,season:p.season,observedAt:p.sourceAt??p.t,quoteAt:p.t,isFallback:true,fundamentalPrice:p.fundamental??p.long,market:{price:p.long,fundamental:p.fundamental??p.long,model:p.marketModel??defaultModel},inverse:inv,continuity:continuityView(continuity,p.season,inv?.seriesId)};
}

// Compatibility boundary for the existing host-state API.
// Domain functions consume minimal values and produce disposable snapshots.
import {validateContinuity,continuityView as view} from "./continuity-schema.mjs";
import {appendSeasonClose,scaleMarket as scale,prepareSeasonMarket as prepare,finishSeasonBridge as finish} from "./season-bridge.mjs";
import {restoreLastQuote as restore} from "./quote-fallback.mjs";
export const continuityState=state=>validateContinuity(state.continuity);
export function markSeasonClose(state,nextSeason,detectedAt=Date.now()){
 const draft=appendSeasonClose(state.continuity,state.points?.at(-1),nextSeason,detectedAt);
 if(!draft)return false;
 state.continuity=draft;
 return true;
}
export const scaleMarket=(market,state,season)=>scale(market,state.continuity,season);
export const prepareSeasonMarket=(state,market,season,now)=>prepare({continuity:state.continuity,lastPoint:state.points?.at(-1)},market,season,now);
export function finishSeasonBridge(state,bridge,quote){
 if(bridge)state.continuity=finish(state.continuity,bridge,quote);
}
export const continuityView=(state,season,seriesId)=>view(state.continuity,season,seriesId);
export const restoreLastQuote=(state,config)=>restore({continuity:state.continuity,lastPoint:state.points?.at(-1),lastQuote:state.series?.lastQuote},config);

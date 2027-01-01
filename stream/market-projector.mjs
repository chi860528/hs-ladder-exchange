import {freshQuote} from "./quote.mjs";
import {advanceInverse,taipeiDay} from "./inverse.mjs";
import {projectBreadth,priceBreadth} from "./breadth.mjs";
import {prepareSeasonMarket,finishSeasonBridge} from "./season-bridge.mjs";
import {continuityView} from "./continuity-schema.mjs";
import {modelSpec} from "./model-registry.mjs";
import {sentimentAccounts} from "./sentiment-model.mjs";
import {isQuoteUnchanged,buildQuotePayload} from "./quote-diff.mjs";

function attachCycleMetadata(market,inverseState,spec,model,now){
 const next={...market};
 let transitionAt=inverseState[spec.marker];
 if(!Number.isFinite(transitionAt)&&inverseState.marketModel!==model&&inverseState.points?.length)transitionAt=now;
 if(Number.isFinite(transitionAt)){
  next.modelTransitionAt=transitionAt;next.modelChangedToday=taipeiDay(transitionAt)===taipeiDay(now);
 }
 const epochChanged=spec.cycle&&inverseState.marketEpochId!==next.crowd.epochId;
 if(spec.cycle){
  const resetAt=epochChanged?now:inverseState.marketEpochObservedAt;
  next.resetObservedAt=resetAt;next.resetToday=Number.isFinite(resetAt)&&taipeiDay(resetAt)===taipeiDay(now);
 }
 return {market:next,transitionAt,epochChanged};
}

// Only the private draft receives persisted projection metadata; breadth
// metadata is attached after the inverse point exists.
function commitStateSnapshot(inverseState,{carry,model,spec,calibration,transitionAt,market}){
 const state=structuredClone(inverseState);
 if(carry)state.continuity=carry.continuity;
 state.marketModel=model;
 if(spec.calibrationField)state[spec.calibrationField]=calibration;
 if(Number.isFinite(transitionAt))state[spec.marker]=transitionAt;
 if(spec.cycle){state.marketEpochId=market.crowd.epochId;state.marketEpochObservedAt=market.resetObservedAt}
 return state;
}
function commitBreadth(state,market,breadth,prior){
 state.breadthEpoch=breadth.epoch;state.breadthScores=breadth.scores;state.breadthLine=breadth.line;
 const point=state.points.at(-1),pb=priceBreadth(point,prior,prior?.priceBreadth?.line||0);
 point.audienceBreadth=breadth.summary;point.priceBreadth=pb;market.priceBreadth=pb;
}

// Project the exact quote pair that will be published, without touching live state.
export function projectMarket(ledger,raw,previous,inverseState,{event=false,now=Date.now(),model="v9"}={}){
 if(!freshQuote(raw,now))return null;
 const spec=modelSpec(model),view=spec.cycle?sentimentAccounts(ledger,now):null,projection=spec.project(ledger,raw,inverseState,now,view);
 const carry=spec.bridge?prepareSeasonMarket({continuity:inverseState.continuity,lastPoint:inverseState.points?.at(-1)},projection.market,raw.season,now):null;
 if(spec.bridge&&!carry)return null;
 const {market,transitionAt,epochChanged}=attachCycleMetadata(carry?carry.market:projection.market,inverseState,spec,model,now);
 const breadth=spec.cycle?projectBreadth(ledger,inverseState,now,view):null;
 if(breadth)market.breadth=breadth.summary;
 if(isQuoteUnchanged(previous,raw,market,model,{epochChanged,breadthChanged:breadth?.changed})){
  // Update counts without inventing a new chart point.
  if(breadth)market.priceBreadth=previous.market?.priceBreadth;
  return {quote:{...previous,market},state:inverseState,changed:false};
 }
 const state=commitStateSnapshot(inverseState,{carry,model,spec,calibration:projection.calibration,transitionAt,market});
 const last=state.series?.lastAt??0,quoteAt=event?Math.max(now,last+1):Math.max(raw.observedAt,last+1);
 const quote=buildQuotePayload(raw,market,quoteAt),prior=state.points.at(-1);
 quote.inverse=advanceInverse(state,quote,now,carry?.bridge);
 if(carry){
  state.continuity=finishSeasonBridge(state.continuity,carry.bridge,quote);
  quote.continuity=continuityView(state.continuity,quote.season,quote.inverse?.seriesId);
 }
 if(breadth)commitBreadth(state,market,breadth,prior);
 return {quote,state,changed:true};
}

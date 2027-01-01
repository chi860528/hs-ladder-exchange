import {quoteForInstrument} from "./quote.mjs";
import {entryInstrument} from "./ledger-core.mjs";
import {sentimentEpoch} from "./sentiment-ledger.mjs";
import {eventImpact} from "./market-tape.mjs";
import {projectMarket} from "./market-projector.mjs";
import {modelSpec} from "./model-registry.mjs";
const ref=(q,side,now)=>{const r=quoteForInstrument(q,side,now);return r?{...r,quoteAt:q.quoteAt??q.observedAt}:null};

// Mutate only the disposable proposed ledger. The caller persists a successful
// proposal and projected quote together. Each operation retains its failure contract.
function settleWithImpact({candidate,live,state,side,now,model,support,entry,mutate,onMissing}){
 const spec=modelSpec(model),beforeMarket=spec.beforeMarket(candidate,live,state,now,support);
 mutate(spec);
 const projected=projectMarket(candidate,live,live,state,{event:true,now,model,support});
 const after=projected&&ref(projected.quote,side,now);
 if(!after)return onMissing();
 entry.reference=after;entry.executionBasis="afterImpact";entry.referenceAt=now;
 if(beforeMarket)entry.impact=eventImpact(beforeMarket,projected.quote);
 return projected;
}

export function completeClaim(candidate,key,live,state,now=Date.now(),model="v9",support=null){
 const e=candidate.events[key];if(e?.state!=="awaiting_quote")return null;
 const side=entryInstrument(e),before=ref(live,side,now);if(!before)return null;
 return settleWithImpact({candidate,live,state,side,now,model,support,entry:e,
  mutate(spec){
   e.state="granted";e.reference=before;
   if(spec.cycle)e.sentimentEpoch=sentimentEpoch(candidate,Math.min(now,e.fulfilledEventAt??e.fulfilledAt??now)).id;
  },
  onMissing(){e.state="awaiting_quote";e.reference=null;delete e.sentimentEpoch;return null}
 });
}
export function executeSwitch(candidate,sw,live,state,now=Date.now(),model="v9",support=null){
 return settleWithImpact({candidate,live,state,side:sw.to,now,model,support,entry:sw,
  mutate(spec){
   if(spec.cycle)sw.sentimentEpoch=sentimentEpoch(candidate,now).id;
   (candidate.switches??=[]).push(sw);
  },
  onMissing(){throw Error("人氣反映後新方向無有效行情，換邊尚未執行。請稍後再試。")}
 });
}

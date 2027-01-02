import assert from "node:assert/strict";
import {projectMarket,completeClaim,executeSwitch} from "./execution.mjs";
import {newInverse} from "./inverse.mjs";
import {newLedger,quoteForInstrument} from "./ledger.mjs";
import {planSwitch} from "./positions.mjs";
import {isQuoteUnchanged,buildQuotePayload} from "./quote-diff.mjs";
import {modelSpec} from "./model-registry.mjs";

const t=Date.parse("2027-01-01T09:00:00+08:00");
const raw=(now,rank=20,season=159)=>({region:"AP",player:"Nagitololz",season,rank,observedAt:now,isFallback:false});
assert.equal(modelSpec("toString"),modelSpec("v9"));
for(const model of ["v9","v10","v11","v12","v22","v29"]){
 const ledger=newLedger(),initial=newInverse(),frozen=structuredClone(initial);
 const first=projectMarket(ledger,raw(t),null,initial,{model,now:t});
 assert(first.changed);assert.deepEqual(initial,frozen);assert.equal(first.quote.market.model,model);
 const unchanged=projectMarket(ledger,raw(t),first.quote,first.state,{model,now:t+1});
 assert.equal(unchanged.changed,false);assert.equal(unchanged.state,first.state);
 assert.equal(isQuoteUnchanged(first.quote,raw(t),first.quote.market,model,{epochChanged:false,breadthChanged:false}),true);
 assert.equal(projectMarket(ledger,{...raw(t),isFallback:true},first.quote,first.state,{model,now:t}),null);
 ledger.events["r:claim"]={uid:"1",alias:"a",units:1000,instrument:"long",state:"awaiting_quote",fulfilledAt:t,reference:null};
 const stateBefore=JSON.stringify(first.state);
 const claim=completeClaim(ledger,"r:claim",first.quote,first.state,t+1,model);
 assert(claim);assert.equal(JSON.stringify(first.state),stateBefore);
 const e=ledger.events["r:claim"];
 assert.equal(e.reference.price,claim.quote.market.price);assert.equal(e.executionBasis,"afterImpact");assert.equal(e.referenceAt,t+1);
 assert.equal(!!e.impact,model==="v12"||model==="v22"||model==="v29");
 const sw=planSwitch(ledger,{id:"s:refactor_switch_001",uid:"1",from:"long",quantity:250,reference:quoteForInstrument(claim.quote,"inverse",t+2),sourceQuote:quoteForInstrument(claim.quote,"long",t+2),at:t+2});
 const switched=executeSwitch(ledger,sw,claim.quote,claim.state,t+2,model);
 assert.equal(sw.reference.price,switched.quote.inverse.price);assert.equal(sw.executionBasis,"afterImpact");
 assert.equal(!!sw.impact,model==="v12"||model==="v22"||model==="v29");
 ledger.events["r:pending"]={uid:"2",alias:"b",units:1,instrument:"long",state:"awaiting_quote",reference:null};
 const before=structuredClone(ledger);
 assert.equal(completeClaim(ledger,"r:pending",{...switched.quote,isFallback:true},switched.state,t+3,model),null);
 assert.deepEqual(ledger,before);
}
const global={...raw(t),region:"GLOBAL",fundamentalPrice:125,primaryRegion:"AP",includedRegions:["AP","US"],regionBaseAt:t,regionBaseReason:"test"};
assert.deepEqual(buildQuotePayload(global,{model:"v22",price:125},t).includedRegions,["AP","US"]);
console.log("PASS execution modules: six models, no-op/stale projection, immutable source state and event post-impact basis");

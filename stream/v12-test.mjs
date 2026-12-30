import assert from "node:assert/strict";
import {newLedger,ingest,quoteForInstrument} from "./ledger.mjs";
import {newInverse} from "./inverse.mjs";
import {appendReset,confirmStance} from "./sentiment.mjs";
import {marketQuoteV12,switchFlow,purchaseFlow} from "./flow.mjs";
import {planSwitch,switchedToday,SWITCH_COOLDOWN} from "./positions.mjs";
import {projectMarket,completeClaim,executeSwitch} from "./execution.mjs";
import {renderAdmin} from "./twitch-admin.mjs";
import {totals} from "./migration.mjs";
const t=Date.parse("2026-12-30T22:00:00+08:00"),tomorrow=Date.parse("2026-12-31T00:00:00+08:00"),raw={region:"AP",player:"Nagitololz",rank:19,season:158,observedAt:t,isFallback:false},cfg={broadcasterId:"123",rewardUnits:{a:1000,b:100},rewardProducts:{a:"long",b:"long"},sentiment:true};
const l={...newLedger(),broadcasterId:"123",rewardUnits:cfg.rewardUnits,rewardProducts:cfg.rewardProducts,importedRewards:[]};
appendReset(l,{id:"initial000000000000",reason:"test",kind:"initial",at:t});
let p=projectMarket(l,raw,null,newInverse(),{model:"v12",now:t}),q=p.quote,state=p.state;
for(let i=0;i<3;i++){
 const d={redemptionId:"buy"+i,user:{id:"1"},reward:{id:"a"},broadcaster:{id:"123"},status:"FULFILLED",fulfilledEventAt:t};
 ingest(l,d,cfg,q,t);const e=l.events["r:buy"+i];e.state="awaiting_quote";e.reference=null;p=completeClaim(l,"r:buy"+i,q,state,t,"v12");q=p.quote;state=p.state;
}
const before=q.market,entries=JSON.stringify(l.events),spec={id:"s:first000000000000",uid:"1",from:"long",quantity:1000,reference:quoteForInstrument(q,"inverse",t),sourceQuote:quoteForInstrument(q,"long",t),at:t,dailyLimit:true,cooldownMs:SWITCH_COOLDOWN};
const sw=planSwitch(l,spec);p=executeSwitch(l,sw,q,state,t,"v12");q=p.quote;state=p.state;
assert.equal(totals(l).long,2000);assert.equal(totals(l).inverse,1000);assert.equal(JSON.stringify(l.events),entries);assert(q.market.price<before.price);assert.equal(sw.reference.price,q.inverse.price);assert(q.market.crowd.switchAdjustment<0);assert.equal(q.market.crowd.flowAdjustment,before.crowd.flowAdjustment);
assert(switchedToday(l,"1",t));assert(switchedToday(l,"1",tomorrow-1));assert(!switchedToday(l,"1",tomorrow));assert.equal(planSwitch(l,spec),null);
assert.throws(()=>planSwitch(l,{...spec,id:"s:second0000000000",quantity:1,at:t+3600000}),/今天已成功/);
const nextQ={...raw,observedAt:tomorrow};p=projectMarket(l,nextQ,q,state,{model:"v12",now:tomorrow});q=p.quote;state=p.state;
const reverse=planSwitch(l,{...spec,id:"s:return0000000000",from:"inverse",quantity:1000,reference:quoteForInstrument(q,"long",tomorrow),sourceQuote:quoteForInstrument(q,"inverse",tomorrow),at:tomorrow});
assert.doesNotThrow(()=>executeSwitch(l,reverse,q,state,tomorrow,"v12"));assert.equal(switchFlow(l,tomorrow).net,0);assert.equal(switchFlow(l,tomorrow).adjustment,0);
const small=structuredClone(l);small.switches.pop();small.switches[0].units=100;const large=structuredClone(small);large.switches[0].units=2000;assert(Math.abs(switchFlow(large,tomorrow).adjustment)>Math.abs(switchFlow(small,tomorrow).adjustment));
const beforeReset=JSON.stringify(l.switches);appendReset(l,{id:"manual000000000000",reason:"test",at:tomorrow+1});assert.equal(marketQuoteV12(l,nextQ,tomorrow+1).crowd.adjustment,0);assert.equal(JSON.stringify(l.switches),beforeReset);assert(switchedToday(l,"1",tomorrow+1));assert.throws(()=>planSwitch(l,{...spec,id:"s:afterreset0000000",quantity:1,at:tomorrow+1}),/今天已成功/);
assert(marketQuoteV12(l,nextQ,tomorrow+1).crowd.flowAdjustment===0);
console.log("PASS V12: daily per-account Taipei restriction across both sides, repeat ignored, next-day release, manual reset doesn't unlock; switch size monotonic, reverse cancels, purchase flow retained, post-impact 0% reference, immutable holdings");

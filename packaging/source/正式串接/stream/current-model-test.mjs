// V34 compatibility checks beyond the V26 upstream fixtures. All accounts,
// event IDs, dates, balances and support events live only in this process.
import assert from "node:assert/strict";
import {accountPerformance,accountPerformances} from "./account-performance.mjs";
import {modelSpec} from "./model-registry.mjs";
import {projectMarket,completeClaim,executeSwitch} from "./execution.mjs";
import {newLedger,quoteForInstrument,ingest} from "./ledger.mjs";
import {snapshotPair} from "./ledger-snapshot.mjs";
import {newInverse} from "./inverse.mjs";
import {planClose,planSwitch,activeLots} from "./positions.mjs";
import {directionalFlowV29,marketQuoteV29} from "./flow-v29.mjs";
import {newSupportLedger,recordSupport} from "./support-ledger.mjs";
import {sentimentEpoch} from "./sentiment.mjs";
const now=Date.parse("2027-01-02T00:00:01+08:00"),uid="125";
const raw={rank:20,season:159,region:"GLOBAL",primaryRegion:"AP",player:"Nagitololz",observedAt:now,
 fundamentalPrice:100,includedRegions:["AP"],isFallback:false};
assert.equal(modelSpec("v29").marker,"modelV29At");
const rewardId="00000000-0000-0000-0000-000000000001",ledger=newLedger();
const event={
 redemptionId:"test_claim",user:{id:uid},reward:{id:rewardId},broadcaster:{id:"1"},
 redeemedEventAt:now-25,fulfilledEventAt:now,status:"FULFILLED"
};
const config={rewardUnits:{[rewardId]:100},broadcasterId:"1"};
assert.equal(ingest(ledger,event,config,null,now).result,"awaiting_quote");
const key="r:test_claim";
assert.equal(ledger.events[key].redeemedEventAt,now-25);
const cheer=(base,symbol)=>recordSupport(base,{...event,redemptionId:"cheer_"+symbol,userInput:symbol+" 看好"},now);
const initial=newSupportLedger("1",rewardId,now-100);
const derivative=cheer(initial,"NAGIL");
assert.equal(derivative.result,"counted");
const projection=support=>projectMarket(ledger,raw,null,newInverse(),{now,model:"v29",support});
assert.deepEqual(projection(derivative.ledger),projection(null));
const common=cheer(derivative.ledger,"NAGI");
assert.equal(common.result,"counted");
const support=common.ledger,copy=structuredClone(support);
let current=projection(support);
assert(current.quote.market.price>100);
const claim=completeClaim(ledger,key,current.quote,current.state,now+1,"v29",support);
assert(claim?.quote?.market?.price>current.quote.market.price);
assert.equal(claim.quote.market.price,marketQuoteV29(ledger,raw,now+1,null,support).price);
assert.equal(completeClaim(ledger,key,claim.quote,claim.state,now+1,"v29",support),null);
current=claim;
const epoch=sentimentEpoch(ledger,now).id;
function close(from,quantity,id,at){
 const sourceQuote=quoteForInstrument(current.quote,from,at);
 const cl=planClose(ledger,{id:"c:"+id.repeat(16),uid,from,quantity,sourceQuote,at});
 (ledger.closes??=[]).push({...cl,sentimentEpoch:epoch});
 return cl;
}
const cl1=close("long",20,"a",now+2);
assert.equal(cl1.afterSwitchCount,0);
const sw=planSwitch(ledger,{id:"s:"+"x".repeat(16),uid,from:"long",quantity:30,
 sourceQuote:quoteForInstrument(current.quote,"long",now+3),
 reference:quoteForInstrument(current.quote,"inverse",now+3),at:now+3});
current=executeSwitch(ledger,sw,current.quote,current.state,now+3,"v29",support);
assert.equal(current.quote.market.price,marketQuoteV29(ledger,raw,now+3,null,support).price);
const cl2=close("inverse",10,"b",now+4);
assert.equal(cl2.afterSwitchCount,1);
assert.equal(cl2.consumed[0].lotId,sw.id);
const time=now+5;
const both=snapshotPair(ledger,current.quote,{now:time});
assert.deepEqual([both.long.units,both.inverse.units],[50,20]);
const flow=directionalFlowV29(ledger,time);
assert.deepEqual([flow.buyLong,flow.switchNet,flow.closeLong],[100,-30,20]);
const result=accountPerformance(ledger,uid,current.quote,time);
assert.deepEqual(result,accountPerformances(ledger,current.quote,time).get(uid));
assert.deepEqual([result.lifetime.realizedUnits,result.lifetime.unrealizedUnits],[60,70]);
assert.equal(accountPerformance(ledger,"456",current.quote,time),null);
for(const mutate of [
 l=>l.closes[1].afterSwitchCount=0,
 l=>l.closes[0].realizedPoints++,
 l=>l.closes[0].consumed[0].reference={price:0}
]){
 const invalid=structuredClone(ledger);mutate(invalid);
 assert.throws(()=>activeLots(invalid),/換邊紀錄不符或持股不足/);
}
assert.deepEqual(support,copy);
const before=structuredClone(ledger);
let scans=0;
const traced={...ledger,events:new Proxy(ledger.events,{ownKeys(target){scans++;return Reflect.ownKeys(target)}})};
const old=projectMarket(ledger,raw,null,newInverse(),{now:time,model:"v22"});
const migrated=projectMarket(traced,{...raw,observedAt:time},old.quote,old.state,{now:time,model:"v29",support});
assert.equal(migrated.state.marketModel,"v29");
assert.equal(scans,3,"one activation pass, one holdings replay and one V29 flow pass");
assert.deepEqual(ledger,before);
console.log("PASS V34 active V29 model: support isolation, claim timestamp, switch and FIFO close replay, realized units, single flow on migration");

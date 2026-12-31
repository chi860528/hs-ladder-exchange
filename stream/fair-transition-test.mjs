import test from 'node:test';
import assert from 'node:assert/strict';
import {newRegions,composeRegionalFair,validateRegionState} from './regions.mjs';
import {newInverse} from './inverse.mjs';
import {projectMarket} from './execution.mjs';
import {newLedger,quoteForInstrument,snapshot} from './ledger.mjs';
const start=Date.UTC(2026,11,31,15,50),jan=Date.UTC(2026,11,31,16,5);
const r=(region,rank,observedAt,season=158)=>({region,rank,observedAt,season});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
function setup(){
 const regions=newRegions();
 regions.basket={season:158,members:['AP','US'],baseValue:160,baseRanks:{AP:20,US:500},at:start-10};
 regions.trackers.AP.last=r('AP',20,start);regions.trackers.US.last=r('US',500,start);
 const ledger=newLedger(),inv=newInverse();
 const old=projectMarket(ledger,{region:'GLOBAL',player:'Nagitololz',rank:20,season:158,fundamentalPrice:160,primaryRegion:'AP',includedRegions:['AP','US'],observedAt:start,isFallback:false},null,inv,{now:start,model:'v22'});
 for(const [key,uid,side,units] of [['a','1','long',1000],['b','2','inverse',500]])ledger.events['r:'+key]={uid,units,instrument:side,alias:'test',state:'granted',seenAt:start,fulfilledAt:start,reference:quoteForInstrument(old.quote,side,start)};
 return {regions,ledger,old};
}
test('original V26 quote, positions ledger and inverse price continue through first verified new season',()=>{
 const {regions,ledger,old}=setup(),ledgerBefore=JSON.stringify(ledger);
 const q=r('AP',100,jan,159);regions.trackers.AP.last=q;
 const raw=composeRegionalFair(regions,{AP:q},{now:jan,legacyFundamental:old.quote.market.fundamental,legacySeason:158,seasonHint:159});
 const x=projectMarket(ledger,raw,old.quote,old.state,{now:jan,model:'v22'});
 near(x.quote.market.price,old.quote.market.price);near(x.quote.inverse.price,old.quote.inverse.price);
 assert.equal(JSON.stringify(ledger),ledgerBefore);
 assert.equal(snapshot(ledger,x.quote,{now:jan,instrument:'long'}).units,1000);
 assert.equal(snapshot(ledger,x.quote,{now:jan,instrument:'inverse'}).units,500);
 near(snapshot(ledger,x.quote,{now:jan,instrument:'long'}).portfolio.unrealized,0);
 near(snapshot(ledger,x.quote,{now:jan,instrument:'inverse'}).portfolio.unrealized,0);
 assert.deepEqual(raw.includedRegions,['AP','US']);validateRegionState(regions);
 const later=r('AP',50,jan+1000,159),raw2=composeRegionalFair(regions,{AP:later},{now:jan+1000,legacyFundamental:x.quote.market.fundamental,legacySeason:159,seasonHint:159});
 const y=projectMarket(ledger,raw2,x.quote,x.state,{now:jan+1000,model:'v22'});
 assert.ok(y.quote.market.price>x.quote.market.price);assert.ok(y.quote.inverse.price<x.quote.inverse.price);assert.equal(JSON.stringify(ledger),ledgerBefore);
});
test('server return at new season neutral; missing primary cannot create fabricated rank',()=>{
 const {regions,old}=setup();assert.equal(composeRegionalFair(regions,{}, {now:jan,legacyFundamental:160,legacySeason:158,seasonHint:159}),null);
 let a=composeRegionalFair(regions,{AP:r('AP',20,jan,159)},{now:jan,legacyFundamental:160,legacySeason:158,seasonHint:159});
 let b=composeRegionalFair(regions,{AP:r('AP',20,jan+1000,159),US:r('US',1,jan+1000,159)},{now:jan+1000,seasonHint:159});
 near(a.fundamentalPrice,b.fundamentalPrice);
});

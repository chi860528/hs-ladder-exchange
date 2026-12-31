import assert from 'node:assert/strict';
import {newLedger,quoteForInstrument} from './ledger.mjs';
import {newInverse} from './inverse.mjs';
import {projectMarket,completeClaim,executeSwitch} from './execution.mjs';
import {planSwitch,activeLots} from './positions.mjs';
import {directionalFlowV29} from './flow-v29.mjs';
const t=Date.parse('2027-01-01T02:01:00+08:00'),raw={region:'GLOBAL',player:'Nagitololz',rank:20,season:159,observedAt:t,isFallback:false,fundamentalPrice:100,primaryRegion:'AP',includedRegions:['AP']};
const l=newLedger();let a=projectMarket(l,raw,null,newInverse(),{now:t,model:'v29'});
function add(uid,id,instrument,n){l.events['r:'+id]={uid,alias:'test',instrument,units:n,state:'awaiting_quote',reference:null,fulfilledAt:t,seenAt:t};const r=completeClaim(l,'r:'+id,a.quote,a.state,t+1000,'v29');assert(r);return r;}
const before=a.quote.market.price;a=add('1','r-inv','inverse',1000);assert.equal(a.quote.market.price,before);assert.equal(a.quote.inverse.price,100);assert.equal(directionalFlowV29(l,t+1000).buyInverse,1000);
a=add('2','r-long','long',1000);assert.ok(a.quote.market.price>before);
const after=a.quote.market.price,afterInv=a.quote.inverse.price;a=add('3','r-inv-2','inverse',1000);assert.equal(a.quote.market.price,after);assert.equal(a.quote.inverse.price,afterInv);
const snapshot=JSON.stringify(l),migration=projectMarket(l,raw,a.quote,a.state,{now:t+1000,model:'v29'});assert.equal(JSON.stringify(l),snapshot);assert.equal(migration.quote.market.price,after);
const now=t+1000,sw=planSwitch(l,{id:'s:'+'x'.repeat(18),uid:'2',from:'long',quantity:100,reference:quoteForInstrument(a.quote,'inverse',now),sourceQuote:quoteForInstrument(a.quote,'long',now),at:now});a=executeSwitch(l,sw,a.quote,a.state,now,'v29');assert.ok(a.quote.market.price<after);assert.equal(directionalFlowV29(l,now).switchNet,-100);assert.equal(activeLots(l).reduce((s,b)=>s+b.units,0),3000);
console.log('PASS V29: derivative claims no underlying or inverse repricing; direct long purchase affects price; transfer common-stock exit one leg; original holdings preserved.');

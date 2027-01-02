import assert from 'node:assert/strict';
import {productSupportRewards,newProductSupportLedger,recordSupport,supportSummary,validateSupportLedger,supportIds} from './support-ledger.mjs';
import {selectedRewards,eventData,subscriptionKey,kinds} from './twitch-events.mjs';
import {sharesForTitle} from './twitch-rewards.mjs';
const ids=['a','b','c'].map(x=>x.repeat(36)),titles=['人氣聲援皓賢股','人氣聲援皓賢正2','人氣聲援皓賢反1'],rewards=ids.map((id,i)=>({id,title:titles[i],is_enabled:true,is_user_input_required:false,should_redemptions_skip_request_queue:false}));
const map=productSupportRewards(rewards),t=Date.parse('2027-01-01T01:00:00+08:00');assert.deepEqual(Object.values(map),ids);assert.equal(sharesForTitle('認購皓賢股(50股)'),50);assert.equal(sharesForTitle('認購皓賢反1(1000股)'),1000);assert.throws(()=>productSupportRewards([...rewards,rewards[0]]));
let l=newProductSupportLedger('1',map,t);const event=(id,reward,time=t+1000,redeemed=time,uid='2')=>({redemptionId:id,reward:{id:reward},user:{id:uid},broadcaster:{id:'1'},status:'FULFILLED',redeemedEventAt:redeemed,fulfilledEventAt:time});
let r=recordSupport(l,event('historic',ids[0],t+1000,t-1000),t+1000);assert.equal(r.result,'outside');l=r.ledger;
for(let i=0;i<3;i++){r=recordSupport(l,event('fresh'+i,ids[i]),t+1000);assert.equal(r.result,'counted');l=r.ledger}
r=recordSupport(l,event('repeat',ids[0],t+2000),t+2000);assert.equal(r.result,'repeat');l=r.ledger;validateSupportLedger(l);const stats=supportSummary(l,t+2000);assert.equal(stats.symbols.NAGI.up,1);assert.equal(stats.symbols.NAGIL.up,1);assert.equal(stats.symbols.NAGIR.up,1);assert.equal(stats.symbols.NAGIL.adjustment,stats.symbols.NAGI.adjustment);assert.equal(stats.symbols.NAGIR.adjustment,stats.symbols.NAGI.adjustment);assert.ok(stats.symbols.NAGI.adjustment>0);
const config={broadcasterId:'1',rewardUnits:{},supportRewardIds:supportIds(l)};assert.deepEqual(selectedRewards(config),ids);
const kind=kinds[0],s={id:'sub',type:kind,version:'1',status:'enabled',condition:{reward_id:ids[0],broadcaster_user_id:'1'}},e={id:'evt',broadcaster_user_id:'1',broadcaster_user_login:'linheng0310',reward:{id:ids[0]},status:'fulfilled',user_id:'2',redeemed_at:new Date(t+3000).toISOString()};const m={metadata:{message_type:'notification',subscription_type:kind,message_timestamp:new Date(t+3000).toISOString()},payload:{subscription:s,event:e}};assert.equal(eventData(m,config,new Map([[subscriptionKey(config,kind,ids[0]),'sub']])).reward.id,ids[0]);
// Exact ID must survive pending -> fulfilled with same account and product.
let pending=newProductSupportLedger('1',map,t);const request=event('pending-1',ids[0],t+1000,t+500,'7');
let pr=recordSupport(pending,{...request,status:'UNFULFILLED'},t+1000);assert.equal(pr.result,'preview');pending=pr.ledger;
assert.equal(recordSupport(pending,{...request,status:'UNFULFILLED'},t+1001).result,'duplicate');
for(const mismatched of [{...request,user:{id:'8'}},{...request,reward:{id:ids[1]}},{...request,redeemedEventAt:t+501}]){
 for(const status of ['UNFULFILLED','FULFILLED','CANCELED']){pr=recordSupport(pending,{...mismatched,status},t+2000);assert.equal(pr.result,'conflict');assert.equal(pr.ledger,pending)}
}
pr=recordSupport(pending,request,t+2000);assert.equal(pr.result,'counted');const confirmed=pr.ledger;
assert.equal(recordSupport(confirmed,request,t+2001).result,'duplicate');assert.equal(recordSupport(confirmed,{...request,reward:{id:ids[1]}},t+2001).result,'conflict');
assert.equal(supportSummary(confirmed,t+2001).symbols.NAGI.up,1);assert.equal(supportSummary(confirmed,t+2001).symbols.NAGIL.up,0);
const canceled=recordSupport(pending,{...request,status:'CANCELED'},t+2000).ledger;
assert.equal(recordSupport(canceled,request,t+2001).result,'conflict');assert.equal(recordSupport(canceled,{...request,status:'CANCELED'},t+2001).result,'duplicate');assert.equal(supportSummary(canceled,t+2001).symbols.NAGI.up,0);
// Existing archives before the guard did not record rewardId in previews.
const legacyPreview=structuredClone(pending);delete legacyPreview.previews['r:pending-1'].rewardId;validateSupportLedger(legacyPreview);
assert.equal(recordSupport(legacyPreview,request,t+2000).result,'counted');assert.equal(recordSupport(legacyPreview,{...request,reward:{id:ids[1]}},t+2000).result,'conflict');
console.log('PASS product-per-reward, 50/1000 legacy titles, original redemption before cutover excluded, single product cooldown, equal direct premiums on equal votes');
const sixTitles=['人氣聲援皓賢股','人氣聲援皓賢正2','人氣聲援皓賢反1','人氣聲援賊克股','人氣聲援薛喜股','人氣聲援台灣Top10'],sixIds=['a','b','c','d','e','f'].map(x=>x.repeat(36));
const six=productSupportRewards(sixTitles.map((title,i)=>({title,id:sixIds[i],is_enabled:true,is_user_input_required:false,should_redemptions_skip_request_queue:false})));
assert.equal(Object.keys(six).length,6);
const {extendProductSupport}=await import('./support-ledger.mjs');
let migrated=extendProductSupport(confirmed,six,t+3000);
assert.deepEqual(migrated.events,confirmed.events);assert.equal(supportIds(migrated).length,6);
for(const [i,key] of ['JS5','SHAXY','TW10'].entries()){const r=recordSupport(migrated,event('extra'+i,sixIds[i+3],t+4000,t+3500,'7'),t+4000);assert.equal(r.result,'counted');migrated=r.ledger;assert.ok(supportSummary(migrated,t+4000).symbols[key].adjustment>0)}
assert.equal(supportSummary(migrated,t+4000).symbols.NAGI.up,1);
assert.equal(recordSupport(migrated,event('oldnew',sixIds[3],t+4500,t+2000,'9'),t+4500).result,'outside');
console.log('PASS all six exact 1500-point rewards map independently, additive migration preserves old votes, no retroactive count');

// V33.0.1: the ID mismatch must neither rebind a reward nor silence its neighbours.
const {matchProductSupport,supportRewardDiagnostics,setSupportListening,pendingSupportPreviews}=await import('./support-ledger.mjs');
const changed={...six,JS5:'0'.repeat(36)};
const safe=matchProductSupport(migrated,changed,t+8000);
assert.equal(safe.ledger,migrated);
assert.deepEqual(safe.ids,Object.values(six).filter(id=>id!==six.JS5));
assert(!safe.ids.includes(changed.JS5));
assert.deepEqual(matchProductSupport(migrated,six).ids,sixIds);
const mismatchAndAdd=matchProductSupport(confirmed,{...six,NAGI:'0'.repeat(36)},t+9000);
assert.equal(mismatchAndAdd.ledger.rewardMap.NAGI,six.NAGI);
assert.equal(mismatchAndAdd.ledger.rewardMap.TW10,six.TW10);
assert.equal(mismatchAndAdd.ledger.events,confirmed.events);
const productRewards=sixTitles.map((title,i)=>({title,id:sixIds[i],cost:1500,is_enabled:true,is_user_input_required:false}));
assert.deepEqual(productSupportRewards(productRewards),six);
assert.match(supportRewardDiagnostics(productRewards).TW10,/1,500/);
const changedCost=supportRewardDiagnostics([{...productRewards[0],cost:1,is_paused:true,is_in_stock:false}]).NAGI;
assert.match(changedCost,/點數異動/);assert.match(changedCost,/已暫停/);assert.match(changedCost,/庫存/);
const open=recordSupport(migrated,{...event('paused',six.TW10,t+9000,t+9000,'30'),status:'UNFULFILLED'},t+9000);
const paused=setSupportListening(open.ledger,false,t+10000),resumed=setSupportListening(paused,true,t+11000);
assert.match(pendingSupportPreviews(resumed,t+12000).find(x=>x.id==='r:paused').status,/不計票/);
assert.equal(recordSupport(resumed,event('paused',six.TW10,t+12000,t+9000,'30'),t+12000).result,'outside');
const partial=supportSummary({...resumed,monitoring:['TW10']},t+12000);
assert.deepEqual(partial.monitoring,['TW10']);assert.equal(partial.configured.length,6);
assert.equal(partial.symbols.TW10.expiresAt,t+4000+86400000);
assert.deepEqual(supportSummary(paused,t+12000).monitoring,[]);
console.log('PASS V33.0.1 selected original IDs, cost and pause warnings, pending cutover, independent monitoring and expiry');

// A positive vote always supports the named product. The tracker, multiplier
// and the other products play no part in the desktop's anonymous premium.
for(const code of ['NAGIL','NAGIR']){
 const at=t+60_000;
 let current=newProductSupportLedger('1',six,t);
 const requests=['7','8'].map(uid=>event('test-'+code+uid,six[code],at,at-1_000,uid));
 for(const request of requests){
  current=recordSupport(current,{...request,status:'UNFULFILLED'},at-500).ledger;
 }
 assert.equal(pendingSupportPreviews(current,at).length,2);
 assert.equal(supportSummary(current,at).symbols[code].adjustment,0);
 for(const [i,request] of requests.entries()){
  const accepted=recordSupport(current,request,at);
  assert.equal(accepted.result,'counted');
  current=accepted.ledger;
  assert.equal(recordSupport(current,request,at).result,'duplicate');
  const snapshot=supportSummary(current,at).symbols;
  assert.equal(snapshot[code].adjustment,.02*((i+1)/(i+3)));
  for(const other of Object.keys(six).filter(k=>k!==code)){
   assert.equal(snapshot[other].adjustment,0);
  }
 }
 assert.equal(pendingSupportPreviews(current,at).length,0);
 assert.equal(recordSupport(current,event('cooldown',six[code],at+1,at+1,'8'),at+1).result,'repeat');
 assert.equal(supportSummary(current,at+43_200_000).symbols[code].adjustment,.02*(1/3));
 assert.equal(supportSummary(current,at+86_400_000).symbols[code].adjustment,0);
}
console.log('PASS two-viewer NAGIL and NAGIR requests: pending zero, fulfilled +1%, isolated, no duplicates, 24-hour decay');

import assert from 'node:assert/strict';
import {productSupportRewards,newProductSupportLedger,recordSupport,supportSummary,validateSupportLedger,supportIds} from './support-ledger.mjs';
import {selectedRewards,eventData,subscriptionKey,kinds} from './twitch-events.mjs';
import {sharesForTitle} from './twitch-rewards.mjs';
const ids=['a','b','c'].map(x=>x.repeat(36)),titles=['人氣聲援皓賢股','人氣聲援皓賢正2','人氣聲援皓賢反1'],rewards=ids.map((id,i)=>({id,title:titles[i],is_enabled:true,is_user_input_required:false,should_redemptions_skip_request_queue:false}));
const map=productSupportRewards(rewards),t=Date.parse('2027-01-01T01:00:00+08:00');assert.deepEqual(Object.values(map),ids);assert.equal(sharesForTitle('認購皓賢股(50股)'),50);assert.equal(sharesForTitle('認購皓賢反1(1000股)'),1000);assert.throws(()=>productSupportRewards([...rewards,rewards[0]]));
let l=newProductSupportLedger('1',map,t);const event=(id,reward,time=t+1000,redeemed=time,uid='2')=>({redemptionId:id,reward:{id:reward},user:{id:uid},broadcaster:{id:'1'},status:'FULFILLED',redeemedEventAt:redeemed,fulfilledEventAt:time});
let r=recordSupport(l,event('historic',ids[0],t+1000,t-1000),t+1000);assert.equal(r.result,'outside');l=r.ledger;
for(let i=0;i<3;i++){r=recordSupport(l,event('fresh'+i,ids[i]),t+1000);assert.equal(r.result,'counted');l=r.ledger}
r=recordSupport(l,event('repeat',ids[0],t+2000),t+2000);assert.equal(r.result,'repeat');l=r.ledger;validateSupportLedger(l);const stats=supportSummary(l,t+2000);assert.equal(stats.symbols.NAGI.up,1);assert.equal(stats.symbols.NAGIL.up,1);assert.equal(stats.symbols.NAGIR.up,1);assert.equal(stats.symbols.NAGIL.adjustment,0);assert.equal(stats.symbols.NAGIR.adjustment,0);assert.ok(stats.symbols.NAGI.adjustment>0);
const config={broadcasterId:'1',rewardUnits:{},supportRewardIds:supportIds(l)};assert.deepEqual(selectedRewards(config),ids);
const kind=kinds[0],s={id:'sub',type:kind,version:'1',status:'enabled',condition:{reward_id:ids[0],broadcaster_user_id:'1'}},e={id:'evt',broadcaster_user_id:'1',broadcaster_user_login:'linheng0310',reward:{id:ids[0]},status:'fulfilled',user_id:'2',redeemed_at:new Date(t+3000).toISOString()};const m={metadata:{message_type:'notification',subscription_type:kind,message_timestamp:new Date(t+3000).toISOString()},payload:{subscription:s,event:e}};assert.equal(eventData(m,config,new Map([[subscriptionKey(config,kind,ids[0]),'sub']])).reward.id,ids[0]);
console.log('PASS product-per-reward, 50/1000 legacy titles, original redemption before cutover excluded, single product cooldown, no derivative price influence');

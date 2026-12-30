import assert from "node:assert/strict";
import {sharesForTitle,selectedRewardUnits,mergeLegacy} from "./twitch-rewards.mjs";
import {kinds,subscriptionKey,eventData} from "./twitch-events.mjs";
import {createSocketManager} from "./twitch-socket.mjs";
import {newLedger,ingest,snapshot,price} from "./ledger.mjs";
const ids=["a","b","c"].map(s=>s.repeat(36));
const rewards=ids.map((id,i)=>({id,title:["認購皓賢股(10股)","認購皓賢股(100股)","認購皓賢股(1張)"][i],is_enabled:true}));
const units=selectedRewardUnits(rewards,ids);assert.deepEqual(Object.values(units),[10,100,1000]);assert.equal(sharesForTitle("認購皓賢股（1張）"),1000);assert.throws(()=>selectedRewardUnits(rewards,[ids[0],ids[0]]));assert.throws(()=>selectedRewardUnits(rewards,["wrong"]));assert.equal(sharesForTitle("無關獎勵"),0);
const c={broadcasterId:"123",rewardUnits:units,showNames:false},l=newLedger(),now=Date.now();
let q={region:"AP",player:"Nagitololz",season:158,rank:26,observedAt:now,isFallback:false},sockets=[],submissions=[],seen=new Map(),timers=new Set();
function mock(url){const x={url,close(){this.onclose?.()},async msg(m){await this.onmessage({data:JSON.stringify(m)})}};sockets.push(x);return x}
const manager=createSocketManager({open:mock,subscribe:async req=>{submissions.push(req);const id="s"+submissions.length;seen.set(subscriptionKey(c,req.type,req.condition.reward_id),id);return {...req,id,status:"enabled"}},onEvent:d=>ingest(l,d,c,q,now),onStatus:()=>{},onGap:()=>{},config:()=>c,setTimer:(fn,ms)=>{const t={fn,ms};timers.add(t);return t},clearTimer:t=>timers.delete(t)});
manager.start();await sockets[0].msg({metadata:{message_type:"session_welcome"},payload:{session:{id:"s",keepalive_timeout_seconds:15}}});assert.equal(submissions.length,6);assert.equal(new Set(submissions.map(s=>s.condition.reward_id)).size,3);
function msg(id,user,reward,status,kind=kinds[0]){return {metadata:{message_type:"notification",subscription_type:kind},payload:{subscription:{id:seen.get(subscriptionKey(c,kind,reward)),version:"1",status:"enabled",type:kind,condition:{broadcaster_user_id:"123",reward_id:reward}},event:{id,broadcaster_user_id:"123",broadcaster_user_login:"linheng0310",user_id:user,reward:{id:reward},status,redeemed_at:new Date(now).toISOString()}}}}
await sockets[0].msg(msg("one","1",ids[0],"fulfilled"));q={...q,rank:21};
await sockets[0].msg(msg("two","1",ids[1],"unfulfilled"));assert.equal(snapshot(l,q).units,10);
await sockets[0].msg(msg("two","1",ids[1],"fulfilled",kinds[1]));await sockets[0].msg(msg("two","1",ids[1],"fulfilled",kinds[1]));
await sockets[0].msg(msg("three","2",ids[2],"fulfilled"));await sockets[0].msg(msg("cancel","3",ids[2],"unfulfilled"));await sockets[0].msg(msg("cancel","3",ids[2],"canceled",kinds[1]));
await sockets[0].msg(msg("unknown","4","unknown","fulfilled"));
const m=msg("wrong","4",ids[0],"fulfilled");m.payload.event.reward.id=ids[1];await sockets[0].msg(m);
const s=snapshot(l,q);assert.equal(s.holders,2);assert.equal(s.units,1110);assert.equal(s.completedRedemptions,3);assert.equal(s.pending,0);assert.equal(s.quote.price,price(21));
const a=s.positions.find(x=>x.units===110);assert(Math.abs(a.avg-(10*price(26)+100*price(21))/110)<1e-8);assert.equal(s.positions.find(x=>x.units===1000).change,0);manager.stop();
const target={...newLedger(),broadcasterId:"123"},old={...newLedger(),broadcasterId:"123",rewardId:ids[0]};
ingest(old,{redemptionId:"old",broadcaster:{id:"123"},user:{id:"10"},reward:{id:ids[0]},status:"FULFILLED"},{broadcasterId:"123",rewardId:ids[0]},q,now);
mergeLegacy(target,old,ids[0],10);mergeLegacy(target,old,ids[0],10);assert.equal(snapshot(target,q).units,10);assert.equal(snapshot(target,q).holders,1);
console.log("PASS: six subscriptions / 10, 100, 1,000 shares / 2 unique holders / 1,110 shares / 3 completed redemptions / weighted reference / duplicate, refund, unrelated rewards / isolated legacy migration");

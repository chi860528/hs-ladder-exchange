import assert from 'node:assert/strict';
import test from 'node:test';
import {createSocketManager} from './twitch-socket.mjs';
import {kinds,subscriptionKey} from './twitch-events.mjs';
import {newProductSupportLedger,recordSupport} from './support-ledger.mjs';
const products=['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'];
const map=Object.fromEntries(products.map((s,i)=>[s,String(i+1).repeat(36)]));
const cfg={broadcasterId:'123',rewardUnits:{},supportRewardIds:Object.values(map)};
const welcome=id=>({metadata:{message_type:'session_welcome'},payload:{session:{id,keepalive_timeout_seconds:15}}});
const url='wss://eventsub.wss.twitch.tv/ws?reconnect=1';
const reconnect={metadata:{message_type:'session_reconnect'},payload:{session:{reconnect_url:url}}};
async function fixture(t){
 const at=Date.now(),sockets=[],gaps=[],timers=new Set(),seen=new Map();
 let ledger=newProductSupportLedger('123',map,at-1000),n=0,failOpen=false,healthy=true;
 const manager=createSocketManager({
  open(url){if(failOpen){failOpen=false;throw Error('replacement failed')};const s={url,closed:false,async message(m){await this.onmessage({data:JSON.stringify(m)})},close(){if(!this.closed){this.closed=true;this.onclose?.()}}};sockets.push(s);return s},
  subscribe:async req=>{const id='s'+(++n);seen.set(subscriptionKey(cfg,req.type,req.condition.reward_id),id);return {...req,id,status:'enabled'}},
  onEvent:d=>{ledger=recordSupport(ledger,d,Date.now()).ledger},onStatus:()=>{},onGap:g=>gaps.push(g),config:()=>cfg,canRetry:()=>healthy,
  setTimer:(fn,ms)=>{const t={fn,ms};timers.add(t);return t},clearTimer:t=>timers.delete(t)
 });
 t.after(()=>manager.stop());
 const event=(symbol,state,kind)=>({metadata:{message_type:'notification',subscription_type:kind,message_timestamp:new Date(at).toISOString()},payload:{subscription:{id:seen.get(subscriptionKey(cfg,kind,map[symbol])),version:'1',type:kind,status:'enabled',condition:{broadcaster_user_id:'123',reward_id:map[symbol]}},event:{id:'test-'+symbol,broadcaster_user_id:'123',broadcaster_user_login:'linheng0310',user_id:'99',status:state,reward:{id:map[symbol]},redeemed_at:new Date(at).toISOString()}}});
 manager.start();const old=sockets[0];await old.message(welcome('first'));assert.equal(n,12);
 for(const symbol of products)await old.message(event(symbol,'unfulfilled',kinds[0]));
 return {manager,old,sockets,gaps,timers,event,fail(){failOpen=true},count:()=>Object.values(ledger.events).filter(e=>e.state==='counted').length,subCount:()=>n,unhealthy(){healthy=false}};
}
for(const failure of ['open','error','close','timeout']){
 test('candidate '+failure+' preserves six subscriptions and fulfills exactly once',async t=>{
  const f=await fixture(t),{manager,old,sockets,gaps,timers,event}=f;
  if(failure==='open')f.fail();
  await old.message(reconnect);
  const candidate=sockets[1];
  if(failure==='error')candidate.onerror();
  if(failure==='close')candidate.close();
  if(failure==='timeout') [...timers].find(x=>x.ms===12000).fn();
  assert.equal(old.closed,false);assert.equal(gaps.length,0);assert.equal(manager.evidence().add.length,6);
  for(const symbol of products){await old.message(event(symbol,'fulfilled',kinds[1]));await old.message(event(symbol,'fulfilled',kinds[1]))}
  assert.equal(f.count(),6);
  const retry=[...timers].find(x=>x.ms===1000);assert.ok(retry);retry.fn();
  const replacement=sockets.at(-1);assert.notEqual(replacement,old);assert.equal(replacement.url,url);
  await replacement.message(welcome('second'));assert.ok(old.closed);assert.equal(gaps.length,0);
  assert.equal(f.subCount(),12);assert.equal(manager.evidence().update.length,6);
  for(const symbol of products)await replacement.message(event(symbol,'fulfilled',kinds[1]));
  assert.equal(f.count(),6);
 });
}
test('actual active loss flags a gap; stale handoff callback cannot reconnect after stop',async t=>{
 const f=await fixture(t);await f.old.message(reconnect);f.sockets[1].onerror();
 const retry=[...f.timers].find(x=>x.ms===1000);
 f.old.close();assert.equal(f.gaps.length,1);assert.equal(f.manager.evidence().add.length,0);
 f.manager.stop();const count=f.sockets.length;retry.fn();assert.equal(f.sockets.length,count);
});
test('storage health suppresses a pending candidate retry',async t=>{
 const f=await fixture(t);await f.old.message(reconnect);f.sockets[1].onerror();
 const retry=[...f.timers].find(x=>x.ms===1000);const count=f.sockets.length;
 f.unhealthy();retry.fn();assert.equal(f.sockets.length,count);assert.ok(f.old.closed);
});

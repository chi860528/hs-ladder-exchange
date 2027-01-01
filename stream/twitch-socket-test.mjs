import assert from "node:assert/strict";
import {createSocketManager} from "./twitch-socket.mjs";
import {kinds} from "./twitch-events.mjs";
import {newLedger,ingest,snapshot} from "./ledger.mjs";
const c={broadcasterId:"123",rewardId:"a".repeat(36),showNames:false};
const l=newLedger(),q={region:"AP",player:"Nagitololz",season:158,rank:26,observedAt:Date.now(),isFallback:false};
let sockets=[],statuses=[],gaps=[],timers=new Set(),submissions=0;
function mock(url){const s={url,closed:false,async message(m){await this.onmessage({data:JSON.stringify(m)})},close(){if(!this.closed){this.closed=true;this.onclose?.()}}};sockets.push(s);return s}
const timersAdd=(fn,ms)=>{const t={fn,ms};timers.add(t);return t};
const manager=createSocketManager({open:mock,subscribe:async req=>{submissions++;return {...req,id:"s"+kinds.indexOf(req.type),status:"enabled"}},onEvent:data=>ingest(l,data,c,q),onStatus:s=>statuses.push(s),onGap:s=>gaps.push(s),config:()=>c,setTimer:timersAdd,clearTimer:t=>timers.delete(t)});
const welcome=id=>({metadata:{message_type:"session_welcome"},payload:{session:{id,keepalive_timeout_seconds:15}}});
const reconnect={metadata:{message_type:"session_reconnect"},payload:{session:{reconnect_url:"wss://eventsub.wss.twitch.tv/ws?reconnect=1"}}};
const msg=(id,user)=>({metadata:{message_type:"notification",subscription_type:kinds[0]},payload:{subscription:{id:"s0",version:"1",type:kinds[0],status:"enabled",condition:{broadcaster_user_id:c.broadcasterId,reward_id:c.rewardId}},event:{id,broadcaster_user_id:c.broadcasterId,broadcaster_user_login:"linheng0310",user_id:user,status:"fulfilled",reward:{id:c.rewardId},redeemed_at:new Date().toISOString()}}});
manager.start();const old=sockets[0];await old.message(welcome("first"));await old.message(msg("before","1"));
await old.message(reconnect);assert.equal(sockets.length,2);assert(!old.closed);await old.message(msg("during","2"));
const next=sockets[1];await next.message(welcome("second"));assert(old.closed);assert.equal(submissions,2);assert.equal(gaps.length,0);await next.message(msg("during","2"));await next.message(msg("after","3"));
let s=snapshot(l,q);assert.equal(s.holders,3);assert.equal(s.units,3);
next.close();assert.equal(gaps.length,1);assert([...timers].some(t=>t.ms===7000));assert.match(statuses.at(-1),/漏接/);
const t=[...timers].find(t=>t.ms===7000);timers.delete(t);t.fn();await sockets[2].message(welcome("third"));assert.equal(submissions,4);assert.match(statuses.at(-1),/曾斷線/);manager.stop();assert.equal(timers.size,0);
// The host may enter a failed storage state after a reconnect is queued.
let enabled=true;
const guarded=createSocketManager({
 open:mock,config:()=>c,canRetry:()=>enabled,setTimer:timersAdd,clearTimer:t=>timers.delete(t),
 subscribe:async req=>({...req,id:"s"+kinds.indexOf(req.type),status:"enabled"}),
 onStatus:()=>{},onGap:()=>{},onEvent:()=>assert.fail("event after stop")
});
function queuedRetry(){
 guarded.start();sockets.at(-1).onerror();
 const retry=[...timers].find(t=>t.ms===7000);
 assert(retry);return retry.fn;
}
const unhealthy=queuedRetry(),before=sockets.length;
enabled=false;unhealthy();
assert.equal(sockets.length,before);assert.equal(timers.size,0);
guarded.start();assert.equal(sockets.length,before);
enabled=true;
const disabled=queuedRetry();
guarded.stop();disabled();
assert.equal(sockets.length,before+1);assert.equal(timers.size,0);
const obsolete=queuedRetry();
guarded.start();const live=sockets.at(-1);
obsolete();assert(!live.closed);assert.equal(sockets.at(-1),live);
await live.message(welcome("healthy"));await live.message(reconnect);
const candidate=sockets.at(-1);assert.notEqual(candidate,live);
enabled=false;
await candidate.message(welcome("unhealthy"));
assert(live.closed&&candidate.closed);assert.equal(timers.size,0);
enabled=true;guarded.start();const previous=sockets.at(-1);
await previous.message(welcome("restored"));
enabled=false;await previous.message(reconnect);
assert.equal(sockets.at(-1),previous);assert(previous.closed);assert.equal(timers.size,0);
guarded.stop();
console.log("PASS: queued retries and handoff respect stop/restart and storage health");
console.log("PASS: old socket remains active during Twitch handoff; event before/during/after, duplicate across sockets, genuine outage flagged and fresh subscription");

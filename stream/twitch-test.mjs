import assert from "node:assert/strict";
import {scope,kinds,validAccount,subscription,eventData,reconnectURL} from "./twitch-events.mjs";
import {newLedger,ingest,snapshot} from "./ledger.mjs";
let c={broadcasterId:"123",rewardId:"a".repeat(36),showNames:false},ids=new Map(kinds.map((k,i)=>[k,"sub-"+i]));
const a={client_id:"test-client",login:"linheng0310",user_id:"123",scopes:[scope],expires_in:120};
assert(validAccount(a,"test-client"));assert(!validAccount({...a,login:"wrong"},"test-client"));assert(!validAccount({...a,scopes:[]},"test-client"));
assert.equal(subscription(kinds[0],"123",c.rewardId,"s").condition.reward_id,c.rewardId);
assert(reconnectURL("wss://eventsub.wss.twitch.tv/ws?reconnect=1"));assert.equal(reconnectURL("wss://evil.test/"),null);assert.equal(reconnectURL("wss://eventsub.wss.twitch.tv.evil.test/"),null);
const msg=(id,user,status,kind=kinds[0])=>({metadata:{message_type:"notification",subscription_type:kind},payload:{subscription:{id:ids.get(kind),version:"1",type:kind,status:"enabled",condition:{broadcaster_user_id:c.broadcasterId,reward_id:c.rewardId}},event:{id,broadcaster_user_id:c.broadcasterId,broadcaster_user_login:"linheng0310",user_id:user,user_name:"private",status,reward:{id:c.rewardId},redeemed_at:new Date().toISOString()}}});
let l=newLedger(),q={region:"AP",player:"Nagitololz",season:158,rank:26,observedAt:Date.now(),isFallback:false};
function accept(m){const d=eventData(m,c,ids);if(d)ingest(l,d,c,q)}
accept(msg("one","10","unfulfilled"));assert.equal(snapshot(l,q).holders,0);
accept(msg("one","10","fulfilled",kinds[1]));accept(msg("one","10","fulfilled",kinds[1]));accept(msg("two","10","fulfilled"));accept(msg("three","20","fulfilled"));accept(msg("four","30","unfulfilled"));accept(msg("four","30","canceled",kinds[1]));
let bad=msg("five","30","fulfilled");bad.payload.event.reward.id="other";accept(bad);bad=msg("six","30","fulfilled");bad.payload.subscription.id="unknown";accept(bad);
const s=snapshot(l,q);assert.equal(s.holders,2);assert.equal(s.units,3);assert.equal(s.pending,0);assert(!JSON.stringify(s).includes("private"));
console.log("Twitch official schema / auth / distinct holder / status / duplicate tests passed (synthetic only)");

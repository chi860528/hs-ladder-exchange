import assert from "node:assert/strict";
import {createHash,createDecipheriv} from "node:crypto";
import {Script} from "node:vm";
import {newLedger,quoteForInstrument} from "./ledger.mjs";
import {planSwitch} from "./positions.mjs";
import {buildAdminViewModel,adminRows,renderAdmin} from "./twitch-admin.mjs";
import {renderAdminPage} from "./views/admin-page.mjs";
import {holderRows} from "./account-projection.mjs";
import {fetchTwitchUsers} from "./twitch-users.mjs";
import {buildHolderPayload,holderFeed} from "./holder-feed.mjs";
import {holderCode,lookupHash,twitchKey} from "./holder-crypto.mjs";
const now=Date.parse("2027-01-01T12:00:00+08:00");
const q={region:"AP",player:"Nagitololz",rank:19,season:159,observedAt:now,isFallback:false,market:{price:110},inverse:{price:90,seriesId:"159:new",season:159,observedAt:now}};
const l=newLedger();
for(const [key,uid,units,state] of [["a","10",100,"granted"],["b","10",40,"pending"],["c","20",50,"granted"],["d","30",90,"pending"]])
 l.events["r:"+key]={uid,alias:"PrivateUser"+uid,state,instrument:"long",units,reference:quoteForInstrument(q,"long",now),fulfilledAt:now-100,seenAt:now-100};
const sw=planSwitch(l,{id:"s:0123456789abcdef",uid:"10",from:"long",quantity:20,reference:quoteForInstrument(q,"inverse",now),sourceQuote:quoteForInstrument(q,"long",now),at:now});
l.switches=[sw];
const snapshot=structuredClone(l),model=buildAdminViewModel(l,q,now),rows=adminRows(l,q,now);
assert.deepEqual(model.rows,rows);
assert.deepEqual([model.summary.holders,model.summary.granted,model.summary.longShares,model.summary.inverseShares,model.summary.pendingShares],[2,150,130,20,130]);
assert.equal(rows[0].switchableInverse,0,"cooldown must use the same supplied time as valuation");
assert.equal(rows[0].switchedToday,true);
assert.deepEqual(l,snapshot,"projection must never mutate ledger");
const holder=holderRows(l,q,now);
assert.deepEqual(holder.map(a=>a.uid),["10","20"]);
for(const a of holder){
 const admin=rows.find(r=>r.uid===a.uid);
 assert.deepEqual(buildHolderPayload(a,q,now),buildHolderPayload(admin,q,now));
 for(const privateKey of ["history","switchHistory","switchableLong","switchableInverse","switchedToday","pendingShares"])assert(!Object.hasOwn(a,privateKey));
 assert(a.positions.every(p=>!Object.hasOwn(p,"lots")));
}
const deterministicOptions=()=>{let n=0;return {now,controlKey:"<unsafe>",requestId:()=>String(++n).padStart(36,"0"),names:new Map([["10",{login:"name<&",display:"<script>unsafe</script>"}]])}};
const html=renderAdmin(l,q,deterministicOptions());
assert.equal(renderAdmin(l,q,deterministicOptions()),html);
const viewOptions=deterministicOptions();delete viewOptions.now;
assert.equal(renderAdminPage(model,viewOptions),html);
assert(html.includes("&lt;unsafe&gt;")&&html.includes("name&lt;&amp;")&&!html.includes("<script>unsafe</script>"));
const ids=[...html.matchAll(/name="requestId" value="([^"]+)"/g)].map(m=>m[1]);assert(ids.length>2&&new Set(ids).size===ids.length);
new Script(html.match(/<script>([\s\S]*)<\/script>/)[1]);
const def=renderAdmin(l,q,{controlKey:"default",now});
assert([...def.matchAll(/name="requestId" value="([^"]+)"/g)].every(m=>/^[a-f0-9]{36}$/.test(m[1])));
const uids=[...Array.from({length:205},(_,i)=>String(i+1)),"1",null,"oops"],batches=[];
const look=await fetchTwitchUsers(uids,async p=>{
 const ids=new URL(p,"https://test.invalid").searchParams.getAll("id");batches.push(ids);
 if(batches.length===2)throw Error("temporary");
 return {data:[...ids.map(id=>({id,login:"viewer"+id,display_name:"display"+id,email:"private"})),{id:"outside",login:"oops"}]};
});
assert.deepEqual(batches.map(b=>b.length),[100,100,5]);
assert.equal(look.unavailable,100);assert.equal(look.names.size,105);assert(!JSON.stringify([...look.names]).includes("private"));
const known=buildHolderPayload(rows[0],q,now);
const dirty=structuredClone(rows[0]);dirty.uid="secretUID";dirty.alias="secretAlias";
dirty.portfolio.alias="secretAlias";dirty.positions[0].lots=[{uid:"secretUID"}];dirty.performance.uid="secretUID";dirty.performance.lifetime.alias="secretAlias";dirty.performance.current.account={uid:"secretUID"};
const clean=buildHolderPayload(dirty,q,now);
assert.deepEqual(clean,known,"nested DTO must only copy known fields");
assert(!JSON.stringify(clean).includes("secret")&&!JSON.stringify(clean).includes("PrivateUser"));
const code=holderCode(Buffer.alloc(32,1),"10"),publicKey="A".repeat(43),clientId="B".repeat(30),secret=Buffer.alloc(32,1),feed=holderFeed(secret,l,q,{publicKey,clientId,now}),r=feed.records.find(x=>x.hash===lookupHash(code));
function open(key,iv,data){
 const b=Buffer.from(data,"base64url"),decipher=createDecipheriv("aes-256-gcm",key,Buffer.from(iv,"base64url"));
 decipher.setAuthTag(b.subarray(-16));return JSON.parse(Buffer.concat([decipher.update(b.subarray(0,-16)),decipher.final()]).toString());
}
assert.deepEqual(open(createHash("sha256").update("encryption:"+code).digest(),r.iv,r.data),known);
assert.deepEqual(open(twitchKey(createHash("sha256").update(publicKey).digest("hex"),"10"),r.twitchIv,r.twitchData),known);
assert(!JSON.stringify(feed).includes("PrivateUser"));
console.log("PASS admin/holder split: deterministic render, scoped Twitch batching, lightweight shared valuation, nested DTO allowlist, unchanged dual encryption protocol");

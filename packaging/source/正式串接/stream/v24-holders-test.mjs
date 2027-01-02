import assert from "node:assert/strict";
import {createHash,createDecipheriv} from "node:crypto";
import {newLedger} from "./ledger.mjs";
import {holderCode,lookupHash,holderFeed,twitchLookup,twitchKey} from "./holder-access.mjs";
import {renderAdmin} from "./twitch-admin.mjs";
const now=Date.now(),q={region:"AP",player:"Nagitololz",rank:19,season:158,observedAt:now,isFallback:false,market:{price:110}},l=newLedger(),key="A".repeat(43),cid="B".repeat(30),secret=Buffer.alloc(32,1);
for(const [uid,units] of [["12345678",100],["87654321",200]])l.events["r:"+uid]={uid,alias:"username"+uid,state:"granted",instrument:"long",units,reference:{rank:19,season:158,price:100,observedAt:now},fulfilledAt:now,seenAt:now};
const h=holderFeed(secret,l,q,{publicKey:key,clientId:cid,now});assert.equal(h.records.length,2);assert.equal(h.clientId,cid);assert(!JSON.stringify(h).includes("username"));assert(!JSON.stringify(h).includes('"uid"'));
const c=holderCode(secret,"12345678"),r=h.records.find(x=>x.hash===lookupHash(c));
function decrypt(k,iv,data){const b=Buffer.from(data,"base64url"),d=createDecipheriv("aes-256-gcm",k,Buffer.from(iv,"base64url"));d.setAuthTag(b.subarray(-16));return JSON.parse(Buffer.concat([d.update(b.subarray(0,-16)),d.final()]).toString())}
const payload=decrypt(createHash("sha256").update("encryption:"+c).digest(),r.iv,r.data);assert.equal(payload.total.units,100);assert.equal(payload.total.marketValue,11000);assert.equal(payload.total.unrealized,1000);
const digest=createHash("sha256").update(key).digest("hex"),uid="12345678";assert.equal(r.twitchHash,twitchLookup(digest,uid));assert.equal(decrypt(twitchKey(digest,uid),r.twitchIv,r.twitchData).total.units,100);assert.throws(()=>decrypt(twitchKey(digest,"87654321"),r.twitchIv,r.twitchData));
const html=renderAdmin(l,q,{lookupCodes:new Map([[uid,c]])});assert(html.includes(c)&&html.includes("個人持股查詢碼"));assert(!holderFeed(secret,l,q).records[0].twitchHash);
console.log("PASS V24 encrypted per-viewer access, deterministic code, OAuth account scoped encryption, no UID, independently verified simulated valuation");

import {buildHolderPayload} from "./holder-feed.mjs";
import {adminRows,holderRows} from "./account-projection.mjs";
import {createPositionReadModel} from "./position-read-model.mjs";
const projection=createPositionReadModel(l),admin=adminRows(l,q,now,projection),view=holderRows(l,q,now,projection);
assert.deepEqual(view.map(a=>a.portfolio),admin.map(a=>a.portfolio));
assert(view.every(a=>!("switchHistory" in a)&&a.positions.every(p=>!("lots" in p))));
assert.throws(()=>holderFeed(secret,structuredClone(l),q,{readModel:projection}),/different ledger/);
const privateField="not-for-publication";
const redacted=buildHolderPayload({
 ...view[0],
 history:Array.from({length:201},(_,i)=>({uid:privateField,state:"granted",instrument:"leveraged",units:2,redeemedEventAt:i,reference:{price:2,debug:privateField}})),
 performance:{version:1,lifetime:{uid:privateField,gain:{nested:privateField}},statements:[{alias:privateField}]},
 leveragedPortfolio:{units:2,uid:privateField},combinedPortfolio:{alias:privateField},
 positions:[{instrument:"leveraged",shares:2,alias:privateField,lots:[{reference:privateField}]}]
},q,now);
assert(!JSON.stringify(redacted).includes(privateField));
assert.equal(redacted.transactions.length,200);assert.equal(redacted.transactionCount,201);
assert.equal(redacted.transactions[0].redeemedAt,200);assert.equal(redacted.transactions.at(-1).redeemedAt,1);
assert.equal(redacted.leveraged.units,2);
console.log("PASS shared projection, scoped history, nested DTO filtering and 200 latest receipts");

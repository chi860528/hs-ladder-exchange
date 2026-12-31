import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {newLedger} from "../../hs-ladder-github/stream/ledger.mjs";
import {holderFeed,holderCode,lookupHash} from "../../hs-ladder-github/stream/holder-access.mjs";
import worker from "../dist/server/index.js";
const now=Date.now(),key="A".repeat(43),cid="B".repeat(30),secret=Buffer.alloc(32,1),l=newLedger(),q={region:"AP",player:"Nagitololz",rank:20,season:158,observedAt:now,isFallback:false,market:{price:110}};
for(const [uid,units] of [["12345678",100],["87654321",200]])l.events["r:"+uid]={uid,alias:"viewer "+uid,state:"granted",instrument:"long",units,reference:{rank:20,season:158,price:100,observedAt:now},fulfilledAt:now,seenAt:now};
let row=null;const env={PUBLISH_KEY_SHA256:createHash("sha256").update(key).digest("hex"),DB:{prepare(sql){return {run:async()=>{},bind(...args){return{run:async()=>{row={synced_at:args[0],payload:args[1]}}}},first:async()=>row}}}};
const req=(path,body,auth)=>worker.fetch(new Request("https://nagi-market-live.bloomycocoa1024.chatgpt.site"+path,body===undefined?{}:{method:"POST",headers:{"content-type":"application/json",...(auth?{authorization:"Bearer "+auth}:{})},body:JSON.stringify(body)}),env);
const data=holderFeed(secret,l,q,{publicKey:key,clientId:cid,now});
assert.equal((await req("/api/publish-holders",data)).status,401);assert.equal((await req("/api/publish-holders",data,key)).status,200);assert(!row.payload.includes('"uid"'));assert(!row.payload.includes("viewer "));
assert.equal((await (await req("/api/holder-config")).json()).clientId,cid);
assert.equal((await req("/api/holder-code",{hash:lookupHash(holderCode(secret,"12345678"))})).status,200);assert.equal((await req("/api/holder-code",{hash:"0".repeat(64)})).status,404);
const original=globalThis.fetch;let uid="12345678",client=cid,valid=true;globalThis.fetch=async(url,opts)=>{assert(url.startsWith("https://id.twitch.tv/"));if(url.endsWith("/token")){assert.equal(opts.body.get("redirect_uri"),"https://nagi-market-live.bloomycocoa1024.chatgpt.site/holders");return Response.json({access_token:"fixture-token"})}return valid?Response.json({client_id:client,user_id:uid,expires_in:3600}):new Response("",{status:401})};
const login=()=>req("/api/holder-login",{code:"fixturecode",verifier:"a".repeat(43)});
try{let res=await login();assert.equal(res.status,200);let j=await res.json();assert.equal(j.holder.total.units,100);assert(!JSON.stringify(j).includes("fixture-token"));uid="87654321";j=await(await login()).json();assert.equal(j.holder.total.units,200);uid="99999999";assert.equal((await login()).status,404);client="C".repeat(30);assert.equal((await login()).status,401);client=cid;valid=false;assert.equal((await login()).status,401)}finally{globalThis.fetch=original}
const page=await(await req("/holders")).text();assert(page.includes("使用 Twitch 登入")&&page.includes("code_challenge_method")&&page.includes("我的持股"));assert((await(await req("/")).text()).includes("我的持股／Twitch 登入"));
console.log("PASS public holder routes: encrypted publisher authentication, hash lookup, PKCE redirect, owner-only OAuth lookup, cross-account denial, no tokens persisted");

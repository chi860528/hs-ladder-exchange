import assert from "node:assert/strict";
import {resolveBrokerNames,localCreditAliases,newCreditAudit,submitCreditGrant,renderCredits} from "./credit-broker-ui.mjs";
const aliases=localCreditAliases("A".repeat(43),{events:{a:{uid:"123",alias:"股東 001"}}},null);
const account=[...aliases.keys()][0],grant={account,grantId:"00000000-0000-0000-0000-000000000001",amountPoints:100,reason:"免費模擬測試",revision:2};
let audit=newCreditAudit(),postCalls=0,lost=true,credited=0;
const options=()=>({grant,aliases,readAudit:()=>audit,saveAudit:x=>audit=x,readAccount:async a=>({account:{account_id:a,revision:2}}),post:async x=>{postCalls++;assert.equal(x.grantId,grant.grantId);if(!credited)credited=100;if(lost)throw Error("lost network");return {ok:true,account:{account_id:account},grant:{grant_id:grant.grantId,amount_cents:10000,reason:grant.reason,prior_revision:grant.revision,resulting_revision:grant.revision+1,prior_balance_cents:100000,resulting_balance_cents:110000}}},authorized:()=>true,now:1});
await assert.rejects(()=>submitCreditGrant(options()),/lost network/);assert(audit.intents[grant.grantId]);assert.equal(Object.keys(audit.done).length,0);
lost=false;await submitCreditGrant(options());assert.equal(credited,100);assert.equal(postCalls,2);assert.equal(audit.done[grant.grantId],1);
await submitCreditGrant(options());assert.equal(postCalls,2);
await assert.rejects(()=>submitCreditGrant({...options(),grant:{...grant,amountPoints:5}}),/衝突/);
await assert.rejects(()=>submitCreditGrant({...options(),aliases:new Map()}),/帳號/);
const markup=renderCredits({key:"x",aliases,accounts:[{account_id:account,revision:3,balance_cents:5500},{account_id:"b".repeat(64),revision:1,balance_cents:1}],audit});assert(markup.includes("股東 001")&&markup.includes("交易所符文石")&&!markup.includes("b".repeat(64)));
console.log("PASS V31 credit broker: local account scope, exact amount/revision, durable same-ID retry, no repeated successful grant, escaped private form");

import {creditRequest} from "./credit-broker-ui.mjs";await creditRequest("https://mock.invalid","A".repeat(43),"/grant",grant,{fetcher:async(url,opt)=>{assert.equal(opt.headers.Origin,"https://mock.invalid");assert.equal(opt.headers.Authorization,"Bearer "+"A".repeat(43));return Response.json({ok:true})}});await creditRequest("https://mock.invalid","A".repeat(43),"?account="+account,null,{fetcher:async(url,opt)=>{assert(!Object.hasOwn(opt.headers,"Origin"));return Response.json({ok:true})}});console.log("PASS credit exact POST origin and GET unchanged");

const legacy={events:{a:{uid:"123",alias:"股東 041"},b:{uid:"456",alias:"非本頁"}}},direct="c".repeat(64),unknown="b".repeat(64);
let queried=0;const names=await resolveBrokerNames("A".repeat(43),legacy,null,[{account_id:account,login:null},{account_id:direct,login:"oauth_verified"},{account_id:unknown}],async path=>{queried++;assert.equal(path,"/users?id=123");return {data:[{id:"123",login:"old_holder"},{id:"456",login:"wrong_person"}]}});
assert.equal(queried,1);assert.equal(names.get(account),"@old_holder");assert.equal(names.get(direct),"@oauth_verified");assert(!names.has(unknown));assert.equal(names.size,2);
const view=renderCredits({key:"x",aliases:names,legacyAliases:localCreditAliases("A".repeat(43),legacy,null),accounts:[{account_id:account,revision:3,balance_cents:5500},{account_id:unknown,revision:1,balance_cents:1}],audit:newCreditAudit()});
assert(view.includes("@old_holder")&&view.includes("股東 041")&&view.includes("Twitch 帳號待核對")&&view.includes("creditSearch"));assert.equal((view.match(/name="account"/g)||[]).length,1);assert(!view.includes(unknown));assert(!view.includes("wrong_person"));
const missing=await resolveBrokerNames("A".repeat(43),legacy,null,[{account_id:account}],async()=>{throw Error("offline")});assert.equal(missing.size,0);
console.log("PASS broker identity: OAuth name or exact Twitch ID lookup, no unrelated accounts, unresolved no grant, private alias and search");

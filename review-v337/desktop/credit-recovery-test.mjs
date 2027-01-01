import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {newCreditAudit,validateCreditAudit,submitCreditGrant,pendingCredits,checkCreditGrant,renderCredits,creditRedirect,creditFeedback,creditRequest} from './credit-broker-ui.mjs';

const account='c'.repeat(64),aliases=new Map([[account,'@test']]);
const grant={account,grantId:randomUUID(),revision:2,reason:'測試',amountPoints:100};
const receipt={grant_id:grant.grantId,amount_cents:10000,reason:'測試',prior_balance_cents:150,resulting_balance_cents:10150,prior_revision:2,resulting_revision:3};
const current={account_id:account,revision:2,balance_cents:150};
const snapshot={checkedGrantId:grant.grantId,account:{...current,revision:3},grant:receipt};
function setup(){
 let audit=newCreditAudit(),posts=0;
 const options={grant,aliases,readAudit:()=>audit,saveAudit:a=>{audit=a},authorized:()=>true,
  readAccount:async()=>({account:current}),
  post:async()=>{posts++;throw Error('503')},
  readReceipt:async()=>snapshot};
 return {options,posts:()=>posts};
}
test('V33.7 503 after commit is reconciled by reading the exact receipt without a second write',async()=>{
 const {options,posts}=setup();
 assert.equal((await submitCreditGrant(options)).replayed,true);
 assert.equal(pendingCredits(options.readAudit()).length,0);
 assert.equal((await submitCreditGrant(options)).replayed,true);
 assert.equal(posts(),1);
});
test('V33.7 blocks a fresh grant while pending and allows only explicit same-ID retry',async()=>{
 const {options,posts}=setup();
 options.readReceipt=async()=>({...snapshot,grant:null,account:current});
 await assert.rejects(submitCreditGrant(options),/503/);
 assert.equal(pendingCredits(options.readAudit()).length,1);
 await assert.rejects(submitCreditGrant({...options,grant:{...grant,grantId:randomUUID()}}),/仍有待核對/);
 const page=renderCredits({key:'local',accounts:[current],audit:options.readAudit(),aliases});
 assert(!page.includes('>確認發放<'));assert(page.includes('只查核收據，不重送'));assert(page.includes('重試原發放識別碼'));
 assert.equal((await checkCreditGrant(options)).pending,true);
 assert.equal(posts(),1);
 let retries=0;
 options.post=async x=>{assert.deepEqual(x,grant);retries++;return {ok:true,...snapshot}};
 await submitCreditGrant(options);
 assert.equal(retries,1);assert.equal(pendingCredits(options.readAudit()).length,0);
});
test('V33.7 unresolved or conflicting receipts stay pending, only an exact obsolete check retires the old ID',async()=>{
 const {options,posts}=setup();
 options.saveAudit(validateCreditAudit({version:1,intents:{[grant.grantId]:grant},done:{}}));
 options.readReceipt=async()=>({account:snapshot.account,grants:[]});
 await assert.rejects(checkCreditGrant(options),/未能精確/);
 options.readReceipt=async()=>({...snapshot,grant:{...receipt,reason:'變更'}});
 await assert.rejects(submitCreditGrant(options),/收據不符/);
 assert.equal(pendingCredits(options.readAudit()).length,1);
 options.readReceipt=async()=>({...snapshot,grant:null});
 assert.equal((await checkCreditGrant(options)).expired,true);
 assert.equal(pendingCredits(options.readAudit()).length,0);
 assert.equal((await submitCreditGrant(options)).expired,true);
 assert.equal(posts(),0);
});
test('V33.7 list failure keeps pending items and authenticated notices, never trusts query-string success',()=>{
 const {options}=setup();
 const id=creditRedirect('session','已確認').split('=')[1];
 assert.equal(creditFeedback('session',id).notice,'已確認');
 assert(!creditFeedback('other',id).notice&&!creditFeedback('session','1').notice);
 const audit=options.readAudit();audit.intents[grant.grantId]=grant;
 const page=renderCredits({audit,aliases,key:'k',accounts:[],listError:'讀取帳戶清單 503',...creditFeedback('session',id)});
 assert(page.includes('讀取帳戶清單 503')&&page.includes('已確認')&&page.includes('只查核收據，不重送'));
 assert(!page.includes('尚無個人帳戶'));
});
test('V33.7 bounded read retry only, no automatic POST retry, no upstream data in errors',async()=>{
 let calls=0;
 const url='https://fixture.invalid',key='Q'.repeat(43);
 const fail=()=>Response.json({code:'CREDIT_WRITE',error:'private detail'},{status:503});
 const data=await creditRequest(url,key,'?account='+account+'&current=1',null,{fetcher:async()=>++calls===1?fail():Response.json({account:current})});
 assert.equal(data.account.account_id,account);assert.equal(calls,2);
 await assert.rejects(creditRequest(url,key,'/grant',grant,{fetcher:async()=>{calls++;return fail()}}),e=>e.message.includes('CREDIT_WRITE')&&e.message.includes('503')&&!e.message.includes('private detail'));
 assert.equal(calls,3);
});

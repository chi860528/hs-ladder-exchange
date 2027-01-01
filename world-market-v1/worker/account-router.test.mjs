import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {routeAccounts} from './account-router.mjs';
import handler from './handler.mjs';
const d='https://hs-global-indices.chi860528.workers.dev';
const original='https://nagi-market-live.bloomycocoa1024.chatgpt.site';
const testKey='c'.repeat(64),id='synthetic-331';
const record={source_id:id,confirmed_at:Date.now(),account_count:62,accounts:62,receipt_count:62,receipts:62,synced:1,
 key_check:createHash('sha256').update('hs-transfer-v1:'+id+':'+testKey).digest('hex')};
function fixture(row=record){
 const db={prepare(sql){return {first:async()=>{
  if(sql.includes('FROM exchange_cutover'))return row;
  if(sql.includes('FROM holder_feed'))return {synced_at:Date.now(),payload:JSON.stringify({clientId:'x'.repeat(30)})};
  throw Error('unexpected private query');
 }}}};
 return {TRADE_DB:db,PUBLISH_KEY_SHA256:testKey,TRADE_SWITCH:'active:'+id};
}
const request=(path,env={},hk=false,method='GET')=>{
 const req=new Request(d+path,{method});
 if(hk)Object.defineProperty(req,'cf',{value:{country:'HK'}});
 return routeAccounts(req,env,{}, {fetch:(r,e,c)=>handler.fetch(new Request('https://fixture.invalid'+new URL(r.url).pathname),e,c)});
};
test('native login only on verified complete DB, exact signing key and cutover marker',async()=>{
 for(const e of [{},fixture(null),fixture({...record,synced:0}),fixture({...record,accounts:2}),{...fixture(),PUBLISH_KEY_SHA256:'d'.repeat(64)},{...fixture(),TRADE_SWITCH:'active:wrong'}]){
  assert.equal((await request('/api/holder-config',e)).status,503);
  assert.equal((await request('/api/exchange/order',e,true,'POST')).status,503);
 }
 const e=fixture(),r=await request('/api/holder-config',e);
 assert.equal(r.status,200);assert.equal((await r.json()).redirectUri,d+'/holders');
 const html=await(await request('/holders',e,true)).text();
 assert.ok(html.includes('使用 Twitch 登入'));assert.ok(!html.includes(original));
 assert.equal((await request('/api/exchange/order',e,false,'POST')).status,403);
});
test('no OAuth data sent to another domain while staging; verified active pages use only native API',async()=>{
 const r=await request('/holders?code=TESTSECRET&state=hidden&side=buy&symbol=NAGIL');
 const body=await r.text();assert.ok(!body.includes('TESTSECRET'));assert.ok(!body.includes('hidden'));assert.ok(body.includes('symbol=NAGIL'));
 for(const path of ['/','/stocks',...['NAGI','NAGIL','NAGIR','TW10','JS5','SHAXY'].map(k=>'/stock/'+k)]){
  const live=await request(path,fixture(),true);assert.ok(!live.headers.get('content-security-policy').includes(original));
  const html=await live.text();assert.ok(!html.includes(original));assert.ok(html.includes(d+'/holders'));
  const wait=await request(path,{},true);assert.ok((await wait.text()).includes(d+'/holders'));
 }
});

test('capital proxy strips private fields, does not send browser input and never forwards writes',async t=>{
 const products=['NAGI','NAGIR','NAGI2','TW10','SHAXY','JS5'].map(symbol=>({symbol,issued:7500,treasury:500,outstanding:7000,circulating:2380,accountId:'private'}));
 let calls=0;
 t.mock.method(globalThis,'fetch',async (url,opts)=>{
  calls++;
  assert.equal(url,original+'/api/exchange/capital');assert.equal(opts.redirect,'manual');
  assert.deepEqual(opts.headers,{accept:'application/json'});
  return Response.json({version:'V33.2',products,issuer:'private'});
 });
 const req=new Request(d+'/api/exchange/capital?x=private',{headers:{cookie:'private',authorization:'private'}});
 const response=await routeAccounts(req,{}, {},handler);
 assert.equal(response.status,200);const txt=await response.text();assert.ok(!txt.includes('private'));
 assert.equal(JSON.parse(txt).products[2].circulating,2380);
 assert.equal((await request('/api/exchange/capital',{},false,'POST')).status,503);
 assert.equal((await request('/api/exchange/capital',{TRADE_SWITCH:'maintenance'})).status,503);
 assert.equal(calls,1);products[0].outstanding=0;assert.equal((await request('/api/exchange/capital')).status,503);
});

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

const publicProducts={NAGI:'皓賢正股',NAGIR:'皓賢反1',NAGIL:'皓賢正2',JS5:'賊克股',SHAXY:'薛喜股',TW10:'台灣Top10 ETF'};
test('V33.3 all directory, holder, buy, sell and book links use Workers for HK and other regions, before and after activation',async()=>{
 const {runInNewContext}=await import('node:vm');
 const links=s=>[...s.matchAll(/<a\b[^>]*?href="([^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&'),d));
 for(const env of [{},fixture()])for(const hk of [false,true]){
  const directory=await request('/stocks',env,hk),html=await directory.text();
  assert.equal(directory.status,200);assert.ok(!html.includes(original));
  assert.match(html,/<title>個股行情｜爐石全球交易所<\/title>/);
  const el={classList:{add(){}},setAttribute(){}};
  const section=html.slice(html.indexOf('const stockDirectory='),html.indexOf("document.getElementById('mobile-stocks').onclick"));
  runInNewContext(section,{location:{pathname:'/stocks'},document:{body:el,getElementById(){return el}}});
  const actions=links(el.innerHTML);
  assert.equal(actions.length,18);assert.ok(actions.every(url=>url.origin===d));
  for(const [key,name] of Object.entries(publicProducts)){
   for(const path of ['/stock/'+key,'/holders?view=trade&symbol='+key+'&side=buy','/book?symbol='+key])assert.ok(actions.some(url=>url.href===d+path),path);
   const page=await request('/stock/'+key,env,hk),body=await page.text();
   assert.equal(page.status,200);assert.ok(!body.includes(original));
   assert.ok(body.includes('<title>'+name+'｜'+key+' - 爐石全球交易所</title>'));
   const anchors=links(body);
   for(const path of ['/holders','/holders?view=trade&symbol='+key+'&side=buy','/holders?view=trade&symbol='+key+'&side=sell','/book?symbol='+key]){
    assert.ok(anchors.some(url=>url.href===d+path),key+path);
    if(hk){
     const target=await routeAccounts(new Request(d+path),env,{},handler),text=await target.text();
     assert.equal(target.status,200);
     if(env.TRADE_SWITCH){
      assert.ok(!text.includes(original));
      assert.ok(text.includes(path.startsWith('/book')?'id="securityName"':'使用 Twitch 登入'));
     }else assert.ok(text.includes('帳戶仍在原站'));
    }
   }
  }
  const alias=await (await request('/stock/NAGI2',env,hk)).text();
  assert.ok(alias.includes('<title>皓賢正2｜NAGIL - 爐石全球交易所</title>'));
 }
});

test('V33.3 public mirrors and fallback use only fresh validated counters, disclosing matched longs and shorts separately',async t=>{
 const {cleanCapital,readMirroredCapital}=await import('./receiver.mjs');
 const asOf=Date.now(),products=['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10'].map(symbol=>{
  const qty=symbol==='TW10'?999:0;
  return {symbol,asOf,issued:100000,treasury:0,outstanding:100000,circulating:0,available:99000,reserved:1000,inventory:100000,
   longHoldings:99000+qty,sellReserved:1000,shortDebt:qty,coverReserved:0,pendingShort:0,netShares:100000,difference:0,reconciled:true,
   tradeVolume:qty,shortSold:qty,covered:0,financed:0,marginShort:0,borrowed:0,borrowShort:0,daytradeShort:0,listingStatus:qty?'trial':'listed',
   tradeCount:qty?1:0,shortProceedsCents:qty*9500,shortDifference:0,preIssueVolume:qty,preIssueShortSold:qty};
 });
 const env={DB:{prepare(){return {first:async()=>({as_of:asOf,payload:JSON.stringify(products)})}}}};
 assert.deepEqual(await readMirroredCapital(env),products);
 const response=await request('/api/exchange/capital',env),snapshot=await response.json();
 assert.deepEqual(snapshot,{version:'V33.3',asOf,products});
 for(const bad of [{accountId:'private'},{netShares:100999},{inventory:500},{asOf:asOf-100000},{shortSold:12},{listingStatus:'other'},{shortDebt:'999'}]){
  const corrupted=structuredClone(products);Object.assign(corrupted.at(-1),bad);assert.equal(cleanCapital(corrupted),null);
 }
 t.mock.method(globalThis,'fetch',async()=>Response.json({version:'V33.3',asOf,products:products.map(o=>({...o,investor:'private'}))}));
 assert.deepEqual(await(await request('/api/exchange/capital')).json(),snapshot);
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const panel=readFileSync(new URL('public-book-panel.js',import.meta.url),'utf8');
 const js=panel.slice(panel.indexOf('function capStrip('),panel.indexOf(' const updateCap=capStrip('));
 const cells={},root={querySelector(k){return cells[k.match(/"([^"]+)"/)[1]]??={textContent:''}}};
 let data=snapshot,key='TW10';
 const render=runInNewContext(js+';capStrip(getSymbol)',{document:{getElementById:()=>root},getSymbol:()=>key,fetch:async()=>Response.json(data)});
 await render(true);
 assert.equal(cells.issue.textContent,'發行完成');assert.equal(cells.stage.textContent,'試撮中');assert.match(cells.time.textContent,/股本更新.*台北/);
 assert.equal(cells.longHoldings.textContent,'99,999 股');assert.equal(cells.shortDebt.textContent,'999 股');assert.equal(cells.netShares.textContent,'100,000 股');
 assert.equal(cells.available.textContent,'99,000 股');assert.equal(cells.reserved.textContent,'1,000 股');assert.equal(cells.status.textContent,'帳務相符');
 key='NAGIL';await render(true);assert.equal(cells.shortDebt.textContent,'0 股');assert.equal(cells.stage.textContent,'天梯正式上市');
 data={version:'V33.2',products:[{symbol:'NAGI2',issued:100000,outstanding:100000,circulating:0,treasury:0}]};
 await render(true);assert.equal(cells.available.textContent,'—');assert.equal(cells.status.textContent,'待核對');assert.equal(cells.time.textContent,'來源未提供更新時間');
 data=null;await render(true);assert.equal(cells.issued.textContent,'—');
});

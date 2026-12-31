import test from 'node:test';
import assert from 'node:assert/strict';
import handler from './handler.mjs';
import {linkedMarketRoute,sanitizeLinkedMarket} from './linked-public.mjs';
import {collectLinked} from './collector.mjs';
const now=Date.now(),url=new URL('https://owner.example/api/market');
const valid=(t=now)=>({syncedAt:t,secret:'no',feed:{season:159,observedAt:t,quoteAt:t,fresh:true,long:{price:100,change:0,uid:'not public'},inverse:{price:95,change:-5},regions:[{region:'AP',status:'found',rank:3,observedAt:t}],points:[{t,long:100,inverse:95,secret:'no'}],daily:[{t,side:'long',o:99,h:100,l:98,c:100}],support:{enabled:true,listening:true,at:t,week:t-100,nextReset:t-100+7*86400000,symbols:Object.fromEntries(['NAGI','NAGIR','NAGIL'].map(k=>[k,{up:1,down:0,accounts:1,weightedUp:1,weightedDown:0,pressure:1,adjustment:0,username:'no'}]))},holderNames:['no'],password:'no'}});
const fetcher=body=>async(u,init)=>{assert.ok(u.startsWith('https://nagi-market-live.'));assert.equal(init.redirect,'error');assert.deepEqual(init.headers,{accept:'application/json'});return new Response(JSON.stringify(body))};
const mockCache=()=>{let r;return {match:async()=>r?.clone(),put:async(k,v)=>r=v.clone()}};
test('both stock routes, original Kline controls, same-host products, separate holder login',async()=>{
 for(const k of ['NAGI','NAGIR']){const a=await handler.fetch(new Request(url.origin+'/stock/'+k),{},null),s=await a.text();assert.equal(a.status,200);assert.match(s,/id="quoteTab"/);assert.match(s,/id="klineTab"/);assert.match(s,/id="supportPanel"/);assert.match(s,/href="\/stock\/NAGI"/);assert.match(s,/href="\/stock\/NAGIR"/);assert.match(s,/href="\/stock\/NAGIL"/);assert.match(s,/href="https:\/\/nagi-market-live\.bloomycocoa1024\.chatgpt\.site\/holders"/);new Function(s.match(/<script>([\s\S]+)<\/script>/)[1]);}
 const s=await (await handler.fetch(new Request(url.origin+'/stocks'),{},null)).text();assert.match(s,/url:'\/stock\/NAGI'/);assert.match(s,/url:'\/stock\/NAGIR'/);assert.match(s,/url:'\/stock\/NAGIL'/);
 assert.equal((await handler.fetch(new Request(url,{method:'POST'}),{},null)).status,405);
 assert.equal((await handler.fetch(new Request(url.origin+'/holders'),{},null)).status,404);
});
test('strict aggregate allowlist preserves quote timestamps & history, excludes arbitrary fields',async()=>{
 const r=await linkedMarketRoute(url,null,{fetcher:fetcher(valid()),now,cache:mockCache()}),v=await r.json();assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(v.syncedAt,now);assert.equal(v.feed.observedAt,now);assert.equal(v.feed.quoteAt,now);assert.equal(v.feed.long.price,100);assert.equal(v.feed.inverse.price,95);assert.equal(v.feed.daily.length,1);assert.equal(v.feed.support.symbols.NAGI.accounts,1);assert.equal(v.feed.fresh,true);assert.doesNotMatch(JSON.stringify(v),/secret|uid|password|username|holderNames/);
 const linked=await collectLinked(fetcher(valid()));assert.equal(linked.price,100);assert.equal(linked.ranks.AP,3);
});
test('source failure and regression retain last verified observation and never claim it fresh',async()=>{
 const cache=mockCache(),fail=async()=>{throw Error('source down')};
 await linkedMarketRoute(url,null,{fetcher:fetcher(valid()),now,cache});
 for(const f of [fail,fetcher(valid(now-1000))]){const r=await linkedMarketRoute(url,null,{fetcher:f,now:now+5000,cache});const v=await r.json();assert.equal(v.feed.fresh,false);assert.equal(v.syncedAt,now);assert.equal(v.feed.quoteAt,now);}
 const v=await(await linkedMarketRoute(url,null,{fetcher:fail,now:now+86400001,cache})).json();assert.deepEqual(v,{syncedAt:null,feed:null});
 const cold=await(await linkedMarketRoute(url,null,{fetcher:fail,cache:mockCache(),now})).json();assert.deepEqual(cold,{syncedAt:null,feed:null});
});
test('old/future/oversized inputs safely reject or mark stale',async()=>{
 assert.equal(sanitizeLinkedMarket(valid(now-180000),now).feed.fresh,false);
 assert.throws(()=>sanitizeLinkedMarket(valid(now+10001),now));
 const v=await(await linkedMarketRoute(url,null,{fetcher:async()=>new Response('x'.repeat(512001)),now,cache:mockCache()})).json();assert.deepEqual(v,{syncedAt:null,feed:null});
});

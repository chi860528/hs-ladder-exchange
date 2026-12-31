import test from 'node:test';import assert from 'node:assert/strict';import {publicBookRoute,sanitizePublicBook} from './public-book.mjs';import handler from './handler.mjs';
const now=Date.parse('2027-01-02T07:00:00+08:00'),payload={symbol:'NAGI2',asOf:now,bids:[{priceCents:100,quantity:3,account:'secret'}],asks:[],trades:[{priceCents:100,quantity:2,at:now-40,orderId:'secret'}],daily:{day:'2027-01-02',volume:10,count:4,private:'secret'},reference:{priceCents:99,at:now-50,secret:'yes'},private:'secret'};
test('anonymous proxy whitelist: fixed host, no incoming headers/redirect, daily distinct and fresh',async()=>{
 const x=await publicBookRoute(new URL('https://example.com/api/public-book?symbol=NAGIL'),null,{now,cache:null,fetcher:async(url,opts)=>{assert.equal(url,'https://nagi-market-live.bloomycocoa1024.chatgpt.site/api/exchange/book?symbol=NAGIL');assert.deepEqual(opts.headers,{accept:'application/json'});assert.equal(opts.redirect,'error');return new Response(JSON.stringify(payload))}});
 assert.equal(x.status,200);const data=await x.json();assert.equal(data.symbol,'NAGIL');assert.deepEqual(data.daily,{day:'2027-01-02',volume:10,count:4});assert.deepEqual(data.bids,[{priceCents:100,quantity:3}]);assert(!JSON.stringify(data).includes('secret'));assert.equal(data.lastTrade.quantity,2);
 const wrong=await publicBookRoute(new URL('https://example.com/api/public-book?symbol=https://evil.invalid'),null,{now,cache:null,fetcher:()=>{throw Error('should not fetch')}});assert.equal(wrong.status,400);
 const down=await publicBookRoute(new URL('https://example.com/api/public-book?symbol=NAGIL'),null,{now,cache:null,fetcher:async()=>new Response('challenge',{status:403})});assert.equal(down.status,503);assert.equal((await down.json()).asOf,null);
 assert.throws(()=>sanitizePublicBook({...payload,symbol:'NAGI'},'NAGIL',now));assert.throws(()=>sanitizePublicBook(payload,'NAGIL',now+91000));
 assert.equal(sanitizePublicBook({...payload,daily:{...payload.daily,day:'2027-01-01'}},'NAGIL',now).daily,null);
});
test('all six stock pages have independent actual matching panel and no false zero on failure',async()=>{
 for(const k of ['NAGI','NAGIR','NAGIL','JS5','SHAXY','TW10']){
  const r=await handler.fetch(new Request('https://test.example/stock/'+k),{},null),s=await r.text();assert.match(s,/今日成交量（股）/);assert.match(s,/不將缺值當成零成交/);assert.match(s,/五檔與近期成交/);assert.match(s,/pb-metrics\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);new Function(s.match(/<script>([\s\S]+)<\/script>/)[1]);
 }
});

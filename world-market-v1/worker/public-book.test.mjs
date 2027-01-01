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
test('public global UI failure compacts unavailable metrics and links to authoritative symbol without credentials',async()=>{
 const fs=await import('node:fs'),vm=await import('node:vm');
 const script=fs.readFileSync('worker/public-book-panel.js','utf8'),html=fs.readFileSync('worker/public-book-panel.html','utf8');
 class E{constructor(){this.children=[];this.textContent='';this.hidden=false}append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}get firstChild(){return this.children[0]}}
 const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()]));let refresh,mode=false;
 const ctx={location:{pathname:'/stock/NAGIL'},document:{getElementById:id=>nodes[id],createElement:()=>new E()},setInterval:fn=>refresh=fn,fetch:async()=>mode?{ok:true,json:async()=>({symbol:'NAGIL',asOf:Date.now(),bids:[],asks:[],trades:[],lastTrade:null,daily:{day:'2027-01-01',volume:0,count:0},reference:null})}:{ok:false}};
 vm.runInNewContext(script,ctx);await new Promise(r=>setTimeout(r,5));assert.equal(nodes.pbDirect.href,'https://nagi-market-live.bloomycocoa1024.chatgpt.site/book?symbol=NAGIL');assert.equal(nodes.pbMetrics.hidden,true);assert.equal(nodes.pbDetails.hidden,true);assert.equal(nodes.pbVolume.textContent,'—');
 mode=true;await refresh();assert.equal(nodes.pbMetrics.hidden,false);assert.equal(nodes.pbDetails.hidden,false);assert.equal(nodes.pbVolume.textContent,'0');assert.equal(nodes.pbLast.textContent,'—');
});
test('stock page appended panel is a separate statement after timer, not invocation of timer handle',async()=>{
 const fs=await import('node:fs'),vm=await import('node:vm');const html=await(await handler.fetch(new Request('https://test.example/stock/NAGI'),{},null)).text();
 const marker='initMarketView();initSessionChart();load();setInterval(load,15000);';assert.ok(html.includes(marker));
 const tail=html.slice(html.indexOf(marker)+marker.length,html.indexOf('</script>'));
 assert.match(tail,/^\s*;\(function\(/);
 const fake={location:{pathname:'/stocks'},setInterval:()=>1};vm.runInNewContext('setInterval(()=>{},15000)\n'+tail,fake);
});

import test from 'node:test';import assert from 'node:assert/strict';import {publicBookRoute,sanitizePublicBook} from './public-book.mjs';import handler from './handler.mjs';
const now=Date.parse('2027-01-02T07:00:00+08:00'),payload={symbol:'NAGI2',asOf:now,bids:[{priceCents:100,quantity:3,account:'secret'}],asks:[],trades:[{priceCents:100,quantity:2,at:now-40,orderId:'secret'}],daily:{day:'2027-01-02',volume:10,count:4,private:'secret'},reference:{priceCents:99,at:now-50,secret:'yes'},private:'secret'};
test('anonymous proxy whitelist: fixed host, no incoming headers/redirect, daily distinct and fresh',async()=>{
 const x=await publicBookRoute(new URL('https://example.com/api/public-book?symbol=NAGIL'),null,{now,cache:null,fetcher:async(url,opts)=>{assert.equal(url,'https://nagi-market-live.bloomycocoa1024.chatgpt.site/api/exchange/book?symbol=NAGIL');assert.deepEqual(opts.headers,{accept:'application/json'});assert.equal(opts.redirect,'manual');return new Response(JSON.stringify(payload))}});
 assert.equal(x.status,200);const data=await x.json();assert.equal(data.symbol,'NAGIL');assert.deepEqual(data.daily,{day:'2027-01-02',volume:10,count:4});assert.deepEqual(data.bids,[{priceCents:100,quantity:3}]);assert(!JSON.stringify(data).includes('secret'));assert.equal(data.lastTrade.quantity,2);
 const wrong=await publicBookRoute(new URL('https://example.com/api/public-book?symbol=https://evil.invalid'),null,{now,cache:null,fetcher:()=>{throw Error('should not fetch')}});assert.equal(wrong.status,400);
 const down=await publicBookRoute(new URL('https://example.com/api/public-book?symbol=NAGIL'),null,{now,cache:null,fetcher:async()=>new Response('challenge',{status:403})});assert.equal(down.status,503);assert.equal((await down.json()).asOf,null);
 assert.throws(()=>sanitizePublicBook({...payload,symbol:'NAGI'},'NAGIL',now));assert.throws(()=>sanitizePublicBook(payload,'NAGIL',now+91000));
 assert.equal(sanitizePublicBook({...payload,daily:{...payload.daily,day:'2027-01-01'}},'NAGIL',now).daily,null);
});
test('all six stock pages have independent actual matching panel and no false zero on failure',async()=>{
 for(const k of ['NAGI','NAGIR','NAGIL','JS5','SHAXY','TW10']){
  const r=await handler.fetch(new Request('https://test.example/stock/'+k),{},null),s=await r.text();assert.match(s,/現股賣出須有持股。完成發行且天梯正式上市後才可開空。試撮中仍可回補或撤單。/);assert.match(s,/今日成交量（股）/);assert.match(s,/不將缺值當成零成交/);assert.match(s,/五檔與近期成交/);assert.match(s,/pb-metrics\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);new Function(s.match(/<script>([\s\S]+)<\/script>/)[1]);
 }
});
test('public global UI failure compacts unavailable metrics and links to authoritative symbol without credentials',async()=>{
 const fs=await import('node:fs'),vm=await import('node:vm');
 const script=fs.readFileSync('worker/public-book-panel.js','utf8'),html=fs.readFileSync('worker/public-book-panel.html','utf8');
 class E{constructor(){this.children=[];this.textContent='';this.hidden=false}append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}get firstChild(){return this.children[0]}}
 const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()]));let refresh,mode=false;
 const ctx={location:{pathname:'/stock/NAGIL'},document:{getElementById:id=>nodes[id],createElement:()=>new E()},setInterval:fn=>refresh=fn,fetch:async()=>mode?{ok:true,json:async()=>({symbol:'NAGIL',asOf:Date.now(),bids:[],asks:[],trades:[],lastTrade:null,daily:{day:'2027-01-01',volume:0,count:0},reference:null})}:{ok:false}};
 vm.runInNewContext(script,ctx);await new Promise(r=>setTimeout(r,5));assert.equal(nodes.pbDirect.href,'https://hs-global-indices.chi860528.workers.dev/book?symbol=NAGIL');assert.equal(nodes.pbMetrics.hidden,true);assert.equal(nodes.pbDetails.hidden,true);assert.equal(nodes.pbVolume.textContent,'—');
 mode=true;await refresh();assert.equal(nodes.pbMetrics.hidden,false);assert.equal(nodes.pbDetails.hidden,false);assert.equal(nodes.pbVolume.textContent,'0');assert.equal(nodes.pbLast.textContent,'—');
});
test('stock page appended panel is a separate statement after timer, not invocation of timer handle',async()=>{
 const fs=await import('node:fs'),vm=await import('node:vm');const html=await(await handler.fetch(new Request('https://test.example/stock/NAGI'),{},null)).text();
 const marker='initMarketView();initSessionChart();load();setInterval(load,15000);';assert.ok(html.includes(marker));
 const tail=html.slice(html.indexOf(marker)+marker.length,html.indexOf('</script>'));
 assert.match(tail,/^\s*;\(function\(/);
 const fake={location:{pathname:'/stocks'},setInterval:()=>1};vm.runInNewContext('setInterval(()=>{},15000)\n'+tail,fake);
});
const trial=(leveraged=false)=>({source:'ipo',season:159,priceCents:leveraged?5408:10000,minPriceCents:leveraged?5138:9500,maxPriceCents:leveraged?5678:10500});
test('anonymous book validates broker trial bands and never manufactures a quote or trade',async()=>{
 for(const symbol of ['NAGI','NAGIR','NAGIL','JS5','SHAXY','TW10']){
  const expected=trial(symbol==='NAGIL'),data={symbol:symbol==='NAGIL'?'NAGI2':symbol,asOf:now,bids:[],asks:[],trades:[],reference:null,trial:{...expected,account:'private',name:'secret'}};
  const x=sanitizePublicBook(data,symbol,now);
  assert.deepEqual(x.trial,expected);assert.equal(x.reference,null);assert.equal(x.lastTrade,null);assert.equal(x.trades.length,0);
  const result=await publicBookRoute(new URL('https://example.com/api/public-book?symbol='+symbol),null,{now,cache:null,fetcher:async()=>Response.json(data)});
  assert.deepEqual(await result.json(),x);
  for(const bad of [null,{},trial(symbol!=='NAGIL'),{...expected,season:158},{...expected,season:160},{...expected,minPriceCents:expected.minPriceCents-1},{...expected,maxPriceCents:expected.maxPriceCents+1},{...expected,source:'client'}]){
   assert.equal(sanitizePublicBook({...data,trial:bad},symbol,now).trial,undefined);
  }
  for(const reference of [{priceCents:10000,at:now},{priceCents:5000,at:now-730000},undefined]){
   assert.equal(sanitizePublicBook({...data,reference},symbol,now).trial,undefined);
  }
  const boundary=Date.parse('2027-02-01T00:00:00+08:00');
  assert.equal(sanitizePublicBook({...data,asOf:boundary-1},symbol,boundary).trial,undefined);
  assert.equal(sanitizePublicBook({...data,asOf:boundary-1,trial:{...expected,season:160}},symbol,boundary).trial,undefined);
  assert.equal(sanitizePublicBook({...data,asOf:boundary,trial:{...expected,season:160}},symbol,boundary).trial.season,160);
 }
});
test('trial UI uses broker approval on proxy and direct paths, clears stale notices, distinguishes unmatched orders',async()=>{
 const fs=await import('node:fs'),vm=await import('node:vm');
 const script=fs.readFileSync('worker/public-book-panel.js','utf8'),html=fs.readFileSync('worker/public-book-panel.html','utf8');
 class E{constructor(){this.children=[];this.textContent='';this.hidden=false}append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}get firstChild(){return this.children[0]}}
 const Clock=class extends Date {static now(){return now}};
 for(const ticker of ['NAGI','NAGIR','NAGIL','NAGI2','JS5','SHAXY','TW10']){
  const lev=ticker==='NAGIL'||ticker==='NAGI2',symbol=lev?'NAGIL':ticker;
  const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()]));
  const initial={asOf:now,bids:[],asks:[],trades:[],trial:trial(lev),reference:null};
  let data=initial,direct=false,refresh;
  vm.runInNewContext(script,{Date:Clock,location:{pathname:'/stock/'+ticker},document:{getElementById:id=>nodes[id],createElement:()=>new E()},setInterval:fn=>refresh=fn,fetch:async url=>{
   if(direct&&url.startsWith('/'))return {ok:false};
   return {ok:true,json:async()=>({...data,symbol:direct&&lev?'NAGI2':symbol})};
  }});
  await new Promise(r=>setImmediate(r));
  for(direct of [false,true]){
   data=initial;await refresh();
   assert.match(nodes.pbNote.textContent,/開放試撮/);assert.match(nodes.pbNote.textContent,/對手掛賣/);
   assert.match(nodes.pbNote.textContent,/已發行.*IPO 基準自動造市.*僅限現股.*禁止新增開空/);assert.doesNotMatch(nodes.pbNote.textContent,/正式委託參考價/);
   assert.match(nodes.pbNote.textContent,lev?/54\.08.*51\.38 至 56\.78/:/100\.00.*95\.00 至 105\.00/);
   assert.equal(nodes.pbLast.textContent,'—');assert.equal(nodes.pbVolume.textContent,'—');
   data={...initial,asks:[{priceCents:initial.trial.priceCents,quantity:1}]};await refresh();assert.doesNotMatch(nodes.pbNote.textContent,/沒有賣單/);
   data={...initial,reference:{priceCents:10100,at:now}};await refresh();assert.match(nodes.pbNote.textContent,/正式委託參考價 101\.00/);assert.match(nodes.pbNote.textContent,/券商自動造市.*暫停委買.*暫停委賣/);assert.doesNotMatch(nodes.pbNote.textContent,/試撮/);
   for(const bad of [null,{...initial.trial,season:158},{...initial.trial,source:'bad'},trial(!lev)]){
    data={...initial,trial:bad};await refresh();assert.match(nodes.pbNote.textContent,/暫停新增委託/);assert.doesNotMatch(nodes.pbNote.textContent,/試撮/);
   }
  }
 }
});
test('an open short or buy-to-cover never identifies its owner or position type on the anonymous book',async()=>{
 const fs=await import('node:fs'),vm=await import('node:vm');
 const detail={shortAccount:'private',position:'short',intent:'cover',mode:'short',isShort:true,shortQuantity:317,lockedCashCents:99111};
 const data={...payload,...detail,reference:null,trial:{...trial(true),...detail},bids:[{priceCents:5408,quantity:10,...detail}],asks:[{priceCents:5420,quantity:3,...detail}],trades:[{priceCents:5408,quantity:2,at:now,...detail}]};
 const clean=sanitizePublicBook(data,'NAGIL',now);
 assert.deepEqual(clean.bids,[{priceCents:5408,quantity:10}]);
 assert.deepEqual(clean.asks,[{priceCents:5420,quantity:3}]);
 assert.deepEqual(clean.trades,[{priceCents:5408,quantity:2,at:now}]);
 assert.deepEqual(clean.lastTrade,clean.trades[0]);
 assert.doesNotMatch(JSON.stringify(clean),/short|cover|private|317|99111/i);
 const script=fs.readFileSync('worker/public-book-panel.js','utf8'),html=fs.readFileSync('worker/public-book-panel.html','utf8');
 class E{constructor(){this.children=[];this.textContent='';this.hidden=false}append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}get firstChild(){return this.children[0]}}
 const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()]));
 vm.runInNewContext(script,{Date:class extends Date{static now(){return now}},location:{pathname:'/stock/NAGIL'},document:{getElementById:id=>nodes[id],createElement:()=>new E()},setInterval(){},fetch:async url=>url.startsWith('/')?{ok:false}:{ok:true,json:async()=>data}});
 await new Promise(r=>setImmediate(r));
 assert.equal(nodes.pbBid.textContent,'54.08');assert.equal(nodes.pbAsk.textContent,'54.20');
 assert.equal(nodes.pbBidQty.textContent,'10 股');assert.equal(nodes.pbAskQty.textContent,'3 股');
 assert.equal(nodes.pbLast.textContent,'54.08');assert.doesNotMatch(JSON.stringify(nodes),/short|cover|private|317|99111/i);
});

test('a book keeps depth and prints when only its reference expires, without activating a trial',()=>{
 for(const symbol of ['NAGIL','NAGI','NAGIR','JS5','SHAXY','TW10']){
  const lev=symbol==='NAGIL',at=now-(lev?480000:720000);
  const input={...payload,symbol:lev?'NAGI2':symbol,reference:{priceCents:99,at},trial:trial(lev)};
  const valid=sanitizePublicBook(input,symbol,now);
  assert.deepEqual(valid.reference,input.reference);assert.equal(valid.trial,undefined);
  assert.deepEqual(sanitizePublicBook(input,symbol,now+1),{...valid,reference:null});
  assert.deepEqual(sanitizePublicBook({...input,reference:null},symbol,now+1).trial,trial(lev));
 }
});

test('NAGIL rechecks late cache hits and D1 mirrors at read time and limits the internal cache lifetime',async t=>{
 const {readMirroredBook}=await import('./receiver.mjs');
 const url=new URL('https://example.invalid/api/public-book?symbol=NAGIL');
 let stamp=now,cached;
 t.mock.method(Date,'now',()=>stamp);
 const data={...payload,reference:{priceCents:5408,at:now-478000}};
 const env={DB:{prepare:()=>({bind:()=>({first:async()=>({as_of:now,payload:JSON.stringify(data)})})})}};
 const cache={match:async()=>cached?.clone(),put:async(key,res)=>{cached=res}};
 const ctx={waitUntil(){}};
 const first=await publicBookRoute(url,ctx,{cache,fetcher:async()=>Response.json(data)});
 assert.equal(first.headers.get('cache-control'),'no-store');
 assert.equal(cached.headers.get('cache-control'),'public,max-age=2');
 const initial=await first.json();assert.deepEqual(initial.reference,data.reference);
 const fetcher=async()=>{throw Error('unexpected cache miss')};
 for(const offset of [2000,2001]){
  stamp=now+offset;
  const expected={...initial,reference:offset===2000?data.reference:null};
  for(const r of [await publicBookRoute(url,ctx,{cache,fetcher}),await readMirroredBook(url,env)]){
   assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
   assert.deepEqual(await r.json(),expected);
  }
 }
 stamp=now+2000;cached=null;
 const late=await publicBookRoute(url,ctx,{cache,fetcher:async()=>{stamp++;return Response.json(data)}});
 assert.deepEqual(await late.json(),{...initial,reference:null});
 stamp=now+2000;cached=null;
 const edge=await publicBookRoute(url,ctx,{cache,fetcher:async()=>Response.json(data)});
 assert.deepEqual(await edge.json(),initial);assert.equal(cached,null);
});

test('NAGIL and NAGI2 drop the official reference at 8m + 1ms between panel polls, on proxy and direct reads',async()=>{
 const fs=await import('node:fs'),vm=await import('node:vm');
 const script=fs.readFileSync('worker/public-book-panel.js','utf8'),html=fs.readFileSync('worker/public-book-panel.html','utf8');
 class E{constructor(){this.children=[]}append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}get firstChild(){return this.children[0]}}
 for(const ticker of ['NAGIL','NAGI2','NAGI'])for(const direct of [false,true]){
  let stamp=now,timer,refresh;
  const lev=ticker!=='NAGI',symbol=lev?'NAGIL':ticker;
  const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()]));
  let data={...payload,symbol:direct&&lev?'NAGI2':symbol,reference:{priceCents:5408,at:now-(lev?480000:720000)},trial:trial(lev)};
  vm.runInNewContext(script,{Date:class extends Date{static now(){return stamp}},location:{pathname:'/stock/'+ticker},
   document:{getElementById:id=>nodes[id],createElement:()=>new E()},setInterval:fn=>refresh=fn,
   setTimeout:(fn,delay)=>timer={fn,delay},clearTimeout:id=>{if(timer===id)timer=undefined},
   fetch:async url=>direct&&url.startsWith('/')?{ok:false}:{ok:true,json:async()=>data}});
  await new Promise(r=>setImmediate(r));
  assert.match(nodes.pbNote.textContent,/正式委託參考價 54\.08/);assert.equal(timer.delay,1);
  stamp++;timer.fn();
  assert.match(nodes.pbNote.textContent,/暫停新增委託/);assert.doesNotMatch(nodes.pbNote.textContent,/試撮/);
  assert.equal(nodes.pbLast.textContent,'1.00');assert.equal(nodes.pbBid.textContent,'1.00');
  await refresh();assert.match(nodes.pbNote.textContent,/暫停新增委託/);
  data={...data,reference:{priceCents:5410,at:stamp}};await refresh();
  assert.match(nodes.pbNote.textContent,/正式委託參考價 54\.10/);assert.ok(timer);
  data={...data,reference:null};await refresh();assert.equal(timer,undefined);
  assert.match(nodes.pbNote.textContent,/開放試撮/);
 }
});

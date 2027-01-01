import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import handler from './handler.mjs';
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8');
class Element{
 constructor(){this.hidden=true;this.textContent='';this.dataset={};this.children=[]}
 append(...items){this.children.push(...items)}
 replaceChildren(...items){this.children=items}
 get firstChild(){return this.children[0]}
}
const elements=html=>Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const tickers=['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'];
const next=()=>new Promise(resolve=>setImmediate(resolve));
test('V32.8 six pages show fresh per-product votes without a quote, suppress expired counts and distinguish unbound',async()=>{
 const now=Date.now();
 for(const [index,symbol] of tickers.entries()){
  const path='/stock/'+symbol;
  const resp=await handler.fetch(new Request('https://test.example'+path),{},null);
  const markup=await resp.text(),nodes=elements(markup);
  assert.equal((markup.match(/id="supportPanel"/g)||[]).length,1);
  assert.ok(markup.includes(source('support-view.js')));
  assert.ok(resp.headers.get('content-security-policy').includes('.chatgpt.site/api/exchange/book'));
  let heartbeat={configured:tickers,monitoring:['JS5'],listening:true,enabled:true,at:now,fresh:true,
   symbols:Object.fromEntries(tickers.map((k,i)=>[k,{up:i+1,down:0,accounts:i+1,pressure:.3,adjustment:.005}]))};
  let refresh;
  runInNewContext(source('support-view.js'),{location:{pathname:path},document:{getElementById:id=>nodes[id],addEventListener(){}},AbortSignal,
   fetch:async url=>{assert.equal(url,'/api/support');return Response.json({support:heartbeat})},setInterval:fn=>refresh=fn});
  await next();assert.equal(nodes.supportPanel.hidden,false);
  assert.equal(nodes.supportUp.textContent,index+1);assert.equal(nodes.supportDown.textContent,0);
  assert.equal(nodes.supportStatus.dataset.live,symbol==='JS5'?'yes':'no');
  heartbeat.symbols[symbol].expiresAt=now-1;await refresh();assert.equal(nodes.supportUp.textContent,'—');
  heartbeat.configured=[];await refresh();assert.equal(nodes.supportStatus.textContent,'尚未配對');
  heartbeat=null;await refresh();assert.equal(nodes.supportUp.textContent,'—');
 }
});
test('NAGIL and NAGIR separate the pending estimate from the last quoted own premium, including legacy votes',async()=>{
 for(const route of ['NAGIL','NAGI2','NAGIR']){
  const symbol=route==='NAGI2'?'NAGIL':route;
  const nodes=elements(source('support-view.html')),item={up:2,down:0,accounts:2,pressure:.5,priceAdjustment:.01,adjustment:0};
  const heartbeat={configured:tickers,monitoring:tickers,listening:true,enabled:true,at:Date.now(),fresh:true,symbols:{[symbol]:item}};
  let repaint,refresh;
  const context={location:{pathname:'/stock/'+route},document:{getElementById:id=>nodes[id],addEventListener:(k,fn)=>{
   assert.equal(k,'product-quote');repaint=fn;
  }},AbortSignal,fetch:async()=>Response.json({support:heartbeat}),setInterval:fn=>refresh=fn};
  runInNewContext(source('support-view.js'),context);
  await next();
  assert.equal(nodes.supportUp.textContent,2);
  assert.equal(nodes.supportEffect.textContent,'+1.00%');
  assert.equal(nodes.svValue.textContent,'—');
  assert.match(nodes.supportNote.textContent,symbol==='NAGIR'?/看好反1會調高反1參考價/:/應援加成不加倍/);
  const quote={supportAdjustment:.005};
  if(symbol==='NAGIR')context.raw={feed:{long:{supportAdjustment:-.01},inverse:quote}};
  else{
   context.data={linked:quote};repaint();
   assert.equal(nodes.svValue.textContent,'—');
   quote.listing={at:Date.now()};
  }
  repaint();
  assert.equal(nodes.svValue.textContent,'+0.50%');
  delete item.priceAdjustment;item.adjustment=.00666667;await refresh();
  assert.equal(nodes.supportEffect.textContent,'+0.67%');
  assert.equal(nodes.svValue.textContent,'+0.50%');
  heartbeat.fresh=false;await refresh();
  assert.equal(nodes.supportEffect.textContent,'—');
  assert.equal(nodes.svValue.textContent,'+0.50%');
  quote.supportAdjustment=0;repaint();
  assert.equal(nodes.svValue.textContent,'0.00%');
 }
});
test('V32.8 book fallback is a fixed anonymous GET, accepts NAGI2 and suppresses a wrong response',async()=>{
 const nodes=elements(source('public-book-panel.html'));let refresh,wrong=false,requests=[];
 runInNewContext(source('public-book-panel.js'),{location:{pathname:'/stock/NAGIL'},document:{getElementById:id=>nodes[id],createElement:()=>new Element()},setInterval:fn=>refresh=fn,AbortSignal,
  fetch:async(url,options)=>{
    requests.push({url,options});
    if(url.startsWith('/'))return new Response(null,{status:503});
    const at=Date.now();
    return Response.json({symbol:wrong?'TW10':'NAGI2',bids:[],asks:[],trades:[{at,quantity:3,priceCents:5500}],asOf:at,daily:{day:new Date(at+28800000).toISOString().slice(0,10),count:1,volume:3}});
  }});
 await next();assert.equal(requests.length,2);
 assert.equal(requests[1].url,'https://nagi-market-live.bloomycocoa1024.chatgpt.site/api/exchange/book?symbol=NAGIL');
 assert.equal(requests[1].options.credentials,'omit');assert.equal(requests[1].options.redirect,'error');assert.equal(requests[1].options.headers,undefined);
 assert.equal(nodes.pbLast.textContent,'55.00');assert.equal(nodes.pbVolume.textContent,'3');
 wrong=true;await refresh();assert.equal(nodes.pbMetrics.hidden,true);assert.equal(nodes.pbVolume.textContent,'—');
});

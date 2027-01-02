import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {initializeProducts,advanceProducts,publicProduct,pollProducts,readProducts} from './products.mjs';
import handler from './handler.mjs';
const seed=JSON.parse(readFileSync('data/seed.json')),initial=JSON.parse(readFileSync('data/first-snapshot.json')).raw,t=Date.parse('2027-01-01T01:30:00+08:00');
const initialState=()=>initializeProducts(seed,initial);
const snaps=(at,season,rows)=>Object.fromEntries(['AP','NA','EU'].map(s=>[s,{at,season,rows:rows[s]??[],totalPages:100}]));
const tw=seed.members.filter(m=>m.country==='TW').slice(0,10);
test('prior true rank evidence only, pending quotes never invent 100 or historical candles',()=>{
 const p=initialState();assert.equal(p.products.JS5.references.AP.rank,117);assert.equal(p.products.SHAXY.references.AP.rank,436);
 for(const k of ['JS5','SHAXY','TW10']){const v=publicProduct(p,k,t);assert.equal(v.phase,'pre-ipo');assert.equal(v.price,null);assert.deepEqual(v.history,[]);}
 const n=advanceProducts(seed,p,snaps(t,158,{AP:[{name:'js5',rank:1},{name:'Shaxy',rank:1}]}),t);assert.ok(Object.values(n.products).every(p=>p.price===null&&p.listing===null));
});
test('JS5 and Shaxy list only verified new season, targeted page, fair repricing and stale hold',()=>{
 const raw=snaps(t,159,{AP:[{name:'js5',rank:100}]});
 const n=advanceProducts(seed,initialState(),raw,t,{SHAXY:{AP:{season:159,at:t,rows:[{name:'Shaxy',rank:436}]}}});for(const k of ['JS5','SHAXY']){const p=publicProduct(n,k,t);assert.equal(p.price,100);assert.equal(p.listing.initialPrice,100);assert.equal(p.listing.season,159);assert.equal(p.history.length,1);}
 const t2=t+300000,m=advanceProducts(seed,n,snaps(t2,159,{AP:[{name:'js5',rank:90}]}),t2);assert.ok(m.products.JS5.price>100);assert.ok(m.products.JS5.price<=103.00001);assert.equal(m.products.SHAXY.status,'stale');assert.equal(m.products.SHAXY.price,100);assert.equal(m.products.SHAXY.history.length,1);
 const ambiguous=advanceProducts(seed,initialState(),snaps(t,159,{AP:[{name:'js5',rank:100},{name:'js5',rank:101}]}),t);assert.equal(ambiguous.products.JS5.price,null);
});
test('TW10 unique TW names only, fixed monthly membership, continuity when month rolls',()=>{
 let rows=tw.map((m,i)=>({name:m.lookup,rank:10+i}));rows.push({name:'Sooni',rank:1});
 const pre=advanceProducts(seed,initialState(),snaps(t,159,{AP:rows.slice(0,9)}),t);assert.equal(pre.products.TW10.price,null);
 const n=advanceProducts(seed,pre,snaps(t+1,159,{AP:rows}),t+1),p=n.products.TW10;assert.equal(p.price,100);assert.equal(p.constituents.length,10);assert.ok(p.constituents.every(c=>tw.some(m=>m.id===c.id)));
 const added=seed.members.filter(m=>m.country==='TW')[15],t2=t+300000,m=advanceProducts(seed,n,snaps(t2,159,{AP:[...rows,{name:added.lookup,rank:2}]}),t2);assert.deepEqual(m.products.TW10.constituents.map(x=>x.id),p.constituents.map(x=>x.id));
 const next=Date.parse('2027-02-01T01:30:00+08:00'),z=advanceProducts(seed,m,snaps(next,160,{AP:[...rows,{name:added.lookup,rank:2}]}),next);assert.equal(z.products.TW10.price,m.products.TW10.price);assert.ok(z.products.TW10.constituents.some(c=>c.id===added.id));
});
test('durable state CAS and real public routes without editing existing tables',async()=>{
 const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE gx_state(id INTEGER PRIMARY KEY,at INTEGER,payload TEXT); INSERT INTO gx_state VALUES(1,1,\'untouched\')');
 const env={DB:{prepare(sql){let args=[];return {bind(...v){args=v;return this},async first(){return db.prepare(sql).get(...args)||null},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}}};
 await pollProducts(env,seed,snaps(t,159,{AP:[{name:'js5',rank:100}]}),t,{},initial);const stored=await readProducts(env,seed,initial);assert.equal(stored.products.JS5.price,100);assert.equal(db.prepare('SELECT payload FROM gx_state').get().payload,'untouched');
 const result=await handler.fetch(new Request('https://test.example/api/products'),env,null),v=await result.json();assert.equal(v.asOf,t);assert.equal(v.products.JS5.phase,'listed');assert.equal(v.products.JS5.at,t);assert.equal(v.products.TW10.price,null);
 for(const k of ['JS5','SHAXY','TW10']){const r=await handler.fetch(new Request('https://test.example/stock/'+k),env,null),s=await r.text();assert.equal(r.status,200);assert.match(s,/K線分析/);assert.match(s,/MA5/);new Function(s.match(/<script>([\s\S]+)<\/script>/)[1]);}
 const s=await(await handler.fetch(new Request('https://test.example/stocks'),env,null)).text();for(const k of ['JS5','SHAXY','TW10'])assert.ok(s.includes('/stock/'+k));
});
test('directory balances six listings as two desktop rows and three mobile rows',async()=>{
 const s=await(await handler.fetch(new Request('https://test.example/stocks'),{},null)).text();
 const list=s.match(/const stockDirectory=\[([^\]]+)\]/)[1];
 assert.deepEqual([...list.matchAll(/symbol:'([^']+)'/g)].map(x=>x[1]),['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10']);
 assert.match(s,/\.stock-directory-list\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\);/);
 assert.match(s,/@media\(max-width:680px\)\{\.stock-directory-list\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);/);
 assert.match(s,/\.stock-directory-card\{display:flex;flex-direction:column;min-width:0;overflow-wrap:anywhere;/);
 assert.match(s,/\.directory-bottom\{gap:5px;flex-wrap:wrap;/);
 new Function(s.match(/<script>([\s\S]+)<\/script>/)[1]);
});
test('six individual stock trade links populate correct symbol and side without auto-submission',async()=>{
 const get=async k=>await(await handler.fetch(new Request('https://test.example/stock/'+k),{},null)).text();
 const destination='https://hs-global-indices.chi860528.workers.dev/holders';
 for(const k of ['NAGI','NAGIR','JS5','SHAXY','TW10']){
  const s=await get(k),helper=s.match(/function setTradeLinks\(symbol\)\{[^}]+\}/)[0],nodes={tradeBuy:{},tradeSell:{},tradeEntry:{hidden:true}};
  const run=new Function('$','symbol',helper+';setTradeLinks(symbol);');run(id=>nodes[id],k);
  for(const [side,node] of [['buy',nodes.tradeBuy],['sell',nodes.tradeSell]]){const u=new URL(node.href);assert.equal(u.origin+u.pathname,destination);assert.deepEqual(Object.fromEntries(u.searchParams),{view:'trade',symbol:k,side});}
  assert.equal(nodes.tradeEntry.hidden,false);assert.match(s,/確認後才送出/);assert.match(s,/\.trade-entry\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  if(['NAGI','NAGIR'].includes(k))assert.match(s,/setTradeLinks\(s==="inverse"\?"NAGIR":"NAGI"\)/);
 }
 const s=await get('NAGIL');assert.ok(s.includes(destination+'?view=trade&amp;symbol=NAGIL&amp;side=buy'));assert.ok(s.includes(destination+'?view=trade&amp;symbol=NAGIL&amp;side=sell'));assert.match(s,/if\(productMode\)\{document\.getElementById\('tradeEntry'\)\.hidden=false;/);
});
test('daily K uses Taipei calendar buckets despite variable first observation times; missing day breaks MA',async()=>{
 const html=await(await handler.fetch(new Request('https://test.example/stock/JS5'),{},null)).text();
 const a=html.indexOf('function productDailyBars'),b=html.indexOf('function draw',a);
 const helper=new Function(html.slice(a,b)+';return {productDailyBars,productMA};')();
 const rows=Array.from({length:5},(_,i)=>({day:'2027-01-0'+(i+1),at:Date.parse('2027-01-0'+(i+1)+'T0'+(i+1)+':02:33+08:00'),o:100+i,h:105+i,l:95+i,c:100+i}));
 const bars=helper.productDailyBars(rows);
 assert.equal(bars[0].at,Date.parse('2027-01-01T00:00:00+08:00'));
 assert.equal(bars.at(-1).at-bars[0].at,4*86400000);
 assert.equal(rows[0].at,Date.parse('2027-01-01T01:02:33+08:00'));
 assert.equal(helper.productMA(bars,1440,5).at(-1),102);
 const broken=helper.productDailyBars([...rows.slice(0,4),{...rows[4],day:'2027-01-06'}]);
 assert.equal(helper.productMA(broken,1440,5).at(-1),null);
 assert.match(html,/rawOHLC\?bars\[0\]\.o:pts\[0\]\.v/);
 assert.match(html,/Math\.min\(\.\.\.vals,\.\.\.maVals,base\)/);
});
test('all quote templates default current intraday and selectable daily history, 15-day scope, no visible monthly-K button',async()=>{
 for(const k of ['NAGI','NAGIR','NAGIL','JS5','SHAXY','TW10']){
  const s=await(await handler.fetch(new Request('https://test.example/stock/'+k),{},null)).text();
  assert.match(s,k==='NAGI'||k==='NAGIR'?/id="quoteTab" class="active"/:/<button[^>]*(?:data-view="quote" class="active"|class="tab active" data-view="quote")/);
  assert.match(s,/<button[^>]*(?:data-min="1440" class="active"|class="tab active" data-min="1440")/);
  assert.doesNotMatch(s,/<button[^>]*>[^<]*(?:月K|月線)[^<]*<\/button>/);
  if(k==='NAGI'||k==='NAGIR'){assert.match(s,/data-history-days="15" class="active"/);assert.match(s,/rangeDays=15;/);}
  if(k==='NAGIL')assert.match(s,/class="tab active" data-days="15"/);
 }
});
test('paused market and pre-IPO leveraged quote labels do not misrepresent collector time as valid price',async()=>{
 const s=await(await handler.fetch(new Request('https://test.example/stock/NAGIL'),{},null)).text();
 assert.match(s,/const allPaused=Object\.values\(data\.indices\)\.every\(x=>x\.status==='paused'\)/);
 assert.match(s,/行情暫停｜最近檢查/);
 assert.match(s,/正2行情暫停｜末次有效觀測/);
 assert.match(s,/clock\(isLever&&lq\.status!=='active'&&Number\.isFinite\(lq\.at\)\?lq\.at:\(data\.ladderAt\?\?data\.asOf\)\)/);
 assert.match(s,/lq\.status==='active'\?' ｜ 正2報價 '\+clock\(lq\.at\)/);
 assert.match(s,/上市前參考行情/);
});
test('existing left-top exchange branding navigates to canonical lobby on every public market template',()=>{
 for(const file of ['page.html','product.html','stock.html']){
  const html=readFileSync('worker/'+file,'utf8');
  assert.match(html,/<a class="exchange-brand" href="\/" aria-label="爐石全球交易所首頁"[^>]*>[\s\S]*?<svg class="exchange-emblem"[\s\S]*?<span>Hearthstone Global Exchange<\/span><span>爐石全球交易所<\/span>/);
  assert.equal((html.match(/class="exchange-brand"/g)||[]).length,1);
 }
});
test('market navigation has one primary directory destination, direct directory access from old stock templates, and no redundant lobby link',()=>{
 const main=readFileSync('worker/page.html','utf8'),stock=readFileSync('worker/stock.html','utf8'),product=readFileSync('worker/product.html','utf8');
 assert(!main.includes('個股行情 ↗</a></header>'));assert(!main.includes('返回六大指數</a>'));
 assert(stock.includes('class="market-directory-link" href="/stocks"'));assert(product.includes('<nav class="nav"><a href="/stocks">個股行情</a>'));
 for(const page of [main,stock,product])assert(page.includes('text-decoration:none!important')&&page.includes('.exchange-brand:hover .exchange-emblem'));
});
test('regional capture disclosure and held linked rank markers remain truthful during season reset',async()=>{
 const s=await(await handler.fetch(new Request('https://test.example/'),{},null)).text();
 assert.match(s,/三服資料狀態/);
 assert.match(s,/regionObservations/);
 assert.match(s,/regionSeasons:data\.regionSeasons/);
 assert.match(s,/r\.season===context\.regionSeasons\[s\]/);
 assert.match(s,/constituentTable\.isCurrentRank\(m,s,context\)/);
 assert.match(s,/比較觀測（非正2曝險）/);
});
test('paused index does not show zero change as an actual session return and empty market clears moving averages',async()=>{
 const s=await(await handler.fetch(new Request('https://test.example/'),{},null)).text();
 assert.match(s,/x\.status==='paused'\?'—｜無有效新觀測'/);
 assert.match(s,/g\.status==='paused'\?'—｜待有效觀測'/);
 assert.match(s,/不繪製虛構走勢/);
 assert.match(s,/for\(const n of \[5,10,20\]\)\$\('ma'\+n\)\.textContent='—';return/);
});
test('TW10 waits for ten SAME new-season Taiwan names across rollover; old basket and series carry forward',()=>{
 const rows=tw.map((m,i)=>({name:m.lookup,rank:i+10})),initial=advanceProducts(seed,initialState(),snaps(t,159,{AP:rows}),t);
 const prev=advanceProducts(seed,initial,snaps(t+300000,159,{AP:rows.map(r=>({...r,rank:r.rank-2}))}),t+300000);
 const original=prev.products.TW10;
 // Emulate persisted older state without the newly explicit selectionSeason.
 delete original.selectionSeason;
 const next=Date.parse('2027-02-01T00:05:00+08:00');
 const old=advanceProducts(seed,prev,snaps(next,159,{NA:rows}),next).products.TW10;
 assert.equal(old.selectionSeason,159);assert.equal(old.status,'stale');assert.equal(old.candidateCount,0);assert.equal(old.coverage,0);assert.equal(old.selectionWaiting,true);
 assert.equal(old.price,original.price);assert.deepEqual(old.history,original.history);assert.deepEqual(old.daily,original.daily);
 assert.ok(old.constituents.every(c=>c.status==='unobserved'));
 const raw=snaps(next+1,159,{NA:rows});raw.AP={at:next+1,season:160,rows:rows.slice(0,9)};
 const waiting=advanceProducts(seed,prev,raw,next+1);
 assert.equal(waiting.products.TW10.candidateCount,9);assert.equal(waiting.products.TW10.candidateSeason,160);assert.equal(waiting.products.TW10.selectionMonth,'2027-01');
 const fresh=snaps(next+2,159,{NA:rows});fresh.AP={at:next+2,season:160,rows:rows.slice(0,9)};fresh.EU={at:next+2,season:160,rows:[rows[0],rows[9]]};
 const selected=advanceProducts(seed,waiting,fresh,next+2).products.TW10;
 assert.equal(selected.selectionSeason,160);assert.equal(selected.selectionMonth,'2027-02');assert.equal(selected.selectionWaiting,false);assert.equal(selected.coverage,10);
 assert.equal(selected.price,original.price);assert.equal(selected.prevClose,original.price);assert.deepEqual(selected.listing,original.listing);
 assert.ok(selected.constituents.every(c=>Object.values(c.regions).every(r=>r.season===160)));
});
test('replaying same JS5 and TW10 source timestamp does not append fictitious samples',()=>{
 const rows=tw.map((m,i)=>({name:m.lookup,rank:i+10}));rows.push({name:'js5',rank:100});
 const raw=snaps(t,159,{AP:rows}),a=advanceProducts(seed,initialState(),raw,t);
 const b=advanceProducts(seed,a,raw,t+300000);
 for(const k of ['JS5','TW10']){assert.equal(b.products[k].status,'stale');assert.deepEqual(b.products[k].history,a.products[k].history);assert.equal(b.products[k].price,a.products[k].price)}
 const c=advanceProducts(seed,b,snaps(t+300001,159,{AP:rows}),t+300001);
 for(const k of ['JS5','TW10']){assert.equal(c.products[k].status,'active');assert.equal(c.products[k].history.length,2)}
});

test('ETF candidate display reuses the qualified unique current-season roster, never publishing unknowns, stale names or trial prices',()=>{
 const watch=tw.slice(0,3);
 const raw=snaps(t,159,{AP:[...watch.map((m,i)=>({name:m.lookup,rank:i+3})),{name:'Unverified',rank:1}],EU:[{name:watch[2].lookup,rank:1}]});
 const pre=advanceProducts(seed,initialState(),raw,t),show=publicProduct(pre,'TW10',t);
 assert.equal(show.candidatesCurrent,true);
 assert.equal(show.candidateCount,3);
 assert.deepEqual(show.selectionCandidates.map(c=>c.name),[watch[2].name,watch[0].name,watch[1].name]);
 assert.deepEqual(show.selectionCandidates[0].regions,{AP:5,EU:1});
 assert.deepEqual(show.selectionBoards,{AP:4,NA:0,EU:1});
 assert.equal(show.price,null);assert.deepEqual(show.constituents,[]);
 const stale=publicProduct(pre,'TW10',t+720001);
 assert.equal(stale.candidatesCurrent,false);assert.equal(stale.selectionCandidates,undefined);
 const listed=advanceProducts(seed,pre,snaps(t+1,159,{AP:tw.map((m,i)=>({name:m.lookup,rank:1+i}))}),t+1);
 const full=publicProduct(listed,'TW10',t+1);
 assert.equal(full.price,100);assert.equal(full.selectionCandidates,undefined);assert.equal(full.constituents.length,10);
});

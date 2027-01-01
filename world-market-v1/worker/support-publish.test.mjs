import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';import {publishSupport,readSupport,sanitizeSupport} from './support-publish.mjs';import {initializeProducts,advanceProducts,publicProduct} from './products.mjs';import {readFileSync} from 'node:fs';
const names=['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'],t=Date.parse('2027-01-01T10:53:00+08:00');
const row=(k)=>{const up=k==='JS5'?1:k==='SHAXY'?2:k==='TW10'?3:0,pressure=up/(2+up);return {up,down:0,accounts:up,weightedUp:up,weightedDown:0,pressure,adjustment:k==='NAGIL'||k==='NAGIR'?0:.02*pressure,uid:'secret'}};
const support={at:t,enabled:true,listening:true,configured:names,symbols:Object.fromEntries(names.map(k=>[k,row(k)])),secret:'secret'};
test('independent six-product support authorized and anonymous, works with no rank quote',async()=>{
 const db=new DatabaseSync(':memory:'),key='S'.repeat(43),env={STOCK_PUBLISH_HASH:createHash('sha256').update(key).digest('hex'),DB:{prepare(sql){let args=[];return {bind(...v){args=v;return this},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)||null}}}}};
 const request=(auth=true,v=support)=>new Request('https://test.invalid/api/support-publish',{method:'POST',headers:{'content-type':'application/json',...(auth?{authorization:'Bearer '+key}:{})},body:JSON.stringify(v)});
 assert.equal((await publishSupport(request(false),env,t)).status,401);assert.equal((await publishSupport(request(),env,t)).status,200);const got=await readSupport(env,t);assert.equal(got.symbols.SHAXY.up,2);assert.equal(got.symbols.TW10.up,3);assert(!JSON.stringify(got).includes('secret'));assert.equal(got.fresh,true);assert.equal((await readSupport(env,t+121000)).fresh,false);
 assert.equal((await publishSupport(request(true,{...support,at:t-1}),env,t)).status,409);
 db.close();
});
test('pre-IPO popularity is visible without fictional quote; independent stock premium after true anchor',()=>{
 const seed=JSON.parse(readFileSync('data/seed.json')),initial=JSON.parse(readFileSync('data/first-snapshot.json')).raw,state=initializeProducts(seed,initial),v={...sanitizeSupport(support,t),fresh:true};
 const pending=advanceProducts(seed,state,{},t,{},null,v);
 for(const k of ['JS5','SHAXY','TW10']){const p=publicProduct(pending,k,t,v);assert.equal(p.price,null);assert.ok(p.popularity.up>0);assert.equal(p.history.length,0)}
 const raw={AP:{season:159,at:t+1000,rows:[{name:'js5',rank:100},{name:'Shaxy',rank:120}]}};
 const first=advanceProducts(seed,pending,raw,t+1000,{},null,v);assert.equal(first.products.JS5.price,100);
 raw.AP.at=t+2000;const next=advanceProducts(seed,first,raw,t+2000,{},null,v);assert.equal(next.products.JS5.fundamentalPrice,100);assert.ok(next.products.JS5.price>100);assert.ok(next.products.SHAXY.price>next.products.JS5.price);assert.equal(next.products.TW10.price,null);
 const stale=advanceProducts(seed,next,{},t+3000,{},null,v);assert.equal(stale.products.JS5.price,next.products.JS5.price);assert.equal(stale.products.JS5.history.length,next.products.JS5.history.length);
});
test('TW10 after real ten-name cohort: price adds own popularity, constituent fundamental unchanged; rebalance continuous',()=>{
 const seed=JSON.parse(readFileSync('data/seed.json')),initial=JSON.parse(readFileSync('data/first-snapshot.json')).raw,state=initializeProducts(seed,initial),v={...sanitizeSupport(support,t),fresh:true};
 const names=seed.members.filter(m=>m.country==='TW'&&m.type==='rank'&&!m.identityPolicy).slice(0,10);
 const rows=names.map((m,i)=>({name:m.lookup,rank:i+1})),raw={AP:{season:159,at:t+1000,rows}};
 const a=advanceProducts(seed,state,raw,t+1000,{},null,v);assert.equal(a.products.TW10.price,100);
 raw.AP.at=t+2000;const b=advanceProducts(seed,a,raw,t+2000,{},null,v);const p=b.products.TW10;
 assert.equal(p.fundamentalPrice,100);assert.ok(p.price>100);assert.equal(p.supportAdjustment,.02*3/5);assert.ok(p.constituents.every(c=>c.price===100));
 const next=Date.parse('2027-02-01T00:10:00+08:00');const r={AP:{season:160,at:next,rows}};
 const c=advanceProducts(seed,b,r,next,{},null,null);assert.equal(c.products.TW10.price,p.price);assert.equal(c.products.TW10.fundamentalPrice,100);assert.equal(c.products.TW10.listing.seriesId,p.listing.seriesId);
});

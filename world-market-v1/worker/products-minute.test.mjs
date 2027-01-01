import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {SEED} from './generated.mjs';
import {advanceProducts,initializeProducts,pollProducts,publicProduct,refreshProductQuotes} from './products.mjs';

const min=60000, t=Date.parse('2027-01-01T21:00:09+08:00');
const keys=['JS5','SHAXY','TW10'];
const tw=SEED.members.filter(m=>m.country==='TW'&&m.type==='rank'&&!m.identityPolicy&&!['js5','Shaxy'].includes(m.lookup)).slice(0,10);
const rows=[...tw.map((m,i)=>({name:m.lookup,rank:i+5})),{name:'js5',rank:101},{name:'Shaxy',rank:203}];
const snapshot=(at,list=rows)=>({AP:{at,season:159,rows:list}});
const signal=(at,rates=[.01,-.01,.005],expiresAt)=>({
 at,enabled:true,listening:true,fresh:true,configured:keys,monitoring:keys,
 symbols:Object.fromEntries(keys.map((k,i)=>[k,{adjustment:rates[i],expiresAt}]))
});
function store(test){
 const db=new DatabaseSync(':memory:');
 test.after(()=>db.close());
 const env={DB:{prepare(sql){
  let args=[];
  return {
   bind(...values){args=values;return this},
   async first(){return db.prepare(sql).get(...args)??null},
   async run(){
    if(env.beforeWrite&&/^(UPDATE|INSERT)/.test(sql)){
     const fn=env.beforeWrite;delete env.beforeWrite;
     await fn();
    }
    return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}};
   }
  };
 }}};
 const row=()=>db.prepare('SELECT at,payload FROM gx_products WHERE id=1').get();
 const read=()=>JSON.parse(row().payload);
 const replace=state=>db.prepare('UPDATE gx_products SET at=?,payload=? WHERE id=1').run(state.at,JSON.stringify(state));
 const collect=(at,list=rows,support=null)=>pollProducts(env,SEED,snapshot(at,list),at,{}, {},null,support);
 const update=(at,support=signal(at))=>refreshProductQuotes(env,at,support);
 return {env,row,read,replace,collect,update};
}
test('four quotes, one ladder. Independent support never compounds or advances rank times',async test=>{
 const {collect,update,read,row}=store(test);
 assert.equal(await update(t+min),false);
 await collect(t);
 const before=read();
 assert.equal(await update(t+10000),false);
 for(const i of [1,2,3,4]){
  const now=t+i*min;
  assert.equal(await update(now),true);
  assert.equal(await update(now+3000,signal(now,[0,0,0])),false);
  const x=read();
  assert.equal(row().at,t);assert.equal(x.at,t);assert.equal(x.quoteAt,now);
  assert.deepEqual(x.products.TW10.constituents,before.products.TW10.constituents);
  for(const [j,k] of keys.entries()){
   const p=x.products[k],view=publicProduct(x,k,now);
   assert.deepEqual(p.regions,before.products[k].regions);
   assert.deepEqual(p.fair,before.products[k].fair);
   assert.equal(p.history.length,i+1);assert.equal(p.daily.length,1);
   assert.equal(p.fundamentalPrice,100);
   assert.ok(Math.abs(p.price-[101,99,100.5][j])<1e-8);
   assert.equal(p.daily[0].c,p.price);assert.equal(p.history.at(-1).v,p.price);
   assert.equal(view.at,now);assert.equal(view.asOf,now);assert.equal(view.ladderAt,t);
   assert.equal(publicProduct(x,k,t+720001).status,'stale');
  }
 }
 const prior=row();
 for(const i of [2,5,6,1441])assert.equal(await update(t+i*min),false);
 assert.deepEqual(row(),prior);
 await collect(t+5*min);
 assert.equal(read().quoteAt,undefined);
 assert.equal(read().products.JS5.history.length,6);
 assert.equal(await update(t+6*min),true);
});
test('mixed snapshot preserves pending trial clocks and never gives stale products new quotes',async test=>{
 const {collect,update,read,row}=store(test);
 await collect(t,[]);
 const before=row();
 assert.equal(await update(t+min),false);assert.deepEqual(row(),before);
 await collect(t+5*min,rows.slice(-1));
 const prior=read();
 assert.equal(await update(t+6*min),true);
 for(const k of ['JS5','TW10']){
  assert.deepEqual(prior.products[k],read().products[k]);
  const p=publicProduct(read(),k,t+6*min);
  assert.equal(p.asOf,t+5*min);assert.equal(p.ladderAt,t+5*min);assert.equal(p.at,null);
  assert.equal(p.status,'pending');assert.equal(p.price,null);
 }
 assert.equal(publicProduct(read(),'SHAXY',t+6*min).asOf,t+6*min);
 await collect(t+10*min,rows.slice(-2,-1));
 const stale=read().products.SHAXY;assert.equal(stale.status,'stale');
 assert.equal(await update(t+11*min),true);
 assert.deepEqual(read().products.SHAXY,stale);
});
test('the full scan can cross the minute boundary but cannot extend any original rank lifetime',async test=>{
 const {collect,update,read,replace}=store(test);
 await collect(t);
 const observed=t-11000;
 replace(advanceProducts(SEED,initializeProducts(SEED,{}),snapshot(observed),t));
 assert.equal(await update(t+min),true);
 for(const k of keys){
  const state=read();
  assert.equal(publicProduct(state,k,observed+720000).status,'active');
  assert.equal(publicProduct(state,k,observed+720001).status,'stale');
 }
 const midnight=Date.parse('2027-01-02T00:00:02+08:00');
 replace(advanceProducts(SEED,initializeProducts(SEED,{}),snapshot(midnight-3000),midnight));
 assert.equal(await update(midnight+min),false);
});
test('expired rank, failed collection, or missing fundamental means no repricing',async test=>{
 const {env,collect,update,read,replace,row}=store(test);
 await collect(t);
 const stale=advanceProducts(SEED,initializeProducts(SEED,{}),snapshot(t-12*min),t);
 replace(stale);
 const original=row();assert.equal(await update(t+min),false);assert.deepEqual(row(),original);
 await collect(t+5*min,[]);
 assert.equal(await update(t+6*min),false);
 await collect(t+10*min);
 const x=read();
 for(const k of keys)delete x.products[k].fundamentalPrice;
 replace(x);
 assert.equal(await refreshProductQuotes(env,t+11*min,signal(t+11*min)),false);
});
test('support outage holds the last observed premium until its original deadline',async test=>{
 const {collect,update,read}=store(test);
 await collect(t);
 await update(t+min,signal(t+min,[.01,.01,.01],t+4*min));
 await update(t+3*min+1,null);
 for(const k of keys){
  const p=publicProduct(read(),k,t+3*min+1);
  assert.equal(p.price,101);assert.equal(p.supportState,'held');
  assert.equal(p.supportAppliedAt,t+min);
 }
 await update(t+4*min,null);
 for(const k of keys){
  const p=publicProduct(read(),k,t+4*min);
  assert.equal(p.price,100);assert.equal(p.supportState,'expired');
 }
});
test('a concurrent minute wins only once and cannot overwrite a newer ladder',async test=>{
 const {collect,update,read,env}=store(test);
 await collect(t);
 const writes=await Promise.all([update(t+min),update(t+min+200)]);
 assert.equal(writes.filter(Boolean).length,1);
 assert.equal(read().products.JS5.history.length,2);
 env.beforeWrite=()=>collect(t+5*min);
 assert.equal(await update(t+4*min),false);
 assert.equal(read().at,t+5*min);assert.equal(read().quoteAt,undefined);
 assert.equal(read().products.JS5.history.length,3);
});
test('ladder commits preserve an intervening minute candle and reject delayed polls',async test=>{
 const {collect,update,read,row,env}=store(test);
 await collect(t);
 env.beforeWrite=()=>update(t+4*min);
 await collect(t+5*min);
 assert.deepEqual(read().products.JS5.history.map(p=>p.at),[t,t+4*min,t+5*min]);
 await update(t+6*min);
 const before=row();
 await collect(t+5*min+5000);
 assert.deepEqual(row(),before);
});
test('minute quotes preserve 24 hours in full and retain the five-day chart in a bounded product row',async test=>{
 const {collect,update,read,row,replace}=store(test);
 await collect(t);
 const x=read();
 for(const p of Object.values(x.products)){
  p.history=Array.from({length:6*1440},(_,i)=>({at:t-(6*1440-1-i)*min,v:100.23456789123456}));
 }
 replace(x);
 assert.equal(await update(t+min),true);
 assert.ok(Buffer.byteLength(row().payload)<500000);
 for(const p of Object.values(read().products)){
  assert.ok(p.history.length<=2880);
  assert.ok(p.history[0].at<=t-5*1440*min);
  assert.equal(p.history.filter(h=>h.at>t+min-1440*min).length,1440);
  assert.ok(p.history.every((h,i)=>!i||h.at>p.history[i-1].at&&h.at-p.history[i-1].at<=5*min));
  assert.ok(p.history.at(-1).at-p.history[0].at>=24*60*min);
 }
});

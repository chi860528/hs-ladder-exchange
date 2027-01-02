// Offline test only. The account, feed, keys and prior database are synthetic.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHmac,randomBytes,randomUUID} from 'node:crypto';
import worker from '../dist/server/index.js';
const db=new DatabaseSync(':memory:');
const migrations=new URL('../drizzle/',import.meta.url);
for(const file of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort()){
 db.exec(readFileSync(new URL(file,migrations),'utf8'));
}
const originalFetch=globalThis.fetch,originalNow=Date.now;
const now=Date.parse('2027-01-06T12:00:00+08:00'),at=now-310000;
Date.now=()=>now;
const live='https://nagi-market-live.bloomycocoa1024.chatgpt.site',other='https://fixture.invalid';
const market='https://hs-global-indices.chi860528.workers.dev';
const secret=randomBytes(32).toString('hex'),account='1'.repeat(64);
const payload=Buffer.from(JSON.stringify({v:1,account,iat:now-100,exp:now+899900,nonce:'fixture'})).toString('base64url');
const auth='Bearer '+payload+'.'+createHmac('sha256',secret).update('paper-v1:session:'+payload).digest('base64url');
let legacyReads=0;
function prepare(sql,args=[]){
 const q=db.prepare(sql);
 if(sql.includes('FROM market_feed'))legacyReads++;
 return {bind:(...p)=>prepare(sql,p),first:async()=>q.get(...args)??null,
  all:async()=>({results:q.all(...args)}),run:async()=>({meta:{changes:q.run(...args).changes}})};
}
const env={DB:{prepare,async batch(statements){
 db.exec('BEGIN');
 try{const out=[];for(const s of statements)out.push(await s.run());db.exec('COMMIT');return out}
 catch(e){db.exec('ROLLBACK');throw e}
}},PUBLISH_KEY_SHA256:secret};
function good(t=at){
 const regions=[{region:'AP',status:'found',rank:5,weight:1,observedAt:t},
  {region:'US',status:'notFound',rank:null,weight:0,observedAt:null},
  {region:'EU',status:'unavailable',rank:null,weight:0,observedAt:null}];
 return {source:'official-ladder-v1',syncedAt:t,feed:{season:159,fresh:true,quoteAt:t,observedAt:t,
  inverseSeriesId:'159:'+(t-1000),long:{price:103.41,rankContribution:3.11,crowdContribution:.30},inverse:{price:96.59},regions}};
}
const summary={collector:'recent',storage:'connected',asOf:at,linked:{symbol:'NAGIL',phase:'listed',status:'active',
 listing:{seriesId:'NAGI2-IPO-2027',initialPrice:54.08,season:159,at:at-1000,shareExposure:2,indexExposure:0},
 stockExposure:2,indexExposure:0,quoteSeason:159,at,price:55.55},
 members:[{id:'H037',lookup:'Nagitololz',status:'pending-season',ranks:{}}],
 regionObservations:{AP:{season:159,status:'observed',rows:28,at}}};
const products={asOf:at,products:{JS5:{symbol:'JS5',at,phase:'listed',status:'active',price:100.38,
 quoteSeason:159,listing:{seriesId:'JS5:159',initialPrice:100,at,season:159}}}};
let current=good(),calls=[],offline=false;
async function get(url,init){
 assert.equal(init.cache,'no-store');assert.equal(init.redirect,'error');
 assert.equal(init.headers,undefined);assert.equal(typeof url,'string');
 calls.push(url);
 if(offline)return new Response(null,{status:503});
 switch(url){
  case market+'/api/market':return Response.json(current);
  case market+'/api/summary':return Response.json(summary);
  case market+'/api/products':return Response.json(products);
  default:throw Error('unexpected URL');
 }
}
const local={...env,MARKET_FETCH:get};
async function request(path,{bindings=local,origin=other,body,expected=200,authorized=false}={}){
 const r=await worker.fetch(new Request(origin+'/api/'+path,{headers:{origin,'content-type':'application/json',...(authorized?{authorization:auth}:{})},
  ...(body?{method:'POST',body:JSON.stringify(body)}:{})}),bindings);
 const data=await r.json();
 assert.equal(r.status,expected,path+' '+r.status+' '+JSON.stringify(data));
 return data;
}
const book=(symbol,opts)=>request('exchange/book?symbol='+symbol,opts);
try{
 db.prepare('INSERT INTO market_feed VALUES(1,?,?,?)').run(now,now,JSON.stringify({...good(now).feed,long:{price:81}}));
 db.prepare('INSERT INTO paper_accounts(account_id,balance_cents,positions_json,created_at) VALUES(?,?,?,?)').run(account,10000000,'{}',at);
 db.prepare("INSERT INTO paper_credit_approval(account_id,status,financing_cents,revision,requested_at,updated_at) VALUES(?,'approved',1000000,2,?,?)").run(account,at,at);
 db.exec("INSERT INTO paper_daytrade_policy(symbol,enabled) VALUES('NAGI',1); INSERT INTO paper_margin_policy(symbol,financing,margin_short,borrow) VALUES('NAGI',1,0,0)");
 globalThis.fetch=get;
 const expected={priceCents:10341,at,rankContribution:3.11,crowdContribution:.30};
 assert.deepEqual((await book('NAGI',{bindings:env,origin:live})).reference,expected);
 assert.equal(env.NATIVE_MARKET,undefined);
 assert.deepEqual((await book('NAGI',{bindings:{...env,NATIVE_MARKET:true}})).reference,expected);
 globalThis.fetch=async()=>{throw Error('internal request left the Worker')};
 assert.deepEqual((await book('NAGIR')).reference,{priceCents:9659,at});
 assert.equal((await book('NAGIL')).reference.priceCents,5555);
 summary.linked.listing.initialPrice=100;
 assert.equal((await book('NAGI2')).reference,null);
 summary.linked.listing.initialPrice=54.08;
 assert.equal((await book('JS5')).reference.priceCents,10038);
 // New region membership is retained when one board is missing. Partial
 // individual quotes require a current weighted observation; forged/stale ones do not trade.
 const oldPart=structuredClone(products),partial=products.products.JS5;
 partial.status='partial';partial.pricingServers=['AP','NA'];
 partial.regions={AP:{rank:90,season:159,at,status:'active'},NA:{rank:73,season:159,at:at-100,status:'unobserved'}};
 partial.ladderAt=at;partial.asOf=at;products.ladderAt=at;
 assert.equal((await book('JS5')).reference.priceCents,10038);
 for(const change of [p=>p.regions.AP.status='unobserved',p=>p.regions.AP.at=now-720001,p=>p.regions.AP.season=158,p=>p.pricingServers=['AP','AP'],p=>p.regions.AP.rank=null]){
  const before=structuredClone(partial);change(partial);
  assert.equal((await book('JS5')).reference,null);
  for(const k of Object.keys(partial))delete partial[k];Object.assign(partial,before);
 }
 delete products.ladderAt;products.products=oldPart.products;

 calls=[];
 const view=await request('paper/account',{authorized:true});
 assert.deepEqual(view.products.slice(0,4).map(x=>x.cents),[10341,9659,5555,10038]);
 assert.deepEqual(calls.sort(),['market','products','summary'].map(name=>market+'/api/'+name));
 // A minute quote is tradable only for the remaining life of its source.
 for(const symbol of ['NAGI2','JS5','SHAXY','TW10']){
  const leveraged=symbol==='NAGI2',ttl=leveraged?480000:720000;
  const packet=leveraged?summary:products,original=structuredClone(packet);
  const ladderAt=now-ttl+10000,quoteAt=ladderAt+60000;
  packet.ladderAt=ladderAt;packet.asOf=quoteAt;
  if(!leveraged)packet.products[symbol]={...structuredClone(packet.products.JS5),symbol,
   ladderAt,asOf:quoteAt,listing:{seriesId:symbol+':159',initialPrice:100,season:159,at:ladderAt-1}};
  const item=leveraged?packet.linked:packet.products[symbol];
  item.at=quoteAt;item.listing.at=ladderAt-1;
  assert.equal((await book(symbol)).reference.at,quoteAt);
  const preview=await request('paper/preview',{authorized:true,bindings:{...local,LEGACY_DIRECT_SPOT_TEST_ONLY:'1'},
   body:{symbol,side:'buy',quantity:1}});
  assert.equal(preview.quoteAt,quoteAt);
  assert.equal(preview.expiresAt,now+10000);
  item.listing.at=now-1000000;
  for(const invalid of [null,now-ttl-1,quoteAt+1,now+1]){
   packet.ladderAt=invalid;
   if(!leveraged)item.ladderAt=invalid;
   const denied=await book(symbol);
   assert.equal(denied.reference,null);assert.equal(denied.trial,undefined);
  }
  if(!leveraged){
   packet.ladderAt=ladderAt;
   item.ladderAt=ladderAt-1;assert.equal((await book(symbol)).reference,null);
   delete item.ladderAt;assert.equal((await book(symbol)).reference,null);
  }
  delete packet.ladderAt;Object.assign(packet,original);
 }
 const previews=async remaining=>{
  for(const [route,action,bindings] of [
    ['paper/daytrade/preview',{side:'sell_first'},local],
    ['paper/margin/preview',{action:'finance_buy'},local],
    ['paper/preview',{side:'buy'},{...local,LEGACY_DIRECT_SPOT_TEST_ONLY:'1'}]
   ]){
   const p=await request(route,{authorized:true,bindings,body:{symbol:'NAGI',quantity:1,...action}});
   assert.equal(p.expiresAt,now+remaining,route);
  }
 };
 await previews(30000);
 current=good(now-710000);await previews(10000);
 current=good(now-720000);assert.equal((await book('NAGI')).reference.priceCents,10341);
 for(const change of [
  (f,x)=>x.source='legacy',(f,x)=>x.syncedAt=now+1,(f,x)=>x.syncedAt=at-1,
  f=>f.fresh=false,f=>f.season=160,f=>f.season=158,f=>f.quoteAt=at-1,
  f=>f.observedAt=at-500,f=>f.regions[0].observedAt=at+1,f=>f.regions[0].season=158,
  f=>f.regions[0].weight=0,f=>f.regions[0].rank=0,f=>f.regions[0].rank=1.5,f=>f.regions[0].status='unavailable',
  f=>f.regions[1].region='AP',f=>f.regions[1].region='XX',f=>f.regions=[],
  f=>f.inverseSeriesId='158:'+at,f=>f.inverseSeriesId='159:'+(at+1),f=>f.inverseSeriesId='159:0',
  f=>f.inverse.price=null,f=>f.long.price=0,f=>f.settlement={openedAt:null}
 ]){
  current=good();change(current.feed,current);
  const invalid=await book('NAGI');
  assert.equal(invalid.reference,null,String(change));assert.equal(invalid.trial,undefined);
 }
 for(const missed of [good(now-720001),null,good()]){
  current=missed;offline=!!missed?.feed&&missed.feed.quoteAt===at;
  for(const symbol of ['NAGI','NAGIR']){
   const rejected=await book(symbol);
   assert.equal(rejected.reference,null);assert.equal(rejected.trial,undefined);
   await request('exchange/order',{authorized:true,expected:409,body:{symbol,side:'buy',quantity:1,orderId:randomUUID(),priceCents:10000,trialSeason:159}});
  }
 }
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM exchange_orders').get().n,0);
 assert.equal(legacyReads,0);
 current=good();offline=false;
 await request('exchange/order',{authorized:true,body:{symbol:'NAGI',side:'buy',quantity:1,orderId:randomUUID(),priceCents:10341}});
 assert.equal((await book('NAGI')).bids[0].priceCents,10341);
 assert.equal((await book('NAGI',{bindings:env})).reference.priceCents,8100);
 assert.ok(legacyReads>0);
 console.log('PASS native quotes, account snapshots, margin/daytrade preview TTL, stale rejection, book and isolated legacy mode');
}finally{Date.now=originalNow;globalThis.fetch=originalFetch;db.close()}

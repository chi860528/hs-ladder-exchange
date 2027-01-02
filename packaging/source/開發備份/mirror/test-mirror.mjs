import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {acceptBookSnapshot as canonicalAccept,readMirroredBook,readMirroredCapital} from './receiver.mjs';
import * as actualReceiver from '../全球行情/worker/receiver.mjs';
assert.equal(canonicalAccept,actualReceiver.acceptBookSnapshot);
assert.equal(readMirroredBook,actualReceiver.readMirroredBook);
assert.equal(readMirroredCapital,actualReceiver.readMirroredCapital);
const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const pub=await crypto.subtle.exportKey('jwk',pair.publicKey);
const key=await crypto.subtle.exportKey('jwk',pair.privateKey);
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const acceptBookSnapshot=(req,env)=>canonicalAccept(req,env,{verificationKey:pub});
const db=new DatabaseSync(':memory:');
function prepare(sql,args=[]){
 const q=db.prepare(sql);
 return {bind:(...values)=>prepare(sql,values),first:async()=>q.get(...args),run:async()=>({meta:{changes:q.run(...args).changes}})};
}
const env={DB:{prepare},PUBLIC_BOOK_SIGNING_JWK:JSON.stringify(key)};
const real=Date.now;
let now=Date.parse('2027-01-01T01:33:00+08:00'),price=10000,last,pushes=0;
Date.now=()=>now;
async function obBook(env,symbol,at){
 const trade={priceCents:price,at:at-1000,quantity:2,account:'private-account'};
 return {symbol,bids:[{priceCents:9000,quantity:23,orders:12,id:'private-order'}],asks:[],trades:[trade],
  lastTrade:trade,daily:{day:'2027-01-01',volume:2,count:1},reference:{priceCents:price,at:at-1000},asOf:at};
}
const push=async (url,init)=>{pushes++;last={url,init};return acceptBookSnapshot(new Request(url,init),env)};
const symbols=['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10'];
let legacy=false,invalidSource=false,issued=5000;
const totals=()=>symbols.map((symbol,i)=>({symbol,issued:issued+i,outstanding:issued+i-100,circulating:100+i,treasury:100}));
async function publicCapital(bindings,at){
 assert.equal(bindings.DB,env.DB);assert.equal(at,now);
 if(legacy||invalidSource)throw Error('capital read unavailable');
 return {products:totals()};
}
const mirrorBooks=new Function('obBook','fetch','publicCapital',source('sender.mjs')+'\nreturn mirrorBooks')(obBook,push,publicCapital);
async function send(path,replayed=false){
 let job;
 const ctx={waitUntil(p){job=p}};
 const field=['/api/exchange/issuer','/api/exchange/capital'].includes(path)?'record':'order';
 const res=Response.json({ok:true,replayed,[field]:{symbol:'NAGI2',id:'private-order'}});
 assert.equal(mirrorBooks(env,ctx,new Request('https://fixture.invalid'+path,{method:'POST'}),res),res);
 assert.equal((await res.json())[field].id,'private-order');
 await job;
}
const read=async symbol=>{const r=await readMirroredBook(new URL('https://fixture.invalid/api/public-book?symbol='+symbol),env);return r?await r.json():null};
const submit=async obj=>(await acceptBookSnapshot(new Request(last.url,{...last.init,body:JSON.stringify(obj)}),env)).status;
const resign=async snapshot=>({snapshot,proof:Buffer.from(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,
 new TextEncoder().encode('hs-public-book-v1\n'+JSON.stringify(snapshot)))).toString('base64')});
const mirrored=()=>readMirroredCapital(env);
try{
 assert.equal(await mirrored(),null);
 assert.equal(await read('NAGI'),null);
 await send('/api/publish');
 const first=JSON.parse(last.init.body);assert(!last.init.body.includes('private-'));
 // Only the isolated test caller injects a key. HTTP input and environment
 // values must not change the production receiver's verification key.
 const suppliedKey=new Request(last.url,{...last.init,body:JSON.stringify({...first,verificationKey:pub})});
 assert.equal((await canonicalAccept(suppliedKey,{...env,verificationKey:pub})).status,401);
 assert.deepEqual(first.snapshot.capital,totals());assert.deepEqual(await mirrored(),totals());
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM gx_public_capital').get().n,1);
 const forged=structuredClone(first);forged.snapshot.capital[0].circulating++;
 assert.equal(await submit(forged),401);
 assert.deepEqual(await mirrored(),totals());
 assert.equal(last.url,'https://hs-global-indices.chi860528.workers.dev/api/book-snapshot');
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM gx_public_book').get().n,6);
 assert.equal((await read('NAGIL')).symbol,'NAGIL');
 assert.equal((await read('NAGIR')).daily.volume,2);
 assert.equal(await submit(first),409);
 const tampered=structuredClone(first);tampered.snapshot.at++;
 assert.equal(await submit(tampered),401);
 tampered.snapshot.books[0].bids[0].id='private-id';
 tampered.proof=Buffer.from(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode('hs-public-book-v1\n'+JSON.stringify(tampered.snapshot)))).toString('base64');
 assert.equal(await submit(tampered),400);
 now+=500;price++;issued++;
 await send('/api/exchange/order');assert.deepEqual(await mirrored(),totals());
 assert.equal((await read('NAGIL')).lastTrade.priceCents,10001);
 assert.equal((await read('NAGI')).lastTrade.priceCents,10000);
 await send('/api/exchange/order',true);assert.equal(pushes,2);
 now+=500;price++;issued++;
 await send('/api/exchange/cancel');assert.deepEqual(await mirrored(),totals());
 assert.equal((await read('NAGIL')).lastTrade.priceCents,10002);
 assert.equal(await submit(first),409);
 assert.equal((await read('NAGIL')).lastTrade.priceCents,10002);
 for(const path of ['/api/exchange/capital','/api/exchange/issuer']){
  now+=500;price++;issued++;
  const sent=pushes;await send(path);assert.equal(pushes,sent+1);
  assert(!last.init.body.includes('private-'));
  const {snapshot}=JSON.parse(last.init.body);
  assert.equal(snapshot.books.length,1);assert.equal(snapshot.books[0].symbol,'NAGI2');
  assert.deepEqual(snapshot.capital,totals());assert.deepEqual(await mirrored(),totals());
  await send(path,true);assert.equal(pushes,sent+1);
 }
 // A delayed heartbeat can refresh another symbol's book but cannot rewind totals.
 const delayed=structuredClone(first.snapshot);
 delayed.at=now-10;
 for(const b of delayed.books)b.asOf=delayed.at;
 assert.equal(await submit(await resign(delayed)),200);assert.deepEqual(await mirrored(),totals());
 // Malformed optional extensions never enter storage or block the valid book.
 const basis=JSON.parse(last.init.body).snapshot;
 for(const corrupt of [
  rows=>rows.pop(),rows=>rows[1].symbol='NAGI',rows=>rows[2].symbol='NAGIL',rows=>rows[1].account='private-account',
  rows=>rows[0].issued++,rows=>rows[0].circulating=-1,rows=>rows[0].circulating=1.5,
  rows=>rows[0].circulating=rows[0].outstanding+1,rows=>rows[0].treasury='100',
  rows=>{rows[1].issued=100000001;rows[1].outstanding=99999901},rows=>rows[2]=null
 ]){
  const snapshot=structuredClone(basis);
  snapshot.at=++now;snapshot.books[0].asOf=now;corrupt(snapshot.capital);
  assert.equal(await submit(await resign(snapshot)),200);assert.deepEqual(await mirrored(),totals());
  assert.equal((await read('NAGIL')).asOf,now);
 }
 const lastGood=totals(),goodAt=db.prepare('SELECT as_of FROM gx_public_capital').get().as_of;
 for(const failMode of ['missing','invalid','storage']){
  now+=500;price++;issued++;
  legacy=failMode==='missing';invalidSource=failMode==='invalid';
  if(failMode==='storage')env.DB.prepare=sql=>{if(sql.includes('gx_public_capital'))throw Error('write unavailable');return prepare(sql)};
  await send('/api/publish');env.DB.prepare=prepare;
  assert.equal((await read('NAGI')).lastTrade.priceCents,price);
  assert.equal(Object.hasOwn(JSON.parse(last.init.body).snapshot,'capital'),failMode==='storage');
  assert(!last.init.body.includes('private-'));
  assert.deepEqual(await mirrored(),lastGood);
 }
 now=goodAt+90000;assert.deepEqual(await mirrored(),lastGood);
 now++;assert.equal(await mirrored(),null);assert.ok(await read('NAGI'));
 now+=90001;assert.equal(await read('NAGIL'),null);assert.equal(await submit(first),400);
 await send('/api/publish');assert.deepEqual(await mirrored(),totals());
 db.exec("UPDATE gx_public_capital SET payload='bad json'");assert.equal(await mirrored(),null);
 assert.ok(await read('NAGI'));
 console.log('PASS signed books and capital, heartbeat, order, issue, cancellation, filtering, replay, malformed, stale and optional storage failures');
}finally{Date.now=real;db.close()}

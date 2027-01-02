import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';import {readFileSync,readdirSync} from 'node:fs';import {createHash,createHmac} from 'node:crypto';import worker from '../dist/server/index.js';
const key='T'.repeat(43),hash=createHash('sha256').update(key).digest('hex'),origin='https://dummy.invalid',k='e'.repeat(64),now=Date.parse('2027-01-02T01:00:00+08:00'),open=Date.parse('2027-01-01T00:00:00+08:00');const realNow=Date.now,realFetch=globalThis.fetch;Date.now=()=>now;
const db=new DatabaseSync(':memory:');for(const n of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL('../drizzle/'+n,import.meta.url),'utf8'));
function stmt(s,args=[]){return {bind(...a){return stmt(s,a)},async run(){return {meta:{changes:Number(db.prepare(s).run(...args).changes)}}},async first(){return db.prepare(s).get(...args)||null},async all(){return{results:db.prepare(s).all(...args)}}}}
const env={LEGACY_DIRECT_SPOT_TEST_ONLY:'1',PUBLISH_KEY_SHA256:hash,DB:{prepare:stmt,async batch(s){db.exec('BEGIN');try{const r=[];for(const x of s)r.push(await x.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}}};
const raw=Buffer.from(JSON.stringify({v:1,account:k,iat:now-1000,exp:now+899000,nonce:'test'})).toString('base64url'),token=raw+'.'+createHmac('sha256',hash).update('paper-v1:session:'+raw).digest('base64url');
let productLoads=0,listed=false,stale=false,price=100;globalThis.fetch=async url=>{if(String(url).endsWith('/api/products'))productLoads++;if(String(url).endsWith('/api/products'))return Response.json({asOf:now-(stale?800000:1000),products:Object.fromEntries(['JS5','SHAXY','TW10'].map(symbol=>[symbol,{symbol,quoteSeason:159,phase:listed?'listed':'pre-ipo',status:listed?'active':'pending',price:listed?price:null,at:now-(stale?800000:1000),listing:listed?{seriesId:symbol+':'+open,initialPrice:100,season:159,at:open}:null}]))});return new Response('{}',{status:503})};
const req=async(path,body,auth=token)=>{const r=await worker.fetch(new Request(origin+path,{...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)}),headers:{'content-type':'application/json',origin,authorization:'Bearer '+auth}}),env);return {code:r.status,body:await r.json()}};
try{
 await req('/api/paper/start',{});assert.equal((await req('/api/paper/preview',{symbol:'JS5',side:'buy',quantity:2})).code,409);
 listed=true;let p=await req('/api/paper/preview',{symbol:'JS5',side:'buy',quantity:2});assert.equal(p.code,200,JSON.stringify(p.body));const o=await req('/api/paper/order',{...p.body,orderId:crypto.randomUUID()});assert.equal(o.code,200,JSON.stringify(o.body));assert.equal(o.body.account.positions.find(p=>p.symbol==='JS5').quantity,2);
 assert.equal((await req('/api/paper/preview',{symbol:'JS5',side:'reverse',quantity:2})).code,409);assert.equal((await req('/api/paper/margin/preview',{symbol:'JS5',action:'finance_buy',quantity:1})).code,400);
 assert.equal((await req('/api/paper/daytrade/preview',{symbol:'JS5',side:'sell_first',quantity:1})).code,400);
 assert.equal((await req('/api/paper/portfolio/broker')).code,401);
 const roster=await req('/api/paper/portfolio/broker',undefined,key);assert.equal(roster.code,200);assert.equal(roster.body.items[0].shares,2);assert.equal(roster.body.items[0].marketCents,20000);
 for(const symbol of ['SHAXY','TW10'])assert.equal((await req('/api/paper/preview',{symbol,side:'buy',quantity:1})).code,200);
 for(const path of ['/api/paper/account','/api/exchange/orders','/api/paper/portfolio/broker','/api/exchange/issuer']){
  productLoads=0;
  assert.equal((await req(path,undefined,path.endsWith('/broker')||path.endsWith('/issuer')?key:token)).code,200);
  assert.equal(productLoads,1,path+' 應只讀取一次共同商品快照');
 }
 stale=true;assert.equal((await req('/api/paper/preview',{symbol:'JS5',side:'sell',quantity:2})).code,409);
 console.log('PASS actual new product cash-only paper quotes, pending/stale deny, no fabricated prices, ordinary sale, no derivative/credit mismatch, private roster current position');
}finally{db.close();Date.now=realNow;globalThis.fetch=realFetch}

import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';
const key='X'.repeat(43),hash=createHash('sha256').update(key).digest('hex'),now=Date.parse('2027-01-01T01:00:00+08:00'),origin='https://mock.invalid',a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64),sourceHash='d'.repeat(64);const realNow=Date.now,realFetch=globalThis.fetch;Date.now=()=>now;globalThis.fetch=async()=>new Response('{}',{status:503});
const db=new DatabaseSync(':memory:');for(const name of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
function stmt(sql,args=[]){return {bind(...v){return stmt(sql,v)},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)||null},async all(){return{results:db.prepare(sql).all(...args)}}}}
const env={LEGACY_DIRECT_SPOT_TEST_ONLY:'1',PUBLISH_KEY_SHA256:hash,DB:{prepare:stmt,async batch(xs){db.exec('BEGIN');try{const rs=[];for(const x of xs)rs.push(await x.run());db.exec('COMMIT');return rs}catch(e){db.exec('ROLLBACK');throw e}}}};
const token=k=>{const p=Buffer.from(JSON.stringify({v:1,account:k,iat:now-1000,exp:now+899000,nonce:'synthetic'})).toString('base64url');return p+'.'+createHmac('sha256',hash).update('paper-v1:session:'+p).digest('base64url')};
const req=async(path,body,auth=key,source=origin)=>{const r=await worker.fetch(new Request(origin+path,{...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)}),headers:{'content-type':'application/json',origin:source,authorization:'Bearer '+auth}}),env);return {status:r.status,data:await r.json()}};
const prices={long:1000,inverse:2000,leveraged:5408},rows=[{account:a,long:1000,inverse:0,leveraged:0},{account:b,long:0,inverse:1000,leveraged:0}];const planHash=createHash('sha256').update(JSON.stringify({version:2,prices,sourceHash,rows})).digest('hex'),plan={version:2,prices,sourceHash,planHash,rows,confirmed:true};const endpoint='/api/paper/migration/broker';
try{
 const start=await req('/api/paper/start',{},token(a));assert.equal(start.status,200);
 assert.equal((await req(endpoint,plan,token(a))).status,401);assert.equal((await req(endpoint,{...plan,version:1})).status,400);
 assert.equal((await req(endpoint,plan,key,'https://other.invalid')).status,403);
 assert.equal((await req(endpoint,{...plan,rows:[...rows].reverse()})).status,400);
 assert.equal((await req(endpoint,{...plan,planHash:'0'.repeat(64)})).status,409);
 assert.equal((await req('/api/recognition/broker/settings',{paused:false,revision:0,reason:'old'})).status,200);
 assert.equal((await req(endpoint,plan)).status,409);assert.equal(db.prepare('SELECT count(*) n FROM paper_legacy_migration').get().n,0);
 assert.equal((await req('/api/recognition/broker/settings',{paused:true,revision:1,reason:'archive'})).status,200);
 const result=await req(endpoint,plan);assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.migration.applied,2);assert.equal(result.data.migration.long_price_cents,1000);assert.equal(result.data.migration.inverse_price_cents,2000);assert.equal(result.data.migration.appliedCents,3000000);
 const x=await req('/api/paper/account',undefined,token(a)),y=await req('/api/paper/account',undefined,token(b)),z=await req('/api/paper/account',undefined,token(c));assert.equal(x.data.balanceCents,11000000);assert.equal(y.data.balanceCents,12000000);assert.equal(x.data.legacyMigration.amount_cents,1000000);assert.equal(y.data.legacyMigration.amount_cents,2000000);assert.equal(z.data.activated,false);
 const again=await req(endpoint,plan);assert.equal(again.data.replayed,true);assert.equal((await req('/api/paper/start',{},token(b))).data.balanceCents,12000000);
 assert.equal((await req(endpoint,{...plan,rows:[{account:a,long:500,inverse:0,leveraged:0}],planHash:createHash('sha256').update(JSON.stringify({version:2,prices,sourceHash,rows:[{account:a,long:500,inverse:0,leveraged:0}]})).digest('hex')})).status,409);
 assert.equal((await req('/api/recognition/broker/settings',{paused:false,revision:2,reason:'reopen'})).status,409);
 assert.equal(db.prepare('SELECT count(*) n FROM paper_legacy_receipts').get().n,2);
 console.log('PASS atomic legacy migration: two accounts incl. unactivated, per-product IPO basis (1000 shares × 10 = 10000), paused-only, authorization/same-origin, plan replay, no duplicates, single immutable batch, new balance and archived recognition');
}finally{db.close();Date.now=realNow;globalThis.fetch=realFetch}

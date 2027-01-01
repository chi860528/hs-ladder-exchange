import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash,createHmac} from 'node:crypto';
const {default:worker}=await import(process.env.ISSUANCE_TEST_WORKER||new URL('../dist/server/index.js',import.meta.url));
const db=new DatabaseSync(':memory:');
for(const n of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL('../drizzle/'+n,import.meta.url),'utf8'));
function stmt(s,args=[]){return {bind(...a){return stmt(s,a)},async run(){return {meta:{changes:Number(db.prepare(s).run(...args).changes)}}},async first(){return db.prepare(s).get(...args)||null},async all(){return{results:db.prepare(s).all(...args)}}}}
const key='T'.repeat(43),hash=createHash('sha256').update(key).digest('hex'),origin='https://dummy.invalid',now=Date.parse('2027-01-02T01:00:00+08:00'),open=Date.parse('2027-01-01T00:00:00+08:00');
const realNow=Date.now,realFetch=globalThis.fetch;Date.now=()=>now;globalThis.fetch=async()=>new Response('{}',{status:503});
let beforeBatch=null;
const env={PUBLISH_KEY_SHA256:hash,DB:{prepare:stmt,async batch(s){if(beforeBatch){const hook=beforeBatch;beforeBatch=null;hook()}db.exec('BEGIN');try{const r=[];for(const x of s)r.push(await x.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}}};
const id=n=>String(n).repeat(64),token=k=>{const raw=Buffer.from(JSON.stringify({v:1,account:k,iat:now-1000,exp:now+899000,nonce:'test'})).toString('base64url');return raw+'.'+createHmac('sha256',hash).update('paper-v1:session:'+raw).digest('base64url')};
const req=async(path,body,k,source=origin)=>{const r=await worker.fetch(new Request(origin+path,{...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)}),headers:{'content-type':'application/json',origin:source,...(k?{authorization:'Bearer '+(k===key?key:token(k))}:{})}}),env);return {code:r.status,body:await r.json()}};
const good=async(...args)=>{const r=await req(...args);assert.equal(r.code,200,JSON.stringify(r.body));return r.body};
const order=(k,side,quantity,priceCents,orderId=crypto.randomUUID(),symbol='NAGI')=>good('/api/exchange/order',{symbol,side,quantity,priceCents,orderId},k);
const row=k=>db.prepare('SELECT * FROM paper_accounts WHERE account_id=?').get(k);
const pos=k=>JSON.parse(row(k).positions_json).NAGI??{quantity:0,costCents:0,lots:[]};
function seed(k,shares=0,cost=0){db.prepare('INSERT INTO paper_accounts(account_id,balance_cents,positions_json,realized_cents,created_at) VALUES(?,10000000,?,0,?)').run(k,JSON.stringify(shares?{NAGI:{quantity:shares,costCents:cost,lots:[{day:'2027-01-01',quantity:shares,costCents:cost}]}}:{}),now)}
function quote(fresh=true){db.prepare('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)').run(now-1000,now,JSON.stringify({fresh,season:159,observedAt:now-1000,quoteAt:now-1000,inverseSeriesId:'inverse-2027',settlement:{openedAt:open+1000},long:{price:100},inverse:{price:100}}))}
try{
 const a=id(1),b=id(2),wallet=id(0);seed(a,2,16000);seed(b);quote();
 const get=()=>good('/api/exchange/issuer',undefined,key),post=x=>req('/api/exchange/issuer',x,key);
 assert.equal((await req('/api/exchange/issuer',undefined,a)).code,401);
 assert.equal((await get()).issuer,null);
 const issue={symbol:'NAGI',quantity:10,priceCents:10000,confirmed:true,issueId:crypto.randomUUID()};
 assert.equal((await post(issue)).code,409);
 db.prepare('INSERT INTO paper_identity VALUES(?,?,?)').run(a,'linheng0310',now-1000);
 assert.equal((await get()).issuer.accountId,wallet);assert.equal((await get()).issuer.balanceCents,0);assert.equal((await get()).products.find(p=>p.symbol==='NAGIR').ipoPriceCents,10000);assert.equal((await get()).products.find(p=>p.symbol==='NAGI2').ipoPriceCents,5408);
 assert.equal((await req('/api/exchange/issuer',issue,a)).code,401);
 assert.equal((await req('/api/exchange/issuer',issue,key,'https://evil.invalid')).code,403);
 assert.equal((await post({...issue,confirmed:false})).code,400);assert.equal((await post({...issue,priceCents:11000})).code,400);assert.equal((await post({...issue,quantity:100001})).code,400);
 db.prepare('INSERT INTO paper_identity VALUES(?,?,?)').run(b,'LINHENG0310',now-100);
 assert.equal((await get()).issuer,null);assert.equal((await post(issue)).code,409);
 db.prepare('DELETE FROM paper_identity WHERE account_id=?').run(b);
 db.prepare('UPDATE paper_identity SET verified_at=? WHERE account_id=?').run(now-86400001,a);assert.equal((await post(issue)).code,409);
 db.prepare('UPDATE paper_identity SET verified_at=? WHERE account_id=?').run(now-100,a);
 quote(false);assert.equal((await post(issue)).code,409);quote();
 // Changing the verified operator during the transaction must abort both
 // wallet initialization and issuance. The personal wallet is independent.
 const personalBefore={...row(a)};
 beforeBatch=()=>db.prepare('UPDATE paper_identity SET verified_at=verified_at-1 WHERE account_id=?').run(a);
 assert.equal((await post(issue)).code,409);assert.equal(pos(a).quantity,2);assert.equal(db.prepare('SELECT count(*) n FROM exchange_issuance').get().n,0);
 assert.equal(row(wallet),undefined);
 const r=await post(issue);assert.equal(r.code,200,JSON.stringify(r.body));assert.equal(r.body.record.ipoPriceCents,10000);
 assert.equal(r.body.record.accountId,a);
 assert.equal(pos(wallet).quantity,10);assert.equal(pos(wallet).costCents,100000);
 assert.ok(pos(wallet).lots.every(l=>l.source==='issuance'));
 assert.equal(row(wallet).balance_cents,0);assert.equal(row(wallet).realized_cents,0);
 assert.deepEqual({...row(a)},personalBefore);
 assert.equal((await post(issue)).body.replayed,true);assert.equal(pos(wallet).quantity,10);
 assert.equal((await post({...issue,issueId:crypto.randomUUID()})).code,409);
 assert.equal((await post({...issue,quantity:11})).code,409);
 assert.equal((await get()).records.length,1);
 assert.equal(db.prepare('SELECT count(*) n FROM exchange_orders').get().n,0);assert.equal(db.prepare('SELECT count(*) n FROM exchange_trades').get().n,0);
 const sell={symbol:'NAGI',side:'sell',quantity:10,priceCents:10000,orderId:crypto.randomUUID()};
 assert.equal((await req('/api/exchange/order',sell,a)).code,409);
 assert.equal((await req('/api/exchange/order',sell,wallet)).code,403);
 const brokerAsk={symbol:'NAGI',action:'sell',quantity:10,priceCents:10000,issueId:crypto.randomUUID(),revision:row(wallet).revision,confirmed:true};
 await good('/api/exchange/capital',brokerAsk,key);
 assert.equal(pos(a).quantity,2);assert.equal(pos(wallet).quantity,0);
 const self=await req('/api/exchange/order',{...sell,side:'buy',orderId:crypto.randomUUID()},a);
 assert.equal(self.code,409);assert.equal(self.body.code,'SELF_TRADE');
 await order(b,'buy',10,10000);assert.equal(pos(b).quantity,10);
 assert.equal(row(wallet).balance_cents,100000);
 assert.equal(db.prepare('SELECT intraday_qty FROM exchange_trades WHERE sell_account=?').get(wallet).intraday_qty,0);
 assert.deepEqual({...row(a)},personalBefore);
 assert.equal((await good('/api/paper/account',undefined,a)).intraday.quantity,0);
 const brokerBefore={...row(wallet)};
 const escrow=await order(a,'sell',2,10500);
 await good('/api/exchange/cancel',{orderId:escrow.order.orderId},a);
 await order(b,'sell',1,10000);await order(a,'buy',1,10000);
 await order(a,'sell',3,10500);await order(b,'buy',3,10500);
 const intraday=(await good('/api/paper/account',undefined,a)).intraday;
 assert.deepEqual({...row(wallet)},brokerBefore);
 assert.equal(intraday.quantity,1);assert.equal(intraday.realized_cents,500);
 console.log('PASS issuer: owner authorization, confirmed exact IPO basis, unique recent verified account, stale quote rejection, single issuance CAS/idempotency, preserved lots and balance, no synthetic order, subsequent genuine peer fill');
}finally{db.close();Date.now=realNow;globalThis.fetch=realFetch}

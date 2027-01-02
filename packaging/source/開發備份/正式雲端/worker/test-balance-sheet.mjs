import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash,createHmac} from 'node:crypto';
const {default:worker}=await import(process.env.BALANCE_TEST_WORKER||new URL('../dist/server/index.js',import.meta.url));
const db=new DatabaseSync(':memory:');
for(const n of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL('../drizzle/'+n,import.meta.url),'utf8'));
const now=Date.parse('2027-01-02T01:00:00+08:00'),open=Date.parse('2027-01-01T00:00:00+08:00'),key='T'.repeat(43),hash=createHash('sha256').update(key).digest('hex'),origin='https://dummy.invalid',a='a'.repeat(64),b='b'.repeat(64);
const realNow=Date.now,realFetch=globalThis.fetch;Date.now=()=>now;globalThis.fetch=async()=>new Response('{}',{status:503});
let race=false;
function stmt(s,args=[]){return {bind(...v){return stmt(s,v)},async run(){return {meta:{changes:Number(db.prepare(s).run(...args).changes)}}},async first(){if(race&&s==='SELECT revision FROM paper_accounts WHERE account_id=?'){race=false;db.prepare('UPDATE paper_accounts SET revision=revision+1 WHERE account_id=?').run(args[0])}return db.prepare(s).get(...args)||null},async all(){return {results:db.prepare(s).all(...args)}}}}
const env={PUBLISH_KEY_SHA256:hash,DB:{prepare:stmt}};
const token=k=>{const raw=Buffer.from(JSON.stringify({v:1,account:k,iat:now-1000,exp:now+899000,nonce:'test'})).toString('base64url');return raw+'.'+createHmac('sha256',hash).update('paper-v1:session:'+raw).digest('base64url')};
async function sheet(k){const r=await worker.fetch(new Request(origin+'/api/paper/account',{headers:{authorization:'Bearer '+token(k)}}),env);return {code:r.status,body:await r.json()}}
function seed(k,cash,positions={}){db.prepare('INSERT INTO paper_accounts(account_id,balance_cents,positions_json,realized_cents,created_at) VALUES(?,?,?,0,?)').run(k,cash,JSON.stringify(positions),now)}
const lot=(kind,quantity,basis,interestBasis,loan,collateral,interest)=>({kind,symbol:'NAGI',quantity,basis,interestBasis,loan,collateral,interest,openedAt:now,accruedThrough:now});
function margin(k,lots,creditExtra=0,sblExtra=0){db.prepare('INSERT INTO paper_margin_state VALUES(?,?,0,?)').run(k,JSON.stringify({v:1,lots,creditExtra,sblExtra,notice:{credit:null,sbl:null}}),now)}
function quote(fresh=true){db.prepare('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)').run(now-1000,now,JSON.stringify({fresh,season:159,observedAt:now-1000,quoteAt:now-1000,inverseSeriesId:'inverse-2027',settlement:{openedAt:open+1000},long:{price:100},inverse:{price:100}}))}
try{
 seed(a,100000,{NAGI:{quantity:3,costCents:24000,lots:[{day:'2027-01-01',quantity:3,costCents:24000}]}});
 const put=db.prepare('INSERT INTO exchange_orders(order_id,account_id,symbol,side,quantity,remaining,price_cents,status,reserved_cash,reserved_lots,created_at,created_seq,updated_at) VALUES(?,?,?,?,?,?,?,\'open\',?,?,?,?,?)');
 put.run(crypto.randomUUID(),a,'NAGI','buy',2,2,9000,18000,'[]',now,1,now);
 put.run(crypto.randomUUID(),a,'NAGI','sell',2,2,11000,0,JSON.stringify([{day:'2027-01-01',quantity:2,costCents:14000}]),now,2,now);
 margin(a,[lot('financed',2,18000,10800,10800,0,100),lot('marginShort',1,9000,9000,0,8100,80),lot('borrowed',1,10000,10000,0,14000,60),lot('borrowShort',2,21000,20000,0,28000,70)],5000,7000);
 db.prepare('INSERT INTO paper_daytrade_positions VALUES(?,?,?,?,?,?)').run(a,'NAGI','2027-01-02',3,27000,27000);
 quote();let r=await sheet(a);assert.equal(r.code,200,JSON.stringify(r.body));let s=r.body.balanceSheet;
 assert(s?.complete);assert.equal(s.totalAssetsCents,344100);assert.equal(s.totalLiabilitiesCents,81110);assert.equal(s.netEquityCents,262990);assert.equal(s.unrealizedCents,10690);assert.equal(s.assets.sblBorrowedMarketCents,s.liabilities.sblBorrowedReturnCents);assert.equal(s.assets.orderBuyEscrowCents,18000);assert.equal(s.assets.orderSellMarketCents,20000);assert.equal(s.liabilities.accruedInterestCents,310);
 // Compare established accounting components without double-counting borrow custody.
 assert.equal(s.netEquityCents,r.body.balanceCents+r.body.positions.reduce((n,p)=>n+(p.marketCents??0),0)+r.body.orderbook.netCents+r.body.marginEquityCents+r.body.daytrade.netCents);
 quote(false);r=await sheet(a);assert.equal(r.code,200);s=r.body.balanceSheet;assert.equal(s.complete,false);assert.equal(s.totalAssetsCents,null);assert.equal(s.totalLiabilitiesCents,null);assert.equal(s.netEquityCents,null);assert.equal(s.assets.availableCashCents,100000);assert.equal(s.assets.orderBuyEscrowCents,18000);assert.equal(s.assets.spotMarketCents,null);assert.equal(s.assets.orderSellMarketCents,null);assert.equal(s.liabilities.financePrincipalCents,10800);assert.equal(s.liabilities.accruedInterestCents,310);assert.equal(s.knownLiabilitiesCents,11110);assert(s.missingSymbols.includes('NAGI'));
 seed(b,0);margin(b,[lot('marginShort',10,1000,1000,0,900,0)]);quote();r=await sheet(b);assert.equal(r.code,200);s=r.body.balanceSheet;assert.equal(s.netEquityCents,-98100);assert.equal(s.totalAssetsCents,1900);assert.equal(s.totalLiabilitiesCents,100000);
 // 100,000 cents of owner capital. A three-share short at 90.00 has
 // 27,000 cents each of locked proceeds and own collateral, including
 // one share held in a cover. Another 40,000 secures two unfilled asks.
 const c='c'.repeat(64),pending=crypto.randomUUID(),cover=crypto.randomUUID();
 seed(c,32000);
 db.prepare("INSERT INTO exchange_short_positions VALUES(?,'NAGI',2,18000)").run(c);
 put.run(pending,c,'NAGI','sell',2,2,20000,40000,'[]',now,3,now);
 put.run(cover,c,'NAGI','buy',1,1,19000,1000,'[]',now,4,now);
 db.prepare("INSERT INTO exchange_short_orders VALUES(?,'short',0),(?,'cover',9000)").run(pending,cover);
 r=await sheet(c);assert.equal(r.code,200,JSON.stringify(r.body));
 s=r.body.balanceSheet;
 const ob=r.body.orderbook;
 assert.equal(ob.shorts.length,1);assert.equal(ob.shorts[0].quantity,3);
 assert.equal(ob.shorts[0].reservedQuantity,1);assert.equal(ob.shorts[0].pendingShortQuantity,2);
 assert.equal(ob.shorts[0].collateralCents,27000);
 assert.equal(ob.shorts[0].pendingCollateralCents,40000);
 assert.equal(ob.shortCollateralCents,27000);assert.equal(ob.pendingShortCollateralCents,40000);
 assert.equal(s.assets.availableCashCents,32000);
 assert.equal(s.assets.bookShortProceedsCents,27000);assert.equal(s.assets.bookShortCollateralCents,27000);
 assert.equal(s.assets.orderShortEscrowCents,40000);assert.equal(s.assets.orderBuyEscrowCents,1000);
 assert.equal(s.totalAssetsCents,127000);assert.equal(s.totalLiabilitiesCents,30000);
 assert.equal(s.unrealizedCents,-3000);assert.equal(s.netEquityCents,97000);
 assert.equal(s.netEquityCents,r.body.balanceCents+ob.netCents);
 quote(false);r=await sheet(c);assert.equal(r.code,200);s=r.body.balanceSheet;
 assert.equal(s.totalAssetsCents,127000);assert.equal(s.totalLiabilitiesCents,null);
 assert.equal(s.assets.bookShortCollateralCents,27000);assert.equal(s.assets.orderShortEscrowCents,40000);
 assert.equal(s.netEquityCents,null);assert.equal(s.unrealizedCents,null);
 assert.equal(r.body.orderbook.netCents,null);
 quote();
 race=true;r=await sheet(a);assert.equal(r.code,409);assert.equal(r.body.balanceSheet,undefined);
 console.log('PASS balance-sheet: positive combined assets/debts, cash and order escrow, all credit and daytrade types, unsold custody offset, no double-count, stale unknowns retain known obligations, negative net equity, revision race rejected');
}finally{db.close();Date.now=realNow;globalThis.fetch=realFetch}

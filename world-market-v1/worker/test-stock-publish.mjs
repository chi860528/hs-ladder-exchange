import {minimumSeason} from './season.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import handler from './handler.mjs';
import {publishStock} from './stock-publish.mjs';
import {linkedMarketRoute,readDirectMarket} from './linked-public.mjs';
import {collectLinked} from './collector.mjs';
const key='X'.repeat(43),now=Date.now(),url=new URL('https://owner.example/api/market');
function setup(){
 const db=new DatabaseSync(':memory:');let writes=0;
 db.exec('CREATE TABLE gx_state(id INTEGER PRIMARY KEY, at INTEGER, payload TEXT); INSERT INTO gx_state VALUES(1,1,\'untouched\')');
 const DB={prepare(sql){let args=[];return {bind(...a){args=a;return this},async run(){writes++;return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)||null}}}};
 return {db,env:{DB,STOCK_PUBLISH_HASH:createHash('sha256').update(key).digest('hex')},writes:()=>writes};
}
const payload=(t=now,quote=t,observed=t)=>({syncedAt:t,token:'private foo',feed:{season:Math.max(159,minimumSeason(now)),observedAt:observed,quoteAt:quote,fresh:true,long:{price:100,change:0,uid:'private user'},inverse:{price:95,change:-5},regions:[{region:'AP',status:'found',rank:3,observedAt:observed}],points:[{t:quote,long:100,inverse:95,secret:'private x'}],daily:[{t:quote,side:'long',o:99,h:100,l:98,c:100}],holders:['private user']}});
const req=(body=payload(),token=key,extra={})=>new Request(url.origin+'/api/stock-publish',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json',...extra},body:typeof body==='string'?body:JSON.stringify(body)});
const fail=async()=>{throw Error('no upstream')};
test('fail closed, deny wrong token and browser requests before any database writes; public method read-only',async()=>{
 const {env,writes}=setup();
 for(const response of [await publishStock(req(),{DB:env.DB},now),await publishStock(req(payload(),'Y'.repeat(43)),env,now)])assert.equal(response.status,401);
 assert.equal((await publishStock(req(payload(),key,{origin:'https://owner.example'}),env,now)).status,403);
 assert.equal((await publishStock(req('not json'),env,now)).status,400);
 assert.equal((await publishStock(req('x'.repeat(512001)),env,now)).status,400);
 assert.equal((await handler.fetch(new Request(url.origin+'/api/stock-publish'),env,null)).status,405);
 assert.equal((await handler.fetch(new Request(url,{method:'POST'}),env,null)).status,405);
 assert.equal(writes(),0);
});
test('direct publish protects other tables; sanitized durable history and fresh public + collector reads',async()=>{
 const {env,writes,db}=setup();
 const accepted=await publishStock(req(),env,now);assert.equal(accepted.status,200);assert.equal((await accepted.json()).quoteAt,now);
 const stored=db.prepare('SELECT * FROM gx_public_stock_feed').get();assert.equal(stored.synced_at,now);assert.doesNotMatch(stored.payload,/private|uid|secret|holders/);
 assert.equal(db.prepare('SELECT payload FROM gx_state').get().payload,'untouched');
 const count=writes(),r=await linkedMarketRoute(url,null,{env,fetcher:()=>assert.fail('fresh direct must not fetch remote'),now,cache:null});const body=await r.json();
 assert.equal(body.feed.long.price,100);assert.equal(body.feed.inverse.price,95);assert.equal(body.feed.daily[0].c,100);assert.equal(body.feed.fresh,true);assert.equal(body.syncedAt,now);
 const link=await collectLinked(()=>assert.fail('fresh direct collector must not fetch remote'),env);assert.equal(link.price,100);assert.equal(link.ranks.AP,3);assert.equal(writes(),count);
});
test('monotonic CAS, exact duplicate and conflicting timestamp; concurrency cannot regress',async()=>{
 const {env,db}=setup();assert.equal((await publishStock(req(),env,now)).status,200);
 assert.equal((await (await publishStock(req(),env,now)).json()).duplicate,true);
 const changed=payload();changed.feed.long.price=104;
 assert.equal((await publishStock(req(changed),env,now)).status,409);
 assert.equal((await publishStock(req(payload(now+2,now-1,now)),env,now+2)).status,409);
 assert.equal((await publishStock(req(payload(now+3,now,now-1)),env,now+3)).status,409);
 const responses=await Promise.all([publishStock(req(payload(now+10)),env,now+11),publishStock(req(payload(now+9)),env,now+11)]);
 assert.equal(responses[0].status,200);assert.ok([200,409].includes(responses[1].status));
 assert.equal(db.prepare('SELECT synced_at FROM gx_public_stock_feed').get().synced_at,now+10);
});
test('stale durable market retains original timestamps beyond edge TTL; older remote never replaces it',async()=>{
 const {env,writes}=setup();await publishStock(req(),env,now);const n=writes();
 for(const fetcher of [fail,async()=>new Response(JSON.stringify(payload(now-1000)))]){const later=now+180000;const x=await(await linkedMarketRoute(url,null,{env,fetcher,now:later,cache:null})).json();assert.equal(x.feed.fresh,false);assert.equal(x.syncedAt,now);assert.equal(x.feed.observedAt,now);}
 const archived=await readDirectMarket(env,now+2*86400000);assert.equal(archived.feed.fresh,false);assert.equal(archived.feed.quoteAt,now);
 const x=await(await linkedMarketRoute(url,null,{env,fetcher:fail,now:now+2*86400000,cache:null})).json();assert.equal(x.feed.long.price,100);assert.equal(x.feed.fresh,false);
 assert.equal(writes(),n);
});

// Keep the deployed quote producer and the Windows reader interoperable.
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceNative} from './全球行情/worker/native-quote.mjs';
import {officialDisplay,readSpot,SOURCE} from '../正式串接/stream/official-display.mjs';
import {minimumSeason} from '../正式串接/stream/ladder-health.mjs';

function next(prev,iso,rate,rank=2){
 const at=Date.parse(iso+'+08:00'),season=minimumSeason(at);
 const snap={season,at,rows:[{name:'Nagitololz',rank}]};
 const support=rate==null?null:{at,fresh:true,enabled:true,listening:true,configured:['NAGI','NAGIR'],
  symbols:{NAGI:{adjustment:-rate/2},NAGIR:{adjustment:rate}}};
 const state=advanceNative(prev,{AP:snap,NA:{...snap,rows:[]},EU:{...snap,rows:[]}},at,support);
 assert.equal(state.feed.quoteAt,at);
 return state;
}
const packet=state=>({source:SOURCE,syncedAt:state.feed.quoteAt,feed:state.feed});
for(const rate of [-.02,-.01,0,.01,.02])test('Windows accepts global feed across midnight, expiration and season change, rate '+rate,async()=>{
 let state=null;
 const display=officialDisplay();
 for(const [iso,premium,rank] of [
  ['2027-01-01T23:50',null,1],['2027-01-01T23:55',rate],['2027-01-02T00:00',-rate],
  ['2027-01-02T00:05',null,3],['2027-01-31T23:55',rate],['2027-02-01T00:00',rate],
  ['2027-02-01T00:05',-rate,1],['2027-02-02T00:05',null]
 ]){
  state=next(state,iso,premium,rank);
  const data=packet(state),now=data.syncedAt+1000;
  for(const reader of [display,officialDisplay()]){
   await reader.poll(async()=>Response.json(data),()=>now);
   const v=reader.view(now);
   assert.equal(v.fresh,true,iso);
   assert.equal(v.quote.rank,rank??2);
   assert.equal(v.quote.market.price,state.feed.long.price);
   assert.equal(v.quote.inverse.price,state.feed.inverse.price);
   assert.equal(v.quote.inverse.dayChange,state.feed.inverse.change);
  }
 }
});
test('An impossible previous premium is rejected even on a cold start',()=>{
 const a=next(null,'2027-01-01T23:55',null);
 const data=packet(next(a,'2027-01-02T00:00',0));
 data.feed.inverse.change+=6;
 data.feed.inverse.crowdContribution+=6;
 assert.throws(()=>readSpot(data,data.syncedAt),/quote/);
});

// A real desktop vote, its anonymous wire payload, the D1-shaped receiver,
// the next native minute and the resulting OBS quote in a single offline run.
import {newProductSupportLedger, recordSupport, supportSummary} from '../正式串接/stream/support-ledger.mjs'
import {createGlobalSupportPublisher} from '../正式串接/stream/global-stock-sync.mjs'
import {supportSymbols} from '../正式串接/stream/support-contract.mjs'
import {publishSupport, supportRoute, readSupport} from './全球行情/worker/support-publish.mjs'
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {repriceNative} from './全球行情/worker/native-quote.mjs'
import {advance,publicSummary,withMinuteQuote} from './全球行情/worker/engine.mjs'
import {overlaySnapshot} from './全球行情/worker/overlay.mjs'
import {SEED,INITIAL} from './全球行情/worker/generated.mjs'
test('Windows NAGIL redemption reaches the next committed OBS minute exactly once', async t=>{
 const start=Date.parse('2027-01-02T01:00:03+08:00'),at=start+60000
 const rewards=Object.fromEntries(supportSymbols.map((k,i)=>[k,String(i+1).repeat(36)]))
 let ledger=newProductSupportLedger('123',rewards,start-1)
 const vote={status:'FULFILLED',redemptionId:'fixture-vote',user:{id:'9999999'},
   broadcaster:{id:'123'},reward:{id:rewards.NAGIL},fulfilledEventAt:at,redeemedEventAt:at}
 const r=recordSupport(ledger,vote,at)
 assert.equal(r.result,'counted')
 ledger=r.ledger
 assert.equal(recordSupport(ledger,vote,at).result,'duplicate')
 const view=supportSummary(ledger,at)
 view.audit={paired:supportSymbols,redeemable:supportSymbols,add:supportSymbols,update:supportSymbols,
   checkedAt:at,signalAt:at,connectedAt:start,counted:Object.fromEntries(supportSymbols.map(k=>[k,Number(k==='NAGIL')]))}
 const db=new DatabaseSync(':memory:'),key='X'.repeat(43)
 t.after(()=>db.close())
 const env={STOCK_PUBLISH_HASH:createHash('sha256').update(key).digest('hex'),DB:{
  prepare(sql){let params=[];const stmt=db.prepare(sql);return {bind(...v){params=v;return this},
    run(){return {meta:stmt.run(...params)}},first(){return stmt.get(...params)}}}
 }}
 const send=createGlobalSupportPublisher({getKey:()=>key,getLegacyKey:()=>null,
   makeSupport:()=>view,clock:()=>at,fetcher:async(url,opts)=>{
    if(opts.method==='GET')return supportRoute(env,at)
    assert.ok(!opts.body.includes('fixture-vote')&&!opts.body.includes('9999999'))
    return publishSupport(new Request(url,opts),env,at)
   }})
 assert.equal((await send()).verified,true)
 assert.deepEqual((await (await supportRoute(env,at)).json()).verified,['NAGIL'])
 const support=await readSupport(env,at)
 const raw={AP:{at:start,season:159,rows:[{name:'Nagitololz',rank:1}]}}
 const n=advanceNative(null,raw,start,null)
 const s={...advance(SEED,INITIAL,raw,n.linked,start,{fairness:true,formalOpen:true}),nativeQuote:n,ladderAt:start}
 const next=withMinuteQuote(SEED,s,repriceNative(n,at,support),at)
 const summary=publicSummary(SEED,next)
 const obs=overlaySnapshot(next,at)
 assert.equal(obs.nagi2.status,'fresh')
 assert.equal(obs.nagi2.observedAt,at)
 assert.equal(obs.nagi2.price,summary.linked.price)
 assert.ok(Math.abs(obs.nagi2.price-54.08*(1+.02/3))<1e-9)
 assert.equal(next.nativeQuote.feed.long.price,n.feed.long.price)
 assert.equal(next.nativeQuote.feed.inverse.price,n.feed.inverse.price)
 assert.equal(next.ladderAt,start)
})

test('previous Windows reader accepts neutral two- and three-region entry and subsequent price movement',async()=>{
 const t=Date.parse('2027-01-02T17:35:08+08:00'),display=officialDisplay();
 const snap=(rank,at)=>({at,season:159,rows:[{name:'Nagitololz',rank}]});
 let state=advanceNative(null,{AP:snap(6,t)},t);
 for(const [i,raw] of [[1,{AP:snap(6,t+300000),NA:snap(24,t+300000)}],
                      [2,{AP:snap(6,t+600000),NA:snap(24,t+600000),EU:snap(50,t+600000)}],
                      [3,{NA:snap(20,t+900000)}]]){
  const prior=state.feed.long.price;
  state=advanceNative(state,raw,t+i*300000);
  if(i<3)assert.equal(state.feed.long.price,prior);
  else assert.ok(state.feed.long.price>prior);
  const data=packet(state);
  await display.poll(async()=>Response.json(data),()=>t+i*300000+1000);
  const v=display.view(t+i*300000+1000);
  assert.equal(v.fresh,true);
  assert.equal(v.quote.market.price,state.feed.long.price);
  assert.equal(v.quote.inverse.price,state.feed.inverse.price);
 }
});

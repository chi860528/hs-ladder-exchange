import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {supportSymbols, supportEffect, matchesSupport, supportPayload, supportTTL} from './support-contract.mjs'
import {createSupportPublisher} from './support-client.mjs'
import {publishSupport, supportRoute} from './support-publish.mjs'
import {marketRules} from './market-rules.mjs'
const origin = 'https://test.invalid'
const time = Date.parse('2027-01-02T01:00:00+08:00')
const getKey = ()=>'x'.repeat(43)
const getLegacyKey = ()=>'y'.repeat(43)
function fixture(now=time) {
  const counts = Object.fromEntries(supportSymbols.map(k=>[k,1]))
  const symbols = Object.fromEntries(supportSymbols.map((k,i)=>[k,{
    up:i+1,down:0,accounts:i+1,weightedUp:(i+1)*.375,weightedDown:0,
    ...supportEffect((i+1)*.375,0),expiresAt:now+600000,uid:'EXCLUDE'
  }]))
  return {at:now,enabled:true,listening:true,configured:supportSymbols,monitoring:supportSymbols,
    symbols,rewardId:'EXCLUDE',audit:{checkedAt:now,connectedAt:now,signalAt:now,
      paired:supportSymbols,redeemable:supportSymbols,add:supportSymbols,update:supportSymbols,
      counted:counts,events:['EXCLUDE']}}
}
function client(options) {
  return createSupportPublisher({origin,getKey,getLegacyKey,makeSupport:fixture,clock:()=>time,...options})
}
test('six independent votes travel through the actual receiver, storage and readback without private fields', async t=>{
  assert.deepEqual(new Set(supportSymbols),new Set(marketRules.tickers))
  const db = new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const env={STOCK_PUBLISH_HASH:createHash('sha256').update(getKey()).digest('hex'),
    DB:{prepare(sql){const stmt=db.prepare(sql); let args=[]; return {
      bind(...values){args=values;return this}, run(){return {meta:stmt.run(...args)}},first(){return stmt.get(...args)}
    }}}}
  let received, paths=[]
  const publish=client({fetcher:async (url,opts)=>{
    const req = new Request(url,opts)
    paths.push(new URL(url).pathname)
    assert.equal(opts.redirect,'error')
    if (opts.method==='POST') {
      assert.ok(!opts.body.includes('EXCLUDE'))
      return publishSupport(req,env,time)
    }
    assert.ok(!req.headers.has('authorization'))
    const r=await supportRoute(env,time)
    received=await r.clone().json()
    return r
  }})
  assert.equal((await publish()).verified,true)
  assert.deepEqual(paths,['/api/support-publish','/api/support'])
  assert.deepEqual(received.verified,supportSymbols)
  for(const k of supportSymbols)assert.equal(received.support.symbols[k].priceAdjustment,fixture().symbols[k].adjustment)
  assert.equal((await publish()).verified,true,'identical duplicate is idempotent')
  const stale=await (await supportRoute(env,time+supportTTL+1)).json()
  assert.equal(stale.status,'stale')
  assert.deepEqual(stale.verified,[])
})
test('readback must match audit, expiry, price effect and exact product totals',()=>{
  const sent=supportPayload(fixture())
  for(const alter of [
    s=>s.audit.counted.NAGIL++, s=>s.symbols.NAGIL.up++,
    s=>s.symbols.TW10.expiresAt--, s=>s.symbols.NAGIR.priceAdjustment=0,
    s=>s.fresh=false, s=>s.at++, s=>delete s.audit, s=>s.configured.pop()
  ]){
    const received=structuredClone({...sent,fresh:true})
    alter(received)
    assert.equal(matchesSupport(sent,received),false)
  }
})
test('same-key re-pair, revocation, or a journal fault during a POST suppresses the readback',async()=>{
  for(const kind of ['revision','health','pause']){
    let revision=0, healthy=true, key=getKey(),calls=0
    const send=client({getRevision:()=>revision,isHealthy:()=>healthy,getKey:()=>key,
      fetcher:async()=>{
        calls++
        if(kind==='revision')revision++
        if(kind==='health')healthy=false
        if(kind==='pause')key=''
        return Response.json({ok:true,at:time})
      }})
    assert.equal(await send(),undefined)
    assert.equal(calls,1)
  }
})
test('bursts coalesce while publishing and the last send uses the newest snapshot',async()=>{
  const pending=Promise.withResolvers()
  const sent=[]
  let now=time
  const send=client({clock:()=>now,makeSupport:()=>fixture(now),fetcher:async(url,opts)=>{
    if(opts.method==='GET')return Response.json({support:{...sent.at(-1),fresh:true}})
    const body=JSON.parse(opts.body);sent.push(body)
    if(sent.length===1)await pending.promise
    return Response.json({ok:true,at:body.at})
  }})
  const first=send()
  for(let i=0;i<20;i++){now++;await send()}
  pending.resolve()
  assert.equal((await first).verified,true)
  assert.deepEqual(sent.map(s=>s.at),[time,time+20])
})

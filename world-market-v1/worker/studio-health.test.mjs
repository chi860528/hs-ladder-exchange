import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {marketRules} from './market-rules.mjs'
import {STUDIO_PAGE} from './studio-view.mjs'
import {renderStudio} from '../build-studio.mjs'
import {describeHealth} from './studio-health/model.mjs'
import {createHealthPoll} from './studio-health/poll.mjs'

const now = Date.parse('2027-01-01T12:30:00Z'), at = now - 60000
const season = marketRules.seasonAt(now)
const read = sample => describeHealth(sample, marketRules)
function sample() {
  const observation = rows => ({valid:true, season, rows, at})
  const waiting = () => ({status:'pending', at:null, season:null})
  const health = {
    version:'V33.9.0', service:'up', minimumSeason:season, asOf:at, lastSuccessAt:at, ok:true,
    memberCount:25, collector:'recent', sources:{AP:observation(19), NA:observation(0), EU:observation(3)},
    listing:{spot:'active', leveraged:'active', quoteAt:at, season}, productsAt:at,
    products:{TW10:waiting(), JS5:waiting(), SHAXY:waiting()},
    discovery:{at, status:'recent', intervalMinutes:5, scanned:22, added:0, pending:0, skipped:7}
  }
  const account = {version:health.version, mode:'native', access:true, sessionSchemaReady:true,
    brokerSeparated:true, brokerReadCheck:true, autoMaker:true}
  const etf = {symbol:'TW10', candidateCount:3, size:10, selectionWaiting:true, candidatesCurrent:true,
    asOf:at, candidateSeason:season}
  const response = data => ({status:200, data, now})
  return {health:response(health), account:response(account), etf:response(etf)}
}

test('compiled studio matches its sources, runs under the existing inline policy and carries no registry', () => {
  assert.equal(renderStudio(), STUDIO_PAGE)
  assert.match(STUDIO_PAGE, /id="dashboard" hidden[^]*id="studioHealth"[^]*id="rosterPanel"/)
  assert.doesNotMatch(STUDIO_PAGE, /__HEALTH_|<script\s+src=|localStorage|sessionStorage|document\.cookie|STUDIO_ADMIN_HASH|SEED\.members/)
  const scripts = [...STUDIO_PAGE.matchAll(/<script>([^]*?)<\/script>/g)]
  assert.equal(scripts.length, 1)
  new Script(scripts[0][1])
})
test('empty official board and skipped names are valid, pending quotes are not outages', () => {
  const data = read(sample())
  assert.equal(data.tone, 'ok')
  assert.equal(data.regions[1].label, '官方空榜')
  assert.equal(data.regions[1].rows, 0)
  assert.equal(data.scan.stats[3].value, 7)
  assert.equal(data.products.find(p => p.ticker === 'TW10').progress, '3 / 10')
  assert.deepEqual(data.products.map(p => p.ticker), marketRules.tickers)
  assert.equal(data.products.filter(p => p.tone === 'idle').length, 3)
})
test('HTTP 503 with a partial payload retains valid realms without inventing missing counts', () => {
  const data = sample()
  data.health.status = 503
  const h = data.health.data
  h.ok = false
  h.collector = 'partial'
  h.sources.AP = {valid:false, at, season, rows:null}
  h.lastError = {AP:'sensitive error string'}
  h.lastSuccessAt -= 600000
  const view = read(data)
  assert.equal(view.tone, 'warn')
  assert.deepEqual(view.regions.map(r => r.rows), [null,0,3])
  assert.equal(view.successAt, at-600000)
  assert.equal(view.sampledAt, at)
  assert.doesNotMatch(JSON.stringify(view), /sensitive error string/)
})
test('old season, stale timestamps, invalid fields and unreadable data cannot appear as a valid zero', () => {
  for (const invalid of [{valid:false},{season:season-1},{at:now-marketRules.ttl.normal},{rows:null},{rows:'0'},{at:now+20000}]) {
    const data = sample()
    Object.assign(data.health.data.sources.NA, invalid)
    const view = read(data)
    assert.notEqual(view.tone, 'ok')
    assert.equal(view.regions[1].rows, null)
  }
  for (const value of [null, {}, {data:{service:'up',storage:'unavailable'},status:503}]) {
    const data = sample()
    data.health = value
    const view = read(data)
    assert.equal(view.tone, 'bad')
    assert.ok(view.scan.stats.every(s => s.value === null))
    assert.ok(view.regions.every(x => x.rows === null))
    assert.ok(view.products.every(x => x.tone === 'bad'))
  }
})
test('time limits and product routes come from the common rule catalog', () => {
  const data = sample()
  const h = data.health.data
  h.listing.quoteAt = now-marketRules.ttl.leveraged
  const leveraged = () => read(data).products.find(x => x.ticker === 'NAGIL').tone
  assert.equal(leveraged(), 'ok')
  h.listing.quoteAt--
  assert.equal(leveraged(), 'bad')
  h.listing.leveraged = 'stale'
  h.products.JS5 = {status:'active', at, season}
  const view = read(data)
  const quote = ticker => view.products.find(x => x.ticker === ticker).tone
  assert.equal(quote('NAGI'), 'ok')
  assert.equal(quote('NAGIR'), 'ok')
  assert.equal(quote('NAGIL'), 'bad')
  assert.equal(quote('JS5'), 'ok')
  assert.equal(view.tone, 'warn')
})
test('never combine TW10 candidate progress across stale, mixed or unavailable snapshots', () => {
  const expired = sample()
  expired.health.data.productsAt = now-marketRules.ttl.normal-1
  assert.equal(read(expired).products.find(p=>p.ticker==='TW10').label,'報價過期')
  for (const change of [{asOf:at-1},{candidateSeason:season-1},{candidatesCurrent:false},{candidateCount:null},{selectionWaiting:false}]) {
    const data = sample()
    Object.assign(data.etf.data, change)
    const view = read(data)
    assert.equal(view.products.find(x => x.ticker === 'TW10').progress, null)
    assert.equal(view.tone, 'warn')
  }
})
test('financial service status is independent of healthy rank collection', () => {
  const data = sample()
  const healthy = data.account
  for (const account of [null, ...['access','sessionSchemaReady','brokerReadCheck','brokerSeparated','autoMaker']
    .map(field => ({...healthy, data:{...healthy.data,[field]:false}}))]) {
    const view = read({...data,account})
    assert.notEqual(view.tone, 'ok')
    assert.ok(view.notices.length)
    assert.equal(view.regions[1].rows, 0)
  }
})
test('anonymous GETs accept structured 503, isolate invalid JSON and recover after a failed read', async () => {
  let calls = 0, output
  const input = sample()
  const request = async (path, options) => {
    calls++
    assert.equal(options.method,'GET')
    assert.equal(options.credentials,'omit')
    assert.equal(options.redirect,'error')
    assert.ok(!options.headers && !options.body)
    assert.equal(options.cache,'no-store')
    if (path === '/health') return Response.json(input.health.data,{status:503})
    if (path === '/api/account-status') return new Response('not JSON')
    if (path === '/api/products/TW10') return Response.json(input.etf.data)
    throw Error('unexpected request')
  }
  const poll = createHealthPoll({request,render:v => { output=v },loading:()=>{}})
  await poll.refresh()
  assert.equal(calls,3)
  assert.equal(output.health.status,503)
  assert.equal(output.account,null)
  assert.equal(output.etf.data.candidateCount,3)
  await poll.refresh()
  assert.equal(calls,6)
})
test('one request group at a time, late replies after logout cannot repopulate a new session', async () => {
  const jobs = [], output = []
  const request = (path,options) => new Promise(resolve => jobs.push({resolve,signal:options.signal}))
  const poll = createHealthPoll({request,render:v=>output.push(v),loading:()=>{}})
  const before = poll.refresh()
  await poll.refresh()
  assert.equal(jobs.length,3)
  poll.stop()
  assert.ok(jobs.every(job => job.signal.aborted))
  const after = poll.refresh()
  jobs.slice(3).forEach(job => job.resolve(Response.json({id:2})))
  await after
  jobs.slice(0,3).forEach(job => job.resolve(Response.json({id:1})))
  await before
  assert.deepEqual(output.map(x => x.health.data.id),[2])
})
test('a stalled endpoint is cancelled without discarding the other checks', async () => {
  let result, loading
  const request = (path,opts) => path !== '/api/account-status' ? Response.json({read:true}) :
    new Promise((resolve,reject) => opts.signal.addEventListener('abort', () => reject(Error('timeout'))))
  const poll = createHealthPoll({request, timeoutMs:10, render:v=>{result=v}, loading:on=>{loading=on}})
  await poll.refresh()
  assert.equal(loading,false)
  assert.equal(result.account,null)
  assert.equal(result.health.data.read,true)
})

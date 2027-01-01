import {strict as assert} from 'node:assert'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import worker from './handler.mjs'
import {buildTicker} from './build-ticker.mjs'
import {OVERLAY} from './overlay.mjs'

const epoch = Date.parse('2027-01-02T12:10:00+08:00')
const source = 'official-ladder-v1'
const primary = ['long', 'inverse', 'leveraged']
const extra = ['JS5', 'SHAXY', 'TW10']
const all = [...primary, ...extra]
const prices = ['102.00', '98.00', '55.30', '101.00', '99.00', '100.00']
const ticker = '/api/ticker', products = '/api/products'

// Exercise the actual browser script served by the Worker using a fixed clock,
// local responses and controlled intervals. This test has no network access.
function samples(at) {
  const listingAt = epoch - 3600000
  const rows = extra.map((symbol, i) => [symbol, {
    symbol, phase: 'listed', status: 'active', quoteSeason: 159, prevClose: 100,
    price: Number(prices[i + 3]), at, asOf: at, ladderAt: at,
    listing: {at: listingAt, initialPrice: 100, season: 159, seriesId: symbol + ':' + listingAt}
  }])
  return {
    [ticker]: {
      source, fresh: true, points: [],
      quote: {
        source, season: 159, quoteAt: at, observedAt: at, market: {price: 102},
        inverse: {price: 98, basePrice: 100, baseLong: 100, longDayChange: 2, dayChange: -2}
      },
      nagi2: {
        source, phase: 'listed', seriesId: 'NAGI2-IPO-2027', status: 'fresh',
        observedAt: at, price: 55.3, pct: 4
      }
    },
    [products]: {asOf: at, ladderAt: at, products: Object.fromEntries(rows)}
  }
}

function element() {
  const classes = new Set()
  return {
    textContent: '', parentElement: {}, children: [], hidden: false, classes,
    classList: {
      add: k => classes.add(k), remove: k => classes.delete(k),
      toggle: (k, on) => on ? classes.add(k) : classes.delete(k)
    },
    append(...children) { this.children.push(...children) },
    replaceChildren() { this.children = [] },
    setAttribute(k,v) { this[k] = v }
  }
}

async function openOverlay(search = '', at = epoch, payload = samples(at)) {
  const response = await worker.fetch(new Request('https://obs.invalid/overlay' + search), {})
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.match(response.headers.get('content-security-policy'), /connect-src 'self'/)
  const html = await response.text()
  assert.equal(html, OVERLAY)
  const nodes = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m => [m[1], element()]))
  const row = element(), requests = [], intervals = new Map(), timers = new Map()
  const state = {now: at, payload}
  runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1], {
    location: {search}, URLSearchParams,
    Date: class extends Date { static now() { return state.now } },
    document: {
      getElementById: k => nodes[k], querySelector: () => row, createElementNS: element
    },
    setInterval(fn, ms) { intervals.set(ms, fn) },
    setTimeout(fn, ms) { timers.set(fn, state.now + ms); return fn },
    clearTimeout(fn) { timers.delete(fn) },
    async fetch(path, options) {
      requests.push({path, ...options})
      const payload = state.payload[path]
      return {ok: !!payload, json: async () => payload}
    }
  })
  await new Promise(resolve => setImmediate(resolve))
  for (const req of requests) {
    assert([ticker,products].includes(req.path))
    assert.equal(req.credentials, 'omit')
    assert.equal(req.cache, 'no-store')
    assert.equal(req.method ?? 'GET', 'GET')
    assert.equal(req.redirect, 'error')
  }
  return {
    row, state, nodes, paths: requests.map(r => r.path).sort(),
    visible: all.filter(k => !nodes[k].hidden),
    text: key => nodes[key].textContent,
    refresh: () => Promise.all([...intervals.values()].map(fn => fn())),
    advance(ms) {
      state.now += ms
      for (const [fn,end] of timers) if (end <= state.now) { timers.delete(fn); fn() }
    }
  }
}

test('OBS uses the generated template and the default view renders six simultaneous prices', async () => {
  assert.equal(buildTicker({check:true}), OVERLAY)
  const page = await openOverlay()
  assert.deepEqual(page.visible, all)
  assert.deepEqual(page.paths, [products, ticker])
  assert.deepEqual(all.map(k => page.text(k+'Price')), prices)
  assert.deepEqual(all.map(k => page.text(k+'Arrow')), ['▲','▼','▲','▲','▼','–'])
  assert(!page.row.classes.has('grid'))
  assert.match(OVERLAY,/\.row\{width:245px/)
  assert.match(OVERLAY,/\.row\.grid\{width:490px;[^}]*grid-template-rows:repeat\(3,61px\)/)
})

test('OBS grid, legacy, extra and single-stock layouts request only visible groups', async () => {
  const grid = await openOverlay('?layout=grid&spark=line')
  assert.deepEqual(grid.visible, all)
  assert(grid.row.classes.has('grid') && grid.row.classes.has('with-spark'))
  const cases = [['view=classic',primary],['view=extra',extra],
    ['instrument=NAGI',['long']],['instrument=NAGIR',['inverse']],
    ['instrument=NAGIL',['leveraged']],['instrument=NAGI2',['leveraged']],
    ...extra.map(k=>['instrument='+k,[k]])]
  for (const [query,expected] of cases) {
    const page = await openOverlay('?layout=grid&'+query)
    assert.deepEqual(page.visible, expected)
    assert.deepEqual(page.paths, [primary.includes(expected[0]) ? ticker : products])
    assert(!page.row.classes.has('grid'))
  }
})

test('OBS does not mix mismatched 2x and spot ticks, expires the held price and recovers on retry', async () => {
  const page = await openOverlay(), {text,state} = page
  page.advance(60000)
  state.payload = samples(state.now)
  state.payload[ticker].nagi2.observedAt -= 1000
  state.payload[ticker].nagi2.price = 777
  await page.refresh()
  assert.equal(text('leveragedPrice'),'55.30')
  assert.equal(text('leveragedDay'),'末筆 · 待同步')
  assert.equal(text('leveragedArrow'),'')
  assert.equal(text('inversePrice'),'98.00')
  assert.equal(text('inverseArrow'),'▼')
  page.advance(39999)
  assert.equal(text('leveragedPrice'),'55.30')
  page.advance(1)
  assert.equal(text('leveragedPrice'),'—')
  assert.equal(text('leveragedDay'),'報價待更新')
  state.payload = samples(state.now)
  state.payload[ticker].nagi2.price = 56
  await page.refresh()
  assert.equal(text('leveragedPrice'),'56.00')
  assert.equal(text('leveragedArrow'),'▲')
  state.payload[ticker].nagi2.status = 'stale'
  await page.refresh()
  assert.equal(text('leveragedDay'),'行情暫停')
  assert.equal(text('leveragedArrow'),'')
  state.payload[ticker].nagi2 = null
  await page.refresh()
  assert.equal(text('leveragedPrice'),'—')
})

test('OBS clips an interrupted 2x fallback at Taipei midnight or the ladder deadline', async () => {
  for (const at of [epoch, Date.parse('2027-01-31T23:59:50+08:00')]) {
    const page = await openOverlay('',at)
    if (at === epoch) page.state.payload[ticker].quote.observedAt -= 470000
    await page.refresh()
    page.state.payload[ticker] = null
    await page.refresh()
    assert.equal(page.text('leveragedDay'),'末筆 · 待同步')
    assert.equal(page.text('longPrice'),'—')
    assert.equal(page.text('TW10Price'),'100.00')
    page.advance(10000)
    assert.equal(page.text('leveragedPrice'),'—')
  }
})

test('OBS recovers each feed independently and rejects expired, mixed or missing product quotes', async () => {
  const page = await openOverlay('?layout=grid'), {text,state} = page
  state.payload[products] = null
  await page.refresh()
  assert.deepEqual(primary.map(k=>text(k+'Price')),prices.slice(0,3))
  for (const k of extra) assert.equal(text(k+'Day'),'行情未連線')
  state.payload = samples(epoch)
  state.payload[ticker] = null
  const rows = state.payload[products].products
  rows.JS5.symbol = 'SHAXY'
  delete rows.SHAXY
  await page.refresh()
  assert.equal(text('JS5Price'),'—')
  assert.equal(text('SHAXYPrice'),'—')
  assert.equal(text('TW10Price'),'100.00')
  assert.equal(text('inverseDay'),'行情未連線')
  page.advance(720001)
  await page.refresh()
  for (const k of extra) assert.equal(text(k+'Price'),'—')
  state.payload = samples(state.now)
  await page.refresh()
  assert.deepEqual(all.map(k=>text(k+'Price')),prices)
})

test('OBS requires valid current pre-IPO metadata before rendering a trial reference', async () => {
  const page = await openOverlay('?view=extra'), {state,text} = page
  const initial = state.payload[products]
  assert.equal(text('JS5Price'),'101.00')
  for (const symbol of extra) {
    initial.products[symbol] = {
      symbol,phase:'pre-ipo',status:'pending',price:null,listing:null,at:null,asOf:epoch,
      ladderAt:epoch,regions:{},...(symbol==='TW10'
        ? {size:10,selectionWaiting:true,candidatesCurrent:true,candidateSeason:159,candidateCount:5,coverage:0}
        : {lookup:symbol==='JS5'?'js5':'Shaxy'})
    }
  }
  await page.refresh()
  for (const k of extra) assert.equal(text(k+'Day'),'等待上市')
  const trial = await openOverlay('?view=extra',epoch,state.payload)
  for (const k of extra) {
    assert.equal(trial.text(k+'Price'),'100.00')
    assert.equal(trial.text(k+'Day'),'試撮基準')
    assert.equal(trial.text(k+'Arrow'),'')
    assert(trial.nodes[k].classes.has('trial'))
  }
  initial.products.TW10.candidatesCurrent = false
  initial.products.JS5.price = 100
  await trial.refresh()
  assert.equal(trial.text('TW10Price'),'—')
  assert.equal(trial.text('JS5Price'),'—')
  assert.equal(trial.text('SHAXYDay'),'試撮基準')
  trial.state.payload = samples(epoch)
  await trial.refresh()
  for (const k of extra) {
    assert.equal(trial.text(k+'Price'),prices[all.indexOf(k)])
    assert(!trial.nodes[k].classes.has('trial'))
  }
})

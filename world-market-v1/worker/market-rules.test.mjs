import test from 'node:test'
import assert from 'node:assert/strict'
import {marketRules as rules, createMarketRules} from './market-rules.mjs'
import {releaseVersion} from './version.mjs'
import {minimumSeason} from './season.mjs'
import {PRODUCTS} from './products.mjs'

test('ledger IDs and public tickers round-trip with no change to stored keys', () => {
  assert.deepEqual(rules.symbols, ['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10'])
  assert.equal(rules.toPublic('NAGI2'),'NAGIL')
  for (const p of rules.catalog) {
    assert.equal(rules.toLedger(p.ticker),p.id)
    assert.equal(rules.toPublic(p.id),p.ticker)
    assert.equal(rules.toLedger(p.id),p.id)
    assert.equal(rules.toPublic(p.ticker),p.ticker)
    assert.ok(Object.isFrozen(p))
    assert.equal(rules.quoteAge(p.ticker),p.id==='NAGI2'?480000:720000)
    assert.equal(rules.ipo[p.id],p.id==='NAGI2'?5408:10000)
  }
  for (const key of [null,undefined,'','ABC','constructor','__proto__','nagil']) {
    assert.equal(rules.toLedger(key),undefined)
    assert.equal(rules.toPublic(key),undefined)
  }
  assert.deepEqual(Object.keys(PRODUCTS),['JS5','SHAXY','TW10'])
  assert.equal(PRODUCTS.JS5.memberId, 'H291')
  assert.equal(PRODUCTS.TW10.size,10)
  assert.equal(rules.capitalSchema,'V33.8')
  assert.match(releaseVersion,/^V\d+\.\d+\.\d+$/)
})

test('IPO and market-maker price bands round inward in cents', () => {
  assert.deepEqual(rules.priceBand(5408),{minPriceCents:5138,maxPriceCents:5678})
  assert.deepEqual(rules.priceBand(10000),{minPriceCents:9500,maxPriceCents:10500})
  for (const price of [0,-1,0.01,Infinity,100000001]) assert.throws(()=>rules.priceBand(price))
  for (let c=1;c<=100000;c+=17) {
    const {minPriceCents:lo,maxPriceCents:hi}=rules.priceBand(c)
    assert.ok(lo*100>=95*c && (lo-1)*100<95*c && hi*100<=105*c && (hi+1)*100>105*c)
  }
})

test('IPO evidence expires at the Taipei month boundary and is ignored for a listed book', () => {
  const now=Date.parse('2027-01-31T23:59:59.999+08:00')
  assert.equal(minimumSeason(now),159)
  assert.equal(minimumSeason(now+1),160)
  assert.equal(minimumSeason(Date.parse('2028-01-01T00:00:00+08:00')),171)
  for (const p of rules.catalog) {
    const trial={source:'ipo',season:159,priceCents:p.ipoCents,...rules.priceBand(p.ipoCents)}
    const book={trial,asOf:now,reference:null}
    assert.deepEqual(rules.trialFromBook(book,p.ticker,now),trial)
    assert.equal(rules.trialFromBook(book,p.ticker,now+1),null)
    assert.equal(rules.trialFromBook({...book,reference:{}},p.id,now),null)
    assert.equal(rules.trialFromBook({...book,trial:{...trial,maxPriceCents:1}},p.id,now),null)
  }
})

test('one maker policy is immutable and shared without retaining any trading state',()=>{
  const second=createMarketRules()
  assert.deepEqual(second.maker,rules.maker)
  assert.throws(()=>{rules.maker.levels=1})
  assert.equal(second.maker.levels,5)
  assert.equal(second.maker.tick,1)
  assert.equal(second.maker.sharesPerLevel,5000)
  assert.equal(second.maker.cashPercent,80)
})

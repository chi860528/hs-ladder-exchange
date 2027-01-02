import assert from 'node:assert/strict'
import test from 'node:test'
import {createQuotePlanner} from './quote-plan.mjs'
import {marketRules} from '../../全球行情/worker/market-rules.mjs'

test('price priority, tick and budget are evaluated by the same pure planner', () => {
  const plan = createQuotePlanner(marketRules.maker, 1_000_000_000)
  const market = {price:5161, min:4903, max:5419}
  assert.deepEqual(plan.prices(market,'buy'), [5160,5159,5158,5157,5156])
  assert.deepEqual(plan.prices(market,'sell'), [5161,5162,5163,5164,5165])
  assert.deepEqual(plan.prices(market,'sell',5162), [5163,5164,5165])
  assert.deepEqual(plan.prices(market,'buy',5158), [5157,5156])
  assert.deepEqual(plan.allocate(plan.prices(market,'buy'),2), [{price:5160,n:1},{price:5159,n:1}])
  assert.deepEqual(plan.allocate([5160,5159],0), [])
  assert.equal(plan.allocate([5160],8000)[0].n,5000)
  const wider=createQuotePlanner({...marketRules.maker, tick:2}, 5160)
  assert.equal(wider.inside(5161,'buy'),5159)
  assert.deepEqual(wider.prices(market,'buy'),[5159,5157,5155,5153,5151])
  assert.deepEqual(wider.allocate([5159],900), [{price:5159,n:1}])
})

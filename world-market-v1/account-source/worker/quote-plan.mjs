// Work in integer cents and shares. A plan has no account, IO or clock.
// The ledger applies the resulting levels only after reserving real assets.
export function createQuotePlanner(policy, maxNotional) {
  const {tick, levels, sharesPerLevel} = policy
  if (![tick, levels, sharesPerLevel, maxNotional].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw RangeError('Invalid quote limits')
  }

  function inside(reference, side) {
    if (side === 'sell') return reference
    if (side === 'buy') return reference - tick
    throw TypeError('Unknown quote side')
  }

  function prices(market, side, blockedPrice = null) {
    const first = inside(market.price, side)
    const step = side === 'sell' ? tick : -tick
    const result = []
    for (let level = 0; level < levels; level++) {
      const price = first + step * level
      if (price < market.min || price > market.max) continue
      // Do not cross a higher-priority order that the broker cannot take.
      if (blockedPrice != null && (side === 'sell' ? price <= blockedPrice : price >= blockedPrice)) continue
      result.push(price)
    }
    return result
  }

  function allocate(prices, available) {
    const result = []
    for (const [index, price] of prices.entries()) {
      if (!available) break
      const slots = prices.length - index
      const n = Math.min(Math.ceil(available / slots), sharesPerLevel, Math.floor(maxNotional / price))
      if (n > 0) result.push({price, n})
      available -= n
    }
    return result
  }

  return Object.freeze({inside, prices, allocate})
}

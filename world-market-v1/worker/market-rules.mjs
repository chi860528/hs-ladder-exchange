// No environment, account balance or network dependency. The same factory is
// bundled into the trading Worker and classic browser scripts at build time.
export function createMarketRules() {
  const firstSeason = 159
  const firstYear = 2027
  const taipeiOffset = 8 * 60 * 60 * 1000
  const ttl = Object.freeze({normal: 12 * 60_000, leveraged: 8 * 60_000})
  const capitalSchema = 'V33.8'
  const maker = Object.freeze({
    levels: 5, tick: 1, sharesPerLevel: 5_000, cashPercent: 80, maxFills: 12
  })

  // id is the persistent ledger key. ticker is the public route and label.
  // Credit eligibility and quote source are separate decisions.
  const catalog = [
    {id:'NAGI',  label:'皓賢正股',    source:'market',   credit:true,  lookup:'Nagitololz'},
    {id:'NAGIR', label:'皓賢反1',     source:'market',   credit:true},
    {id:'NAGI2', label:'皓賢正2',     source:'summary',  credit:true,
     ticker:'NAGIL', ipoCents:5408, maxAge:ttl.leveraged},
    {id:'JS5',   label:'賊克股',      source:'products', credit:false, lookup:'js5', memberId:'H291'},
    {id:'SHAXY', label:'薛喜股',      source:'products', credit:false, lookup:'Shaxy'},
    {id:'TW10',  label:'台灣Top10 ETF',source:'products', credit:false, size:10}
  ].map(product => Object.freeze({
    ticker:product.id, ipoCents:10_000, maxAge:ttl.normal, ...product
  }))
  Object.freeze(catalog)
  const keys = new Map()
  for (const product of catalog) {
    for (const key of new Set([product.id, product.ticker])) {
      if (keys.has(key) || !/^[A-Z0-9]+$/.test(key)) throw Error('Ambiguous market symbol')
      keys.set(key, product)
    }
  }
  const products = key => keys.get(key)
  const toLedger = key => products(key)?.id
  const toPublic = key => products(key)?.ticker
  const symbols = Object.freeze(catalog.map(p => p.id))
  const tickers = Object.freeze(catalog.map(p => p.ticker))
  const index = (key, value) => Object.freeze(Object.fromEntries(catalog.map(p => [p[key],p[value]])))
  const labels = index('id','label')
  const ipo = index('id','ipoCents')
  const aliases = index('ticker','id')
  const publicLabels = index('ticker','label')
  const quoteAge = key => products(key)?.maxAge

  function seasonAt(at) {
    const d = new Date(at + taipeiOffset)
    return firstSeason + 12 * (d.getUTCFullYear() - firstYear) + d.getUTCMonth()
  }

  // Prices are integer cents. Round inward at both boundaries.
  function priceBand(cents) {
    if (!Number.isSafeInteger(cents) || cents < 1 || cents > 100_000_000) {
      throw RangeError('Invalid reference in cents')
    }
    return {
      minPriceCents: Math.ceil(cents * 95 / 100),
      maxPriceCents: Math.floor(cents * 105 / 100)
    }
  }

  function trialFromBook(book, symbol, now) {
    const product = products(symbol)
    const trial = book?.trial
    const season = seasonAt(now)
    if (!product || book.reference !== null || trial?.source !== 'ipo' ||
        season < firstSeason || trial.season !== season || seasonAt(book.asOf) !== season) return null
    const priceCents = product.ipoCents
    const limits = priceBand(priceCents)
    if (trial.priceCents !== priceCents || trial.minPriceCents !== limits.minPriceCents ||
        trial.maxPriceCents !== limits.maxPriceCents) return null
    return {source:'ipo', season, priceCents, ...limits}
  }
  return Object.freeze({
    catalog, symbols, tickers, aliases, labels, publicLabels, ipo, products, toLedger, toPublic,
    quoteAge, priceBand, trialFromBook, seasonAt, firstSeason, taipeiOffset, ttl, capitalSchema, maker
  })
}
export const marketRules = createMarketRules()

// Pure presentation rules shared by the browser build and the regression suite.
// No roster, credentials or broker actions are inputs to this function.
export function describeHealth(readings, rules) {
  const { health, account, etf } = readings
  const h = health?.data || {}
  const a = account?.data || {}
  const t = etf?.data || {}
  const now = health?.now
  const count = n => Number.isSafeInteger(n) && n >= 0
  const time = n => count(n) && n > 0 && n < 8640000000000000
  // Match sourceStatus (exclusive) and quote/candidate validity (inclusive).
  const age = at => time(at) && time(now) && at <= now + 10000 ? now - at : Infinity
  const recent = at => age(at) < rules.ttl.normal
  const version = v => typeof v === 'string' && /^V\d+\.\d+\.\d+$/.test(v) ? v : null
  const season = count(h.minimumSeason) && h.minimumSeason > 0 ? h.minimumSeason : null
  const notices = []
  const down = h.service !== 'up' || h.storage === 'unavailable'
  if (down) notices.push(h.storage === 'unavailable'
    ? '行情資料庫無法讀取，請稍後重新整理。' : '無法取得健康資料，請檢查連線後重試。')
  const regionNames = { AP: '亞太服', NA: '美服', EU: '歐服' }
  const regions = Object.entries(regionNames).map(([code, name]) => {
    const source = h.sources?.[code]
    const error = h.lastError?.[code]
    const previous = season && count(source?.season) && source.season < season
    const valid = !down && !error && season && count(source?.season) && !previous &&
      source?.valid === true && recent(source.at) && count(source.rows)
    let label = '無法讀取'
    if (valid) label = source.rows === 0 ? '官方空榜' : '正常'
    else if (!down) {
      if (previous || error === 'current season unavailable') label = '尚未換季'
      else if (error) label = '抓取失敗'
      else if (time(source?.at) && now - source.at >= rules.ttl.normal) label = '資料過期'
      notices.push(name + label + '，本輪筆數暫不採用。')
    }
    return { code, name, label, tone: valid ? 'ok' : 'bad', rows: valid ? source.rows : null,
      at: time(source?.at) ? source.at : null }
  })
  const available = regions.filter(r => r.tone === 'ok').length
  const collectorOK = health?.status === 200 && h.ok === true && h.collector === 'recent' &&
    available === regions.length && recent(h.asOf) && recent(h.lastSuccessAt)
  if (!down && !collectorOK && available === regions.length)
    notices.push('三服採集尚未確認全部成功，請檢查最後成功時間。')

  const discovery = h.discovery
  const freshScan = !down && recent(discovery?.at)
  const scanOK = freshScan && discovery.status === 'recent'
  const stats = [
    ['scanned', '已掃描'], ['added', '本輪新增'], ['pending', '待納入'], ['skipped', '略過']
  ].map(([key, name]) => ({key, name, value: freshScan && count(discovery[key]) ? discovery[key] : null}))
  const scan = { stats, ok: scanOK && stats.every(s => s.value !== null),
    memberCount: !down && count(h.memberCount) ? h.memberCount : null,
    minutes: count(discovery?.intervalMinutes) && discovery.intervalMinutes > 0 ? discovery.intervalMinutes : null }

  if (!down && !scan.ok) notices.push('天梯掃描資料不完整，統計僅供參考。')
  const active = a.mode === 'native' && a.access === true
  const checks = [
    ['帳務服務', active, '正常', a.mode === 'maintenance' ? '維護中' : '未就緒'],
    ['登入驗證資料表', a.sessionSchemaReady, '就緒', '未就緒'],
    ['券商分帳', a.brokerSeparated, '已分帳', '待核對'],
    ['券商帳本讀取', a.brokerReadCheck, '通過', '未通過'],
    ['自動造市設定', a.autoMaker, '已啟用', '未啟用']
  ].map(([name, state, yes, no]) => {
    const known = account?.status === 200 && typeof a.mode === 'string' && typeof state === 'boolean'
    return { name, label: known ? (state ? yes : no) : '無法確認',
      tone: !known ? 'warn' : state ? 'ok' : name === '自動造市設定' ? 'warn' : 'bad' }
  })
  const accountOK = checks.every(c => c.tone === 'ok')
  if (!accountOK) notices.push('帳務或造市檢查未全部通過，請查看「帳務與造市」。')
  if (version(a.version) && version(h.version) && a.version !== h.version)
    notices.push('帳務與行情版本不同，請稍後再確認。')

  const labels = {active:'報價正常', partial:'部分報價', pending:'等待當季報價', stale:'報價過期'}
  const products = rules.catalog.map(({id, label: name, ticker, source, maxAge}) => {
    const linked = source !== 'products'
    const listing = h.listing
    const product = h.products?.[id]
    let status = down ? null : linked ? (source === 'market' ? listing?.spot : listing?.leveraged) : product?.status
    const at = linked ? listing?.quoteAt : product?.at
    const quoteSeason = linked ? listing?.season : product?.season
    if (['active','partial'].includes(status) &&
        (age(at) > maxAge || !season || !count(quoteSeason) || quoteSeason < season)) status = 'stale'
    if (!linked && !down && age(h.productsAt) > rules.ttl.normal) status = 'stale'
    const known = typeof status === 'string' && Object.hasOwn(labels, status)
    let progress = null
    if (id === 'TW10' && status === 'pending' && etf?.status === 200 && t.symbol === id &&
        t.selectionWaiting === true && t.candidatesCurrent === true && season && t.candidateSeason === season &&
        t.asOf === h.productsAt && age(t.asOf) <= rules.ttl.normal && count(t.candidateCount) && count(t.size) && t.size > 0)
      progress = t.candidateCount + ' / ' + t.size
    return { name, ticker, label: known ? labels[status] : '無法確認', progress,
      tone: status === 'active' ? 'ok' : status === 'pending' ? 'idle' : status === 'partial' ? 'warn' : 'bad' }
  })
  if (!down && products.some(p => ['bad','warn'].includes(p.tone)))
    notices.push('有商品報價過期或不完整，請查看「天梯報價」。')
  if (!down && products.some(p => p.ticker === 'TW10' && p.tone === 'idle' && !p.progress))
    notices.push('台灣 Top10 候選進度尚未確認，請稍後更新。')
  const dbOffline = h.storage === 'unavailable'
  checks.unshift({name:'行情資料庫', label:dbOffline ? '讀取失敗' : down ? '無法確認' : '已連線',
    tone:dbOffline ? 'bad' : down ? 'warn' : 'ok'})
  const critical = down || !available || checks.some(c => c.tone === 'bad')
  const normal = collectorOK && scan.ok && accountOK && !notices.length
  return {
    title: normal ? '運作正常' : down && !dbOffline ? '無法確認狀態' : critical ? '服務異常' : '需要留意',
    tone: normal ? 'ok' : critical ? 'bad' : 'warn', notices,
    version: version(h.version), season, regions, checks, products, scan,
    sampledAt: time(h.asOf) ? h.asOf : null, successAt: time(h.lastSuccessAt) ? h.lastSuccessAt : null
  }
}

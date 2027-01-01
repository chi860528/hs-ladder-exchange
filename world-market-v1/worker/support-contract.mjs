// Pure wire contract shared by the broadcaster and the Worker. Keep the legacy
// order for readback. The test suite checks the six tickers against marketRules.
export const supportSymbols = Object.freeze(['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'])
export const supportCap = .02
export const supportTTL = 120_000
export const supportSkew = 10_000
export function supportEffect(weightedUp, weightedDown) {
  // The operation order matters for exact comparison with existing senders.
  const pressure = (weightedUp - weightedDown) / (2 + weightedUp + weightedDown)
  return {pressure, adjustment: supportCap * pressure}
}
export const clampSupport = rate => Math.max(-supportCap, Math.min(supportCap, rate))

// Only allow these aggregate fields out of the local ledger. Never spread
// reward records, proof records, usernames or pairing credentials into a POST.
export function supportPayload(view) {
  const configured = supportSymbols.filter(k => view.configured?.includes(k))
  const monitoring = configured.filter(k => view.listening === true &&
    (!view.monitoring || view.monitoring.includes(k)))
  const symbols = {}
  for (const k of supportSymbols) {
    const row = view.symbols[k]
    const {up,down,accounts,weightedUp,weightedDown,pressure,adjustment} = row
    if (![up,down,accounts].every(n => Number.isSafeInteger(n) && n >= 0) ||
        accounts !== up+down ||
        ![weightedUp,weightedDown,pressure,adjustment].every(Number.isFinite)) {
      throw Error('Invalid aggregate row')
    }
    symbols[k] = {up,down,accounts,weightedUp,weightedDown,pressure,adjustment}
    if (accounts && Number.isSafeInteger(row.expiresAt)) symbols[k].expiresAt = row.expiresAt
  }
  const result = {enabled:view.enabled === true,listening:monitoring.length>0,at:view.at,configured,monitoring,symbols}
  if (view.audit) {
    const a = view.audit
    const {checkedAt,connectedAt,signalAt} = a
    const audit = {checkedAt,connectedAt,signalAt}
    for (const name of ['paired','redeemable','add','update']) {
      audit[name] = configured.filter(k => a[name].includes(k))
    }
    audit.counted = Object.fromEntries(supportSymbols.map(k => [k,a.counted[k]]))
    if (![checkedAt,connectedAt,signalAt].every(t => t===null || Number.isSafeInteger(t)) ||
        !Object.values(audit.counted).every(n => Number.isSafeInteger(n) && n>=0)) {
      throw Error('Invalid audit data')
    }
    result.audit = audit
  }
  return result
}

function sameSet(a,b) {
  return Array.isArray(a) && a.length===b.length && b.every(k=>a.includes(k))
}
// A POST alone does not prove that the server is showing the same votes.
// This checks the transmitted snapshot, not per-product Twitch verification.
export function matchesSupport(sent, received) {
  const audit = sent.audit
  return !!audit && !!received?.audit && received.fresh === true &&
    received.at === sent.at && received.enabled === sent.enabled && received.listening === sent.listening &&
    ['configured','monitoring'].every(k => sameSet(received[k],sent[k])) &&
    ['paired','redeemable','add','update'].every(k => sameSet(received.audit[k],audit[k])) &&
    ['checkedAt','connectedAt','signalAt'].every(k => received.audit[k]===audit[k]) &&
    supportSymbols.every(k => {
      const row = sent.symbols[k], read = received.symbols?.[k]
      return received.audit.counted?.[k]===audit.counted[k] && !!read &&
        Object.entries(row).every(([field,value]) => read[field]===value) &&
        read.expiresAt === row.expiresAt &&
        (read.priceAdjustment === undefined ||
          (Number.isFinite(read.priceAdjustment) && Math.abs(read.priceAdjustment -
            supportEffect(row.weightedUp,row.weightedDown).adjustment) <= Number.EPSILON))
    })
}

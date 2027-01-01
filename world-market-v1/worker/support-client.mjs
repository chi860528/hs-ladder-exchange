// Desktop adapter. No binding or network access at module initialization.
// A generation distinguishes A -> pause -> A even when both pairings use the
// same key. Keep at most one pending refresh, and rebuild it from current data.
import {supportPayload, matchesSupport} from './support-contract.mjs'
export function createSupportPublisher({
  origin, getKey, getLegacyKey, getRevision = () => 0, isHealthy = () => true,
  makeSupport, clock = Date.now, fetcher = fetch
}) {
  let running = false, again = false
  async function attempt() {
    const key = getKey(), revision = getRevision()
    const current = () => isHealthy() && revision === getRevision() &&
      getKey() === key && getLegacyKey() !== key
    if (!key || !current()) return
    try {
      if (!/^[A-Za-z0-9_-]{43}$/.test(key)) throw Error('Invalid key')
      const view = makeSupport()
      if (!view || !Number.isSafeInteger(view.at) || view.at > clock()) return
      const sent = supportPayload(view)
      const r = await fetcher(origin+'/api/support-publish',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
        body:JSON.stringify(sent),cache:'no-store',signal:AbortSignal.timeout(10000),redirect:'error'
      })
      if (!current()) return
      const status = {ok:r.ok,status:r.status,at:sent.at,configured:sent.configured.length,monitoring:sent.monitoring.length}
      if (!r.ok || !sent.audit) return status
      let verified = false
      try {
        const ack = await r.json()
        if (!current()) return
        if (ack?.ok === true && ack.at === sent.at) {
          const read = await fetcher(origin+'/api/support',{
            method:'GET',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(7000),redirect:'error'
          })
          if (!current()) return
          if (read.ok) verified = matchesSupport(sent,(await read.json()).support)
        }
      } catch { /* Receipt is unverified until the next heartbeat. */ }
      if (current()) return {...status,verified}
    } catch {
      if (current()) return {ok:false,status:0}
    }
  }
  return async function publish() {
    if (running) { again = true; return }
    running = true
    try {
      let status
      do {
        again = false
        status = await attempt()
      } while (again)
      return status
    } finally { running = false }
  }
}

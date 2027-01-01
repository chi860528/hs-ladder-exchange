// This module deliberately has no access to the studio API wrapper or its key.
export function createHealthPoll({request, render, loading, timeoutMs = 10000}) {
  let current = null
  async function read(path, signal) {
    try {
      const res = await request(path, {
        method:'GET', credentials:'omit', cache:'no-store', redirect:'error',
        referrerPolicy:'no-referrer', signal
      })
      if (!res.ok && !(path === '/health' && res.status === 503)) return null
      const data = await res.json()
      if (!data || typeof data !== 'object' || Array.isArray(data)) return null
      const now = Date.parse(res.headers.get('date')) || Date.now()
      return {data, status:res.status, now}
    } catch {
      return null
    }
  }
  function stop() {
    current?.abort()
    current = null
    loading(false)
  }
  async function refresh() {
    if (current) return
    const task = new AbortController()
    current = task
    const timer = setTimeout(() => task.abort(), timeoutMs)
    loading(true)
    try {
      const [health, account, etf] = await Promise.all([
        read('/health', task.signal), read('/api/account-status', task.signal),
        read('/api/products/TW10', task.signal)
      ])
      if (current === task) render({health, account, etf})
    } finally {
      clearTimeout(timer)
      if (current === task) {
        current = null
        loading(false)
      }
    }
  }
  return {refresh, stop}
}

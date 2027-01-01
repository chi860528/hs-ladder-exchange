// This build has no market data, credentials or external dependencies.
// Run "node worker/build-ticker.mjs [--check]" from world-market-v1.
import {existsSync, readFileSync, writeFileSync} from 'node:fs'

const template = new URL('./ticker.html', import.meta.url)
const output = new URL('./ticker-view.mjs', import.meta.url)

export function renderTicker(html) {
  return '// Generated from worker/ticker.html by worker/build-ticker.mjs.\n' +
    'export const OVERLAY=' + JSON.stringify(html) + ';\n'
}

export function buildTicker({check = false} = {}) {
  const html = readFileSync(template, 'utf8')
  const module = renderTicker(html)
  if (!existsSync(output) || readFileSync(output, 'utf8') !== module) {
    if (check) throw Error('Stale ticker-view.mjs. Run node worker/build-ticker.mjs')
    writeFileSync(output, module)
  }
  // The desktop pack uses these exact bytes for its local HTML route.
  return html
}

if (import.meta.main) buildTicker({check: process.argv.includes('--check')})

// Offline gate. Exercise the real public routes without D1, tokens or a network.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import worker from '../world-market-v1/worker/handler.mjs'
import {releaseInfo, releaseVersion} from '../world-market-v1/worker/version.mjs'
import {marketRules} from '../world-market-v1/worker/market-rules.mjs'
import {supportSymbols} from '../world-market-v1/worker/support-contract.mjs'
import {buildTicker} from '../world-market-v1/worker/build-ticker.mjs'
import {OVERLAY} from '../world-market-v1/worker/overlay.mjs'

const root = new URL('../', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')
const json = file => JSON.parse(read(file))
const release = json('release.json')
const {version, baseCommit, schemaMigration} = release
assert.match(version, /^\d+\.\d+\.\d+$/)
assert.equal(release.branch, 'main')
assert.equal(release.productionBranch, 'world-market-v1')
for (const file of ['package.json', 'world-market-v1/package.json']) {
  assert.equal(json(file).version, version, file)
}
assert.deepEqual(releaseInfo, {version, baseCommit, schemaMigration, capitalSchema: marketRules.capitalSchema})
assert.equal(releaseVersion, 'V' + version)
const config = json('world-market-v1/wrangler.jsonc')
assert.equal(config.name, 'hs-global-indices')
assert.equal(config.main, 'worker/handler.mjs')
assert.deepEqual(config.d1_databases.map(d => d.binding).sort(), ['DB','TRADE_DB'])
assert.deepEqual(config.triggers.crons, ['* * * * *'])
assert.deepEqual(supportSymbols, ['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'])
assert.deepEqual(Object.keys(marketRules.publicLabels).sort(), [...supportSymbols].sort())
assert.equal(buildTicker({check:true}), OVERLAY)
async function get(path) {
  const response = await worker.fetch(new Request('https://local.invalid' + path), {})
  assert.equal(response.status, 200, path)
  return response
}
assert.deepEqual(await (await get('/api/release')).json(), releaseInfo)
for (const route of ['/overlay', '/overlay?layout=grid']) {
  assert.equal(await (await get(route)).text(), OVERLAY, route)
}
for (const file of ['public-book-panel.html','public-views.mjs','account-runtime.mjs']) {
  const html = read('world-market-v1/worker/' + file)
  const labels = file === 'account-runtime.mjs' ? ['我的帳戶 ', '正式撮合簿｜爐石全球交易所 '] : ['正式撮合行情 · ']
  for (const label of labels) {
    const versions = html.split(label).slice(1).map(part => part.match(/^V\d+\.\d+\.\d+/)?.[0])
    assert.deepEqual([...new Set(versions)], [releaseVersion], file + ' ' + label)
  }
}
console.log('PASS', releaseVersion, 'packages, worker routes, public and account views, six symbols, OBS and deployment target')

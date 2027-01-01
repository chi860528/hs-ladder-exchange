import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {fileURLToPath} from 'node:url'

const audit = fileURLToPath(new URL('./dependency-audit.mjs', import.meta.url))

function inspect(t, files, expected, entry = 'index.mjs') {
  const dir = mkdtempSync(path.join(tmpdir(), 'hs 依賴-'))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  for (const [name, source] of Object.entries(files)) {
    const target = path.join(dir, name)
    mkdirSync(path.dirname(target), {recursive:true})
    writeFileSync(target, source)
  }
  const args = ['--experimental-vm-modules', '--no-warnings', audit, dir, entry, '--strict']
  const run = spawnSync(process.execPath, args, {encoding:'utf8', timeout:15_000})
  assert.equal(run.status, expected ? 0 : 1, run.stderr || run.stdout)
  const report = JSON.parse(run.stdout)
  assert.equal(report.ok, expected)
  return report
}

test('static, lazy, re-export and built-in dependencies link without running project code', t => {
  const report = inspect(t, {
    'index.mjs':`
      import {readFileSync} from 'node:fs'
      export {book} from './bridge.mjs'
      const url = new URL('片段.html', import.meta.url)
      const lazy = () => import('./子目錄/prices.mjs')
      // import('./comment.mjs')
      const sample = "import('./example.mjs')"
      throw Error('must not run')
    `,
    'bridge.mjs':"export {book} from './子目錄/prices.mjs'",
    '子目錄/prices.mjs':'export const book = []',
    '片段.html':'<span></span>'
  }, true)
  assert.equal(report.entries[0].modules, 3)
  assert.equal(report.entries[0].edges, 3)
})

test('stale named exports fail even in an entry reached by a lazy import', t => {
  const report = inspect(t, {
    'index.mjs':"const load = () => import('./load.mjs')",
    'load.mjs':"import {oldName} from './price.mjs'",
    'price.mjs':'export const price = 123'
  }, false)
  assert.match(report.entries[0].linkError, /oldName/)
})

test('direct self-reference and two-module cycles are both rejected', t => {
  const report = inspect(t, {
    'index.mjs':"import './index.mjs'; import './a.mjs'",
    'a.mjs':"import './b.mjs'",
    'b.mjs':"import './a.mjs'"
  }, false)
  assert.deepEqual(report.cycles.sort(), [['a.mjs','b.mjs'], ['index.mjs']])
})

test('literal lazy imports, bare relative assets and paths with incorrect case are checked', t => {
  const report = inspect(t, {
    'index.mjs':`
      import './Quotes.mjs'
      await import('./missing.mjs')
      new URL('brokers.html', import.meta.url)
      new URL('./absent.sql', import.meta.url)
    `,
    'quotes.mjs':'export const quotes = []'
  }, false)
  assert.deepEqual(report.missing, [['index.mjs','./Quotes.mjs'], ['index.mjs','./missing.mjs']])
  assert.deepEqual(report.assetMissing, [['index.mjs','brokers.html'], ['index.mjs','./absent.sql']])
})

test('strict audit catches invalid syntax and unapproved externals outside the entry graph', t => {
  const report = inspect(t, {
    'index.mjs':'export default true',
    'unreachable.mjs':'export const missing = ;',
    'consumer.mjs':"import 'market-package'"
  }, false)
  assert.equal(report.syntax[0][0], 'unreachable.mjs')
  assert.deepEqual(report.external, [['consumer.mjs','market-package']])
})

test('a missing entry or unbuilt static import never reports success', t => {
  const empty = inspect(t, {'unrelated.mjs':''}, false)
  assert.equal(empty.entries[0].missing, true)
  const missing = inspect(t, {'index.mjs':"import './dist/server/index.js'"}, false)
  assert.deepEqual(missing.missing, [['index.mjs','./dist/server/index.js']])
  const built = inspect(t, {
    'index.mjs':"import './dist/server/index.js'",
    'dist/server/index.js':'export default {}'
  }, true)
  assert.equal(built.entries[0].modules, 2)
})

// Run from an unpacked build with Node 24, npm and Python 3.
// node 開發備份/verify-release.mjs
// All rebuilds, temporary data, test writes and npm logs stay in a disposable
// directory. The source package is read-only. No installation or deployment.
import {spawnSync} from 'node:child_process'
import {cpSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs'
import {createServer} from 'node:net'
import {tmpdir} from 'node:os'
import {basename, delimiter, join, relative, resolve, sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const dev = '開發備份'
const globalDir = dev + '/全球行情'
const trading = dev + '/正式雲端'
const stream = '正式串接'
const offline = '離線驗收'
const worker = globalDir + '/worker/'
const tradeWorker = trading + '/worker/'
const packages = [globalDir, trading, stream].map(dir => dir + '/package.json')
const node = process.execPath
const read = (dir, name) => readFileSync(join(dir, name))
const manifest = (dir, name) => JSON.parse(read(dir, name))
const names = (dir, pattern) => readdirSync(dir).filter(name => pattern.test(name)).sort()

function cleanCopy(dest) {
  // These outputs must be recreated from sources even if an old build exists.
  const migrations = names(join(root, trading, 'drizzle'), /\.sql$/)
  const copies = names(join(root, offline, 'drizzle'), /\.sql$/)
  if (!migrations.length || JSON.stringify(migrations) !== JSON.stringify(copies)) {
    throw Error('離線驗收與正式雲端的遷移檔案清單不一致，請先重建。')
  }
  const generated = new Set([
    ...['generated.mjs','public-views.mjs','studio-view.mjs','account-runtime.mjs','version.mjs','session-schema.mjs',
      'public-book-panel.js','public-book-panel.html','page.html'].map(name => worker + name),
    ...['embedded-rules.js','holders.html','book.html'].map(name => tradeWorker + name),
    stream + '/stream/support-client.mjs', stream + '/stream/support-contract.mjs', stream + '/stream/version.mjs', stream + '/stream/ticker.html', worker + 'ticker-view.mjs', offline + '/worker/index.mjs',
    ...migrations.map(name => offline + '/drizzle/' + name)
  ])
  const ignored = new Set(['dist', '.git', '.wrangler', 'node_modules', '__pycache__', '.nagi-local'])
  cpSync(root, dest, {recursive:true, filter(source) {
    const name = basename(source)
    const local = relative(root, source).split(sep).join('/')
    if (ignored.has(name) || /^(?:\.env|\.dev\.vars|\.npmrc)|publish-key\.txt$|^twitch-\d+.*\.json$/i.test(name)) return false
    if (lstatSync(source).isSymbolicLink()) throw Error('無法驗證符號連結 ' + local)
    return !generated.has(local)
  }})
  // package.json is also a build input. Force its generated version to be
  // repopulated without discarding scripts or other source fields.
  for (const name of packages) {
    const pkg = manifest(dest, name)
    delete pkg.version
    writeFileSync(join(dest, name), JSON.stringify(pkg))
  }
  return [...generated, ...packages]
}

function compareBuild(dest, outputs) {
  const changed = outputs.filter(name => !read(root, name).equals(read(dest, name)))
  if (changed.length) throw Error('重建內容與原檔不同，請更新產生檔再驗證。\n' + changed.join('\n'))
  if (!read(dest, trading + '/dist/server/index.js').equals(read(dest, offline + '/worker/index.mjs'))) {
    throw Error('離線驗收程式與本次建置的交易程式不一致。')
  }
  for (const name of names(join(dest, trading, 'drizzle'), /\.sql$/)) {
    if (!read(dest, trading + '/drizzle/' + name).equals(read(dest, offline + '/drizzle/' + name))) {
      throw Error('遷移檔案不一致 ' + name)
    }
  }
}

// The local HTTP test uses a fixed loopback address. Never send synthetic
// broker operations to an instance already running there.
async function checkTestPort() {
  const listener = createServer()
  await new Promise((ok, fail) => {
    listener.once('error', err => fail(Error('本機測試需要空閒的 127.0.0.1:8789。' + err.message)))
    listener.listen(8789, '127.0.0.1', () => listener.close(ok))
  })
}

function python(env, cwd) {
  const commands = process.platform === 'win32' ? [['py', '-3'], ['python'], ['python3']] : [['python3'], ['python']]
  for (const [bin, ...args] of commands) {
    const check = spawnSync(bin, [...args, '-c', 'import sys; sys.exit(sys.version_info.major != 3)'],
      {env, cwd, windowsHide:true, timeout:10_000})
    if (check.status === 0) return [bin, ...args]
  }
  throw Error('找不到 Python 3。')
}

async function verify(temp) {
  const dest = join(temp, 'project')
  const outputs = cleanCopy(dest)
  const env = {
    TMPDIR:temp, TEMP:temp, TMP:temp, PYTHONUTF8:'1', PYTHONDONTWRITEBYTECODE:'1',
    NAGI_DATA_DIR:join(temp, 'synthetic'), npm_config_cache:join(temp, 'npm-cache'),
    npm_config_offline:'true', npm_config_update_notifier:'false', NO_COLOR:'1'
  }
  // Do not inherit credentials, test Worker overrides or startup hooks.
  for (const name of ['PATH','PATHEXT','SystemRoot','SystemDrive','ComSpec','WINDIR','APPDATA','LOCALAPPDATA',
    'USERPROFILE','HOME','LANG','LC_ALL','TZ','NAGI_TEST_CHROMIUM','PLAYWRIGHT_BROWSERS_PATH']) {
    if (process.env[name]) env[name] = process.env[name]
  }
  // Keep optional Playwright discoverable without copying dependencies.
  env.NODE_PATH = [join(root, stream, 'node_modules'), join(root, 'node_modules'), process.env.NODE_PATH]
    .filter(Boolean).join(delimiter)
  const npm = process.platform === 'win32' ? [env.ComSpec || 'cmd.exe', '/d', '/c', 'npm.cmd'] : ['npm']
  function run(label, folder, [command, ...args], expectTests = false) {
    console.log('▶ ' + label)
    const result = spawnSync(command, args, {
      cwd:join(dest, folder), env, encoding:'utf8', windowsHide:true, maxBuffer:16 * 1024 * 1024
    })
    if (result.error) throw result.error
    if (result.status !== 0) {
      process.stderr.write(result.stdout + result.stderr)
      throw Error(label + ' 失敗，結束狀態 ' + (result.signal ?? result.status))
    }
    const output = result.stdout
    const counts = [...output.matchAll(/^(?:ℹ|#) tests (\d+)/gm)].map(match => Number(match[1]))
    if (expectTests && (!counts.length || counts.includes(0) || /^(?:ℹ|#) (fail|cancelled|skipped|todo) [1-9]/m.test(output))) {
      process.stderr.write(output)
      throw Error(label + ' 未完整執行。')
    }
    if (counts.length) console.log('  測試通過 ' + counts.join('、'))
    for (const warning of output.match(/^SKIP .+$/gm) ?? []) console.warn('  ' + warning)
    return output
  }

  run('在空白建置目錄重建', dev, [...python(env, dest), 'rebuild-runtime.py'])
  compareBuild(dest, outputs)
  console.log('  ' + outputs.length + ' 個產生檔與套件設定逐位元組一致。')
  run('核對模板與版本', dev, [node, 'render.mjs', '--check'])
  const report = JSON.parse(run('檢查模組依賴', '.', [
    node, '--experimental-vm-modules', '--no-warnings', dev + '/dependency-audit.mjs', '.', '--strict'
  ]))
  if (!report.ok || !report.entries?.length) throw Error('依賴檢查沒有產生有效報告。')
  console.log('  ' + report.allJS + ' 個模組，' + report.entries.length + ' 個入口。')
  run('依賴檢查器回歸', dev, [node, '--test', 'dependency-audit.test.mjs'], true)
  run('全球行情', globalDir, [...npm, 'test'], true)
  run('全球站報價與本機顯示相容性', dev, [node, '--test', 'display-contract.test.mjs'], true)
  const tests = names(join(dest, tradeWorker), /^test-.*\.mjs$/).map(name => 'worker/' + name)
  if (!tests.length) throw Error('找不到交易程式測試。')
  run('交易程式', trading, [node, '--test', ...tests], true)
  run('離線回歸', '.', [node, '回歸檢查/run.mjs'], true)
  await checkTestPort()
  const log = run('本機串接', stream, [...npm, 'run', 'check'])
  if (!/^PASS /m.test(log)) throw Error('本機串接未回報測試結果。')
  const browser = /^PASS .*Chromium synthetic desktop/m.test(log)
  if (env.NAGI_TEST_CHROMIUM && !browser) throw Error('指定的 Chromium 測試未執行。')
  if (browser) console.log('  Chromium 桌面、平板及手機版面通過。')
  compareBuild(dest, outputs)
}

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 24) throw Error('請使用 Node.js 24 以上版本。')
  const tempBase = resolve(tmpdir())
  if (tempBase === resolve(root) || tempBase.startsWith(resolve(root) + sep)) {
    throw Error('暫存目錄必須位於專案資料夾之外。')
  }
  const temp = mkdtempSync(join(tempBase, 'hs-verify-'))
  try {
    await verify(temp)
  } finally {
    rmSync(temp, {recursive:true, force:true, maxRetries:3})
  }
  console.log('PASS 完成離線重建與驗證。未連線部署或操作正式帳本。')
}

main().catch(error => {
  console.error('FAIL ' + error.message)
  process.exitCode = 1
})

// Run npm run verify:integration in a clean checkout. No application module
// is evaluated by this dependency audit. Only the built-in exports are linked.
import {readdirSync, readFileSync, statSync, lstatSync} from 'node:fs'
import {isBuiltin} from 'node:module'
import path from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import * as vm from 'node:vm'

const mainEntries = [
  'worker/index.js', 'stream/twitch-server.mjs', 'stream/import-holders.mjs',
  'world-market-v1/worker/handler.mjs', 'world-market-v1/worker/support-client.mjs',
  'independent-host/dist/index.mjs', 'market-design/thmi/thmi.mjs'
]
// review-v337 is documented as incomplete source excerpts, not an application.
// packaging is an assembly input, not a standalone module tree. Its complete
// dependency graph is verified after assembly by build-desktop-release.py --verify.
// Keep following explicit imports into either directory from live modules.
const skip = new Set(['.git', 'node_modules', 'dist', '.wrangler', '.nagi-local'])
const isCode = file => /\.(?:js|mjs)$/.test(file)
const slash = name => name.split(path.sep).join('/')

function* sources(dir, baseDir = dir) {
  for (const item of readdirSync(dir, {withFileTypes:true})) {
    if (skip.has(item.name) || (dir === baseDir && ['review-v337','packaging'].includes(item.name))) continue
    const file = path.join(dir, item.name)
    if (item.isDirectory()) yield* sources(file, baseDir)
    else if (item.isFile() && isCode(file)) yield file
  }
}

// V8 exposes static import/export requests directly. For literal import()
// and URL constructors, skip quoted example code and comments. Never eval a
// string from the application to resolve a computed file or URL.
function literals(source) {
  const imports = [], assets = []
  let computedImports = 0
  const tokens = /\/\*[^]*?\*\/|\/\/[^\n\r]*|(['"`])(?:\\[^]|(?!\1)[^\\])*?\1|\b(import|new\s+URL)\s*\(\s*/g
  const literal = /^(['"`])([^'"\x60\\\r\n]*)\1\s*/
  for (const token of source.matchAll(tokens)) {
    const kind = token[2]
    if (!kind) continue
    const tail = source.slice(token.index + token[0].length)
    const match = literal.exec(tail)
    const spec = match?.[2]
    const fixed = match && !(match[1] === '`' && spec.includes('${'))
    const rest = fixed && tail.slice(match[0].length)
    if (kind === 'import') {
      if (fixed && /^[),]/.test(rest)) imports.push(spec)
      else computedImports++
    } else if (fixed && /^,\s*import\.meta\.url\s*,?\s*\)/.test(rest)) {
      assets.push(spec)
    }
  }
  return {imports, assets, computedImports}
}

// One report per strongly connected component, including a direct self import.
function findCycles(graph) {
  const stack = [], active = new Set(), order = new Map(), low = new Map(), groups = []
  function visit(file) {
    low.set(file, order.size)
    order.set(file, order.size)
    stack.push(file)
    active.add(file)
    for (const next of graph.get(file)) {
      if (!order.has(next)) {
        visit(next)
        low.set(file, Math.min(low.get(file), low.get(next)))
      } else if (active.has(next)) {
        low.set(file, Math.min(low.get(file), order.get(next)))
      }
    }
    if (low.get(file) !== order.get(file)) return
    const group = []
    let node
    do {
      node = stack.pop()
      active.delete(node)
      group.push(node)
    } while (node !== file)
    if (group.length > 1 || graph.get(file).has(file)) groups.push(group.sort())
  }
  for (const file of graph.keys()) if (!order.has(file)) visit(file)
  return groups
}

async function audit(root, entries) {
  const base = path.resolve(root)
  const rel = file => slash(path.relative(base, file))
  const graph = new Map(), modules = new Map(), builtins = new Map()
  const syntax = [], missing = [], assetMissing = [], external = [], linkErrors = [], computedImports = []
  const names = new Map()
  // Check exact case even on Windows. Reject links and paths outside the package.
  function exists(file, directoryAllowed = false) {
    const local = rel(file)
    if (!local) return directoryAllowed
    if (local === '..' || local.startsWith('../') || path.isAbsolute(local)) return false
    let current = base
    for (const part of local.split('/')) {
      if (!names.has(current)) names.set(current, new Set(readdirSync(current)))
      if (!names.get(current).has(part)) return false
      current = path.join(current, part)
      const info = lstatSync(current)
      if (info.isSymbolicLink() || (current !== file && !info.isDirectory())) return false
    }
    const info = statSync(file)
    return info.isFile() || (directoryAllowed && info.isDirectory())
  }
  function resolve(spec, from) {
    try {
      return fileURLToPath(new URL(spec, pathToFileURL(from)))
    } catch {
      return null
    }
  }
  // Build output is traversed only when explicitly referenced by source.
  const files = new Set(sources(base))
  const roots = entries.map(name => path.resolve(base, name))
  for (const file of roots) if (exists(file) && isCode(file)) files.add(file)
  for (const file of files) {
    const id = rel(file)
    const edges = new Set()
    graph.set(id, edges)
    const source = readFileSync(file, 'utf8')
    let mod
    try {
      mod = new vm.SourceTextModule(source, {identifier:file})
    } catch (err) {
      syntax.push([id, err.message])
      continue
    }
    modules.set(file, mod)
    const extras = literals(source)
    if (extras.computedImports) computedImports.push([id, extras.computedImports])
    const requests = mod.moduleRequests?.map(request => request.specifier) ?? mod.dependencySpecifiers
    for (const spec of new Set([...requests, ...extras.imports])) {
      if (isBuiltin(spec)) continue
      if (!/^\.\.?\//.test(spec)) {
        external.push([id, spec])
        continue
      }
      const target = resolve(spec, file)
      if (!target || !isCode(target) || !exists(target)) {
        missing.push([id, spec])
        continue
      }
      edges.add(rel(target))
      files.add(target)
    }
    for (const spec of new Set(extras.assets)) {
      const target = resolve(spec, file)
      if (!target || !exists(target, true)) assetMissing.push([id, spec])
    }
  }
  // Synthetic builtins expose the same export names as this Node version.
  // A missing named export or an ambiguous re-export fails during linking.
  async function link(spec, from) {
    if (isBuiltin(spec)) {
      if (!builtins.has(spec)) {
        const ns = await import(spec)
        builtins.set(spec, new vm.SyntheticModule(Object.keys(ns), () => {}, {identifier:spec}))
      }
      return builtins.get(spec)
    }
    const target = modules.get(resolve(spec, from.identifier))
    if (!target) throw Error('Unresolved import ' + spec + ' from ' + rel(from.identifier))
    return target
  }
  for (const [file, mod] of modules) {
    if (mod.status !== 'unlinked') continue
    try {
      await mod.link(link)
    } catch (err) {
      linkErrors.push([rel(file), err.message])
    }
  }
  const cycles = findCycles(graph)
  function summarize(entry) {
    if (!graph.has(entry)) return {entry, missing:true}
    const seen = new Set([entry])
    const fanIn = new Map()
    let edges = 0
    for (const file of seen) {
      for (const dep of graph.get(file)) {
        seen.add(dep)
        fanIn.set(dep, (fanIn.get(dep) ?? 0) + 1)
        edges++
      }
    }
    const relevant = rows => rows.filter(([file]) => seen.has(file))
    const top = rows => [...rows].sort((a,b) => b[1] - a[1]).slice(0, 5)
    return {
      entry, modules:seen.size, edges, cycles:relevant(cycles), missing:relevant(missing),
      external:relevant(external), assetMissing:relevant(assetMissing), syntax:relevant(syntax),
      linkError:relevant(linkErrors)[0]?.[1] ?? null, fanIn:top(fanIn),
      largest:top([...seen].map(name => [name, statSync(path.join(base, name)).size]))
    }
  }
  const results = roots.map(file => summarize(rel(file)))
  const ok = !results.some(entry => entry.missing === true) &&
    [syntax, missing, external, assetMissing, linkErrors, cycles].every(list => !list.length)
  const nonTestJS = [...graph.keys()].filter(name => !/(^|[/.\-])tests?([/.\-]|$)/.test(name)).length
  return {ok, root, allJS:files.size, nonTestJS, syntax, missing, external, assetMissing,
    cycles, linkErrors, computedImports, entries:results}
}

const args = process.argv.slice(2)
if (!vm.SourceTextModule) throw Error('Run Node.js 24 with --experimental-vm-modules')
if (args.some(arg => arg.startsWith('--') && arg !== '--strict')) throw Error('Unknown dependency audit option')
const [root = fileURLToPath(new URL('../', import.meta.url)), ...entries] = args.filter(arg => arg !== '--strict')
const result = await audit(root, entries.length ? entries : mainEntries)
console.log(JSON.stringify(result, null, 2))
if (args.includes('--strict') && !result.ok) process.exitCode = 1

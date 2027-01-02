// Verify the tracked views in an isolated build. Never rewrite a checkout's
// player snapshots, deployment config, or operator files during tests.
import {mkdtempSync,cpSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {strict as assert} from 'node:assert'
const tmp = mkdtempSync(join(tmpdir(),'exchange-build-'))
const source = fileURLToPath(new URL('../world-market-v1/',import.meta.url))
try {
  for (const file of ['build.mjs','build-studio.mjs','build-account.mjs','account-source','worker','data','test-support','package.json','schema.sql']) {
    cpSync(join(source,file),join(tmp,file),{recursive:true})
  }
  execFileSync(process.execPath,['build.mjs'],{cwd:tmp,stdio:'inherit'})
  execFileSync(process.execPath,['build-account.mjs'],{cwd:tmp,stdio:'inherit'})
  for (const file of ['worker/account-runtime.mjs','worker/public-views.mjs','worker/studio-view.mjs','worker/ticker-view.mjs']) {
    assert(readFileSync(join(tmp,file)).equals(readFileSync(join(source,file))),file+' requires regeneration')
  }
  console.log('PASS isolated Worker build and byte-identical account runtime, public, studio and OBS views')
} finally {rmSync(tmp,{recursive:true,force:true})}

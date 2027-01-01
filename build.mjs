// Compatibility entry for old 'node build.mjs' instructions. There is
// one source of market templates and data, under world-market-v1.
import {spawnSync} from 'node:child_process'
const build = spawnSync(process.execPath, ['build.mjs'], {
  cwd: new URL('./world-market-v1/',import.meta.url), stdio: 'inherit'
})
if (build.error) throw build.error
process.exitCode = build.status ?? 1

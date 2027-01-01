// One release-independent readiness check for the scheduled preflight and the status API.
// Only exact SQL generated from migration 0015 is accepted, never a client-supplied name.
import {sessionSchemaSQL} from './session-schema.mjs'

const compact = sql => sql.trim().replace(/\s+/g,' ').replace(/\s*([(),=><])\s*/g,'$1')
export const statements = Object.freeze(sessionSchemaSQL.trim().split(';').map(s=>s.trim()).filter(Boolean))
const expected = statements.map(sql => compact(sql.replace(' IF NOT EXISTS',''))).sort()
if (expected.length !== 2 || !expected[0].startsWith('CREATE INDEX holder_session_revocations_expiry ') ||
    !expected[1].startsWith('CREATE TABLE holder_session_revocations(')) throw Error('Unexpected session schema')

export async function sessionSchemaState(db) {
  const result = await db.prepare(`SELECT sql FROM sqlite_master
    WHERE (tbl_name = 'holder_session_revocations' OR name = 'holder_session_revocations_expiry')
      AND sql IS NOT NULL`).all()
  if (!Array.isArray(result?.results) || result.success === false) throw Error('Schema check failed')
  const found = result.results.map(row => compact(row.sql)).sort()
  if (!found.length) return 'absent'
  return found.length === expected.length && found.every((sql,i) => sql === expected[i])
    ? 'ready' : 'conflict'
}

export async function sessionSchemaReady(db) {
  try { return await sessionSchemaState(db) === 'ready' }
  catch { return false }
}

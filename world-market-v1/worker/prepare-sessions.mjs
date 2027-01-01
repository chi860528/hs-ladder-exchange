// Called only by the deploy-preparation scheduled job after the native ledger,
// its issuer split, and margin migration have already been verified.
// No external arguments or HTTP route. Never repair or replace an existing table.
import {sessionSchemaState,statements} from './session-readiness.mjs'

export async function prepareSessions(db) {
  const state = await sessionSchemaState(db)
  if (state === 'ready') return
  if (state !== 'absent') throw Error('Unexpected pre-existing session schema')
  const result = await db.batch(statements.map(sql => db.prepare(sql)))
  if (!Array.isArray(result) || result.length !== statements.length ||
      result.some(x => x?.success !== true) || await sessionSchemaState(db) !== 'ready') {
    throw Error('Session schema pending')
  }
}

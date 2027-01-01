import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {releaseInfo,releaseVersion} from './version.mjs'
import {marketRules} from './market-rules.mjs'
import {sessionSchemaSQL} from './session-schema.mjs'
import {sessionSchemaReady,sessionSchemaState} from './session-readiness.mjs'
import handler from './handler.mjs'

test('release metadata is read-only, uncacheable, public, and separate from capital compatibility',async()=>{
 const req = new Request('https://fixture.invalid/api/release')
 const response = await handler.fetch(req,{PUBLISH_KEY_SHA256:'private'})
 assert.equal(response.status,200)
 assert.equal(response.headers.get('cache-control'),'no-store')
 assert.deepEqual(await response.json(),releaseInfo)
 assert.deepEqual(Object.keys(releaseInfo).sort(),['baseCommit','capitalSchema','schemaMigration','version'])
 assert.equal(releaseInfo.capitalSchema,marketRules.capitalSchema)
 assert.equal(releaseVersion,'V'+releaseInfo.version)
 assert.match(releaseVersion,/^V\d+\.\d+\.\d+$/)
 assert.equal((await handler.fetch(new Request(req,{method:'POST'}),{})).status,405)
})
test('each product route uses its public symbol and canonical title, including old ledger aliases',async()=>{
 for(const key of new Set([...marketRules.symbols,...marketRules.tickers])){
  const response=await handler.fetch(new Request('https://fixture.invalid/stock/'+key),{})
  assert.equal(response.status,200)
  const title=(await response.text()).match(/<title>([^<]+)<\/title>/)[1]
  const {ticker,label}=marketRules.products(key)
  assert.ok(title.includes(label+'｜'+ticker),key+' '+title)
 }
 for(const suffix of ['NOTLISTED','NAGIL/extra','constructor']){
  const res=await handler.fetch(new Request('https://fixture.invalid/stock/'+suffix),{})
  assert.equal(res.status,404)
 }
})
test('readiness fails closed on unavailable, absent or different revocation tables and indexes',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 const adapter={prepare:q=>({all:()=>({results:db.prepare(q).all()})})}
 assert.equal(await sessionSchemaReady(null),false)
 assert.equal(await sessionSchemaState(adapter),'absent')
 db.exec(sessionSchemaSQL)
 assert.equal(await sessionSchemaReady(adapter),true)
 db.exec('DROP INDEX holder_session_revocations_expiry')
 assert.equal(await sessionSchemaState(adapter),'conflict')
 db.exec('CREATE INDEX holder_session_revocations_expiry ON holder_session_revocations(session_hash)')
 assert.equal(await sessionSchemaReady(adapter),false)
})

import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {sessionSchemaSQL as migration} from './session-schema.mjs';
import {browserSessionRevoked,revokeBrowserSession,purgeExpiredSessions} from './account-runtime.mjs';
const q={account:'a'.repeat(64),nonce:'x'.repeat(22),iat:100,exp:1000};
function sqliteAdapter(db){
 return {prepare(sql){
  const statement=db.prepare(sql);
  return {bind(...args){
   return {
    first:async()=>statement.get(...args)??null,
    run:async()=>({success:true,meta:statement.run(...args)})
   };
  }};
 }};
}

test('real SQLite retains only a session digest and expiry across a request, migration retry and concurrent logout',async t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const adapter=sqliteAdapter(db);
 await assert.rejects(browserSessionRevoked(adapter,q,300),/no such table/);
 await assert.rejects(revokeBrowserSession(adapter,q,300),/no such table/);
 db.exec(migration);
 assert.equal(await browserSessionRevoked(adapter,q,300),false);
 await Promise.all([revokeBrowserSession(adapter,q,302),revokeBrowserSession(adapter,q,303)]);
 db.exec(migration);
 const fresh=sqliteAdapter(db);
 assert.equal(await browserSessionRevoked(fresh,q,304),true);
 assert.equal(await browserSessionRevoked(fresh,{...q,nonce:'y'.repeat(22)},304),false);
 const saved=db.prepare('SELECT * FROM holder_session_revocations').all();
 assert.equal(saved.length,1);
 assert.deepEqual(Object.keys(saved[0]),['session_hash','expires_at']);
 assert.match(saved[0].session_hash,/^[0-9a-f]{64}$/);
 assert.equal(saved[0].expires_at,q.exp);
 assert.doesNotMatch(JSON.stringify(saved),/a{64}|x{22}/);
 const count=()=>db.prepare('SELECT count(*) n FROM holder_session_revocations').get().n;
 await purgeExpiredSessions(fresh,999);
 assert.equal(count(),1);
 await purgeExpiredSessions(fresh,1000);
 assert.equal(count(),0);
 assert.equal(await browserSessionRevoked(fresh,q,1000),true);
});

test('incomplete database responses cannot authorize a session or confirm a logout',async()=>{
 const adapter=(row,write)=>({prepare:()=>({bind:()=>({first:async()=>row,run:async()=>write})})});
 for(const row of [undefined,{}, {success:false}]){
  await assert.rejects(browserSessionRevoked(adapter(row),q,300),/lookup failed/);
 }
 for(const write of [undefined,{}, {success:false}, {success:true,error:'fixture'}, {meta:{changes:0}}]){
  await assert.rejects(revokeBrowserSession(adapter(null,write),q,300),/Revocation/);
 }
 await revokeBrowserSession(adapter(null,{meta:{changes:1}}),q,300);
});

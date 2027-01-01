import {DatabaseSync} from 'node:sqlite'
import test from 'node:test'
import assert from 'node:assert/strict'
import {prepareSessions} from './prepare-sessions.mjs'
import {sessionSchemaState} from './session-readiness.mjs'
function testDB(t,fail=false){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec('CREATE TABLE original(id TEXT PRIMARY KEY, amount INTEGER); INSERT INTO original VALUES(\'A\',100)')
 const api={
  prepare(sql){return {all:()=>({results:db.prepare(sql).all()}),sql}},
  async batch(statements){
   db.exec('BEGIN')
   try{
    const result=statements.map(({sql},i)=>{
     if(i===1&&fail)throw Error('fixture interruption')
     db.exec(sql)
     return {success:true}
    })
    db.exec('COMMIT')
    return result
   }catch(err){db.exec('ROLLBACK');throw err}
  }
 }
 return {api,db}
}
test('add only an empty session table and index, tolerate duplicate runs, leave all records alone',async t=>{
 const {api,db}=testDB(t)
 assert.equal(await sessionSchemaState(api),'absent')
 await Promise.all([prepareSessions(api),prepareSessions(api)])
 assert.equal(await sessionSchemaState(api),'ready')
 db.prepare('INSERT INTO holder_session_revocations VALUES (?, ?)').run('x'.repeat(64),200)
 await prepareSessions({...api,batch(){throw Error('already installed')}})
 assert.equal(db.prepare('SELECT amount FROM original').get().amount,100)
 assert.equal(db.prepare('SELECT expires_at FROM holder_session_revocations').get().expires_at,200)
})
test('pre-existing mismatched table is never modified and failed batch rolls back',async t=>{
 const {api,db}=testDB(t,true)
 await assert.rejects(prepareSessions(api),/interruption/)
 assert.equal(await sessionSchemaState(api),'absent')
 db.exec('CREATE TABLE holder_session_revocations(another_column INT)')
 await assert.rejects(prepareSessions(api),/pre-existing/)
 assert.equal(await sessionSchemaState(api),'conflict')
 assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'holder_session_revocations%'").get().n,1)
})

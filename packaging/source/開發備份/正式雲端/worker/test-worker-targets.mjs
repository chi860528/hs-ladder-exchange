import test from 'node:test';
import assert from 'node:assert/strict';
import * as original from '../dist/server/index.js';
import * as native from '../../全球行情/worker/account-runtime.mjs';

// Both bundles are self-contained. A test origin must not become an OAuth
// redirect, and a request must not change the bindings seen by the next one.
test('the two trading adapters keep separate callbacks and share the required session and maker exports',async t=>{
 t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network request')});
 const env=Object.freeze({DB:{prepare(){return {first:async()=>null}}}});
 const callbacks=[
  [original,'https://nagi-market-live.bloomycocoa1024.chatgpt.site/holders'],
  [native,'https://hs-global-indices.chi860528.workers.dev/holders']
 ];
 for(const [entry,expected] of callbacks){
  for(const key of ['runMarketMaker','revokeBrowserSession','browserSessionRevoked','purgeExpiredSessions'])
   assert.equal(typeof entry[key],'function',key);
  const response=await entry.default.fetch(new Request('https://fixture.invalid/api/holder-config'),env);
  assert.equal(response.status,200);
  assert.equal((await response.json()).redirectUri,expected);
 }
 assert.equal(typeof native.verifyInstitutionReads,'function');
 assert.equal(Object.hasOwn(original,'verifyInstitutionReads'),false);
});

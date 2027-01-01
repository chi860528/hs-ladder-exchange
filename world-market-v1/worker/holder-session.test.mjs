import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './account-runtime.mjs';

// Drive the deployed account handler. No network, migrations or real balances.
function setup(t){
 const origin='https://exchange.example',clientId='x'.repeat(30),reads=[];
 let now=Date.parse('2027-01-01T11:00:00+08:00'),uid='101',authorizations=0;
 t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'fetch',async url=>{
  if(url==='https://id.twitch.tv/oauth2/token'){
   authorizations++;
   return Response.json({access_token:'synthetic-access'});
  }
  assert.equal(url,'https://id.twitch.tv/oauth2/validate');
  return Response.json({client_id:clientId,user_id:uid,expires_in:3600});
 });
 const env={PUBLISH_KEY_SHA256:'e'.repeat(64),MARKET_FETCH:async()=>Response.json({}),
  DB:{prepare(sql){
   if(sql.includes('FROM holder_feed'))return {first:async()=>({synced_at:now,payload:JSON.stringify({clientId,records:[]})})};
   if(sql.includes('FROM paper_legacy_receipts'))return {bind:()=>({first:async()=>null})};
   if(sql.includes('FROM paper_accounts WHERE account_id=?'))return {bind:key=>({first:async()=>{reads.push(key);return null}})};
   throw Error('Unexpected database operation: '+sql);
  }}};
 const post=(path,headers={},body={},web=true)=>worker.fetch(new Request(origin+'/api/holder-'+path,{
  method:'POST',headers:{origin,'content-type':'application/json',...(web?{'x-holder-client':'1'}:{}),...headers},
  body:JSON.stringify(body)}),env);
 const account=headers=>worker.fetch(new Request(origin+'/api/paper/account',{headers}),env);
 const credentials={code:'fixture-code',verifier:'a'.repeat(43)};
 async function login(id='101'){
  uid=id;
  const r=await post('login',{},credentials);
  assert.equal(r.status,200);
  const set=r.headers.get('set-cookie'),data=await r.json();
  assert.match(set,/^__Host-/);
  for(const flag of ['Secure','HttpOnly','SameSite=Strict','Path=/','Max-Age=86400'])assert.ok(set.split(/;\s*/).includes(flag),flag);
  assert.doesNotMatch(set,/;\s*domain=/i);
  assert.doesNotMatch(JSON.stringify(data),/synthetic-access|"token"/);
  assert.ok(data.paperSession.nonce);
  assert.equal(data.paperSession.expiresAt,now+86_400_000);
  assert.equal(data.expectLegacy,false);
  return {data,headers:{cookie:set.split(';')[0],'x-holder-session':data.paperSession.nonce}};
 }
 return {post,login,credentials,account,reads,advance:ms=>now+=ms,authCount:()=>authorizations};
}

test('browser holdings resume after 15 minutes and across midnight, expiring exactly 24 hours after login',async t=>{
 const f=setup(t),{data,headers}=await f.login(),{cookie}=headers;
 assert.equal((await (await f.post('session')).json()).paperSession,null);
 const checkpoints=[60_000,900_000,900_001,13*3_600_000,86_399_999];
 let elapsed=0;
 for(const point of checkpoints){
  f.advance(point-elapsed);
  elapsed=point;
  const r=await f.post('session',{cookie:'other=1; '+cookie});
  assert.equal(r.status,200);
  assert.match(r.headers.get('cache-control'),/no-store/);
  assert.equal(r.headers.get('set-cookie'),null);
  assert.deepEqual(await r.json(),data);
  assert.equal((await f.account(headers)).status,200);
 }
 assert.equal(f.authCount(),1);
 assert.equal(f.reads.length,checkpoints.length);
 assert.equal(new Set(f.reads).size,1);
 f.advance(1);
 assert.equal((await (await f.post('session',{cookie})).json()).paperSession,null);
 assert.equal((await f.account(headers)).status,401);
});

test('a new login invalidates the previous tab’s nonce, and logout expires the host cookie',async t=>{
 const f=setup(t),a=await f.login(),b=await f.login('202');
 for(const h of [a.headers,b.headers])assert.equal((await f.account(h)).status,200);
 assert.notEqual(f.reads[0],f.reads[1]);
 const {cookie}=b.headers;
 for(const h of [{cookie},{'x-holder-session':b.data.paperSession.nonce},{...a.headers,cookie}]){
  assert.equal((await f.account(h)).status,401);
 }
 assert.equal(f.reads.length,2);
 const foreign={...b.headers,origin:'https://other.example'};
 for(const p of ['login','session','logout'])assert.equal((await f.post(p,foreign,f.credentials)).status,403);
 assert.equal(f.authCount(),2);
 assert.equal((await f.account(foreign)).status,403);
 f.advance(23*3_600_000);
 const stale=await f.post('logout',{...a.headers,cookie});
 assert.equal(stale.status,409);
 assert.equal(stale.headers.get('set-cookie'),null);
 const out=await f.post('logout',b.headers);
 assert.ok(out.ok);
 const reset=out.headers.get('set-cookie');
 assert.equal(reset.split('=')[0],cookie.split('=')[0]);
 assert.match(reset,/Max-Age=0\b/);
 assert.equal((await (await f.post('session',{cookie:reset.split(';')[0]})).json()).paperSession,null);
});

test('existing bearer clients remain independent of browser sessions',async t=>{
 const f=setup(t),{headers}=await f.login();
 const legacy=await f.post('login',{},f.credentials,false);
 assert.equal(legacy.headers.get('set-cookie'),null);
 const {paperSession:{token}}=await legacy.json();
 assert.equal((await f.account({authorization:'Bearer '+token})).status,200);
 const [name,credential]=headers.cookie.split('=');
 assert.equal((await f.account({authorization:'Bearer '+credential})).status,401);
 assert.equal((await (await f.post('session',{cookie:name+'='+token})).json()).paperSession,null);
 f.advance(900_000);
 assert.equal((await f.account({authorization:'Bearer '+token})).status,401);
 assert.equal((await f.account(headers)).status,200);
});

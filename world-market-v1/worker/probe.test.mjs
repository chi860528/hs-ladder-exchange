// node --test probe.test.mjs. No live OAuth, network or filesystem writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {runInNewContext} from 'node:vm';
import {createHash,randomBytes} from 'node:crypto';
import {probe} from './probe.mjs';

const base='https://hs-global-indices.chi860528.workers.dev';
const callback='/holders',entry=callback+'?verify=1',api='/api/holder-verify';
const twitch='https://id.twitch.tv/oauth2/';
const client='SyntheticClientForProbeOnly';
const sha=s=>createHash('sha256').update(s).digest('base64url');
const random=()=>randomBytes(32).toString('base64url');
const jar=r=>r.headers.get('set-cookie')?.split(';')[0]||'';
async function until(check){
 for(let i=0;i<250;i++){if(check())return;await new Promise(resolve=>setTimeout(resolve,4))}
 throw Error('The callback UI did not finish');
}
function setup(t){
 const sql=new DatabaseSync(':memory:');
 const db={prepare(query,params=[]){return{
  bind(...values){return db.prepare(query,values)},
  async run(){return {success:true,meta:{changes:sql.prepare(query).run(...params).changes}}}
 }}};
 const state={at:Date.parse('2027-01-02T04:00:00Z'),identity:{client_id:client,user_id:'989898989898',login:'private_fixture',expires_in:3600},token:random(),fault:'',requests:[],codes:new Map()};
 t.after(()=>sql.close());t.mock.method(Date,'now',()=>state.at);
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  state.requests.push(url);
  assert.equal(init.redirect,'manual');
  if(state.fault==='redirect-'+url.split('/').pop())return Response.redirect('https://unrelated.invalid',307);
  if(state.fault==='network')throw Error('fixture failure');
  if(url===twitch+'token'){
   assert.equal(init.method,'POST');
   const p=init.body,expected=state.codes.get(p.get('code'));state.codes.delete(p.get('code'));
   assert.equal(p.get('client_id'),client);assert.equal(p.get('redirect_uri'),base+callback);
   assert.equal(p.get('grant_type'),'authorization_code');
   assert.deepEqual(Array.from(p.keys()).sort(),['client_id','code','code_verifier','grant_type','redirect_uri']);
   if(!expected||sha(p.get('code_verifier'))!==expected||state.fault==='token')return Response.json({},{status:401});
   return Response.json({access_token:state.token,refresh_token:random()});
  }
  if(url===twitch+'validate'){
   assert.equal(new Headers(init.headers).get('authorization'),'OAuth '+state.token);
   return Response.json(state.identity,{status:state.fault==='validate'?401:200});
  }
  throw Error('Unexpected outbound request');
 });
 const send=(path,init={},id=client,storage=db)=>probe(new Request(base+path,init),storage,id);
 const names=()=>sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name);
 const post=(session,extras={},storage=db)=>send(api,{
  method:'POST',headers:{origin:base,cookie:session.cookie,'content-type':'application/json','sec-fetch-site':'same-origin',...extras.headers},
  body:extras.body??JSON.stringify({code:session.code,verifier:session.verifier})
 },client,storage);
 async function start(){
  const res=await send(entry);assert.equal(res.status,200);
  const html=await res.text(),stored=new Map(),screen={};
  const histories=[];let target,latest;
  function run(markup,search,fetch){
   const script=markup.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];
   for(const el of markup.matchAll(/\bid="([a-z]+)"/g))screen[el[1]]={textContent:''};
   runInNewContext(script,{Date,URLSearchParams,document:{getElementById:id=>screen[id]},
    sessionStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},
    history:{replaceState:(_a,_b,s)=>histories.push(s)},location:{search,assign:s=>target=new URL(s)},fetch});
  }
  run(html,'?verify=1');
  assert.equal(target,undefined);screen.login.onclick();
  const q=target.searchParams;
  assert.equal(target.origin+target.pathname,twitch+'authorize');assert.equal(q.get('client_id'),client);
  assert.equal(q.get('redirect_uri'),base+callback);assert.equal(q.get('response_type'),'code');assert.equal(q.get('scope'),'');
  assert.equal(q.get('code_challenge_method'),'S256');
  const {state:nonce,verifier}=JSON.parse([...stored.values()][0]);
  assert.equal(q.get('state'),nonce);assert.equal(q.get('code_challenge'),sha(verifier));
  const code=random();state.codes.set(code,sha(verifier));
  const search='?'+new URLSearchParams({code,state:nonce}),cookie=jar(res);
  const get=(query=search,header=cookie)=>send(callback+query,{headers:{cookie:header}});
  async function returned(automatic=false){
   const r=await get();assert.equal(r.status,200);
   const page=await r.text();assert.ok(!page.includes(code));assert.ok(!page.includes(verifier));
   const current={cookie:jar(r),code,verifier};
   if(!automatic)return current;
   run(page,search,async(path,options)=>{
    assert.equal(path,api);assert.equal(options.method,'POST');assert.equal(options.credentials,'same-origin');
    assert.equal(options.redirect,'error');assert.deepEqual(JSON.parse(options.body),{code,verifier});
    latest=await post(current,options);return latest.clone();
   });
   await until(()=>!!screen.status.textContent);
   assert.equal(stored.size,0);assert.deepEqual(histories,[entry]);return {screen,latest};
  }
  return {res,html,screen,stored,returned,get,search,cookie,code,verifier};
 }
 return {db,sql,state,send,names,start,post};
}
test('Browser click, PKCE callback and success write only one app/time marker, with no trading session',async t=>{
 const {state,sql,names,start}=setup(t);
 for(let i=0;i<2;i++){
  state.at+=10000;
  const a=await start();
  assert.match(a.res.headers.get('set-cookie'),/^__Host-.*; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=600$/);
  assert.match(a.res.headers.get('cache-control'),/no-store/);assert.equal(a.res.headers.get('referrer-policy'),'no-referrer');
  const nonce=a.html.match(/<script nonce="([^"]+)"/)[1];
  assert.ok(a.res.headers.get('content-security-policy').includes("script-src 'nonce-"+nonce+"'"));
  assert.doesNotMatch(a.html,/chatgpt\.site|paperSession|recognitionSession|\/api\/paper|\/api\/exchange/);
  if(i===0)assert.deepEqual(names(),[]);
  const {latest,screen}=await a.returned(true);
  assert.equal(latest.status,200);assert.deepEqual(await latest.json(),{ok:true});
  assert.match(latest.headers.get('set-cookie'),/Max-Age=0/);assert.match(screen.heading.textContent,/驗證成功/);
  assert.deepEqual(names(),['transfer_probe']);
  const rows=sql.prepare('SELECT * FROM transfer_probe').all();
  assert.equal(rows.length,1);assert.deepEqual({...rows[0]},{id:1,client_id:client,verified_at:state.at});
  assert.deepEqual(state.requests.splice(0),[twitch+'token',twitch+'validate']);
 }
});
test('Wrong host, missing origin, wrong path, malformed body, CSRF, cookie and expiry checks make no network calls or writes',async t=>{
 const {db,state,send,names,start,post}=setup(t);
 assert.equal((await probe(new Request('https://wrong.invalid'+entry),db,client)).status,403);
 assert.equal((await send(entry,{headers:{host:'wrong.invalid'}})).status,403);
 assert.equal((await send(entry,{},'bad')).status,503);assert.equal((await send('/holders')).status,404);
 assert.equal((await send(api)).status,404);assert.equal((await send(api+'?code=bad',{method:'POST'})).status,404);
 const a=await start();
 assert.equal((await a.get(a.search,'')).status,400);
 assert.equal((await a.get(a.search+'&state=x')).status,400);
 assert.equal((await a.get('?state=wrong&code='+a.code)).status,400);
 const denial=await a.get('?error=private_error&error_description=shouldNeverEcho');
 assert.doesNotMatch(await denial.text(),/private_error|shouldNeverEcho/);
 assert.equal((await post(a)).status,403);
 const s=await a.returned();
 assert.equal((await send(api,{method:'POST',headers:{cookie:s.cookie}})).status,403);
 for(const headers of [{origin:'https://wrong.invalid'},{origin:'null'},{'sec-fetch-site':'cross-site'},{cookie:''},{cookie:s.cookie+'; '+s.cookie}])
  assert.equal((await post(s,{headers})).status,403);
 assert.equal((await post(s,{headers:{'content-type':'text/plain'}})).status,415);
 for(const body of ['{}','not json','x'.repeat(1501),JSON.stringify({code:s.code,verifier:random()}),JSON.stringify({code:s.code,verifier:s.verifier,other:true})])
  assert.equal((await post(s,{body})).status,400);
 state.at+=600000;assert.equal((await a.get()).status,400);assert.equal((await post(s)).status,403);
 assert.deepEqual(state.requests,[]);assert.deepEqual(names(),[]);
});
test('Invalid Twitch result never creates a table or leaks identity or provider credentials',async t=>{
 const {state,names,start,post}=setup(t);
 const valid=state.identity;
 for(const [fault,patch,status] of [['network',{},503],['token',{},401],['validate',{},401],['',{client_id:'wrong'},401],['',{user_id:'oops'},401],['',{expires_in:0},401]]){
  state.fault=fault;state.identity={...valid,...patch};
  const current=await (await start()).returned();
  const r=await post(current);assert.equal(r.status,status);
  const text=await r.text();
  for(const value of [valid.login,valid.user_id,state.token,current.code,current.verifier])assert.ok(!text.includes(value));
  assert.deepEqual(names(),[]);
 }
});
test('Concurrent duplicate submission and replay do not record twice, including replay after expiry',async t=>{
 const {state,sql,start,post}=setup(t),a=await start(),s=await a.returned();
 const out=await Promise.all([post(s),post(s)]);assert.deepEqual(out.map(r=>r.status).sort(),[200,403]);
 state.at+=2000;assert.equal((await post(s)).status,403);assert.equal((await a.get()).status,400);
 assert.equal(state.requests.length,2);assert.equal(sql.prepare('SELECT verified_at FROM transfer_probe').get().verified_at,state.at-2000);
 state.at+=600000;assert.equal((await post(s)).status,403);
});
test('D1 failure never reports success',async t=>{
 const {start,post,names}=setup(t);
 const s=await (await start()).returned();
 assert.equal((await post(s,{}, {prepare(){throw Error('private diagnostic')}})).status,503);
 assert.deepEqual(names(),[]);
});


test('Both old-Worker fetch calls reject redirect destinations without following or recording a result',async t=>{
 const {state,names,start,post}=setup(t);
 for(const endpoint of ['token','validate']){
  state.requests.length=0;state.fault='redirect-'+endpoint;
  const response=await post(await (await start()).returned());
  assert.equal(response.status,502);assert.match((await response.json()).error,/已停止/);
  assert.deepEqual(state.requests,endpoint==='token'?[twitch+'token']:[twitch+'token',twitch+'validate']);
  assert.deepEqual(names(),[]);
 }
});

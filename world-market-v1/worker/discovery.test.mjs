import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker,{persist,poll} from './handler.mjs';
import {SEED,INITIAL} from './generated.mjs';
import {loadMarketContext,commitRoster} from './roster-storage.mjs';
import {discover,discoveryView} from './discovery.mjs';
import {readIndices,advance} from './engine.mjs';
import {evaluateOperation} from './studio-admin.mjs';
import {flags} from './flag-evidence.mjs';
const t=Date.parse('2027-01-01T12:40:00+08:00');
const key='synthetic-discovery-test-only-not-an-owner-code',origin='https://example.invalid';
const names=['残阳丨星辰','노루','sinah','NoHandsGamer','Love','반명','llliyan','Cure','Itsmi','프리져','뚜벅이','八嘎','러블리즈화이팅','MCpi','커즈','Sapphire','panghu','HANZO','운은진짜','기항','鋼琴殺手','TrolLManiA','Baramos','ygrick','Ke08','莊立翰','cat','香克斯','longway','forjustice'];
function fixture(){
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
 function stmt(sql,args=[]){return {bind(...a){return stmt(sql,a)},async first(){return db.prepare(sql).get(...args)??null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}
 const DB={prepare:stmt,async batch(xs){db.exec('BEGIN');try{const out=[];for(const x of xs)out.push(await x.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};
 return {db,env:{DB,STUDIO_ADMIN_HASH:createHash('sha256').update(key).digest('hex')}};
}
function board(list,at=t,season=159){
 return {at,season,rows:list.map((name,i)=>({name,rank:i+1})),totalSize:list.length,totalPages:Math.ceil(list.length/25)};
}
const raw=(at=t)=>({AP:board(names,at),NA:board([],at),EU:board(['Maop'],at)});
const before=()=>({state:advance(SEED,INITIAL,raw(t-300000),null,t-300000,{formalOpen:true,fairness:true}),seed:SEED,roster:{members:SEED.members,retired:{}},revision:0,stateAt:null});
function prepare(base=before(),snap=raw(),at=t){
 const c=discover(base,snap,at),next=advance(c.seed,c.state,snap,null,at,{formalOpen:true,fairness:true});next.discovery=c.discovery;return {c,next};
}
function call(env,path,body,authorized=true){
 const headers={origin,'content-type':'application/json'};if(authorized)headers.authorization='Bearer '+key;
 return worker.fetch(new Request(origin+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});
}
test('AP S159 replay: 4 known, 7 new, 19 unresolved plus EU 1. Six opening bases and index levels remain continuous',()=>{
 const b=before(),{c,next}=prepare(b),v=discoveryView(c.discovery,c.roster,t);
 assert.equal(c.roster.members.length,309);assert.equal(v.added,7);assert.equal(v.scanned,31);assert.equal(v.pending,0);
 assert.equal(v.skipped,20);assert.equal(v.rows.length,11);assert.doesNotMatch(JSON.stringify(c.discovery),/Cure|Maop/);
 const legacy=structuredClone(c.discovery);
 legacy.boards.EU={valid:true,season:159,at:t,rows:[['Maop',1,t]],past:[['UnknownPast',t]]};
 const visible=discoveryView(legacy,c.roster,t);
 assert.deepEqual(visible,v);
 const stale=discover({...c,state:{...next,discovery:legacy}}, {},t+300000);
 assert.doesNotMatch(JSON.stringify(stale.discovery),/Cure|Maop|UnknownPast/);
 assert.deepEqual(v.rows.filter(r=>r.status==='auto').map(r=>r.country),['TW','TW','KR','KR','KR','TW','RU']);
 assert.equal(v.rows[1].country,'KR');assert.equal(v.rows[1].status,'member');
 for(const k of Object.keys(SEED.markets))assert.ok(Math.abs(readIndices(b.seed,b.state)[k].level-readIndices(c.seed,c.state)[k].level)<1e-8);
 assert.deepEqual(b.state.indexListing,next.indexListing);
 assert.ok(next.members.slice(302).every(m=>m.status==='active'&&m.value===100&&m.regions.AP.season===159));
 const r=prepare({...c,state:next,audit:undefined},raw(t+300000),t+300000);
 assert.equal(r.c.discovery.added,0);assert.equal(r.c.roster.members.length,309);
 assert.equal(discoveryView(r.c.discovery,r.c.roster,t+300000).rows.filter(x=>x.isNew).length,0);
});
test('missing, gapped, stale, replayed or old-season boards never authorize admissions; valid empty US is different',()=>{
 for(const change of [{error:'unavailable'},{...board([]),season:158},{...board([]),oldSeasonProbe:true},board([],t-800000),board([],t-300000),{...board([]),totalSize:3},{...board(['a','b']),rows:[{rank:2,name:'b'}]}]){
  const b=before(),c=discover(b,{...raw(),NA:change},t);
  assert.equal(c.discovery.added,0);assert.equal(discoveryView(c.discovery,c.roster,t).status,'partial');
 }
 const {c,next}=prepare();
 const d=discover({...c,state:next},{...raw(t+300000),AP:{error:'gap'}},t+300000);
 const v=discoveryView(d.discovery,d.roster,t+300000);
 assert.equal(v.regions.AP.valid,false);assert.equal(v.rows.length,11);assert.equal(v.scanned,1);assert.equal(v.pending,0);assert.equal(v.skipped,1);
 assert.equal(discoveryView(d.discovery,d.roster,t+1100000).status,'stale');
});
test('top 200 ceiling, duplicates, archived names, manual override, cross-server name and country conflicts',()=>{
 let b=before();const a=discover(b,raw(),t);
 const m=a.roster.members.find(m=>m.lookup==='Love');
 b=evaluateOperation({op:'remove',id:m.id,reason:'Do not readmit'},a,t);
 const c=discover(b,raw(),t);
 assert.ok(c.roster.retired[m.id]);assert.equal(c.discovery.added,0);
 assert.equal(discoveryView(c.discovery,c.roster,t).rows[4].status,'retired');
 const d=discover(before(),{...raw(),NA:board(['love'])},t);
 assert.equal(d.discovery.added,6);
 const dup=discover(before(),{...raw(),AP:board([...names,'HANZO'])},t);
 assert.equal(dup.discovery.added,6);assert.doesNotMatch(JSON.stringify(dup.discovery),/HANZO/);
 const e=discover(before(),raw(),t,[...flags,{...flags[3],country:'JP'}]);assert.equal(e.discovery.added,6);assert.doesNotMatch(JSON.stringify(e.discovery),/Love/);
 const f=discover(before(),{...raw(),AP:board([...Array.from({length:200},(_,i)=>'synthetic'+i),'Love'])},t);
 assert.equal(f.discovery.added,0);assert.equal(f.discovery.boards.AP.rows.length,0);assert.equal(f.discovery.boards.AP.count,200);
 const manual=evaluateOperation({op:'update',id:m.id,name:'Love',country:'JP',market:'JPMI',reason:'Owner corrected'},a,t);
 assert.equal(discoveryView(discover(manual,raw(),t).discovery,manual.roster,t).rows[4].country,'JP');
});
test('same approved name on a different server never changes an automatically added member or ETF identity',()=>{
 const {c,next}=prepare(),newTime=t+300000,snap={...raw(newTime),NA:board(['Love'],newTime)};
 const state=advance(c.seed,next,snap,null,newTime,{formalOpen:true,fairness:true});
 const m=state.members[c.seed.members.findIndex(m=>m.lookup==='Love')];
 assert.ok(m.regions.AP);assert.equal(m.regions.NA,undefined);
});
test('monthly transition never copies last-month flags or stale rows into the new observation',()=>{
 const newTime=Date.parse('2027-02-01T01:00:00+08:00'),d=discover(before(),{AP:board(names,newTime,160),NA:board([],newTime,160),EU:board([],newTime,160)},newTime);
 assert.equal(d.discovery.added,0);assert.equal(discoveryView(d.discovery,d.roster,newTime).pending,0);assert.equal(discoveryView(d.discovery,d.roster,newTime).skipped,26);
});
test('automatic revision, state and audit never overwrite a concurrent manual revision or leave ghost candles',async()=>{
 const {db,env}=fixture(),b=await loadMarketContext(env),{c,next}=prepare(b);
 const op={op:'add',id:'S-Manual',lookup:'Love',name:'Love',country:'JP',market:'JPMI',identityConfirmed:true,reason:'Manual'};
 const manual=evaluateOperation(op,b,t);assert.ok(await commitRoster(env,b,manual,{operation:op},t,crypto.randomUUID()));
 assert.equal(await persist(env,c,next),false);assert.equal(db.prepare('SELECT count(*) n FROM gx_history').get().n,0);
 const fresh=await loadMarketContext(env);assert.equal(fresh.roster.members.at(-1).country,'JP');
 const second=prepare(fresh);assert.equal(second.c.discovery.added,6);assert.ok(await persist(env,second.c,second.next));assert.equal(await persist(env,second.c,second.next),false);
 assert.equal(db.prepare('SELECT count(*) n FROM gx_roster_audit').get().n,2);assert.equal(db.prepare('SELECT count(*) n FROM gx_daily').get().n,1);
});
test('atomic rollback if audit fails',async()=>{
 const {db,env}=fixture(),{c,next}=prepare(await loadMarketContext(env));
 db.exec("CREATE TRIGGER refuse BEFORE INSERT ON gx_roster_audit BEGIN SELECT RAISE(ABORT,'simulate'); END;");
 await assert.rejects(persist(env,c,next),/simulate/);
 for(const table of ['gx_history','gx_daily','gx_state','gx_roster'])assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0);
});
test('scheduled integration, privacy, batch flag preview/confirmation, manual capacity guard, second scan and TW10',async()=>{
 const {db,env}=fixture(),clock=Date.now,network=globalThis.fetch;
 let now=t;
 Date.now=()=>now;
 globalThis.fetch=async url=>{
  const u=new URL(url);if(u.hostname!=='hearthstone.blizzard.com')return Response.json({},{status:503});
  const region=u.searchParams.get('region'),list={AP:names,US:[],EU:['Maop']}[region],page=Number(u.searchParams.get('page'));
  const rows=list.map((accountid,i)=>({accountid,rank:i+1})).slice((page-1)*25,page*25);
  return Response.json({seasonId:159,region,leaderboard:{pagination:{totalSize:list.length,totalPages:Math.ceil(list.length/25)},rows}});
 };
 try{
  let scheduled;await worker.scheduled({},env,{waitUntil(p){scheduled=p}});await scheduled;
  const b=await (await call(env,'/api/studio/roster')).json();
  assert.equal(b.members.length,309);assert.equal(b.revision,1);assert.equal(b.discovery.pending,0);assert.equal(b.discovery.skipped,20);assert.doesNotMatch(JSON.stringify(b.discovery),/Cure|Maop/);assert.equal(b.audit[0].added.length,7);
  const h=await (await call(env,'/health')).json();assert.equal(h.discovery.added,7);
  assert.equal(h.discovery.rows,undefined);assert.equal(h.discovery.status,'recent');
  assert.equal((await call(env,'/api/studio/roster',null,false)).status,401);
  const pub=await (await call(env,'/api/summary')).json();assert.equal(pub.discovery,undefined);assert.equal(pub.members.length,309);
  assert.equal((await (await call(env,'/api/products/TW10')).json()).candidateCount,3);
  const path='/api/studio/flags',one={revision:b.revision,stateAt:b.stateAt,items:[{name:'Cure',server:'AP',country:'TW'}]};
  assert.equal((await call(env,path,one,false)).status,401);
  assert.equal((await call(env,path,{...one,items:[...one.items,...one.items]})).status,400);
  for(const item of [{name:'Love'},{name:'sinah'},{server:'UNKNOWN'},{country:'XX'}])
   assert.equal((await call(env,path,{...one,items:[{...one.items[0],...item}]})).status,400);
  const pre=await (await call(env,path,one)).json();assert.ok(pre.previewToken);
  assert.equal((await call(env,path,{...pre,confirm:true})).status,400);
  assert.equal((await call(env,path,{...pre,confirm:true,identityConfirmed:true})).status,200);
  assert.equal((await call(env,path,{...pre,confirm:true,identityConfirmed:true})).status,409);
  now+=300000;assert.equal(await poll(env),true);
  const z=await loadMarketContext(env);assert.equal(z.roster.members.length,310);assert.equal(z.roster.members.at(-1).lookup,'Cure');
  assert.equal(db.prepare('SELECT count(*) n FROM gx_history').get().n,2);
 }finally{Date.now=clock;globalThis.fetch=network}
});
test('full roster and 600 distinct captured ranks stay bounded and never displace a member',()=>{
 const b=before(),extra=Array.from({length:298},(_,i)=>({id:'F'+i,name:'extra'+i,lookup:'extra'+i,type:'rank',country:'JP',market:'JPMI',ranks:{},sourceAt:{}}));
 b.roster={...b.roster,members:[...b.roster.members,...extra]};b.seed={...b.seed,members:b.roster.members};
 const snap=Object.fromEntries(['AP','NA','EU'].map(s=>[s,board(Array.from({length:250},(_,i)=>s==='AP'&&i===0?'Love':s+i))]));
 const c=discover(b,snap,t),v=discoveryView(c.discovery,c.roster,t);
 assert.equal(v.rows.length,1);assert.equal(v.scanned,600);assert.equal(v.skipped,599);assert.equal(v.rows[0].status,'capacity');assert.equal(c.roster.members.length,600);assert.equal(c.discovery.added,0);
});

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
 assert.equal(v.skipped,20);assert.equal(v.rows.length,11);assert.doesNotMatch(JSON.stringify(v.rows),/Cure|Maop/);
 assert.equal(v.skippedRows.length,20);assert.equal(v.unavailableSkipped,0);
 const legacy=structuredClone(c.discovery);
 legacy.boards.EU={valid:true,season:159,at:t,rows:[['Maop',1,t]],past:[['UnknownPast',t]]};
 const visible=discoveryView(legacy,c.roster,t);
 assert.deepEqual(visible,v);
 const stale=discover({...c,state:{...next,discovery:legacy}}, {},t+300000);
 assert.deepEqual(discoveryView(stale.discovery,stale.roster,t+300000).skippedRows,[]);
 assert.doesNotMatch(JSON.stringify(stale.discovery),/Cure|Maop|UnknownPast/);
 assert.deepEqual(v.rows.filter(r=>r.status==='auto').map(r=>r.country),['TW','TW','KR','KR','KR','TW','RU']);
 assert.equal(v.rows[1].country,'KR');assert.equal(v.rows[1].status,'member');
 for(const k of Object.keys(SEED.markets))assert.ok(Math.abs(readIndices(b.seed,b.state)[k].level-readIndices(c.seed,c.state)[k].level)<1e-8);
 assert.deepEqual(b.state.indexListing,next.indexListing);
 assert.ok(next.members.slice(302).every(m=>m.status==='active'&&m.value===100&&m.regions.AP.season===159));
 const r=prepare({...c,state:next,audit:undefined},raw(t+300000),t+300000);
 assert.equal(r.c.discovery.added,0);assert.equal(r.c.roster.members.length,309);
 const repeat=discoveryView(r.c.discovery,r.c.roster,t+300000);
 assert.equal(repeat.rows.filter(x=>x.isNew).length,0);
 assert.equal(repeat.skippedRows.find(x=>x.name==='Maop').firstAt,t);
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
 assert.deepEqual(v.skippedRows.map(r=>r.name),['Maop']);
 const expired=discoveryView(d.discovery,d.roster,t+1100000);
 assert.equal(expired.status,'stale');assert.equal(expired.skipped,0);assert.deepEqual(expired.skippedRows,[]);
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
 assert.equal(dup.discovery.added,6);
 const repeated=discoveryView(dup.discovery,dup.roster,t).skippedRows.filter(r=>r.name==='HANZO');
 assert.deepEqual(repeated.map(r=>r.rank),[18,31]);assert.ok(repeated.every(r=>r.status==='conflict'&&!r.canApprove));
 const evidence=[...flags,{...flags[3],country:'JP'},{name:'Maop',country:'AU',at:t,season:159,server:'EU'}];
 const e=discover(before(),raw(),t,evidence),skips=discoveryView(e.discovery,e.roster,t,evidence).skippedRows;
 const conflicting=skips.find(r=>r.name==='Love'),outside=skips.find(r=>r.name==='Maop');
 assert.equal(e.discovery.added,6);assert.equal(conflicting.status,'conflict');assert.ok(conflicting.canApprove);
 assert.equal(outside.status,'outside');assert.equal(outside.country,'AU');assert.ok(outside.canApprove);
 assert.notEqual(conflicting.reason,outside.reason);
 const f=discover(before(),{...raw(),AP:board([...Array.from({length:200},(_,i)=>'synthetic'+i),'Love'])},t);
 assert.equal(f.discovery.added,0);assert.equal(f.discovery.boards.AP.count,200);
 const ap=discoveryView(f.discovery,f.roster,t).skippedRows.filter(r=>r.server==='AP');
 assert.equal(ap.length,200);assert.ok(ap.every(r=>r.rank<=200&&r.name!=='Love'));
 const manual=evaluateOperation({op:'update',id:m.id,name:'Love',country:'JP',market:'JPMI',reason:'Owner corrected'},a,t);
 assert.equal(discoveryView(discover(manual,raw(),t).discovery,manual.roster,t).rows[4].country,'JP');
});
test('legacy realm approval never restricts an existing player; new server joins neutrally and remains one constituent',()=>{
 const {c,next}=prepare(),newTime=t+300000;
 const i=c.seed.members.findIndex(m=>m.lookup==='Love'),spec=c.seed.members[i];
 // Reproduce persisted V34.2.x roster, including its old realm-only metadata.
 const members=c.seed.members.map(m=>m===spec?{...m,verifiedServers:['AP']}:m);
 const seed={...c.seed,members},roster={...c.roster,members};
 const snap={...raw(newTime),NA:board([...Array.from({length:22},(_,i)=>'NA filler '+i),'Love'],newTime)};
 const d=discover({...c,seed,roster,state:next},snap,newTime);
 const state=advance(seed,next,snap,null,newTime,{formalOpen:true,fairness:true}),m=state.members[i];
 assert.equal(d.roster.members.length,roster.members.length);
 assert.equal(d.roster.members.filter(m=>m.lookup==='Love').length,1);
 assert.equal(m.id,spec.id);assert.equal(m.regions.NA.rank,23);
 assert.deepEqual(m.fair.eligible,['AP','NA']);assert.equal(m.value,next.members[i].value);
 assert.ok(discoveryView(d.discovery,d.roster,newTime).rows.some(r=>r.server==='NA'&&r.id===spec.id));
 assert.equal(readIndices(seed,state).THMI.count,readIndices(seed,next).THMI.count);
 const following=newTime+300000,move={...raw(following),NA:board([...Array.from({length:19},(_,i)=>'NA filler '+i),'Love'],following),EU:board(['Love'],following)};
 const n=advance(seed,state,move,null,following,{formalOpen:true,fairness:true}).members[i];
 assert.deepEqual(n.fair.eligible,['AP','NA','EU']);assert.ok(n.value>m.value);
 // Genuine same-realm collision is rejected; it cannot change the last verified contribution.
 const badTime=following+300000,bad={...raw(badTime),NA:board(['Love','Love'],badTime)};
 const badNext=advance(seed,{...state,members:state.members},bad,null,badTime,{formalOpen:true,fairness:true}).members[i];
 assert.equal(badNext.regions.NA.rank,23);assert.equal(badNext.regions.NA.status,'identity-ambiguous');
 const badScan=discover({...c,seed,roster,state},bad,badTime);
 assert.ok(discoveryView(badScan.discovery,roster,badTime).skippedRows.some(r=>r.server==='NA'&&r.name==='Love'&&r.localConflict&&!r.canApprove));
});
test('one new exact ID in two realms is admitted once using consistent flag evidence; cross-realm flag disagreement stays reviewable',()=>{
 const b=before(),name='RealmExplorer',snap={AP:board([name]),NA:board([name]),EU:board([])};
 const evidence=[{name,server:'AP',country:'TW',season:159,at:t},{name,server:'NA',country:'TW',season:159,at:t}];
 const d=discover(b,snap,t,evidence),v=discoveryView(d.discovery,d.roster,t,evidence);
 assert.equal(d.discovery.added,1);assert.equal(d.roster.members.filter(m=>m.lookup===name).length,1);
 assert.equal(v.rows.filter(r=>r.name===name&&r.status==='auto').length,2);
 const next=advance(d.seed,d.state,snap,null,t,{formalOpen:true,fairness:true});
 const m=next.members.find(m=>m.id===d.roster.members.at(-1).id);
 assert.deepEqual(m.fair.eligible,['AP','NA']);assert.equal(m.value,100);
 const conflicting=[evidence[0],{...evidence[1],country:'JP'}],bad=discover(b,snap,t,conflicting);
 assert.equal(bad.discovery.added,0);assert.ok(discoveryView(bad.discovery,bad.roster,t,conflicting).skippedRows.every(r=>r.status==='conflict'));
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
function mockLadder(ctx,lists){
 ctx.mock.method(globalThis,'fetch',async url=>{
  const u=new URL(url);if(u.hostname!=='hearthstone.blizzard.com')return Response.json({},{status:503});
  const region=u.searchParams.get('region'),list=lists[region],page=Number(u.searchParams.get('page'));
  const rows=list.map((accountid,i)=>({accountid,rank:i+1})).slice((page-1)*25,page*25);
  return Response.json({seasonId:159,region,leaderboard:{pagination:{totalSize:list.length,totalPages:Math.ceil(list.length/25)},rows}});
 });
}
test('scheduled integration, privacy, batch flag preview/confirmation, manual capacity guard, second scan and TW10',async ctx=>{
 const {db,env}=fixture();ctx.after(()=>db.close());
 let now=t;ctx.mock.method(Date,'now',()=>now);
 mockLadder(ctx,{AP:names,US:[],EU:['Maop']});
 let scheduled;await worker.scheduled({},env,{waitUntil(p){scheduled=p}});await scheduled;
 const b=await (await call(env,'/api/studio/roster')).json();
 assert.equal(b.members.length,309);assert.equal(b.revision,1);assert.equal(b.discovery.pending,0);assert.equal(b.discovery.skipped,20);assert.equal(b.audit[0].added.length,7);
 assert.ok(b.discovery.skippedRows.some(r=>r.name==='Cure'&&r.server==='AP'&&r.rank===8));
 const h=await (await call(env,'/health')).json();assert.equal(h.discovery.added,7);
 assert.equal(h.discovery.rows,undefined);assert.equal(h.discovery.status,'recent');
 assert.equal(h.discovery.skipped,20);assert.equal(h.discovery.skippedRows,undefined);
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
});
test('full roster and 600 distinct captured ranks stay bounded and never displace a member',()=>{
 const b=before(),extra=Array.from({length:298},(_,i)=>({id:'F'+i,name:'extra'+i,lookup:'extra'+i,type:'rank',country:'JP',market:'JPMI',ranks:{},sourceAt:{}}));
 b.roster={...b.roster,members:[...b.roster.members,...extra]};b.seed={...b.seed,members:b.roster.members};
 const snap=Object.fromEntries(['AP','NA','EU'].map(s=>[s,board(Array.from({length:250},(_,i)=>s==='AP'&&i===0?'Love':s+i))]));
 const c=discover(b,snap,t),v=discoveryView(c.discovery,c.roster,t);
 assert.equal(v.rows.length,1);assert.equal(v.scanned,600);assert.equal(v.skipped,599);assert.equal(v.rows[0].status,'capacity');assert.equal(c.roster.members.length,600);assert.equal(c.discovery.added,0);
 assert.equal(v.skippedRows.length,599);assert.ok(v.skippedRows.every(r=>!r.canApprove&&r.blockedReason));
});

function approval({name,server,season,rank,at}){
 return {op:'approve',id:'S-Review',name,lookup:name,server,season,rank,at,
  country:'TW',market:'THMI',identityConfirmed:true,reason:'Synthetic identity and flag verified'};
}

const known=SEED.members.filter(m=>m.type==='rank'&&!m.identityPolicy).slice(0,20).map(m=>m.lookup);
test('legacy count-only scans do not invent IDs and are replaced by the next full scan',()=>{
 const b=before(),at=t+300000,rows=known.map((name,i)=>[name,i+1,t]);
 const legacy={at:t,boards:{AP:{at:t,valid:true,season:159,count:105,rows}}};
 const v=discoveryView(legacy,b.roster,t);
 assert.equal(v.scanned,105);assert.equal(v.skipped,85);assert.equal(v.unavailableSkipped,85);
 assert.deepEqual(v.skippedRows,[]);
 const c=discover({...b,state:{...b.state,discovery:legacy}},raw(at),at);
 const fresh=discoveryView(c.discovery,c.roster,at);
 assert.equal(fresh.unavailableSkipped,0);assert.equal(fresh.skippedRows.length,fresh.skipped);
});

test('105 scanned, 85 skipped: private review, index-neutral confirmation and cross-realm membership on next poll',async ctx=>{
 const {db,env}=fixture();ctx.after(()=>db.close());
 let now=t;ctx.mock.method(Date,'now',()=>now);
 const unknown=Array.from({length:85},(_,i)=>'ReviewOnly'+i);
 const lists={AP:[...known,...unknown.slice(0,55)],US:[],EU:unknown.slice(55)};
 mockLadder(ctx,lists);assert.ok(await poll(env));
 const read=async()=>(await call(env,'/api/studio/roster')).json();
 const snapshot=await read(),{discovery:d,revision,stateAt}=snapshot;
 assert.equal(d.scanned,105);assert.equal(d.rows.length,20);assert.equal(d.skipped,85);
 assert.deepEqual(d.skippedRows.map(r=>r.name).sort(),[...unknown].sort());
 assert.ok(d.skippedRows.every(r=>r.status==='pending'&&r.reason&&r.canApprove&&!r.blockedReason));
 for(const path of ['/health','/api/summary','/api/history','/api/market','/api/ticker','/api/products/TW10']){
  const r=await call(env,path,null,false);
  assert.equal(r.status,200,path);assert.doesNotMatch(await r.text(),/ReviewOnly|skippedRows/,path);
 }
 const row=d.skippedRows.find(r=>r.server==='EU'&&r.rank===7);
 assert.equal(row.name,unknown[61]);assert.equal(row.season,159);assert.equal(row.at,t);
 const operation=approval(row),request={revision,stateAt,operation:{...operation,skippedReason:'untrusted'}};
 const preview='/api/studio/preview',commit='/api/studio/commit';
 assert.equal((await call(env,preview,request,false)).status,401);
 const p=await (await call(env,preview,request)).json();assert.ok(p.previewToken);
 assert.equal(p.operation.skippedReason,row.reason);
 assert.equal((await read()).revision,revision);
 for(const m of p.impact){
  assert.equal(m.after.count,m.before.count+(m.market==='THMI'?1:0));
  assert.ok(Math.abs(m.after.level-m.before.level)<1e-7);
 }
 const save={revision,stateAt,operation:p.operation,confirm:true,previewToken:p.previewToken};
 assert.equal((await call(env,commit,save,false)).status,401);
 assert.equal((await call(env,commit,{...save,confirm:false})).status,400);
 assert.equal((await call(env,commit,{...save,operation:{...p.operation,country:'HK'}})).status,400);
 const saved=await (await call(env,commit,save)).json();
 assert.ok(saved.saved);assert.equal(saved.revision,revision+1);
 assert.equal(saved.discovery.skipped,84);assert.equal(saved.discovery.skippedRows.length,84);
 assert.ok(!saved.discovery.skippedRows.some(r=>r.name===row.name));
 assert.ok(saved.discovery.rows.some(r=>r.id===operation.id&&r.country==='TW'&&r.market==='THMI'));
 assert.equal((await call(env,commit,save)).status,409);
 const reloaded=await read();
 assert.equal(reloaded.audit.length,1);assert.deepEqual(reloaded.audit[0].operation,p.operation);
 assert.equal(reloaded.audit[0].memberAfter.classificationSource,'工作室人工核定');
 for(const m of reloaded.markets)assert.ok(Math.abs(m.level-snapshot.markets.find(x=>x.symbol===m.symbol).level)<1e-7);

 // Exact ID in another region inherits the player, not a duplicate constituent.
 now+=300000;lists.US.push(row.name);assert.ok(await poll(env));
 const context=await loadMarketContext(env),member=context.roster.members.find(m=>m.id===operation.id);
 assert.equal(member.verifiedServers,undefined);assert.equal(member.country,'TW');assert.equal(member.market,'THMI');
 const ranks=context.state.members.find(m=>m.id===member.id).regions;
 assert.equal(ranks.EU.rank,7);assert.equal(ranks.NA.rank,1);
 const later=(await read()).discovery;
 assert.ok(later.rows.some(r=>r.server==='NA'&&r.name===row.name&&r.id===member.id));
 assert.ok(!later.skippedRows.some(r=>r.server==='NA'&&r.name===row.name));
 assert.ok(later.rows.some(r=>r.server==='EU'&&r.id===member.id));
});

test('approval binds to the exact live observation, rejects ambiguous or protected names and expires before commit',async ctx=>{
 const {db,env}=fixture();ctx.after(()=>db.close());
 let now=t;ctx.mock.method(Date,'now',()=>now);
 mockLadder(ctx,{AP:['ReviewOnly','Mirror','Rex'],US:['ＭＩＲＲＯＲ'],EU:[]});assert.ok(await poll(env));
 const {revision,stateAt,discovery}=await (await call(env,'/api/studio/roster')).json();
 const [one,...blocked]=discovery.skippedRows;
 assert.equal(one.name,'ReviewOnly');assert.equal(blocked.length,3);
 const preview=operation=>call(env,'/api/studio/preview',{revision,stateAt,operation});
 for(const row of blocked){
  assert.ok(row.status==='conflict'&&!row.canApprove&&row.blockedReason);
  assert.equal((await preview(approval(row))).status,400);
 }
 const op=approval(one);
 for(const change of [{name:'Other'},{lookup:'reviewonly'},{name:'Unknown',lookup:'Unknown'},
  {at:one.at-1},{rank:2},{server:'EU'},{season:158},{identityConfirmed:false},{country:'XX'},
  {country:'JP'},{country:'EMEA',market:'EUMI'}]){
  const response=await preview({...op,...change});
  assert.ok([400,409].includes(response.status),JSON.stringify(change));
 }
 const p=await (await preview(op)).json();assert.ok(p.previewToken);
 now+=13*60000;
 const stale=await call(env,'/api/studio/commit',{revision,stateAt,operation:p.operation,previewToken:p.previewToken,confirm:true});
 assert.ok([400,409].includes(stale.status));assert.equal((await loadMarketContext(env)).revision,revision);
});

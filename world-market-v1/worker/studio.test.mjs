import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SEED,INITIAL} from './generated.mjs';
import worker,{persist} from './handler.mjs';
import {loadMarketContext} from './roster-storage.mjs';
import {advance,readIndices} from './engine.mjs';
import {evaluateOperation} from './studio-admin.mjs';

const access='synthetic_testing_only_do_not_use_this_as_admin_key',hash=createHash('sha256').update(access).digest('hex'),origin='https://example.invalid';
const schema=readFileSync(new URL('../schema.sql',import.meta.url),'utf8');
function fakeD1(){
 const raw=new DatabaseSync(':memory:');raw.exec(schema);
 function stmt(sql,args=[]){return {sql,args,bind(...a){return stmt(sql,a)},async first(){return raw.prepare(sql).get(...args)??null},async all(){return {results:raw.prepare(sql).all(...args)}}}}
 const DB={prepare:stmt,async batch(statements){raw.exec('BEGIN');try{const out=statements.map(x=>({meta:{changes:Number(raw.prepare(x.sql).run(...x.args).changes)}}));raw.exec('COMMIT');return out}catch(e){raw.exec('ROLLBACK');throw e}}};
 return {raw,DB};
}
function fixture(){const {raw,DB}=fakeD1();return {raw,env:{DB,STUDIO_ADMIN_HASH:hash}}}
async function request(env,path,{method='GET',token=access,body,source=origin}={}){
 const headers={};if(token!==null)headers.authorization='Bearer '+token;if(body!==undefined)headers['content-type']='application/json';if(source!==null)headers.origin=source;
 return worker.fetch(new Request(origin+path,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)})}),env,{waitUntil(){}});
}
const get=async env=>(await request(env,'/api/studio/roster')).json();
const post=(env,path,body,options={})=>request(env,'/api/studio/'+path,{method:'POST',body,...options});
const add=(id='S-new001',name='Synthetic confirmed candidate')=>({op:'add',id,name,lookup:name,country:'TW',market:'THMI',identityConfirmed:true,reason:'Synthetic verified roster revision'});
async function preview(env,op){const state=await get(env);const r=await post(env,'preview',{revision:state.revision,stateAt:state.stateAt,operation:op});assert.equal(r.status,200,await r.clone().text());return r.json()}
const approve=(env,p)=>post(env,'commit',{revision:p.revision,stateAt:p.stateAt,operation:p.operation,previewToken:p.previewToken,confirm:true});
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a)),`${a} != ${b}`);

test('authentication default deny, private headers, no storage or public data in studio login page',async()=>{
 const {env,raw}=fixture();
 for(const p of ['/studio','/api/studio/roster'])assert.equal((await request({...env,STUDIO_ADMIN_HASH:undefined},p)).status,503);
 const r=await request(env,'/api/studio/roster',{token:null});assert.equal(r.status,401);assert.match(r.headers.get('cache-control'),/no-store/);
 assert.equal((await request(env,'/api/studio/roster',{token:'different_random_synthetic_key_0123456'})).status,401);
 const h=await request(env,'/studio',{token:null});assert.equal(h.status,200);const html=await h.text();
 assert.ok(html.includes('管理員登入')&&!html.includes(access)&&!html.includes(hash)&&!html.includes(SEED.members[0].lookup));
 assert.ok(!/localStorage|sessionStorage|document\.cookie/.test(html));
 assert.equal((await request(env,'/api/studio/roster',{source:'https://attacker.invalid'})).status,403);
 assert.equal((await post(env,'preview',{revision:0,stateAt:null,operation:add()},{source:null})).status,403);
 assert.equal(raw.prepare('SELECT count(*) n FROM gx_roster').get().n,0);
});
test('preview is read-only; add, move, remove, restore preserve index level and record atomic audit',async()=>{
 const {env,raw}=fixture();
 const initial=await get(env);assert.equal(initial.revision,0);assert.equal(initial.members.length,302);assert.equal(initial.stateAt,null);
 const p=await preview(env,add());const t=p.impact.find(x=>x.market==='THMI');assert.equal(t.after.count,t.before.count+1);approx(t.after.marketCap,t.before.marketCap+100);approx(t.after.level,t.before.level);
 assert.equal(raw.prepare('SELECT count(*) n FROM gx_roster').get().n,0);
 const bad=await post(env,'commit',{revision:p.revision,stateAt:p.stateAt,operation:p.operation,confirm:true,previewToken:'fake'});assert.equal(bad.status,400);
 let r=await approve(env,p);assert.equal(r.status,200,await r.clone().text());let saved=await r.json();assert.equal(saved.revision,1);assert.equal(saved.members.length,303);assert.equal(saved.audit.length,1);
 assert.equal(raw.prepare('SELECT count(*) n FROM gx_roster_audit').get().n,1);
 const pub=await (await request(env,'/api/summary')).json();assert.equal(pub.members.length,303);assert.equal(pub.indices.THMI.count,29);
 assert.equal(pub.members.find(x=>x.id==='S-new001').normalized,100);
 assert.equal(pub.rosterRevision.added[0],'S-new001');
 let m=await preview(env,{op:'update',id:'S-new001',name:'New Japanese display',country:'JP',market:'JPMI',reason:'Verified correction'});for(const a of m.impact)approx(a.before.level,a.after.level);
 assert.equal(m.impact.find(x=>x.market==='THMI').after.count,28);assert.equal(m.impact.find(x=>x.market==='JPMI').after.count,9);
 r=await approve(env,m);assert.equal(r.status,200,await r.clone().text());
 const moved=(await get(env)).members.find(x=>x.id==='S-new001');assert.equal(moved.name,'New Japanese display');assert.equal(moved.lookup,'Synthetic confirmed candidate');assert.equal(moved.market,'JPMI');
 const rm=await preview(env,{op:'remove',id:'S-new001',reason:'Confirmed removal'});for(const a of rm.impact)approx(a.before.level,a.after.level);
 r=await approve(env,rm);assert.equal(r.status,200,await r.clone().text());saved=await r.json();assert.equal(saved.members.length,302);assert.equal(saved.retired[0].id,'S-new001');
 const reuse=await post(env,'preview',{revision:saved.revision,stateAt:saved.stateAt,operation:add('S-new001','Different verified name')});assert.equal(reuse.status,400);
 const restore=await preview(env,{op:'restore',id:'S-new001',identityConfirmed:true,reason:'Confirmed same identity returning'});
 r=await approve(env,restore);assert.equal(r.status,200,await r.clone().text());saved=await r.json();assert.equal(saved.revision,4);assert.equal(saved.retired.length,0);assert.equal(saved.members.find(x=>x.id==='S-new001').lookup,'Synthetic confirmed candidate');assert.equal(saved.audit.length,4);
 assert.equal(raw.prepare('SELECT count(*) n FROM gx_history').get().n,0); // structural changes never fabricate historical points
});
test('duplicate identity, malformed/country-market mismatch and protected linked stock rejected; last constituent cannot move or leave',async()=>{
 const {env}=fixture(),s=await get(env);
 const cases=[
  {...add('S-dupe',SEED.members[0].lookup.toLowerCase()),name:'different'},
  {...add(),identityConfirmed:false},
  {...add(),country:'TW',market:'JPMI'},
  {...add(),id:'__proto__'},
  {op:'remove',id:'H037',reason:'No'},
  {op:'update',id:'H037',name:'Renamed',country:'HK',market:'THMI',reason:'No'}
 ];
 for(const op of cases){const r=await post(env,'preview',{revision:s.revision,stateAt:s.stateAt,operation:op});assert.equal(r.status,400,await r.clone().text())}
 const base=await loadMarketContext(env);
 const keep=new Set(Object.keys(base.seed.markets).map(k=>k==='THMI'?'H037':base.seed.members.find(m=>m.market===k).id));
 const tiny={...base,seed:{...base.seed,members:base.seed.members.filter(m=>keep.has(m.id))},roster:{...base.roster,members:base.roster.members.filter(m=>keep.has(m.id))}};
 tiny.state=structuredClone(base.state);tiny.state.members=tiny.state.members.filter(m=>keep.has(m.id));tiny.state.roster=Object.fromEntries(Object.entries(tiny.state.roster).filter(([id])=>keep.has(id)));
 const sole=tiny.seed.members.find(m=>m.market==='KRMI'),dest='JP';
 assert.throws(()=>evaluateOperation({op:'remove',id:sole.id,reason:'x'},tiny,Date.now()),/至少保留/);
 assert.throws(()=>evaluateOperation({op:'update',id:sole.id,name:sole.name,country:dest,market:'JPMI',reason:'x'},tiny,Date.now()),/最後一個/);
});
test('CAS rejects stale previews and old in-flight collection, fresh scheduled context includes approved member',async()=>{
 const {env,raw}=fixture(),old=await loadMarketContext(env);
 const p=await preview(env,add()),q=await preview(env,add('S-another','Another unique candidate'));
 const a=await approve(env,p);assert.equal(a.status,200);
 const conflict=await approve(env,q);assert.equal(conflict.status,409);assert.equal(raw.prepare('SELECT count(*) n FROM gx_roster_audit').get().n,1);
 const t=old.state.lastAt+2000,oldNext=advance(old.seed,old.state,{},null,t,{fairness:true});assert.equal(await persist(env,old,oldNext),false);
 assert.equal(raw.prepare('SELECT count(*) n FROM gx_history').get().n,0);assert.equal((await get(env)).members.length,303);
 let current=await loadMarketContext(env);const refreshed=advance(current.seed,current.state,{},null,t,{fairness:true});
 assert.equal(await persist(env,current,refreshed),true);assert.equal(raw.prepare('SELECT count(*) n FROM gx_history').get().n,1);
 assert.equal((await loadMarketContext(env)).state.members.length,303);
 const newPreview=await preview(env,{op:'remove',id:'S-new001',reason:'test conflict'});current=await loadMarketContext(env);
 const later=advance(current.seed,current.state,{},null,t+2000,{fairness:true});
 assert.equal(await persist(env,current,later),true);const stale=await approve(env,newPreview);assert.equal(stale.status,409);
 assert.equal((await get(env)).members.length,303);assert.equal(raw.prepare('SELECT count(*) n FROM gx_roster_audit').get().n,1);
});
test('legacy deployed state without roster metadata can remove safely with history unchanged',async()=>{
 const {env,raw}=fixture();const old=structuredClone(INITIAL);delete old.roster;delete old.rosterRevision;
 raw.prepare('INSERT INTO gx_state(id,at,payload) VALUES(1,?,?)').run(old.lastAt,JSON.stringify(old));
 raw.prepare('INSERT INTO gx_history(at,day,payload) VALUES(?,?,?)').run(old.lastAt,'2026-12-31','{"points":{}}');
 const p=await preview(env,{op:'remove',id:SEED.members.find(m=>m.market==='THMI'&&m.type!=='linked').id,reason:'Verified legacy membership adjustment'});for(const m of p.impact)approx(m.before.level,m.after.level);
 const r=await approve(env,p);assert.equal(r.status,200,await r.clone().text());assert.equal((await get(env)).members.length,301);
 assert.equal(raw.prepare('SELECT count(*) n FROM gx_history').get().n,1);
 const c=await loadMarketContext(env);assert.equal(c.state.lastAt,old.lastAt);assert.equal(c.state.members.length,301);assert.equal(c.revision,1);
});
test('studio distinguishes pre-open count-based planned bases from actual opening bases after listing',async()=>{
 const {env,raw}=fixture();let s=await get(env);
 assert.equal(s.phase,'pre-open');assert.deepEqual(s.markets.map(m=>m.openingBasePoint),[2800,7100,800,1500,13500,4500]);
 assert.ok(s.markets.every(m=>m.openingBasePoint===m.count*100));
 const at=Date.UTC(2026,11,31,16,5);const pending=advance(SEED,INITIAL,{},null,at,{fairness:true,formalOpen:true});
 raw.prepare('INSERT INTO gx_state(id,at,payload) VALUES(1,?,?)').run(pending.lastAt,JSON.stringify(pending));
 s=await get(env);assert.equal(s.phase,'listed');assert.deepEqual(s.markets.map(m=>m.openingBasePoint),[2800,7100,800,1500,13500,4500]);
 const p=await preview(env,add('S-afterOpen','New after-open synthetic identity'));const r=await approve(env,p);assert.equal(r.status,200,await r.clone().text());
 s=await r.json();const thmi=s.markets.find(x=>x.symbol==='THMI');assert.equal(thmi.count,29);assert.equal(thmi.openingBasePoint,2800);approx(thmi.level,2800);
});
test('studio card renderer uses count + base as primary with explicitly labelled secondary quotes and collapsed market cap',()=>{
 const html=readFileSync(new URL('./studio.html',import.meta.url),'utf8');
 const src=html.match(/function marketCard\(m,listed\)\{[\s\S]+?\n\}/)[0];
 const el=(tag,text='',cls='')=>({tag,text,cls,children:[],append(...children){this.children.push(...children)}});
 const fmt=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('zh-TW',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
 const render=new Function('el','fmt',src+';return marketCard')(el,fmt);
 const pre=render({name:'THMI',count:28,openingBasePoint:2800,level:10015,marketCap:2801},false);
 assert.deepEqual(pre.children[1].children.map(x=>x.text),['核定成分','28 組']);
 assert.deepEqual(pre.children[2].children.map(x=>x.text),['規劃開市基點','2,800']);
 assert.deepEqual(pre.children[3].children.map(x=>x.text),['試營運點數（僅對照）','10,015.00']);
 assert.equal(pre.children[4].tag,'details');assert.match(pre.children[4].children[1].text,/模擬市值/);
 const listed=render({name:'THMI',count:29,openingBasePoint:2800,level:2815,marketCap:2901},true);
 assert.deepEqual(listed.children[1].children.map(x=>x.text),['核定成分','29 組']);
 assert.deepEqual(listed.children[2].children.map(x=>x.text),['正式開市基點','2,800']);
 assert.deepEqual(listed.children[3].children.map(x=>x.text),['正式指數','2,815.00']);
 assert.match(html,/<div class="roster-toolbar">[\s\S]*?<button id="newMember"[\s\S]*?<\/div>\s*<div class="roster-controls">/);
 assert.match(html,/\.roster-toolbar\{[^}]*margin-bottom:20px/);assert.match(html,/@media\(max-width:520px\)[\s\S]*?\.roster-controls\{grid-template-columns:1fr;gap:10px/);
 new Function(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
});

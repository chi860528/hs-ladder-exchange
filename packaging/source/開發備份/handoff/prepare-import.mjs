// Node.js 24, offline. SQL contains the entire private source database.
// Keep the snapshot and generated SQL outside the repository and any public path.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

import {markerDDL} from '../全球行情/worker/d1.mjs';
import {SCHEMA_SHA256,Invalid,validateSnapshot} from '../全球行情/worker/validation.mjs';

const sha=text=>createHash('sha256').update(text).digest('hex');
const hex64=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const positive=n=>Number.isSafeInteger(n)&&n>0;
function check(condition,message){if(!condition)throw new Invalid(message)}
function parse(text,label){
 try{return JSON.parse(text)}catch{throw new Invalid('Invalid or truncated '+label)}
}
export function cutoverMigrations(){
 const dir=new URL('../正式雲端/drizzle/',import.meta.url);
 // Original cutover protocol is permanently pinned to the original 15-file schema.
 // New migrations must not alter historical digest semantics. Full native restoration is a separate protocol.
 const files=readdirSync(dir).filter(n=>/^\d{4}_.*\.sql$/.test(n)&&Number(n.slice(0,4))<=14).sort();
 const sources=files.map(n=>readFileSync(new URL(n,dir),'utf8').replaceAll('\r\n','\n'));
 check(files.length===15&&sha(sources.join(''))===SCHEMA_SHA256,'Unexpected source schema');
 return sources;
}
function schema(){
 const sources=cutoverMigrations();
 const db=new DatabaseSync(':memory:');
 try{
  for(const source of sources)db.exec(source);
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY rowid").all()
   .map(({name})=>({name,columns:db.prepare('PRAGMA table_info('+name+')').all()}));
  const parts=sources.flatMap(s=>s.split('--> statement-breakpoint')).map(s=>s.replace(/^--.*$/gm,'').trim()).filter(Boolean);
  // The source already contains the exchange_state singleton. Apply triggers
  // only after loading the original recognition audit log exactly once.
  const seed=s=>/^INSERT OR IGNORE INTO exchange_state\b/.test(s);
  const trigger=s=>/^CREATE TRIGGER\b/.test(s);
  const strict=s=>s.replace(' IF NOT EXISTS ',' ');
  check(tables.length===29&&parts.filter(seed).length===1&&parts.filter(trigger).length===2,'Unexpected migration plan');
  return {tables,ddl:parts.filter(s=>!seed(s)&&!trigger(s)).map(strict),triggers:parts.filter(trigger).map(strict)};
 }finally{db.close()}
}
const sqlText=b=>"CAST(X'"+b.toString('hex')+"' AS TEXT)";
function render(tables,plan,marker,counts){
 const lines=[];
 const emit=s=>{check(Buffer.byteLength(s)<90000,'SQL statement too long');lines.push(s)};
 // SQLite raises an error on abs(INT64_MIN). CASE only evaluates the chosen
 // arm. This guard runs before the first write, including on a second import.
 emit("SELECT CASE WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*') THEN abs(-9223372036854775808) ELSE 1 END AS require_fresh_database;");
 for(const s of plan.ddl)emit(s);
 let field=0;
 function literal(v){
  if(v===null)return 'NULL';
  if(typeof v==='number')return String(v);
  const bytes=Buffer.from(v,'utf8');
  if(bytes.length<=3000)return sqlText(bytes);
  if(!field)emit('CREATE TABLE hs_private_chunks (field INTEGER, seq INTEGER, part TEXT NOT NULL, PRIMARY KEY(field,seq));');
  field++;
  for(let from=0,i=0;from<bytes.length;i++){
   let to=Math.min(bytes.length,from+32000);
   while(to<bytes.length&&(bytes[to]&0xc0)===0x80)to--;
   emit('INSERT INTO hs_private_chunks VALUES('+field+','+i+','+sqlText(bytes.subarray(from,to))+');');
   from=to;
  }
  return "(SELECT group_concat(part,'') FROM (SELECT part FROM hs_private_chunks WHERE field="+field+" ORDER BY seq))";
 }
 for(const {name,columns} of plan.tables){
  const names=columns.map(c=>c.name);
  for(const row of tables[name]){
   const values=names.map(k=>literal(row[k]));
   emit('INSERT INTO '+name+'('+names.join(',')+') VALUES('+values.join(',')+');');
  }
 }
 if(field)emit('DROP TABLE hs_private_chunks;');
 for(const s of plan.triggers)emit(s);
 emit(markerDDL+';');
 const correct=Object.entries(counts).map(([name,n])=>'(SELECT count(*) FROM '+name+')='+n).join(' AND ');
 const values=Object.values(marker).slice(1).map(literal).join(',');
 emit('INSERT INTO exchange_cutover(id,source_id,account_count,receipt_count,confirmed_at,key_check) VALUES(CASE WHEN '+correct+' THEN 1 ELSE abs(-9223372036854775808) END,'+values+');');
 return lines.join('\n')+'\n';
}
function verify(sql,tables,plan,marker){
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('PRAGMA foreign_keys=ON;');
  db.exec(sql);
  check(db.prepare('PRAGMA integrity_check').get().integrity_check==='ok'&&
   db.prepare('PRAGMA foreign_key_check').all().length===0,'Failed SQLite checks');
  for(const {name,columns} of plan.tables){
   const cols=columns.map(c=>c.name);
   const canonical=row=>JSON.stringify(cols.map(k=>row[k]));
   const expected=tables[name].map(canonical).sort();
   const actual=db.prepare('SELECT * FROM '+name).all().map(canonical).sort();
   check(expected.length===actual.length&&expected.every((v,i)=>v===actual[i]),'Row comparison failed in '+name);
  }
  check(JSON.stringify(db.prepare('SELECT * FROM exchange_cutover').get())===JSON.stringify(marker),'Cutover marker mismatch');
  check(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='trigger'").get().n===2,'Recognition triggers missing');
 }catch(error){
  if(error instanceof Invalid)throw error;
  throw new Invalid('Failed disposable-database import. Check source constraints, duplicate rows and column types.');
 }finally{db.close()}
}
export function prepareImport(snapshot,options={}){
 const {sourceId=snapshot?.sourceId,keyCheck=snapshot?.keyCheck,confirmedAt=snapshot?.confirmedAt??Date.now()}=options;
 check(typeof sourceId==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(sourceId)&&hex64(keyCheck)&&positive(confirmedAt),'Invalid sourceId, keyCheck or confirmedAt');
 if(snapshot?.sourceId!==undefined)check(snapshot.sourceId===sourceId,'Source ID mismatch');
 if(snapshot?.keyCheck!==undefined)check(snapshot.keyCheck===keyCheck,'Key check mismatch');
 check(snapshot?.frozen===true,'Source was not frozen');
 const plan=schema(),{counts}=validateSnapshot(snapshot),t=snapshot.tables;
 const marker={id:1,source_id:sourceId,account_count:counts.paper_accounts,
  receipt_count:counts.paper_legacy_receipts,confirmed_at:confirmedAt,key_check:keyCheck};
 const sql=render(t,plan,marker,counts);
 verify(sql,t,plan,marker);
 return {sql,marker,counts,sha256:sha(sql)};
}
if(import.meta.main){
 try{
  check(process.argv.length===4,'Usage: node '+fileURLToPath(import.meta.url)+' FROZEN.json NEW-PRIVATE.sql');
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(process.argv[2]));
  const result=prepareImport(parse(raw,'snapshot'));
  writeFileSync(process.argv[3],result.sql,{flag:'wx',mode:0o600});
  console.log(JSON.stringify({verifiedTables:Object.keys(result.counts).length,accounts:result.marker.account_count,
   receipts:result.marker.receipt_count,sha256:result.sha256}));
 }catch(e){
  console.error(e instanceof Invalid?e.message:e.code==='EEXIST'?'Refused to overwrite an existing output.':'Offline import preparation failed. Check input path, permissions and Node.js 24.');
  process.exitCode=1;
 }
}

// Offline SQLite rehearsal on a private copy only. No D1 bindings or network.
// The historical 29-table handoff uses its own schema and validation rules.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {sessionSchemaSQL} from '../worker/session-schema.mjs';
import {DDL,TRIGGERS} from '../worker/ddl.mjs';
import {TABLES} from '../worker/validation.mjs';
import {markerDDL,auditDDL} from '../worker/d1.mjs';
import {BOOK_MARGIN_DDL} from '../worker/book-margin.mjs';
import {TRANSFER_PROBE_DDL} from '../worker/probe.mjs';
import {BROKER_SPLIT_DDL} from '../worker/broker-split.mjs';

const originalTables=Object.freeze([...TABLES,'exchange_cutover','transfer_audit',
 'exchange_short_margin_events','exchange_short_rollout','exchange_broker_split']);
export const NATIVE_TABLES=Object.freeze([...originalTables,'holder_session_revocations']);
const originalDDL=[...DDL,markerDDL,auditDDL,...BOOK_MARGIN_DDL,BROKER_SPLIT_DDL];
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const fail=message=>{throw Error(message)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const quoted=x=>{
 if(!/^[a-z_][a-z0-9_]*$/.test(x))fail('Unexpected identifier');
 return '"'+x+'"';
};
const catalog=db=>db.prepare(`SELECT type,name,tbl_name,sql FROM main.sqlite_master
 WHERE name NOT GLOB 'sqlite_*' AND name NOT IN('_cf_KV','d1_migrations')
 ORDER BY type,name`).all().map(row=>({...row}));
const columns=(db,tables)=>Object.fromEntries(tables.map(name=>[
 name,db.prepare('PRAGMA main.table_info('+quoted(name)+')').all().map(col=>col.name)
]));
function assertEmpty(db){
 // Unlike an export, even a target that contains only D1 metadata is off limits.
 if(db.prepare("SELECT 1 FROM main.sqlite_master WHERE name NOT GLOB 'sqlite_*' LIMIT 1").get()||
    db.prepare("SELECT 1 FROM sqlite_temp_master WHERE name NOT GLOB 'sqlite_*' LIMIT 1").get())
  fail('Restore target must be an empty offline database');
}
function install(db,ddl,triggers){
 assertEmpty(db);
 for(const sql of ddl)db.exec(sql);
 if(triggers)for(const sql of TRIGGERS)db.exec(sql);
}
function reference(tables,ddl){
 const db=new DatabaseSync(':memory:');
 try{
  install(db,ddl,true);
  const schema=catalog(db);
  const actual=schema.filter(row=>row.type==='table').map(row=>row.name).sort();
  if(!same(actual,[...tables].sort()))fail('Backup definition incomplete');
  return {tables,ddl,schema,schemaHash:digest(schema),cols:columns(db,tables)};
 }finally{db.close()}
}
// 0014 here includes all five native runtime tables. A missing 0015 table is
// never auto-detected as the older ledger. Both actions require explicit opt-in.
// On installations where the staging login check ran, its receipt can
// remain after activation. Preserve the exact table and its contents.
function variants(tables,ddl){
 return {
  regular:reference(tables,ddl),
  verified:reference([...tables,'transfer_probe'],[...ddl,TRANSFER_PROBE_DDL])
 };
}
const profiles=new Map([
 ['0014',variants(originalTables,originalDDL)],
 ['0015',variants(NATIVE_TABLES,[...originalDDL,sessionSchemaSQL])]
]);
function profile({migration='0015'}={},withProbe=false){
 const pair=profiles.get(migration);
 if(!pair)fail('Unsupported native ledger migration');
 return withProbe?pair.verified:pair.regular;
}
export function createNativeSchema(db,options={}){
 install(db,profile(options).ddl,options.triggers??true);
}
const validValue=v=>v===null||Number.isSafeInteger(v)||
 (typeof v==='string'&&v.isWellFormed()&&!v.includes('\0'));
function rowList(db,name,cols){
 // Read text as bytes so sqlite's text decoding cannot silently truncate a
 // value at a NUL or replace malformed UTF-8 with a replacement character.
 const projections=cols.map(quoted).map(c=>
  'typeof('+c+'), CASE WHEN typeof('+c+")='text' THEN CAST("+c+' AS BLOB) ELSE '+c+' END');
 const statement=db.prepare('SELECT '+projections.join(',')+' FROM main.'+quoted(name));
 statement.setReturnArrays(true);
 const decode=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
 const values=statement.all().map(row=>cols.map((_,i)=>{
  const type=row[2*i],raw=row[2*i+1];
  if(!['null','integer','text'].includes(type))fail('Unsupported SQL type');
  const v=type==='text'?decode.decode(raw):raw;
  if(!validValue(v))fail('Unsupported SQL value');
  return v;
 }));
 return values.map(row=>[JSON.stringify(row),row])
  .sort(([x],[y])=>x<y?-1:x>y?1:0).map(([,row])=>row);
}
function exportWithinTransaction(db,expected){
 const {tables,cols,schema,schemaHash}=expected;
 if(!same(catalog(db),schema)||!same(columns(db,tables),cols))
  fail('Native ledger schema does not match selected migration');
 const rows=Object.fromEntries(tables.map(name=>[name,rowList(db,name,cols[name])]));
 const payload={format:'hs-native-ledger-backup-v1',schemaHash,rows};
 return {...payload,sha256:digest(payload)};
}
export function exportNativeLedger(db,options={}){
 db.exec('BEGIN');
 try{
  const withProbe=!!db.prepare("SELECT 1 FROM main.sqlite_master WHERE type='table' AND name='transfer_probe'").get();
  const out=exportWithinTransaction(db,profile(options,withProbe));
  db.exec('COMMIT');
  return out;
 }catch(error){db.exec('ROLLBACK');throw error}
}
export function restoreNativeLedger(db,backup,options={}){
 const expected=profile(options,Object.hasOwn(backup?.rows??{},'transfer_probe'));
 const {tables,cols,ddl,schemaHash}=expected;
 assertEmpty(db);
 if(backup?.format!=='hs-native-ledger-backup-v1'||backup.schemaHash!==schemaHash||
    !backup.rows||!same(Object.keys(backup.rows),tables))
  fail('Invalid backup envelope or incompatible schema');
 if(digest({format:backup.format,schemaHash,rows:backup.rows})!==backup.sha256)
  fail('Backup digest mismatch');
 for(const name of tables){
  const rows=backup.rows[name];
  if(!Array.isArray(rows)||rows.some(row=>!Array.isArray(row)||row.length!==cols[name].length||
    !row.every(validValue)))fail('Invalid backup row');
 }
 db.exec('PRAGMA foreign_keys=ON');
 db.exec('BEGIN');
 try{
  install(db,ddl,false);
  for(const name of tables){
   // Both identifiers and SQL come from the selected local schema.
   const names=cols[name];
   const stmt=db.prepare('INSERT INTO main.'+quoted(name)+'('+names.map(quoted).join(',')+
    ') VALUES('+names.map(()=>'?').join(',')+')');
   for(const values of backup.rows[name])stmt.run(...values);
  }
  for(const sql of TRIGGERS)db.exec(sql);
  if(!same(exportWithinTransaction(db,expected),backup))fail('Restored rows differ');
  if(db.prepare('PRAGMA foreign_key_check').get()||
    db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')fail('Restore integrity check failed');
  db.exec('COMMIT');
 }catch(error){db.exec('ROLLBACK');throw error}
}

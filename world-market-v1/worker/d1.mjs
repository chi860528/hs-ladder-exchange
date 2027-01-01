// Callers must suspend all mutating routes before final transfer. A D1 batch
// provides a consistent read, not a persistent write lock on the source.
import {TABLES,COLUMNS,Invalid,auditSnapshot,compareSnapshots} from './validation.mjs';
import {DDL,TRIGGERS} from './ddl.mjs';

const maxBinds=100;
const check=(ok,message)=>{if(!ok)throw new Invalid(message)};
const hex64=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const capitalTable='exchange_capital_events';
const capitalDDL=DDL.find(sql=>sql.startsWith('CREATE TABLE '+capitalTable+' '));
const legacyTables=TABLES.filter(n=>n!==capitalTable);
const managed=[...TABLES,'exchange_cutover','transfer_audit'];
const triggerWhere="type='trigger' AND tbl_name IN ("+managed.map(n=>"'"+n+"'").join(',')+")";
const verificationSQL=[
 'SELECT * FROM exchange_cutover',
 'SELECT * FROM transfer_audit',
 'SELECT name,sql FROM sqlite_master WHERE '+triggerWhere+' ORDER BY name'
];

async function batch(db,statements,message){
 let output;
 try{output=await db.batch(statements)}catch{throw new Invalid(message)}
 check(Array.isArray(output)&&output.length===statements.length&&output.every(r=>r&&!r.error&&r.success!==false),message);
 return output;
}
function one(rows,label){
 check(Array.isArray(rows)&&rows.length===1&&rows[0],'Expected one '+label+' row');
 return rows[0];
}
async function read(db,staged,legacy=false){
 const names=legacy?legacyTables:TABLES;
 const reads=names.map(name=>'SELECT * FROM '+name);
 const countsSQL='SELECT '+names.map(name=>'(SELECT COUNT(*) FROM '+name+') AS '+name).join(',');
 const sql=[...reads,countsSQL,...(staged?verificationSQL:[])];
 const result=await batch(db,sql.map(s=>db.prepare(s)),'D1 ledger read failed');
 const tables={},counts=one(result[names.length].results,'count');
 check(Object.keys(counts).length===names.length,'Incomplete D1 counts');
 for(const [i,name] of names.entries()){
  const rows=result[i].results;
  check(Array.isArray(rows)&&counts[name]===rows.length,'Row count mismatch in '+name);
  tables[name]=rows;
 }
 if(legacy){tables[capitalTable]=[];counts[capitalTable]=0}
 const snapshot={tables,counts,frozen:true};
 if(!staged)return {snapshot};
 const [cutover,audit,triggers]=result.slice(names.length+1).map(r=>r.results);
 const marker=one(cutover,'cutover'),digest=one(audit,'transfer audit');
 check(Object.keys(marker).length===6&&marker.id===1&&marker.source_id===staged.sourceId&&
  marker.key_check===staged.keyCheck&&marker.confirmed_at===0&&marker.account_count===counts.paper_accounts&&
  marker.receipt_count===counts.paper_legacy_receipts,'Cutover marker mismatch or target active');
 check(digest.id===1&&hex64(digest.sha256),'Missing transfer digest');
 check(triggers?.length===2&&triggers[0].name==='recognition_audit_change'&&triggers[1].name==='recognition_audit_new'&&
  triggers.every(t=>TRIGGERS.some(sql=>sql.slice(0,-1)===t.sql)),'Missing or changed recognition triggers');
 return {snapshot,sha256:digest.sha256,triggers};
}

export async function readSnapshot(db){
 return (await read(db,null)).snapshot;
}

// Only an inactive rehearsal bearing the exact previous digest can use the
// 28-table read path. Original-site exports are always strict 29-table reads.
export async function auditStaged(db,staged){
 const [catalog]=await batch(db,[db.prepare("SELECT name,sql FROM sqlite_master WHERE name='exchange_capital_events' COLLATE NOCASE")],'D1 schema read failed');
 check(Array.isArray(catalog.results),'Missing D1 schema');
 const missing=catalog.results.length===0;
 check(missing||catalog.results.length===1&&catalog.results[0].sql===capitalDDL.slice(0,-1),'Unexpected capital schema');
 const prior=await read(db,staged,missing);
 let legacy=missing,previous=await auditSnapshot(prior.snapshot,legacy);
 // A separately applied 0014 migration can also leave an *empty* new table
 // alongside the signed 28-table digest. Never ignore a nonempty table.
 if(!missing&&previous.sha256!==prior.sha256&&previous.counts[capitalTable]===0){
  previous=await auditSnapshot(prior.snapshot,true);legacy=true;
 }
 check(previous.sha256===prior.sha256,'Staged ledger has changed');
 return {prior,previous,legacy,missing};
}

// All preconditions run inside the atomic write batch. SQLite evaluates only
// the selected CASE arm. abs(INT64_MIN) aborts the batch on a failed condition.
const guard=where=>'SELECT CASE WHEN '+where+' THEN 1 ELSE abs(-9223372036854775808) END AS require_match';
const freshSQL=guard("NOT EXISTS(SELECT 1 FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' AND name <> '_cf_KV')");
export const markerDDL='CREATE TABLE exchange_cutover(id INTEGER PRIMARY KEY, source_id TEXT, account_count INTEGER, receipt_count INTEGER, confirmed_at INTEGER, key_check TEXT)';
export const auditDDL='CREATE TABLE transfer_audit(id INTEGER PRIMARY KEY, sha256 TEXT NOT NULL)';
// A left-associated chain of 50 predicates can exceed the Worker's SQL
// expression depth. Balance the tree without changing parameter order.
function conjunction(terms){
 if(terms.length===1)return terms[0];
 const mid=terms.length>>1;
 return '('+conjunction(terms.slice(0,mid))+' AND '+conjunction(terms.slice(mid))+')';
}
const countsMatch=conjunction(TABLES.map(name=>'(SELECT count(*) FROM '+name+')=?'));
const markerSQL=`INSERT INTO exchange_cutover(id,source_id,account_count,receipt_count,confirmed_at,key_check)
 VALUES(CASE WHEN ${countsMatch} THEN 1 ELSE abs(-9223372036854775808) END,?,?,?,0,?)`;
const stagedSQL=guard(`(SELECT count(*) FROM exchange_cutover)=1
 AND EXISTS(SELECT 1 FROM exchange_cutover WHERE id=1 AND confirmed_at=0 AND source_id=? AND key_check=? AND account_count=? AND receipt_count=?)
 AND (SELECT count(*) FROM transfer_audit)=1 AND EXISTS(SELECT 1 FROM transfer_audit WHERE id=1 AND sha256=?)
 AND (SELECT count(*) FROM sqlite_master WHERE ${triggerWhere})=2
 AND EXISTS(SELECT 1 FROM sqlite_master WHERE ${triggerWhere} AND sql=?)
 AND EXISTS(SELECT 1 FROM sqlite_master WHERE ${triggerWhere} AND sql=?)
 AND ${countsMatch}`);
const orderedCounts=counts=>TABLES.map(n=>counts[n]);
function addRows(db,statements,tables,verify){
 for(const name of TABLES){
  const rows=tables[name],names=COLUMNS[name],step=Math.floor(maxBinds/names.length);
  const match='EXISTS(SELECT 1 FROM '+name+' WHERE '+conjunction(names.map(k=>k+' IS ?'))+')';
  const insert='INSERT INTO '+name+'('+names.join(',')+') VALUES ';
  const values='('+names.map(()=>'?').join(',')+')';
  for(let i=0;i<rows.length;i+=step){
   const group=rows.slice(i,i+step);
   const args=group.flatMap(row=>names.map(k=>row[k]));
   const sql=verify?guard(conjunction(group.map(()=>match))):insert+group.map(()=>values).join(',');
   statements.push(db.prepare(sql).bind(...args));
  }
 }
}
async function transfer(db,snapshot,meta,refresh){
 const {sourceId,keyCheck,sha256}=meta??{};
 check(typeof sourceId==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(sourceId)&&hex64(keyCheck)&&hex64(sha256),'Invalid transfer metadata');
 check(snapshot?.sourceId===undefined||snapshot.sourceId===sourceId,'Source ID mismatch');
 check(snapshot?.keyCheck===undefined||snapshot.keyCheck===keyCheck,'Key check mismatch');
 // Keep input stable across asynchronous digest calls and D1 IO.
 const source=structuredClone({tables:snapshot?.tables,counts:snapshot?.counts,frozen:snapshot?.frozen});
 const result=await auditSnapshot(source);
 check(result.sha256===sha256,'Source digest mismatch');
 const {counts}=result,staged={sourceId,keyCheck},statements=[];
 if(refresh){
  const {prior,previous,missing}=await auditStaged(db,staged);
  // No IF NOT EXISTS: any unexpected concurrent DDL fails the same transaction
  // that checks the old rows and replaces them with the frozen source.
  if(missing)statements.push(db.prepare(capitalDDL));
  statements.push(db.prepare(stagedSQL).bind(sourceId,keyCheck,previous.counts.paper_accounts,
   previous.counts.paper_legacy_receipts,previous.sha256,...prior.triggers.map(t=>t.sql),...orderedCounts(previous.counts)));
  // Check values as well as counts. A direct update after the audit read
  // could otherwise leave a stale hash and unchanged row counts.
  addRows(db,statements,prior.snapshot.tables,true);
  const clear=['DROP TRIGGER recognition_audit_new','DROP TRIGGER recognition_audit_change',
   ...[...TABLES].reverse().map(n=>'DELETE FROM '+n),'DELETE FROM exchange_cutover WHERE id=1','DELETE FROM transfer_audit WHERE id=1'];
  for(const sql of clear)statements.push(db.prepare(sql));
 }else{
  for(const sql of [freshSQL,...DDL,markerDDL,auditDDL])statements.push(db.prepare(sql));
 }
 addRows(db,statements,source.tables,false);
 // The original recognition history is already present. Restore triggers
 // last to prevent replay from synthesizing duplicate audit records.
 for(const sql of TRIGGERS)statements.push(db.prepare(sql));
 statements.push(db.prepare(markerSQL).bind(...orderedCounts(counts),sourceId,counts.paper_accounts,counts.paper_legacy_receipts,keyCheck));
 statements.push(db.prepare('INSERT INTO transfer_audit(id,sha256) VALUES(1,?)').bind(sha256));
 await batch(db,statements,refresh?'Staged refresh failed or concurrent change':'D1 install failed or target database not empty');
 // Never trigger another write or activation on readback failure. A committed
 // target remains disabled (confirmed_at=0) pending independent verification.
 const destination=await read(db,staged);
 check(destination.sha256===sha256,'Transfer digest mismatch');
 compareSnapshots(source,destination.snapshot);
 return result;
}
export async function installSnapshot(db,snapshot,meta){
 return transfer(db,snapshot,meta,false);
}
export async function refreshStaged(db,snapshot,meta){
 return transfer(db,snapshot,meta,true);
}

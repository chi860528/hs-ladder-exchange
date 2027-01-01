import {target,actionPath,checkKey,digest,verifyId,signInput,reply,readSmall} from './channel.mjs';
import {Invalid,TABLES} from './validation.mjs';
import {auditStaged,installSnapshot,refreshStaged} from './d1.mjs';
import {PUBLIC_JWK} from './book-verification.mjs';
import {probe} from './probe.mjs';
const table=(db,name)=>db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").bind(name).first();
const entry=db=>db.prepare("SELECT c.*,a.sha256,(SELECT json_extract(payload,'$.clientId') FROM holder_feed WHERE id=1) AS client FROM exchange_cutover c JOIN transfer_audit a ON a.id=c.id WHERE c.id=1").first();
const sameKey=async (env,id,h)=>digest(env.PUBLISH_KEY_SHA256)&&h===await checkKey(id,env.PUBLISH_KEY_SHA256);
async function verified(db,client){
 if(!/^[A-Za-z0-9]{16,100}$/.test(client||'')||!await table(db,'transfer_probe'))return false;
 const r=await db.prepare('SELECT client_id,verified_at FROM transfer_probe WHERE id=1').first();
 return r?.client_id===client&&r.verified_at<=Date.now()&&r.verified_at>Date.now()-86400000;
}
export async function destinationState(env){
 if(!env.TRADE_DB)return {mode:'original'};
 if(env.TRADE_DB===env.DB)throw Error('separate D1 required');
 const db=env.TRADE_DB;
 if(!await table(db,'exchange_cutover'))return {mode:'original'};
 const row=await entry(db);
 if(!row||!verifyId(row.source_id)||!digest(row.sha256))throw Error('invalid staging record');
 if(row.confirmed_at===0)return {mode:'staged',client:row.client};
 if(!Number.isSafeInteger(row.confirmed_at)||row.confirmed_at<1)throw Error('invalid marker');
 return {mode:'native',id:row.source_id};
}
export function verificationPage(request,env,state){return probe(request,env.TRADE_DB,state.client)}
async function isSigned(raw,proof){
 if(!/^[A-Za-z0-9+/]{86}==$/.test(proof||''))return false;
 const key=await crypto.subtle.importKey('jwk',PUBLIC_JWK,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 return crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,Uint8Array.from(atob(proof),x=>x.charCodeAt(0)),signInput(raw));
}
async function receive(m,env){
 const db=env.TRADE_DB;
 if(!db||db===env.DB)return reply({error:'binding'},503);
 if(!verifyId(m.sourceId)||!digest(m.keyCheck)||!Number.isSafeInteger(m.at)||Math.abs(Date.now()-m.at)>45000)return reply({error:'expired'},403);
 const keyReady=await sameKey(env,m.sourceId,m.keyCheck);
 let current=(await table(db,'exchange_cutover'))?await entry(db):null;
 if(current&&(current.source_id!==m.sourceId||current.key_check!==m.keyCheck))return reply({error:'source-conflict'},409);
 if(m.op==='check')return reply({ok:true,binding:true,capitalSchema:1,keyReady,staged:!!current,active:!!current?.confirmed_at,
  loginVerified:current?await verified(db,current.client):false,sha256:current?.sha256||null});
 if(m.capitalSchema!==1)return reply({error:'source-upgrade-required'},409);
 if(current?.confirmed_at)return reply({error:'already-active'},409);
 if(m.op==='stage'||m.op==='sync'){
  if((m.op==='stage'&&m.phase!=='original')||(m.op==='sync'&&(m.phase!=='frozen'||!current||!keyReady)))return reply({error:'sequence'},409);
  if(!digest(m.sha256))return reply({error:'digest'},409);
  // A second live rehearsal must not replace the first staged database.
  if(current&&m.op==='stage')return reply({error:'already-staged'},409);
  const meta={sourceId:m.sourceId,sha256:m.sha256,keyCheck:m.keyCheck};
  const summary=await (current?refreshStaged:installSnapshot)(db,m.snapshot,meta);
  return reply({ok:true,keyReady,sha256:summary.sha256,accounts:summary.counts.paper_accounts,receipts:summary.counts.paper_legacy_receipts,
   openOrders:summary.totals.openOrders,tables:Object.keys(summary.counts).length});
 }
 if(!current||!digest(m.sha256)||m.sha256!==current.sha256)return reply({error:'comparison'},409);
 const {previous:actual,legacy}=await auditStaged(db,{sourceId:m.sourceId,keyCheck:m.keyCheck});
 if(actual.sha256!==m.sha256)return reply({error:'readback'},409);
 const loginVerified=await verified(db,current.client);
 if(m.op==='compare'){
  const changed=TABLES.filter(n=>m.hashes?.[n]!==actual.hashes[n]);
  return reply({ok:true,changed,sha256:actual.sha256});
 }
 if(m.op==='audit')return reply({ok:true,keyReady,loginVerified,sha256:actual.sha256,accounts:actual.counts.paper_accounts,receipts:actual.counts.paper_legacy_receipts});
 if(m.op!=='activate'||legacy||m.phase!=='retired'||!keyReady||!loginVerified)return reply({error:'not-ready'},409);
 // Only a signed acknowledgement of permanent source retirement can enable writes.
 const res=await db.prepare('UPDATE exchange_cutover SET confirmed_at=? WHERE id=1 AND confirmed_at=0 AND source_id=? AND key_check=? AND (SELECT sha256 FROM transfer_audit WHERE id=1)=?').bind(Date.now(),m.sourceId,m.keyCheck,m.sha256).run();
 if(res.meta?.changes!==1)return reply({error:'race'},409);
 return reply({ok:true,active:true,sha256:actual.sha256});
}
export async function handleTransfer(req,env){
 if(req.url!==target+actionPath||req.method!=='POST'||req.headers.has('origin')||req.headers.has('authorization')||req.headers.has('cookie'))return reply({error:'denied'},403);
 const sig=req.headers.get('x-hs-transfer-signature');
 if(!sig)return reply({error:'denied'},403);
 try{
  const raw=await readSmall(req,6000000);
  if(!await isSigned(raw,sig))return reply({error:'denied'},403);
  try{return await receive(JSON.parse(raw),env)}
  catch(e){return reply({error:e instanceof Invalid?e.message:'transfer-failed'},422)}
 }catch{return reply({error:'denied'},403)}
}

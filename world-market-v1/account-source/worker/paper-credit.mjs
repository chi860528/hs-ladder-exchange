// Broker-issued free practice credits. Never linked to Twitch rewards, deposits or payout.
const PAPER_CREDIT_LIMIT=100000;
const PAPER_CREDIT_BALANCE_CAP=100000000000000;
const creditUuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const creditReason=x=>typeof x==='string'&&x.trim()===x&&x.length>=1&&x.length<=160&&!/[\u0000-\u001f\u007f]/.test(x);
const creditAccountFields='a.account_id,a.revision,a.balance_cents,a.created_at';
const creditLogin='(SELECT i.login FROM paper_identity i WHERE i.account_id=a.account_id) AS login';
const creditGrantFields='grant_id,amount_cents,reason,prior_balance_cents,resulting_balance_cents,prior_revision,resulting_revision,granted_at';
const creditTarget=k=>paperValidAccount(k)&&k!==BROKER_ACCOUNT_ID;

async function creditAccount(env,k,identity=false){
 const read=withLogin=>env.DB.prepare('SELECT '+creditAccountFields+(withLogin?','+creditLogin:'')+' FROM paper_accounts a WHERE a.account_id=?').bind(k).first();
 if(!identity)return read(false);
 try{return await read(true)}
 catch{
  // Local code can still verify a login from an exact Twitch UID. An
  // unresolved account is displayed but has no grant action.
  const row=await read(false);
  return row?{...row,login:null,identityUnavailable:true}:null;
 }
}
async function creditPage(env,after){
 const read=async withLogin=>{
  const r=await env.DB.prepare('SELECT '+creditAccountFields+(withLogin?','+creditLogin:'')+' FROM paper_accounts a WHERE a.account_id>? AND a.account_id<>? ORDER BY a.account_id LIMIT 101').bind(after,BROKER_ACCOUNT_ID).all();
  if(r?.success===false||!Array.isArray(r?.results))throw Error('missing account list');
  return r.results;
 };
 try{return {rows:await read(true),identityUnavailable:false}}
 catch{return {rows:await read(false),identityUnavailable:true}}
}
async function creditReceipt(env,k,id){
 return env.DB.prepare('SELECT '+creditGrantFields+' FROM paper_credit_grants WHERE account_id=? AND grant_id=?').bind(k,id).first();
}
async function creditHistory(env,k){
 const r=await env.DB.prepare('SELECT '+creditGrantFields+' FROM paper_credit_grants WHERE account_id=? ORDER BY resulting_revision DESC LIMIT 100').bind(k).all();
 if(r?.success===false||!Array.isArray(r?.results))throw Error('missing credit history');
 return r.results;
}
// A single snapshot proves either an exact receipt or that its prior revision
// is obsolete and cannot be redeemed. Never infer absence from a recent list.
async function creditLookup(env,k,id){
 const fields=creditGrantFields.split(',').map(name=>'g.'+name).join(',');
 const row=await env.DB.prepare('SELECT '+creditAccountFields+','+fields+
  ' FROM paper_accounts a LEFT JOIN paper_credit_grants g ON g.account_id=a.account_id AND g.grant_id=? WHERE a.account_id=?').bind(id,k).first();
 if(!row)throw paperIssue('找不到股東帳戶',404);
 const {account_id,revision,balance_cents,created_at,...grant}=row;
 return {account:{account_id,revision,balance_cents,created_at},checkedGrantId:id,grant:grant.grant_id===null?null:grant};
}
const creditMatches=(g,x)=>g&&g.grant_id===x.grantId&&g.amount_cents===x.amountPoints*100&&g.reason===x.reason&&g.prior_revision===x.revision;
async function paperCreditRoutes(req,env,path){
 if(!path.startsWith('/api/paper/credits'))return null;
 let stage='CREDIT_AUTH';
 try{
  const now=Date.now();
  if(path==='/api/paper/credits/history'&&req.method==='GET'){
   const k=await paperAuth(req,env,now);
   stage='CREDIT_ACCOUNT';
   if(!creditTarget(k)||!await creditAccount(env,k))throw paperIssue('請先開立免費模擬帳戶',404);
   stage='CREDIT_HISTORY';
   return paperReply({grants:await creditHistory(env,k)});
  }
  if(!path.startsWith('/api/paper/credits/broker'))throw paperIssue('無此操作',404);
  if(!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
  if(path==='/api/paper/credits/broker'&&req.method==='GET'){
   const pay=new URL(req.url).searchParams,after=pay.get('after')||'',account=pay.get('account'),id=pay.get('grantId');
   if(id!==null){
    if(!creditTarget(account)||!creditUuid(id))throw paperIssue('帳戶或發放識別碼不符');
    stage='CREDIT_RECEIPT';
    return paperReply(await creditLookup(env,account,id));
   }
   if(account!==null){
    if(!creditTarget(account))throw paperIssue('帳戶無法接受發放');
    stage='CREDIT_ACCOUNT';
    const row=await creditAccount(env,account,true);
    if(!row)throw paperIssue('找不到股東帳戶',404);
    if(pay.get('current')==='1')return paperReply({account:row,limitPoints:PAPER_CREDIT_LIMIT});
    stage='CREDIT_HISTORY';
    return paperReply({account:row,grants:await creditHistory(env,account),limitPoints:PAPER_CREDIT_LIMIT});
   }
   if(after&&!paperValidAccount(after))throw paperIssue('分頁資料異常');
   stage='CREDIT_LIST';
   const {rows,identityUnavailable}=await creditPage(env,after);
   return paperReply({accounts:rows.slice(0,100),next:rows.length>100?rows[99].account_id:null,identityUnavailable,limitPoints:PAPER_CREDIT_LIMIT});
  }
  if(path!=='/api/paper/credits/broker/grant'||req.method!=='POST')throw paperIssue('無此操作',404);
  if(req.headers.get('origin')!==new URL(req.url).origin)throw paperIssue('拒絕跨站操作',403);
  let x;try{x=await readLimited(req,1500)}catch{throw paperIssue('發放內容異常')}
  if(!creditTarget(x?.account)||!creditUuid(x.grantId)||!Number.isSafeInteger(x.amountPoints)||x.amountPoints<=0||x.amountPoints>PAPER_CREDIT_LIMIT||!creditReason(x.reason)||!paperSafe(x.revision))throw paperIssue('請確認股東帳戶、正整數額度、理由、識別碼及帳戶版本');
  const k=x.account,amount=x.amountPoints*100;
  stage='CREDIT_RECEIPT';
  const {account:row,grant:old}=await creditLookup(env,k,x.grantId);
  if(old){
   if(!creditMatches(old,x))throw paperIssue('發放識別碼已使用',409);
   return paperReply({ok:true,replayed:true,grant:old,account:row});
  }
  if(row.revision!==x.revision)throw paperIssue('帳戶已更新，請先查核原發放識別碼',409);
  const balance=row.balance_cents+amount,revision=row.revision+1,marker='credit:'+x.grantId;
  if(!paperSafe(row.balance_cents)||!paperSafe(balance,PAPER_CREDIT_BALANCE_CAP)||!paperSafe(revision))throw paperIssue('發放後超過餘額上限',409);
  // The account revision and globally unique grant ID are checked again in
  // the atomic write. No identity join and no ignored constraint violations.
  stage='CREDIT_WRITE';
  const result=await env.DB.batch([
   env.DB.prepare('UPDATE paper_accounts SET balance_cents=?,revision=?,last_order_id=? WHERE account_id=? AND revision=? AND balance_cents=? AND NOT EXISTS (SELECT 1 FROM paper_credit_grants WHERE grant_id=?)')
    .bind(balance,revision,marker,k,row.revision,row.balance_cents,x.grantId),
   env.DB.prepare('INSERT INTO paper_credit_grants(account_id,grant_id,amount_cents,reason,prior_balance_cents,resulting_balance_cents,prior_revision,resulting_revision,granted_at) SELECT account_id,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? AND balance_cents=? AND NOT EXISTS (SELECT 1 FROM paper_credit_grants WHERE grant_id=?)')
    .bind(x.grantId,amount,x.reason,row.balance_cents,balance,row.revision,revision,now,k,revision,marker,balance,x.grantId)
  ]);
  if(result.length!==2||result.some(r=>r?.success===false||r?.error))throw Error('unconfirmed batch');
  stage='CREDIT_VERIFY';
  const receipt=await creditReceipt(env,k,x.grantId);
  if(!creditMatches(receipt,x)){
   if(result[0]?.meta?.changes===0)throw paperIssue('帳戶或識別碼已更新，請先核對原發放',409);
   throw Error('unconfirmed receipt');
  }
  return paperReply({ok:true,replayed:result[0]?.meta?.changes!==1,grant:receipt,account:await creditAccount(env,k)});
 }catch(e){
  if(e.paperStatus)return paperReply({error:e.message},e.paperStatus);
  // Never expose bindings, raw SQL or personal data in diagnostics.
  return paperReply({error:'符文石服務暫時無法確認，請保留原發放識別碼',code:stage},503);
 }
}

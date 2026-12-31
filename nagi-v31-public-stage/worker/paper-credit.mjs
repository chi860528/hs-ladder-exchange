// Broker-issued free practice credits; never linked to Twitch rewards, deposits, or payout.
const PAPER_CREDIT_LIMIT=100000;
const PAPER_CREDIT_BALANCE_CAP=100000000000000;
const creditUuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const creditReason=x=>typeof x==='string'&&x.trim()===x&&x.length>=1&&x.length<=160&&!/[\u0000-\u001f\u007f]/.test(x);
const creditAccountFields='account_id,revision,balance_cents,created_at';
const creditGrantFields='grant_id,amount_cents,reason,prior_balance_cents,resulting_balance_cents,prior_revision,resulting_revision,granted_at';
async function creditAccount(env,k){return env.DB.prepare('SELECT '+creditAccountFields+' FROM paper_accounts WHERE account_id=?').bind(k).first()}
async function creditReceipt(env,k,id){return env.DB.prepare('SELECT '+creditGrantFields+' FROM paper_credit_grants WHERE account_id=? AND grant_id=?').bind(k,id).first()}
async function creditHistory(env,k){const r=await env.DB.prepare('SELECT '+creditGrantFields+' FROM paper_credit_grants WHERE account_id=? ORDER BY resulting_revision DESC LIMIT 100').bind(k).all();return r.results||[]}
async function paperCreditRoutes(req,env,path){
 if(!path.startsWith('/api/paper/credits'))return null;
 try{
 const now=Date.now();
 if(path==='/api/paper/credits/history'&&req.method==='GET'){
  const k=await paperAuth(req,env,now);
  if(!await creditAccount(env,k))throw paperIssue('請先開立免費模擬帳戶',404);
  return paperReply({grants:await creditHistory(env,k)});
 }
 if(!path.startsWith('/api/paper/credits/broker'))throw paperIssue('無此操作',404);
 if(!await keyMatches(req,env))throw paperIssue('unauthorized',401);
 if(path==='/api/paper/credits/broker'&&req.method==='GET'){
  const pay=new URL(req.url).searchParams,after=pay.get('after')||'',account=pay.get('account');
  if(account){if(!paperValidAccount(account))throw paperIssue('invalid account');const row=await creditAccount(env,account);if(!row)throw paperIssue('practice account not found',404);return paperReply({account:row,grants:await creditHistory(env,account),limitPoints:PAPER_CREDIT_LIMIT})}
  if(after&&!paperValidAccount(after))throw paperIssue('invalid cursor');
  const r=await env.DB.prepare('SELECT '+creditAccountFields+' FROM paper_accounts WHERE account_id>? ORDER BY account_id LIMIT 101').bind(after).all(),rows=r.results||[];
  return paperReply({accounts:rows.slice(0,100),next:rows.length>100?rows[99].account_id:null,limitPoints:PAPER_CREDIT_LIMIT});
 }
 if(path!=='/api/paper/credits/broker/grant'||req.method!=='POST')throw paperIssue('not found',404);
 let x;try{x=await readLimited(req,1500)}catch{throw paperIssue('invalid payload')}
 if(!paperValidAccount(x?.account)||!creditUuid(x.grantId)||!Number.isSafeInteger(x.amountPoints)||x.amountPoints<=0||x.amountPoints>PAPER_CREDIT_LIMIT||!creditReason(x.reason)||!paperSafe(x.revision))throw paperIssue('invalid grant: positive integer virtual points, reason, UUID and account revision required');
 const k=x.account,amount=x.amountPoints*100;
 let old=await creditReceipt(env,k,x.grantId);
 if(old){
  if(old.amount_cents!==amount||old.reason!==x.reason||old.prior_revision!==x.revision)throw paperIssue('grant ID already used',409);
  return paperReply({ok:true,replayed:true,grant:old,account:await creditAccount(env,k)});
 }
 const row=await creditAccount(env,k);if(!row)throw paperIssue('practice account not found',404);
 if(row.revision!==x.revision)throw paperIssue('account changed; refresh revision and confirm again',409);
 const balance=row.balance_cents+amount,revision=row.revision+1,marker='credit:'+x.grantId;
 if(!paperSafe(row.balance_cents)||!paperSafe(balance,PAPER_CREDIT_BALANCE_CAP)||!paperSafe(revision))throw paperIssue('credit exceeds balance cap',409);
 // A grant is one atomic D1 batch. CAS protects balance against concurrent orders, margin, or other grants.
 const result=await env.DB.batch([
  env.DB.prepare('UPDATE paper_accounts SET balance_cents=?,revision=?,last_order_id=? WHERE account_id=? AND revision=? AND balance_cents=? AND NOT EXISTS(SELECT 1 FROM paper_credit_grants WHERE grant_id=?)').bind(balance,revision,marker,k,row.revision,row.balance_cents,x.grantId),
  env.DB.prepare('INSERT INTO paper_credit_grants(account_id,grant_id,amount_cents,reason,prior_balance_cents,resulting_balance_cents,prior_revision,resulting_revision,granted_at) SELECT ?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? AND balance_cents=? ON CONFLICT DO NOTHING').bind(k,x.grantId,amount,x.reason,row.balance_cents,balance,row.revision,revision,now,k,revision,marker,balance)
 ]);
 old=await creditReceipt(env,k,x.grantId);
 if(!old||old.amount_cents!==amount||old.reason!==x.reason||old.prior_revision!==x.revision)throw paperIssue('account changed; refresh revision and confirm again',409);
 return paperReply({ok:true,replayed:result[0]?.meta?.changes!==1,grant:old,account:await creditAccount(env,k)});
 }catch(e){return paperReply({error:e.paperStatus?e.message:'practice credits temporarily unavailable'},e.paperStatus||503)}
}

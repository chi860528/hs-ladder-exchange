// Cash simulation sell-first, separate from margin and borrow. No actual money or reward credit.
const DAYTRADE_LIMIT=10000000; // per-symbol open notional max 100,000 simulation runestones
const DAYTRADE_QTY_LIMIT=100000;
const dtId=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
async function dtPolicy(env){const r=await env.DB.prepare('SELECT symbol,enabled,revision,updated_at FROM paper_daytrade_policy ORDER BY symbol').all();const found=new Map((r.results||[]).map(x=>[x.symbol,x]));return PAPER_CREDIT_SYMBOLS.map(symbol=>{const x=found.get(symbol);return x?{...x,enabled:!!x.enabled}:{symbol,enabled:false,revision:0,updated_at:0}})}
async function dtPositions(env,k){const r=await env.DB.prepare('SELECT symbol,day,quantity,collateral_cents,proceeds_cents FROM paper_daytrade_positions WHERE account_id=? AND quantity>0').bind(k).all();return r.results||[]}
async function daytradeHasOverdue(env,k,now){return !!await env.DB.prepare('SELECT 1 AS overdue FROM paper_daytrade_positions WHERE account_id=? AND quantity>0 AND day<? LIMIT 1').bind(k,paperDay(now)).first()}
async function daytradeAccountSummary(env,k,quotes,now){
 const positions=await dtPositions(env,k);
 const marks=positions.map(p=>{const q=quotes.find(x=>x.symbol===p.symbol)||{},liability=q.cents==null||!paperSafe(p.quantity*q.cents)?null:p.quantity*q.cents;return {...p,priceCents:q.cents??null,quoteAt:q.quoteAt??null,liabilityCents:liability,netCents:liability===null?null:p.collateral_cents+p.proceeds_cents-liability,unrealizedCents:liability===null?null:p.proceeds_cents-liability,overdue:p.day<paperDay(now)}});
 return {positions:marks,netCents:marks.every(x=>x.netCents!==null)?marks.reduce((sum,p)=>sum+p.netCents,0):null,unrealizedCents:marks.every(x=>x.unrealizedCents!==null)?marks.reduce((sum,p)=>sum+p.unrealizedCents,0):null,overdue:marks.some(x=>x.overdue)};
}
async function dtState(env,k,now){
 const account=await paperAccount(env,k);if(!account)throw paperIssue('請先開立免費模擬帳戶',404);
 const policies=await dtPolicy(env),snapshot={},quotes=await Promise.all(PAPER_CREDIT_SYMBOLS.map(async symbol=>{try{return await paperQuote(env,symbol,now,snapshot)}catch{return {symbol,cents:null,quoteAt:null}}}));
 const summary=await daytradeAccountSummary(env,k,quotes,now);
 const r=await env.DB.prepare('SELECT order_id,symbol,side,quantity,price_cents,quote_at,executed_at,opened_day,realized_cents,intraday_qty,revision FROM paper_daytrade_orders WHERE account_id=? ORDER BY revision DESC LIMIT 100').bind(k).all();
 const intraday=await env.DB.prepare('SELECT COALESCE(SUM(intraday_qty),0) AS quantity,COALESCE(SUM(CASE WHEN intraday_qty>0 THEN realized_cents ELSE 0 END),0) AS realized_cents FROM paper_daytrade_orders WHERE account_id=? AND opened_day=?').bind(k,paperDay(now)).first();
 return {policies,approved:(await pmApproval(env,k)).status==='approved',...summary,quotes,orders:r.results||[],balanceCents:account.balance_cents,revision:account.revision,intraday};
}
function dtInput(x){if(!PAPER_CREDIT_SYMBOLS.includes(x?.symbol)||!['sell_first','cover'].includes(x.side)||!Number.isSafeInteger(x.quantity)||x.quantity<=0||x.quantity>DAYTRADE_QTY_LIMIT)throw paperIssue('請輸入有效整數股數');return {symbol:x.symbol,side:x.side,quantity:x.quantity}}
const dtConfirm=(k,x)=>JSON.stringify({k,symbol:x.symbol,side:x.side,quantity:x.quantity,priceCents:x.priceCents,quoteAt:x.quoteAt,revision:x.revision,policyRevision:x.policyRevision,approvalRevision:x.side==='sell_first'?x.approvalRevision:null,openedDay:x.openedDay,expiresAt:x.expiresAt});
async function dtPlan(env,k,a,x,q,now){
 const day=paperDay(now),p=(await dtPositions(env,k)).find(v=>v.symbol===x.symbol)||{symbol:x.symbol,day,quantity:0,collateral_cents:0,proceeds_cents:0},pol=(await dtPolicy(env)).find(v=>v.symbol===x.symbol),amount=q.cents*x.quantity;
 if(!paperSafe(amount))throw paperIssue('數量超出範圍');
 if(x.side==='sell_first'){
  if(await orderbookHasOpen(env,k))throw paperIssue('請先撤銷現股掛單，再新增當沖部位',409);
  if(!pol?.enabled)throw paperIssue('券商尚未開放該商品先賣後買',409);
  const approval=await pmApproval(env,k);
  if(approval.status!=='approved')throw paperIssue('須先由券商核准個人信用戶，才能新增先賣後買部位',409);
  if(await daytradeHasOverdue(env,k,now))throw paperIssue('有逾期未沖銷部位，先處理原部位',409);
  if(typeof paperMarginBlocksRisk==='function'&&await paperMarginBlocksRisk(env,k,now))throw paperIssue('信用部位待處理，不能新增風險',409);
  if(p.quantity+x.quantity>DAYTRADE_QTY_LIMIT||p.proceeds_cents+amount>DAYTRADE_LIMIT||amount>a.balance_cents)throw paperIssue('超過當沖額度或 100% 自有擔保額不足',409);
  return {policyRevision:pol.revision,approvalRevision:approval.revision,openedDay:day,balanceCents:a.balance_cents-amount,position:{symbol:x.symbol,day,quantity:p.quantity+x.quantity,collateral_cents:p.collateral_cents+amount,proceeds_cents:p.proceeds_cents+amount},amountCents:amount,realizedCents:0,intradayQty:0};
 }
 if(p.quantity<x.quantity)throw paperIssue('先賣後買部位不足',409);
 const proportional=v=>x.quantity===p.quantity?v:Number(BigInt(v)*BigInt(x.quantity)/BigInt(p.quantity));
 const collateral=proportional(p.collateral_cents),proceeds=proportional(p.proceeds_cents),balance=a.balance_cents+collateral+proceeds-amount;
 if(!paperSafe(balance))throw paperIssue('回補所需額度不足：仍保留未沖銷責任，請聯絡券商',409);
 return {policyRevision:pol?.revision??0,openedDay:p.day,balanceCents:balance,position:{symbol:x.symbol,day:p.day,quantity:p.quantity-x.quantity,collateral_cents:p.collateral_cents-collateral,proceeds_cents:p.proceeds_cents-proceeds},amountCents:amount,realizedCents:proceeds-amount,intradayQty:p.day===day?x.quantity:0};
}
async function dtReceipt(env,k,id){return env.DB.prepare('SELECT * FROM paper_daytrade_orders WHERE account_id=? AND order_id=?').bind(k,id).first()}
const dtMatch=(r,x)=>r.symbol===x.symbol&&r.side===x.side&&r.quantity===x.quantity&&r.price_cents===x.priceCents&&r.quote_at===x.quoteAt&&r.revision===x.revision+1&&r.opened_day===x.openedDay;
async function daytradeRoutes(req,env,path){
 if(!path.startsWith('/api/paper/daytrade'))return null;
 try{
 const now=Date.now();
 if(path.startsWith('/api/paper/daytrade/broker')){
  if(!await keyMatches(req,env))throw paperIssue('unauthorized',401);
  if(path==='/api/paper/daytrade/broker'&&req.method==='GET'){
   const r=await env.DB.prepare('SELECT account_id,symbol,day,quantity,collateral_cents,proceeds_cents FROM paper_daytrade_positions WHERE quantity>0 ORDER BY day,account_id LIMIT 500').all();
   return paperReply({policies:await dtPolicy(env),positions:r.results||[],today:paperDay(now)});
  }
  if(path==='/api/paper/daytrade/broker/policy'&&req.method==='POST'){
   if(req.headers.get('origin')!==new URL(req.url).origin)throw paperIssue('拒絕跨站操作',403);
   let x;try{x=await readLimited(req,500)}catch{throw paperIssue('invalid payload')}
   if(!PAPER_CREDIT_SYMBOLS.includes(x?.symbol)||typeof x.enabled!=='boolean'||!paperSafe(x.revision))throw paperIssue('invalid policy');
   await env.DB.prepare('INSERT OR IGNORE INTO paper_daytrade_policy(symbol) VALUES(?)').bind(x.symbol).run();
   const r=await env.DB.prepare('UPDATE paper_daytrade_policy SET enabled=?,revision=revision+1,updated_at=? WHERE symbol=? AND revision=?').bind(x.enabled?1:0,now,x.symbol,x.revision).run();
   if(r.meta?.changes!==1)throw paperIssue('policy changed',409);
   return paperReply({policies:await dtPolicy(env)});
  }
  throw paperIssue('not found',404);
 }
 if(req.method==='POST'&&req.headers.get('origin')!==new URL(req.url).origin)throw paperIssue('拒絕跨站操作',403);
 const k=await paperAuth(req,env,now);
 if(path==='/api/paper/daytrade/account'&&req.method==='GET')return paperReply(await dtState(env,k,now));
 if(req.method!=='POST'||!['/api/paper/daytrade/preview','/api/paper/daytrade/order'].includes(path))throw paperIssue('無此操作',404);
 let x;try{x=await readLimited(req,1300)}catch{throw paperIssue('訂單格式有誤')}
 const input=dtInput(x),a=await paperAccount(env,k);if(!a)throw paperIssue('請先開立免費模擬帳戶',404);
 if(path.endsWith('/preview')){
  const q=await paperQuote(env,x.symbol,now),p=await dtPlan(env,k,a,input,q,now);
  const preview={...input,priceCents:q.cents,quoteAt:q.quoteAt,revision:a.revision,...p,expiresAt:Math.min(now+30000,paperQuoteExpiry(env,q),Date.parse(paperDay(now)+'T00:00:00+08:00')+86400000)};
  return paperReply({...preview,confirmToken:paperB64(await paperSign(env,'daytrade-confirm',dtConfirm(k,preview)))});
 }
 if(!dtId(x.orderId)||!paperSafe(x.revision)||!paperSafe(x.priceCents)||!paperSafe(x.policyRevision)||!Number.isSafeInteger(x.quoteAt))throw paperIssue('訂單確認格式有誤');
 let old=await dtReceipt(env,k,x.orderId);
 if(old){if(!dtMatch(old,x))throw paperIssue('訂單識別碼已使用',409);return paperReply({ok:true,replayed:true,order:old,account:await dtState(env,k,now)})}
 if(!Number.isSafeInteger(x.expiresAt)||x.expiresAt<=now||x.expiresAt>now+30000||x.confirmToken!==paperB64(await paperSign(env,'daytrade-confirm',dtConfirm(k,x))))throw paperIssue('確認已過期或不符',409);
 if(a.revision!==x.revision)throw paperIssue('帳戶變動，請重新報價',409);
 const q=await paperQuote(env,x.symbol,now);if(q.cents!==x.priceCents||q.quoteAt!==x.quoteAt)throw paperIssue('行情已更新，請重新報價',409);
 const plan=await dtPlan(env,k,a,input,q,now),p=plan.position,rev=a.revision+1,marker='daytrade:'+x.orderId,realized=a.realized_cents+plan.realizedCents;
 if(plan.openedDay!==x.openedDay||plan.policyRevision!==x.policyRevision||(input.side==='sell_first'&&plan.approvalRevision!==x.approvalRevision)||!paperSafe(rev)||!Number.isSafeInteger(realized)||Math.abs(realized)>100000000000000)throw paperIssue('交易條件改變，請重新報價',409);
 const update=await env.DB.batch([
  env.DB.prepare("UPDATE paper_accounts SET revision=?,balance_cents=?,realized_cents=?,last_order_id=? WHERE account_id=? AND revision=? AND balance_cents=? AND NOT EXISTS(SELECT 1 FROM paper_daytrade_orders WHERE order_id=?) AND (?='cover' OR (EXISTS(SELECT 1 FROM paper_daytrade_policy WHERE symbol=? AND enabled=1 AND revision=?) AND EXISTS(SELECT 1 FROM paper_credit_approval WHERE account_id=? AND status='approved' AND revision=?)))").bind(rev,plan.balanceCents,realized,marker,k,a.revision,a.balance_cents,x.orderId,x.side,x.symbol,x.policyRevision,k,plan.approvalRevision??0),
  env.DB.prepare('INSERT INTO paper_daytrade_positions(account_id,symbol,day,quantity,collateral_cents,proceeds_cents) SELECT ?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? AND NOT EXISTS(SELECT 1 FROM paper_daytrade_orders WHERE order_id=?) ON CONFLICT(account_id,symbol) DO UPDATE SET day=excluded.day,quantity=excluded.quantity,collateral_cents=excluded.collateral_cents,proceeds_cents=excluded.proceeds_cents').bind(k,p.symbol,p.day,p.quantity,p.collateral_cents,p.proceeds_cents,k,rev,marker,x.orderId),
  env.DB.prepare('INSERT INTO paper_daytrade_orders(account_id,order_id,symbol,side,quantity,price_cents,quote_at,executed_at,opened_day,realized_cents,intraday_qty,revision) SELECT ?,?,?,?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? ON CONFLICT DO NOTHING').bind(k,x.orderId,x.symbol,x.side,x.quantity,q.cents,q.quoteAt,now,plan.openedDay,plan.realizedCents,plan.intradayQty,rev,k,rev,marker)
 ]);
 old=await dtReceipt(env,k,x.orderId);
 if(!old||!dtMatch(old,x))throw paperIssue('交易條件改變，請重新報價',409);
 return paperReply({ok:true,replayed:update[0]?.meta?.changes!==1,order:old,account:await dtState(env,k,now)});
 }catch(e){return paperReply({error:e.paperStatus?e.message:'現股當沖暫不可用'},e.paperStatus||503)}
}

// Primary allocations and treasury operations use the one active trading ledger.
const ISSUER_LOGIN='linheng0310';
const ISSUER_IPO_CENTS = marketRules.ipo
const ISSUE_MAX_SHARES=100000;
const ISSUE_VERIFY_MAX_AGE=24*3600000;
const issueUuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const issueRows=async env=>(await env.DB.prepare('SELECT * FROM exchange_issuance ORDER BY issued_at,symbol').all()).results||[];
async function issueIdentity(env,now){
 const rows=(await env.DB.prepare('SELECT account_id,login,verified_at FROM paper_identity WHERE lower(login)=? LIMIT 2').bind(ISSUER_LOGIN).all()).results||[];
 if(rows.length!==1||rows[0].login.toLowerCase()!==ISSUER_LOGIN||!paperValidAccount(rows[0].account_id)||!Number.isSafeInteger(rows[0].verified_at)||rows[0].verified_at>now||now-rows[0].verified_at>ISSUE_VERIFY_MAX_AGE)return null;
 const identity=rows[0];
 if(identity.account_id===BROKER_ACCOUNT_ID||(env.BROKER_OWNER&&env.BROKER_OWNER!==identity.account_id))return null;
 const personal=await paperAccount(env,identity.account_id);
 if(!personal)return null;
 // The real Twitch subject signs for the institution but never owns its funds.
 const wallet=await paperAccount(env,BROKER_ACCOUNT_ID);
 const a=wallet??{account_id:BROKER_ACCOUNT_ID,revision:0,balance_cents:0,positions:{},realized_cents:0,unopened:true};
 return {a:{...a,operator:identity.account_id},identity};
}
const issueRecord=r=>({symbol:r.symbol,issueId:r.issue_id,accountId:r.account_id,quantity:r.quantity,ipoPriceCents:r.ipo_price_cents,costCents:r.cost_cents,referencePriceCents:r.reference_price_cents,referenceAt:r.reference_at,issuedAt:r.issued_at,resultingRevision:r.resulting_revision,issuerLogin:r.issuer_login});
// Keep the issuer tool's private reference contract. A trial basis is
// timestamped by the confirmed pending snapshot, not by an invented tick.
async function issuerReference(env,symbol,now,snapshot={}){
 const {quote,trial,observedAt}=await obMarket(env,symbol,now,snapshot);
 return trial?{priceCents:trial.priceCents,at:observedAt,source:'ipo',trialSeason:trial.season}
             :{priceCents:quote.cents,at:quote.quoteAt};
}
// Counters use the sum of immutable receipts. A broker's own resting spot
// asks are inventory until a trade executes. Short-sale orders are excluded.
const capMax=100000000;
const capFail=(msg='帳務剛有變動，請更新後再預覽',status=409)=>{throw paperIssue(msg,status)};
const capRows=async (env,sql,...args)=>{
 const s=env.DB.prepare(sql);return (await (args.length?s.bind(...args):s).all()).results||[];
};
const capReceipt=r=>({action:r.action,issueId:r.event_id,symbol:r.symbol,requested:r.requested,quantity:r.quantity,priceCents:r.price_cents,costCents:r.cost_cents,at:r.created_at});
const capIpo=r=>({action:'ipo',issueId:r.issue_id,symbol:r.symbol,requested:r.quantity,quantity:r.quantity,priceCents:r.ipo_price_cents,costCents:r.cost_cents,at:r.issued_at});
const capSell=r=>({orderId:r.order_id,symbol:r.symbol,quantity:r.quantity,remaining:r.remaining,priceCents:r.price_cents,at:r.created_at});
// Each aggregate is taken in ONE SQLite statement. A fill can never be read
// before the matching position or vice versa. Only the aggregated projection
// leaves D1. A cover order removes the position from the available short row
// until canceled or filled. Include the open remainder and its proceeds once.
// Margin and sell-first transactions settle independently in cash. Neither
// these synthetic lots nor the unused loan pool deliver peer-to-peer shares.
// The product list is data. Keep user values out of the SQL text.
const capitalAuditSQL=withMargin=>`WITH
 symbols(symbol) AS (SELECT value FROM json_each(?)),
 owned AS (
  SELECT p.key symbol,SUM(json_extract(p.value,'$.quantity')) longHoldings,
   SUM(json_extract(p.value,'$.quantity') IS NOT
    (SELECT COALESCE(SUM(json_extract(l.value,'$.quantity')),0) FROM json_each(p.value,'$.lots') l)) invalid
  FROM paper_accounts a JOIN json_each(a.positions_json) p GROUP BY p.key
 ),
 resting AS (
  SELECT o.account_id,o.symbol,o.remaining,h.intent,h.held_cents,o.side,o.reserved_cash,o.price_cents,
   (SELECT COALESCE(SUM(json_extract(l.value,'$.quantity')),0) FROM json_each(o.reserved_lots) l) escrow
  FROM exchange_orders o LEFT JOIN exchange_short_orders h USING(order_id) WHERE o.status='open'
 ),
 book AS (
  SELECT symbol,SUM(escrow) sellReserved,
   SUM(CASE WHEN intent='cover' THEN remaining ELSE 0 END) coverReserved,
   SUM(CASE WHEN intent='short' THEN remaining ELSE 0 END) pendingShort,
   SUM(CASE WHEN intent='short' THEN reserved_cash ELSE 0 END) pendingShortCollateralCents,
   SUM(CASE WHEN intent='short' AND reserved_cash<>remaining*price_cents THEN 1
    WHEN intent='cover' AND reserved_cash<>MAX(0,remaining*price_cents-2*held_cents) THEN 1 ELSE 0 END)+
   SUM(escrow<>(CASE WHEN side='sell' AND intent IS NULL THEN remaining ELSE 0 END)) invalid
  FROM resting GROUP BY symbol
 ),
 tape AS (
  SELECT t.symbol,t.buy_account,t.sell_account,t.quantity,t.quantity*t.price_cents amount,
   s.intent sellIntent,b.intent buyIntent,c.realized_cents pnl,
   (i.issued_at IS NULL OR t.at<i.issued_at) early
  FROM exchange_trades t
  LEFT JOIN exchange_issuance i ON i.symbol=t.symbol
  LEFT JOIN exchange_short_orders s ON s.order_id=t.sell_order
  LEFT JOIN exchange_short_orders b ON b.order_id=t.buy_order
  LEFT JOIN exchange_cover_results c ON c.trade_id=t.id
 ),
 turnover AS (
  SELECT symbol,COUNT(*) tradeCount,SUM(quantity) tradeVolume,
   SUM(CASE WHEN sellIntent='short' THEN quantity ELSE 0 END) shortSold,
   SUM(CASE WHEN buyIntent='cover' THEN quantity ELSE 0 END) covered,
   SUM(CASE WHEN early THEN quantity ELSE 0 END) preIssueVolume,
   SUM(CASE WHEN early AND sellIntent='short' THEN quantity ELSE 0 END) preIssueShortSold,
   SUM((buyIntent IS 'cover')<>(pnl IS NOT NULL)) invalid
  FROM tape GROUP BY symbol
 ),
 -- Cover basis = cash paid plus realized P&L. Compare both units and
 -- locked proceeds per account so opposite mistakes cannot net to zero.
 obligations(symbol,account_id,qty,cents,unitsDue,centsDue) AS (
  SELECT symbol,account_id,quantity,proceeds_cents,0,0 FROM exchange_short_positions
  UNION ALL SELECT symbol,account_id,remaining,held_cents,0,0 FROM resting WHERE intent='cover'
  UNION ALL SELECT symbol,sell_account,0,0,quantity,amount FROM tape WHERE sellIntent='short'
  UNION ALL SELECT symbol,buy_account,0,0,-quantity,-amount-pnl FROM tape WHERE buyIntent='cover'
 ),
 debt AS (
  SELECT symbol,SUM(qty) shortDebt,SUM(cents) shortProceedsCents,SUM(qty<>unitsDue OR cents<>centsDue) invalid
  FROM (SELECT symbol,account_id,SUM(qty) qty,SUM(cents) cents,SUM(unitsDue) unitsDue,SUM(centsDue) centsDue
   FROM obligations GROUP BY symbol,account_id) GROUP BY symbol
 ),
 -- borrow_sell moves the same loan from borrowed to borrowShort.
 synthetic(symbol,account_id,kind,qty,unitsDue) AS (
  SELECT json_extract(l.value,'$.symbol'),m.account_id,json_extract(l.value,'$.kind'),json_extract(l.value,'$.quantity'),0
  FROM paper_margin_state m JOIN json_each(m.state_json,'$.lots') l
  UNION ALL SELECT symbol,account_id,'daytradeShort',quantity,0 FROM paper_daytrade_positions
  UNION ALL SELECT symbol,account_id,'daytradeShort',0,CASE side WHEN 'sell_first' THEN quantity ELSE -quantity END FROM paper_daytrade_orders
  UNION ALL SELECT symbol,account_id,CASE
    WHEN action IN ('finance_buy','finance_sell') THEN 'financed'
    WHEN action IN ('margin_short','margin_cover') THEN 'marginShort'
    WHEN action IN ('borrow','borrow_return') THEN 'borrowed'
    ELSE 'borrowShort' END,0,CASE WHEN action IN ('finance_buy','margin_short','borrow','borrow_sell') THEN quantity ELSE -quantity END
   FROM paper_margin_orders WHERE action NOT IN ('credit_topup','sbl_topup')
  UNION ALL SELECT symbol,account_id,'borrowed',0,-quantity FROM paper_margin_orders WHERE action='borrow_sell'
 ),
 credit AS (
  SELECT symbol,
   SUM(CASE WHEN kind='financed' THEN qty ELSE 0 END) financed,
   SUM(CASE WHEN kind='marginShort' THEN qty ELSE 0 END) marginShort,
   SUM(CASE WHEN kind='borrowed' THEN qty ELSE 0 END) borrowed,
   SUM(CASE WHEN kind='borrowShort' THEN qty ELSE 0 END) borrowShort,
   SUM(CASE WHEN kind='daytradeShort' THEN qty ELSE 0 END) daytradeShort,
   SUM(qty<>unitsDue) invalid
  FROM (SELECT symbol,account_id,kind,SUM(qty) qty,SUM(unitsDue) unitsDue
   FROM synthetic GROUP BY symbol,account_id,kind) GROUP BY symbol
 )
 SELECT symbols.symbol,i.issue_id,
  ${withMargin?'COALESCE((SELECT SUM(delta_cents) FROM exchange_short_margin_events j WHERE j.symbol=symbols.symbol),0) shortCollateralCents,':''}
  COALESCE(longHoldings,0) longHoldings,COALESCE(sellReserved,0) sellReserved,
  COALESCE(shortDebt,0) shortDebt,COALESCE(coverReserved,0) coverReserved,COALESCE(pendingShort,0) pendingShort,
  COALESCE(pendingShortCollateralCents,0) pendingShortCollateralCents,
  COALESCE(shortProceedsCents,0) shortProceedsCents,COALESCE(tradeVolume,0) tradeVolume,COALESCE(tradeCount,0) tradeCount,
  COALESCE(shortSold,0) shortSold,COALESCE(covered,0) covered,
  COALESCE(preIssueVolume,0) preIssueVolume,COALESCE(preIssueShortSold,0) preIssueShortSold,
  COALESCE(financed,0) financed,COALESCE(marginShort,0) marginShort,
  COALESCE(borrowed,0) borrowed,COALESCE(borrowShort,0) borrowShort,COALESCE(daytradeShort,0) daytradeShort,
  COALESCE(owned.invalid,0)+COALESCE(book.invalid,0)+COALESCE(turnover.invalid,0)+COALESCE(debt.invalid,0)+COALESCE(credit.invalid,0) invalid
 FROM symbols LEFT JOIN exchange_issuance i USING(symbol) LEFT JOIN owned USING(symbol)
 LEFT JOIN book USING(symbol) LEFT JOIN turnover USING(symbol) LEFT JOIN debt USING(symbol) LEFT JOIN credit USING(symbol)`;
async function capitalReconcile(env,records,bySymbol){
 const sql=capitalAuditSQL(env.BOOK_MARGIN==='active');
 const rows=await capRows(env,sql,JSON.stringify(PAPER_SYMBOLS));
 if(rows.length!==PAPER_SYMBOLS.length)capFail();
 for(const {symbol,issue_id,invalid,...r} of rows){
  // An IPO may have arrived between loading the receipt list and the first
  // issuer revision read, including when there was no former issuer.
  if(issue_id!==(records.find(v=>v.symbol===symbol)?.issue_id??null))capFail();
  const c=bySymbol[symbol];
  if(!c||!paperSafe(invalid)||!Object.values(r).every(n=>Number.isSafeInteger(n)&&n>=0))capFail('股本對帳資料異常');
  const netShares=r.longHoldings+r.sellReserved+c.treasury-r.shortDebt;
  const difference=netShares-c.issued,shortDifference=r.shortSold-r.covered-r.shortDebt;
  if(![netShares,difference,shortDifference].every(Number.isSafeInteger))capFail('股本對帳超出範圍');
  const shortCollateralCents=r.shortCollateralCents??(obMarginReady(env)?r.shortProceedsCents:0);
  Object.assign(c,r,{netShares,difference,shortDifference,shortCollateralCents,reconciled:!invalid&&!difference&&!shortDifference&&shortCollateralCents===r.shortProceedsCents});
 }
}
const publicCapitalFields=['issued','treasury','outstanding','circulating'];
async function capitalMark(env,symbol,c,now,snapshot){
 let reference=null;
 try{reference=await issuerReference(env,symbol,now,snapshot)}catch{}
 c.asOf=now;
 c.listingStatus=!reference?'unavailable':reference.trialSeason?'trial':'listed';
 return reference;
}
async function publicCapital(env,now){
 const {bySymbol}=await capitalSnapshot(env,null,false,false),snapshot={};
 const products=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{
  const c=bySymbol[symbol];
  await capitalMark(env,symbol,c,now,snapshot);
  return {symbol,...Object.fromEntries(publicCapitalFields.map(k=>[k,c[k]])),listingStatus:c.listingStatus,asOf:now};
 }));
 return {version:marketRules.capitalSchema,asOf:now,products};
}
async function capitalSnapshot(env,found,detail=false,audit=detail){
 const records=await issueRows(env);
 const owner=found?.identity.account_id??env.BROKER_OWNER??records[0]?.account_id;
 if(records.some(r=>r.account_id!==owner))capFail('發行人與原始發行收據不符，請核對帳戶');
 const a=found?.a??(owner?await paperAccount(env,BROKER_ACCOUNT_ID):null);
 if(records.length&&(!a||a.unopened))capFail('券商分帳尚未完成，請稍後再試',503);
 if(owner&&!a)capFail('找不到原始發行人帳戶');
 const totals=await capRows(env,`SELECT symbol,account_id,
 SUM(CASE WHEN action='increase' THEN quantity ELSE 0 END) AS increased,
 SUM(CASE action WHEN 'buyback' THEN quantity WHEN 'release' THEN -quantity ELSE 0 END) AS treasury,
 SUM(CASE action WHEN 'buyback' THEN cost_cents WHEN 'release' THEN -cost_cents ELSE 0 END) AS treasuryCostCents
 FROM exchange_capital_events GROUP BY symbol,account_id`);
 if(totals.some(t=>t.account_id!==BROKER_ACCOUNT_ID||!records.some(r=>r.symbol===t.symbol)))capFail('股本收據與發行人不符');
 const open=a?await obOpenOrders(env,BROKER_ACCOUNT_ID):[];
 const sellOrders=open.filter(r=>obIntent(r)==='sell'&&!isMakerOrder(r)).map(capSell);
 const automatic=open.filter(isMakerOrder);
 const bySymbol={};
 for(const symbol of PAPER_SYMBOLS){
  const row=records.find(v=>v.symbol===symbol);
  const {increased=0,treasury=0,treasuryCostCents=0}=totals.find(v=>v.symbol===symbol)||{};
  const issued=(row?.quantity??0)+increased;
  const outstanding=issued-treasury;
  const reserved=open.reduce((n,o)=>n+(o.symbol===symbol&&obIntent(o)==='sell'?o.remaining:0),0);
  const available=a?.positions[symbol]?.quantity||0,inventory=available+reserved;
  if(!paperSafe(issued,capMax)||!paperSafe(increased)||!paperSafe(treasury,issued)||!paperSafe(treasuryCostCents)||(!treasury&&treasuryCostCents)||!paperSafe(inventory))capFail('股本數量或庫藏成本異常');
  bySymbol[symbol]={issued,increased,treasury,treasuryCostCents,outstanding,circulating:Math.max(0,outstanding-inventory),inventory,available,reserved,untracked:Math.max(0,inventory-outstanding)};
 }
 if(audit)await capitalReconcile(env,records,bySymbol);
 const events=detail?[...records.map(capIpo),...(await capRows(env,'SELECT * FROM exchange_capital_events ORDER BY resulting_revision DESC LIMIT 60')).map(capReceipt)].sort((a,b)=>b.at-a.at).slice(0,60):[];
 // If any trade or capital operation crossed the above reads, discard the mixed view.
 if(a&&((await env.DB.prepare('SELECT revision FROM paper_accounts WHERE account_id=?').bind(BROKER_ACCOUNT_ID).first())?.revision??-1)!==(a.unopened?-1:a.revision))capFail();
 return {records,bySymbol,sellOrders,events,automatic};
}
async function capitalView(env,found,now){
 const {records,bySymbol,sellOrders,events,automatic}=await capitalSnapshot(env,found,true);
 const initial=records.map(issueRecord),snapshot={},a=found?.a;
 const products=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{
  const reference=await capitalMark(env,symbol,bySymbol[symbol],now,snapshot);
  return {symbol,ipoPriceCents:ISSUER_IPO_CENTS[symbol],reference,issued:initial.find(r=>r.symbol===symbol)||null,capital:bySymbol[symbol]};
 }));
 const issuer=a?{login:ISSUER_LOGIN,accountId:a.account_id,revision:a.revision,balanceCents:a.balance_cents,verifiedAt:found.identity.verified_at,
  holdings:PAPER_SYMBOLS.map(symbol=>({symbol,quantity:a.positions[symbol]?.quantity||0,costCents:a.positions[symbol]?.costCents||0}))}:null;
 return {brokerSeparated:true,issuer,products,records:initial,maxQuantity:ISSUE_MAX_SHARES,capitalVersion:2,events,sellOrders,maker:makerView(env,automatic,products,now)};
}
// An identity/revision failure aborts D1's entire write batch, including
// every counterparty, using the same atomic guard as the transfer service.
function capGuard(env,c){
 const {a,identity,x}=c;
 return env.DB.prepare(`SELECT CASE WHEN
  (SELECT COUNT(*) FROM paper_identity WHERE lower(login)=?)=1 AND
  EXISTS(SELECT 1 FROM paper_identity i JOIN paper_accounts p ON p.account_id=i.account_id
  WHERE i.account_id=? AND lower(i.login)=? AND i.verified_at=?) AND
  COALESCE((SELECT revision FROM paper_accounts WHERE account_id=?),-1)=? AND
  NOT EXISTS(SELECT 1 FROM exchange_issuance WHERE account_id<>?)
  THEN 1 ELSE abs(-9223372036854775808) END AS issuer_current`).bind(ISSUER_LOGIN,identity.account_id,ISSUER_LOGIN,identity.verified_at,BROKER_ACCOUNT_ID,a.unopened?-1:x.revision,identity.account_id);
}
function capEventStatement(env,c,filled,cost,now,marker){
 const {a,x,q}=c;
 return env.DB.prepare(`INSERT INTO exchange_capital_events(event_id,symbol,account_id,action,requested,quantity,price_cents,cost_cents,reference_price_cents,reference_at,created_at,prior_revision,resulting_revision)
 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=?`)
 .bind(x.issueId,x.symbol,a.account_id,x.action,x.quantity,filled,x.priceCents,cost,q?.priceCents??0,q?.at??0,now,a.revision,a.revision+1,a.account_id,a.revision+1,marker);
}
function capitalValidate(x){
 if(!x||!PAPER_SYMBOLS.includes(x.symbol)||!issueUuid(x.issueId)||x.confirmed!==true||
  !['ipo','increase','release','sell','buyback','cancel'].includes(x.action)||!paperSafe(x.revision)||
  !paperSafe(x.quantity,ISSUE_MAX_SHARES)||x.quantity<1||!paperSafe(x.priceCents,100000000)||
  (['release','cancel'].includes(x.action)?x.priceCents!==0:x.priceCents===0)||
  (['ipo','increase'].includes(x.action)&&x.priceCents!==ISSUER_IPO_CENTS[x.symbol]))capFail('請確認商品、操作、股數、價格及交易版本',400);
}
function capOrderReceipt(o,action){
 const cancel=action==='cancel',quantity=cancel?o.remaining:o.quantity;
 return {symbol:o.symbol,action,issueId:o.order_id,quantity,requested:quantity,remaining:o.remaining,priceCents:cancel?0:o.price_cents,costCents:cancel?0:o.quantity*o.price_cents,at:cancel?o.updated_at:o.created_at};
}
async function capPrior(env,a,x){
 const id=x.issueId,k=a.account_id;
 const event=await env.DB.prepare('SELECT * FROM exchange_capital_events WHERE event_id=?').bind(id).first();
 const issue=await env.DB.prepare('SELECT * FROM exchange_issuance WHERE issue_id=?').bind(id).first();
 const order=await obOrder(env,id);
 let record;
 if(event&&event.account_id===k)record=capReceipt(event);
 else if(issue&&issue.account_id===a.operator)record=capIpo(issue);
 else if(order&&order.account_id===k&&order.symbol===x.symbol&&obIntent(order)==='sell'){
  if(x.action==='cancel'&&order.status==='open'&&order.remaining===x.quantity)return null;
  if(x.action==='sell'||(x.action==='cancel'&&order.status==='canceled'))record=capOrderReceipt(order,x.action);
 }
 if(!issue&&!event&&!order)return null;
 if(!record||record.symbol!==x.symbol||record.action!==x.action||record.priceCents!==x.priceCents||record.requested!==x.quantity)capFail('收據編號已使用，或委託內容已變動');
 return {ok:true,replayed:true,record,...(issue?{legacy:issueRecord(issue)}:{})};
}
async function capMove(env,c,now,capital){
 const {x,a,q}=c,k=a.account_id,rev=a.revision+1,marker='issuer:'+crypto.randomUUID();
 const cost=x.action==='release'?obFraction(capital.treasuryCostCents,x.quantity,capital.treasury):x.quantity*x.priceCents;
 const old=a.positions[x.symbol]||obEmpty();
 const next=obLotsPosition(obMerge(old.lots,[{day:paperDay(now),source:'issuance',quantity:x.quantity,costCents:cost}]));
 if(!paperSafe(rev)||!paperSafe(cost)||!paperSafe(next.quantity,capMax)||!paperSafe(next.costCents))capFail('發行超出可用範圍');
 const positions={...a.positions,[x.symbol]:next};
 const write=env.DB.prepare(`UPDATE paper_accounts SET positions_json=?,revision=revision+1,last_order_id=?
 WHERE account_id=? AND revision=? AND NOT EXISTS(SELECT 1 FROM exchange_orders WHERE order_id=?)
 AND NOT EXISTS(SELECT 1 FROM exchange_issuance WHERE issue_id=?)
 AND NOT EXISTS(SELECT 1 FROM exchange_capital_events WHERE event_id=?)`)
 .bind(JSON.stringify(positions),marker,k,a.revision,x.issueId,x.issueId,x.issueId);
 const receipt=x.action==='ipo'?env.DB.prepare(`INSERT INTO exchange_issuance(symbol,issue_id,account_id,quantity,ipo_price_cents,cost_cents,reference_price_cents,reference_at,issued_at,resulting_revision,issuer_login)
 SELECT ?,?,?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=?`)
 .bind(x.symbol,x.issueId,a.operator,x.quantity,x.priceCents,cost,q.priceCents,q.at,now,rev,ISSUER_LOGIN,k,rev,marker):capEventStatement(env,c,x.quantity,cost,now,marker);
 const init=a.unopened?[env.DB.prepare("INSERT INTO paper_accounts(account_id,revision,balance_cents,positions_json,realized_cents,created_at) VALUES(?,0,0,'{}',0,?)").bind(k,now)]:[];
 const batch=await env.DB.batch([capGuard(env,c),...init,write,receipt]);
 if(batch.at(-2)?.meta?.changes!==1||batch.at(-1)?.meta?.changes!==1)capFail();
 const saved=await capPrior(env,a,x);
 if(!saved)capFail('收據待核對，請先重新整理');
 return {...saved,replayed:false};
}
async function capitalExecute(env,found,x,now){
 capitalValidate(x);
 if(!found)capFail('請先以西陵珩帳戶登入正式交易站並開戶，授權有效期為 24 小時');
 const {a}=found,k=a.account_id;
 if(k!==BROKER_ACCOUNT_ID||!a.operator||a.operator===k)capFail('無法核實券商帳戶',403);
 const prior=await capPrior(env,a,x);
 if(prior)return prior;
 if(a.revision!==x.revision)capFail();
 const {bySymbol}=await capitalSnapshot(env,found);
 const capital=bySymbol[x.symbol],n=x.quantity;
 if(x.action==='ipo'&&capital.issued)capFail('已經完成首次發行，請改用增資發行');
 if(!capital.issued&&['increase','release','buyback'].includes(x.action))capFail('請先完成首次發行');
 if(['ipo','increase'].includes(x.action)&&n+capital.issued>capMax)capFail('累計發行不得超過一億股');
 if(x.action==='release'&&n>capital.treasury)capFail('可釋出庫藏股不足');
 if(x.action==='buyback'&&n>capital.circulating)capFail('回購數量超過流通股數');
 if(x.action==='sell'&&n>capital.available)capFail('券商可售庫存不足');
 const q=['release','cancel'].includes(x.action)?null:await issuerReference(env,x.symbol,now);
 if(q&&(!paperSafe(q.priceCents)||!q.priceCents||!paperSafe(q.at)||!q.at||q.at>now))capFail('報價時間或價格無效，請更新');
 const c={...found,x,q};
 if(['ipo','increase','release'].includes(x.action))return capMove(env,c,now,capital);
 let ack;
 if(x.action==='cancel'){
  const o=await obOrder(env,x.issueId);
  if(!o||o.account_id!==k||o.symbol!==x.symbol||obIntent(o)!=='sell'||o.status!=='open'||o.remaining!==n)capFail('賣單已變動，請重新整理');
  ack=await obCancel(env,k,x.issueId,now,c);
 }else{
  const {minPriceCents,maxPriceCents}=marketRules.priceBand(q.priceCents);
  if(x.priceCents<minPriceCents||x.priceCents>maxPriceCents)capFail('委託限價須在參考價上下 5% 內');
  ack=await obSubmit(env,k,{symbol:x.symbol,quantity:n,priceCents:x.priceCents,side:x.action==='sell'?'sell':'buy',orderId:x.issueId,...(q.trialSeason?{trialSeason:q.trialSeason}:{})},now,c);
 }
 const saved=await capPrior(env,a,x);
 if(!saved)capFail('委託簿已更新，請重新核對成交紀錄');
 return {...saved,replayed:ack.replayed,order:ack.order};
}
async function issuerRoutes(req,env,path){
 const legacy=path==='/api/exchange/issuer';
 if(!legacy&&path!=='/api/exchange/capital')return null;
 try{
  if(!legacy&&req.method==='GET'){
   const response=paperReply(await publicCapital(env,Date.now()));
   response.headers.set('access-control-allow-origin','https://hs-global-indices.chi860528.workers.dev');
   return response;
  }
  if(!await keyMatches(req,env))capFail('需要券商管理授權',401);
  const now=Date.now(),found=await issueIdentity(env,now);
  if(req.method==='GET')return paperReply(await capitalView(env,found,now));
  if(req.method!=='POST')capFail('無此操作',405);
  if(req.headers.get('origin')!==new URL(req.url).origin)capFail('拒絕跨站操作',403);
  let x;try{x=await readLimited(req,1200)}catch{capFail('發行資料有誤',400)}
  if(legacy&&x?.action!==undefined)capFail('請使用新版庫存管理',400);
  if(legacy)x={...x,action:'ipo',revision:found?.a.revision??0};
  const result=await capitalExecute(env,found,x,now);
  if(legacy)return paperReply({ok:true,replayed:result.replayed,record:result.legacy});
  const {legacy:ignore,...out}=result;
  return paperReply(out);
 }catch(e){return paperReply({error:e.paperStatus?e.message:'帳務資料已變更或服務忙碌，請更新庫存後核對收據'},e.paperStatus||409)}
}

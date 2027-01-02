// Spot order book. Every fill has two funded accounts, including the dedicated broker wallet.
const OB_MAX_QTY=100000,OB_MAX_NOTIONAL=1000000000,OB_MAX_MATCH=20,OB_MAX_OPEN=20;
const obId=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const obEmpty=()=>({quantity:0,costCents:0,lots:[]});
const obLotsPosition=lots=>({quantity:lots.reduce((s,l)=>s+l.quantity,0),costCents:lots.reduce((s,l)=>s+l.costCents,0),lots});
function obTake(lots,quantity){
 const taken=[],remaining=[];let n=quantity;
 for(const p of lots){const q=Math.min(n,p.quantity),cost=q===p.quantity?p.costCents:Number(BigInt(p.costCents)*BigInt(q)/BigInt(p.quantity));if(q>0)taken.push({...p,quantity:q,costCents:cost});if(q<p.quantity)remaining.push({...p,quantity:p.quantity-q,costCents:p.costCents-cost});n-=q}
 if(n!==0)throw paperIssue('可用持股不足',409);return {taken,remaining};
}
function obMerge(lots,other){
 const map=new Map();
 for(const l of [...lots,...other]){
  // Old untagged lots retain their original accounting. Issued shares must
  // stay distinct from real purchases even after a sale is canceled.
  const issued=l.source==='issuance',key=l.day+(issued?':issuance':'');
  const p=map.get(key)||{day:l.day,quantity:0,costCents:0,...(issued?{source:'issuance'}:{})};
  p.quantity+=l.quantity;p.costCents+=l.costCents;
  if(!paperSafe(p.quantity,100000000)||!paperSafe(p.costCents))throw paperIssue('持倉超出範圍',409);
  map.set(key,p);
 }
 return [...map.values()].sort((a,b)=>a.day.localeCompare(b.day));
}
// The public book has just two price queues. Private intent is stored
// separately so legacy orders, long lots and old receipts stay unchanged.
const obSelect="SELECT o.*,h.intent,h.held_cents FROM exchange_orders o LEFT JOIN exchange_short_orders h ON h.order_id=o.order_id ";
const obIntent=o=>o.intent??o.side;
const obQueue=side=>side==='short'?'sell':side==='cover'?'buy':side;
const obFraction=(total,n,qty)=>Number(BigInt(total)*BigInt(n)/BigInt(qty));
// A filled short locks two independent amounts of identical size: the
// seller's own cash and the sale proceeds. On the active D1 the collateral
// is also journaled per fill. Offline accounts start empty under this rule.
const obMarginReady=env=>env.BOOK_MARGIN!=='pending';
const obMarginLow=()=>Object.assign(paperIssue('開空須按實際成交金額繳足 100% 保證金，可用符文石不足，整筆委託未送出',409),{bookCode:'SHORT_MARGIN_LOW'});
const obMarginPaused=()=>Object.assign(paperIssue('開空保證金核對中，請稍後再試',409),{bookCode:'SHORT_MARGIN_PENDING'});
const obCoverCash=(amount,basis)=>Math.max(0,amount-2*basis);
const obShortBlank=symbol=>({symbol,collateralCents:0,pendingCollateralCents:0,quantity:0,proceedsCents:0,availableQuantity:0,availableProceedsCents:0,reservedQuantity:0,pendingShortQuantity:0});
async function obShorts(env,k,rows,quotes){
 const p=new Map(PAPER_SYMBOLS.map(s=>[s,obShortBlank(s)]));
 const saved=(await env.DB.prepare("SELECT symbol,quantity,proceeds_cents FROM exchange_short_positions WHERE account_id=? AND quantity>0").bind(k).all()).results||[];
 for(const r of saved){
  const v=p.get(r.symbol);
  v.quantity=v.availableQuantity=r.quantity;
  v.proceedsCents=v.availableProceedsCents=r.proceeds_cents;
 }
 for(const o of rows){
  if(!o.intent)continue;
  obLotState(o);
  const v=p.get(o.symbol);
  if(o.intent==='short'){v.pendingShortQuantity+=o.remaining;v.pendingCollateralCents+=o.reserved_cash;}
  else {v.reservedQuantity+=o.remaining;v.quantity+=o.remaining;v.proceedsCents+=o.held_cents}
 }
 if(env.BOOK_MARGIN==='active'){
  const journal=(await env.DB.prepare('SELECT symbol,SUM(delta_cents) AS locked FROM exchange_short_margin_events WHERE account_id=? GROUP BY symbol').bind(k).all()).results||[];
  for(const r of journal)p.get(r.symbol).collateralCents=r.locked;
  for(const v of p.values())if(v.collateralCents!==v.proceedsCents)throw paperIssue('保證金與部位核對中，請重新整理帳務',409);
 }else if(obMarginReady(env))for(const v of p.values())v.collateralCents=v.proceedsCents;
 return [...p.values()].filter(v=>v.quantity||v.pendingShortQuantity).map(v=>{
  const q=quotes.find(q=>q.symbol===v.symbol);
  const liabilityCents=!v.quantity?0:q?.cents==null?null:v.quantity*q.cents;
  return {...v,liabilityCents,unrealizedCents:liabilityCents===null?null:v.proceedsCents-liabilityCents};
 });
}
function obLotState(o){
 const lots=JSON.parse(o.reserved_lots);
 if(!Array.isArray(lots)||lots.some(l=>!/^\d{4}-\d{2}-\d{2}$/.test(l.day)||!paperSafe(l.quantity)||l.quantity<=0||!paperSafe(l.costCents)))throw Error('bad escrow');
 if(o.intent){
  const cover=o.intent==='cover';
  if(!['short','cover'].includes(o.intent)||o.side!==obQueue(o.intent)||lots.length||!paperSafe(o.held_cents)||
    (!cover&&o.held_cents!==0)||(o.status==='open'&&cover&&o.held_cents<o.remaining)||
    o.reserved_cash!==(o.status!=='open'?0:cover?obCoverCash(o.remaining*o.price_cents,o.held_cents):o.remaining*o.price_cents))throw Error('bad short escrow');
 }else if(o.side==='buy'?(lots.length!==0||o.reserved_cash!==o.remaining*o.price_cents&&o.status==='open'):(o.reserved_cash!==0||o.status==='open'&&obLotsPosition(lots).quantity!==o.remaining))throw Error('bad escrow totals');
 return lots;
}
async function obOrder(env,id){return env.DB.prepare(obSelect+'WHERE o.order_id=?').bind(id).first()}
async function obOpenOrders(env,k){
 return (await env.DB.prepare(obSelect+"WHERE o.account_id=? AND o.status='open' ORDER BY o.created_seq").bind(k).all()).results||[];
}
// All position, intent and realized-result writes are fenced by the same
// book and account compare-and-swap as the original order and cash ledger.
function obAdjustShort(env,k,symbol,quantity,proceeds,revision,marker){
 if(quantity<0)return env.DB.prepare("UPDATE exchange_short_positions SET quantity=quantity-?, proceeds_cents=proceeds_cents-? WHERE account_id=? AND symbol=? AND EXISTS(SELECT 1 FROM exchange_state WHERE id=1 AND revision=? AND marker=?)").bind(-quantity,-proceeds,k,symbol,revision,marker);
 return env.DB.prepare("INSERT INTO exchange_short_positions(account_id,symbol,quantity,proceeds_cents) SELECT ?,?,?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=? ON CONFLICT(account_id,symbol) DO UPDATE SET quantity=quantity+excluded.quantity,proceeds_cents=proceeds_cents+excluded.proceeds_cents").bind(k,symbol,quantity,proceeds,revision,marker);
}
function obIntentWrite(env,o,rev,marker){
 return env.DB.prepare("INSERT INTO exchange_short_orders(order_id,intent,held_cents) SELECT ?,?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=? ON CONFLICT(order_id) DO UPDATE SET held_cents=excluded.held_cents").bind(o.order_id,o.intent,o.held_cents,rev,marker);
}
async function obState(env){const s=await env.DB.prepare('SELECT revision,marker FROM exchange_state WHERE id=1').first();if(!s||!paperSafe(s.revision))throw Error('bad book');return s}
async function orderbookHasOpen(env,k){return !!await env.DB.prepare("SELECT 1 AS has_open FROM exchange_orders WHERE account_id=? AND status='open' LIMIT 1").bind(k).first()}
async function orderbookAccountSummary(env,k,quotes,now){
 const rows=await obOpenOrders(env,k),shorts=await obShorts(env,k,rows,quotes);
 const shortNet=shorts.some(p=>p.unrealizedCents===null)?null:shorts.reduce((v,p)=>v+p.unrealizedCents,0);
 let reservedCashCents=0,marketCents=0,costCents=0;const shares={};
 for(const o of rows){if(o.intent==='short')continue;if(o.side==='buy'){reservedCashCents+=o.reserved_cash;continue}const p=obLotsPosition(obLotState(o)),q=quotes.find(x=>x.symbol===o.symbol);const s=shares[o.symbol]||{symbol:o.symbol,quantity:0,costCents:0,marketCents:0};const issued=p.lots.reduce((n,l)=>l.source==='issuance'?n+l.quantity:n,0);if(issued)s.issuanceQuantity=(s.issuanceQuantity||0)+issued;s.quantity+=p.quantity;s.costCents+=p.costCents;s.marketCents=q?.cents==null||s.marketCents===null?null:s.marketCents+p.quantity*q.cents;shares[o.symbol]=s;costCents+=p.costCents;marketCents=marketCents===null||q?.cents==null?null:marketCents+p.quantity*q.cents;}
 const shortCollateralCents=shorts.reduce((v,p)=>v+p.collateralCents,0);
 const pendingShortCollateralCents=shorts.reduce((v,p)=>v+p.pendingCollateralCents,0);
 return {openCount:rows.length,shortMarginPct:obMarginReady(env)?100:null,shortCollateralCents,pendingShortCollateralCents,reservedCashCents,reservedShares:Object.values(shares),reservedShareMarketCents:marketCents,reservedShareCostCents:costCents,shorts,netCents:marketCents===null||shortNet===null?null:reservedCashCents+shortCollateralCents+pendingShortCollateralCents+marketCents+shortNet,unrealizedCents:marketCents===null||shortNet===null?null:marketCents-costCents+shortNet}
}
const obPublicOrder=o=>({orderId:o.order_id,symbol:o.symbol,side:obIntent(o),quantity:o.quantity,remaining:o.remaining,filled:o.quantity-o.remaining,priceCents:o.price_cents,status:o.status,reservedCashCents:o.reserved_cash,reservedShares:obIntent(o)==='sell'&&o.status==='open'?o.remaining:0,createdAt:o.created_at,updatedAt:o.updated_at});
async function obOwnView(env,k,now){
 const a=await paperAccount(env,k);if(!a)throw paperIssue('請先開立免費模擬帳戶',404);
 const rows=(await env.DB.prepare(obSelect+"WHERE o.account_id=? ORDER BY CASE o.status WHEN 'open' THEN 0 ELSE 1 END, created_seq DESC LIMIT 100").bind(k).all()).results||[];
 const snapshot={};const q=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{try{return await paperQuote(env,symbol,now,snapshot)}catch{return {symbol,cents:null,quoteAt:null}}}));
 const fills=(await env.DB.prepare(
  "SELECT t.*,b.intent AS buy_intent,s.intent AS sell_intent,c.realized_cents AS cover_pnl FROM exchange_trades t "+
  "LEFT JOIN exchange_short_orders b ON b.order_id=t.buy_order LEFT JOIN exchange_short_orders s ON s.order_id=t.sell_order "+
  "LEFT JOIN exchange_cover_results c ON c.trade_id=t.id WHERE t.buy_account=? OR t.sell_account=? ORDER BY t.seq DESC,t.match_no DESC LIMIT 100"
 ).bind(k,k).all()).results||[];
 const result={orders:rows.map(obPublicOrder),fills:fills.map(t=>{
  const buy=t.buy_account===k,side=buy?t.buy_intent??'buy':t.sell_intent??'sell';
  return {symbol:t.symbol,priceCents:t.price_cents,quantity:t.quantity,at:t.at,side,orderId:buy?t.buy_order:t.sell_order,
    realizedCents:side==='cover'?t.cover_pnl:side==='sell'?t.seller_realized_cents:null};
 }),...await orderbookAccountSummary(env,k,q,now),balanceCents:a.balance_cents,revision:a.revision,asOf:now};
 const latest=await env.DB.prepare('SELECT revision FROM paper_accounts WHERE account_id=?').bind(k).first();if(!latest||latest.revision!==a.revision)throw paperIssue('帳戶正在變動，請重新更新委託',409);return result;
}
// Only spot limit orders and explicit, one-time issuer allocations may use
// this window. Never manufacture a price tick, collateral mark or cash fill.
async function obPendingTrial(env,symbol,now,snapshot){
 if(now<PAPER_OPEN||!PAPER_SYMBOLS.includes(symbol))return null;
 // Missing native quotes pause these two books, including issuer allocations.
 if(paperNativeEnabled(env)&&(symbol==='NAGI'||symbol==='NAGIR'))return null;
 const season=paperSeasonFloor(now);
 const fresh=t=>paperValidTime(t,now,720000)&&paperSeasonFloor(t)===season;
 let observedAt;
 if(PAPER_NEW_SYMBOLS.includes(symbol)){
  const s=await snapshot.products,p=s?.products?.[symbol];
  // A pending product keeps the collection clock even when another
  // product in this response has a newer minute quote.
  observedAt=paperLadderAt(s,p,now,marketRules.ttl.normal);
  if(observedAt===null||p?.symbol!==symbol||p.asOf!==observedAt||p.phase!=='pre-ipo'||
     p.status!=='pending'||p.listing!==null||p.price!==null||p.at!==null||p.quoteSeason!=null)return null;
  if(symbol==='TW10'){
   if(p.size!==10||p.candidateSeason!==season||p.selectionWaiting!==true||p.coverage!==0||
      !Number.isSafeInteger(p.candidateCount)||p.candidateCount<0||p.candidateCount>=10)return null;
  }else if(p.lookup!==(symbol==='JS5'?'js5':'Shaxy')||!p.regions||Array.isArray(p.regions)||
           typeof p.regions!=='object'||Object.keys(p.regions).length)return null;
 }else{
  // A fresh, stale or malformed observation from *this* season must never
  // be repaired with the IPO price. Last season's close is not a live price.
  if(symbol!=='NAGI2'){
   if(!snapshot.market)return null;
   const row=await snapshot.market;
   if(row){
    const f=JSON.parse(row.payload);
    if(!Number.isSafeInteger(f?.season)||f.season<1||f.season>=season)return null;
   }
  }
  snapshot.summary??=readGlobalSummary(env);
  const s=await snapshot.summary,l=s?.linked;
  observedAt=paperLadderAt(s,null,now,marketRules.ttl.normal);
  if(observedAt===null||s.storage!=='connected'||s.collector!=='recent'||!Array.isArray(s.members)||
     !['AP','EU','NA'].some(region=>{
      const obs=s.regionObservations?.[region];
      return obs?.season===season&&obs.status==='observed'&&fresh(obs.at)&&obs.at<=observedAt&&
        Number.isSafeInteger(obs.rows)&&obs.rows>=0;
     }))return null;
  const members=s.members.filter(m=>m?.id==='H037'&&m.lookup==='Nagitololz');
  if(members.length!==1||members[0].status!=='pending-season'||
     Object.values(members[0].ranks||{}).some(r=>r?.season>=season&&r.rank!=null))return null;
  if(symbol==='NAGI2'&&(!['NAGIL','NAGI2'].includes(l?.symbol)||l.phase!=='pre-ipo'||l.listing!==null||
     l.ipoPrice!==54.08||l.quoteSeason!=null||!['stale','pending','pending-season'].includes(l.status)))return null;
 }
 const priceCents=ISSUER_IPO_CENTS[symbol];
 return {observedAt,trial:{source:'ipo',season,priceCents,
  ...marketRules.priceBand(priceCents)}};
}
// Request-scoped snapshot only. Submitting a preview always rechecks the phase.
async function obMarket(env,symbol,now,snapshot={}){
 try{return {quote:await paperQuote(env,symbol,now,snapshot)}}catch(e){
  if(e.paperStatus!==409||now<PAPER_OPEN)throw e;
  let pending=null;
  try{pending=await obPendingTrial(env,symbol,now,snapshot)}catch{}
  if(!pending)throw e;
  return pending;
 }
}
// The peer book has no deliverable stock-loan pool before listing. Only
// permit synthetic short exposure after a verified ladder quotation AND a
// recorded IPO. Pre-issue orders stay in their owners' history for cancellation,
// never masquerade as executable stock, even after the issue is completed.
async function obShortStart(env,symbol,now,listed){
 if(!listed||!obMarginReady(env))return null;
 const row=await env.DB.prepare('SELECT issued_at FROM exchange_issuance WHERE symbol=? AND quantity>0').bind(symbol).first();
 return paperSafe(row?.issued_at)&&row.issued_at>0&&row.issued_at<=now?row.issued_at:null;
}
function obGuardShort(order,start){
 if(order.intent==='short'&&(start==null||!paperSafe(order.created_at)||order.created_at<start))
  throw Object.assign(paperIssue('尚未發行或未正式上市，無可用券源。試撮僅能現股買賣、回補或撤單',409),{bookCode:'SHORT_UNAVAILABLE'});
}
async function obBook(env,symbol,now){
 const trades=(await env.DB.prepare('SELECT price_cents AS priceCents,quantity,at FROM exchange_trades WHERE symbol=? ORDER BY seq DESC,match_no DESC LIMIT 30').bind(symbol).all()).results||[];
 const day=paperDay(now),start=Date.parse(day+'T00:00:00+08:00');
 const totals=await env.DB.prepare('SELECT COALESCE(SUM(quantity),0) AS volume,COUNT(*) AS count FROM exchange_trades WHERE symbol=? AND at>=? AND at<=?').bind(symbol,start,now).first();
 const daily=totals&&Number.isSafeInteger(totals.volume)&&totals.volume>=0&&Number.isSafeInteger(totals.count)&&totals.count>=0?{day,volume:totals.volume,count:totals.count}:null;
 let reference=null,trial=null;
 try{
  const snapshot={},session=await obMarket(env,symbol,now,snapshot);
  if(session.trial)trial=session.trial;
  else{
   const q=session.quote;
   reference={priceCents:q.cents,at:q.quoteAt};
   if(symbol==='NAGI'||symbol==='NAGIR'){
    const f=paperNativeEnabled(env)?await snapshot.nativeMarket:JSON.parse((await snapshot.market).payload);
    const v=f[symbol==='NAGI'?'long':'inverse'];
    if(Number.isFinite(v?.rankContribution))reference.rankContribution=v.rankContribution;
    if(Number.isFinite(v?.crowdContribution))reference.crowdContribution=v.crowdContribution;
   }
  }
 }catch{}
 const shortStart=await obShortStart(env,symbol,now,!!reference);
 // Apply the same band and short-sale eligibility before aggregating levels.
 const bounds=trial?' AND price_cents BETWEEN ? AND ?':'';
 const args=trial?[trial.minPriceCents,trial.maxPriceCents]:[];
 const live=makerEligibility(env,reference?.priceCents,now,trial);
 const sides=await Promise.all(['buy','sell'].map(async side=>(await env.DB.prepare(
  "SELECT price_cents AS priceCents,SUM(remaining) AS quantity,COUNT(*) AS orders FROM exchange_orders o WHERE symbol=? AND side=? AND status='open'"+bounds+live.sql+
  " AND (o.created_at>=? OR NOT EXISTS (SELECT 1 FROM exchange_short_orders h WHERE h.order_id=o.order_id AND h.intent='short'))"+
  " GROUP BY price_cents ORDER BY price_cents "+(side==='buy'?'DESC':'ASC')+" LIMIT 5"
 ).bind(symbol,side,...args,...live.bind,shortStart).all()).results||[]));
 return {symbol,shortAllowed:shortStart!==null,bids:sides[0],asks:sides[1],trades,daily,reference,...(trial?{trial}:{}),lastTrade:trades[0]||null,asOf:now};
}
async function obEligible(env,k,intent){const a=await paperAccount(env,k);if(!a)throw paperIssue('請先開立免費模擬帳戶',404);
 if(intent==='short'||intent==='cover')return a;
 const m=await env.DB.prepare('SELECT state_json FROM paper_margin_state WHERE account_id=?').bind(k).first();
 if(m&&pmState(m.state_json).lots.length||await env.DB.prepare('SELECT 1 AS active FROM paper_daytrade_positions WHERE account_id=? AND quantity>0 LIMIT 1').bind(k).first())throw paperIssue('信用或當沖未結清，請先處理既有部位',409);
 return a;
}
const obApplyAccount=(a)=>({...a,positions:structuredClone(a.positions),originalRevision:a.revision});
function obChecks(accounts){for(const a of accounts.values()){
 if(!paperSafe(a.balance_cents)||!paperSafe(a.originalRevision+1)||!Number.isSafeInteger(a.realized_cents)||Math.abs(a.realized_cents)>100000000000000)throw paperIssue('帳戶超出安全範圍',409);
 for(const p of Object.values(a.positions))if(!paperSafe(p.quantity,100000000)||!paperSafe(p.costCents))throw paperIssue('持倉超出安全範圍',409);
}}
function obAccountStatements(env,accounts,revision,marker){return [...accounts.values()].map(a=>env.DB.prepare('UPDATE paper_accounts SET balance_cents=?,positions_json=?,realized_cents=?,revision=revision+1,last_order_id=? WHERE account_id=? AND revision=? AND EXISTS(SELECT 1 FROM exchange_state WHERE id=1 AND revision=? AND marker=?)').bind(a.balance_cents,JSON.stringify(a.positions),a.realized_cents,marker,a.account_id,a.originalRevision,revision,marker))}
function obCas(env,s,accounts,marker,orderId,existing=false){
 const tests=[...accounts.values()].map(()=> 'EXISTS(SELECT 1 FROM paper_accounts WHERE account_id=? AND revision=?)').join(' AND '),args=[s.revision+1,marker,s.revision,orderId,...(existing?[]:[orderId,orderId]),...[...accounts.values()].flatMap(a=>[a.account_id,a.originalRevision])];
 return env.DB.prepare("UPDATE exchange_state SET revision=?,marker=? WHERE id=1 AND revision=? AND "+(existing?"EXISTS(SELECT 1 FROM exchange_orders WHERE order_id=? AND status='open')":"NOT EXISTS(SELECT 1 FROM exchange_orders WHERE order_id=? UNION ALL SELECT 1 FROM exchange_capital_events WHERE event_id=? UNION ALL SELECT 1 FROM exchange_issuance WHERE issue_id=?)")+" AND "+tests).bind(...args)
}
function obUpdateOrder(env,o,rev,marker){return env.DB.prepare('UPDATE exchange_orders SET remaining=?,status=?,reserved_cash=?,reserved_lots=?,updated_at=? WHERE order_id=? AND EXISTS(SELECT 1 FROM exchange_state WHERE id=1 AND revision=? AND marker=?)').bind(o.remaining,o.status,o.reserved_cash,o.reserved_lots,o.updated_at,o.order_id,rev,marker)}
function obNewOrder(env,o,rev,marker){return env.DB.prepare('INSERT INTO exchange_orders(order_id,account_id,symbol,side,quantity,remaining,price_cents,status,reserved_cash,reserved_lots,created_at,created_seq,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=?').bind(o.order_id,o.account_id,o.symbol,o.side,o.quantity,o.remaining,o.price_cents,o.status,o.reserved_cash,o.reserved_lots,o.created_at,o.created_seq,o.updated_at,rev,marker)}
function obApplyFill(buy,sell,buyer,seller,n,price,now,shortStart){
 obGuardShort(sell,shortStart);
 const amount=n*price,day=paperDay(now);
 let coverPnl=null,realized=0,intradayQty=0,intradayRealized=0;
 if(buy.intent==='cover'){
  // If the cover limit is near twice the original average, flooring both
  // locks may underfund a partial fill by one cent. Allocate the smallest
  // whole-cent basis that also funds this slice. The last fill takes all dust.
  const basis=Math.max(obFraction(buy.held_cents,n,buy.remaining),
   Math.ceil((n*buy.price_cents-buy.reserved_cash)/2));
  buy.held_cents-=basis;
  const left=obCoverCash((buy.remaining-n)*buy.price_cents,buy.held_cents);
  coverPnl=basis-amount;
  const release=buy.reserved_cash-left+basis+coverPnl;
  if(!paperSafe(release))throw Error('cover reserve mismatch');
  buyer.balance_cents+=release;buyer.realized_cents+=coverPnl;buy.reserved_cash=left;
 }else{
  const old=buyer.positions[buy.symbol]||obEmpty();
  buyer.balance_cents+=n*(buy.price_cents-price);
  if(!buy.toTreasury)buyer.positions[buy.symbol]=obLotsPosition(obMerge(old.lots,[{day,quantity:n,costCents:amount,...(buyer.account_id===BROKER_ACCOUNT_ID?{source:'issuance'}:{})}]));
  buy.reserved_cash-=n*buy.price_cents;
 }
 if(sell.intent==='short'){
  // Sell limits are minima. A better opposing bid requires more collateral.
  // Resolve the entire sweep in memory, then commit all participants or none.
  const held=n*sell.price_cents,extra=amount-held;
  if(!paperSafe(extra)||sell.reserved_cash<held)throw Error('short reserve mismatch');
  if(seller.balance_cents<extra)throw obMarginLow();
  seller.balance_cents-=extra;sell.reserved_cash-=held;
 }else{
  const saleLots=obLotState(sell);
  if(saleLots.some(l=>(l.source==='issuance')!==(seller.account_id===BROKER_ACCOUNT_ID)))throw paperIssue('券商分帳待核對',503);
  const escrow=obTake(saleLots,n),cost=obLotsPosition(escrow.taken).costCents;
  realized=amount-cost;
  seller.balance_cents+=amount;seller.realized_cents+=realized;
  sell.reserved_lots=JSON.stringify(escrow.remaining);
  const today=obLotsPosition(escrow.taken.filter(l=>l.day===day&&l.source!=='issuance'));
  intradayQty=today.quantity;intradayRealized=today.quantity*price-today.costCents;
 }
 buy.remaining-=n;sell.remaining-=n;
 for(const o of [buy,sell]){o.status=o.remaining?'open':'filled';o.updated_at=now}
 return {realized,coverPnl,intradayQty,intradayRealized};
}
async function obReserve(env,me,x,o,rev,marker,extra,shortStart){
 if(x.side==='short'||x.side==='cover'){
  o.intent=x.side;o.held_cents=0;obGuardShort(o,shortStart);
  const rows=await obOpenOrders(env,me.account_id);
  const s=(await obShorts(env,me.account_id,rows,[])).find(v=>v.symbol===x.symbol)??obShortBlank(x.symbol);
  if(x.side==='short'){
   if(x.quantity+s.quantity+s.pendingShortQuantity>OB_MAX_QTY)throw paperIssue('每檔空單與未成交開空單合計最多 100,000 股',409);
   const required=x.quantity*x.priceCents;
   if(me.balance_cents<required)throw obMarginLow();
   me.balance_cents-=required;o.reserved_cash=required;
   return;
  }
  if(x.quantity>s.availableQuantity)throw paperIssue('可回補空單不足，請確認部位及待成交回補單',409);
  o.held_cents=obFraction(s.availableProceedsCents,x.quantity,s.availableQuantity);
  extra.push(obAdjustShort(env,me.account_id,x.symbol,-x.quantity,-o.held_cents,rev,marker));
 }else if(x.side==='sell'){
  const p=me.positions[x.symbol]||obEmpty(),r=obTake(p.lots,x.quantity);
  me.positions[x.symbol]=obLotsPosition(r.remaining);o.reserved_lots=JSON.stringify(r.taken);
  return;
 }
 const cash=x.side==='cover'?obCoverCash(x.quantity*x.priceCents,o.held_cents):x.quantity*x.priceCents;
 if(me.balance_cents<cash)throw paperIssue(x.side==='cover'?'可用符文石不足以支付回補差額':'可用符文石不足',409);
 me.balance_cents-=cash;o.reserved_cash=cash;
}
// Both order entry and automatic repricing settle through this journal.
function obFillStatements(env,orders,trades,rev,marker,now){
 const extra=[];
 for(const o of orders)if(o.intent){
  obLotState(o);extra.push(obIntentWrite(env,o,rev,marker));
 }
 for(const t of trades){
  // Journal only against the winning revision/marker. The ledger guard
  // verifies escrow after any combination of openings and covers.
  if(env.BOOK_MARGIN==='active'){
   const log=(o,delta)=>env.DB.prepare('INSERT INTO exchange_short_margin_events(trade_id,intent,account_id,symbol,delta_cents,created_at) SELECT ?,?,?,?,?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=?')
    .bind(t.id,o.intent,o.account_id,t.sym,delta,now,rev,marker);
   if(t.sell.intent==='short')extra.push(log(t.sell,t.n*t.p));
   if(t.coverPnl!==null)extra.push(log(t.buy,-(t.n*t.p+t.coverPnl)));
  }
  if(t.sell.intent==='short')extra.push(obAdjustShort(env,t.sell.account_id,t.sym,t.n,t.n*t.p,rev,marker));
  if(t.coverPnl!==null)extra.push(env.DB.prepare('INSERT INTO exchange_cover_results(trade_id,realized_cents) SELECT ?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=?').bind(t.id,t.coverPnl,rev,marker));
 }
 if(env.BOOK_MARGIN==='active')for(const symbol of new Set(trades.filter(t=>t.sell.intent==='short'||t.coverPnl!==null).map(t=>t.sym))){
  extra.push(env.DB.prepare(`SELECT CASE WHEN NOT EXISTS(
    SELECT account_id FROM (
     SELECT account_id,delta_cents AS n FROM exchange_short_margin_events WHERE symbol=?
     UNION ALL SELECT account_id,-proceeds_cents FROM exchange_short_positions WHERE symbol=?
     UNION ALL SELECT o.account_id,-h.held_cents FROM exchange_orders o JOIN exchange_short_orders h USING(order_id)
      WHERE o.symbol=? AND o.status='open' AND h.intent='cover'
    ) GROUP BY account_id HAVING SUM(n)<>0
   ) THEN 1 ELSE abs(-9223372036854775808) END AS collateral_ok`).bind(symbol,symbol,symbol));
 }
 return [...trades.map((t,i)=>env.DB.prepare('INSERT INTO exchange_trades(id,symbol,price_cents,quantity,at,seq,match_no,buy_order,sell_order,buy_account,sell_account,seller_realized_cents,intraday_qty,intraday_realized_cents) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=?').bind(t.id,t.sym,t.p,t.n,t.at,rev,i,t.buy.order_id,t.sell.order_id,t.buy.account_id,t.sell.account_id,t.realized,t.intradayQty,t.intradayRealized,rev,marker)),...extra];
}
async function obSubmit(env,k,x,now,capital=null){
 if((k===BROKER_ACCOUNT_ID)!==!!capital||capital&&(!['sell','buyback'].includes(capital.x.action)||capital.a.account_id!==k))throw paperIssue('券商與個人交易不可混用',403);
 if(!obId(x?.orderId)||!PAPER_SYMBOLS.includes(x.symbol)||!['buy','sell','short','cover'].includes(x.side)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>OB_MAX_QTY||!Number.isSafeInteger(x.priceCents)||x.priceCents<1||x.priceCents>100000000||!paperSafe(x.quantity*x.priceCents,OB_MAX_NOTIONAL))throw paperIssue('委託資料有誤');
 let old=await obOrder(env,x.orderId);if(old){if(old.account_id!==k||old.symbol!==x.symbol||obIntent(old)!==x.side||old.quantity!==x.quantity||old.price_cents!==x.priceCents)throw paperIssue('委託編號已使用',409);return {ok:true,replayed:true,order:obPublicOrder(old)}}
 if(x.side==='short'||x.side==='cover'){
  if(!obMarginReady(env))throw obMarginPaused();
  if(x.shortMarginPct!==100)throw Object.assign(paperIssue('開空保證金已改為 100%，請重新整理頁面後再次預覽',409),{bookCode:'SHORT_MARGIN_REFRESH'});
 }
 const {trial,quote}=await obMarket(env,x.symbol,now);
 if(capital&&capital.q.priceCents!==(trial?.priceCents??quote?.cents))throw paperIssue('行情變動，請重新預覽',409);
 if(trial?x.trialSeason!==trial.season:Object.hasOwn(x,'trialSeason'))
  throw paperIssue('試撮或天梯行情狀態已改變，請重新整理並預覽',409);
 if(trial&&(x.priceCents<trial.minPriceCents||x.priceCents>trial.maxPriceCents))
  throw paperIssue('試撮限價須在發行價上下 5% 以內',409);
 const state=await obState(env),a=await obEligible(env,k,x.side),accounts=new Map([[k,obApplyAccount(a)]]),me=accounts.get(k),rev=state.revision+1,marker='book:'+crypto.randomUUID(),day=paperDay(now);
 const buyback=capital?.x.action==='buyback';
 if(capital&&a.revision!==capital.x.revision)throw paperIssue('帳戶已更新，請重新預覽',409);
 const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM exchange_orders WHERE account_id=? AND status='open' AND order_id NOT GLOB 'mm:*'").bind(k).first();if(count.n>=OB_MAX_OPEN)throw paperIssue('未成交委託過多，請先取消',409);
 const side=obQueue(x.side),extra=[];
 const incoming={order_id:x.orderId,account_id:k,symbol:x.symbol,side,quantity:x.quantity,remaining:x.quantity,price_cents:x.priceCents,status:'open',reserved_cash:0,reserved_lots:'[]',created_at:now,created_seq:rev,updated_at:now};
 // Only the authenticated broker endpoint sets this private instruction.
 if(buyback)incoming.toTreasury=true;
 const shortStart=await obShortStart(env,x.symbol,now,!!quote);
 await obReserve(env,me,x,incoming,rev,marker,extra,shortStart);
 const opposing=side==='buy'?'sell':'buy',cmp=side==='buy'?'<=':'>=',sort=side==='buy'?'ASC':'DESC';
 const bounds=trial?' AND price_cents BETWEEN ? AND ?':'';
 const args=trial?[trial.minPriceCents,trial.maxPriceCents]:[];
 const live=makerEligibility(env,quote?.cents,now,trial);
 const candidates=(await env.DB.prepare(obSelect+"WHERE o.symbol=? AND o.side=? AND o.status='open' AND price_cents "+cmp+" ?"+bounds+live.sql+" AND (h.intent IS NOT 'short' OR o.created_at>=?) ORDER BY price_cents "+sort+",created_seq ASC LIMIT "+(OB_MAX_MATCH+1)).bind(x.symbol,opposing,x.priceCents,...args,...live.bind,shortStart).all()).results||[];
 // Both wallets belong to one operator. Neither may cross an order of the other, including a cover.
 const operator=capital?.identity.account_id??env.BROKER_OWNER??(candidates.some(o=>o.account_id===BROKER_ACCOUNT_ID)?
  (await env.DB.prepare('SELECT account_id FROM exchange_issuance WHERE symbol=?').bind(x.symbol).first())?.account_id:null);
 const touched=[],trades=[];
 for(const o of candidates){if(!incoming.remaining)break;
  if(o.intent&&!obMarginReady(env))throw obMarginPaused();
  if((o.account_id===BROKER_ACCOUNT_ID&&(!operator||operator===k))||(k===BROKER_ACCOUNT_ID&&o.account_id===operator))
   throw Object.assign(paperIssue('不可與本人管理的券商或個人掛單成交',409),{bookCode:'SELF_TRADE'});
  if(buyback){
   // Do not jump the price/time queue or consume offered short sales.
   if(o.intent||o.account_id===k){if(trades.length)break;throw paperIssue('回購不能與自己的賣單或開空委託成交，請先核對五檔',409)}
   if(o.price_cents<marketRules.priceBand(capital.q.priceCents).minPriceCents||trades.length>=OB_MAX_MATCH)break;
  }
  if(touched.length>=OB_MAX_MATCH)throw paperIssue('單筆委託跨越過多價位，請縮小數量',409);if(o.account_id===k)throw Object.assign(paperIssue('委託會與自己的掛單成交，請先取消原掛單',409),{bookCode:'SELF_TRADE'});obLotState(o);
  if(!accounts.has(o.account_id)){const other=await obEligible(env,o.account_id,obIntent(o));accounts.set(o.account_id,obApplyAccount(other))}
  const buyer=side==='buy'?me:accounts.get(o.account_id),seller=side==='sell'?me:accounts.get(o.account_id),buy=side==='buy'?incoming:o,sell=side==='sell'?incoming:o,n=Math.min(incoming.remaining,o.remaining),p=o.price_cents;
  const r=obApplyFill(buy,sell,buyer,seller,n,p,now,shortStart);
  touched.push(o);trades.push({id:crypto.randomUUID(),sym:x.symbol,p,n,at:now,buy,sell,...r});
 }
 if(buyback){
  if(!trades.length)throw paperIssue('目前沒有可成交的現股賣單，未扣款或掛單',409);
  const filled=incoming.quantity-incoming.remaining;
  const cost=trades.reduce((sum,t)=>sum+t.p*t.n,0);
  if(incoming.remaining){me.balance_cents+=incoming.reserved_cash;incoming.reserved_cash=0;incoming.status='canceled'}
  extra.push(capEventStatement(env,capital,filled,cost,now,marker));
 }
 obChecks(accounts);
 const statements=[obCas(env,state,accounts,marker,x.orderId),...obAccountStatements(env,accounts,rev,marker),obNewOrder(env,incoming,rev,marker),...touched.map(o=>obUpdateOrder(env,o,rev,marker)),...extra,...obFillStatements(env,[incoming,...touched],trades,rev,marker,now)];
 if(capital)statements.unshift(capGuard(env,capital));
 if(touched.some(isMakerOrder)){
  const latest=await obMarket(env,x.symbol,Math.max(now,Date.now()));
  const prefix=makerPrefix(latest.quote?.cents??latest.trial?.priceCents,Math.max(now,Date.now()),latest.trial);
  if(touched.some(o=>isMakerOrder(o)&&!o.order_id.startsWith(prefix)))throw paperIssue('造市報價已變動，請更新五檔後再確認',409);
 }
 const done=await env.DB.batch(statements);old=await obOrder(env,x.orderId);
 if(!old||old.account_id!==k||old.symbol!==x.symbol||obIntent(old)!==x.side||old.quantity!==x.quantity||old.price_cents!==x.priceCents)throw paperIssue('委託簿或帳戶已更新，請重試相同委託編號',409);
 return {ok:true,replayed:done[capital?1:0]?.meta?.changes!==1,order:obPublicOrder(old)};
}
async function obCancel(env,k,id,now,capital=null){
 if(!obId(id))throw paperIssue('委託編號有誤');let o=await obOrder(env,id);if(!o||o.account_id!==k)throw paperIssue('查無委託',404);
 if(o.status==='canceled')return {ok:true,replayed:true,order:obPublicOrder(o)};
 if(o.status==='filled')throw paperIssue('已全部成交',409);
 const state=await obState(env);o=await obOrder(env,id);if(!o||o.account_id!==k||o.status!=='open')throw paperIssue('委託已變更，請重新查詢',409);const a=obApplyAccount(await paperAccount(env,k)),accounts=new Map([[k,a]]),rev=state.revision+1,marker='cancel:'+crypto.randomUUID();
 if(capital&&(a.revision!==capital.x.revision||obIntent(o)!=='sell'||o.symbol!==capital.x.symbol||o.remaining!==capital.x.quantity))throw paperIssue('賣單已變更，請重新預覽',409);
 const lots=obLotState(o),extra=[];
 if(o.intent&&!obMarginReady(env))throw obMarginPaused();
 if(o.side==='buy'||o.intent==='short')a.balance_cents+=o.reserved_cash;
 if(o.intent==='cover'){
  extra.push(obAdjustShort(env,k,o.symbol,o.remaining,o.held_cents,rev,marker));
  o.held_cents=0;extra.push(obIntentWrite(env,o,rev,marker));
 }else if(obIntent(o)==='sell')a.positions[o.symbol]=obLotsPosition(obMerge(a.positions[o.symbol]?.lots||[],lots));
 o.status='canceled';o.reserved_cash=0;o.reserved_lots='[]';o.updated_at=now;obChecks(accounts);
 const done=await env.DB.batch([...(capital?[capGuard(env,capital)]:[]),obCas(env,state,accounts,marker,id,true),...obAccountStatements(env,accounts,rev,marker),obUpdateOrder(env,o,rev,marker),...extra]);
 const newOrder=await obOrder(env,id);if(newOrder?.status!=='canceled')throw paperIssue('委託已變更，請重新查詢',409);
 return {ok:true,replayed:done[capital?1:0]?.meta?.changes!==1,order:obPublicOrder(newOrder)};
}
async function orderbookRoutes(req,env,path){
 if(!path.startsWith('/api/exchange/'))return null;
 try{const now=Date.now();if(path==='/api/exchange/book'&&req.method==='GET'){const requested=new URL(req.url).searchParams.get('symbol'),symbol=marketRules.toLedger(requested);if(!PAPER_SYMBOLS.includes(symbol))throw paperIssue('商品不在模擬清單');const response=paperReply(await obBook(env,symbol,now));
  // Only the anonymous GET response is readable from the public market site.
  response.headers.set('Access-Control-Allow-Origin','https://hs-global-indices.chi860528.workers.dev');
  return response;
 }
 if(req.method==='POST'&&req.headers.get('origin')!==new URL(req.url).origin)throw paperIssue('拒絕跨站操作',403);
 const k=await paperAuth(req,env,now);
 if(path==='/api/exchange/orders'&&req.method==='GET')return paperReply(await obOwnView(env,k,now));
 if(req.method!=='POST'||!['/api/exchange/order','/api/exchange/cancel'].includes(path))throw paperIssue('無此操作',404);
 let x;try{x=await readLimited(req,1000)}catch{throw paperIssue('委託資料有誤')}
 if(path.endsWith('/cancel'))return paperReply(await obCancel(env,k,x?.orderId,now));
 const ack=await obSubmit(env,k,x,now);
 // Do not report an initial partial as the final result of a synchronous
 // refill. Once a receipt exists, a refill failure cannot reject the order.
 if(env.AUTO_MAKER&&env.REFILL_AFTER_ORDER&&!ack.replayed){
  const refill=runMarketMaker(env).catch(()=>console.error('market maker refill deferred'));
  if(ack.order.remaining===0&&env.DEFER_MAKER)env.DEFER_MAKER(refill);
  else{
   await refill;
   try{
    const latest=await obOrder(env,ack.order.orderId);
    if(latest?.account_id===k)ack.order=obPublicOrder(latest);
   }catch{ack.refreshRequired=true}
  }
 }
 return paperReply(ack);
 }catch(e){return paperReply({error:e.paperStatus?e.message:'委託簿暫不可用',code:e.bookCode},e.paperStatus||503)}
}

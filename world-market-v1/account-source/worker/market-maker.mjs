// Funded, inventory-only market making. A maker ID is never a valid client
// UUID. Its namespace binds a quote to its season, phase and integer price,
// so even a delayed cron cannot make an obsolete automatic order executable.
const MAKER_POLICY = marketRules.maker
const quotePlan = createQuotePlanner(MAKER_POLICY, OB_MAX_NOTIONAL)
const isMakerOrder=o=>o.account_id===BROKER_ACCOUNT_ID&&o.order_id.startsWith('mm:');
const makerPrefix=(price,now,trial)=>'mm:'+paperSeasonFloor(now)+':'+(trial?'trial':'live')+':'+price+':';
function makerEligibility(env,cents,now,trial){
 const price=trial?.priceCents??cents;
 if(!env.AUTO_MAKER||!price)return {sql:" AND o.order_id NOT GLOB 'mm:*'",bind:[]};
 return {sql:" AND (o.order_id NOT GLOB 'mm:*' OR (o.account_id=? AND o.order_id GLOB ?))",
  bind:[BROKER_ACCOUNT_ID,makerPrefix(price,now,trial)+'*']};
}
// The private issuer view uses the same snapshot as the custody totals. Keep
// stale reservations visible to the operator until the cancellation commits.
function makerView(env,orders,products,now){
 return {enabled:env.AUTO_MAKER===true,products:products.map(({symbol,reference})=>{
  const rows=orders.filter(o=>o.symbol===symbol);
  const list=side=>rows.filter(o=>o.side===side).map(o=>({priceCents:o.price_cents,quantity:o.remaining}))
   .sort((a,b)=>side==='sell'?a.priceCents-b.priceCents:b.priceCents-a.priceCents);
  const price=reference?.priceCents??null;
  const current=price&&rows.every(o=>o.order_id.startsWith(makerPrefix(price,now,reference?.trialSeason)));
  return {symbol,referenceCents:current?price:null,at:current?reference.at:null,bids:list('buy'),asks:list('sell')};
 })};
}
async function makerMarkets(env,now){
 const snapshot={},records=await issueRows(env);
 if(records.some(r=>r.account_id!==env.BROKER_OWNER))throw Error('broker owner conflict');
 const markets=new Map();
 if(env.AUTO_MAKER!==true)return markets;
 const data=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{
  const r=records.find(row=>row.symbol===symbol);
  if(!r||r.quantity<1||!(r.issued_at>0&&r.issued_at<=now))return null;
  let session;
  try{session=await obMarket(env,symbol,now,snapshot)}catch(e){
   if(e.paperStatus===409||e.paperStatus===503)return null;
   throw e;
  }
  const {quote,trial}=session,price=quote?.cents??trial?.priceCents;
  if(!price||!paperSafe(price,100000000))return null;
  // Only explicit, fresh pre-listing evidence may select the IPO basis.
  if(trial&&price!==r.ipo_price_cents)return null;
  const {minPriceCents, maxPriceCents} = marketRules.priceBand(price)
  return {symbol,price,prefix:makerPrefix(price,now,trial),shortStart:quote?r.issued_at:null,
   min:minPriceCents, max:Math.min(100000000,maxPriceCents)};
 }));
 for(const m of data)if(m)markets.set(m.symbol,m);
 return markets;
}
// Only inspect orders crossing the new inside quote. Keep the first blocker
// (including an operator's personal order) and never trade around it.
async function makerCrossing(env,markets){
 if(!markets.size)return [];
 const targets=[...markets.values()].map(({symbol,price,min,max,shortStart})=>[symbol,price,shortStart,min,max,quotePlan.inside(price,'buy')]);
 return capRows(env,`WITH targets AS (
   SELECT value->>0 AS ticker,value->>1 AS ask,value->>2 AS since,value->>3 AS lo,value->>4 AS hi,value->>5 AS bid FROM json_each(?)
  ), ranked AS (
   SELECT o.*,h.intent,h.held_cents,ROW_NUMBER() OVER(PARTITION BY o.symbol,o.side ORDER BY
    CASE o.side WHEN 'buy' THEN -o.price_cents ELSE o.price_cents END,o.created_seq,o.order_id) AS priority
   FROM targets t JOIN exchange_orders o ON o.symbol=t.ticker LEFT JOIN exchange_short_orders h USING(order_id)
   WHERE o.status='open' AND o.order_id NOT GLOB 'mm:*'
    AND (o.side='buy' AND o.price_cents>=t.ask OR o.side='sell' AND o.price_cents<=t.bid)
    AND (t.since IS NOT NULL OR o.price_cents BETWEEN t.lo AND t.hi)
    AND (h.intent IS NOT 'short' OR o.created_at>=t.since)
  ) SELECT * FROM ranked WHERE priority<=? ORDER BY priority`,JSON.stringify(targets),MAKER_POLICY.maxFills+1);
}
// Insert a group of orders using one statement; all rows have the same
// compare-and-swap fence. The table's original constraints still apply.
function makerInsert(env,rows,rev,marker){
 const data=rows.map(o=>[o.order_id,o.symbol,o.side,o.quantity,o.remaining,o.price_cents,o.status,o.reserved_cash,o.reserved_lots,o.created_at]);
 return env.DB.prepare(`INSERT INTO exchange_orders(order_id,account_id,symbol,side,quantity,remaining,price_cents,status,reserved_cash,reserved_lots,created_at,created_seq,updated_at)
  SELECT j.value->>0,?,j.value->>1,j.value->>2,j.value->>3,j.value->>4,j.value->>5,j.value->>6,
   j.value->>7,j.value->>8,j.value->>9,s.revision,j.value->>9 FROM exchange_state s,json_each(?) j
   WHERE s.id=1 AND s.revision=? AND s.marker=?`).bind(BROKER_ACCOUNT_ID,JSON.stringify(data),rev,marker);
}
async function makerPass(env,now){
 const key=BROKER_ACCOUNT_ID;
 const state=await obState(env),rev=state.revision+1,marker='maker:'+crypto.randomUUID();
 const [wallet,open,markets]=await Promise.all([paperAccount(env,key),obOpenOrders(env,key),makerMarkets(env,now)]);
 if(!wallet)return {changed:false};
 const broker=obApplyAccount(wallet),accounts=new Map([[key,broker]]);
 const previous=open.filter(isMakerOrder),cancel=[],added=[],touched=[],trades=[];
 const crossing=await makerCrossing(env,markets);
 const active=previous.filter(o=>markets.has(o.symbol));
 for(const o of previous){
  if(o.intent||o.remaining<=0||obLotState(o).some(l=>l.source!=='issuance'))throw Error('maker escrow mismatch');
 }
 function release(o){
  if(o.side==='buy')broker.balance_cents+=o.reserved_cash;
  else broker.positions[o.symbol]=obLotsPosition(obMerge(broker.positions[o.symbol]?.lots||[],obLotState(o)));
  cancel.push(o.order_id);
 }
 for(const o of previous)if(!markets.has(o.symbol))release(o);
 async function reserve(m,side,n,price){
  if(!paperSafe(n,OB_MAX_QTY)||!n||!paperSafe(n*price,OB_MAX_NOTIONAL)||price<m.min||price>m.max)throw Error('maker order bounds');
  const o={order_id:m.prefix+crypto.randomUUID(),account_id:key,symbol:m.symbol,side,quantity:n,remaining:n,
   price_cents:price,status:'open',reserved_cash:0,reserved_lots:'[]',created_at:now,created_seq:rev,updated_at:now};
  await obReserve(env,broker,{side,symbol:m.symbol,quantity:n,priceCents:price},o,rev,marker,[],m.shortStart);
  added.push(o);
  return o;
 }
 // Handle resting buyers first so the proceeds from inception can fund bids.
 // No treasury buyback, grant, credit, or implicit capital increase is used.
 async function quoteSide(m,side,budget){
  const sell=side==='sell',symbol=m.symbol,limit=quotePlan.inside(m.price,side);
  const existing=active.filter(o=>o.symbol===symbol&&o.side===side);
  const pending=crossing.filter(o=>o.symbol===symbol&&o.side!==side);
  const shares=()=>broker.positions[symbol]?.quantity??0;
  let remaining=budget,block=null,released=false;
  function clear(){
   if(!released)existing.forEach(release);
   released=true;
  }
  for(const peer of pending){
   block=peer.price_cents;
   if(limit<m.min||limit>m.max||peer.account_id===env.BROKER_OWNER||peer.account_id===key||
      trades.length>=MAKER_POLICY.maxFills)break;
   const units=sell?shares()+(released?0:existing.reduce((s,o)=>s+o.remaining,0)):Math.floor(remaining/limit);
   const n=Math.min(peer.remaining,units,OB_MAX_QTY,Math.floor(OB_MAX_NOTIONAL/limit));
   if(!n)break;
   obLotState(peer);
   if(!accounts.has(peer.account_id)){
    let account;
    try{account=await obEligible(env,peer.account_id,obIntent(peer))}
    catch(e){if(e.paperStatus===409)break;throw e}
    accounts.set(peer.account_id,obApplyAccount(account));
   }
   clear();
   const other=accounts.get(peer.account_id),order=await reserve(m,side,n,limit);
   const buy=sell?peer:order,sale=sell?order:peer,p=peer.price_cents;
   const settlement=obApplyFill(buy,sale,sell?other:broker,sell?broker:other,n,p,now,m.shortStart);
   touched.push(peer);
   trades.push({id:crypto.randomUUID(),sym:symbol,p,n,at:now,buy,sell:sale,...settlement});
   if(!sell)remaining-=p*n;
   if(peer.remaining)break;
   block=null;
  }
  const prices=quotePlan.prices(m,side,block);
  const units=sell?shares()+(released?0:existing.reduce((s,o)=>s+o.remaining,0)):Math.floor(remaining/Math.max(1,limit));
  const targets=quotePlan.allocate(prices,units);
  // Leave unchanged orders in place, including their original time priority.
  if(!released)for(const o of existing){
   const i=targets.findIndex(({price,n})=>o.order_id.startsWith(m.prefix)&&o.price_cents===price&&o.remaining===n);
   if(i<0)release(o);
   else targets.splice(i,1);
  }
  for(const {n,price} of targets)await reserve(m,side,n,price);
 }
 for(const m of markets.values())await quoteSide(m,'sell',0);
 const buyingPower=broker.balance_cents+active.filter(o=>o.side==='buy').reduce((sum,o)=>sum+o.reserved_cash,0);
 const perBook=markets.size?obFraction(buyingPower,MAKER_POLICY.cashPercent,100*markets.size):0;
 // Release bids before reallocating across products if old allocations are
 // larger than the new per-book cap. Otherwise untouched levels retain time.
 for(const m of markets.values()){
  const orders=active.filter(o=>o.side==='buy'&&o.symbol===m.symbol);
  if(orders.reduce((s,o)=>s+o.reserved_cash,0)>perBook){
   for(const o of orders){release(o);active.splice(active.indexOf(o),1)}
  }
 }
 for(const m of markets.values())await quoteSide(m,'buy',perBook);
 if(!cancel.length&&!added.length)return {changed:false};
 obChecks(accounts);
 const batch=[obCas(env,state,accounts,marker,crypto.randomUUID()),...obAccountStatements(env,accounts,rev,marker)];
 if(cancel.length)batch.push(env.DB.prepare(`UPDATE exchange_orders SET status='canceled',reserved_cash=0,reserved_lots='[]',updated_at=?
  WHERE account_id=? AND status='open' AND order_id IN(SELECT value FROM json_each(?))
  AND EXISTS(SELECT 1 FROM exchange_state WHERE id=1 AND revision=? AND marker=?)`).bind(now,key,JSON.stringify(cancel),rev,marker));
 if(added.length)batch.push(makerInsert(env,added,rev,marker));
 for(const o of touched)batch.push(obUpdateOrder(env,o,rev,marker));
 batch.push(...obFillStatements(env,touched,trades,rev,marker,now));
 // The ledger and the reference feed are independent databases. Re-read
 // traded markets before settlement, including a possible season boundary.
 if(trades.length){
  const current=await makerMarkets(env,Math.max(now,Date.now()));
  if(trades.some(t=>current.get(t.sym)?.prefix!==markets.get(t.sym).prefix))return {conflict:true};
 }
 const result=await env.DB.batch(batch);
 if(!result[0]?.meta?.changes)return {conflict:true};
 return {changed:true,filled:trades.length};
}
// Called only by the trusted scheduler and after an accepted order. A public
// book read never writes. Rebuild on conflict; do not replay committed fills.
export async function runMarketMaker(env,now=Date.now()){
 if(!paperValidAccount(env.BROKER_OWNER)||env.BROKER_OWNER===BROKER_ACCOUNT_ID||
    env.BOOK_MARGIN!=='active'||!env.DB||typeof env.AUTO_MAKER!=='boolean')return {changed:false};
 let result=await makerPass(env,now);
 if(result.conflict)result=await makerPass(env,Math.max(now,Date.now()));
 return result;
}

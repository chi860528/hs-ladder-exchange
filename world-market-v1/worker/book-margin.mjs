// Native ledger only. There is no HTTP write route to fund a legacy position.
// A single authorized issuer trade is identified by its public fill and IPO.
// Any unexpected open exposure, different wallet basis or replay fails closed.
export const BOOK_MARGIN_DDL=Object.freeze([
 `CREATE TABLE IF NOT EXISTS exchange_short_margin_events(
  trade_id TEXT NOT NULL,intent TEXT NOT NULL CHECK(intent IN ('short','cover')),
  account_id TEXT NOT NULL,symbol TEXT NOT NULL,delta_cents INTEGER NOT NULL,
  created_at INTEGER NOT NULL,PRIMARY KEY(trade_id,intent),
  CHECK((intent='short' AND delta_cents>0) OR (intent='cover' AND delta_cents<0)))`,
 'CREATE INDEX IF NOT EXISTS exchange_short_margin_owner ON exchange_short_margin_events(account_id,symbol)',
 `CREATE TABLE IF NOT EXISTS exchange_short_rollout(
  id INTEGER PRIMARY KEY CHECK(id=1),marker TEXT NOT NULL UNIQUE,trade_id TEXT NOT NULL UNIQUE,
  account_id TEXT NOT NULL,prior_revision INTEGER NOT NULL,prior_book INTEGER NOT NULL,
  cash_before INTEGER NOT NULL,cash_after INTEGER NOT NULL CHECK(cash_after>=0),
  margin_cents INTEGER NOT NULL CHECK(margin_cents=999*9500 AND cash_after=cash_before-margin_cents),
  at INTEGER NOT NULL)`
]);
const receipt=`SELECT r.at AS fundedAt
 FROM exchange_short_rollout r JOIN exchange_short_margin_events e ON e.trade_id=r.trade_id
 JOIN exchange_trades t ON t.id=r.trade_id JOIN exchange_issuance i ON i.symbol=t.symbol
 WHERE r.id=1 AND e.intent='short' AND e.account_id=r.account_id AND e.symbol='TW10'
 AND r.cash_before-r.cash_after=r.margin_cents AND r.margin_cents=e.delta_cents
 AND r.margin_cents=999*9500 AND r.at=e.created_at
 AND t.quantity=999 AND t.price_cents=9500 AND t.at=1798787059533 AND t.symbol='TW10'
 AND t.sell_account=r.account_id AND i.account_id=t.sell_account AND i.issued_at=1798788508607`;
export async function fundedAt(db){
 try{
  const r=await db.prepare(receipt).first();
  if(Number.isSafeInteger(r?.fundedAt)&&r.fundedAt>0)return r.fundedAt;
 }catch{}
 return null;
}
const guard=predicate=>'SELECT CASE WHEN ('+predicate+') THEN 1 ELSE abs(-9223372036854775808) END AS verified';
const create=`INSERT INTO exchange_short_rollout
 SELECT 1,?,t.id,a.account_id,a.revision,b.revision,a.balance_cents,
        a.balance_cents-p.proceeds_cents,p.proceeds_cents,?
 FROM exchange_trades t
 JOIN exchange_short_orders h ON h.order_id=t.sell_order AND h.intent='short'
 JOIN exchange_orders o ON o.order_id=t.sell_order AND o.symbol=t.symbol AND o.account_id=t.sell_account
 JOIN exchange_short_positions p ON p.account_id=t.sell_account AND p.symbol=t.symbol
 JOIN paper_accounts a ON a.account_id=p.account_id
 JOIN exchange_issuance i ON i.symbol=t.symbol AND i.account_id=a.account_id
 JOIN exchange_state b ON b.id=1
 WHERE t.symbol='TW10' AND t.at=1798787059533 AND t.price_cents=9500 AND t.quantity=999
 AND t.buy_account<>t.sell_account AND o.status='filled' AND o.side='sell' AND o.quantity=999
 AND o.remaining=0 AND o.reserved_cash=0 AND h.held_cents=0
 AND i.issued_at=1798788508607 AND i.quantity=100000 AND i.ipo_price_cents=10000
 AND p.quantity=t.quantity AND p.proceeds_cents=t.quantity*t.price_cents
 AND a.balance_cents=200000*100 AND a.balance_cents>=p.proceeds_cents
 AND (SELECT COUNT(*) FROM exchange_short_positions WHERE quantity>0)=1
 AND NOT EXISTS(SELECT 1 FROM exchange_orders x JOIN exchange_short_orders y USING(order_id) WHERE x.status='open')
 AND NOT EXISTS(SELECT 1 FROM exchange_short_margin_events)
 AND NOT EXISTS(SELECT 1 FROM exchange_short_rollout)
 AND EXISTS(SELECT 1 FROM exchange_cutover WHERE id=1 AND confirmed_at>0 AND source_id=?)`;
// Every mutating statement has a new marker. A duplicate trigger can never
// deduct twice, even after the original position has been covered.
export async function fundLegacy(db,sourceId,now){
 const done=await fundedAt(db);
 if(done)return done;
 if(now<Date.parse('2027-01-01T16:00:00+08:00')||now>=Date.parse('2027-01-02T00:00:00+08:00'))throw Error('outside transition');
 await db.batch(BOOK_MARGIN_DDL.map(s=>db.prepare(s)));
 const id='short-margin:'+crypto.randomUUID();
 const once='SELECT * FROM exchange_short_rollout WHERE id=1 AND marker=?';
 const writes=[
  db.prepare(create).bind(id,now,sourceId),
  db.prepare(`UPDATE paper_accounts SET balance_cents=balance_cents-999*9500,revision=revision+1,last_order_id=?
   WHERE EXISTS(SELECT 1 FROM exchange_short_rollout r WHERE r.id=1 AND r.marker=? AND r.account_id=paper_accounts.account_id
   AND paper_accounts.revision=r.prior_revision AND paper_accounts.balance_cents=r.cash_before)`).bind(id,id),
  db.prepare(`UPDATE exchange_state SET revision=revision+1,marker=? WHERE id=1
   AND revision=(SELECT prior_book FROM exchange_short_rollout WHERE id=1 AND marker=?)`).bind(id,id),
  db.prepare(`INSERT INTO exchange_short_margin_events
   SELECT trade_id,'short',account_id,'TW10',margin_cents,at FROM exchange_short_rollout WHERE id=1 AND marker=?`).bind(id),
  db.prepare(guard(`NOT EXISTS(${once}) OR EXISTS(
   SELECT 1 FROM exchange_short_rollout r JOIN paper_accounts a ON a.account_id=r.account_id
   JOIN exchange_state b ON b.id=1 WHERE r.id=1 AND r.marker=a.last_order_id AND b.marker=r.marker
   AND a.revision=r.prior_revision+1 AND b.revision=r.prior_book+1 AND a.balance_cents=r.cash_after
   AND a.balance_cents=105095*100)`)).bind(id),
  db.prepare(guard('EXISTS('+receipt+')'))
 ];
 const result=await db.batch(writes);
 if(result.length!==writes.length||result.some(r=>!r||r.success===false||r.error))throw Error('margin batch');
 const applied=await fundedAt(db);
 if(!applied)throw Error('margin receipt');
 return applied;
}

// One-time transfer of the six original, unsold allocations. Called only by the
// scheduled job after cutover and collateral verification. No public write route.
const wallet='0'.repeat(64);
// This one-time migration must never adopt new products automatically.
const originalIpo=Object.freeze({NAGI:10000,NAGIR:10000,NAGI2:5408,JS5:10000,SHAXY:10000,TW10:10000});
const originalCount=Object.keys(originalIpo).length;
const requireState=x=>{if(!x)throw Error('broker split requires reconciliation')};
const guard=q=>'SELECT CASE WHEN '+q+' THEN 1 ELSE abs(-9223372036854775808) END AS split_ok';
export const BROKER_SPLIT_DDL=`CREATE TABLE IF NOT EXISTS exchange_broker_split (
 id INTEGER PRIMARY KEY CHECK(id=1), owner TEXT NOT NULL, wallet TEXT NOT NULL UNIQUE,
 marker TEXT NOT NULL UNIQUE, at INTEGER NOT NULL, prior_revision INTEGER NOT NULL,
 prior_book INTEGER NOT NULL, prior_positions TEXT NOT NULL, prior_balance INTEGER NOT NULL,
 prior_realized INTEGER NOT NULL, prior_marker TEXT, moved_positions TEXT NOT NULL,
 checked INTEGER NOT NULL DEFAULT 0)`;
export async function brokerStatus(db){
 try{
  const row=await db.prepare(`SELECT s.owner,s.at,s.checked FROM exchange_broker_split s
    JOIN paper_accounts w ON w.account_id=s.wallet JOIN paper_accounts a ON a.account_id=s.owner
    WHERE s.id=1 AND s.wallet=? AND s.owner<>s.wallet AND w.created_at=s.at
     AND a.revision>s.prior_revision AND NOT EXISTS(SELECT 1 FROM paper_identity WHERE account_id=s.wallet)`).bind(wallet).first();
  return row&&/^[0-9a-f]{64}$/.test(row.owner)&&row.at>0?row:null;
 }catch{return null}
}
function position(lots){
 return {quantity:lots.reduce((s,x)=>s+x.quantity,0),costCents:lots.reduce((s,x)=>s+x.costCents,0),lots};
}
export async function splitBroker(db,now){
 const done=await brokerStatus(db);
 if(done)return done;
 const receipts=(await db.prepare('SELECT * FROM exchange_issuance ORDER BY symbol').all()).results;
 const prices=originalIpo;
 requireState(receipts.length===originalCount&&
  new Set(receipts.map(r=>r.symbol)).size===originalCount);
 const operator=receipts[0].account_id;
 requireState(operator!==wallet&&/^[a-f0-9]{64}$/.test(operator));
 const old=await db.prepare('SELECT * FROM paper_accounts WHERE account_id=?').bind(operator).first();
 const book=await db.prepare('SELECT revision FROM exchange_state WHERE id=1').first();
 const personal=JSON.parse(old.positions_json),broker={};
 requireState(Object.keys(personal).length===originalCount);
 for(const r of receipts){
  const s=r.symbol,p=personal[s];
  requireState(Object.hasOwn(prices,s)&&r.account_id===operator&&r.issuer_login==='linheng0310'&&r.quantity===100000&&
   r.ipo_price_cents===prices[s]&&r.cost_cents===r.quantity*prices[s]&&r.issued_at<=now);
  requireState(Array.isArray(p?.lots)&&p.lots.every(l=>Number.isSafeInteger(l.quantity)&&l.quantity>0&&Number.isSafeInteger(l.costCents)&&l.costCents>=0));
  const all=position(p.lots);
  requireState(all.quantity===p.quantity&&all.costCents===p.costCents);
  const moved=position(p.lots.filter(l=>l.source==='issuance'));
  requireState(moved.quantity===r.quantity&&moved.costCents===r.cost_cents);
  broker[s]=moved;
  const keep=position(p.lots.filter(l=>l.source!=='issuance'));
  if(keep.quantity)personal[s]=keep;else delete personal[s];
 }
 const marker='split-v337:'+crypto.randomUUID();
 const inventory=JSON.stringify(broker),remaining=JSON.stringify(personal);
 await db.prepare(BROKER_SPLIT_DDL).run();
 // Guard both revisions and recheck the exact cash/position snapshot. A
 // concurrent trade, ambiguous sale, or existing wallet aborts the whole batch.
 const ops=[
  db.prepare(guard(`EXISTS(SELECT 1 FROM paper_accounts WHERE account_id=? AND revision=? AND balance_cents=? AND realized_cents=? AND positions_json=?)
   AND EXISTS(SELECT 1 FROM exchange_state WHERE id=1 AND revision=?)
   AND NOT EXISTS(SELECT 1 FROM exchange_broker_split)
   AND NOT EXISTS(SELECT 1 FROM paper_identity WHERE account_id=?)
   AND NOT EXISTS(SELECT 1 FROM exchange_capital_events)
   AND NOT EXISTS(SELECT 1 FROM exchange_orders o LEFT JOIN exchange_short_orders h USING(order_id)
    WHERE o.account_id=? AND o.side='sell' AND o.status='open' AND h.intent IS NULL)
   AND EXISTS(SELECT 1 FROM exchange_short_rollout WHERE id=1 AND account_id=?)
   AND (SELECT COUNT(*) FROM exchange_issuance WHERE account_id=?)=?`)).bind(operator,old.revision,old.balance_cents,old.realized_cents,old.positions_json,book.revision,wallet,operator,operator,operator,originalCount),
  db.prepare('INSERT INTO exchange_broker_split(id,owner,wallet,marker,at,prior_revision,prior_book,prior_positions,prior_balance,prior_realized,prior_marker,moved_positions) VALUES(1,?,?,?,?,?,?,?,?,?,?,?)')
   .bind(operator,wallet,marker,now,old.revision,book.revision,old.positions_json,old.balance_cents,old.realized_cents,old.last_order_id,inventory),
  db.prepare("INSERT INTO paper_accounts(account_id,revision,balance_cents,positions_json,realized_cents,last_order_id,created_at) VALUES(?,1,0,?,0,?,?)").bind(wallet,inventory,marker,now),
  db.prepare('UPDATE paper_accounts SET positions_json=?,revision=revision+1,last_order_id=? WHERE account_id=? AND revision=?').bind(remaining,marker,operator,old.revision),
  db.prepare('UPDATE exchange_state SET revision=revision+1,marker=? WHERE id=1 AND revision=?').bind(marker,book.revision),
  db.prepare(guard(`EXISTS(SELECT 1 FROM exchange_broker_split s JOIN paper_accounts a ON a.account_id=s.owner
   JOIN paper_accounts w ON w.account_id=s.wallet JOIN exchange_state b ON b.id=1
   WHERE s.id=1 AND a.balance_cents=s.prior_balance AND a.realized_cents=s.prior_realized
   AND a.revision=s.prior_revision+1 AND b.revision=s.prior_book+1 AND w.revision=1
   AND w.balance_cents=0 AND w.realized_cents=0 AND a.positions_json=? AND w.positions_json=s.moved_positions
   AND a.last_order_id=s.marker AND w.last_order_id=s.marker AND b.marker=s.marker AND s.marker=?)`)).bind(remaining,marker)
 ];
 try{const r=await db.batch(ops);requireState(r.length===ops.length&&r.every(x=>x&&x.success!==false&&!x.error))}
 catch(e){const prior=await brokerStatus(db);if(prior)return prior;throw e}
 const result=await brokerStatus(db);requireState(result);return result;
}

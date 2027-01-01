// Portable validation for a frozen D1 ledger. No Node APIs, SQL, IO or network.
// Column order and primary keys are pinned to trade/drizzle/0000 through 0014.
// Every column not explicitly marked as text is an integer.
export const SCHEMA_SHA256='a6a880afa93ca57d8ca9db2ebf9a0a3ecd42b6aedde467c33fe051318a42e5af';
const LEGACY_SCHEMA_SHA256='c891a9c2f24563badef01980d3caa9a73c2602aeecdca264aff0a56311e8459c';
const schema={
 market_feed:{columns:'id quote_at synced_at payload', key:'id', text:'payload'},
 holder_feed:{columns:'id synced_at payload', key:'id', text:'payload'},
 paper_accounts:{columns:'account_id revision balance_cents positions_json realized_cents last_order_id created_at', key:'account_id', text:'account_id positions_json last_order_id', nullable:'last_order_id'},
 paper_orders:{columns:'account_id order_id symbol side quantity price_cents quote_at executed_at realized_cents revision intraday_qty intraday_realized_cents reverse_symbol reverse_quantity reverse_price_cents reverse_quote_at', key:'account_id order_id', text:'account_id order_id symbol side reverse_symbol', nullable:'reverse_symbol reverse_quantity reverse_price_cents reverse_quote_at'},
 recognition_settings:{columns:'id paused reason revision updated_at', key:'id', text:'reason'},
 recognition_requests:{columns:'account_id id symbol action quantity status created_at updated_at reason', key:'account_id id', text:'account_id id symbol action status reason'},
 recognition_audit:{columns:'account_id request_id status changed_at reason', key:'account_id request_id status', text:'account_id request_id status reason'},
 paper_credit_grants:{columns:'account_id grant_id amount_cents reason prior_balance_cents resulting_balance_cents prior_revision resulting_revision granted_at', key:'account_id grant_id', text:'account_id grant_id reason'},
 paper_margin_state:{columns:'account_id state_json last_revision updated_at', key:'account_id', text:'account_id state_json'},
 paper_margin_orders:{columns:'account_id order_id action symbol quantity price_cents quote_at executed_at revision confirmation_hash payload', key:'account_id order_id', text:'account_id order_id action symbol confirmation_hash payload', nullable:'price_cents quote_at'},
 paper_margin_policy:{columns:'symbol financing margin_short borrow revision updated_at', key:'symbol', text:'symbol'},
 paper_margin_policy_audit:{columns:'symbol revision at payload', key:'symbol revision', text:'symbol payload'},
 paper_margin_risk_audit:{columns:'account_id revision at marker payload', key:'account_id revision', text:'account_id marker payload'},
 paper_daytrade_policy:{columns:'symbol enabled revision updated_at', key:'symbol', text:'symbol'},
 paper_daytrade_positions:{columns:'account_id symbol day quantity collateral_cents proceeds_cents', key:'account_id symbol', text:'account_id symbol day'},
 paper_daytrade_orders:{columns:'account_id order_id symbol side quantity price_cents quote_at executed_at opened_day realized_cents intraday_qty revision', key:'account_id order_id', text:'account_id order_id symbol side opened_day'},
 paper_credit_approval:{columns:'account_id status financing_cents short_cents borrow_cents revision requested_at updated_at reason', key:'account_id', text:'account_id status reason'},
 paper_credit_approval_audit:{columns:'account_id revision at payload', key:'account_id revision', text:'account_id payload'},
 paper_legacy_migration:{columns:'id plan_hash source_hash base_points accounts total_cents confirmed_at basis_version long_price_cents inverse_price_cents leveraged_price_cents', key:'id', text:'plan_hash source_hash', nullable:'long_price_cents inverse_price_cents leveraged_price_cents'},
 paper_legacy_receipts:{columns:'account_id plan_hash long_shares inverse_shares amount_cents applied_at resulting_balance_cents resulting_revision leveraged_shares', key:'account_id', text:'account_id plan_hash', nullable:'applied_at resulting_balance_cents resulting_revision'},
 paper_identity:{columns:'account_id login verified_at', key:'account_id', text:'account_id login'},
 exchange_state:{columns:'id revision marker', key:'id', text:'marker', nullable:'marker'},
 exchange_orders:{columns:'order_id account_id symbol side quantity remaining price_cents status reserved_cash reserved_lots created_at created_seq updated_at', key:'order_id', text:'order_id account_id symbol side status reserved_lots'},
 exchange_trades:{columns:'id symbol price_cents quantity at seq match_no buy_order sell_order buy_account sell_account seller_realized_cents intraday_qty intraday_realized_cents', key:'id', text:'id symbol buy_order sell_order buy_account sell_account'},
 exchange_issuance:{columns:'symbol issue_id account_id quantity ipo_price_cents cost_cents reference_price_cents reference_at issued_at resulting_revision issuer_login', key:'symbol', text:'symbol issue_id account_id issuer_login'},
 exchange_short_positions:{columns:'account_id symbol quantity proceeds_cents', key:'account_id symbol', text:'account_id symbol'},
 exchange_short_orders:{columns:'order_id intent held_cents', key:'order_id', text:'order_id intent'},
 exchange_cover_results:{columns:'trade_id realized_cents', key:'trade_id', text:'trade_id'},
 exchange_capital_events:{columns:'event_id symbol account_id action requested quantity price_cents cost_cents reference_price_cents reference_at created_at prior_revision resulting_revision',key:'event_id',text:'event_id symbol account_id action'},
};
export const TABLES=Object.freeze(Object.keys(schema));
const list=(name,key)=>Object.freeze(schema[name][key]?.split(' ')??[]);
const index=key=>Object.freeze(Object.fromEntries(TABLES.map(n=>[n,list(n,key)])));
export const COLUMNS=index('columns'),PRIMARY_KEYS=index('key');
const TEXT=index('text'),NULLABLE=index('nullable');
const encoder=new TextEncoder();

const symbols=new Set(['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10']);
const hex64=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const valid=(n,max=100000000000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const textValue=x=>typeof x==='string'&&x.isWellFormed()&&!x.includes('\0');
const exact=(x,names)=>object(x)&&Object.keys(x).length===names.length&&names.every(k=>Object.hasOwn(x,k));
export class Invalid extends Error {}
function check(condition,message){if(!condition)throw new Invalid(message)}
function parse(text,label){
 try{return JSON.parse(text)}catch{throw new Invalid('Invalid or truncated '+label)}
}

// Column allowlists are exact. Never use keys supplied by either endpoint as
// SQL identifiers. Preserve the original TEXT fields, including JSON whitespace.
function unique(rows,keys,table){
 const seen=new Set();
 for(const row of rows){
  const key=JSON.stringify(keys.map(k=>row[k]));
  check(!seen.has(key),'Duplicate key in '+table);
  seen.add(key);
 }
}
function checkTable(name,rows){
 check(Object.hasOwn(schema,name),'Unknown ledger table');
 check(Array.isArray(rows),'Missing row array for '+name);
 for(const row of rows){
  check(exact(row,COLUMNS[name]),'Wrong columns in '+name);
  let bytes=0;
  for(const column of COLUMNS[name]){
   const v=row[column];
   check(v===null?NULLABLE[name].includes(column):TEXT[name].includes(column)?textValue(v):Number.isSafeInteger(v),
    'Wrong type or unsafe integer in '+name+'.'+column);
   bytes+=typeof v==='string'?encoder.encode(v).length:8;
  }
  check(bytes<1999000,'Oversized row in '+name);
 }
 unique(rows,PRIMARY_KEYS[name],name);
}
function validateRows(snapshot){
 check(snapshot?.frozen===true,'A frozen snapshot is required');
 check(exact(snapshot.tables,TABLES),'Expected precisely 29 source tables, including empty tables');
 check(exact(snapshot.counts,TABLES),'Incomplete source counts');
 const counts={};
 for(const name of TABLES){
  const rows=snapshot.tables[name];
  checkTable(name,rows);
  check(rows.length===snapshot.counts[name],'Row count mismatch in '+name);
  counts[name]=rows.length;
 }
 return counts;
}

function lots(rows){
 check(Array.isArray(rows),'Missing lot array');
 let quantity=0,cost=0;
 for(const l of rows){
  check(/^\d{4}-\d\d-\d\d$/.test(l?.day)&&positive(l.quantity)&&valid(l.costCents),'Invalid lot');
  quantity+=l.quantity;cost+=l.costCents;
 }
 check(valid(quantity,100000000)&&valid(cost),'Invalid lot total');
 return {quantity,cost};
}
function validateAccounts(t){
 const accounts=new Map(t.paper_accounts.map(a=>[a.account_id,a]));
 check(accounts.size>0&&accounts.size===t.paper_accounts.length,'Empty or duplicate account ledger');
 for(const [id,a] of accounts){
  check(hex64(id)&&valid(a.revision)&&valid(a.balance_cents)&&valid(Math.abs(a.realized_cents))&&positive(a.created_at),'Invalid account');
  const positions=parse(a.positions_json,'positions_json');
  check(object(positions),'Malformed position map');
  for(const [symbol,p] of Object.entries(positions)){
   const {quantity,cost}=lots(p?.lots);
   check(symbols.has(symbol)&&quantity===p.quantity&&cost===p.costCents,'Invalid position or lot total');
  }
 }
 for(const [name,rows] of Object.entries(t)){
  // Sign-in and old recognition requests may precede opening a trading account.
  if(!(name.startsWith('paper_')||name.startsWith('exchange_'))||name==='paper_identity')continue;
  for(const row of rows)if('account_id' in row)check(accounts.has(row.account_id),'Missing account in '+name);
 }
 for(const a of t.paper_identity)check(hex64(a.account_id)&&/^[A-Za-z0-9_]{1,30}$/.test(a.login),'Invalid Twitch identity record');
 for(const a of t.paper_margin_state){
  const m=parse(a.state_json,'margin state');
  check(m?.v===1&&Array.isArray(m.lots)&&valid(m.creditExtra)&&valid(m.sblExtra)&&
   valid(a.last_revision,accounts.get(a.account_id).revision),'Invalid margin balances');
  for(const l of m.lots)check(['NAGI','NAGIR','NAGI2'].includes(l?.symbol)&&positive(l.quantity)&&l.quantity<=100000&&
   ['basis','interestBasis','interest','collateral','loan'].every(k=>valid(l[k])),'Invalid margin lot');
 }
 const [header]=t.paper_legacy_migration,receipts=t.paper_legacy_receipts;
 check(t.paper_legacy_migration.length===1&&hex64(header.plan_hash)&&hex64(header.source_hash)&&
  header.accounts===receipts.length&&receipts.length>0,'Incomplete migration header or receipts');
 const basis=header.basis_version===1?[10000,10000,0]:[header.long_price_cents,header.inverse_price_cents,header.leveraged_price_cents];
 let total=0;
 for(const r of receipts){
  const a=accounts.get(r.account_id);
  const amount=r.long_shares*basis[0]+r.inverse_shares*basis[1]+r.leveraged_shares*basis[2];
  check(r.plan_hash===header.plan_hash&&positive(amount)&&r.amount_cents===amount&&positive(r.applied_at)&&
   valid(r.resulting_balance_cents)&&positive(r.resulting_revision)&&r.resulting_revision<=a.revision&&
   (r.resulting_revision!==a.revision||r.resulting_balance_cents===a.balance_cents),'Inconsistent legacy receipt');
  total+=amount;
 }
 check(valid(total)&&header.total_cents===total,'Legacy receipt sum mismatch');
}
function validateFeeds(t){
 check(t.market_feed.length===1&&t.holder_feed.length===1,'Both frozen feed singletons are required');
 const m=t.market_feed[0],market=parse(m.payload,'market_feed');
 check(market?.quoteAt===m.quote_at&&positive(m.quote_at)&&positive(m.synced_at)&&positive(market.season)&&
  Number.isFinite(market.long?.price)&&market.long.price>0,'Incomplete market_feed');
 const h=t.holder_feed[0],holders=parse(h.payload,'holder_feed');
 check(positive(h.synced_at)&&holders?.version===1&&/^[a-zA-Z0-9]{16,100}$/.test(holders.clientId)&&
  Array.isArray(holders.records)&&holders.records.length<=1500,'Incomplete holder_feed');
 const lookup=new Set(),twitch=new Set();
 for(const r of holders.records){
  const block=v=>typeof v==='string'&&v.length>=24&&v.length<=100000&&/^[\w-]+$/.test(v);
  check(hex64(r?.hash)&&hex64(r.twitchHash)&&!lookup.has(r.hash)&&!twitch.has(r.twitchHash)&&
   /^[\w-]{16}$/.test(r.iv)&&/^[\w-]{16}$/.test(r.twitchIv)&&block(r.data)&&block(r.twitchData),'Invalid encrypted holder record');
  lookup.add(r.hash);twitch.add(r.twitchHash);
 }
}
function validateEscrow(t){
 const revision=t.exchange_state[0]?.revision;
 check(t.exchange_state.length===1&&valid(revision),'Missing or invalid exchange_state');
 const orders=new Map(t.exchange_orders.map(o=>[o.order_id,o]));
 const intents=new Map(t.exchange_short_orders.map(s=>[s.order_id,s]));
 const results=new Set(t.exchange_cover_results.map(r=>r.trade_id)),fills=new Map();
 for(const id of intents.keys())check(orders.has(id),'Orphan short order');
 for(const f of t.exchange_trades){
  const b=orders.get(f.buy_order),s=orders.get(f.sell_order);
  check(b?.side==='buy'&&s?.side==='sell'&&b.account_id!==s.account_id&&b.account_id===f.buy_account&&s.account_id===f.sell_account&&
   b.symbol===f.symbol&&s.symbol===f.symbol&&f.price_cents<=b.price_cents&&f.price_cents>=s.price_cents&&
   positive(f.seq)&&f.seq<=revision&&f.seq>=Math.max(b.created_seq,s.created_seq),'Trade does not match order history');
  check(results.delete(f.id)===(intents.get(b.order_id)?.intent==='cover'),'Incorrect cover result');
  for(const o of [b,s])fills.set(o.order_id,(fills.get(o.order_id)??0)+f.quantity);
 }
 check(!results.size,'Orphan cover result');
 for(const o of orders.values()){
  const h=intents.get(o.order_id),cover=h?.intent==='cover',open=o.status==='open';
  const q=lots(parse(o.reserved_lots,'reserved_lots')).quantity;
  const notional=o.remaining*o.price_cents;
  check(positive(o.created_seq)&&o.created_seq<=revision&&positive(o.quantity)&&valid(o.quantity*o.price_cents,1000000000)&&
   (o.status==='filled')===(o.remaining===0)&&o.quantity-o.remaining===(fills.get(o.order_id)??0),'Invalid order or missing fills');
  if(h)check(o.side===(cover?'buy':'sell')&&valid(h.held_cents)&&
   (cover&&open?h.held_cents>=o.remaining:h.held_cents===0),'Invalid short escrow');
  const reserve=open&&o.side==='buy'?Math.max(0,notional-(h?.held_cents??0)):0;
  check(o.reserved_cash===reserve&&q===(open&&o.side==='sell'&&!h?o.remaining:0),'Invalid order escrow');
 }
}
function validateRecognition(t){
 const key=(id,request)=>JSON.stringify([id,request]);
 const requests=new Map(t.recognition_requests.map(r=>[key(r.account_id,r.id),r]));
 const latest=new Set();
 for(const a of t.recognition_audit){
  const k=key(a.account_id,a.request_id),r=requests.get(k);
  check(r&&a.changed_at<=r.updated_at,'Orphan recognition audit');
  if(a.status===r.status&&a.changed_at===r.updated_at&&a.reason===r.reason)latest.add(k);
 }
 check(requests.size===latest.size,'Incomplete recognition audit history');
}

// Mirror the constraints that the offline importer also checks by replaying
// the original schema. The destination still enforces its own constraints.
const creditSymbols=new Set(['NAGI','NAGIR','NAGI2']);
const flag=x=>x===0||x===1;
const date=x=>/^\d{4}-\d{2}-\d{2}$/.test(x);
const seenStatus=new Set(['pending','processing','executed','rejected','failed','canceled']);
const orderSide=x=>x==='buy'||x==='sell';
const price=x=>positive(x)&&x<=100000000;
const marginActions=new Set(['finance_buy','finance_sell','margin_short','margin_cover','borrow','borrow_sell','borrow_return','borrow_cover','credit_topup','sbl_topup']);
function validateConstraints(t){
 for(const name of ['market_feed','holder_feed','recognition_settings','paper_legacy_migration','exchange_state'])
  check(t[name].every(r=>r.id===1),'Invalid singleton in '+name);
 for(const [name,cols] of [
  ['paper_credit_grants',['grant_id']],['paper_margin_orders',['account_id','revision']],
  ['paper_daytrade_orders',['order_id']],['exchange_issuance',['issue_id']],
  ['exchange_orders',['created_seq']],['exchange_trades',['seq','match_no']]
 ])unique(t[name],cols,name);
 unique(t.recognition_requests.filter(r=>['pending','processing'].includes(r.status)),['account_id','symbol'],'recognition_active');
 for(const r of t.recognition_settings)check(flag(r.paused)&&valid(r.revision)&&valid(r.updated_at),'Invalid recognition settings');
 for(const r of t.recognition_requests)check(hex64(r.account_id)&&['NAGI','NAGIR','NAGIL'].includes(r.symbol)&&
  ['reduce','close','swap'].includes(r.action)&&positive(r.quantity)&&seenStatus.has(r.status)&&positive(r.created_at)&&
  r.updated_at>=r.created_at,'Invalid recognition request');
 for(const r of t.recognition_audit)check(seenStatus.has(r.status)&&positive(r.changed_at),'Invalid recognition status');
 const accounts=new Map(t.paper_accounts.map(r=>[r.account_id,r]));
 const revision=(r,v=r.revision)=>positive(v)&&v<=accounts.get(r.account_id)?.revision;
 for(const r of t.paper_identity)check(positive(r.verified_at),'Invalid login time');
 for(const r of t.paper_legacy_migration){
  const prices=[r.long_price_cents,r.inverse_price_cents,r.leveraged_price_cents];
  check(r.base_points===100&&positive(r.confirmed_at)&&
   (r.basis_version===1||r.basis_version===2&&prices.every(price)),'Invalid legacy basis');
 }
 for(const r of t.paper_legacy_receipts)check([r.long_shares,r.inverse_shares,r.leveraged_shares].every(x=>valid(x))&&
  (t.paper_legacy_migration[0].basis_version===2||!r.leveraged_shares),'Invalid legacy share count');
 for(const r of t.paper_orders){
  const reverse=[r.reverse_symbol,r.reverse_quantity,r.reverse_price_cents,r.reverse_quote_at];
  check(symbols.has(r.symbol)&&orderSide(r.side)&&positive(r.quantity)&&price(r.price_cents)&&positive(r.quote_at)&&
   r.executed_at>=r.quote_at&&revision(r)&&valid(r.intraday_qty,r.quantity)&&
   (reverse.every(x=>x===null)||r.side==='sell'&&['NAGI','NAGIR'].includes(r.symbol)&&
    r.reverse_symbol===(r.symbol==='NAGI'?'NAGIR':'NAGI')&&positive(r.reverse_quantity)&&price(r.reverse_price_cents)&&
    positive(r.reverse_quote_at)&&r.reverse_quote_at<=r.executed_at),'Invalid historical trade');
 }
 for(const r of t.paper_credit_grants)check(positive(r.amount_cents)&&r.amount_cents<=10000000&&r.amount_cents%100===0&&
  r.reason.length>0&&[...r.reason].length<=160&&valid(r.prior_balance_cents)&&valid(r.resulting_balance_cents)&&
  r.prior_balance_cents+r.amount_cents===r.resulting_balance_cents&&valid(r.prior_revision)&&
  r.resulting_revision===r.prior_revision+1&&revision(r,r.resulting_revision)&&positive(r.granted_at),'Invalid credit grant');
 for(const r of t.paper_credit_approval)check(['pending','approved','denied','suspended'].includes(r.status)&&positive(r.revision)&&
  positive(r.requested_at)&&r.updated_at>=r.requested_at&&[r.financing_cents,r.short_cents,r.borrow_cents].every(x=>
    valid(x,100000000)&&(r.status==='approved'||x===0)),'Invalid credit approval');
 for(const r of t.paper_margin_policy)check(creditSymbols.has(r.symbol)&&[r.financing,r.margin_short,r.borrow].every(flag)&&
  valid(r.revision)&&valid(r.updated_at),'Invalid margin policy');
 for(const r of t.paper_daytrade_policy)check(creditSymbols.has(r.symbol)&&flag(r.enabled)&&valid(r.revision)&&valid(r.updated_at),'Invalid day-trade policy');
 for(const name of ['paper_margin_policy_audit','paper_margin_risk_audit','paper_credit_approval_audit']){
  for(const r of t[name])check(positive(r.revision)&&positive(r.at)&&(!('symbol' in r)||creditSymbols.has(r.symbol))&&
   object(parse(r.payload,name)),'Invalid history in '+name);
 }
 for(const r of t.paper_margin_orders){
  const nonMarket=['credit_topup','sbl_topup','borrow_return'].includes(r.action);
  check(marginActions.has(r.action)&&creditSymbols.has(r.symbol)&&positive(r.quantity)&&r.quantity<=100000&&
   (nonMarket?r.price_cents===null&&r.quote_at===null:price(r.price_cents)&&positive(r.quote_at)&&r.quote_at<=r.executed_at)&&
   positive(r.executed_at)&&revision(r)&&hex64(r.confirmation_hash)&&object(parse(r.payload,'margin receipt')),'Invalid margin order');
 }
 for(const r of t.paper_daytrade_positions)check(creditSymbols.has(r.symbol)&&date(r.day)&&valid(r.quantity,100000)&&
  valid(r.collateral_cents)&&valid(r.proceeds_cents)&&(r.quantity>0||r.collateral_cents===0&&r.proceeds_cents===0),'Invalid day-trade balances');
 for(const r of t.paper_daytrade_orders)check(creditSymbols.has(r.symbol)&&['sell_first','cover'].includes(r.side)&&
  positive(r.quantity)&&price(r.price_cents)&&positive(r.quote_at)&&r.executed_at>=r.quote_at&&date(r.opened_day)&&
  valid(r.intraday_qty,r.quantity)&&revision(r),'Invalid day-trade order');
 for(const r of t.exchange_issuance)check(symbols.has(r.symbol)&&positive(r.quantity)&&r.quantity<=100000&&price(r.ipo_price_cents)&&
  r.cost_cents===r.quantity*r.ipo_price_cents&&price(r.reference_price_cents)&&positive(r.reference_at)&&r.issued_at>=r.reference_at&&
  revision(r,r.resulting_revision)&&r.issuer_login==='linheng0310','Invalid issuance');
 for(const r of t.exchange_orders)check(symbols.has(r.symbol)&&orderSide(r.side)&&r.quantity<=100000&&valid(r.remaining,r.quantity)&&
  price(r.price_cents)&&['open','filled','canceled'].includes(r.status)&&positive(r.created_at)&&r.updated_at>=r.created_at,'Invalid limit order');
 for(const r of t.exchange_trades)check(price(r.price_cents)&&positive(r.quantity)&&positive(r.at)&&valid(r.match_no)&&
  valid(r.intraday_qty,r.quantity),'Invalid trade');
 for(const r of t.exchange_short_positions)check(symbols.has(r.symbol)&&valid(r.quantity,100000)&&valid(r.proceeds_cents,10000000000000)&&
  (r.quantity===0?r.proceeds_cents===0:r.proceeds_cents>=r.quantity),'Invalid short balances');
 for(const r of t.exchange_short_orders)check(['short','cover'].includes(r.intent),'Invalid short intent');
}

function add(total,key,amount){
 const next=total[key]+amount;
 check(Number.isSafeInteger(next),'Unsafe ledger total');
 total[key]=next;
}
// Check the complete issuance history independently of the live account state.
// No shareholder identities or event IDs are copied into the aggregate audit.
function validateCapital(t,positions){
 const orders=new Map(t.exchange_orders.map(x=>[x.order_id,x]));
 const special=new Set(t.exchange_short_orders.map(x=>x.order_id));
 const initial=new Map(t.exchange_issuance.map(x=>[x.symbol,x]));
 const ids=new Set(t.exchange_issuance.map(x=>x.issue_id));
 const account=new Map(t.paper_accounts.map(x=>[x.account_id,x]));
 const owner=t.exchange_issuance[0]?.account_id;
 for(const ipo of t.exchange_issuance)check(ipo.account_id===owner&&
  ipo.ipo_price_cents===(ipo.symbol==='NAGI2'?5408:10000),'Invalid initial issuer or price');
 const holdings=owner?parse(account.get(owner).positions_json,'positions'):{};
 const fills=new Map();
 for(const f of t.exchange_trades){
  if(!fills.has(f.buy_order))fills.set(f.buy_order,[]);
  fills.get(f.buy_order).push(f);
 }
 const events=[...t.exchange_capital_events].sort((a,b)=>a.resulting_revision-b.resulting_revision);
 unique([...t.exchange_issuance,...events],['account_id','resulting_revision'],'capital history');
 for(const p of Object.values(positions))Object.assign(p,{treasury:0,treasuryCostCents:0,inventory:0,increased:0});
 for(const e of events){
  const ipo=initial.get(e.symbol),p=positions[e.symbol],n=e.quantity;
  check(ipo&&ipo.account_id===e.account_id&&!ids.has(e.event_id)&&
   /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(e.event_id)&&
   valid(e.prior_revision)&&e.prior_revision>=ipo.resulting_revision&&
   e.resulting_revision===e.prior_revision+1&&e.resulting_revision<=account.get(e.account_id)?.revision&&
   e.created_at>=ipo.issued_at&&positive(e.requested)&&e.requested<=100000&&positive(n)&&n<=e.requested&&
   valid(e.cost_cents)&&['increase','buyback','release'].includes(e.action),'Invalid capital operation');
  if(e.action!=='buyback')check(e.requested===n&&!orders.has(e.event_id),'Unexpected order on stock movement');
  if(e.action!=='release')check(price(e.price_cents)&&price(e.reference_price_cents)&&positive(e.reference_at)&&
    e.reference_at<=e.created_at,'Invalid capital reference');
  if(e.action==='increase'){
   check(e.price_cents===ipo.ipo_price_cents&&e.cost_cents===n*e.price_cents,'Invalid secondary issuance basis');
   add(p,'issued',n);add(p,'increased',n);
   check(valid(p.issued,100000000),'Issued shares exceed limit');
  }else if(e.action==='buyback'){
   const o=orders.get(e.event_id),trades=fills.get(e.event_id)||[];
   check(o?.side==='buy'&&!special.has(e.event_id)&&o.symbol===e.symbol&&o.account_id===e.account_id&&
    trades.length<=20&&e.requested<=p.issued-p.treasury&&o.updated_at===e.created_at&&
    o.price_cents===e.price_cents&&o.created_at===e.created_at&&o.quantity===e.requested&&o.quantity-o.remaining===n&&
    o.status===(o.remaining===0?'filled':'canceled')&&e.price_cents*100>=95*e.reference_price_cents&&
    e.price_cents*100<=105*e.reference_price_cents,'Invalid repurchase order');
   let cost=0;
   for(const f of trades){
    const ask=orders.get(f.sell_order);
    check(!special.has(f.sell_order)&&ask.created_seq<o.created_seq&&ask.price_cents===f.price_cents&&
     f.price_cents*100>=95*e.reference_price_cents&&f.seq===o.created_seq&&f.at===o.created_at,'Invalid repurchase fill');
    cost+=f.quantity*f.price_cents;
   }
   check(e.cost_cents===cost&&cost>0&&cost<=e.price_cents*n,'Invalid repurchase basis');
   add(p,'treasury',n);add(p,'treasuryCostCents',cost);
   check(p.treasury<=p.issued&&valid(p.treasuryCostCents),'Treasury exceeds issued shares');
  }else{
   check(e.price_cents===0&&e.reference_at===0&&e.reference_price_cents===0&&n<=p.treasury&&
    e.cost_cents===Number(BigInt(p.treasuryCostCents)*BigInt(n)/BigInt(p.treasury)),'Invalid treasury release');
   p.treasury-=n;p.treasuryCostCents-=e.cost_cents;
  }
 }
 for(const o of t.exchange_orders){
  if(o.side==='sell'&&o.status==='open'&&!special.has(o.order_id)&&owner===o.account_id)
   add(positions[o.symbol],'inventory',o.remaining);
 }
 for(const [symbol,p] of Object.entries(positions)){
  add(p,'inventory',holdings[symbol]?.quantity??0);
  p.outstanding=p.issued-p.treasury;
  p.circulating=Math.max(0,p.outstanding-p.inventory);
  p.untracked=Math.max(0,p.inventory-p.outstanding);
 }
}

function summarize(t,legacy){
 const positions=Object.fromEntries([...symbols].map(s=>[s,{available:0,reserved:0,costCents:0,reservedCostCents:0,
  short:0,coverReserved:0,shortProceedsCents:0,coverProceedsCents:0,daytrade:0,margin:0,issued:0}]));
 const total={accounts:t.paper_accounts.length,receipts:t.paper_legacy_receipts.length,balanceCents:0,realizedCents:0,
  receiptCents:0,creditGrantsCents:0,reservedCashCents:0,shortProceedsCents:0,coverProceedsCents:0,
  marginCollateralCents:0,marginLoanCents:0,marginInterestCents:0,daytradeCollateralCents:0,daytradeProceedsCents:0,
  openOrders:0,trades:t.exchange_trades.length,tradeVolume:0,tradeNotionalCents:0,positions};
 for(const a of t.paper_accounts){
  add(total,'balanceCents',a.balance_cents);
  add(total,'realizedCents',a.realized_cents);
  for(const [s,p] of Object.entries(parse(a.positions_json,'positions'))){
   add(positions[s],'available',p.quantity);
   add(positions[s],'costCents',p.costCents);
  }
 }
 for(const r of t.paper_legacy_receipts)add(total,'receiptCents',r.amount_cents);
 for(const r of t.paper_credit_grants)add(total,'creditGrantsCents',r.amount_cents);
 for(const r of t.exchange_issuance)add(positions[r.symbol],'issued',r.quantity);
 for(const r of t.exchange_short_positions){
  add(positions[r.symbol],'short',r.quantity);
  add(positions[r.symbol],'shortProceedsCents',r.proceeds_cents);
  add(total,'shortProceedsCents',r.proceeds_cents);
 }
 const intent=new Map(t.exchange_short_orders.map(h=>[h.order_id,h]));
 for(const r of t.exchange_orders){
  if(r.status!=='open')continue;
  total.openOrders++;
  add(total,'reservedCashCents',r.reserved_cash);
  const h=intent.get(r.order_id),p=positions[r.symbol];
  if(h?.intent==='cover'){
   add(p,'coverReserved',r.remaining);
   add(p,'coverProceedsCents',h.held_cents);
   add(total,'coverProceedsCents',h.held_cents);
  }else if(r.side==='sell'&&!h){
   const held=lots(parse(r.reserved_lots,'sell escrow'));
   add(p,'reserved',held.quantity);add(p,'reservedCostCents',held.cost);
  }
 }
 for(const r of t.exchange_trades){
  add(total,'tradeVolume',r.quantity);
  add(total,'tradeNotionalCents',r.quantity*r.price_cents);
 }
 for(const r of t.paper_daytrade_positions){
  add(positions[r.symbol],'daytrade',r.quantity);
  add(total,'daytradeCollateralCents',r.collateral_cents);
  add(total,'daytradeProceedsCents',r.proceeds_cents);
 }
 for(const r of t.paper_margin_state){
  const m=parse(r.state_json,'margin state');
  add(total,'marginCollateralCents',m.creditExtra);add(total,'marginCollateralCents',m.sblExtra);
  for(const lot of m.lots){
   add(positions[lot.symbol],'margin',lot.quantity);
   add(total,'marginCollateralCents',lot.collateral);
   add(total,'marginLoanCents',lot.loan);add(total,'marginInterestCents',lot.interest);
  }
 }
 if(!legacy)validateCapital(t,positions);
 return total;
}
// A canonical row is private. Do not log, expose or save it to public storage.
const normalized=(name,rows)=>rows.map(row=>JSON.stringify(COLUMNS[name].map(k=>row[k]))).sort();
export function canonicalRows(name,rows){
 checkTable(name,rows);
 return normalized(name,rows);
}
export function validateSnapshot(snapshot,legacy=false){
 const counts=validateRows(snapshot),t=snapshot.tables;
 validateAccounts(t);validateFeeds(t);validateConstraints(t);validateEscrow(t);validateRecognition(t);
 if(legacy)check(counts.exchange_capital_events===0,'Unexpected events in an old snapshot');
 return {counts,totals:summarize(t,legacy)};
}
export function compareSnapshots(source,destination){
 const result=validateSnapshot(source),other=validateSnapshot(destination);
 for(const name of TABLES){
  check(result.counts[name]===other.counts[name],'Row counts differ in '+name);
  const left=normalized(name,source.tables[name]),right=normalized(name,destination.tables[name]);
  check(left.every((v,i)=>v===right[i]),'Rows differ in '+name);
 }
 check(JSON.stringify(result.totals)===JSON.stringify(other.totals),'Ledger totals differ');
 return result;
}
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))),
 b=>b.toString(16).padStart(2,'0')).join('');
// Legacy verification is only for a stored V33.1 digest at the staging site.
// It never accepts an omitted table from the source or ignores an event.
export async function auditSnapshot(snapshot,legacy=false){
 const {counts,totals}=validateSnapshot(snapshot,legacy),hashes={};
 // Bound temporary allocations to one table at a time. Newlines inside
 // column values are escaped by JSON.stringify and cannot split a row.
 for(const name of TABLES){
  if(legacy&&name==='exchange_capital_events')continue;
  const rows=normalized(name,snapshot.tables[name]);
  hashes[name]=await sha(name+'\n'+rows.join('\n'));
 }
 const pinned={...counts};
 if(legacy)delete pinned.exchange_capital_events;
 const sha256=await sha(JSON.stringify({schema:legacy?LEGACY_SCHEMA_SHA256:SCHEMA_SHA256,counts:pinned,totals,hashes}));
 return {counts,totals,hashes,sha256};
}

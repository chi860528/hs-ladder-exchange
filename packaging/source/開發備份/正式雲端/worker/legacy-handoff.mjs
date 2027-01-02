// Historical cutover code for the original trading Worker. Keep its frozen
// validation and transfer protocol isolated from the native account runtime.
const beforeLedgerRequest=(()=>{
const mod_channel=(()=>{
// The sender is the existing trading service. Only a service signature on a
// fresh, single-purpose message is accepted. Never accept credentials in URLs.
const target='https://hs-global-indices.chi860528.workers.dev';
const source='https://nagi-market-live.bloomycocoa1024.chatgpt.site';
const actionPath='/api/ledger-transfer/v1';
const utf=new TextEncoder();
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const checkKey=(id,key)=>sha('hs-transfer-v1:'+id+':'+key);
const digest=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const verifyId=id=>typeof id==='string'&&/^hs159-[a-f0-9]{32}$/.test(id);
const signInput=raw=>utf.encode('hs-authorized-d1-transfer-v1\n'+source+'\n'+target+actionPath+'\n'+raw);
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
async function readSmall(req,max){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')||+req.headers.get('content-length')>max||!req.body)throw Error('body');
 const reader=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let n=0,text='';
 for(;;){
  const r=await reader.read();if(r.done)break;
  n+=r.value.length;if(n>max){await reader.cancel();throw Error('size')}
  text+=decoder.decode(r.value,{stream:true});
 }
 return text+decoder.decode();
}

return {target,source,actionPath,sha,checkKey,digest,verifyId,signInput,reply,readSmall};})();
const mod_validation=(()=>{
// Portable validation for a frozen D1 ledger. No Node APIs, SQL, IO or network.
// Column order and primary keys are pinned to trade/drizzle/0000 through 0014.
// Every column not explicitly marked as text is an integer.
const SCHEMA_SHA256='a6a880afa93ca57d8ca9db2ebf9a0a3ecd42b6aedde467c33fe051318a42e5af';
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
const TABLES=Object.freeze(Object.keys(schema));
const list=(name,key)=>Object.freeze(schema[name][key]?.split(' ')??[]);
const index=key=>Object.freeze(Object.fromEntries(TABLES.map(n=>[n,list(n,key)])));
const COLUMNS=index('columns'),PRIMARY_KEYS=index('key');
const TEXT=index('text'),NULLABLE=index('nullable');
const encoder=new TextEncoder();

const symbols=new Set(['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10']);
const hex64=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const valid=(n,max=100000000000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const textValue=x=>typeof x==='string'&&x.isWellFormed()&&!x.includes('\0');
const exact=(x,names)=>object(x)&&Object.keys(x).length===names.length&&names.every(k=>Object.hasOwn(x,k));
class Invalid extends Error {}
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
  ipo.ipo_price_cents===marketRules.ipo[ipo.symbol],'Invalid initial issuer or price');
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
function canonicalRows(name,rows){
 checkTable(name,rows);
 return normalized(name,rows);
}
function validateSnapshot(snapshot,legacy=false){
 const counts=validateRows(snapshot),t=snapshot.tables;
 validateAccounts(t);validateFeeds(t);validateConstraints(t);validateEscrow(t);validateRecognition(t);
 if(legacy)check(counts.exchange_capital_events===0,'Unexpected events in an old snapshot');
 return {counts,totals:summarize(t,legacy)};
}
function compareSnapshots(source,destination){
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
async function auditSnapshot(snapshot,legacy=false){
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

return {TABLES,COLUMNS,Invalid,auditSnapshot,compareSnapshots};})();
const mod_freeze=(()=>{
// Source D1 only. Export the ledger via TABLES, never this private journal.
// All state changes are atomic with their guards. Old Worker instances and
// requests already past an HTTP check must also obey the database boundary.
const {TABLES}=mod_validation;

const journal='hs_source_write_gate';
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(id);
const latest='SELECT attempt,source_id,phase FROM '+journal+' ORDER BY attempt DESC LIMIT 1';
const phase='(SELECT phase FROM '+journal+' ORDER BY attempt DESC LIMIT 1)';
const gate="BEGIN SELECT RAISE(ABORT,'source ledger is locked'); END";
const reject="BEGIN SELECT RAISE(ABORT,'invalid source transition'); END";

// Each freeze gets a new, never-reusable id. Thawing updates just its phase.
// Guard the journal as well, including INSERT OR REPLACE and direct deletes.
const definitions=[
 `CREATE TABLE ${journal} (
  attempt INTEGER PRIMARY KEY CHECK(attempt>0),
  source_id TEXT NOT NULL UNIQUE CHECK(length(source_id) BETWEEN 1 AND 128 AND source_id NOT GLOB '*[^a-zA-Z0-9_.:-]*'),
  phase TEXT NOT NULL CHECK(phase IN ('original','frozen','retired'))
 )`,
 `CREATE TRIGGER ${journal}_start BEFORE INSERT ON ${journal}
  WHEN NEW.phase IS NOT 'frozen'
    OR NEW.attempt IS NOT (SELECT coalesce(max(attempt),0)+1 FROM ${journal})
    OR EXISTS (SELECT 1 FROM ${journal} WHERE phase<>'original' OR source_id=NEW.source_id)
  ${reject}`,
 `CREATE TRIGGER ${journal}_finish BEFORE UPDATE ON ${journal}
  WHEN OLD.phase IS NOT 'frozen' OR NEW.phase NOT IN ('original','retired')
    OR NEW.source_id IS NOT OLD.source_id OR NEW.attempt IS NOT OLD.attempt
    OR OLD.attempt IS NOT (SELECT max(attempt) FROM ${journal})
  ${reject}`,
 `CREATE TRIGGER ${journal}_keep BEFORE DELETE ON ${journal} ${reject}`,
 ...TABLES.flatMap(table=>['INSERT','UPDATE','DELETE'].map(op=>
  `CREATE TRIGGER ${journal}_${table}_${op} BEFORE ${op} ON ${table} WHEN ${phase} IS NOT 'original' ${gate}`))
];

// Read the catalog explicitly. A failed read, partial installation, missing
// journal row or missing trigger is never interpreted as an unfrozen ledger.
const expected=new Set(definitions);
const catalog="SELECT sql FROM sqlite_master WHERE lower(name) GLOB '"+journal+"*'";
async function inspect(db){
 const r=await db.prepare(catalog).all();
 if(!r||r.success===false||r.error||!Array.isArray(r.results))throw Error('source catalog unavailable');
 if(!r.results.length)return {phase:'original',source_id:null,attempt:0};
 const installed=new Set(r.results.map(v=>v.sql));
 if(installed.size!==expected.size||[...expected].some(sql=>!installed.has(sql)))
  throw Error('source write guards incomplete');
 const row=await db.prepare(latest).first();
 if(!row||!validId(row.source_id)||!Number.isSafeInteger(row.attempt)||row.attempt<1||
    !['original','frozen','retired'].includes(row.phase))throw Error('invalid source state');
 return row;
}
const visible=row=>({phase:row.phase,sourceId:row.phase==='original'?null:row.source_id});
async function sourceState(db){
 return visible(await inspect(db));
}

async function advanceSource(db,sourceId,from,to){
 if(!validId(sourceId)||!(from==='original'&&to==='frozen'||
    from==='frozen'&&(to==='original'||to==='retired')))throw Error('invalid source transition');
 const before=await inspect(db);
 // A delivery retry can acknowledge an already committed transition, but
 // cannot resurrect a used id, unlock a later attempt, or undo retirement.
 if(before.phase===to&&before.source_id===sourceId)return visible(before);
 if(before.phase!==from||(from==='frozen'&&before.source_id!==sourceId))
  throw Error('source transition conflict');
 const statements=[];
 if(from==='original'){
  if(!before.attempt)for(const sql of definitions)statements.push(db.prepare(sql));
  // The attempt counter and unique source id also prevent a stale reader
  // from committing after a different transfer has frozen and thawed.
  statements.push(db.prepare(`INSERT INTO ${journal}(attempt,source_id,phase) VALUES(?,?,'frozen')`)
   .bind(before.attempt+1,sourceId));
 }else{
  statements.push(db.prepare(`UPDATE ${journal} SET phase=? WHERE attempt=? AND source_id=? AND phase='frozen'`)
   .bind(to,before.attempt,sourceId));
 }
 const output=await db.batch(statements);
 if(!Array.isArray(output)||output.length!==statements.length||
    output.some(r=>!r||r.error||r.success===false)||output.at(-1)?.meta?.changes!==1)
  throw Error('source transition not confirmed');
 const after=await inspect(db);
 if(after.phase!==to||after.source_id!==sourceId)throw Error('source transition not confirmed');
 return visible(after);
}

return {sourceState,advanceSource};})();
const mod_ddl=(()=>{
// Generated from the pinned 15 trade/drizzle migrations. See the DDL parity test.
// The source ledger contains the exchange_state singleton. Restore triggers last.
const DDL=Object.freeze([
`CREATE TABLE market_feed (id INTEGER PRIMARY KEY CHECK(id = 1), quote_at INTEGER NOT NULL, synced_at INTEGER NOT NULL, payload TEXT NOT NULL);`,
`CREATE TABLE holder_feed (id INTEGER PRIMARY KEY CHECK(id = 1), synced_at INTEGER NOT NULL, payload TEXT NOT NULL);`,
`CREATE TABLE paper_accounts (
 account_id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 0, balance_cents INTEGER NOT NULL CHECK(balance_cents>=0),
 positions_json TEXT NOT NULL, realized_cents INTEGER NOT NULL DEFAULT 0, last_order_id TEXT, created_at INTEGER NOT NULL
);`,
`CREATE TABLE paper_orders (
 account_id TEXT NOT NULL, order_id TEXT NOT NULL, symbol TEXT NOT NULL, side TEXT NOT NULL CHECK(side IN ('buy','sell')),
 quantity INTEGER NOT NULL CHECK(quantity>0), price_cents INTEGER NOT NULL CHECK(price_cents>0),
 quote_at INTEGER NOT NULL, executed_at INTEGER NOT NULL, realized_cents INTEGER NOT NULL,
 revision INTEGER NOT NULL, intraday_qty INTEGER NOT NULL DEFAULT 0, intraday_realized_cents INTEGER NOT NULL DEFAULT 0, reverse_symbol TEXT, reverse_quantity INTEGER, reverse_price_cents INTEGER, reverse_quote_at INTEGER, PRIMARY KEY (account_id,order_id)
);`,
`CREATE INDEX paper_orders_recent ON paper_orders(account_id,revision DESC);`,
`CREATE TABLE recognition_settings (
 id INTEGER PRIMARY KEY CHECK(id=1), paused INTEGER NOT NULL DEFAULT 1 CHECK(paused IN(0,1)), reason TEXT NOT NULL DEFAULT '券商尚未開放', revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0
);`,
`CREATE TABLE recognition_requests (
 account_id TEXT NOT NULL, id TEXT NOT NULL, symbol TEXT NOT NULL CHECK(symbol IN('NAGI','NAGIR','NAGIL')), action TEXT NOT NULL CHECK(action IN('reduce','close','swap')), quantity INTEGER NOT NULL CHECK(quantity>0),
 status TEXT NOT NULL CHECK(status IN('pending','processing','executed','rejected','failed','canceled')), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(account_id,id)
);`,
`CREATE INDEX recognition_queue ON recognition_requests(status,created_at);`,
`CREATE UNIQUE INDEX recognition_active ON recognition_requests(account_id,symbol) WHERE status IN('pending','processing');`,
`CREATE TABLE recognition_audit (
 account_id TEXT NOT NULL, request_id TEXT NOT NULL, status TEXT NOT NULL, changed_at INTEGER NOT NULL, reason TEXT NOT NULL, PRIMARY KEY(account_id,request_id,status)
);`,
`CREATE TABLE paper_credit_grants (
 account_id TEXT NOT NULL, grant_id TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK(amount_cents>0 AND amount_cents<=10000000 AND amount_cents%100=0),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 160), prior_balance_cents INTEGER NOT NULL CHECK(prior_balance_cents>=0), resulting_balance_cents INTEGER NOT NULL CHECK(resulting_balance_cents>=0),
 prior_revision INTEGER NOT NULL CHECK(prior_revision>=0), resulting_revision INTEGER NOT NULL CHECK(resulting_revision=prior_revision+1),
 granted_at INTEGER NOT NULL, PRIMARY KEY(account_id,grant_id), UNIQUE(grant_id), CHECK(resulting_balance_cents=prior_balance_cents+amount_cents)
);`,
`CREATE INDEX paper_credit_recent ON paper_credit_grants(account_id,granted_at DESC,grant_id);`,
`CREATE TABLE paper_margin_state (
 account_id TEXT PRIMARY KEY, state_json TEXT NOT NULL, last_revision INTEGER NOT NULL, updated_at INTEGER NOT NULL,
 FOREIGN KEY(account_id) REFERENCES paper_accounts(account_id)
);`,
`CREATE TABLE paper_margin_orders (
 account_id TEXT NOT NULL, order_id TEXT NOT NULL, action TEXT NOT NULL, symbol TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity>0), price_cents INTEGER, quote_at INTEGER,
 executed_at INTEGER NOT NULL, revision INTEGER NOT NULL, confirmation_hash TEXT NOT NULL,
 payload TEXT NOT NULL, PRIMARY KEY(account_id,order_id), UNIQUE(account_id,revision)
);`,
`CREATE INDEX paper_margin_recent ON paper_margin_orders(account_id,revision DESC);`,
`CREATE TABLE paper_margin_policy (
 symbol TEXT PRIMARY KEY CHECK(symbol IN ('NAGI','NAGIR','NAGI2')),
 financing INTEGER NOT NULL CHECK(financing IN (0,1)), margin_short INTEGER NOT NULL CHECK(margin_short IN (0,1)),
 borrow INTEGER NOT NULL CHECK(borrow IN (0,1)), revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0
);`,
`CREATE TABLE paper_margin_policy_audit (
 symbol TEXT NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(symbol,revision)
);`,
`CREATE TABLE paper_margin_risk_audit (
 account_id TEXT NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL, marker TEXT NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(account_id,revision)
);`,
`CREATE TABLE paper_daytrade_policy (
 symbol TEXT PRIMARY KEY CHECK(symbol IN('NAGI','NAGIR','NAGI2')), enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)), revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0
);`,
`CREATE TABLE paper_daytrade_positions (
 account_id TEXT NOT NULL,symbol TEXT NOT NULL,day TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>=0),
 collateral_cents INTEGER NOT NULL CHECK(collateral_cents>=0),proceeds_cents INTEGER NOT NULL CHECK(proceeds_cents>=0),
 PRIMARY KEY(account_id,symbol),CHECK(quantity>0 OR (collateral_cents=0 AND proceeds_cents=0))
);`,
`CREATE TABLE paper_daytrade_orders (
 account_id TEXT NOT NULL,order_id TEXT NOT NULL UNIQUE,symbol TEXT NOT NULL,side TEXT NOT NULL CHECK(side IN('sell_first','cover')),
 quantity INTEGER NOT NULL CHECK(quantity>0),price_cents INTEGER NOT NULL CHECK(price_cents>0),quote_at INTEGER NOT NULL,executed_at INTEGER NOT NULL,
 opened_day TEXT NOT NULL,realized_cents INTEGER NOT NULL,intraday_qty INTEGER NOT NULL CHECK(intraday_qty>=0),revision INTEGER NOT NULL,
 PRIMARY KEY(account_id,order_id)
);`,
`CREATE INDEX paper_daytrade_recent ON paper_daytrade_orders(account_id,revision DESC);`,
`CREATE TABLE paper_credit_approval (
 account_id TEXT PRIMARY KEY,
 status TEXT NOT NULL CHECK(status IN ('pending','approved','denied','suspended')),
 financing_cents INTEGER NOT NULL DEFAULT 0 CHECK(financing_cents>=0),
 short_cents INTEGER NOT NULL DEFAULT 0 CHECK(short_cents>=0),
 borrow_cents INTEGER NOT NULL DEFAULT 0 CHECK(borrow_cents>=0),
 revision INTEGER NOT NULL DEFAULT 0,
 requested_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 reason TEXT NOT NULL DEFAULT '',
 FOREIGN KEY(account_id) REFERENCES paper_accounts(account_id)
);`,
`CREATE TABLE paper_credit_approval_audit (
 account_id TEXT NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(account_id,revision)
);`,
`CREATE TABLE paper_legacy_migration (
 id INTEGER PRIMARY KEY CHECK(id=1), plan_hash TEXT NOT NULL UNIQUE, source_hash TEXT NOT NULL,
 base_points INTEGER NOT NULL CHECK(base_points=100), accounts INTEGER NOT NULL CHECK(accounts>0),
 total_cents INTEGER NOT NULL CHECK(total_cents>0), confirmed_at INTEGER NOT NULL
);`,
`CREATE TABLE paper_legacy_receipts (
 account_id TEXT PRIMARY KEY, plan_hash TEXT NOT NULL, long_shares INTEGER NOT NULL CHECK(long_shares>=0),
 inverse_shares INTEGER NOT NULL CHECK(inverse_shares>=0), amount_cents INTEGER NOT NULL CHECK(amount_cents>0),
 applied_at INTEGER, resulting_balance_cents INTEGER, resulting_revision INTEGER
);`,
`CREATE TABLE paper_identity (
 account_id TEXT PRIMARY KEY, login TEXT NOT NULL, verified_at INTEGER NOT NULL
);`,
`ALTER TABLE paper_legacy_migration ADD COLUMN basis_version INTEGER NOT NULL DEFAULT 1 CHECK(basis_version IN(1,2));`,
`ALTER TABLE paper_legacy_migration ADD COLUMN long_price_cents INTEGER;`,
`ALTER TABLE paper_legacy_migration ADD COLUMN inverse_price_cents INTEGER;`,
`ALTER TABLE paper_legacy_migration ADD COLUMN leveraged_price_cents INTEGER;`,
`ALTER TABLE paper_legacy_receipts ADD COLUMN leveraged_shares INTEGER NOT NULL DEFAULT 0 CHECK(leveraged_shares>=0);`,
`CREATE TABLE exchange_state (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL DEFAULT 0, marker TEXT);`,
`CREATE TABLE exchange_orders (
 order_id TEXT PRIMARY KEY,account_id TEXT NOT NULL,symbol TEXT NOT NULL CHECK(symbol IN('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 side TEXT NOT NULL CHECK(side IN('buy','sell')),quantity INTEGER NOT NULL CHECK(quantity>0),remaining INTEGER NOT NULL CHECK(remaining>=0 AND remaining<=quantity),
 price_cents INTEGER NOT NULL CHECK(price_cents>0),status TEXT NOT NULL CHECK(status IN('open','filled','canceled')),
 reserved_cash INTEGER NOT NULL DEFAULT 0 CHECK(reserved_cash>=0),reserved_lots TEXT NOT NULL DEFAULT '[]',created_at INTEGER NOT NULL,created_seq INTEGER NOT NULL,updated_at INTEGER NOT NULL
);`,
`CREATE INDEX exchange_book_index ON exchange_orders(symbol,status,side,price_cents,created_seq);`,
`CREATE INDEX exchange_owner_index ON exchange_orders(account_id,status,created_seq DESC);`,
`CREATE TABLE exchange_trades (
 id TEXT PRIMARY KEY,symbol TEXT NOT NULL,price_cents INTEGER NOT NULL CHECK(price_cents>0),quantity INTEGER NOT NULL CHECK(quantity>0),
 at INTEGER NOT NULL,seq INTEGER NOT NULL,match_no INTEGER NOT NULL,buy_order TEXT NOT NULL,sell_order TEXT NOT NULL,
 buy_account TEXT NOT NULL,sell_account TEXT NOT NULL,seller_realized_cents INTEGER NOT NULL,intraday_qty INTEGER NOT NULL,intraday_realized_cents INTEGER NOT NULL
);`,
`CREATE INDEX exchange_trade_recent ON exchange_trades(symbol,seq DESC,at DESC);`,
`CREATE TABLE exchange_issuance (
 symbol TEXT PRIMARY KEY CHECK(symbol IN('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 issue_id TEXT NOT NULL UNIQUE,account_id TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>0 AND quantity<=100000),
 ipo_price_cents INTEGER NOT NULL CHECK(ipo_price_cents>0),cost_cents INTEGER NOT NULL CHECK(cost_cents=quantity*ipo_price_cents),
 reference_price_cents INTEGER NOT NULL CHECK(reference_price_cents>0),reference_at INTEGER NOT NULL,
 issued_at INTEGER NOT NULL,resulting_revision INTEGER NOT NULL,issuer_login TEXT NOT NULL CHECK(issuer_login='linheng0310')
);`,
`CREATE TABLE exchange_short_positions (
 account_id TEXT NOT NULL,
 symbol TEXT NOT NULL CHECK(symbol IN ('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 0 AND 100000),
 proceeds_cents INTEGER NOT NULL CHECK(proceeds_cents BETWEEN 0 AND 10000000000000),
 CHECK((quantity=0 AND proceeds_cents=0) OR (quantity>0 AND proceeds_cents>=quantity)),
 PRIMARY KEY(account_id,symbol)
);`,
`CREATE TABLE exchange_short_orders (
 order_id TEXT PRIMARY KEY,
 intent TEXT NOT NULL CHECK(intent IN ('short','cover')),
 held_cents INTEGER NOT NULL CHECK(held_cents>=0 AND (intent='cover' OR held_cents=0))
);`,
`CREATE TABLE exchange_cover_results (
 trade_id TEXT PRIMARY KEY,
 realized_cents INTEGER NOT NULL
);`,
`CREATE TABLE exchange_capital_events (
 event_id TEXT PRIMARY KEY NOT NULL,
 symbol TEXT NOT NULL CHECK(symbol IN('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 account_id TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN('increase','buyback','release')),
 requested INTEGER NOT NULL CHECK(requested BETWEEN 1 AND 100000),
 quantity INTEGER NOT NULL CHECK(quantity>0 AND quantity<=requested),
 price_cents INTEGER NOT NULL CHECK(price_cents>=0),
 cost_cents INTEGER NOT NULL CHECK(cost_cents>=0),
 reference_price_cents INTEGER NOT NULL CHECK(reference_price_cents>=0),
 reference_at INTEGER NOT NULL CHECK(reference_at>=0),
 created_at INTEGER NOT NULL CHECK(created_at>0),
 prior_revision INTEGER NOT NULL CHECK(prior_revision>=0),
 resulting_revision INTEGER NOT NULL CHECK(resulting_revision=prior_revision+1),
 UNIQUE(account_id,resulting_revision),
 CHECK((action='buyback' AND price_cents>0 AND cost_cents>0 AND cost_cents<=quantity*price_cents)
    OR (action='increase' AND quantity=requested AND price_cents>0 AND cost_cents=quantity*price_cents)
    OR (action='release' AND quantity=requested AND price_cents=0))
);`
]);
const TRIGGERS=Object.freeze([
`CREATE TRIGGER recognition_audit_new AFTER INSERT ON recognition_requests BEGIN
 INSERT INTO recognition_audit(account_id,request_id,status,changed_at,reason) VALUES(NEW.account_id,NEW.id,NEW.status,NEW.updated_at,NEW.reason);
END;`,
`CREATE TRIGGER recognition_audit_change AFTER UPDATE OF status ON recognition_requests WHEN NEW.status<>OLD.status BEGIN
 INSERT INTO recognition_audit(account_id,request_id,status,changed_at,reason) VALUES(NEW.account_id,NEW.id,NEW.status,NEW.updated_at,NEW.reason);
END;`
]);

return {DDL,TRIGGERS};})();
const mod_d1=(()=>{
// Callers must suspend all mutating routes before final transfer. A D1 batch
// provides a consistent read, not a persistent write lock on the source.
const {TABLES,COLUMNS,Invalid,auditSnapshot,compareSnapshots}=mod_validation;
const {DDL,TRIGGERS}=mod_ddl;

const maxBinds=100;
const check=(ok,message)=>{if(!ok)throw new Invalid(message)};
const hex64=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const capitalTable='exchange_capital_events';
const capitalDDL=DDL.find(sql=>sql.startsWith('CREATE TABLE '+capitalTable+' '));
const legacyTables=TABLES.filter(n=>n!==capitalTable);
const managed=[...TABLES,'exchange_cutover','transfer_audit'];
const triggerWhere="type='trigger' AND tbl_name IN ("+managed.map(n=>"'"+n+"'").join(',')+")";
const verificationSQL=[
 'SELECT * FROM exchange_cutover',
 'SELECT * FROM transfer_audit',
 'SELECT name,sql FROM sqlite_master WHERE '+triggerWhere+' ORDER BY name'
];

async function batch(db,statements,message){
 let output;
 try{output=await db.batch(statements)}catch{throw new Invalid(message)}
 check(Array.isArray(output)&&output.length===statements.length&&output.every(r=>r&&!r.error&&r.success!==false),message);
 return output;
}
function one(rows,label){
 check(Array.isArray(rows)&&rows.length===1&&rows[0],'Expected one '+label+' row');
 return rows[0];
}
async function read(db,staged,legacy=false){
 const names=legacy?legacyTables:TABLES;
 const reads=names.map(name=>'SELECT * FROM '+name);
 const countsSQL='SELECT '+names.map(name=>'(SELECT COUNT(*) FROM '+name+') AS '+name).join(',');
 const sql=[...reads,countsSQL,...(staged?verificationSQL:[])];
 const result=await batch(db,sql.map(s=>db.prepare(s)),'D1 ledger read failed');
 const tables={},counts=one(result[names.length].results,'count');
 check(Object.keys(counts).length===names.length,'Incomplete D1 counts');
 for(const [i,name] of names.entries()){
  const rows=result[i].results;
  check(Array.isArray(rows)&&counts[name]===rows.length,'Row count mismatch in '+name);
  tables[name]=rows;
 }
 if(legacy){tables[capitalTable]=[];counts[capitalTable]=0}
 const snapshot={tables,counts,frozen:true};
 if(!staged)return {snapshot};
 const [cutover,audit,triggers]=result.slice(names.length+1).map(r=>r.results);
 const marker=one(cutover,'cutover'),digest=one(audit,'transfer audit');
 check(Object.keys(marker).length===6&&marker.id===1&&marker.source_id===staged.sourceId&&
  marker.key_check===staged.keyCheck&&marker.confirmed_at===0&&marker.account_count===counts.paper_accounts&&
  marker.receipt_count===counts.paper_legacy_receipts,'Cutover marker mismatch or target active');
 check(digest.id===1&&hex64(digest.sha256),'Missing transfer digest');
 check(triggers?.length===2&&triggers[0].name==='recognition_audit_change'&&triggers[1].name==='recognition_audit_new'&&
  triggers.every(t=>TRIGGERS.some(sql=>sql.slice(0,-1)===t.sql)),'Missing or changed recognition triggers');
 return {snapshot,sha256:digest.sha256,triggers};
}

async function readSnapshot(db){
 return (await read(db,null)).snapshot;
}

// Only an inactive rehearsal bearing the exact previous digest can use the
// 28-table read path. Original-site exports are always strict 29-table reads.
async function auditStaged(db,staged){
 const [catalog]=await batch(db,[db.prepare("SELECT name,sql FROM sqlite_master WHERE name='exchange_capital_events' COLLATE NOCASE")],'D1 schema read failed');
 check(Array.isArray(catalog.results),'Missing D1 schema');
 const missing=catalog.results.length===0;
 check(missing||catalog.results.length===1&&catalog.results[0].sql===capitalDDL.slice(0,-1),'Unexpected capital schema');
 const prior=await read(db,staged,missing);
 let legacy=missing,previous=await auditSnapshot(prior.snapshot,legacy);
 // A separately applied 0014 migration can also leave an *empty* new table
 // alongside the signed 28-table digest. Never ignore a nonempty table.
 if(!missing&&previous.sha256!==prior.sha256&&previous.counts[capitalTable]===0){
  previous=await auditSnapshot(prior.snapshot,true);legacy=true;
 }
 check(previous.sha256===prior.sha256,'Staged ledger has changed');
 return {prior,previous,legacy,missing};
}

// All preconditions run inside the atomic write batch. SQLite evaluates only
// the selected CASE arm. abs(INT64_MIN) aborts the batch on a failed condition.
const guard=where=>'SELECT CASE WHEN '+where+' THEN 1 ELSE abs(-9223372036854775808) END AS require_match';
const freshSQL=guard("NOT EXISTS(SELECT 1 FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' AND name <> '_cf_KV')");
const markerDDL='CREATE TABLE exchange_cutover(id INTEGER PRIMARY KEY, source_id TEXT, account_count INTEGER, receipt_count INTEGER, confirmed_at INTEGER, key_check TEXT)';
const auditDDL='CREATE TABLE transfer_audit(id INTEGER PRIMARY KEY, sha256 TEXT NOT NULL)';
// A left-associated chain of 50 predicates can exceed the Worker's SQL
// expression depth. Balance the tree without changing parameter order.
function conjunction(terms){
 if(terms.length===1)return terms[0];
 const mid=terms.length>>1;
 return '('+conjunction(terms.slice(0,mid))+' AND '+conjunction(terms.slice(mid))+')';
}
const countsMatch=conjunction(TABLES.map(name=>'(SELECT count(*) FROM '+name+')=?'));
const markerSQL=`INSERT INTO exchange_cutover(id,source_id,account_count,receipt_count,confirmed_at,key_check)
 VALUES(CASE WHEN ${countsMatch} THEN 1 ELSE abs(-9223372036854775808) END,?,?,?,0,?)`;
const stagedSQL=guard(`(SELECT count(*) FROM exchange_cutover)=1
 AND EXISTS(SELECT 1 FROM exchange_cutover WHERE id=1 AND confirmed_at=0 AND source_id=? AND key_check=? AND account_count=? AND receipt_count=?)
 AND (SELECT count(*) FROM transfer_audit)=1 AND EXISTS(SELECT 1 FROM transfer_audit WHERE id=1 AND sha256=?)
 AND (SELECT count(*) FROM sqlite_master WHERE ${triggerWhere})=2
 AND EXISTS(SELECT 1 FROM sqlite_master WHERE ${triggerWhere} AND sql=?)
 AND EXISTS(SELECT 1 FROM sqlite_master WHERE ${triggerWhere} AND sql=?)
 AND ${countsMatch}`);
const orderedCounts=counts=>TABLES.map(n=>counts[n]);
function addRows(db,statements,tables,verify){
 for(const name of TABLES){
  const rows=tables[name],names=COLUMNS[name],step=Math.floor(maxBinds/names.length);
  const match='EXISTS(SELECT 1 FROM '+name+' WHERE '+conjunction(names.map(k=>k+' IS ?'))+')';
  const insert='INSERT INTO '+name+'('+names.join(',')+') VALUES ';
  const values='('+names.map(()=>'?').join(',')+')';
  for(let i=0;i<rows.length;i+=step){
   const group=rows.slice(i,i+step);
   const args=group.flatMap(row=>names.map(k=>row[k]));
   const sql=verify?guard(conjunction(group.map(()=>match))):insert+group.map(()=>values).join(',');
   statements.push(db.prepare(sql).bind(...args));
  }
 }
}
async function transfer(db,snapshot,meta,refresh){
 const {sourceId,keyCheck,sha256}=meta??{};
 check(typeof sourceId==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(sourceId)&&hex64(keyCheck)&&hex64(sha256),'Invalid transfer metadata');
 check(snapshot?.sourceId===undefined||snapshot.sourceId===sourceId,'Source ID mismatch');
 check(snapshot?.keyCheck===undefined||snapshot.keyCheck===keyCheck,'Key check mismatch');
 // Keep input stable across asynchronous digest calls and D1 IO.
 const source=structuredClone({tables:snapshot?.tables,counts:snapshot?.counts,frozen:snapshot?.frozen});
 const result=await auditSnapshot(source);
 check(result.sha256===sha256,'Source digest mismatch');
 const {counts}=result,staged={sourceId,keyCheck},statements=[];
 if(refresh){
  const {prior,previous,missing}=await auditStaged(db,staged);
  // No IF NOT EXISTS: any unexpected concurrent DDL fails the same transaction
  // that checks the old rows and replaces them with the frozen source.
  if(missing)statements.push(db.prepare(capitalDDL));
  statements.push(db.prepare(stagedSQL).bind(sourceId,keyCheck,previous.counts.paper_accounts,
   previous.counts.paper_legacy_receipts,previous.sha256,...prior.triggers.map(t=>t.sql),...orderedCounts(previous.counts)));
  // Check values as well as counts. A direct update after the audit read
  // could otherwise leave a stale hash and unchanged row counts.
  addRows(db,statements,prior.snapshot.tables,true);
  const clear=['DROP TRIGGER recognition_audit_new','DROP TRIGGER recognition_audit_change',
   ...[...TABLES].reverse().map(n=>'DELETE FROM '+n),'DELETE FROM exchange_cutover WHERE id=1','DELETE FROM transfer_audit WHERE id=1'];
  for(const sql of clear)statements.push(db.prepare(sql));
 }else{
  for(const sql of [freshSQL,...DDL,markerDDL,auditDDL])statements.push(db.prepare(sql));
 }
 addRows(db,statements,source.tables,false);
 // The original recognition history is already present. Restore triggers
 // last to prevent replay from synthesizing duplicate audit records.
 for(const sql of TRIGGERS)statements.push(db.prepare(sql));
 statements.push(db.prepare(markerSQL).bind(...orderedCounts(counts),sourceId,counts.paper_accounts,counts.paper_legacy_receipts,keyCheck));
 statements.push(db.prepare('INSERT INTO transfer_audit(id,sha256) VALUES(1,?)').bind(sha256));
 await batch(db,statements,refresh?'Staged refresh failed or concurrent change':'D1 install failed or target database not empty');
 // Never trigger another write or activation on readback failure. A committed
 // target remains disabled (confirmed_at=0) pending independent verification.
 const destination=await read(db,staged);
 check(destination.sha256===sha256,'Transfer digest mismatch');
 compareSnapshots(source,destination.snapshot);
 return result;
}
async function installSnapshot(db,snapshot,meta){
 return transfer(db,snapshot,meta,false);
}
async function refreshStaged(db,snapshot,meta){
 return transfer(db,snapshot,meta,true);
}

return {readSnapshot};})();
const mod_controller=(()=>{
// Controller stays on the source Worker. Only an authorized operator can request
// a signed server-to-server transfer to the one fixed Workers deployment.
// All responses are receipts. Neither rows nor runtime credentials are returned.
const {target,source,actionPath,sha,checkKey,digest,verifyId,signInput,reply,readSmall}=mod_channel;
const {Invalid,auditSnapshot}=mod_validation;
const {readSnapshot}=mod_d1;
const {sourceState,advanceSource}=mod_freeze;
class OpError extends Error{}
function demand(ok,msg){if(!ok)throw new OpError(msg)}
async function send(env,id,phase,op,extra={}){
 demand(digest(env.PUBLISH_KEY_SHA256)&&env.PUBLIC_BOOK_SIGNING_JWK,'source-config');
 const keyCheck=await checkKey(id,env.PUBLISH_KEY_SHA256);
 const body=JSON.stringify({sourceId:id,keyCheck,phase,op,capitalSchema:1,...extra,at:Date.now()});
 const key=await crypto.subtle.importKey('jwk',JSON.parse(env.PUBLIC_BOOK_SIGNING_JWK),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const proof=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,signInput(body)))));
 const r=await fetch(target+actionPath,{method:'POST',redirect:'error',signal:AbortSignal.timeout(28000),
  headers:{'content-type':'application/json','x-hs-transfer-signature':proof},body});
 const result=await r.json().catch(()=>null);
 demand(r.ok&&result?.ok===true,'destination-'+r.status+'-'+(/^[a-zA-Z0-9_. -]{1,92}$/.test(result?.error||'')?result.error:'unavailable'));
 return result;
}
// The six-issue cutover is a one-time operator check. Verify the receipt
// identifiers, trade links and per-account debts on the locked database.
// Only non-identifying totals may be returned in the operator receipt.
async function openingReceipt(env,snapshot,rec,opening){
 const t=snapshot.tables;
 const keys=['JS5','NAGI','NAGI2','NAGIR','SHAXY','TW10'];
 const rows=keys.map(symbol=>t.exchange_issuance.find(r=>r.symbol===symbol));
 demand(Object.keys(rec.counts).length===29&&t.exchange_issuance.length===6&&
  rows.every(x=>x?.quantity===100000)&&t.exchange_capital_events.every(x=>x.action!=='increase'),'opening-issues');
 const fingerprint=await sha(JSON.stringify(rows.map(x=>[x.symbol,x.issue_id,x.quantity,x.ipo_price_cents,x.issued_at])));
 demand(digest(opening)&&opening===fingerprint,'opening-receipts');
 const actual=await capitalSnapshot(env,null,false,true);
 const stocks=keys.map(symbol=>{
  const p=rec.totals.positions[symbol],c=actual.bySymbol[symbol];
  demand(c.reconciled&&p.issued===100000&&p.issued===c.issued&&p.treasury===c.treasury&&
    p.available===c.longHoldings&&p.reserved===c.sellReserved&&p.short+p.coverReserved===c.shortDebt&&
    p.available+p.reserved+p.treasury-p.short-p.coverReserved===p.issued&&
    p.shortProceedsCents+p.coverProceedsCents===c.shortProceedsCents,'opening-balance');
  return [symbol,p.issued,c.longHoldings,c.sellReserved,p.treasury,c.shortDebt,c.netShares,c.tradeVolume];
 });
 const early=t.exchange_trades.filter(f=>f.symbol==='TW10'&&f.at<rows[5].issued_at);
 demand(early.length===1&&early[0].quantity===999&&early[0].price_cents===9500&&
  t.exchange_short_orders.some(h=>h.order_id===early[0].sell_order&&h.intent==='short'),'opening-trade');
 return {stocks,issues:rows.length,orders:t.exchange_orders.length};
}
async function operate(env,{op,sourceId:id,expected,opening}){
 const db=env.DB;
 demand(verifyId(id),'transfer-id');
 const state=await sourceState(db);
 demand(!state.sourceId||state.sourceId===id,'wrong-transfer');
 const phase=state.phase;
 const remote=await send(env,id,phase,'check');
 const summary={phase,binding:remote.binding===true,keyReady:remote.keyReady===true,loginVerified:remote.loginVerified===true,
  active:remote.active===true,staged:remote.staged===true,sha256:remote.sha256};
 if(op==='check')return summary;
 demand(!remote.active,'active');
 if(op!=='restore')demand(remote.capitalSchema===1,'destination-upgrade-required');
 if(op==='freeze'){
  demand(phase==='original'&&summary.staged&&summary.keyReady&&summary.loginVerified&&digest(expected)&&expected===summary.sha256,'not-ready');
  const ch=await send(env,id,phase,'audit',{sha256:expected});
  demand(ch.keyReady&&ch.loginVerified&&ch.sha256===expected,'preflight');
  return advanceSource(db,id,'original','frozen');
 }
 if(op==='restore'){
  demand(phase==='frozen'&&expected===id,'not-frozen');
  return advanceSource(db,id,'frozen','original');
 }
 demand(['stage','sync','finalize','activate','audit'].includes(op),'action');
 if(op==='stage')demand(phase==='original'&&!summary.staged,'wrong-state');
 else if(op==='activate')demand(phase==='retired','not-retired');
 else if(op!=='audit')demand(phase==='frozen'&&summary.keyReady&&summary.loginVerified&&summary.staged,'not-frozen');
 // A rehearsal is a read transaction at a point in time. The real source
 // remains open until an independently verified freeze action.
 const snapshot=await readSnapshot(db),rec=await auditSnapshot(snapshot);
 const sha256=rec.sha256;
 const checked=opening?await openingReceipt(env,snapshot,rec,opening):{};
 if(op==='stage'||op==='sync'){
  const sent=await send(env,id,phase,op,{sha256,snapshot});
  demand(sent.sha256===sha256&&sent.accounts===rec.counts.paper_accounts&&sent.receipts===rec.counts.paper_legacy_receipts&&sent.tables===Object.keys(rec.counts).length,'receipt');
  return {...checked,phase,sha256,tables:sent.tables,accounts:sent.accounts,receipts:sent.receipts,openOrders:sent.openOrders,
   trades:rec.counts.exchange_trades,keyReady:sent.keyReady,verified:true};
 }
 if(op==='audit'&&phase==='original'){
  const report=await send(env,id,phase,'compare',{sha256:summary.sha256,hashes:rec.hashes});
  demand(report.sha256===summary.sha256&&Array.isArray(report.changed)&&report.changed.every(n=>Object.hasOwn(rec.hashes,n))&&
   (report.changed.length===0)===(sha256===summary.sha256),'comparison-failed');
  return {...summary,...checked,liveMatches:sha256===summary.sha256,changed:report.changed,accounts:rec.counts.paper_accounts,
   receipts:rec.counts.paper_legacy_receipts,openOrders:rec.totals.openOrders,trades:rec.counts.exchange_trades};
 }
 demand(digest(expected)&&sha256===expected&&summary.sha256===expected,'source-changed');
 const proof=await send(env,id,phase,'audit',{sha256});
 demand(proof.sha256===expected&&proof.keyReady&&proof.loginVerified,'not-ready');
 if(op==='audit')return {...summary,...checked,verified:true};
 if(op==='finalize'){
  const result=await advanceSource(db,id,'frozen','retired');
  demand(result.phase==='retired','not-retired');
 }
 const final=await sourceState(db);
 demand(final.phase==='retired'&&final.sourceId===id,'source-must-be-retired');
 const done=await send(env,id,'retired','activate',{sha256});
 demand(done.active===true&&done.sha256===sha256,'confirm-activation');
 return {...checked,active:true,phase:'retired',verified:true};
}
async function originalGuard(req,env){
 const u=new URL(req.url);
 if(u.origin!==source)return reply({error:'unavailable'},503);
 if(u.pathname===actionPath){
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.get('authorization')||'')?.[1];
  if(req.method!=='POST'||u.search||req.headers.has('origin')||req.headers.has('cookie')||!token||!digest(env.HS_HANDOFF_ADMIN_SHA256)||
    (await sha(token))!==env.HS_HANDOFF_ADMIN_SHA256)return reply({error:'forbidden'},403);
  try{return reply(await operate(env,JSON.parse(await readSmall(req,512))))}
  catch(e){return reply({error:e instanceof Invalid||e instanceof OpError?e.message:'operation-unavailable'},409)}
 }
 try{
  const {phase}=await sourceState(env.DB);
  if(phase==='original')return null;
  if(req.method==='GET'&&!u.pathname.startsWith('/api/')&&phase==='retired'){
   const path=['/holders','/book','/practice','/stock/NAGI','/stock/NAGIR'].includes(u.pathname)?u.pathname:'/stocks';
   const to=new URL(target+path);
   for(const k of ['symbol','side','view']){
    const v=u.searchParams.get(k);
    if(v&&/^(NAGI|NAGIL|NAGI2|NAGIR|JS5|TW10|SHAXY|trade|reports|credit|buy|sell|short|cover)$/.test(v))to.searchParams.set(k,v);
   }
   return new Response(null,{status:302,headers:{location:to.href,'referrer-policy':'no-referrer','cache-control':'no-store'}});
  }
  if(req.method==='GET'&&u.pathname==='/api/market')return null;
  return reply({error:phase==='retired'?'交易入口已移至全球站，請重新登入。':'帳務切換中，請勿重複送單。',workers:target+'/holders'},503);
 }catch{return reply({error:'暫時無法核對帳務狀態，未開放交易。'},503)}
}

return {originalGuard};})();
return mod_controller.originalGuard;})();

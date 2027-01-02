// One-time migration of frozen historic simulated observation ledger; not a Twitch redemption.
const LM_MAX=100000000000000;
const lmPrice=x=>Number.isSafeInteger(x)&&x>0&&x<=100000000;
const lmHex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const lmHash=async raw=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(raw))));
async function lmReceipt(env,k){const r=await env.DB.prepare('SELECT r.long_shares,r.inverse_shares,r.leveraged_shares,r.amount_cents,r.applied_at,r.resulting_balance_cents,r.resulting_revision,m.basis_version,m.long_price_cents,m.inverse_price_cents,m.leveraged_price_cents FROM paper_legacy_receipts r JOIN paper_legacy_migration m ON m.plan_hash=r.plan_hash WHERE r.account_id=?').bind(k).first();return r?.applied_at!=null?r:null}
async function lmPlan(x){
 if(x?.version!==2||!lmHex(x?.sourceHash)||!lmHex(x.planHash)||x.confirmed!==true||!Array.isArray(x.rows)||!x.rows.length||x.rows.length>1500)throw paperIssue('請使用新版IPO結轉工具；資料或確認不完整');
 const prices={long:x.prices?.long,inverse:x.prices?.inverse,leveraged:x.prices?.leveraged};if(!Object.values(prices).every(lmPrice))throw paperIssue('各商品上市價必須為有效正數');
 const rows=x.rows.map(r=>{if(!paperValidAccount(r.account)||r.account===BROKER_ACCOUNT_ID||!paperSafe(r.long)||!paperSafe(r.inverse)||!paperSafe(r.leveraged)||!paperSafe(r.long+r.inverse+r.leveraged)||r.long+r.inverse+r.leveraged===0)throw paperIssue('帳戶或剩餘股數不符');const cents=r.long*prices.long+r.inverse*prices.inverse+r.leveraged*prices.leveraged;if(!paperSafe(cents,LM_MAX)||cents===0)throw paperIssue('金額超過安全上限');return {account:r.account,long:r.long,inverse:r.inverse,leveraged:r.leveraged,cents}});
 const sorted=rows.slice().sort((a,b)=>a.account.localeCompare(b.account));if(new Set(rows.map(r=>r.account)).size!==rows.length||JSON.stringify(rows)!==JSON.stringify(sorted))throw paperIssue('帳戶重覆或順序不符');
 const total=rows.reduce((sum,r)=>sum+r.cents,0);if(!paperSafe(total,LM_MAX)||total<=0)throw paperIssue('結轉總額超過安全上限');
 const expected=await lmHash(JSON.stringify({version:2,prices,sourceHash:x.sourceHash,rows:rows.map(({account,long,inverse,leveraged})=>({account,long,inverse,leveraged}))}));if(expected!==x.planHash)throw paperIssue('預覽資料已變更，請重新確認',409);
 return {sourceHash:x.sourceHash,planHash:x.planHash,prices,rows,total};
}
async function lmStatus(env){const h=await env.DB.prepare('SELECT * FROM paper_legacy_migration WHERE id=1').first();if(!h)return null;const r=await env.DB.prepare('SELECT COUNT(*) n,COALESCE(SUM(amount_cents),0) total FROM paper_legacy_receipts WHERE plan_hash=? AND applied_at IS NOT NULL').bind(h.plan_hash).first();return {...h,applied:r.n,appliedCents:r.total}}
// Each private page takes a bounded account range. Recheck that range after
// reading escrow, so a fill or cancellation cannot duplicate or hide shares.
async function rosterRows(db,sql,...args){
 const page=await db.prepare(sql).bind(...args).all();
 if(page?.success===false||!Array.isArray(page?.results))throw Error('incomplete roster read');
 return page.results;
}
function rosterLocks(orders){
 const locks=new Map();
 for(const order of orders){
  if(!PAPER_SYMBOLS.includes(order.symbol)||!['sell','buy'].includes(order.side)||
    !paperSafe(order.reserved_cash)||!paperSafe(order.remaining)||!order.remaining)throw Error('invalid open order');
  const lots=obLotState(order);
  if(lots.some(l=>l.source==='issuance'))throw paperIssue('券商庫存分帳待核對',503);
  let record=locks.get(order.account_id);
  if(!record){record={cash:0,stock:new Map()};locks.set(order.account_id,record)}
  // The reserve of an unfilled short is cash. It is never held stock.
  record.cash+=order.reserved_cash;
  if(!paperSafe(record.cash,Number.MAX_SAFE_INTEGER))throw Error('invalid cash reserve');
  if(order.side!=='sell'||order.intent)continue;
  const held=record.stock.get(order.symbol)??{quantity:0,costCents:0};
  for(const lot of lots){held.quantity+=lot.quantity;held.costCents+=lot.costCents}
  record.stock.set(order.symbol,held);
 }
 return locks;
}
function rosterItem(row,escrow,login,receipt,quotes){
 if(!paperValidAccount(row.account_id)||row.account_id===BROKER_ACCOUNT_ID||!paperSafe(row.revision)||
  !paperSafe(row.balance_cents)||!Number.isSafeInteger(row.realized_cents)||
  receipt!==null&&!paperSafe(receipt))throw Error('invalid account row');
 const pos=paperPositionMap(row.positions_json),positions=[];
 if(Object.values(pos).some(p=>p.lots.some(l=>l.source==='issuance')))throw paperIssue('券商庫存分帳待核對',503);
 let shares=0,costCents=0,marketCents=0;
 for(const symbol of PAPER_SYMBOLS){
  const p=pos[symbol],held=escrow?.stock.get(symbol),reservedQuantity=held?.quantity??0,
   reservedCostCents=held?.costCents??0,availableQuantity=p?.quantity??0;
  const quantity=reservedQuantity+availableQuantity,cost=(p?.costCents??0)+reservedCostCents;
  if(!quantity)continue;
  const price=quotes[symbol]?.cents,mark=paperSafe(price)&&price>0&&paperSafe(price*quantity)?price*quantity:null;
  shares+=quantity;costCents+=cost;
  if(!Number.isSafeInteger(shares)||!Number.isSafeInteger(costCents))throw Error('invalid position sum');
  marketCents=mark===null||marketCents===null||!Number.isSafeInteger(marketCents+mark)?null:marketCents+mark;
  positions.push({symbol,quantity,reservedQuantity,availableQuantity,reservedCostCents,costCents:cost,marketCents:mark});
 }
 return {accountRef:row.account_id,login,balanceCents:row.balance_cents,reservedCashCents:escrow?.cash??0,
  realizedCents:row.realized_cents,migratedCents:receipt,costCents,marketCents,
  unrealizedCents:marketCents===null?null:marketCents-costCents,positions,shares};
}
async function paperRoster(req,env){
 let code='ROSTER_AUTH';
 try{
  if(req.method!=='GET'||!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
  const params=new URL(req.url).searchParams,after=params.get('after')||'';
  if(after&&!paperValidAccount(after))throw paperIssue('游標不符');
  const size=params.get('limit')==='12'?12:50,db=env.DB;
  const now=paperTime(),snapshot={};
  for(let attempt=0;attempt<2;attempt++){
   code='ROSTER_ACCOUNTS';
   const all=await rosterRows(db,'SELECT account_id,balance_cents,realized_cents,revision,positions_json FROM paper_accounts WHERE account_id>? AND account_id<>? ORDER BY account_id LIMIT ?',after,BROKER_ACCOUNT_ID,size+1);
   if(!all.length)return paperReply({items:[],nextAfter:null,asOf:now,warnings:[],version:'V33.7'});
   const page=all.slice(0,size),upper=page.at(-1).account_id,ids=page.map(r=>r.account_id);
   const paramsSQL='('+ids.map(()=>'?').join(',')+')';
   const warnings=new Set();
   // Names and old receipts are metadata only. If either read fails, keep
   // all current accounts, mark the missing data and never invent a balance.
   let names=new Map(),receipts=null;
   try{
    for(const {account_id,login} of await rosterRows(db,'SELECT account_id,login FROM paper_identity WHERE account_id IN '+paramsSQL,...ids)){
     if(typeof login==='string'&&/^[A-Za-z0-9_]{1,30}$/.test(login))names.set(account_id,login);
     else warnings.add('ROSTER_NAMES');
    }
   }catch{warnings.add('ROSTER_NAMES')}
   try{
    receipts=new Map((await rosterRows(db,'SELECT account_id,amount_cents FROM paper_legacy_receipts WHERE applied_at IS NOT NULL AND account_id IN '+paramsSQL,...ids)).map(r=>[r.account_id,r.amount_cents]));
   }catch{warnings.add('ROSTER_ARCHIVE')}
   code='ROSTER_ORDERS';
   // Read raw lots instead of expanding json_each and summing a joined
   // order multiple times. Use exactly the same escrow checks as the book.
   const orders=await rosterRows(db,obSelect+"WHERE o.status='open' AND o.account_id IN "+paramsSQL,...ids);
   code='ROSTER_SNAPSHOT';
   const latest=await rosterRows(db,'SELECT account_id,revision FROM paper_accounts WHERE account_id>? AND account_id<=? AND account_id<>? ORDER BY account_id LIMIT ?',after,upper,BROKER_ACCOUNT_ID,size+1);
   if(latest.length!==page.length||page.some((a,i)=>a.account_id!==latest[i].account_id||a.revision!==latest[i].revision))continue;
   code='ROSTER_ESCROW';
   const locks=rosterLocks(orders);
   code='ROSTER_POSITIONS';
   const quotes=Object.fromEntries(await Promise.all(PAPER_SYMBOLS.map(async k=>{try{return [k,await paperQuote(env,k,now,snapshot)]}catch{return [k,null]}})));
   const items=page.map(r=>rosterItem(r,locks.get(r.account_id),names.get(r.account_id)??null,receipts?(receipts.get(r.account_id)??0):null,quotes));
   return paperReply({items,nextAfter:all.length>size?upper:null,asOf:now,warnings:[...warnings],version:'V33.7'});
  }
  throw paperIssue('股東名冊正在更新，請稍後重新整理',409);
 }catch(e){
  if(e.paperStatus===503&&e.message==='券商庫存分帳待核對')code='ROSTER_SEPARATION';
  return paperReply({error:e.paperStatus?e.message:'股東名冊暫時無法核對',code},e.paperStatus||503);
 }
}
async function paperMigrationRoutes(req,env,path){
 if(path==='/api/paper/portfolio/broker')return paperRoster(req,env);
 if(path!=='/api/paper/migration/broker')return null;
 try{
 if(!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
 if(req.method==='GET')return paperReply({migration:await lmStatus(env),basisVersion:2});
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin)throw paperIssue('拒絕非授權同源操作',403);
 let x;try{x=await readLimited(req,240000)}catch{throw paperIssue('結轉格式異常')}
 const p=await lmPlan(x),old=await lmStatus(env);
 if(old){if(old.basis_version!==2)throw paperIssue("舊版固定100結轉已入帳，不能再次新增；請先核對已入帳明細",409);if(old.plan_hash!==p.planHash||old.source_hash!==p.sourceHash||old.accounts!==p.rows.length||old.total_cents!==p.total||old.applied!==old.accounts||old.appliedCents!==old.total_cents)throw paperIssue('已有不同或未完整確認的結轉，不得重複執行',409);return paperReply({ok:true,replayed:true,migration:old})}
 const now=Date.now(),data=JSON.stringify(p.rows),marker='legacy:'+p.planHash;
 // A single D1 transaction, all accounts checked and applied with a global immutable plan.
 // If old recognition is not paused, an open old request exists, or any balance
 // would exceed the cap, header creation and every conditional statement do nothing.
 const batch=await env.DB.batch([
  env.DB.prepare(`INSERT INTO paper_legacy_migration(id,plan_hash,source_hash,base_points,accounts,total_cents,confirmed_at,basis_version,long_price_cents,inverse_price_cents,leveraged_price_cents) SELECT 1,?,?,100,?,?,?,2,?,?,? WHERE COALESCE((SELECT paused FROM recognition_settings WHERE id=1),1)=1 AND NOT EXISTS (SELECT 1 FROM recognition_requests WHERE status='processing') AND NOT EXISTS (SELECT 1 FROM json_each(?) j LEFT JOIN paper_accounts a ON a.account_id=json_extract(j.value,'$.account') WHERE COALESCE(a.balance_cents,?) + json_extract(j.value,'$.cents') > ? OR COALESCE(a.revision,0)>=?) ON CONFLICT(id) DO NOTHING`).bind(p.planHash,p.sourceHash,p.rows.length,p.total,now,p.prices.long,p.prices.inverse,p.prices.leveraged,data,PAPER_INITIAL,LM_MAX,LM_MAX),
  env.DB.prepare(`UPDATE recognition_requests SET status='canceled',reason='舊認股已一次性結轉封存',updated_at=? WHERE status='pending' AND EXISTS(SELECT 1 FROM paper_legacy_migration WHERE id=1 AND plan_hash=?)`).bind(now,p.planHash),
  env.DB.prepare(`INSERT INTO paper_legacy_receipts(account_id,plan_hash,long_shares,inverse_shares,amount_cents,leveraged_shares) SELECT json_extract(value,'$.account'),?,json_extract(value,'$.long'),json_extract(value,'$.inverse'),json_extract(value,'$.cents'),json_extract(value,'$.leveraged') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM paper_legacy_migration WHERE id=1 AND plan_hash=?) ON CONFLICT(account_id) DO NOTHING`).bind(p.planHash,data,p.planHash),
  env.DB.prepare(`INSERT INTO paper_accounts(account_id,revision,balance_cents,positions_json,realized_cents,created_at) SELECT account_id,0,?,'{}',0,? FROM paper_legacy_receipts WHERE plan_hash=? AND applied_at IS NULL ON CONFLICT(account_id) DO NOTHING`).bind(PAPER_INITIAL,now,p.planHash),
  env.DB.prepare(`UPDATE paper_accounts SET balance_cents=balance_cents+(SELECT amount_cents FROM paper_legacy_receipts r WHERE r.account_id=paper_accounts.account_id AND r.plan_hash=? AND r.applied_at IS NULL),revision=revision+1,last_order_id=? WHERE account_id IN(SELECT account_id FROM paper_legacy_receipts WHERE plan_hash=? AND applied_at IS NULL) AND EXISTS(SELECT 1 FROM paper_legacy_migration WHERE id=1 AND plan_hash=?)`).bind(p.planHash,marker,p.planHash,p.planHash),
  env.DB.prepare(`UPDATE paper_legacy_receipts SET applied_at=?,resulting_balance_cents=(SELECT balance_cents FROM paper_accounts WHERE account_id=paper_legacy_receipts.account_id),resulting_revision=(SELECT revision FROM paper_accounts WHERE account_id=paper_legacy_receipts.account_id) WHERE plan_hash=? AND applied_at IS NULL AND EXISTS(SELECT 1 FROM paper_accounts WHERE account_id=paper_legacy_receipts.account_id AND last_order_id=?)`).bind(now,p.planHash,marker)
 ]);
 const h=await lmStatus(env);
 if(!h||h.plan_hash!==p.planHash||h.applied!==p.rows.length||h.appliedCents!==p.total)throw paperIssue('結轉未執行或未完整確認：檢查舊申請、舊認股暫停及餘額上限',409);
 return paperReply({ok:true,replayed:batch[0]?.meta?.changes!==1,migration:h});
 }catch(e){return paperReply({error:e.paperStatus?e.message:'結轉服務未確認；請保留原計畫後重新查詢'},e.paperStatus||503)}
}

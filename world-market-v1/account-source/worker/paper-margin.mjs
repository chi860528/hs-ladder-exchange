// FREE PAPER SIMULATION ONLY. Neither Blizzard Runestones, Twitch rewards, cash, nor real securities.
// TWSE-inspired capital/maintenance thresholds; virtual rates, simulated lending pool and
// continuous Hearthstone schedule are fictional. No automatic liquidation or synthetic execution.
const PM_DAY=86400000,PM_LIMIT=100000000000000,PM_POOL=100000;
const PM_KINDS=['financed','marginShort','borrowed','borrowShort'];
const PM_ACTIONS=['finance_buy','finance_sell','margin_short','margin_cover','borrow','borrow_sell','borrow_return','borrow_cover','credit_topup','sbl_topup'];
const PM_NAMES={finance_buy:'融資買進',finance_sell:'融資賣出／還款',margin_short:'融券賣出',margin_cover:'融券回補',borrow:'借券',borrow_sell:'借券賣出',borrow_return:'未賣借券歸還',borrow_cover:'借券買回並歸還',credit_topup:'信用交易補繳',sbl_topup:'借券補繳'};
const PM_RULES={unit:'交易所符文石',freeOnly:true,financeLoanPct:60,shortDepositPct:90,creditMaintenancePct:130,sblInitialPct:140,sblMaintenancePct:120,financeAnnualPct:6,marginShortAnnualPct:3,sblAnnualPct:3,commissionPct:.1425,syntheticPoolPerAccountSymbol:PM_POOL,referenceMaturityMonths:6,referenceMaturity:'自借款／借券起按台北日曆 6 個月參考到期，不自動展延或強制平倉；逾期須人工檢視。融券／借券賣出不是現股賣先買後當沖，得留倉，不偽造日終回補。',maintenanceNotice:'借券追繳期限為首次有效觀測不足日起兩個模擬營業日（台北週一至週五；不套用實際證交所假日日曆）。無自動強制平倉；行情不足或資金不敷，保留部位，暫停開倉並人工風險檢視。'};
const pmSafe=n=>Number.isSafeInteger(n)&&n>=0&&n<=PM_LIMIT;
const pmTimestamp=n=>Number.isSafeInteger(n)&&n>=PAPER_OPEN;
const pmChecked=n=>{if(!pmSafe(n))throw paperIssue('模擬金額超過安全上限',409);return n};
const pmRate=(amount,n,d,up=true)=>{if(!pmSafe(amount))throw Error('bad amount');const a=BigInt(amount)*BigInt(n),b=BigInt(d);return pmChecked(Number(up?(a+b-1n)/b:a/b))};
const pmFee=amount=>pmRate(amount,1425,1000000);
const pmPart=(n,q,total)=>q===total?n:pmRate(n,q,total,false);
function pmMaturity(at){
 const t=new Date(at+8*3600000),y=t.getUTCFullYear(),m=t.getUTCMonth(),d=t.getUTCDate();
 const maxDay=new Date(Date.UTC(y,m+7,0)).getUTCDate();
 return Date.UTC(y,m+6,Math.min(d,maxDay),t.getUTCHours(),t.getUTCMinutes(),t.getUTCSeconds(),t.getUTCMilliseconds())-8*3600000;
}
const pmGroup=k=>['financed','marginShort'].includes(k)?'credit':'sbl';
const pmOpening=a=>['finance_buy','margin_short','borrow','borrow_sell'].includes(a);
const pmTopup=a=>a==='credit_topup'||a==='sbl_topup';
const pmNonMarket=a=>pmTopup(a)||a==='borrow_return';
const pmPolicyField=a=>a==='finance_buy'?'financing':a==='margin_short'?'margin_short':a==='borrow'||a==='borrow_sell'?'borrow':null;
const pmNew=()=>({v:1,lots:[],creditExtra:0,sblExtra:0,notice:{credit:null,sbl:null}});
function pmState(raw){
 if(raw==null)return pmNew();
 const s=typeof raw==='string'?JSON.parse(raw):raw;
 if(s?.v!==1||!Array.isArray(s.lots)||!pmSafe(s.creditExtra)||!pmSafe(s.sblExtra)||!s.notice||!['credit','sbl'].every(k=>s.notice[k]===null||pmTimestamp(s.notice[k])))throw Error('invalid margin state');
 if(s.lots.length>1500)throw Error('too many margin lots');
 for(const l of s.lots){
  if(!PM_KINDS.includes(l.kind)||!PAPER_CREDIT_SYMBOLS.includes(l.symbol)||!pmSafe(l.quantity)||l.quantity<1||l.quantity>PM_POOL||
    !pmSafe(l.basis)||!pmSafe(l.interestBasis)||!pmSafe(l.interest)||!pmSafe(l.collateral)||!pmSafe(l.loan)||
    !pmTimestamp(l.openedAt)||!pmTimestamp(l.accruedThrough)||l.accruedThrough<l.openedAt||
    (l.accruedThrough-l.openedAt)%PM_DAY!==0)throw Error('invalid margin lot');
  if(l.kind==='financed'&&(l.loan>l.basis||l.interestBasis!==l.loan||l.collateral!==0)||l.kind!=='financed'&&l.loan!==0||['marginShort','borrowed'].includes(l.kind)&&l.interestBasis!==l.basis)throw Error('invalid credit balance');
 }
 for(const symbol of PAPER_CREDIT_SYMBOLS)if(s.lots.filter(l=>l.symbol===symbol).reduce((n,l)=>n+l.quantity,0)>PM_POOL)throw Error('excess credit quantity');
 for(const g of ['credit','sbl'])if(s[g+'Extra']&&!s.lots.some(l=>pmGroup(l.kind)===g))throw Error('dangling extra collateral');
 return s;
}
const pmClone=s=>JSON.parse(JSON.stringify(s));
function pmAccrue(original,now){
 if(!pmTimestamp(now))throw paperIssue('無有效模擬時間，不能計息或成交',409);
 const s=pmClone(pmState(original));
 for(const l of s.lots){
  if(l.accruedThrough>now||l.openedAt>now)throw paperIssue('持倉計息時間不一致，請聯絡券商檢視',409);
  const days=Math.floor((now-l.accruedThrough)/PM_DAY);
  if(!days)continue;
  // Per-lot whole-cent daily simple interest, based on fixed outstanding principal
  // or borrow reference notional, never compounded. Only completed verified 24h
  // intervals from stored server timestamps. A missing timestamp is not inferred.
  const perDay=pmRate(l.interestBasis,l.kind==='financed'?6:3,36500);
  l.interest=pmChecked(l.interest+pmChecked(perDay*days));l.accruedThrough+=days*PM_DAY;
 }
 return s;
}
function pmNextBusinessDays(at,n){
 if(!pmTimestamp(at))return null;
 let t=at;while(n>0){t+=PM_DAY;const d=new Date(t+8*3600000).getUTCDay();if(d!==0&&d!==6)n--}return t;
}
function pmRisk(s,quotes,now){
 let cn=s.creditExtra,cd=0,sn=s.sblExtra,sd=0,interest=0,creditInterest=0,sblInterest=0,missingCredit=false,missingSbl=false;
 const marks=[];let expired=false;
 for(const l of s.lots){
  const q=quotes[l.symbol]?.cents,market=pmSafe(q*l.quantity)&&Number.isSafeInteger(q)&&q>0?q*l.quantity:null;
  interest=pmChecked(interest+l.interest);if(pmGroup(l.kind)==='credit')creditInterest=pmChecked(creditInterest+l.interest);else sblInterest=pmChecked(sblInterest+l.interest);
  if(l.kind==='financed'){cd=pmChecked(cd+l.loan);if(market===null)missingCredit=true;else cn=pmChecked(cn+market)}
  else if(l.kind==='marginShort'){cn=pmChecked(cn+l.collateral+l.basis);if(market===null)missingCredit=true;else cd=pmChecked(cd+market)}
  else{sn=pmChecked(sn+l.collateral);if(market===null)missingSbl=true;else sd=pmChecked(sd+market)}
  const maturityAt=pmMaturity(l.openedAt),matured=now>=maturityAt;if(matured)expired=true;
  marks.push({...l,maturityAt,matured,marketCents:market,pnlCents:market===null?null:l.kind==='financed'?market-l.basis-l.interest:l.kind==='borrowed'?-l.interest:l.basis-market-l.interest});
 }
 const hasCredit=s.lots.some(l=>pmGroup(l.kind)==='credit'),hasSbl=s.lots.some(l=>pmGroup(l.kind)==='sbl');
 const ratio=(numerator,denominator,missing,has,minimum)=>({numeratorCents:missing?null:numerator,denominatorCents:missing?null:denominator,ratioPct:missing||!has||denominator===0?null:numerator/denominator*100,minimum,has,unknown:missing,below:!missing&&has&&denominator>0&&BigInt(numerator)*100n<BigInt(minimum)*BigInt(denominator)});
 const credit=ratio(cn,cd,missingCredit,hasCredit,130),sbl=ratio(sn,sd,missingSbl,hasSbl,120);
 return {credit,sbl,interestCents:interest,creditInterestCents:creditInterest,sblInterestCents:sblInterest,expired,blocked:expired||credit.unknown||sbl.unknown||credit.below||sbl.below,marks};
}
function pmNotice(s,risk,now){
 for(const group of ['credit','sbl']) {
  const r=risk[group];if(!r.has||(!r.unknown&&!r.below))s.notice[group]=null;
  else if(!r.unknown&&r.below&&s.notice[group]===null)s.notice[group]=now;
 }
 return s;
}
function pmNoticeView(s,risk,now){
 return Object.fromEntries(['credit','sbl'].map(group=>{
  const start=s.notice[group]??(risk[group].below?now:null);
  // Margin credit also provides a virtual two-weekday handling window. No
  // claim this replaces real broker-specific TWSE notification procedure.
  return [group,{...risk[group],noticeAt:start,recorded:s.notice[group]!==null,dueAt:start===null?null:pmNextBusinessDays(start,2),overdue:start!==null&&now>=pmNextBusinessDays(start,2)}];
 }));
}
// Personal eligibility is separate from product-wide enable flags.
// All limits are notional/principal in fictional exchange runestone cents.
const pmApprovalZero=()=>({status:'none',financing_cents:0,short_cents:0,borrow_cents:0,revision:0,requested_at:null,updated_at:null,reason:''});
const pmApprovalLimit=100000000; // 1,000,000 virtual points per facility; never real credit.
const pmApprovalFields=['financing_cents','short_cents','borrow_cents'];
function pmApprovalValid(r){
 if(!r)return pmApprovalZero();
 if(!['pending','approved','denied','suspended'].includes(r.status)||!pmSafe(r.revision)||r.revision<1||!pmApprovalFields.every(f=>pmSafe(r[f])&&r[f]<=pmApprovalLimit)||!Number.isSafeInteger(r.requested_at)||!Number.isSafeInteger(r.updated_at)||typeof r.reason!=='string'||r.reason.length>160||r.status!=='approved'&&pmApprovalFields.some(f=>r[f]!==0))throw Error('invalid credit approval');
 return {status:r.status,financing_cents:r.financing_cents,short_cents:r.short_cents,borrow_cents:r.borrow_cents,revision:r.revision,requested_at:r.requested_at,updated_at:r.updated_at,reason:r.reason};
}
const pmApproval=async(env,k)=>pmApprovalValid(await env.DB.prepare('SELECT * FROM paper_credit_approval WHERE account_id=?').bind(k).first());
function pmCreditUsage(s){
 return {financing_cents:s.lots.filter(l=>l.kind==='financed').reduce((n,l)=>pmChecked(n+l.loan),0),short_cents:s.lots.filter(l=>l.kind==='marginShort').reduce((n,l)=>pmChecked(n+l.basis),0),borrow_cents:s.lots.filter(l=>l.kind==='borrowed'||l.kind==='borrowShort').reduce((n,l)=>pmChecked(n+l.interestBasis),0)};
}
const pmApprovalField=a=>a==='finance_buy'?'financing_cents':a==='margin_short'?'short_cents':'borrow_cents';
function pmRequireIndividual(c,input,state){
 if(!pmOpening(input.action))return;
 const p=c.approval??pmApprovalZero(),f=pmApprovalField(input.action);
 if(p.status!=='approved'||p[f]<=0)throw paperIssue('請先免費申請個人信用戶並由券商核准此類額度',409);
 if(pmCreditUsage(state)[f]>p[f])throw paperIssue('超過個人已核准信用額度，請降低數量',409);
}
async function pmApprovalRoutes(req,env,path,now){
 if(path==='/api/paper/margin/approval/broker'){
  if(!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
  const after=new URL(req.url).searchParams.get('after')||'';if(after&&!paperValidAccount(after))throw paperIssue('游標不符');
  if(req.method==='GET'){
   const found=(await env.DB.prepare('SELECT * FROM paper_credit_approval WHERE account_id>? ORDER BY account_id LIMIT 101').bind(after).all()).results||[];
   return paperReply({items:found.slice(0,100).map(r=>({accountRef:r.account_id,...pmApprovalValid(r)})),nextAfter:found.length>100?found[99].account_id:null,limitCents:pmApprovalLimit});
  }
  if(req.method!=='POST')throw paperIssue('無此操作',405);
  let x;try{x=await readLimited(req,1800)}catch{throw paperIssue('格式錯誤')}
  if(!paperValidAccount(x?.account)||!pmSafe(x.revision)||x.revision<1||!['approved','denied','suspended'].includes(x.status)||!pmApprovalFields.every(f=>pmSafe(x[f])&&x[f]<=pmApprovalLimit)||typeof x.reason!=='string'||!x.reason.trim()||x.reason.trim().length>160||x.status!=='approved'&&pmApprovalFields.some(f=>x[f]!==0)||x.status==='approved'&&!pmApprovalFields.some(f=>x[f]>0))throw paperIssue('授信資料不符；核准至少一項額度，拒絕或停用時額度為0');
  const prev=await pmApproval(env,x.account),next=x.revision+1,reason=x.reason.trim();
  if(prev.status==='none'||prev.revision!==x.revision)throw paperIssue('申請已更新，請重新整理',409);
  const result=await env.DB.batch([
   env.DB.prepare('UPDATE paper_credit_approval SET status=?,financing_cents=?,short_cents=?,borrow_cents=?,revision=?,updated_at=?,reason=? WHERE account_id=? AND revision=?').bind(x.status,x.financing_cents,x.short_cents,x.borrow_cents,next,now,reason,x.account,x.revision),
   env.DB.prepare('INSERT OR IGNORE INTO paper_credit_approval_audit(account_id,revision,at,payload) SELECT ?,?,?,? FROM paper_credit_approval WHERE account_id=? AND revision=? AND updated_at=?').bind(x.account,next,now,JSON.stringify({status:x.status,financing_cents:x.financing_cents,short_cents:x.short_cents,borrow_cents:x.borrow_cents,reason}),x.account,next,now)
  ]);
  if(result[0]?.meta?.changes!==1)throw paperIssue('授信已更新，請重新讀取',409);
  return paperReply({ok:true,approval:await pmApproval(env,x.account)});
 }
 if(path==='/api/paper/margin/approval'&&req.method==='POST'){
  const k=await paperAuth(req,env,now),c=await pmContext(env,k);if(!c)throw paperIssue('請先開立免費模擬帳戶',409);
  let x;try{x=await readLimited(req,300)}catch{throw paperIssue('格式錯誤')}
  if(!pmSafe(x.revision)||x.confirmed!==true)throw paperIssue('請確認免費申請');
  const p=c.approval;if(p.revision!==x.revision||['pending','approved'].includes(p.status))throw paperIssue('已有申請／授信紀錄，請先向券商查詢',409);
  const next=p.revision+1,changes=await env.DB.batch([
   env.DB.prepare("INSERT INTO paper_credit_approval(account_id,status,financing_cents,short_cents,borrow_cents,revision,requested_at,updated_at,reason) SELECT ?,'pending',0,0,0,?,?,?,'' WHERE ?=0 OR EXISTS(SELECT 1 FROM paper_credit_approval WHERE account_id=? AND revision=? AND status IN ('denied','suspended')) ON CONFLICT(account_id) DO UPDATE SET status='pending',financing_cents=0,short_cents=0,borrow_cents=0,revision=excluded.revision,requested_at=excluded.requested_at,updated_at=excluded.updated_at,reason='' WHERE paper_credit_approval.revision=? AND paper_credit_approval.status IN ('denied','suspended')").bind(k,next,now,now,p.revision,k,p.revision,p.revision),
   env.DB.prepare('INSERT OR IGNORE INTO paper_credit_approval_audit(account_id,revision,at,payload) SELECT ?,?,?,? FROM paper_credit_approval WHERE account_id=? AND revision=? AND updated_at=?').bind(k,next,now,JSON.stringify({status:'pending'}),k,next,now)
  ]);
  if(changes[0]?.meta?.changes!==1)throw paperIssue('已提出申請，請重新整理',409);
  return paperReply({ok:true,approval:await pmApproval(env,k)});
 }
 return null;
}

async function pmContext(env,k){
 const row=await env.DB.prepare('SELECT a.*,m.state_json AS margin_json FROM paper_accounts a LEFT JOIN paper_margin_state m ON m.account_id=a.account_id WHERE a.account_id=?').bind(k).first();
 if(!row)return null;
 if(!paperSafe(row.balance_cents)||!paperSafe(row.revision)||!Number.isSafeInteger(row.realized_cents))throw Error('invalid paper account');
 return {...row,positions:paperPositionMap(row.positions_json),margin:pmState(row.margin_json),approval:await pmApproval(env,k)};
}
async function pmPolicies(env){
 const r=await env.DB.prepare('SELECT symbol,financing,margin_short,borrow,revision,updated_at FROM paper_margin_policy ORDER BY symbol').all(),p={};
 for(const x of r.results||[]){
  if(!PAPER_CREDIT_SYMBOLS.includes(x.symbol)||!['financing','margin_short','borrow'].every(f=>x[f]===0||x[f]===1)||!paperSafe(x.revision))throw Error('invalid margin policy');p[x.symbol]=x;
 }
 for(const symbol of PAPER_CREDIT_SYMBOLS)if(!p[symbol])p[symbol]={symbol,financing:0,margin_short:0,borrow:0,revision:0,updated_at:0};
 return p;
}
async function pmQuotes(env,s,now,symbol){
 const snapshot={},symbols=new Set(s.lots.map(x=>x.symbol));
 if(symbol)symbols.add(symbol);
 return Object.fromEntries(await Promise.all([...symbols].map(async k=>{
  try{return [k,await paperQuote(env,k,now,snapshot)]}catch{return [k,null]}
 })));
}
function pmRequireOpening(s,risk){
 if(risk.blocked)throw paperIssue('信用維持率不足、參考到期未結清或行情無有效估值，暫停所有增加風險的委託；可補繳或以有效行情減倉',409);
}
// Hook for the existing simple paper buy/reverse path. No holdings means no quote
// dependency; a credit position under maintenance/stale valuation blocks new buys too.
async function paperMarginBlocksRisk(env,k,now){
 const c=await pmContext(env,k);if(!c||c.margin.lots.length===0)return false;
 const s=pmAccrue(c.margin,now),q=await pmQuotes(env,s,now,null);return pmRisk(s,q,now).blocked;
}
async function paperMarginGuard(env,k,now){
 if(await paperMarginBlocksRisk(env,k,now))throw paperIssue('信用維持率不足、參考到期未結清或行情無有效估值，暫停所有增加風險的委託',409);
}
async function pmDaytradeGuard(env,k,input,now){
 if(pmOpening(input.action)&&await orderbookHasOpen(env,k))throw paperIssue("請先撤銷現股掛單，再新增信用部位",409);
 if(pmOpening(input.action)&&typeof daytradeHasOverdue==='function'&&await daytradeHasOverdue(env,k,now))throw paperIssue('賣先買後當沖未於截止前沖銷，須先處理未了結義務，不能增加信用風險',409);
}
function pmInput(x){
 if(x?.symbol==='NAGIL')x={...x,symbol:'NAGI2'};
 if(!PM_ACTIONS.includes(x?.action)||!PAPER_CREDIT_SYMBOLS.includes(x.symbol)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>PM_POOL)throw paperIssue('請輸入正確信用交易類型、商品及整數數量（補繳為整數符文石）');
 return {action:x.action,symbol:x.symbol,quantity:x.quantity};
}
function pmTake(s,kind,symbol,quantity){
 const available=s.lots.filter(l=>l.kind===kind&&l.symbol===symbol).reduce((n,l)=>n+l.quantity,0);
 if(available<quantity)throw paperIssue('可用信用持倉或借券不足，不能超賣、超還或超額回補',409);
 let remaining=quantity;const selected=[],next=[];
 for(const l of s.lots){
  if(!remaining||l.kind!==kind||l.symbol!==symbol){next.push(l);continue}
  const qty=Math.min(remaining,l.quantity),chunk={...l,quantity:qty},rest={...l,quantity:l.quantity-qty};
  for(const f of ['basis','interestBasis','interest','collateral','loan']){
   chunk[f]=pmPart(l[f],qty,l.quantity);rest[f]=l[f]-chunk[f];
  }
  selected.push(chunk);remaining-=qty;if(rest.quantity)next.push(rest);
 }
 s.lots=next;return selected;
}
function pmPlan(c,input,quotes,policy,now){
 const s=pmAccrue(c.margin,now),before=pmRisk(s,quotes,now);pmNotice(s,before,now);
 const {action,symbol,quantity}=input,q=quotes[symbol],top=pmTopup(action),noTrade=pmNonMarket(action),isOpening=pmOpening(action);
 if(isOpening){const f=pmPolicyField(action);if(!policy?.[f])throw paperIssue('券商尚未核准此商品的信用交易類型',409);pmRequireOpening(s,before)}
 if(!noTrade&&!q)throw paperIssue('目前沒有可成交的有效行情',409);
 let balance=c.balance_cents,realized=0,fee=0,interest=0,principal=0,collateral=0,amount=top?pmChecked(quantity*100):noTrade?0:pmChecked(quantity*q.cents);
 const send=n=>{if(!pmSafe(n))throw Error('invalid debit');if(balance<n)throw paperIssue('可用交易所符文石不足，不能產生負餘額；請減少數量或聯絡券商檢視',409);balance-=n};
 // A closing debit may be offset by collateral released below. Only the final net
 // balance can be committed. Opening debits still go through send() immediately.
 const receive=n=>{
  if(!Number.isSafeInteger(n)||!Number.isSafeInteger(balance+n))throw Error('invalid credit');
  balance+=n;
 };
 const lot=(kind,basis,interestBasis,loan=0,margin=0,openedAt=now,accruedThrough=now,int=0,qty=quantity)=>({kind,symbol,quantity:qty,basis,interestBasis,loan,collateral:margin,openedAt,accruedThrough,interest:int});
 const sum=(a,k)=>a.reduce((n,l)=>pmChecked(n+l[k]),0);
 if(isOpening&&action!=='borrow_sell'){
  const total=s.lots.filter(l=>l.symbol===symbol).reduce((n,l)=>n+l.quantity,0);
  if(total+quantity>PM_POOL)throw paperIssue('單帳戶商品模擬信用數量超過上限',409);
 }
 if(action==='finance_buy'){
  // TWSE-inspired maximum loan 60%; customer pays at least 40%.
  principal=pmRate(amount,60,100,false);fee=pmFee(amount);send(pmChecked(amount-principal+fee));realized=-fee;
  s.lots.push(lot('financed',amount,principal,principal));
 }else if(action==='finance_sell'){
  const a=pmTake(s,'financed',symbol,quantity);principal=sum(a,'loan');interest=sum(a,'interest');fee=pmFee(amount);
  receive(amount-principal-interest-fee);realized=amount-sum(a,'basis')-interest-fee;
 }else if(action==='margin_short'){
  // Broker synthetic borrow and sale occur together. Sale proceeds are locked,
  // and customer posts >=90% of sales proceeds as margin; no spendable proceeds.
  collateral=pmRate(amount,90,100);fee=pmFee(amount);send(pmChecked(collateral+fee));realized=-fee;
  s.lots.push(lot('marginShort',amount,amount,0,collateral));
 }else if(action==='margin_cover'){
  const a=pmTake(s,'marginShort',symbol,quantity);collateral=sum(a,'collateral');interest=sum(a,'interest');fee=pmFee(amount);
  receive(collateral+sum(a,'basis')-amount-interest-fee);realized=sum(a,'basis')-amount-interest-fee;
 }else if(action==='borrow'){
  // Independent securities lending: reserve >=140% of borrowed mark as cash
  // collateral; borrowed shares are NOT owned or usable as a cash holding.
  collateral=pmRate(amount,140,100);send(collateral);
  s.lots.push(lot('borrowed',amount,amount,0,collateral));
 }else if(action==='borrow_sell'){
  const a=pmTake(s,'borrowed',symbol,quantity);let got=0;
  for(const l of a){
   const sale=pmChecked(l.quantity*q.cents),needed=pmRate(sale,140,100),extra=Math.max(0,needed-l.collateral);got=pmChecked(got+extra);
   s.lots.push(lot('borrowShort',sale,l.interestBasis,0,pmChecked(l.collateral+extra),l.openedAt,l.accruedThrough,l.interest,l.quantity));
  }
  fee=pmFee(amount);send(pmChecked(got+fee));collateral=got;realized=-fee;
 }else if(action==='borrow_return'){
  const a=pmTake(s,'borrowed',symbol,quantity);collateral=sum(a,'collateral');interest=sum(a,'interest');receive(collateral-interest);realized=-interest;
 }else if(action==='borrow_cover'){
  const a=pmTake(s,'borrowShort',symbol,quantity);collateral=sum(a,'collateral');interest=sum(a,'interest');fee=pmFee(amount);
  receive(collateral+sum(a,'basis')-amount-interest-fee);realized=sum(a,'basis')-amount-interest-fee;
 }else if(top){
  const group=action==='credit_topup'?'credit':'sbl';if(!s.lots.some(l=>pmGroup(l.kind)===group))throw paperIssue('此類信用交易尚無部位，不需補繳',409);
  send(amount);s[group+'Extra']=pmChecked(s[group+'Extra']+amount);collateral=amount;
 }
 // Extra collateral remains locked until the matching entire portfolio is flat.
 for(const g of ['credit','sbl'])if(!s.lots.some(l=>pmGroup(l.kind)===g)&&s[g+'Extra']){receive(s[g+'Extra']);s[g+'Extra']=0;s.notice[g]=null}
 if(balance<0)throw paperIssue('可用交易所符文石不足，不能產生負餘額；請減少數量或聯絡券商檢視',409);
 if(s.lots.length>1500)throw paperIssue('模擬信用批次過多，請先減倉',409);
 const after=pmRisk(s,quotes,now);pmNotice(s,after,now);
 // Fresh new financing, short or borrow sell/borrow may not itself lower the
 // whole-account or SBL ratio below maintenance.
 if(isOpening)pmRequireIndividual(c,input,s);
 if(isOpening&&after.blocked)throw paperIssue('委託後的維持率不合格，請調整數量或補繳',409);
 if(!pmSafe(balance)||!Number.isSafeInteger(realized)||Math.abs(realized)>PM_LIMIT)throw paperIssue('模擬金額超出範圍',409);
 const summary={amountCents:amount,balanceCents:balance,cashChangeCents:balance-c.balance_cents,realizedDeltaCents:realized,feeCents:fee,interestCents:interest,principalCents:principal,collateralCents:collateral};
 return {state:s,summary,risk:pmNoticeView(s,after,now)};
}
const pmHash=async x=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(x)))));
const pmConfirm=(k,x)=>JSON.stringify({k,action:x.action,symbol:x.symbol,quantity:x.quantity,priceCents:x.priceCents??null,quoteAt:x.quoteAt??null,revision:x.revision,policyRevision:x.policyRevision,approvalRevision:x.approvalRevision,planHash:x.planHash,expiresAt:x.expiresAt});
function pmAssets(s,risk){
 let equity=s.creditExtra+s.sblExtra,unrealized=0;
 for(const l of risk.marks){
  if(l.marketCents===null)return {marginEquityCents:null,marginUnrealizedCents:null};
  equity+=l.kind==='financed'?l.marketCents-l.loan-l.interest:l.kind==='borrowed'?l.collateral-l.interest:l.collateral+l.basis-l.marketCents-l.interest;
  unrealized+=l.pnlCents;
 }
 if(!Number.isSafeInteger(equity)||!Number.isSafeInteger(unrealized)||Math.abs(equity)>PM_LIMIT||Math.abs(unrealized)>PM_LIMIT)throw Error('invalid margin assets');
 return {marginEquityCents:equity,marginUnrealizedCents:unrealized};
}
async function paperMarginAssets(env,k,expectedRevision,quotes,now){
 const c=await pmContext(env,k);if(!c||c.revision!==expectedRevision)return {marginEquityCents:null,marginUnrealizedCents:null};
 if(!c.margin.lots.length)return {marginEquityCents:0,marginUnrealizedCents:0};
 const s=pmAccrue(c.margin,now),risk=pmRisk(s,Object.fromEntries(quotes.map(q=>[q.symbol,q])),now);return pmAssets(s,risk);
}
async function pmView(env,c,k,now){
 const policies=await pmPolicies(env);
 if(!c)return {activated:false,unit:PM_RULES.unit,rules:PM_RULES,policy:policies};
 const s=c.margin.lots.length?pmAccrue(c.margin,now):pmClone(c.margin),quotes=await pmQuotes(env,s,now,null),risk=pmRisk(s,quotes,now);
 const result=await env.DB.prepare('SELECT order_id,action,symbol,quantity,price_cents,quote_at,executed_at,revision,payload FROM paper_margin_orders WHERE account_id=? ORDER BY revision DESC LIMIT 50').bind(k).all();
 return {activated:true,...pmAssets(s,risk),unit:PM_RULES.unit,rules:PM_RULES,policy:policies,accountCode:k.slice(-12),approval:c.approval,approvalUsage:pmCreditUsage(s),revision:c.revision,balanceCents:c.balance_cents,realizedCents:c.realized_cents,creditExtraCents:s.creditExtra,sblExtraCents:s.sblExtra,risk:{...pmNoticeView(s,risk,now),blocked:risk.blocked,expired:risk.expired,interestCents:risk.interestCents},lots:risk.marks,orders:(result.results||[]).map(o=>({...o,detail:JSON.parse(o.payload),payload:undefined}))};
}
async function paperMarginRoutes(req,env,path){
 if(!path.startsWith('/api/paper/margin/'))return null;
 try{
  const now=paperTime(),origin=new URL(req.url).origin;
  if(req.method==='POST'&&req.headers.get('origin')!==origin)throw paperIssue('拒絕跨站操作',403);
  // Read-only, last-recorded simulated risk queue. No raw Twitch IDs, no
  // balance/position mutation, and no claim that this is a fresh market mark.
  const approvalRoute=await pmApprovalRoutes(req,env,path,now);if(approvalRoute)return approvalRoute;
  if(path==='/api/paper/margin/risk-queue'){
   if(!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
   if(req.method!=='GET')throw paperIssue('風險名單僅供查閱',405);
   const cursor=new URL(req.url).searchParams.get('after')||'';if(cursor&&!paperValidAccount(cursor))throw paperIssue('風險名單游標不符');
   const data=(await env.DB.prepare('SELECT account_id,state_json,last_revision,updated_at FROM paper_margin_state WHERE account_id>? ORDER BY account_id LIMIT 101').bind(cursor).all()).results||[];
   const page=data.slice(0,100),items=[];
   for(const row of page){
    try{
     const s=pmState(row.state_json),notices=['credit','sbl'].filter(g=>s.notice[g]!==null).map(g=>({group:g,noticeAt:s.notice[g],dueAt:pmNextBusinessDays(s.notice[g],2),overdue:now>=pmNextBusinessDays(s.notice[g],2)})),
       matured=s.lots.filter(l=>now>=pmMaturity(l.openedAt)).map(l=>({symbol:l.symbol,kind:l.kind,quantity:l.quantity,maturityAt:pmMaturity(l.openedAt)}));
     if(notices.length||matured.length)items.push({accountRef:row.account_id,revision:row.last_revision,updatedAt:row.updated_at,notices,matured,status:'review'});
    }catch{items.push({accountRef:row.account_id,revision:row.last_revision,updatedAt:row.updated_at,status:'state-review',notices:[],matured:[]})}
   }
   return paperReply({items,nextAfter:data.length>100?page.at(-1).account_id:null,asOf:now,note:'僅最近已記錄的模擬追繳／到期待檢視，不表示即時估值；未查閱的行情不得推定強制平倉。帳戶代碼為不含 Twitch 身分的虛擬帳戶雜湊。'});
  }
  // Owner/broker-only policy route; no viewer privilege elevation, no real key emitted.
  if(path==='/api/paper/margin/policy'){
   if(!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
   if(req.method==='GET')return paperReply({policy:await pmPolicies(env)});
   if(req.method!=='POST')throw paperIssue('無此操作',405);
   let x;try{x=await readLimited(req,1800)}catch{throw paperIssue('格式錯誤')}
   if(!PAPER_CREDIT_SYMBOLS.includes(x?.symbol)||!paperSafe(x.revision)||!['financing','margin_short','borrow'].every(f=>typeof x[f]==='boolean'))throw paperIssue('資格設定格式有誤');
   const next=x.revision+1,at=now,detail=JSON.stringify({financing:x.financing,margin_short:x.margin_short,borrow:x.borrow});
   const r=await env.DB.batch([
    env.DB.prepare('INSERT INTO paper_margin_policy(symbol,financing,margin_short,borrow,revision,updated_at) SELECT ?,0,0,0,0,0 WHERE ?=0 ON CONFLICT(symbol) DO NOTHING').bind(x.symbol,x.revision),
    env.DB.prepare('UPDATE paper_margin_policy SET financing=?,margin_short=?,borrow=?,revision=?,updated_at=? WHERE symbol=? AND revision=?').bind(+x.financing,+x.margin_short,+x.borrow,next,at,x.symbol,x.revision),
    env.DB.prepare('INSERT OR IGNORE INTO paper_margin_policy_audit(symbol,revision,at,payload) SELECT ?,?,?,? FROM paper_margin_policy WHERE symbol=? AND revision=? AND updated_at=?').bind(x.symbol,next,at,detail,x.symbol,next,at)
   ]);
   if(r[1]?.meta?.changes!==1)throw paperIssue('資格設定已更新，請重新讀取',409);
   return paperReply({ok:true,policy:await pmPolicies(env)});
  }
  const k=await paperAuth(req,env,now),c=await pmContext(env,k);
  if(path==='/api/paper/margin/account'&&req.method==='GET')return paperReply(await pmView(env,c,k,now));
  if(path==='/api/paper/margin/risk-check'&&req.method==='POST'){
   if(!c||!c.margin.lots.length)return paperReply(await pmView(env,c,k,now));
   const s=pmAccrue(c.margin,now),q=await pmQuotes(env,s,now,null),risk=pmRisk(s,q,now),previous=JSON.stringify(s.notice);pmNotice(s,risk,now);
   if(previous===JSON.stringify(s.notice))return paperReply(await pmView(env,c,k,now));
   const revision=c.revision+1,marker='margin-risk:'+crypto.randomUUID(),detail=JSON.stringify({before:JSON.parse(previous),after:s.notice,risk:pmNoticeView(s,risk,now)});
   const updates=await env.DB.batch([
    env.DB.prepare('UPDATE paper_accounts SET revision=?,last_order_id=? WHERE account_id=? AND revision=? AND balance_cents=?').bind(revision,marker,k,c.revision,c.balance_cents),
    env.DB.prepare('INSERT INTO paper_margin_state(account_id,state_json,last_revision,updated_at) SELECT ?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? ON CONFLICT(account_id) DO UPDATE SET state_json=excluded.state_json,last_revision=excluded.last_revision,updated_at=excluded.updated_at').bind(k,JSON.stringify(s),revision,now,k,revision,marker),
    env.DB.prepare('INSERT INTO paper_margin_risk_audit(account_id,revision,at,marker,payload) SELECT ?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=?').bind(k,revision,now,marker,detail,k,revision,marker)
   ]);
   if(updates[0]?.meta?.changes!==1)throw paperIssue('帳戶已更新，請重新檢查維持率',409);
   return paperReply(await pmView(env,await pmContext(env,k),k,paperTime()));
  }
  if(req.method!=='POST'||!['/api/paper/margin/preview','/api/paper/margin/order'].includes(path))throw paperIssue('無此操作',404);
  if(!c)throw paperIssue('請先開立免費模擬帳戶',409);
  let x;try{x=await readLimited(req,2400)}catch{throw paperIssue('信用訂單格式有誤')}
  const input=pmInput(x),policy=(await pmPolicies(env))[input.symbol];
  if(path==='/api/paper/margin/preview'){
   await pmDaytradeGuard(env,k,input,now);const s=pmAccrue(c.margin,now),quotes=await pmQuotes(env,s,now,pmNonMarket(input.action)?null:input.symbol),q=quotes[input.symbol]||null;
   const plan=pmPlan(c,input,quotes,policy,now),preview={...input,priceCents:pmNonMarket(input.action)?null:q.cents,quoteAt:pmNonMarket(input.action)?null:q.quoteAt,revision:c.revision,policyRevision:policy.revision,approvalRevision:c.approval.revision,planHash:await pmHash(plan.summary),expiresAt:Math.min(now+30000,pmNonMarket(input.action)?Infinity:paperQuoteExpiry(env,q)),...plan.summary,risk:plan.risk};
   return paperReply({...preview,confirmToken:paperB64(await paperSign(env,'margin-confirm',pmConfirm(k,preview)))});
  }
  if(typeof x.orderId!=='string'||!(/^[a-f0-9-]{36}$/).test(x.orderId)||!paperSafe(x.revision)||!paperSafe(x.policyRevision)||!paperSafe(x.approvalRevision)||!(/^[a-f0-9]{64}$/).test(x.planHash||''))throw paperIssue('信用訂單確認格式有誤');
  const confirmationHash=await pmHash(pmConfirm(k,{...x,...input}));
  let prior=await env.DB.prepare('SELECT * FROM paper_margin_orders WHERE account_id=? AND order_id=?').bind(k,x.orderId).first();
  if(prior){if(prior.confirmation_hash!==confirmationHash)throw paperIssue('信用訂單識別碼已使用，請重新報價',409);return paperReply({ok:true,replayed:true,order:{...prior,detail:JSON.parse(prior.payload),payload:undefined},account:await pmView(env,c,k,now)})}
  if(!Number.isSafeInteger(x.expiresAt)||x.expiresAt<=now||x.expiresAt>now+30000||typeof x.confirmToken!=='string'||x.confirmToken!==paperB64(await paperSign(env,'margin-confirm',pmConfirm(k,{...x,...input}))))throw paperIssue('信用確認已過期或不符，請重新報價',409);
  if(c.revision!==x.revision||policy.revision!==x.policyRevision||c.approval.revision!==x.approvalRevision)throw paperIssue('帳戶或資格設定已更新，請重新報價',409);
  await pmDaytradeGuard(env,k,input,now);const s=pmAccrue(c.margin,now),quotes=await pmQuotes(env,s,now,pmNonMarket(input.action)?null:input.symbol),q=quotes[input.symbol]||null;
  if(pmNonMarket(input.action)?x.quoteAt!==null||x.priceCents!==null:(!q||q.cents!==x.priceCents||q.quoteAt!==x.quoteAt))throw paperIssue('行情已更新，請重新報價',409);
  const plan=pmPlan(c,input,quotes,policy,now);if(await pmHash(plan.summary)!==x.planHash)throw paperIssue('利息或試算已更新，請重新報價',409);
  const after=c.revision+1,realized=c.realized_cents+plan.summary.realizedDeltaCents,marker='margin:'+x.orderId,detail=JSON.stringify({...plan.summary,action:input.action,symbol:input.symbol,quantity:input.quantity,unit:PM_RULES.unit,risk:plan.risk});
  if(!paperSafe(after)||!Number.isSafeInteger(realized)||Math.abs(realized)>PM_LIMIT)throw paperIssue('信用帳戶超出安全範圍',409);
  // Same paper account cash/revision CAS as basic trade and broker grants.
  // Namespaced last_order_id prevents a different workflow with the same raw UUID
  // from satisfying our conditional side-effect statements.
  const result=await env.DB.batch([
   env.DB.prepare('UPDATE paper_accounts SET revision=?,balance_cents=?,realized_cents=?,last_order_id=? WHERE account_id=? AND revision=? AND balance_cents=? AND COALESCE((SELECT revision FROM paper_margin_policy WHERE symbol=?),0)=? AND COALESCE((SELECT revision FROM paper_credit_approval WHERE account_id=?),0)=? AND NOT EXISTS (SELECT 1 FROM paper_margin_orders WHERE account_id=? AND order_id=?)').bind(after,plan.summary.balanceCents,realized,marker,k,c.revision,c.balance_cents,input.symbol,policy.revision,k,c.approval.revision,k,x.orderId),
   env.DB.prepare('INSERT INTO paper_margin_state(account_id,state_json,last_revision,updated_at) SELECT ?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? AND NOT EXISTS (SELECT 1 FROM paper_margin_orders WHERE account_id=? AND order_id=?) ON CONFLICT(account_id) DO UPDATE SET state_json=excluded.state_json,last_revision=excluded.last_revision,updated_at=excluded.updated_at').bind(k,JSON.stringify(plan.state),after,now,k,after,marker,k,x.orderId),
   env.DB.prepare('INSERT INTO paper_margin_orders(account_id,order_id,action,symbol,quantity,price_cents,quote_at,executed_at,revision,confirmation_hash,payload) SELECT ?,?,?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? ON CONFLICT(account_id,order_id) DO NOTHING').bind(k,x.orderId,input.action,input.symbol,input.quantity,x.priceCents??null,x.quoteAt??null,now,after,confirmationHash,detail,k,after,marker)
  ]);
  prior=await env.DB.prepare('SELECT * FROM paper_margin_orders WHERE account_id=? AND order_id=?').bind(k,x.orderId).first();
  if(!prior||prior.confirmation_hash!==confirmationHash)throw paperIssue('帳戶、資格或行情已更新，請重新報價',409);
  return paperReply({ok:true,replayed:result[0]?.meta?.changes!==1,order:{...prior,detail:JSON.parse(prior.payload),payload:undefined},account:await pmView(env,await pmContext(env,k),k,paperTime())});
 }catch(e){return paperReply({error:e.paperStatus?e.message:'模擬信用服務暫不可用；未能確認委託結果時，請先重新查詢',},e.paperStatus||503)}
}

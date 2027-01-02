// Authoritative runestone accounting snapshot. All monetary values are integer cents.
// Borrowed-unsold securities are custodial assets and an equal return obligation,
// not tradeable owned shares. No additional cash is created on this read path.
const bsAssetNames=['availableCashCents','orderBuyEscrowCents','orderShortEscrowCents','bookShortCollateralCents','spotMarketCents','orderSellMarketCents','financedMarketCents','marginShortCollateralCents','marginShortProceedsCents','sblBorrowedMarketCents','sblCollateralCents','sblShortProceedsCents','creditExtraCents','sblExtraCents','daytradeCollateralCents','daytradeProceedsCents','bookShortProceedsCents'];
const bsLiabilityNames=['financePrincipalCents','marginShortCoverCents','sblBorrowedReturnCents','sblShortCoverCents','accruedInterestCents','daytradeCoverCents','bookShortCoverCents'];
const bsNum=n=>{if(!Number.isSafeInteger(n)||n<0)throw Error('invalid balance sheet amount');return n};
const bsSigned=n=>{if(!Number.isSafeInteger(n))throw Error('invalid balance sheet total');return n};
function bsAccumulator(names){const amounts=Object.fromEntries(names.map(v=>[v,0])),missing=new Set();return {amounts,missing,add(name,value){if(!Object.hasOwn(amounts,name))throw Error('unknown balance sheet field');if(value===null){missing.add(name);return}amounts[name]=bsNum(amounts[name]+bsNum(value))},fields(){return Object.fromEntries(names.map(n=>[n,missing.has(n)?null:amounts[n]]))},known(){return names.reduce((total,n)=>bsNum(total+amounts[n]),0)}}}
function bsMarket(quotes,symbol,qty){bsNum(qty);if(!qty)return 0;const q=quotes.find(x=>x.symbol===symbol);return Number.isSafeInteger(q?.cents)&&q.cents>0&&Number.isSafeInteger(q.cents*qty)?q.cents*qty:null;}
// Keep executable quotes and indicative account values separate. A trial price
// requires BOTH this request's current-season pending snapshot and an actual
// issue receipt. Never substitute a stale price or an unverified last trade.
async function bsTrialPrices(env,symbols,now,snapshot){
 const pending=[];
 for(const symbol of symbols){
  let state;
  try{state=await obPendingTrial(env,symbol,now,snapshot)}catch{continue}
  if(state?.trial?.source==='ipo')pending.push({symbol,priceCents:state.trial.priceCents,at:state.observedAt});
 }
 if(!pending.length)return [];
 const receipts=(await env.DB.prepare('SELECT symbol,ipo_price_cents,issued_at,quantity FROM exchange_issuance').all()).results||[];
 return pending.filter(x=>receipts.some(r=>r.symbol===x.symbol&&r.ipo_price_cents===x.priceCents&&r.quantity>0&&
    Number.isSafeInteger(r.issued_at)&&r.issued_at>=PAPER_OPEN&&r.issued_at<=now));
}
function bsValue(a,quotes,now,escrow,shorts,margin,daytrades){
 const assets=bsAccumulator(bsAssetNames),liabilities=bsAccumulator(bsLiabilityNames),missingSymbols=new Set();let unrealized=0,unknownPnl=false,hasPnl=false;
 const market=(sym,qty)=>{const value=bsMarket(quotes,sym,qty);if(value===null)missingSymbols.add(sym);return value};
 const pnl=(v)=>{if(v===null)unknownPnl=true;else {hasPnl=true;unrealized=bsSigned(unrealized+bsSigned(v))}};
 assets.add('availableCashCents',a.balance_cents);
 for(const [symbol,p] of Object.entries(a.positions)){
  if(!p.quantity)continue;
  const mark=market(symbol,p.quantity);assets.add('spotMarketCents',mark);pnl(mark===null?null:mark-p.costCents);
 }
 if(shorts.some(v=>v.quantity)){
  // Do not include the free and committed portion of a short twice.
  for(const v of shorts){
   if(!v.quantity)continue;
   const mark=market(v.symbol,v.quantity);
   assets.add('bookShortProceedsCents',v.proceedsCents);
   assets.add('bookShortCollateralCents',v.collateralCents);
   liabilities.add('bookShortCoverCents',mark);
   pnl(mark===null?null:v.proceedsCents-mark);
  }
 }
 for(const o of escrow){
  if(o.intent==='short'){assets.add('orderShortEscrowCents',o.reserved_cash);continue;}
  const lots=obLotState(o);
  if(o.side==='buy'){assets.add('orderBuyEscrowCents',o.reserved_cash);continue}
  const p=obLotsPosition(lots),mark=market(o.symbol,p.quantity);assets.add('orderSellMarketCents',mark);pnl(mark===null?null:mark-p.costCents);
 }
 assets.add('creditExtraCents',margin.creditExtra);assets.add('sblExtraCents',margin.sblExtra);
 for(const l of margin.lots){
  const mark=market(l.symbol,l.quantity);liabilities.add('accruedInterestCents',l.interest);
  switch(l.kind){
   case 'financed':assets.add('financedMarketCents',mark);liabilities.add('financePrincipalCents',l.loan);pnl(mark===null?null:mark-l.basis-l.interest);break;
   case 'marginShort':assets.add('marginShortCollateralCents',l.collateral);assets.add('marginShortProceedsCents',l.basis);liabilities.add('marginShortCoverCents',mark);pnl(mark===null?null:l.basis-mark-l.interest);break;
   case 'borrowed':assets.add('sblBorrowedMarketCents',mark);assets.add('sblCollateralCents',l.collateral);liabilities.add('sblBorrowedReturnCents',mark);pnl(mark===null?null:-l.interest);break;
   case 'borrowShort':assets.add('sblCollateralCents',l.collateral);assets.add('sblShortProceedsCents',l.basis);liabilities.add('sblShortCoverCents',mark);pnl(mark===null?null:l.basis-mark-l.interest);break;
   default:throw Error('unknown credit lot');
  }
 }
 for(const p of daytrades){
  const mark=market(p.symbol,p.quantity);assets.add('daytradeCollateralCents',p.collateral_cents);assets.add('daytradeProceedsCents',p.proceeds_cents);liabilities.add('daytradeCoverCents',mark);pnl(mark===null?null:p.proceeds_cents-mark);
 }
 const knownAssetsCents=assets.known(),knownLiabilitiesCents=liabilities.known(),totalAssetsCents=assets.missing.size?null:knownAssetsCents,totalLiabilitiesCents=liabilities.missing.size?null:knownLiabilitiesCents,complete=totalAssetsCents!==null&&totalLiabilitiesCents!==null;
 return {version:1,revision:a.revision,asOf:now,complete,assets:assets.fields(),liabilities:liabilities.fields(),totalAssetsCents,totalLiabilitiesCents,netEquityCents:complete?bsSigned(totalAssetsCents-totalLiabilitiesCents):null,knownAssetsCents,knownLiabilitiesCents,knownNetEquityCents:bsSigned(knownAssetsCents-knownLiabilitiesCents),knownUnrealizedCents:hasPnl||!unknownPnl?unrealized:null,missing:[...assets.missing,...liabilities.missing],missingSymbols:[...missingSymbols],unrealizedCents:unknownPnl?null:unrealized};
}
async function balanceSheetSnapshot(env,k,a,quotes,now,snapshot){
 const escrow=await obOpenOrders(env,k);
 const shorts=await obShorts(env,k,escrow,quotes);
 const mr=await env.DB.prepare('SELECT state_json FROM paper_margin_state WHERE account_id=?').bind(k).first(),stored=pmState(mr?.state_json),margin=stored.lots.length?pmAccrue(stored,now):stored;
 const daytrades=await dtPositions(env,k);
 const evaluate=marks=>bsValue(a,marks,now,escrow,shorts,margin,daytrades);
 const sheet=evaluate(quotes);
 if(!sheet.complete){
  const trialMarks=await bsTrialPrices(env,sheet.missingSymbols,now,snapshot);
  if(trialMarks.length){
   const marks=quotes.map(q=>{
    const trial=trialMarks.find(v=>v.symbol===q.symbol);
    return q.cents==null&&trial?{symbol:q.symbol,cents:trial.priceCents}:q;
   });
   sheet.estimate={...evaluate(marks),trialMarks};
  }
 }
 // All mutation paths affecting the balance sheet increment the same account revision.
 // Reject a mixed-time snapshot instead of pretending stale assets match new cash.
 const latest=await env.DB.prepare('SELECT revision FROM paper_accounts WHERE account_id=?').bind(k).first();
 if(!latest||latest.revision!==a.revision)throw paperIssue('帳戶正在變動，請重新更新資產',409);
 return sheet;
}

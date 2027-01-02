// Standalone UI regression. No requests leave the VM.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
class Element {
 constructor(attrs=''){this.children=[];this.value=attrs.match(/\bvalue="([^"]*)"/)?.[1]||'';this.textContent='';this.hidden=/\bhidden\b/.test(attrs);this.disabled=/\bdisabled\b/.test(attrs);this.classList={toggle(){}};this.style={}}
 replaceChildren(...v){this.children=v}
 append(...v){this.children.push(...v)}
 setAttribute(k,v){this[k]=v}
 addEventListener(){}
}
const html=readFileSync(new URL('holders.html',import.meta.url),'utf8');
const ids=Object.fromEntries([...html.matchAll(/<\w+\b([^>]*\bid="([^"]+)"[^>]*)>/g)].map(m=>[m[2],new Element(m[1])]));
const text=e=>[e.textContent,...e.children.map(text)].join(' ');
const orders=[],now=Date.now();
const trial={source:'ipo',priceCents:10000,minPriceCents:9500,maxPriceCents:10500,season:159};
const market={reference:{priceCents:10000,at:now},shortAllowed:true,trial:null,bids:[{priceCents:10100,quantity:2}],asks:[{priceCents:10000,quantity:1}],trades:[]};
const account={activated:true,open:true,balanceCents:0,revision:3,positions:[],products:[],orders:[],orderbook:{shortMarginPct:100,shorts:[],shortCollateralCents:0,pendingShortCollateralCents:0,reservedCashCents:0,reservedShares:[],netCents:0},daytrade:{netCents:0,unrealizedCents:0},marginEquityCents:0,marginUnrealizedCents:0,realizedCents:0,intraday:{quantity:0,realized_cents:0}};
const reports={...account.orderbook,revision:3,balanceCents:0,orders:[],fills:[],openCount:0};
let rejectCode=null;
async function fetch(path,opt={}){
 let data;
 if(path==='/api/holder-config')data={};
 else if(path.startsWith('/api/exchange/book?'))data={symbol:path.split('=')[1],...market};
 else if(path==='/api/exchange/orders')data=structuredClone(reports);
 else if(path==='/api/exchange/cancel'){
  const o=reports.orders.find(o=>o.orderId===JSON.parse(opt.body).orderId);
  assert.equal(o.status,'open');assert.equal(o.side,'short');
  account.balanceCents=reports.balanceCents+o.reservedCashCents;
  account.revision=++reports.revision;
  account.orderbook.pendingShortCollateralCents=0;
  account.orderbook.shorts[0].pendingCollateralCents=account.orderbook.shorts[0].pendingShortQuantity=0;
  Object.assign(reports,account.orderbook,{balanceCents:account.balanceCents,openCount:0});
  o.reservedCashCents=0;o.status='canceled';data={order:o}
 }
 else if(path==='/api/paper/account')data=account;
 else if(path==='/api/exchange/order'){
  const body=JSON.parse(opt.body);orders.push(body);
  if(rejectCode)return {ok:false,status:409,json:async()=>({code:rejectCode,error:'rejected'})};
  data={order:{...body,filled:0,remaining:body.quantity,status:'open'}};
 }else throw Error(path);
 return {ok:true,json:async()=>data}
}
const ctx=vm.createContext({URLSearchParams,fetch,TextEncoder,TextDecoder,btoa,atob,crypto:webcrypto,console,account,location:{search:''},history:{},setInterval(){},document:{getElementById:id=>ids[id],createElement:()=>new Element()}});
const run=js=>vm.runInContext(js,ctx);
run(html.match(/<script>([\s\S]+)<\/script>/)[1]);
run('paperState=account;paperSession={expiresAt:Date.now()+60000,token:"fixture"};accountViewMode="trade"');
const v=ids,update=(e,value)=>{e.value=String(value);e.oninput()},qty=n=>update(v.bookQty,n),price=n=>update(v.bookPrice,n);
for(const symbol of ['NAGI','NAGIR','NAGI2','JS5','TW10','SHAXY']){
 run('bookSelectSymbol("'+symbol+'")');
 await v.bookRefresh.onclick();
 assert(!v.bookShort.disabled);
 account.balanceCents=0;v.bookShort.onclick();assert(v.bookSubmit.disabled);assert.equal(v.bookShortReserve.textContent,'100.00');
 assert.match(v.bookConstraint.textContent,/100% 自有保證金/);assert.match(v.bookRisk.textContent,/補足差額/);
 account.balanceCents=10000;run('bookInputs()');assert(!v.bookSubmit.disabled);assert.equal(v.bookShortAfter.textContent,'0.00');
 assert.equal(v.bookHeld.textContent,'100,000');assert.match(v.bookRisk.textContent,/鎖定賣款/);
 v.bookSell.onclick();assert(v.bookSubmit.disabled);v.bookCover.onclick();assert(v.bookSubmit.disabled);
}
v.bookShort.onclick();
for(const invalid of ['','0','-1','1.5','1e2','bad','100001']){qty(invalid);assert(v.bookSubmit.disabled);v.bookSubmit.onclick();assert(v.bookConfirmBox.hidden)}
qty(3);price('100.00');assert.equal(v.bookShortReserve.textContent,'300.00');
account.balanceCents=29999;run('bookInputs()');assert(v.bookSubmit.disabled);assert.equal(v.bookShortAfter.textContent,'不足 0.01');
account.balanceCents=30500;run('bookInputs()');assert(!v.bookSubmit.disabled);assert.equal(v.bookShortAfter.textContent,'5.00');
delete account.orderbook.shortCollateralCents;run('bookInputs()');assert(v.bookSubmit.disabled);
account.orderbook.shortCollateralCents=0;account.orderbook.shortMarginPct=null;run('bookInputs()');
assert(v.bookSubmit.disabled);assert.match(v.bookConstraint.textContent,/保證金核對中/);
account.orderbook.shortMarginPct=100;
market.shortAllowed=false;await v.bookRefresh.onclick();assert(v.bookShort.disabled&&v.bookSubmit.disabled);
market.shortAllowed=true;await v.bookRefresh.onclick();v.bookSubmit.onclick();
assert.match(v.bookConfirmText.textContent,/賣出開空/);assert(v.bookEstimate.hidden);
assert.match(v.bookConfirmNote.textContent,/100% 自有保證金 300\.00.*整筆拒絕.*賣款另行鎖定.*撤單/);
assert.equal(orders.length,0);await v.bookConfirm.onclick();assert.equal(orders[0].side,'short');assert.equal(orders[0].shortMarginPct,100);assert(!('trialSeason' in orders[0]));
const short={symbol:'SHAXY',quantity:5,proceedsCents:49999,collateralCents:49999,pendingCollateralCents:99994,availableQuantity:3,availableProceedsCents:29999,reservedQuantity:2,pendingShortQuantity:99994,liabilityCents:null,unrealizedCents:null};
Object.assign(account.orderbook,{shorts:[short],shortCollateralCents:49999,pendingShortCollateralCents:99994});
account.balanceSheet={version:1,revision:3,asOf:now,complete:false,assets:{bookShortProceedsCents:49999,bookShortCollateralCents:49999,orderShortEscrowCents:99994},liabilities:{bookShortCoverCents:null},knownAssetsCents:199992,knownLiabilitiesCents:0,missingSymbols:['SHAXY']};
run('renderPortfolioV32(account)');
assert.match(text(v.portfolioShorts),/5／3.*99,994／2.*499\.99.*待估/);
assert.match(text(v.shortTotals),/預留 999\.94.*自有保證金 499\.99.*鎖定賣款 499\.99/);
assert.match(text(v.portfolioShorts),/999\.94 開空掛單預留 499\.99 已成交自有保證金 499\.99 鎖定賣款/);
assert.equal(v.bookShortCollateral.textContent,'499.99');assert.equal(v.bookShortEscrow.textContent,'999.94');
assert.match(text(v.sheetAssetRows),/開空掛單預留保證金 999\.94.*虛擬空單自有保證金 499\.99/);
assert.match(text(v.sheetAssetRows),/虛擬空單鎖定賣款 499\.99/);assert.match(text(v.sheetDebtRows),/虛擬空單回補義務 待估/);
qty(2);assert(v.bookSubmit.disabled);qty(1);assert(!v.bookSubmit.disabled);
market.reference=null;market.trial=trial;market.shortAllowed=false;
await v.bookRefresh.onclick();assert(v.bookShort.disabled&&v.bookSubmit.disabled);
assert.match(v.bookConstraint.textContent,/試撮中禁止新增開空/);
v.bookSubmit.onclick();assert.equal(orders.length,1);
v.bookCover.onclick();qty(4);assert(v.bookSubmit.disabled);qty(2);
account.balanceCents=0;run('renderPortfolioV32(account)');
assert.equal(v.bookShortReserve.textContent,'0.00');assert(!v.bookSubmit.disabled);v.bookSubmit.onclick();
assert.match(v.bookConfirmNote.textContent,/鎖定賣款 199\.99.*自有保證金 199\.99.*另需預留 0\.00/);assert.match(v.bookEstimate.textContent,/可撮合 1 股/);
short.availableProceedsCents=30000;account.orderbook.shortCollateralCents=short.collateralCents=short.proceedsCents=50000;
run('renderPortfolioV32(account)');assert(v.bookConfirmBox.hidden);assert(v.bookConfirm.disabled);
price(99);assert.equal(v.bookShortReserve.textContent,'0.00');
v.bookSubmit.onclick();await v.bookConfirm.onclick();assert.equal(orders[1].side,'cover');assert.equal(orders[1].trialSeason,159);assert.equal(orders[1].shortMarginPct,100);
market.trial=null;market.reference={priceCents:9800,at:now};
short.liabilityCents=49000;short.unrealizedCents=1000;run('renderPortfolioV32(account)');assert.match(text(v.portfolioShorts),/\+10\.00/);
await v.bookRefresh.onclick();
short.availableProceedsCents=29999;account.orderbook.shortCollateralCents=short.collateralCents=short.proceedsCents=49999;
account.balanceCents=1;price(200);assert.equal(v.bookShortReserve.textContent,'0.02');assert(v.bookSubmit.disabled);
account.balanceCents=2;run('bookInputs()');assert(!v.bookSubmit.disabled);
v.bookSubmit.onclick();assert.match(v.bookConfirmNote.textContent,/另需預留 0\.02/);
await v.bookConfirm.onclick();assert.equal(orders[2].side,'cover');assert.equal(orders[2].shortMarginPct,100);assert(!('trialSeason' in orders[2]));
reports.orders=orders.slice(0,2).map(o=>({...o,status:'filled',filled:o.quantity,remaining:0,createdAt:now}));
reports.fills=reports.orders.map(o=>({...o,at:now,realizedCents:o.side==='cover'?-250:null}));
v.reportFilter.value='all';await v.reportRefresh.onclick();
assert.match(text(v.ownOrders),/賣出開空.*買進回補/);assert.match(text(v.ownFills),/賣款已鎖定.*已實現 -2\.50/);
assert.match(text(v.portfolioFills),/買進回補.*-2\.50/);
// A new order snapshot arrives before the account. The 1-share fill and 2-share remainder are separate.
short.pendingShortQuantity=2;short.pendingCollateralCents=20000;
Object.assign(reports,{shorts:[short],revision:4,openCount:1,balanceCents:300,shortCollateralCents:49999,pendingShortCollateralCents:20000});
reports.orders=[{...orders[0],status:'open',filled:1,remaining:2,createdAt:now,reservedCashCents:20000}];
await v.reportRefresh.onclick();
assert.match(v.reportOpenCount.textContent,/買進與回補預留 0\.00.*開空掛單預留 200\.00.*自有保證金 499\.99.*鎖定賣款 499\.99/);
assert.match(text(v.ownOrders),/部分成交.*預留保證金 200\.00/);
assert.equal(v.bookCash.textContent,'3.00');assert.equal(v.availableRunes.textContent,'3.00');
assert.equal(v.bookShortEscrow.textContent,'200.00');
await v.ownOrders.children[0].children[4].onclick();
assert.equal(v.availableRunes.textContent,'203.00');assert.equal(v.bookCash.textContent,'203.00');
assert.equal(v.bookShortEscrow.textContent,'0.00');assert.equal(v.bookShortCollateral.textContent,'499.99');
assert.match(v.reportStatus.textContent,/保證金已退回/);
// Spot requests keep the previous contract. A known rejection cannot be retried as if transport failed.
v.bookBuy.onclick();price(99);qty(1);assert(v.shortCollateralRow.hidden&&v.shortAfterRow.hidden);
v.bookSubmit.onclick();await v.bookConfirm.onclick();assert.equal(orders[3].side,'buy');assert(!('shortMarginPct' in orders[3]));
market.shortAllowed=true;await v.bookRefresh.onclick();v.bookShort.onclick();
for(const [code,reason] of [['SHORT_MARGIN_LOW',/保證金不足.*整筆委託未成立/],['SHORT_MARGIN_REFRESH',/重新載入頁面/],['SHORT_MARGIN_PENDING',/保證金核對中/]]){
 rejectCode=code;v.bookSubmit.onclick();await v.bookConfirm.onclick();
 assert.match(v.bookStatus.textContent,reason);assert(v.bookConfirmBox.hidden&&v.bookConfirm.disabled)
}
run('clearPaperSession()');assert.equal(v.shortTotals.textContent,'');assert.equal(v.reportOpenCount.textContent,'—');assert.equal(v.portfolioShorts.children.length,0);assert(v.bookSubmit.disabled);
console.log('PASS viewer short and cover UI: 6 symbols, 100% own margin, separate proceeds, cent allocation, partial cancel, balance refresh, guards and reports');

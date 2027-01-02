import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
const html=readFileSync(new URL('holders.html',import.meta.url),'utf8'),script=html.match(/<script>([\s\S]+)<\/script>/)[1];
class E{
 constructor(tag='',attrs=''){this.tag=tag;this.children=[];this.textContent='';this.hidden=/\bhidden\b/.test(attrs);this.disabled=/\bdisabled\b/.test(attrs);this.value=attrs.match(/\bvalue="([^"]*)"/)?.[1]||'';this.classList={toggle(){}};this.style={}}
 append(...xs){this.children.push(...xs)}
 replaceChildren(){this.children=[]}
 addEventListener(){}
 setAttribute(){}
}
const wait=async pred=>{for(let i=0;i<100;i++){if(pred())return;await new Promise(r=>setTimeout(r,10))}throw Error('timed out')};
async function fixture({failStart=false,receipt=null,legacy=true,entry=null,sheet=null,portfolio={}}={}){
 const ids=new Map();for(const m of html.matchAll(/<([a-z0-9]+)\b([^>]*\bid="([^"]+)"[^>]*)>/gi))ids.set(m[3],new E(m[1],m[2]));
 for(const m of html.matchAll(/<select\b[^>]*id="([^"]+)"[^>]*>\s*<option\b[^>]*value="([^"]+)"/g))ids.get(m[1]).value=m[2];
 const doc={getElementById:id=>ids.get(id)||null,createElement:t=>new E(t)},calls=[],store=new Map([['nagi-pkce-v1',JSON.stringify({state:'trusted',verifier:'a'.repeat(43),at:Date.now(),...entry})]]);
 let balance=receipt?17123456:10000000,started=false,legacyReceipt=receipt,startFailure=failStart,expired=false,bookOverride=null,bookWait=null;
 const a=()=>({activated:started,open:true,balanceCents:balance,positions:[],products:[],orders:[],orderbook:{reservedCashCents:0,reservedShares:[],netCents:0},...portfolio,balanceSheet:sheet,daytrade:{netCents:0,unrealizedCents:0},marginEquityCents:0,marginUnrealizedCents:0,realizedCents:0,intraday:{quantity:0,realized_cents:0},legacyMigration:legacyReceipt});
 const requests=[];const mock=async(path,opts={})=>{calls.push(path);if(opts.body)requests.push({path,body:JSON.parse(opts.body)});let data,s=200;switch(path){
 case '/api/holder-config':data={clientId:'fixture',syncedAt:Date.now(),redirectUri:'http://localhost/holders'};break;
 case '/api/holder-login':data={holder:legacy?{positions:[null]}:{noLegacy:true},syncedAt:Date.now(),paperSession:{token:'fixture-owner',expiresAt:Date.now()+600000}};break;
 case '/api/paper/start':assert.equal(opts.headers.authorization,'Bearer fixture-owner');assert.equal(opts.method,'POST');if(portfolio.paused){started=!portfolio.fresh;s=503;data={error:'全站分帳中'}}else if(startFailure){startFailure=false;s=503;data={error:'伺服器暫時無法開戶'}}else{started=true;data=a()}break;
 case '/api/paper/account':if(portfolio.paused){s=503;data={error:'分帳中'};break}data=expired?{error:'登入逾時'}:a();if(expired)s=401;break;
 case '/api/exchange/book?symbol=NAGI':case '/api/exchange/book?symbol=JS5':if(bookWait)await bookWait;data={symbol:path.split('=')[1],bids:[{priceCents:9900,quantity:10}],asks:[{priceCents:10100,quantity:5}],trades:[],reference:{priceCents:10000,at:Date.now()},lastTrade:null,...bookOverride};break;
 case '/api/exchange/orders':data={orders:[],fills:[],openCount:0,reservedCashCents:0,reservedShares:[]};break;
 case '/api/exchange/order':{const o=JSON.parse(opts.body);balance-=o.priceCents*o.quantity;data={ok:true,order:{...o,filled:0,remaining:o.quantity,status:'open'}};break}
 case '/api/paper/daytrade/account':data={positions:[],orders:[],policies:[],quotes:[],intraday:{quantity:0,realized_cents:0},overdue:false};break;
 case '/api/paper/margin/account':data={activated:true,policy:{},lots:[],orders:[],risk:null};break;
 default:throw Error('unexpected route '+path)}
 return {ok:s===200,status:s,json:async()=>data};
 };
 const ctx={document:doc,fetch:mock,Date,Intl,TextEncoder,TextDecoder,Number,Math,JSON,URLSearchParams,crypto:webcrypto,btoa,atob,location:{search:'?code=fixture&state=trusted'},history:{replaceState(){}},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},console,setTimeout,clearTimeout};
 vm.runInNewContext(script,ctx);
 return {ids,calls,store,requests,get balance(){return balance},setBalance:v=>balance=v,setReceipt:r=>legacyReceipt=r,setSheet:r=>sheet=r,setBookOverride:r=>bookOverride=r,setBookWait:r=>bookWait=r,expire:()=>expired=true};
}
const f=await fixture();await wait(()=>f.ids.get('availableRunes').textContent==='100,000.00');
assert.equal(f.ids.get('result').hidden,true);assert.equal(f.ids.get('accountNav').hidden,false);assert.equal(f.ids.get('portfolioBody').hidden,false);assert.equal(f.ids.get('tradeBody').hidden,true);f.ids.get('navPaper').onclick();assert.equal(f.ids.get('portfolioBody').hidden,true);assert.equal(f.ids.get('tradeBody').hidden,false);f.ids.get('navHoldings').onclick();assert.equal(f.ids.get('portfolioBody').hidden,false);assert.equal(f.ids.get('paper').hidden,false);assert.equal(f.ids.get('loginPanel').hidden,true);assert(f.ids.get('legacyBonusStatus').textContent.includes('尚未確認'));
assert.equal(f.calls.filter(x=>x==='/api/paper/start').length,1);assert(!f.store.has('nagi-pkce-v1'));assert.equal(f.store.size,0);
await wait(()=>!f.ids.get('paperRefresh').disabled);f.setBalance(998877);await f.ids.get('paperRefresh').onclick();assert.equal(f.ids.get('availableRunes').textContent,'9,988.77');
f.setReceipt({amount_cents:123456});await f.ids.get('paperRefresh').onclick();assert.equal(f.ids.get('legacyBonusStatus').textContent,'');assert(f.ids.get('legacyReceiptAudit').textContent.includes('1,234.56'));assert.equal(f.ids.get('legacyOrderAudit').hidden,true);
f.expire();await f.ids.get('paperRefresh').onclick();assert.equal(f.ids.get('availableRunes').textContent,'—');assert.equal(f.ids.get('loginPanel').hidden,false);
const failed=await fixture({failStart:true});await wait(()=>!failed.ids.get('paperStart').hidden&&!failed.ids.get('paperStart').disabled);assert.equal(failed.ids.get('availableRunes').textContent,'—');assert.equal(failed.ids.get('paperBody').hidden,true);await failed.ids.get('paperStart').onclick();assert.equal(failed.ids.get('availableRunes').textContent,'100,000.00');assert.equal(failed.calls.filter(x=>x==='/api/paper/start').length,2);
const direct=await fixture({entry:{view:"trade",symbol:"JS5",side:"buy"}});await wait(()=>direct.ids.get("bookPrice").value==="100.00");assert.equal(direct.ids.get("bookSymbol").value,"JS5");assert.equal(direct.ids.get("tradeBody").hidden,false);assert.equal(direct.ids.get("bookLevels").children.length,5);assert.equal(direct.ids.get("bookSubmit").disabled,false);direct.ids.get("bookSubmit").onclick();assert.equal(direct.ids.get("bookConfirmBox").hidden,false);assert(!direct.calls.includes("/api/exchange/order"));await direct.ids.get("bookConfirm").onclick();assert.equal(direct.requests.find(q=>q.path==="/api/exchange/order").body.symbol,"JS5");assert.equal(direct.ids.get("availableRunes").textContent,"99,900.00");assert(!direct.calls.includes("/api/paper/order"));direct.ids.get("navReports").onclick();await wait(()=>direct.ids.get("reportOpenCount").textContent.includes("未完成"));assert.equal(direct.ids.get("tradeBody").hidden,true);assert.equal(direct.ids.get("reportBody").hidden,false);
const prior=await fixture({receipt:{amount_cents:7123456},legacy:false});await wait(()=>prior.ids.get('availableRunes').textContent==='171,234.56');assert.equal(prior.ids.get('legacyBonusStatus').textContent,'');assert(prior.ids.get('legacyReceiptAudit').textContent.includes('71,234.56'));
const negativeSheet={version:1,revision:1,asOf:Date.now(),complete:true,assets:{availableCashCents:0,marginShortCollateralCents:900,marginShortProceedsCents:1000},liabilities:{marginShortCoverCents:100000,accruedInterestCents:0},totalAssetsCents:1900,totalLiabilitiesCents:100000,netEquityCents:-98100,unrealizedCents:-99000,knownAssetsCents:1900,knownLiabilitiesCents:100000,missing:[]};
const neg=await fixture({sheet:negativeSheet});await wait(()=>neg.ids.get("sheetNet").textContent==="-981.00");assert.equal(neg.ids.get("sheetUnrealized").textContent,"-990.00");assert.equal(neg.ids.get("sheetAssets").textContent,"19.00");assert.equal(neg.ids.get("sheetLiabilities").textContent,"1,000.00");assert.match(neg.ids.get("sheetStatus").textContent,/淨資產為負/);assert.equal(neg.ids.get("sheetDetails").open,true);
const partialSheet={...negativeSheet,complete:false,liabilities:{marginShortCoverCents:null},totalLiabilitiesCents:null,netEquityCents:null,unrealizedCents:null,knownLiabilitiesCents:0,missingSymbols:["NAGI"]};
neg.setSheet(partialSheet);await neg.ids.get("paperRefresh").onclick();
assert.equal(neg.ids.get("sheetNetLabel").textContent,"已估淨額");assert.equal(neg.ids.get("sheetNet").textContent,"19.00");
assert.equal(neg.ids.get("sheetUnrealized").textContent,"待估");assert.equal(neg.ids.get("sheetStatus").textContent,"整戶淨值待確認");
// Reusable local layout fixture for renderPortfolioV32(snapshot).
function sheetFixture(){
 const prices={NAGI:18021,NAGIR:8055,NAGI2:5408,JS5:9560,SHAXY:9900,TW10:10000};
 const at=Date.now(),trialMarks=Object.entries(prices).map(([symbol,priceCents])=>({symbol,priceCents,at}));
 const positions=trialMarks.map(({symbol})=>({symbol,quantity:8,costCents:80000,marketCents:null,cents:null,unrealizedCents:null,lots:[{quantity:8}]}));
 const reservedShares=trialMarks.map(({symbol})=>({symbol,quantity:2,costCents:20000,marketCents:null,issuanceQuantity:0}));
 const shorts=[{symbol:"TW10",quantity:3,availableQuantity:2,reservedQuantity:1,pendingShortQuantity:0,collateralCents:28400,pendingCollateralCents:0,proceedsCents:28400,liabilityCents:null,unrealizedCents:null}];
 const cash=10000000,known=cash+56800,sum=Object.values(prices).reduce((a,b)=>a+b,0),assets=known+10*sum;
 const strict={version:1,asOf:at,complete:false,assets:{availableCashCents:cash,spotMarketCents:null,orderSellMarketCents:null,bookShortProceedsCents:28400,bookShortCollateralCents:28400},liabilities:{bookShortCoverCents:null},knownAssetsCents:known,knownLiabilitiesCents:0,knownNetEquityCents:known,knownUnrealizedCents:null,missingSymbols:Object.keys(prices)};
 const estimate={...strict,complete:true,missingSymbols:[],trialMarks,totalAssetsCents:assets,totalLiabilitiesCents:30000,netEquityCents:assets-30000,unrealizedCents:10*sum-600000-1600,assets:{...strict.assets,spotMarketCents:8*sum,orderSellMarketCents:2*sum},liabilities:{bookShortCoverCents:30000}};
 return {activated:true,positions,orderbook:{reservedShares,shorts,shortCollateralCents:28400,pendingShortCollateralCents:0,reservedCashCents:0},balanceSheet:{...strict,estimate},realizedCents:0,balanceCents:cash}
}
const snap=sheetFixture();
const view=await fixture({sheet:snap.balanceSheet,portfolio:{brokerSeparated:true,positions:snap.positions,orderbook:snap.orderbook}});
const el=id=>view.ids.get(id),txt=e=>[e.textContent,...e.children.map(txt)].join(" ").trim();
await wait(()=>el("sheetStatus").textContent==="以試撮發行價暫估");
const cardIds=["sheetAssets","sheetLiabilities","sheetNet","sheetUnrealized"];
assert.deepEqual(cardIds.map(id=>el(id+"Label").textContent),["估計資產總額","估計負債總額","估計淨資產","估計未實現損益"]);
assert.equal(el("sheetSources").children[0].children.length,6);
assert.match(txt(el("sheetSources")),/皓賢正股 180[.]21.*台灣Top10 ETF 100[.]00/);
assert.match(txt(el("portfolioHoldings")),/一般現股.*其中掛賣保留 2 股.*可賣 8.*1,802[.]10 估計市值.*180[.]21 試撮發行價/);
assert.match(txt(el("brokerStatus")),/個人帳戶.*獨立記帳/);assert(!txt(el("portfolioHoldings")).includes("券商發行庫存"));
assert.match(txt(el("portfolioShorts")),/試撮發行價 100[.]00.*300[.]00 估計回補義務.*-16[.]00 估計空單未實現損益/);
assert.match(txt(el("sheetDebtRows")),/虛擬空單回補義務 300[.]00/);
assert.equal(el("availableRunes").textContent,"100,000.00");
assert.match(txt(el("paperCards")),/估計淨資產.*含試撮發行價暫估/);
const fmt=c=>(c/100).toLocaleString("zh-TW",{minimumFractionDigits:2,maximumFractionDigits:2});
const trial=snap.balanceSheet.estimate;
assert.deepEqual(cardIds.slice(0,3).map(id=>el(id).textContent),[trial.totalAssetsCents,trial.totalLiabilitiesCents,trial.netEquityCents].map(fmt));
assert.equal(el("portfolioMarket").textContent,fmt(trial.assets.spotMarketCents+trial.assets.orderSellMarketCents));
assert(snap.positions.every(p=>p.marketCents===null&&p.cents===null));
assert.equal(snap.orderbook.shorts[0].liabilityCents,null);
const mixed={...snap.balanceSheet,estimate:{...trial,complete:false,trialMarks:trial.trialMarks.slice(0,3),missingSymbols:["JS5","TW10","SHAXY"],knownAssetsCents:99000,knownLiabilitiesCents:100000,knownNetEquityCents:-1000,knownUnrealizedCents:2000}};
view.setSheet(mixed);await el("paperRefresh").onclick();
assert.deepEqual(cardIds.map(id=>el(id+"Label").textContent),["已估資產","已估負債","已估淨額","已估未實現損益"]);
assert.deepEqual(cardIds.map(id=>el(id).textContent),["990.00","1,000.00","-10.00","+20.00"]);
assert.equal(el("sheetNet").className,"");assert(!el("sheetDetails").open);
assert.match(txt(el("sheetSources")),/以試撮發行價暫估.*尚缺報價 · 3 檔.*台灣Top10 ETF/);
assert.match(txt(el("portfolioShorts")),/待估 回補義務/);
assert.equal(el("portfolioMarket").textContent,"3,148.40");
assert.match(el("portfolioPnl").textContent,/4[.]95%/);
view.setSheet({...negativeSheet,totalLiabilitiesCents:0,netEquityCents:1900});await el("paperRefresh").onclick();
assert.equal(el("sheetNetLabel").textContent,"淨資產");assert.equal(el("sheetNet").textContent,"19.00");
assert(el("sheetScope").hidden);assert.equal(el("sheetSources").children.length,0);
assert(!txt(el("portfolioHoldings")).includes("試撮發行價"));
view.expire();await el("paperRefresh").onclick();assert(el("brokerStatus").hidden);assert.equal(el("sheetNet").textContent,"—");
console.log("PASS trial, partial and live account values, held stock provenance, order escrow, short cover and cleared disclosure");
assert(html.includes('<details hidden><summary>無法登入？使用個人查詢碼'));assert(!html.includes('股 × 100；'));
console.log('PASS complete viewer script: OAuth callback skips malformed archive, automatic idempotent start, actual server balance top, receipt/pending, failed start retry, refresh reports real balance, expiry clears token and display, hidden legacy');

const switching=await fixture({entry:{view:'trade',symbol:'JS5',side:'buy'}});await wait(()=>switching.ids.get('bookPrice').value==='100.00');
assert.equal(switching.ids.get('bookStatus').textContent,'行情及五檔已更新。');
 assert.ok(html.includes('±2%')&&html.includes('正2 和反1')&&html.includes('核准個人信用戶'));
 let release;switching.setBookWait(new Promise(r=>release=r));switching.ids.get('bookSymbol').value='NAGI';switching.ids.get('bookSymbol').oninput();
assert.equal(switching.ids.get('bookLevels').children.length,0);assert.equal(switching.ids.get('bookTrades').children.length,0);assert.equal(switching.ids.get('bookLast').textContent,'—');assert.equal(switching.ids.get('bookSubmit').disabled,true);assert.match(switching.ids.get('bookRef').textContent,/此商品/);
switching.setBookWait(null);release();await wait(()=>switching.ids.get('bookPrice').value==='100.00');assert.equal(switching.ids.get('bookLevels').children.length,5);
switching.ids.get('bookSubmit').onclick();assert.equal(switching.ids.get('bookConfirm').disabled,false);
switching.setBookOverride({reference:null});await switching.ids.get('bookRefresh').onclick();
assert.equal(switching.ids.get('bookConfirm').disabled,true);await switching.ids.get('bookConfirm').onclick();assert(!switching.calls.includes('/api/exchange/order'));
switching.setBookOverride({symbol:'JS5'});await switching.ids.get('bookRefresh').onclick();assert.equal(switching.ids.get('bookLevels').children.length,0);assert.match(switching.ids.get('bookStatus').textContent,/商品行情回覆不一致/);
console.log('PASS delayed symbol switch clears previous quote/depth, stale reference blocks unsent confirmation, wrong-symbol response fails closed');

assert(html.includes("整戶累計已實現損益")&&html.includes("近期現股賣出損益")&&html.includes("信用／當沖成交與費用"));assert(html.includes("grid-template-columns:repeat(4,minmax(0,1fr))")&&html.includes("grid-template-columns:repeat(2,minmax(0,1fr))"));

for(const old of [
 {positions:[{symbol:'NAGI',quantity:100000,lots:[{quantity:100000,source:'issuance'}]}]},
 {orderbook:{reservedShares:[{symbol:'NAGI',quantity:90000,issuanceQuantity:90000}]}},
 {brokerSeparated:false}
]){
 const portal=await fixture({portfolio:old,entry:{view:'trade',symbol:'NAGI',side:'sell'}}),get=id=>portal.ids.get(id);
 await wait(()=>get('brokerStatus').textContent.includes('核對分帳'));
 assert(get('paperBody').hidden&&get('bookSubmit').disabled&&get('bookConfirm').disabled);
 assert.equal(get('availableRunes').textContent,'—');assert.equal(get('portfolioHoldings').children.length,0);
 assert.equal(get('accountLogout').hidden,false);assert(!portal.calls.includes('/api/exchange/order'));
 delete old.positions;delete old.orderbook;delete old.brokerSeparated;
 await get('paperRefresh').onclick();assert(get('paperBody').hidden,'stale account must not reopen without confirmation');
 old.brokerSeparated=true;
 await get('paperRefresh').onclick();assert(!get('paperBody').hidden);assert.equal(get('availableRunes').textContent,'100,000.00');
 assert.equal(portal.calls.filter(k=>k==='/api/paper/start').length,1);
 assert.equal(portal.calls.filter(k=>k==='/api/holder-login').length,1);
 old.paused=true;
 await get('paperRefresh').onclick();assert(get('paperBody').hidden&&get('bookSubmit').disabled);
 assert.equal(get('availableRunes').textContent,'—');assert.equal(get('sheetNet').textContent,'—');
}
console.log('PASS broker split blocks legacy mixed lots and pending accounts, retries via GET with same login');

for(const paused of [true,false]){
 const ordinary={paused},viewer=await fixture({portfolio:ordinary}),get=id=>viewer.ids.get(id);
 if(!paused){
  await wait(()=>!get('paperBody').hidden&&!get('paperRefresh').disabled);
  ordinary.paused=true;await get('paperRefresh').onclick();
 }
 await wait(()=>get('brokerStatus').textContent.includes('核對分帳'));
 assert(get('paperBody').hidden&&get('bookConfirm').disabled);
 ordinary.paused=false;
 await get('paperRefresh').onclick();
 assert(!get('paperBody').hidden&&get('brokerStatus').hidden);
 assert.equal(get('availableRunes').textContent,'100,000.00');
 assert.equal(viewer.calls.filter(p=>p==='/api/paper/start').length,1);
 assert.equal(viewer.calls.filter(p=>p==='/api/holder-login').length,1);
}
console.log('PASS general 503 cutover retries for ordinary viewers with no operator flag, first load and refresh');

const freshHolder={paused:true,fresh:true},fresh=await fixture({portfolio:freshHolder}),freshEl=id=>fresh.ids.get(id);
await wait(()=>freshEl('brokerStatus').textContent.includes('核對分帳'));
freshHolder.paused=false;
await freshEl('paperRefresh').onclick();
assert(!freshEl('paperStart').hidden);
assert.equal(fresh.calls.filter(k=>k==='/api/paper/start').length,1);
await freshEl('paperStart').onclick();
assert.equal(freshEl('availableRunes').textContent,'100,000.00');
assert.equal(fresh.calls.filter(k=>k==='/api/holder-login').length,1);
console.log('PASS interrupted new account setup needs explicit retry after personal account check');

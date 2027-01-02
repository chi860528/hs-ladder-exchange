import {releaseVersion} from '../../全球行情/worker/version.mjs'
// Viewer and anonymous book use the same anonymous session descriptor.
// Run the actual HTML scripts, with no network and no persistent account.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import vm from 'node:vm';
class El {
 constructor(attrs=''){
  this.value=attrs.match(/\bvalue="([^"]*)"/)?.[1]||'';
  this.hidden=/\bhidden\b/.test(attrs);this.disabled=/\bdisabled\b/.test(attrs);
  this.textContent='';this.children=[];this.style={};this.classList={toggle(){}};
 }
 get firstChild(){return this.children[0]}
 append(...a){this.children.push(...a)}
 replaceChildren(...a){this.children=a}
 setAttribute(name,v){this[name]=v}
 addEventListener(){}
}
let book,submitted=[],interrupt=false,rejection=null,holdReads=null,receiptFilled=false;
const trial={source:'ipo',season:159,priceCents:5408,minPriceCents:5138,maxPriceCents:5678};
const ask=(p,n)=>({priceCents:p,quantity:n});
book={symbol:'NAGI2',asOf:Date.now(),bids:[],asks:[],trades:[],reference:null,lastTrade:null,trial};
const account={activated:true,open:true,balanceCents:10000000,positions:[{symbol:'NAGI2',quantity:10,costCents:54080}],products:[],orders:[],orderbook:{reservedCashCents:0,reservedShares:[]},daytrade:{netCents:0,unrealizedCents:0},marginEquityCents:0,marginUnrealizedCents:0,realizedCents:0,intraday:{quantity:0,realized_cents:0}};
async function fetch(path,opt={}){
 let data;
 if(path.startsWith('/api/exchange/book?'))data=structuredClone(book);
 else if(path==='/api/holder-config')data={};
 else if(path==='/api/paper/account')data=account;
 else if(path==='/api/exchange/orders')data={orders:[],fills:[],openCount:0,reservedCashCents:0,reservedShares:[]};
 else if(path==='/api/exchange/order'){
  const body=JSON.parse(opt.body);submitted.push(body);
  if(interrupt)throw Error('disconnected');
  if(rejection)return {ok:false,status:409,json:async()=>rejection};
  data={order:{...body,remaining:receiptFilled?0:body.quantity,filled:receiptFilled?body.quantity:0,status:receiptFilled?'filled':'open'}};
 }else throw Error(path);
 if(holdReads&&opt.method!=='POST'&&['/api/paper/account','/api/exchange/orders','/api/exchange/book'].includes(path.split('?')[0])){
  await new Promise((resolve,reject)=>holdReads.set(path.split('?')[0],{resolve,reject}));
 }
 return {ok:true,json:async()=>data}
}
function page(file){
 const html=readFileSync(new URL(file,import.meta.url),'utf8'),script=html.match(/<script>([\s\S]+)<\/script>/)[1];
 const ids=Object.fromEntries([...html.matchAll(/<\w+\b([^>]*\bid="([^"]+)"[^>]*)>/g)].map(m=>[m[2],new El(m[1])]));
 const ctx=vm.createContext({console,fetch,URLSearchParams,TextEncoder,TextDecoder,btoa,atob,crypto:webcrypto,account,location:{search:'?symbol=NAGIL'},history:{},setInterval(){},document:{getElementById:id=>ids[id],createElement:()=>new El(),querySelectorAll:()=>[]}});
 vm.runInContext(script,ctx);
 return {ids,ctx}
}
const pub=page('book.html').ids;
await new Promise(r=>setImmediate(r));
assert.match(pub.pbNote.textContent,/上榜前試撮.*54\.08.*51\.38.*56\.78.*沒有賣單/);
assert.equal(pub.pbLast.textContent,'—');assert.equal(pub.pbVolume.textContent,'—');
// Keep the rule on its own line even when an ask removes the waiting message.
const bookSource=readFileSync(new URL('book.html',import.meta.url),'utf8');
assert.match(bookSource,/\.pb-note\.trial\s*\{[^}]*white-space:\s*pre-line/);
assert.equal(pub.pbNote.className,'pb-note trial');
assert.ok(bookSource.includes('<title>正式撮合簿｜爐石全球交易所 '+releaseVersion+'</title>'));
assert(pub.shortLink.hidden);assert.doesNotMatch(pub.pbNote.textContent,/正式委託參考價/);
const rule='已發行商品在試撮基準有效時，由券商按 IPO 基準自動造市，僅限現股。試撮期間禁止新增開空，可回補或撤單。';
const headline='上榜前試撮 ｜ IPO 試撮基準 54.08 ｜ 限價 51.38–56.78。';
assert.deepEqual(pub.pbNote.textContent.split('\n'),[headline+'目前沒有賣單，可先掛買單。',rule]);
book.asks=[ask(5408,1)];
const withAsk=page('book.html').ids;
await new Promise(r=>setImmediate(r));
assert.deepEqual(withAsk.pbNote.textContent.split('\n'),[headline,rule]);
book.asks=[];

const {ids:v,ctx}=page('holders.html');
vm.runInContext('paperState=account;paperSession={expiresAt:Date.now()+60000,token:"fixture"};accountViewMode="trade";bookSelectSymbol("NAGI2")',ctx);
const refresh=()=>v.bookRefresh.onclick();
const set=(field,value)=>{field.value=value;field.oninput()};
await refresh();
assert.match(v.bookMode.textContent,/上榜前試撮/);assert.match(v.bookRef.textContent,/54\.08.*51\.38.*56\.78/);
assert.match(v.bookDepthGuide.textContent,/已發行.*IPO 基準自動造市.*僅限現股.*禁止新增開空/);
assert(v.bookShort.disabled);assert.doesNotMatch(v.bookRef.textContent,/天梯參考價/);
assert.equal(v.bookPrice.value,'54.08');assert.equal(v.bookLast.textContent,'—');assert.match(v.bookDepthGuide.textContent,/沒有賣單/);
for(const [price,allowed] of [['51.37',false],['51.38',true],['56.78',true],['56.79',false]]){
 set(v.bookPrice,price);assert.equal(v.bookSubmit.disabled,!allowed);assert.equal(v.bookRangeWarning.hidden,allowed)
}
set(v.bookPrice,'54.08');set(v.bookQty,'8');
v.bookSubmit.onclick();assert.match(v.bookEstimate.textContent,/可撮合 0 股.*8 股可能掛單/);assert.equal(submitted.length,0);
book.asks=[ask(5137,25),ask(5200,2),ask(5408,3),ask(5409,3)];await refresh();
assert.match(v.bookEstimate.textContent,/可撮合 5 股.*3 股可能掛單.*不保證.*自己/);
book.asks=[1,2,3,4,5,6].map(n=>ask(5200+n,1));await refresh();
assert.match(v.bookEstimate.textContent,/可撮合 5 股.*3 股可能掛單/);
v.bookSell.onclick();book.bids=[ask(5679,25),ask(5500,4),ask(5408,2),ask(5407,3)];await refresh();
v.bookSubmit.onclick();assert.match(v.bookEstimate.textContent,/可撮合 6 股.*2 股可能掛單/);
book.trial={...trial,season:160};await refresh();assert(v.bookConfirmBox.hidden&&v.bookConfirm.disabled);
book.trial=trial;await refresh();v.bookSubmit.onclick();assert(!v.bookConfirm.disabled);
book.reference={priceCents:5500,at:Date.now()};book.trial=null;await refresh();
assert(v.bookConfirmBox.hidden&&v.bookConfirm.disabled);await v.bookConfirm.onclick();assert.equal(submitted.length,0);
v.bookSubmit.onclick();assert(!v.bookEstimate.hidden);assert.match(v.bookEstimate.textContent,/可撮合 8 股/);await v.bookConfirm.onclick();assert.equal(submitted.length,1);assert(!Object.hasOwn(submitted[0],'trialSeason'));
book.reference=null;book.trial={...trial,minPriceCents:5555};await refresh();assert(v.bookSubmit.disabled);
book.trial=trial;await refresh();v.bookBuy.onclick();v.bookSubmit.onclick();
interrupt=true;await v.bookConfirm.onclick();assert.equal(submitted.length,2);assert.equal(submitted[1].trialSeason,159);
book.trial=null;await refresh();assert(v.bookSubmit.disabled);assert(!v.bookConfirm.disabled);
interrupt=false;await v.bookConfirm.onclick();assert.deepEqual(submitted[1],submitted[2]);assert(v.bookConfirmBox.hidden);
console.log('PASS trial UI: public book, price bounds, buy and sell five-level estimates, mode and season changes, live payload, same-ID retry');

// The anonymized depth can include the viewer's own bids. A confirmed rejection
// must never leave a retryable order behind, unlike a lost acknowledgement.
book.trial=trial;book.bids=[ask(5407,3600)];await refresh();
v.bookShort.onclick();set(v.bookPrice,'54.07');set(v.bookQty,'3600');
assert(v.bookShort.disabled&&v.bookSubmit.disabled);v.bookSubmit.onclick();assert.equal(submitted.length,3);
account.positions[0].quantity=3600;v.bookSell.onclick();
v.bookSubmit.onclick();assert.match(v.bookEstimate.textContent,/含本人掛單.*3,600/);
rejection={code:'SELF_TRADE',error:'same account'};
const sending=v.bookConfirm.onclick();
assert.equal(v.bookConfirm.textContent,'送出中…');assert(v.bookConfirm.disabled);
await v.bookConfirm.onclick();await sending;
assert.equal(submitted.length,4);assert.equal(submitted[3].side,'sell');
assert.match(v.bookStatus.textContent,/未成立.*未撤銷/);assert.doesNotMatch(v.bookStatus.textContent,/重試|連線/);
assert.equal(v.bookConfirmTitle.textContent,'委託未成立');
assert.match(v.bookEstimate.textContent,/買單或回補單.*成交 0 股/);
assert(v.bookConfirm.hidden&&v.bookConfirm.disabled&&!v.bookOpenOrders.hidden);
assert.equal(vm.runInContext('bookPending',ctx),null);
await refresh();await v.bookConfirm.onclick();assert.equal(submitted.length,4);
v.bookBack.onclick();assert(v.bookConfirmBox.hidden&&!v.bookSubmit.disabled);
assert.equal(v.bookQty.value,'3600');assert.equal(v.bookPrice.value,'54.07');
v.bookSubmit.onclick();assert(!v.bookConfirm.hidden&&!v.bookConfirm.disabled&&v.bookOpenOrders.hidden);
assert.equal(v.bookConfirmTitle.textContent,'確認正式委託');
await v.bookConfirm.onclick();assert.notEqual(submitted[3].orderId,submitted[4].orderId);
v.reportFills.onclick();v.bookOpenOrders.onclick();
await new Promise(r=>setImmediate(r));
assert(!v.reportBody.hidden&&!v.reportOrdersBody.hidden&&v.reportFillsBody.hidden);
assert.equal(v.reportFilter.value,'open');assert.equal(submitted.length,5);
v.navPaper.onclick();await refresh();set(v.bookQty,'1');v.bookBuy.onclick();
v.bookSubmit.onclick();await v.bookConfirm.onclick();
assert.match(v.bookEstimate.textContent,/賣單或開空單/);
set(v.bookPrice,'54.08');assert(v.bookConfirmBox.hidden&&v.bookOpenOrders.hidden);
v.bookSubmit.onclick();
rejection={error:'委託簿或帳戶已更新，請重試相同委託編號'};
await v.bookConfirm.onclick();assert.equal(v.bookConfirm.textContent,'重試原委託');
rejection=null;await v.bookConfirm.onclick();assert.deepEqual(submitted[6],submitted[7]);
assert(v.bookConfirmBox.hidden);
console.log('PASS viewer self-trade rejection, edit, reports, repeat click and same-ID conflict retry');


// Auto-quoting changes the actual book, never the viewer's chosen limit.
const sent=submitted.length;
book={symbol:'NAGI2',asOf:Date.now(),bids:[ask(5160,550)],asks:[],trades:[],reference:{priceCents:5161,at:Date.now()},lastTrade:null};
account.balanceCents=100000000;
vm.runInContext('paperState=account;bookSelectSymbol("NAGI2");bookChoose("buy")',ctx);
await refresh();set(v.bookQty,'9500');
assert.match(v.bookDepthGuide.textContent,/券商自動造市/);
assert.match(v.bookHint.textContent,/價格優先.*同價.*排隊/);
assert.equal(v.ticketBid.textContent,'51.60');assert.equal(v.ticketBidQty.textContent,'550 股');
assert.equal(v.ticketAsk.textContent,'—');assert.equal(v.ticketAskQty.textContent,'無賣單');
assert.match(v.bookWait.textContent,/沒有賣單/);
v.bookSubmit.onclick();
assert.match(v.bookEstimate.textContent,/可撮合 0 股.*9,500 股可能掛單/);
book.asks=[ask(5161,3000),ask(5162,6500)];await refresh();
assert.equal(v.ticketAsk.textContent,'51.61');assert.equal(v.ticketAskQty.textContent,'3,000 股');assert(v.bookWait.hidden);
assert.match(v.bookEstimate.textContent,/可撮合 3,000 股.*6,500 股可能掛單/);
book.reference.priceCents=5162;book.asks=[ask(5162,9500)];await refresh();
assert.equal(v.ticketAsk.textContent,'51.62');assert.equal(v.bookPrice.value,'51.61');
assert.match(v.bookWait.textContent,/低於最佳賣價/);
assert.match(v.bookEstimate.textContent,/可撮合 0 股/);
set(v.bookPrice,'51.62');assert(v.bookConfirmBox.hidden);assert(v.bookWait.hidden);
v.bookSubmit.onclick();assert.match(v.bookEstimate.textContent,/可撮合 9,500 股/);
v.bookSell.onclick();set(v.bookQty,'5');assert.match(v.bookWait.textContent,/高於最佳買價/);
book.bids=[];await refresh();assert.match(v.bookWait.textContent,/沒有買單/);
book.reference=null;await refresh();assert.match(v.bookDepthGuide.textContent,/暫停自動造市/);
assert(v.bookSubmit.disabled&&v.bookWait.hidden);
vm.runInContext('bookSelectSymbol("JS5")',ctx);
assert.equal(v.ticketAsk.textContent,'—');assert.equal(v.ticketBidQty.textContent,'—');
assert.equal(submitted.length,sent);
console.log('PASS V33.8 actual best bid/ask, unfilled and partial limit previews, quote refresh preserves manual limit');


// An actual confirmed 100-share receipt must appear before slow reads settle;
// a GET failure must not turn it into a failed/retryable trade.
book={symbol:'SHAXY',asOf:Date.now(),bids:[ask(9999,100)],asks:[ask(10000,1000)],trades:[],reference:null,lastTrade:null,trial:{source:'ipo',season:159,priceCents:10000,minPriceCents:9500,maxPriceCents:10500}};
vm.runInContext('bookSelectSymbol("SHAXY");bookChoose("buy")',ctx);
await refresh();set(v.bookQty,'100');set(v.bookPrice,'100.00');
v.bookSubmit.onclick();receiptFilled=true;holdReads=new Map();
const before=submitted.length,commit=v.bookConfirm.onclick();
await new Promise(r=>setImmediate(r));
assert.equal(submitted.length,before+1);
assert.match(v.bookStatus.textContent,/已全部成交.*已成 100 股.*同步中/);
assert.equal(holdReads.size,3,'portfolio, own orders, and depth start together');
await v.bookConfirm.onclick();assert.equal(submitted.length,before+1);
holdReads.get('/api/paper/account').reject(Error('fixture read timeout'));
holdReads.get('/api/exchange/orders').resolve();
holdReads.get('/api/exchange/book').resolve();
await commit;holdReads=null;
assert.match(v.bookStatus.textContent,/已全部成交.*已成 100 股.*帳務尚待更新.*勿重複下單/);
assert.equal(vm.runInContext('bookPending',ctx),null);
assert.equal(submitted.length,before+1);
console.log('PASS committed receipt is visible while three slow reads run in parallel; failed portfolio read does not undo receipt');

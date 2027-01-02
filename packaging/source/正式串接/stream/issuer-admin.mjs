import {releaseVersion} from "./version.mjs"
import {randomUUID} from "node:crypto";
import {adminCss,adminHeader,adminNotice} from "./admin-ui.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[x]);
const n=x=>Number.isFinite(x)?x.toLocaleString("zh-TW"):"—",points=x=>Number.isFinite(x)?(x/100).toLocaleString("zh-TW",{minimumFractionDigits:2,maximumFractionDigits:2}):"—";
const labels={NAGI:"皓賢正股",NAGIR:"皓賢反1",NAGI2:"皓賢正2",JS5:"賊克股",SHAXY:"薛喜股",TW10:"台灣 Top10 ETF"};
const actions={ipo:"首次發行",increase:"增資發行",sell:"限價掛賣",buyback:"庫藏股回購",release:"庫藏股釋出",cancel:"撤銷賣單"};
const code=s=>s==="NAGI2"?"NAGIL":s;
const validSymbol=x=>typeof x==="string"&&Object.hasOwn(labels,x),positive=x=>Number.isSafeInteger(x)&&x>0,nonnegative=x=>Number.isSafeInteger(x)&&x>=0,hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const validAction=x=>typeof x==="string"&&Object.hasOwn(actions,x);
const isIssue=a=>a==="ipo"||a==="increase";
const isLimit=a=>a==="buyback"||a==="sell";
// Issuance receipts can still point to the historical owner. Only today's verified
// issuer projection may authorize a new mutation from the dedicated account.
const separated=x=>x?.capitalVersion===2&&x.brokerSeparated===true&&x.issuer?.accountId==="0".repeat(64);
const notReady="正式站尚未更新或尚未完成券商分帳，庫存操作暫停。已完成的 IPO 不可重複發行。";

export function validateIssuerInput(x){
 if(!validSymbol(x?.symbol)||!positive(x.quantity)||x.quantity>100000||x.confirmed!==true||!uuid(x.issueId))throw Error("請確認商品、整數股數及操作編號。");
 const body={symbol:x.symbol,quantity:x.quantity,priceCents:x.priceCents,confirmed:true,issueId:x.issueId};
 // A V33.1 request may only be matched to a historical receipt.
 if(x.action===undefined&&positive(x.priceCents))return body;
 if(!validAction(x.action)||!nonnegative(x.revision))throw Error("操作或帳戶版本有誤，請重新整理。");
 if((isLimit(x.action)||isIssue(x.action))?(!positive(x.priceCents)||x.priceCents>100000000):x.priceCents!==0)throw Error("價格有誤，請重新預覽。");
 if(isLimit(x.action)&&x.priceCents*x.quantity>1000000000)throw Error("單筆委託上限為 1,000 萬符文石。");
 return {...body,action:x.action,revision:x.revision};
}
export function parseIssuerForm(form){
 const get=name=>{const values=form.getAll(name);if(values.length!==1)throw Error("表單欄位缺漏或重複。");return values[0]};
 const integer=name=>{const s=get(name);if(!/^(0|[1-9]\d{0,14})$/.test(s))throw Error("請使用整數股數與有效價格。");return Number(s)};
 const body={symbol:get("symbol"),quantity:integer("quantity"),priceCents:integer("priceCents"),issueId:get("issueId"),confirmed:get("confirmed")==="yes"};
 if(form.has("action")||form.has("unit")||form.has("revision")){
  const unit=get("unit");body.action=get("action");body.revision=integer("revision");
  if(!["share","lot"].includes(unit)||(body.action==="cancel"&&unit!=="share"))throw Error("單位有誤。請使用股或張。");
  if(unit==="lot")body.quantity*=1000;
 }
 return validateIssuerInput(body);
}
const auditFields=["shortCollateralCents","pendingShortCollateralCents","shortProceedsCents","netShares","longHoldings","sellReserved","shortDebt","coverReserved","difference","reconciled","asOf","financed","borrowed","borrowShort","marginShort","daytradeShort","tradeVolume","preIssueVolume"];
const capFields=["issued","increased","treasury","treasuryCostCents","outstanding","circulating","inventory","available","reserved","untracked"];
function checkStock(c){
 return c&&capFields.every(k=>nonnegative(c[k]))&&c.issued>=c.increased&&c.outstanding===c.issued-c.treasury&&
  c.inventory===c.available+c.reserved&&c.circulating===Math.max(0,c.outstanding-c.inventory)&&c.untracked===Math.max(0,c.inventory-c.outstanding);
}
function eventOK(e){
 return uuid(e?.issueId)&&validSymbol(e.symbol)&&validAction(e.action)&&positive(e.at)&&positive(e.requested)&&
  nonnegative(e.quantity)&&e.quantity<=e.requested&&nonnegative(e.priceCents)&&nonnegative(e.costCents);
}
// Only manual orders have cancellation controls. Reconcile the maker's open
// asks separately, keeping older servers with no maker projection usable.
function normalizeMaker(raw){
 if(raw==null)return null;
 const fail=()=>{throw Error("造市委託未能核對，請重新整理。")};
 if(typeof raw.enabled!=="boolean"||!Array.isArray(raw.products))fail();
 const seen=new Set();
 function levels(rows,direction){
  if(!Array.isArray(rows)||rows.length>5)fail();
  return rows.map((r,i)=>{
   if(!positive(r?.priceCents)||!positive(r.quantity)||i&&direction*(r.priceCents-rows[i-1].priceCents)<=0)fail();
   return {priceCents:r.priceCents,quantity:r.quantity};
  });
 }
 const products=raw.products.map(p=>{
  if(!validSymbol(p?.symbol)||seen.has(p.symbol))fail();
  seen.add(p.symbol);
  const bids=levels(p.bids,-1),asks=levels(p.asks,1);
  if(bids[0]?.priceCents>=asks[0]?.priceCents)fail();
  const referenceCents=positive(p.referenceCents)?p.referenceCents:null;
  const at=positive(p.at)&&p.at<=8640000000000000?p.at:null;
  return {symbol:p.symbol,referenceCents,at,bids,asks};
 });
 return {enabled:raw.enabled,products};
}
export function normalizeIssuer(x){
 if(!x||!positive(x.maxQuantity)||x.maxQuantity>100000||!Array.isArray(x.products)||x.products.length!==Object.keys(labels).length||!Array.isArray(x.records))throw Error("發行服務清單格式未確認。");
 const seen=new Set(),products=x.products.map(p=>{
  if(!validSymbol(p?.symbol)||seen.has(p.symbol)||!positive(p.ipoPriceCents)||p.reference!=null&&(!positive(p.reference.priceCents)||!positive(p.reference.at))||p.issued!=null&&(!uuid(p.issued.issueId)||p.issued.symbol!==p.symbol||!positive(p.issued.quantity)||p.issued.ipoPriceCents!==p.ipoPriceCents))throw Error("發行商品狀態異常。");
  seen.add(p.symbol);return p;
 });
 const issuer=x.issuer??null;
 if(issuer&&(issuer.login!=="linheng0310"||!hash(issuer.accountId)||!nonnegative(issuer.balanceCents)||!nonnegative(issuer.revision)||!positive(issuer.verifiedAt)||!Array.isArray(issuer.holdings)||issuer.holdings.some(h=>!validSymbol(h?.symbol)||!nonnegative(h.quantity)||!nonnegative(h.costCents))||new Set(issuer.holdings.map(h=>h.symbol)).size!==issuer.holdings.length))throw Error("發行人帳戶未確認。");
 const data={issuer,products,records:x.records,maxQuantity:x.maxQuantity,brokerSeparated:x.brokerSeparated===true};
 if(x.capitalVersion!==2)return data;
 if(!Array.isArray(x.events)||x.events.some(e=>!eventOK(e))||!Array.isArray(x.sellOrders)||x.sellOrders.some(o=>!uuid(o?.orderId)||!validSymbol(o.symbol)||!positive(o.quantity)||!positive(o.remaining)||o.remaining>o.quantity||!positive(o.priceCents)||!positive(o.at)))throw Error("異動紀錄或委託清單格式有誤。");
 const maker=normalizeMaker(x.maker);
 if(issuer)for(const p of products){
  const manual=x.sellOrders.reduce((sum,o)=>sum+(p.symbol===o.symbol?o.remaining:0),0);
  const automatic=maker?.products.find(m=>m.symbol===p.symbol)?.asks.reduce((sum,o)=>sum+o.quantity,0)??0;
  if(!checkStock(p.capital)||p.capital.issued!==(p.issued?.quantity||0)+p.capital.increased||p.capital.reserved!==manual+automatic)throw Error("庫存或流通股數未能核對，請重新整理。");
 }
 return {...data,capitalVersion:2,events:x.events,sellOrders:x.sellOrders,maker};
}

function validateCapital(body,data,p){
 const a=body.action,c=p.capital;
 if(!data.issuer||!c)throw Error("請在正式交易頁重新驗證發行人帳戶。");
 if(body.revision!==data.issuer.revision)throw Error("持股或委託已更新。請核對最新紀錄後再操作。");
 if(body.quantity>data.maxQuantity)throw Error("單筆股數超過上限。");
 if(a==="cancel"){
  if(!data.sellOrders.some(o=>o.orderId===body.issueId&&o.symbol===body.symbol&&o.remaining===body.quantity))throw Error("賣單已變動，請重新核對。");
  return;
 }
 if(a!=="release"&&!p.reference)throw Error("目前缺少有效報價。");
 if(a==="ipo"&&p.issued||a!=="ipo"&&a!=="sell"&&!p.issued)throw Error("發行狀態改變，請重新預覽。");
 if(isIssue(a)&&(body.priceCents!==p.ipoPriceCents||body.quantity+c.issued>100000000))throw Error("核定價格不符或累計發行超過一億股。");
 if(isLimit(a)&&(body.priceCents<Math.ceil(p.reference.priceCents*95/100)||body.priceCents>Math.floor(p.reference.priceCents*105/100)))throw Error("限價須在最新參考價上下 5% 內。");
 if(a==="release"&&body.quantity>c.treasury||a==="sell"&&body.quantity>c.available)throw Error("可用庫存不足。");
 if(a==="buyback"&&(body.quantity>c.circulating||body.quantity*body.priceCents>data.issuer.balanceCents))throw Error("回購超過流通量或券商可用符文石。");
}
function sameCommand(body,r){
 if(!eventOK(r)||r.issueId!==body.issueId||r.symbol!==body.symbol||r.requested!==body.quantity||r.priceCents!==body.priceCents||r.action!==body.action)return false;
 if(r.action==="buyback")return r.costCents>=r.quantity&&r.costCents<=r.quantity*body.priceCents;
 return r.quantity===body.quantity&&(r.action==="release"||r.costCents===body.quantity*body.priceCents);
}
export async function confirmIssuer({input,read,write,authorized}){
 if(!authorized())throw Error("主播授權已失效。");
 const body=validateIssuerInput(input),data=normalizeIssuer(await read());
 if(!authorized())throw Error("主播授權已失效。");
 const p=data.products.find(p=>p.symbol===body.symbol);
 if(body.action){
  if(!separated(data))throw Error(notReady);
  const known=data.events.find(e=>e.issueId===body.issueId);
  if(known){
   if(sameCommand(body,known))return {ok:true,replayed:true,record:known};
   throw Error("操作編號已使用，請核對收據。");
  }
  validateCapital(body,data,p);
  const result=await write(body);
  if(!result?.ok||!sameCommand(body,result.record)||body.action==="sell"&&(!nonnegative(result.record.remaining)||result.record.remaining>body.quantity))throw Error("未能核對回覆，請先重新查詢紀錄，避免重複送出。");
  return result;
 }
 // Older pages may only read an exact receipt. A fresh issue always needs a
 // revision-bound preview from the split-account console.
 if(p?.issued){
  if(p.issued.issueId===body.issueId&&p.issued.quantity===body.quantity&&p.issued.ipoPriceCents===body.priceCents)return {ok:true,replayed:true,record:p.issued};
  throw Error("此商品已有發行收據，不能重覆發行");
 }
 throw Error(separated(data)?"請重新載入新版發行管理頁。":notReady);
}
export async function issuerRequest(base,key,body=null,{fetcher=fetch}={}){
 if(!/^[A-Za-z0-9_-]{43}$/.test(key||""))throw Error("交易站尚未配對。");
 if(body&&!body.action)throw Error("請使用新版券商庫存頁重新預覽。");
 const u=new URL(body?"/api/exchange/capital":"/api/exchange/issuer",base);
 if(u.protocol!=="https:")throw Error("發行服務網址不符。");
 const options={method:body?"POST":"GET",headers:{Authorization:"Bearer "+key,...(body?{"Content-Type":"application/json",Origin:u.origin}:{})},...(body?{body:JSON.stringify(validateIssuerInput(body))}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)};
 let r,x;
 try{r=await fetcher(u.href,options);x=await r.json()}catch{throw Error(body?"交易站未回覆，請核對庫存與異動紀錄，避免重複操作。":"暫時無法取得庫存，請確認交易站連線。")}
 if(!r.ok)throw Error(x.error||"發行服務暫未確認。");
 return x;
}
export function issuerNotice(result){
 const r=result.record;
 const lead=`${result.replayed?"已核對原收據，未重複執行。":""}${labels[r.symbol]} · ${actions[r.action]||"首次發行"}`;
 if(r.action==="buyback")return `${lead}　成交 ${n(r.quantity)} 股，實付 ${points(r.costCents)} 符文石，未成交 ${n(r.requested-r.quantity)} 股已取消。`;
 if(r.action==="sell")return `${lead}　送出 ${n(r.quantity)} 股，送出時成交 ${n(r.quantity-r.remaining)} 股，剩餘 ${n(r.remaining)} 股。`;
 if(r.action==="cancel")return `${lead}　已退回 ${n(r.quantity)} 股至可售庫存。`;
 return `${lead}　${n(r.quantity)} 股已轉入券商庫存。請核對最新造市五檔。`;
}

function makerView(maker,p){
 const book=maker?.products.find(m=>m.symbol===p.symbol);
 const state=!maker?"待升級":!maker.enabled?"已停用":!p.hasIPO?"未發行":!book?"待回報":
  !p.reference||!book.referenceCents?"待報價":p.reference.priceCents!==book.referenceCents||!book.at?"待更新":
  book.bids.length?(book.asks.length?"雙邊報價":"僅買進"):(book.asks.length?"僅賣出":"暫停報價");
 const active=!!(maker?.enabled&&p.hasIPO&&book?.at&&p.reference&&book.referenceCents===p.reference.priceCents);
 const reserved=book?.asks.reduce((sum,o)=>sum+o.quantity,0)??0;
 const cash=book?.bids.reduce((sum,o)=>sum+o.priceCents*o.quantity,0)??0;
 if(!nonnegative(cash))throw Error("造市買單金額待核對，請重新整理。");
 return {state,reserved,cash,book:active?book:null};
}

// The browser sees only inventory projections and recent receipts, not account identifiers.
const css=`
:root{--bg:#0e1928;--panel:#162538;--line:#314459;--fg:#eff5fc;--sub:#aabfd5;--gold:#ffce7c;--mint:#68debf;--blue:#91bdff;--lilac:#b2a9ff}
body{font:15px/1.55 system-ui,"Microsoft JhengHei","Noto Sans CJK TC",sans-serif;font-variant-numeric:tabular-nums;background:var(--bg);color:var(--fg);max-width:1220px;padding-top:17px}
[hidden]{display:none!important}
p,h1,h2,h3{margin:0}
button,input,select{font:inherit;color:inherit;min-width:0}
button,select,a{touch-action:manipulation}
button{cursor:pointer;border:1px solid var(--line);background:#1d3046;border-radius:8px;font-weight:650;min-height:38px;padding:7px 12px}
button:not(:disabled):hover,a:hover{filter:brightness(1.14);border-color:var(--blue)}
button:disabled{cursor:default;color:#849bb2;background:#26374b;border-color:#34475e}
button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #9accff;outline-offset:2px}
a{color:var(--blue)}
small,.muted{color:var(--sub);font-size:13px}
b,button{font-weight:650}
.admin-head{grid-template-columns:1fr auto;gap:8px 14px;align-items:center;margin-bottom:15px}
.admin-head .admin-return{margin:0}
.admin-head .admin-return a{border:0;padding:4px 0;background:none;color:var(--sub)}
.admin-utility{grid-row:1;grid-column:2}
.admin-head h1,.admin-nav{grid-column:1/-1}
.admin-head h1{font-size:25px;font-weight:750;margin-bottom:5px;letter-spacing:.02em}
.admin-nav{gap:4px;background:#142235;padding:4px;border:1px solid #293d54;border-radius:11px}
.admin-nav a{min-height:35px;background:none;color:var(--sub);border:0;font-size:14px;padding:7px;font-weight:600}
.admin-nav a[aria-current=page]{background:#2b4361;color:#dfefff}
.admin-banner{margin:0 0 13px}
.account,.spread,.line,.stock-title{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.account{margin:12px 0;color:var(--sub);font-size:14px}
.account strong{color:var(--fg)}
.account a{font-size:13px;text-decoration:none}
.dot,.legend i{display:inline-block;background:var(--mint);height:8px;width:8px;border-radius:50%;margin-right:7px}
.dot{box-shadow:0 0 0 4px #203c42;margin-left:4px}
.tickers{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-bottom:14px}
.tickers button{padding:10px 13px;border:1px solid var(--line);text-align:left;display:flex;flex-direction:column;gap:2px;background:#152235;font-size:15px}
.tickers button small{font:600 12px/1.5 ui-monospace,Consolas,monospace;letter-spacing:.08em}
.tickers button[aria-pressed=true]{background:#302c28;border-color:var(--gold);color:var(--gold)}
.tickers button[aria-pressed=true] small{color:#ebc993}
.tickers .maker-state{font-size:12px;color:var(--sub);font-weight:500}
.tickers .quoting{color:var(--mint)}
.desk{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:14px;align-items:stretch}
.panel{padding:20px;border-radius:14px;background:var(--panel);border:1px solid var(--line);min-width:0}
.maker{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:18px;align-items:center;margin-bottom:14px}
.maker .line{justify-content:flex-start}
.maker>div:only-of-type{min-width:0}
.maker:has(table[hidden]){grid-template-columns:1fr}
.maker h2{font-size:18px}
.maker p{font-size:13px;color:var(--sub);margin-top:7px}
.maker a{margin-left:auto;font-size:13px}
.maker table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:14px}
.maker td,.maker th{padding:3px 6px;text-align:right;border-bottom:1px solid var(--line)}
.maker th{font-size:13px;color:var(--sub);font-weight:500}
.maker tr:last-child td{border:0}
.maker tbody tr:first-child{background:#213750;font-weight:650}
.maker :is(th,td):nth-child(2){color:#ffacb3;text-align:center;border-right:1px solid var(--line)}
.maker :is(th,td):nth-child(3){color:var(--mint);text-align:center}
.maker :is(th,td):last-child{text-align:left}
.stock-title h2{font-size:22px;line-height:1.4}
.price{font-size:14px;color:var(--sub)}
.price b{font-size:16px;color:var(--fg);margin-left:6px}
.tag{font-weight:600;color:var(--mint);font-size:12px;background:#143b3d;border:1px solid #27605b;border-radius:6px;padding:2px 8px}
.tag.new{color:var(--gold);background:#39302a;border-color:#655037}
.totals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:18px 0 15px;gap:12px}
.totals div{border-left:1px solid var(--line);padding-left:16px;min-width:0}
.totals div:first-child{border:0;padding-left:0}
.totals b{display:block;font:650 clamp(22px,2.2vw,30px)/1.3 system-ui,sans-serif;font-variant-numeric:tabular-nums;margin:4px 0}
.totals div:last-child b{color:var(--mint)}
.totals.long b{font-size:clamp(16px,1.85vw,25px)}
.totals span{font-size:13px;color:var(--sub)}
.chart{display:flex;align-items:stretch;gap:2px;height:10px;overflow:hidden;background:#2a3d54;border-radius:4px;margin-bottom:12px}
.chart i{background:var(--accent)}
.legend{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px 25px}
.legend div{display:flex;justify-content:space-between;align-items:center;gap:3px;color:var(--sub);font-size:14px}
.legend i{border-radius:2px;background:var(--accent)}
.legend b{color:var(--fg)}
.foot{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;border-top:1px solid var(--line);padding-top:13px;margin-top:16px}
.foot b{display:block;font-size:16px}
details{margin-top:14px;font-size:13px;color:var(--sub)}
summary{cursor:pointer;display:list-item;width:fit-content;color:var(--blue)}
details p{margin-top:6px}
.warning{color:#fed6a0;background:#372d27;border:1px solid #70573d;border-radius:8px;padding:11px 13px;font-size:14px;margin:11px 0}
.actions,.units{background:#0e1b2c;border-radius:9px;display:flex;gap:3px;padding:4px}
.actions button,.units button{flex:1;min-height:35px;padding:6px 2px;font-size:14px;background:none;border:0;color:var(--sub);font-weight:600;border-radius:6px}
.actions button[aria-pressed=true],.units button[aria-pressed=true]{color:#ffe1ae;background:#41372f}
.actions button:disabled{color:#718297}
.title-row{margin:0 0 14px;display:flex;align-items:center;justify-content:space-between;gap:5px}
.title-row h2{font-size:18px}
.action-hint{margin-top:9px;min-height:41px;font-size:13px;color:var(--sub)}
.field{margin-top:11px;display:grid;gap:6px}
.field label{font-size:14px;font-weight:600}
input[type=text],.fixed{width:100%;background:#0e1b2c;border:1px solid #41566e;border-radius:8px;font-size:17px;padding:9px 12px;height:45px;font-variant-numeric:tabular-nums}
input::placeholder{color:#8196af;font-size:14px}
.fixed{border-color:#27394f;background:#192d44;color:#b9d0e6;display:flex;justify-content:space-between;align-items:center}
.qty{display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:8px}
.units button{font-size:15px}
#fill{min-height:0;padding:0;background:none;border:0;color:var(--blue);font-size:13px;font-weight:500}
.preview{padding:12px 0;font-size:14px;min-height:48px;align-content:center}
.preview b{color:var(--gold);font-size:16px}
#invalid{color:#ffc3ad;font-size:13px;margin:0 0 10px}
.primary{color:#251e12;border:1px solid var(--gold);background:var(--gold);min-height:45px;width:100%;font-size:16px}
.panel.log{margin-top:14px;padding-top:13px}
.log header{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap}
.switch{display:flex;gap:15px}
.switch button{font-size:15px;border:0;border-bottom:2px solid transparent;background:none;color:var(--sub);border-radius:0;padding:9px 1px}
.switch button[aria-pressed=true]{color:var(--gold);border-color:var(--gold)}
#scope{background:#101e30;padding:6px 10px;border:1px solid var(--line);border-radius:7px;color:var(--sub);font-size:13px}
.data-row{display:grid;grid-template-columns:1.1fr 1fr 1fr 1fr 1.35fr 1fr;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line);font-size:14px}
.data-row.title{color:var(--sub);font-size:13px;padding:9px 0}
.data-row>span:nth-child(n+3){text-align:right}
.data-row b{display:block}
.data-row button{color:#ffd69c;min-height:32px;font-size:13px}
.no-data{border-top:1px solid var(--line);padding:22px 0 8px;text-align:center;color:var(--sub);font-size:14px}
#records{margin-top:11px}
dialog{background:var(--panel);color:var(--fg);width:min(435px,94vw);border:1px solid #546981;border-radius:15px;padding:22px;box-shadow:0 24px 90px #0008}
dialog::backdrop{background:#030a15bc}
dialog h2{font-size:21px}
#summary{display:grid;gap:10px;margin:18px 0}
dialog .line{border-bottom:1px solid var(--line);padding-bottom:9px;color:var(--sub)}
dialog .line b{color:var(--fg)}
dialog footer{display:grid;grid-template-columns:1fr 1.5fr;gap:9px;margin-top:20px}
#info{color:var(--sub);font-size:14px}
.help{font-size:13px;color:var(--sub);margin:14px 0}
@media(max-width:940px){.desk{grid-template-columns:1.15fr 1fr}.panel{padding:16px}.tickers button{padding:9px}.legend{gap:8px 13px}.totals div{padding-left:11px}.totals b{font-size:21px}.admin-nav a{font-size:13px}.actions button{font-size:13px}}
@media(max-width:800px){.desk,.maker{grid-template-columns:1fr}.maker{gap:10px;margin-bottom:10px}.tickers{grid-template-columns:repeat(3,minmax(0,1fr))}.admin-nav{grid-template-columns:repeat(5,minmax(0,1fr))}.admin-nav a,.admin-nav a:nth-last-child(-n+2),.admin-nav a:last-child{grid-column:span 1}.totals b{font-size:24px}}
@media(max-width:680px){
 body{padding:12px}
 .admin-head{margin-bottom:10px;gap:5px;grid-template-columns:minmax(0,1fr)}
 .admin-utility{grid-column:1;grid-row:auto}
 .admin-head h1{font-size:21px}
 .admin-utility a{font-size:12px;padding:3px 8px;min-height:31px}
 .admin-nav{display:none}
 .account{font-size:13px;margin:4px 0 12px}
 .tickers{gap:6px;margin-bottom:10px}
 .tickers button{font-size:14px;padding:7px 9px;gap:0}
 .tickers button small{font-size:11px}
 .tickers .maker-state{font-size:11px}
 .maker table,.maker th{font-size:12px}.maker td,.maker th{padding:4px 1px}
 .maker h2{font-size:16px}
 .tickers button[value=TW10]{font-size:12px;padding-inline:6px}
 .totals.long{grid-template-columns:1fr;gap:8px}.totals.long div{display:grid;grid-template-columns:1fr 1.4fr 1.35fr;gap:6px;align-items:center;padding:0;border:0}.totals.long div :not(:first-child){text-align:right}.totals.long b{font-size:15px}
 .legend.long div{align-items:flex-start;flex-direction:column}.foot.long{grid-template-columns:repeat(2,minmax(0,1fr))}.foot.long div:last-child{grid-column:1/-1}
 .desk{gap:10px}.panel{padding:14px}
 .legend div,.price{font-size:13px}
 .totals{gap:6px;margin:12px 0}.totals div{padding-left:8px}
 .totals b{font-size:clamp(17px,5vw,23px)}
 .totals small,.totals span,.foot small{font-size:12px}
 .foot{margin-top:12px;padding-top:10px}
 .foot b{font-size:14px}
 details{margin-top:10px}
 .stock-title h2{font-size:18px}
 .data-row.title{display:none}.data-row{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px 9px;font-size:13px;padding:13px 0}
 .data-row>span:nth-child(n+3){text-align:left}
 .data-row>span:before{display:block;color:var(--sub);font-size:11px;content:attr(data-title);margin-bottom:2px}
 .data-row button{margin-top:2px;min-height:36px}
 .switch{gap:12px}.switch button{font-size:14px}
}
@media(max-width:369px){.tickers button[value=TW10]{font-size:11px;padding-inline:3px}.totals.long b{font-size:13px}.panel{padding:12px}.tickers button{font-size:12px}.legend div{font-size:12px}.legend i{margin-right:4px}.totals div{padding-left:5px}.actions button{font-size:12px}.account{gap:4px}.price b{font-size:14px}.stock-title h2{font-size:17px}}
`;

function panel({products,events,orders,balance,max,selected,actions,makerEnabled}){
 const $=id=>document.getElementById(id);
 const form=$("command"),dialog=$("confirmDialog"),amount=$("amount"),limit=$("limit");
 const put=(id,value)=>{$(id).textContent=value};
 const num=x=>x.toLocaleString("zh-TW"),money=x=>(x/100).toLocaleString("zh-TW",{minimumFractionDigits:2,maximumFractionDigits:2});
 const qty=x=>num(x)+" 股";
 const lots=x=>x>=1000?num(Math.floor(x/1000))+" 張"+(x%1000?" "+qty(x%1000):""):qty(x);
 const isLimit=a=>a==="buyback"||a==="sell";
 const isIssue=a=>a==="ipo"||a==="increase";
 const get=s=>products.find(p=>p.symbol===s);
 const setPressed=(selector,val)=>document.querySelectorAll(selector).forEach(b=>b.setAttribute("aria-pressed",String(b.value===val)));
 const time=t=>new Date(t).toLocaleString("zh-TW",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Taipei",hourCycle:"h23"});
 const parsePrice=s=>{
  if(!/^\d{1,7}(\.\d{1,2})?$/.test(s))return 0;
  const [whole,part=""]=s.split(".");
  return Number(whole)*100+Number(part.padEnd(2,"0"));
 };
 const notes={
  ipo:"新股進入券商庫存。發行價用於記帳，不扣款。",
  increase:"按原核定價追加發行。新股進入券商可售庫存，不扣款。",
  sell:"手動掛賣使用可售庫存。成交款歸券商，剩餘股數保留至成交或撤單。",
  buyback:"使用券商餘額回購其他股東的現股。成交後轉入庫藏，未成交部分立即取消。",
  release:"按庫藏成本轉回券商可售庫存，恢復發行在外股數。",
  cancel:"只撤回這一筆賣單的未成交股數。已成交部分不變。"
 };
 let p=get(selected)||products[0],a="",unit="share",tab="events",pending=null,sending=false;
 const price=()=>isIssue(a)?p.ipoPriceCents:isLimit(a)?parsePrice(limit.value):0;
 const reference=()=>p.reference?.priceCents||0;
 const low=()=>Math.ceil(reference()*95/100),high=()=>Math.floor(reference()*105/100);
 const bound=()=>{
  if(isIssue(a))return Math.max(0,Math.min(100000000-p.capital.issued,max));
  if(a==="release")return Math.min(max,p.capital.treasury);
  const end=Math.min(max,a==="sell"?p.capital.available:p.capital.circulating);
  return price()?Math.min(end,Math.floor((a==="sell"?1000000000:Math.min(balance,1000000000))/price())):end;
 };
 function update(){
  const scale=unit==="lot"?1000:1;
  const cap=bound(),top=Math.floor(cap/scale),q=/^\d{1,6}$/.test(amount.value)?Number(amount.value)*scale:0,pr=price(),total=q*pr;
  $("fill").disabled=top===0;put("fill","填入上限 "+num(top)+(unit==="lot"?" 張":" 股"));
  amount.placeholder=top>0?"輸入"+(unit==="lot"?"張":"股")+"數":"無可用額度";
  const reason=(!p.reference&&a!=="release")?"等待有效參考價，請稍後重新整理。":
    isLimit(a)&&(!pr||pr<low()||pr>high())?"請輸入範圍內的限價，最多兩位小數。":
    !top&&cap>0?"不足 1 張，請切換為股。":
    !top?(a==="buyback"?"目前沒有可回購的流通股，或券商餘額不足。":a==="release"?"目前沒有庫藏股可釋出。":a==="sell"?"目前沒有可售股數。":"已達累計發行上限。"):
    !q&&amount.value?"請輸入正整數。":q>cap?"超過本次上限 "+qty(cap)+"，請調整數量。":"";
  put("invalid",reason);$("invalid").hidden=!reason;
  const valid=!!q&&!reason;
  $("preview").disabled=!valid||sending;
  put("equiv",valid?(unit==="lot"?num(q/1000)+" 張 ＝ "+qty(q):qty(q)+(q>=1000?" ＝ "+lots(q):"")):"1 張 ＝ 1,000 股");
  put("value",valid?(a==="release"?"釋出後可售 "+qty(p.capital.available+q):(a==="buyback"?"最多支出 ":a==="sell"?"委託金額 ":"入帳成本 ")+money(total)):"");
  return valid?{action:a,symbol:p.symbol,quantity:Number(amount.value),unit,priceCents:pr,shares:q}:null;
 }
 function chooseUnit(next){
  unit=next;setPressed(".units button",unit);update();
 }
 function selectAction(action){
  a=action;
  const cap=p.capital;
  put("method",actions[a]);
  setPressed(".actions button",a);
  put("hint",notes[a]);
  put("preview","預覽"+actions[a]);
  $("priceWrap").hidden=a==="release";
  $("fixed").hidden=!isIssue(a);
  limit.hidden=!isLimit(a);
  amount.value="";limit.value=reference()?(reference()/100).toFixed(2):"";
  put("priceLabel",isIssue(a)?"核定發行價":a==="sell"?"每股最低售價":"每股最高回購價");
  put("priceHelp",isIssue(a)?"每股符文石":reference()?money(low())+" – "+money(high()):"等待報價");
  put("fixedValue",money(p.ipoPriceCents));
  put("actionBalance",isIssue(a)?"累計 "+qty(cap.issued):a==="release"?"庫藏 "+qty(cap.treasury):a==="buyback"?"流通 "+qty(cap.circulating):"可售 "+qty(cap.available));
  chooseUnit("share");
 }
 function showMaker(){
  const {state,book,reserved,cash}=p.maker;
  put("makerStatus",state);
  $("makerStatus").classList.toggle("new",!book||!(book.bids.length&&book.asks.length));
  $("makerRefresh").href="/admin/issuer?symbol="+p.symbol;
  const at=book?new Date(book.at).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false}):"";
  put("makerWhen",p.name+(book?(p.reference.trialSeason?"　試撮基準 ":"　參考價 ")+money(book.referenceCents)+"　"+at+"（台北）":""));
  $("makerTrial").hidden=!(makerEnabled&&p.reference?.trialSeason);
  put("makerReserve","本檔造市保留　買單 "+money(cash)+" 符文石　賣單 "+qty(reserved));
  put("manualReserve","手動賣單另保留 "+qty(p.capital.reserved-reserved));
  $("makerReserve").hidden=$("manualReserve").hidden=makerEnabled===null;
  $("makerBook").hidden=!book;
  $("makerBook").setAttribute("aria-label",p.name+" 自動造市五檔");
  const rows=$("makerRows");rows.replaceChildren();
  if(!book)return;
  for(let i=0;i<5;i++){
   const bid=book.bids[i],ask=book.asks[i],row=rows.insertRow();
   for(const value of [bid?num(bid.quantity):"—",bid?money(bid.priceCents):"—",ask?money(ask.priceCents):"—",ask?num(ask.quantity):"—"])row.insertCell().textContent=value;
  }
 }
 function choose(s){
  p=get(s)||products[0];const c=p.capital;
  setPressed(".tickers button",p.symbol);
  document.querySelector(".admin-utility a:last-child").href="/admin/issuer?symbol="+p.symbol;
  showMaker();
  put("product",p.name);
  put("stage",p.hasIPO?"發行完成":"尚未發行");
  const phase=!p.reference?"天梯待確認":p.reference.trialSeason?"試撮中":"天梯正式上市";
  put("when",phase+" ｜ "+(Number.isSafeInteger(c.asOf)?"股本更新 "+new Date(c.asOf).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false})+"（台北）":"更新時間待核對"));
  const seen=Number.isSafeInteger(c.netShares)&&typeof c.reconciled==="boolean";
  put("netResult",seen?(c.reconciled?"帳實相符":"請核對帳務")+" · 淨額 "+num(c.netShares)+" 股，差額 "+num(c.difference)+" 股":"尚未取得完整對帳資料");
  put("netFormula",seen?"多頭 "+num(c.longHoldings)+" ＋ 全部掛賣保留 "+num(c.sellReserved)+" ＋ 庫藏 "+num(c.treasury)+" − 未回補 "+num(c.shortDebt)+"（含回補保留 "+num(c.coverReserved)+"）。":"");
  const margin=[c.pendingShortCollateralCents,c.shortCollateralCents,c.shortProceedsCents];
  const verifiedMargin=margin.every(v=>Number.isSafeInteger(v)&&v>=0)&&c.shortCollateralCents===c.shortProceedsCents;
  put("bookMargin",seen&&verifiedMargin?"本檔全市場（符文石）　開空掛單預留 "+money(margin[0])+" ｜ 已成交自有保證金 "+money(margin[1])+" ｜ 鎖定賣款 "+money(margin[2]):"開空保證金待核對");
  put("historyTotal",seen?"累計成交 "+num(c.tradeVolume)+" 股，發行前成交 "+num(c.preIssueVolume)+" 股。":"");
  put("exposure",seen?"信用與當沖另計（股）　融資 "+num(c.financed)+" ｜ 融券 "+num(c.marginShort)+" ｜ 已借未賣 "+num(c.borrowed)+" ｜ 借券賣出 "+num(c.borrowShort)+" ｜ 當沖未回補 "+num(c.daytradeShort):"");
  $("stage").classList.toggle("new",!p.hasIPO);
  put("quoteType",p.reference?.trialSeason?"試撮基準":"參考價");
  put("quote",reference()?money(reference()):"待報價");
  for(const id of ["issued","outstanding","circulating","increased","inventory","treasury","reserved","available"]){
   put(id,num(c[id]));
   if($(id+"Unit"))put(id+"Unit",c[id]>=1000?lots(c[id]):c[id]?"未滿 1 張":"0 張");
  }
  const long=Math.max(c.issued,c.inventory)>=1000000;
  for(const selector of [".totals",".legend",".foot"])document.querySelector(selector).classList.toggle("long",long||selector===".foot"&&c.treasuryCostCents>=100000000);
  put("circulatingLegend",num(c.circulating));put("treasuryCost",money(c.treasuryCostCents));
  put("base",money(p.ipoPriceCents));
  $("untracked").hidden=!c.untracked;
  put("untracked","券商另持有 "+qty(c.untracked)+" 未列入發行股本，流通股數以 0 為下限。");
  for(const seg of document.querySelectorAll(".chart i")){
   const q=c[seg.dataset.field];seg.hidden=q===0;seg.style.flex=String(q);
  }
  const issue=p.hasIPO?"increase":"ipo";
  $("issuance").value=issue;put("issuance",p.hasIPO?"增資發行":"首次發行");
  for(const b of document.querySelectorAll(".actions button"))b.disabled=!p.hasIPO&&b.value!==issue&&!(b.value==="sell"&&c.available>0);
  selectAction(issue);
  renderLog();
 }
 const detail=(title,value)=>{
  const row=document.createElement("div");row.className="line";
  const name=document.createElement("span"),text=document.createElement("b");name.textContent=title;text.textContent=value;
  row.append(name,text);$("summary").append(row);
 };
 function preview(x){
  if(!x||sending)return;
  pending=x;const prod=get(x.symbol),c=prod.capital,q=x.shares,total=x.priceCents*q;
  put("confirmTitle","確認"+actions[x.action]);put("commit","確認"+actions[x.action]);put("info",notes[x.action]);
  $("summary").replaceChildren();
  detail("操作帳戶","券商專戶");
  detail("商品",prod.name+" · "+prod.code);
  detail(x.action==="cancel"?"撤回餘量":"本次數量",x.unit==="lot"?num(x.quantity)+" 張 ＝ "+qty(q):qty(q));
  if(x.priceCents)detail(isIssue(x.action)?"每股發行價":"每股限價",money(x.priceCents));
  if(x.action==="cancel"){
   detail("原賣單限價",money(x.orderPrice));detail("賣單尾碼",x.issueId.slice(-10));
  }else if(x.action==="release"){
   detail("釋出後庫藏股",qty(c.treasury-q));detail("釋出後可售",qty(c.available+q));
  }else{
   detail(isIssue(x.action)?"入帳成本":x.action==="buyback"?"最多支出":"委託金額",money(total)+" 符文石");
   if(isIssue(x.action)){
    detail("發行後總股數",qty(c.issued+q));detail("發行後可售",qty(c.available+q));
   }
   if(x.action==="buyback")detail("全數成交後庫藏股",qty(c.treasury+q));
  }
  dialog.showModal();$("back").focus();
 }
 function renderLog(){
  setPressed(".switch button",tab);
  const scope=s=>$("scope").value==="all"||s.symbol===p.symbol,active=tab==="orders",list=(active?orders:events).filter(scope);
  put("ordersTab","手動賣單 ("+orders.filter(scope).length+")");
  const root=$("records");root.replaceChildren();
  if(!list.length){
   const empty=document.createElement("p");empty.className="no-data";
   empty.textContent=active?"沒有待成交的手動賣單。":"尚無發行、增資、回購或釋出紀錄。";
   root.append(empty);return;
  }
  const titles=active?["掛單時間","商品","原始股數","賣出限價","待成交股數","操作"]:["時間","商品","異動","實際股數","入帳金額","收據尾碼"];
  const row=(cells,head=false)=>{
   const el=document.createElement("div");el.className="data-row"+(head?" title":"");
   cells.forEach((value,i)=>{
    const cell=document.createElement("span");cell.dataset.title=titles[i];
    if(value instanceof Node)cell.append(value);else cell.textContent=value;
    el.append(cell);
   });
   root.append(el);
  };
  row(titles,true);
  for(const item of list){
   const target=get(item.symbol);
   if(active){
    const b=document.createElement("button");b.type="button";b.textContent="撤單";b.setAttribute("aria-label","撤銷 "+target.name+" "+qty(item.remaining)+" 賣單");
    b.onclick=()=>preview({action:"cancel",symbol:item.symbol,quantity:item.remaining,shares:item.remaining,unit:"share",priceCents:0,issueId:item.orderId,orderPrice:item.priceCents});
    row([time(item.at),target.code,num(item.quantity),money(item.priceCents),num(item.remaining),b]);
   }else{
    const q=item.action==="buyback"?num(item.quantity)+" / "+num(item.requested):num(item.quantity);
    row([time(item.at),target.code,actions[item.action],q,money(item.costCents),item.issueId.slice(-10)]);
   }
  }
 }
 for(const b of document.querySelectorAll(".tickers button"))b.onclick=()=>choose(b.value);
 for(const b of document.querySelectorAll(".actions button"))b.onclick=()=>selectAction(b.value);
 for(const b of document.querySelectorAll(".units button"))b.onclick=()=>chooseUnit(b.value);
 for(const b of document.querySelectorAll(".switch button"))b.onclick=()=>{tab=b.value;renderLog()};
 $("scope").onchange=renderLog;
 $("fill").onclick=()=>{amount.value=String(Math.floor(bound()/(unit==="lot"?1000:1)));update()};
 amount.oninput=limit.oninput=update;
 form.onsubmit=e=>{e.preventDefault();preview(update())};
 $("back").onclick=()=>dialog.close();
 dialog.onclose=()=>{pending=null};
 $("commit").onclick=()=>{
  if(!pending||sending)return;
  sending=true;$("commit").disabled=true;$("back").disabled=true;put("commit","送出中…");
  for(const name of ["action","symbol","quantity","unit","priceCents","issueId"]){
   if(pending[name]!=null)form.elements.namedItem(name).value=pending[name];
  }
  form.elements.namedItem("confirmed").value="yes";
  HTMLFormElement.prototype.submit.call(form);
 };
 addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
 choose(p.symbol);
}

export function renderIssuer({data,error="",key="",notice="",selected="",checkRecords=false}){
 const target=validSymbol(selected)?selected:"NAGI";
 const refresh="/admin/issuer?symbol="+target;
 const head=`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>發行與券商庫存｜${releaseVersion} 六檔自動造市版</title><style>${adminCss}${css}</style></head><body>${adminHeader("發行與券商庫存｜@version 六檔自動造市版","/admin/issuer",{refresh})}${adminNotice(notice)}`;
 const account=`<a href="https://hs-global-indices.chi860528.workers.dev/holders" target="_blank" rel="noopener noreferrer">前往個人帳戶 ↗</a>`;
 const end="</body></html>";
 if(error||!separated(data)){
  const description=error||(data?.capitalVersion===2&&!data?.issuer?"請使用西陵珩帳號登入個人帳戶並完成開戶。發行人須在最近 24 小時內完成身分驗證。":notReady);
  return head+`<main class="panel"><h2>${error?"請重新核對":"發行管理尚未就緒"}</h2><p class="warning">${esc(description)}</p>${checkRecords?"<p>交易站可能已受理。請先核對異動紀錄、待成交賣單與券商餘額，避免重複操作。</p>":""}<div class="spread"><a href="${refresh}">重新查詢庫存</a>${account}</div></main>`+end;
 }
 const products=data.products.map(p=>({symbol:p.symbol,name:labels[p.symbol],code:code(p.symbol),ipoPriceCents:p.ipoPriceCents,hasIPO:!!p.issued,capital:Object.fromEntries([...capFields,...auditFields].map(k=>[k,p.capital[k]])),reference:p.reference?{priceCents:p.reference.priceCents,trialSeason:p.reference.trialSeason??null}:null}));
 const events=data.events.map(({issueId,action,symbol,quantity,requested,costCents,at})=>({issueId,action,symbol,quantity,requested,costCents,at}));
 const orders=data.sellOrders.map(({orderId,symbol,quantity,remaining,priceCents,at})=>({orderId,symbol,quantity,remaining,priceCents,at}));
 const makerEnabled=data.maker?.enabled??null;
 for(const p of products)p.maker=makerView(data.maker,p);
 const props=JSON.stringify({products,events,orders,balance:data.issuer.balanceCents,max:data.maxQuantity,selected:target,actions,makerEnabled}).replaceAll("<","\\u003c");
 const bar=[["circulating","流通股","mint"],["available","可售庫存","blue"],["reserved","掛賣保留","gold"],["treasury","庫藏股","lilac"]];
 return head+`
 <main>
 <div class="account"><span><i class="dot"></i><strong>券商專戶</strong>　券商可用符文石 <strong>${points(data.issuer.balanceCents)}</strong></span>${account}</div>
 <p class="help">西陵珩已通過發行人驗證。庫存、掛賣收入與回購支出只記入券商專戶，不影響個人餘額與損益。</p>
 <noscript><p class="warning">請開啟 JavaScript 以檢視庫存、預覽及確認操作。</p></noscript>
 <nav class="tickers" aria-label="選擇商品與查看造市狀態">${products.map(p=>`<button value="${p.symbol}" aria-pressed="${target===p.symbol}"><small>${p.code}</small>${p.name}<span class="maker-state${p.maker.book&&(p.maker.book.bids.length||p.maker.book.asks.length)?" quoting":""}">${p.maker.state}</span></button>`).join("")}</nav>
 <section class="panel maker" aria-label="券商自動造市">
  <div>
   <div class="line"><h2>自動造市五檔</h2><span class="tag" id="makerStatus" role="status"></span><a href="${refresh}" id="makerRefresh">更新快照</a></div>
   <p id="makerWhen"></p>
   <p id="makerTrial" hidden>試撮期間按有效試撮基準提供現股造市，禁止新開空單。</p>
   <p>${makerEnabled===null?"自動造市待升級。交易站尚未提供造市資料，仍可手動掛賣。":makerEnabled?"報價有效時，系統會自動掛單，無須手動掛賣。賣一按基準價掛出，買一低 0.01，每檔差 0.01。資金或庫存不足時會縮量或暫停。":"自動造市已停用，仍可手動掛賣。"}</p>
   <p id="makerReserve"></p><p id="manualReserve"></p>
  </div>
  <table id="makerBook" hidden>
   <thead><tr><th scope="col">買量（股）</th><th scope="col">委買價</th><th scope="col">委賣價</th><th scope="col">賣量（股）</th></tr></thead>
   <tbody id="makerRows"></tbody>
  </table>
 </section>
 <div class="desk">
 <section class="panel">
  <div class="stock-title"><div class="line"><h2 id="product">商品庫存</h2><span class="tag" id="stage"></span></div><p class="price"><span id="quoteType">參考價</span><b id="quote"></b></p></div>
  <p class="help" id="when"></p>
  <div class="totals">
    <div><small>累計發行股數</small><b id="issued"></b><span id="issuedUnit"></span></div>
    <div><small>發行在外股數</small><b id="outstanding"></b><span id="outstandingUnit"></span></div>
    <div><small>流通股數</small><b id="circulating"></b><span id="circulatingUnit"></span></div>
  </div>
  <div class="chart" aria-hidden="true">${bar.map(([id,,color])=>`<i data-field="${id}" style="--accent:var(--${color})"></i>`).join("")}</div>
  <div class="legend">${bar.map(([id,name,color])=>`<div><span><i style="--accent:var(--${color})"></i>${name}</span><b id="${id==="circulating"?"circulatingLegend":id}"></b></div>`).join("")}</div>
  <div class="foot">
   <div><small>券商庫存（股）</small><b id="inventory"></b></div>
   <div><small>累計增資（股）</small><b id="increased"></b></div>
   <div><small>庫藏總成本</small><b id="treasuryCost"></b></div>
  </div>
  <details open><summary id="netResult">股本對帳</summary><p id="netFormula"></p><p id="bookMargin"></p><p id="historyTotal"></p><p id="exposure"></p></details>
  <p class="warning" hidden id="untracked"></p>
  <details><summary>股數如何計算？</summary>
   <p>累計發行 ＝ 首次發行 ＋ 歷次增資。核定價為每股 <b id="base"></b> 符文石。</p>
   <p>發行在外 ＝ 累計發行 − 庫藏股。券商庫存 ＝ 可售庫存 ＋ 掛賣保留。掛賣保留含造市與手動賣單。</p>
   <p>流通股數 ＝ 發行在外 − 券商庫存，最低為 0。券商掛賣需成交後才會增加流通量。</p>
   <p>每張 1,000 股，每次上限 ${n(data.maxQuantity)} 股。每檔累計發行上限 1 億股，單筆掛賣與回購最多 1,000 萬符文石。</p>
  </details>
 </section>
 <section class="panel">
  <div class="title-row"><h2 id="method">庫存操作</h2><span id="actionBalance" class="muted"></span></div>
  <div class="actions" role="group" aria-label="選擇操作"><button id="issuance" type="button" value="ipo">首次發行</button><button type="button" value="sell">掛賣</button><button type="button" value="buyback">回購</button><button type="button" value="release">釋出</button></div>
  <p class="action-hint" id="hint"></p>
  <form method="post" action="/admin/issuer" id="command" autocomplete="off">
   <input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="issueId" value="${randomUUID()}"><input type="hidden" name="revision" value="${data.issuer.revision}">
   ${["symbol","action","quantity","unit","priceCents","confirmed"].map(k=>`<input type="hidden" name="${k}" value="">`).join("")}
   <div class="field" id="priceWrap"><div class="line"><label for="limit" id="priceLabel">每股價格</label><small id="priceHelp"></small></div>
    <div class="fixed" id="fixed"><b id="fixedValue"></b><small>固定價格</small></div>
    <input type="text" id="limit" inputmode="decimal" aria-describedby="priceHelp" hidden>
   </div>
   <div class="field"><div class="line"><label for="amount">操作數量</label><button type="button" id="fill" title="填入目前上限">上限</button></div>
    <div class="qty"><input type="text" id="amount" inputmode="numeric" aria-describedby="equiv invalid" placeholder="輸入股數">
    <div class="units" role="group" aria-label="數量單位"><button type="button" value="share">股</button><button type="button" value="lot">張</button></div></div>
   </div>
   <div class="preview spread" aria-live="polite"><span id="equiv">1 張 ＝ 1,000 股</span><b id="value"></b></div>
   <p role="alert" id="invalid" hidden></p>
   <button type="submit" id="preview" class="primary" disabled>預覽操作</button>
  </form>
 </section>
 </div>
 <section class="panel log">
  <header><div class="switch" role="group" aria-label="紀錄類別"><button value="events">資本異動</button><button id="ordersTab" value="orders">手動賣單</button></div>
  <select id="scope" aria-label="紀錄商品範圍"><option value="all">全部商品</option><option value="current">只看所選商品</option></select></header>
  <div id="records"></div>
  <p class="help">顯示最近 60 筆資本異動，回購股數以「成交 / 申請」表示。時間採台北時間，完整成交明細請至正式交易頁查詢。</p>
 </section>
 <p class="help">${releaseVersion}　券商專用，請勿將此頁加入直播。資料為載入時快照，送出前會重新核對券商帳戶與行情。</p>
 </main>
 <dialog id="confirmDialog" aria-labelledby="confirmTitle">
  <h2 id="confirmTitle">確認操作</h2><div id="summary"></div><p id="info"></p>
  <footer><button id="back" type="button" autofocus>返回修改</button><button type="button" id="commit" class="primary">確認送出</button></footer>
 </dialog>
 <script>(${panel.toString()})(${props});</script>`+end;
}

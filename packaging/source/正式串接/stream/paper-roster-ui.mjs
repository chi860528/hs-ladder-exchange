import {releaseVersion} from "./version.mjs"
import {adminCss,adminHeader} from "./admin-ui.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s),safe=n=>Number.isSafeInteger(n)&&n>=0,maybe=n=>n===null||Number.isSafeInteger(n),moneyMaybe=n=>n===null||safe(n);
const labels={NAGI:"皓賢正股",NAGIR:"皓賢反1",NAGI2:"皓賢正2",JS5:"賊克",SHAXY:"薛喜",TW10:"台灣Top10"};
const symbolLabel=k=>k==="NAGI2"?"NAGIL":k;
const optional=n=>n===undefined||n===null||safe(n);
const sum=(rows,k)=>{const n=rows.reduce((v,r)=>v+r[k],0);if(!Number.isSafeInteger(n))throw Error("股東名冊合計超出安全範圍");return n};
export function normalizeRosterItem(a){
 if(!hash(a?.accountRef)||a.accountRef==="0".repeat(64)||!safe(a.balanceCents)||!optional(a.reservedCashCents)||!moneyMaybe(a.migratedCents)||!safe(a.costCents)||!safe(a.shares)||!moneyMaybe(a.marketCents)||!maybe(a.unrealizedCents)||!Number.isSafeInteger(a.realizedCents)||!Array.isArray(a.positions)||a.login!=null&&(typeof a.login!=="string"||!/^[A-Za-z0-9_]{1,30}$/.test(a.login)))throw Error("股東名冊帳戶格式異常");
 const seen=new Set(),positions=a.positions.map(p=>{
  if(!Object.hasOwn(labels,p?.symbol)||seen.has(p.symbol)||!safe(p.quantity)||p.quantity<=0||!safe(p.costCents)||!moneyMaybe(p.marketCents)||![p.reservedQuantity,p.availableQuantity,p.reservedCostCents].every(optional))throw Error("股東名冊商品持股資料異常");
  seen.add(p.symbol);
  if(p.reservedQuantity!=null&&p.reservedQuantity>p.quantity||p.availableQuantity!=null&&p.availableQuantity>p.quantity||p.reservedQuantity!=null&&p.availableQuantity!=null&&p.reservedQuantity+p.availableQuantity!==p.quantity||p.reservedCostCents!=null&&p.reservedCostCents>p.costCents)throw Error("預留股數或成本與總持股不符");
  return {symbol:p.symbol,quantity:p.quantity,costCents:p.costCents,marketCents:p.marketCents,reservedQuantity:p.reservedQuantity??null,availableQuantity:p.availableQuantity??null,reservedCostCents:p.reservedCostCents??null};
 });
 const known=positions.every(p=>p.marketCents!==null),expectedMarket=known?sum(positions,"marketCents"):null;
 if(sum(positions,"quantity")!==a.shares||sum(positions,"costCents")!==a.costCents||a.marketCents!==expectedMarket||a.unrealizedCents!==(known?expectedMarket-a.costCents:null))throw Error("股東名冊商品合計與帳戶總額不符");
 return {accountRef:a.accountRef,login:a.login??null,balanceCents:a.balanceCents,reservedCashCents:a.reservedCashCents??null,migratedCents:a.migratedCents,costCents:a.costCents,shares:a.shares,marketCents:a.marketCents,unrealizedCents:a.unrealizedCents,realizedCents:a.realizedCents,positions};
}
const stages={
 ROSTER_AUTH:"管理授權核對",ROSTER_SEPARATION:"券商庫存分帳待核對",ROSTER_ACCOUNTS:"帳戶清單",ROSTER_ORDERS:"掛單查詢",
 ROSTER_SNAPSHOT:"帳戶版本核對",ROSTER_ESCROW:"掛單預留核對",ROSTER_POSITIONS:"持股與成本核對"
};
const notices={
 ROSTER_NAMES:"部分 Twitch 名稱尚待核對，請依帳戶代號確認。",ROSTER_ARCHIVE:"舊結轉收據暫時無法查詢，現有餘額及持股仍可核對。",
 ROSTER_OLD:"尚未確認雲端分帳版本，舊帳戶可能包含券商庫存。請先核對版本，再使用個人績效。"
};
async function rosterPage(url,key,fetcher,delay,authorized){
 const u=new URL(url);
 for(let attempt=0;attempt<2;attempt++){
  if(!authorized())throw Error("主播授權或配對已變更，請返回券商大廳確認。");
  let r,data;
  try{
   r=await fetcher(u.href,{method:"GET",headers:{Authorization:"Bearer "+key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
   try{data=await r.json()}catch{}
  }catch{}
  if(r?.ok&&data)return data;
  if(r?.status===401||r?.status===403)throw Error("名冊管理授權未通過（"+r.status+"），請回券商大廳確認登入與配對。");
  if(!attempt&&(!r||r.ok||[408,409,500,502,503,504].includes(r.status))){
   // Retry the same read-only cursor once. A smaller page helps when an
   // unusually large set of positions or orders exceeded the service limit.
   u.searchParams.set("limit","12");await delay(350);continue;
  }
  const code=typeof data?.code==="string"&&Object.hasOwn(stages,data.code)?data.code:null;
  const details=code?"，"+stages[code]+"（"+code+"）":"";
  if(r?.status===409)throw Error("查詢時帳戶或委託已更新，請稍後重新讀取。");
  if(r?.ok)throw Error("名冊服務回傳的資料不完整，請稍後重新讀取。");
  throw Error("股東總名冊暫時無法讀取（"+(r?.status??"連線未完成")+"）"+details+"。請稍後重試，無須重做結轉。");
 }
}
export async function fetchPaperRoster(base,key,{fetcher=fetch,delay=ms=>new Promise(resolve=>setTimeout(resolve,ms)),authorized=()=>true}={}){
 if(!/^[A-Za-z0-9_-]{43}$/.test(key||""))throw Error("請在券商大廳確認正式站配對。");
 const u=new URL("/api/paper/portfolio/broker",base);if(u.protocol!=="https:"||u.username||u.password)throw Error("股東服務網址異常");
 const warnings=new Set(),rows=[];let after=null,firstAsOf=null,lastAsOf=null;
 for(let page=0;page<256;page++){
  if(after)u.searchParams.set("after",after);
  const x=await rosterPage(u.href,key,fetcher,delay,authorized);
  if(!Array.isArray(x.items)||x.items.length>100||!safe(x.asOf)||x.asOf<=0||lastAsOf!==null&&x.asOf<lastAsOf)throw Error("股東名冊資料格式異常");
  if(!["V33.7","V33.8"].includes(x.version))warnings.add("ROSTER_OLD");
  if(Array.isArray(x.warnings))for(const w of x.warnings)if(typeof w==="string"&&Object.hasOwn(notices,w))warnings.add(w);
  firstAsOf??=x.asOf;lastAsOf=x.asOf;
  let prev=after??"";const items=x.items.map(row=>{const a=normalizeRosterItem(row);if(a.accountRef<=prev)throw Error("股東名冊重覆帳戶或排序異常");prev=a.accountRef;return a});
  rows.push(...items);
  if(x.nextAfter==null||x.nextAfter===""){
   for(const k of ["balanceCents","costCents","shares","realizedCents"])sum(rows,k);
   for(const k of ["migratedCents","marketCents","reservedCashCents"])if(rows.every(r=>r[k]!==null))sum(rows,k);
   return {rows,asOf:lastAsOf,firstAsOf,warnings:[...warnings]};
  }
  if(!hash(x.nextAfter)||x.nextAfter!==prev||!items.length||x.nextAfter<=String(after??""))throw Error("股東名冊分頁異常");
  after=x.nextAfter;
 }throw Error("股東名冊超過本機讀取上限，請聯絡管理員")
}
const points=n=>Number.isFinite(n)?(n/100).toLocaleString("zh-TW",{minimumFractionDigits:2,maximumFractionDigits:2}):"待估",number=n=>Number.isFinite(n)?n.toLocaleString("zh-TW"):"—",reservedPoints=n=>n===null||n===undefined?"待服務確認":points(n),positive=n=>n>0?"up":n<0?"down":"";
function reservedQty(positions){return positions.every(p=>p.reservedQuantity!=null)?sum(positions,"reservedQuantity"):null}
function availableQty(positions){return positions.every(p=>p.availableQuantity!=null)?sum(positions,"availableQuantity"):null}
export function renderPaperRoster({roster,aliases=new Map(),error="",migrated=false}){
 const rows=roster?.rows?.map(normalizeRosterItem)??[],known=rows.every(x=>x.marketCents!==null),knownReserved=rows.every(x=>x.reservedCashCents!==null),total=(k)=>sum(rows,k),knownShares=rows.every(r=>reservedQty(r.positions)!==null);
 const vals=r=>({balance:r.balanceCents,reserved:r.reservedCashCents,shares:r.shares,locked:reservedQty(r.positions),cost:r.costCents,market:r.marketCents,gain:r.unrealizedCents,pct:r.unrealizedCents!==null&&r.costCents?r.unrealizedCents/r.costCents*100:null,realized:r.realizedCents});
 const fields=[["balance","可用符文石"],["reserved","預留符文石"],["shares","總持股"],["locked","預留股數"],["market","現股市值"],["gain","未實現損益"],["pct","報酬率"],["realized","累計已實現"]];
 const cards=[["已開戶",number(rows.length),"位","現股總持股 "+number(total("shares"))+" 股"],["可用符文石",points(total("balanceCents")),"","預留 "+(knownReserved?points(total("reservedCashCents")):"待服務確認")],["現股持倉市值",known?points(total("marketCents")):"待完整估值","","預留股數 "+(knownShares?number(rows.reduce((n,r)=>n+reservedQty(r.positions),0))+" 股":"待服務確認")],["累計模擬已實現",points(total("realizedCents")),"","含各紙上交易、信用與當沖"]];
 return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${releaseVersion} 股東總名冊</title><style>${adminCss}section{background:#192332;padding:20px;border:1px solid #40536b;border-radius:12px;margin:18px 0;min-width:0}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.card{background:#202d3e;padding:14px;border:1px solid #40536b;border-radius:10px;min-width:0}.card strong{display:block;margin:8px 0;font-size:clamp(18px,2.1vw,26px);color:#efc56c;font-variant-numeric:tabular-nums;line-height:1.3}.card small{display:block;color:#a7bacb}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;white-space:nowrap;min-width:1020px}th,td{padding:10px;border-bottom:1px solid #40536b;text-align:right;vertical-align:top}td:first-child,th:first-child{text-align:left}th button,button.sort-dir{border:none;padding:5px 8px;font-weight:700;cursor:pointer;color:#e8edf5;background:#2b4057;border-radius:6px}input,select{font:inherit;background:#202d3e;color:white;border:1px solid #40536b;border-radius:8px;padding:9px 12px}a{color:#efc56c}.tools{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}.tools input{width:min(100%,350px)}.up{color:#ff607b}.down{color:#35cdb7}.position-list{text-align:left;white-space:normal;min-width:200px}.position-list summary{cursor:pointer;font-weight:700;color:#efc56c}.position-list article{border:1px solid #40536b;margin:6px 0;padding:8px;border-radius:7px;font-size:13px}.position-list article span{display:block;white-space:normal}.mobile-sort{display:none}.roster-archive{margin-top:32px;color:#a7bacb;font-size:13px}.roster-archive summary{cursor:pointer;text-decoration:underline}.roster-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.roster-actions a{background:#202d3e;border:1px solid #40536b;border-radius:7px;color:#e8edf5;text-decoration:none;padding:7px 10px;font-weight:700}@media(max-width:1020px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}section{padding:16px}}@media(max-width:700px){section{padding:12px}.mobile-sort{display:flex;gap:8px;flex-wrap:wrap}.scroll{overflow:visible}table,tbody{display:block;min-width:0;white-space:normal}thead{display:none}tr[data-search]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;border:1px solid #40536b;background:#152334;border-radius:9px;margin:12px 0;padding:10px}tr[data-search][hidden]{display:none!important}td{display:block;text-align:left;padding:5px 3px;border-bottom:0;min-width:0;overflow-wrap:anywhere}td[data-label]::before{content:attr(data-label);display:block;color:#a7bacb;font-size:12px}td:first-child,.position-list{grid-column:1/-1;min-width:0}.position-list article{min-width:0}.tools input,.tools select{width:100%}}@media(max-width:360px){.grid{grid-template-columns:1fr}}</style>${adminHeader(releaseVersion+"｜正式股東總名冊","/admin")}<aside class="admin-note private-note"><p><strong>券商專用：</strong>本頁顯示個人帳戶。券商的發行庫存及賣款請至「IPO 發行管理」核對。</p><p>可用符文石與掛單預留分開列示。總股數及市值含掛賣預留股數。信用與當沖明細請看獨立管理頁。</p><p>累計模擬已實現為帳戶總值，不限現股。缺少有效行情或新版預留資料時不推算。</p>${migrated?"":'<p>如需核對舊帳務，請展開頁尾的封存稽核資料。</p>'}</aside>${(roster?.warnings??[]).filter(w=>Object.hasOwn(notices,w)).map(w=>'<p class="admin-banner" role="status">'+esc(notices[w])+'</p>').join("")}${error||!roster?`<section role="alert"><h2>目前未取得完整股東名冊</h2><p>${esc(error||"請先確認正式站配對與授權。")}</p><p>本次查詢未修改任何持股或餘額。名冊暫時無法顯示，帳戶數仍待核對。</p><nav class="roster-actions"><a href="/admin">重新讀取名冊</a></nav></section>`:`<section><h2>現行股東總覽</h2><div class="grid">${cards.map(([k,v,u,n])=>`<article class="card"><b>${k}</b><strong>${v}${u?" "+u:""}</strong><small>${n}</small></article>`).join("")}</div></section><section><h2>現行股東明細｜一鍵排序</h2><p>資料時間：${esc(new Date(roster.asOf).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"}))}${roster.firstAsOf&&roster.firstAsOf!==roster.asOf?"（分頁觀測期間，非同時快照）":""}。缺值置末。</p><div class="tools"><input id="search" type="search" placeholder="搜尋Twitch帳號／名冊代號"><select id="product"><option value="">全部商品</option>${Object.entries(labels).map(([k,v])=>`<option value="${k}">${symbolLabel(k)} ${v}</option>`).join("")}</select><div class="mobile-sort"><select id="sortMobile">${fields.map(([k,n])=>`<option value="${k}">${n}</option>`).join("")}</select><button type="button" class="sort-dir" id="mobileDir">由高至低</button></div></div><div class="scroll"><table><thead><tr><th>股東／核對碼</th><th><button data-sort="balance">可用符文石 ⇅</button></th><th><button data-sort="reserved">預留符文石 ⇅</button></th><th><button data-sort="shares">總持股 ⇅</button></th><th><button data-sort="locked">預留股數 ⇅</button></th><th><button data-sort="cost">現股成本 ⇅</button></th><th><button data-sort="market">現股市值 ⇅</button></th><th><button data-sort="gain">未實現 ⇅</button></th><th><button data-sort="pct">報酬率 ⇅</button></th><th><button data-sort="realized">累計已實現 ⇅</button></th><th>商品持股</th></tr></thead><tbody id="rows">${rows.map(r=>{
  const v=vals(r),alias=aliases.get(r.accountRef),user=r.login?"@"+r.login:alias||"未提供 Twitch 名稱";
  return `<tr data-search="${esc([user,alias,r.accountRef.slice(-12)].filter(Boolean).join(" "))}" data-products="${r.positions.map(p=>p.symbol).join(",")}" ${Object.entries(v).map(([k,x])=>`data-${k}="${x===null?"":x}"`).join(" ")}><td><strong>${esc(user)}</strong><br><small>${esc(r.accountRef.slice(-12))}${r.login&&alias?" ｜ "+esc(alias):""}</small></td><td data-label="可用符文石">${points(v.balance)}</td><td data-label="預留符文石">${reservedPoints(v.reserved)}</td><td data-label="總持股">${number(v.shares)}<br><small>可售 ${availableQty(r.positions)===null?"待服務確認":number(availableQty(r.positions))}</small></td><td data-label="預留股數">${v.locked===null?"待服務確認":number(v.locked)}</td><td data-label="現股成本">${points(v.cost)}</td><td data-label="現股市值">${points(v.market)}</td><td data-label="未實現" class="${positive(v.gain)}">${points(v.gain)}</td><td data-label="報酬率" class="${positive(v.pct)}">${v.pct===null?"—":v.pct.toFixed(2)+"%"}</td><td data-label="累計已實現" class="${positive(v.realized)}">${points(v.realized)}</td><td class="position-list" data-label="商品持股">${r.positions.length?`<details><summary>${r.positions.map(p=>symbolLabel(p.symbol)+" "+number(p.quantity)).join(" ／ ")}</summary>${r.positions.map(p=>`<article><b>${symbolLabel(p.symbol)} ${esc(labels[p.symbol])}</b><span>總持有 ${number(p.quantity)} 股 ｜ 可售 ${p.availableQuantity===null?"待服務確認":number(p.availableQuantity)}</span><span>預留 ${p.reservedQuantity===null?"待服務確認":number(p.reservedQuantity)+" 股"} ｜ 預留成本 ${reservedPoints(p.reservedCostCents)}</span><span>總成本 ${points(p.costCents)} ｜ 市值 ${points(p.marketCents)}</span><span class="${positive(p.marketCents===null?null:p.marketCents-p.costCents)}">未實現 ${p.marketCents===null?"待估":points(p.marketCents-p.costCents)}</span></article>`).join("")}</details>`:"無"}</td></tr>`
 }).join("")||'<tr><td colspan="11">尚無正式股東</td></tr>'}</tbody></table></div></section><script>const search=document.getElementById("search"),product=document.getElementById("product"),body=document.getElementById("rows"),mobileSort=document.getElementById("sortMobile"),mobileDir=document.getElementById("mobileDir");let composing=false,committed="",last="",asc=false;function filter(){for(const r of body.querySelectorAll("tr[data-search]"))r.hidden=!r.dataset.search.normalize("NFKC").toLowerCase().includes(committed)||(product.value&&!r.dataset.products.split(",").includes(product.value))}function commitSearch(){committed=search.value.normalize("NFKC").toLowerCase().trim().replace(/^@/,"");filter()}search.addEventListener("compositionstart",()=>composing=true);search.addEventListener("input",e=>{if(!composing&&!e.isComposing)commitSearch()});search.addEventListener("compositionend",()=>{composing=false;commitSearch()});product.onchange=filter;function sort(k,direction){asc=direction;last=k;for(const r of [...body.querySelectorAll("tr[data-search]")].sort((a,b)=>{let x=a.dataset[k]===""?null:Number(a.dataset[k]),y=b.dataset[k]===""?null:Number(b.dataset[k]);return x===null?y===null?0:1:y===null?-1:asc?x-y:y-x}))body.append(r);mobileDir.textContent=asc?"由低至高":"由高至低";mobileSort.value=k;filter()}for(const b of document.querySelectorAll("[data-sort]"))b.onclick=()=>sort(b.dataset.sort,last===b.dataset.sort?!asc:false);mobileSort.onchange=()=>sort(mobileSort.value,false);mobileDir.onclick=()=>sort(mobileSort.value,!asc);</script>`}<details class="roster-archive"><summary>封存稽核資料（非日常交易）</summary><p>保留歷史紀錄及已完成收據，避免帳務無法追溯。</p><nav class="roster-actions"><a href="/admin/history">歷史認股紀錄</a>${migrated?"":'<a href="/admin/migration">未完成舊帳務核對</a>'}</nav></details></html>`;
}

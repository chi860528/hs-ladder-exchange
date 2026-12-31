/* V19: desktop quote/K-line tabs and observed order-flow summary. No order book is fabricated. */
let marketViewMode="quote";
function initMarketView(){
 const q=document.getElementById("quoteView"),k=document.getElementById("klineView"),qb=document.getElementById("quoteTab"),kb=document.getElementById("klineTab");if(!q||!k||!qb||!kb)return;
 const show=m=>{marketViewMode=m;q.hidden=m!=="quote";k.hidden=m!=="kline";qb.classList.toggle("active",m==="quote");kb.classList.toggle("active",m==="kline");qb.setAttribute("aria-selected",String(m==="quote"));kb.setAttribute("aria-selected",String(m==="kline"))};
 qb.onclick=()=>show("quote");kb.onclick=()=>show("kline");show(new URLSearchParams(location.search).get("view")==="kline"?"kline":"quote");
}
function renderMarketStats(d,side){
 if(!d)return;
 const get=id=>document.getElementById(id),put=(id,val)=>{const n=get(id);if(n)n.textContent=val},fmt=n=>Number.isFinite(n)?n.toFixed(2):"—",num=n=>Number.isFinite(n)?n.toLocaleString("zh-TW"):"—";
 const t=Number.isFinite(d.quoteAt)?d.quoteAt:d.observedAt,day=Number.isFinite(t)?Math.floor((t+28800000)/86400000)*86400000-28800000:null,bar=(d.daily||[]).filter(b=>b.side===side&&b.t===day).at(-1);
 put("marketTime",Number.isFinite(d.observedAt)?new Intl.DateTimeFormat("zh-TW",{timeZone:"Asia/Taipei",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(new Date(d.observedAt)):"—");put("marketOpen",fmt(bar?.o));put("marketHigh",fmt(bar?.h));put("marketLow",fmt(bar?.l));put("marketAmplitude",bar?.o>0?fmt((bar.h-bar.l)/bar.o*100)+"%":"—");
 const v=d[side]||{},buy=Number.isFinite(v.buy)?v.buy:null,sell=Number.isFinite(v.sell)?v.sell:null,total=buy!==null&&sell!==null?buy+sell:null;put("marketVolume",num(v.volume));put("marketBuy",num(buy)+" 股");put("marketSell",num(sell)+" 股");
 const strip=get("marketFlowStrip"),b=get("marketBuyBar"),s=get("marketSellBar");if(strip&&b&&s){strip.classList.toggle("empty-flow",!(total>0));b.setAttribute("style","width:"+(total>0?(buy/total*100)+"%":"0%"));s.setAttribute("style","width:"+(total>0?(sell/total*100)+"%":"0%"));b.textContent=total>0?(buy/total*100).toFixed(1)+"%":"";s.textContent=total>0?(sell/total*100).toFixed(1)+"%":""}
 put("marketFlowNote",total===0?"本日尚無認股／轉倉成交":total===null?"等待成交資料":"實際觀測流入／流出占比（非委託簿）");
}
function marketChangeText(price,pct){
 if(!Number.isFinite(price)||!Number.isFinite(pct)||1+pct/100<=0)return "—";
 const base=price/(1+pct/100),diff=price-base,sign=n=>Math.abs(n)<.005?"0.00":(n>0?"+":"")+n.toFixed(2);
 return (pct>0?"▲ ":pct<0?"▼ ":"")+sign(diff)+" ("+sign(pct)+"%)";
}

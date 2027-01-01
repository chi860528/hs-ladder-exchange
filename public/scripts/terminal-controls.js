

function publicHistoryVolume(d,side,minutes){const map=new Map,idx=side==="long"?3:4;
 for(const r of d?.intraday||[]){if(!Number.isFinite(r[0])||!Number.isFinite(r[idx]))continue;const t=calendarBucket(r[0],minutes),b=map.get(t)||{volume:0};b.volume+=r[idx];map.set(t,b)}
 // Today's authoritative aggregate replaces the partial intraday sum on the daily chart.
 if(minutes===1440&&Number.isFinite(d?.quoteAt)&&Number.isFinite(d?.[side]?.volume)){map.set(calendarBucket(d.quoteAt,minutes),{volume:d[side].volume,buy:d[side].buy})}
 return map}
function draw(all){
 const oldAP=minutes===1440&&$("legacyRef").checked?historicalBars().filter(b=>!all.length||b.t<all[0].t):[],reference=side==="inverse"?inverseReferenceDaily(oldAP):oldAP;
 const result=drawHistoryChart({box:$("chart"),all,reference,minutes,rangeDays,mode,side,svg,fmt,clock,maPeriods:[5,10,20].filter(n=>$("ma"+n).checked),volumeMap:publicHistoryVolume(raw?.feed,side,minutes)});
 set("ohlc",result.ohlc);set("chartNote",result.note);updateHistoryLegend(result,fmt);
}
async function load(){try{const r=await fetch("/api/live-market?t="+Date.now(),{cache:"no-store"});if(!r.ok)throw Error();raw=await r.json();render()}catch{set("status","雲端行情暫不可取得，保留末筆","empty")}}
for(const s of ["long","inverse"])$(s+"Btn").onclick=()=>{side=s;const u=new URL(location.href);u.searchParams.set("instrument",s);history.replaceState(null,"",u);render()};document.querySelectorAll("[data-min]").forEach(b=>b.onclick=()=>{minutes=+b.dataset.min;document.querySelectorAll("[data-min]").forEach(x=>x.classList.toggle("active",x===b));render()});for(const m of ["line","candle"])$(m+"Btn").onclick=()=>{mode=m;for(const x of ["line","candle"])$(x+"Btn").classList.toggle("active",x===m);render()};$("ma5").onchange=$("ma10").onchange=$("ma20").onchange=$("legacyRef").onchange=render;document.querySelectorAll("[data-day-range]").forEach(b=>b.onclick=()=>{rangeDays=+b.dataset.dayRange;minutes=1440;document.querySelectorAll("[data-day-range]").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll("[data-min]").forEach(x=>x.classList.toggle("active",+x.dataset.min===1440));render()});$("refresh").onclick=load;$("download").onclick=()=>{if(!currentBars.length)return;const csv="\ufeff時間,開,高,低,收\n"+currentBars.map(b=>[clock(b.t),b.o,b.h,b.l,b.c].join(",")).join("\n"),url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download=(side==="long"?"NAGI":"NAGI-R")+"-"+minutes+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
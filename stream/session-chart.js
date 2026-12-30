/* V16 reusable, read-only observed intraday chart. No simulated order book or synthetic volume. */
let sessionFeed=null,sessionSide="long",sessionDays=1,sessionHover=null;
const sessionDay=86400000,sessionTW=28800000,sessionStep=300000;
const sessionDayStart=t=>Math.floor((t+sessionTW)/sessionDay)*sessionDay-sessionTW;
const sessionFmt=n=>Number.isFinite(n)?n.toFixed(2):"—";
const sessionDate=t=>new Intl.DateTimeFormat("zh-TW",{timeZone:"Asia/Taipei",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(t));
function sessionSVG(tag,a,text){const n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n}
function sessionRows(d){
 if(Array.isArray(d.intraday)&&d.intraday.length)return d.intraday;
 const map=new Map;for(const p of d.points||[]){if(!Number.isFinite(p.t))continue;const t=Math.floor(p.t/sessionStep)*sessionStep;map.set(t,[t,Number.isFinite(p.long)?p.long:null,Number.isFinite(p.inverse)?p.inverse:null,null,null])}
 return [...map.values()].sort((a,b)=>a[0]-b[0])
}
function renderSessionChart(feed,side){
 sessionFeed=feed;sessionSide=side;const box=document.getElementById("sessionChart"),desc=document.getElementById("sessionDesc"),hover=document.getElementById("sessionHover");if(!box)return;box.replaceChildren();sessionHover=null;if(!feed||!Number.isFinite(feed.quoteAt)){box.append(sessionSVG("text",{x:450,y:150,fill:"#9eb1c6","text-anchor":"middle"},"等待本機行情"));return}
 const lastDay=sessionDayStart(feed.quoteAt),start=lastDay-(sessionDays-1)*sessionDay,end=Math.max(start+7200000,Math.min(lastDay+sessionDay,Math.ceil(feed.quoteAt/3600000)*3600000+1)),idx=side==="inverse"?2:1,vi=side==="inverse"?4:3,arr=sessionRows(feed).filter(r=>r[0]>=start&&r[0]<=feed.quoteAt),rows=arr.filter(r=>Number.isFinite(r[idx]));
 if(!rows.length){desc.textContent="所選日期尚無有效觀測";box.append(sessionSVG("text",{x:450,y:150,fill:"#9eb1c6","text-anchor":"middle"},"資料不足，留白"));return}
 const daily=(feed.daily||[]).filter(b=>b.side===side&&Number.isFinite(b.c)&&b.t<start).sort((a,b)=>a.t-b.t),prior=daily.at(-1),base=prior?.c??rows[0][idx],vals=[base,...rows.map(r=>r[idx])],lo=Math.min(...vals),hi=Math.max(...vals),pad=Math.max(.03,(hi-lo)*.13),max=Math.max(1,...arr.map(r=>Number.isFinite(r[vi])?r[vi]:0)),X=t=>58+(t-start)/(end-start)*790,Y=v=>232-(v-lo+pad)/(hi-lo+2*pad)*194,V=n=>329-n/max*64;
 desc.textContent=sessionDate(start).slice(0,5)+" – "+sessionDate(feed.quoteAt)+" ｜ "+(prior?"前觀測日末價 "+sessionFmt(base):"首筆觀測基準 "+sessionFmt(base))+" ｜ 5分鐘快照；缺資料留白";
 for(let i=0;i<5;i++){const v=lo-pad+(hi-lo+2*pad)*i/4,y=Y(v);box.append(sessionSVG("line",{x1:58,x2:848,y1:y,y2:y,stroke:"#2d3a4b"}),sessionSVG("text",{x:48,y:y+4,fill:v>base?"#ff6d85":v<base?"#40d5a9":"#a8b9ce","text-anchor":"end","font-size":12},sessionFmt(v)))}
 const ticks=sessionDays===1?5:sessionDays+1;for(let i=0;i<ticks;i++){const t=start+(end-start)*i/(ticks-1),x=X(t);box.append(sessionSVG("line",{x1:x,x2:x,y1:32,y2:329,stroke:"#253344"}),sessionSVG("text",{x,y:250,fill:"#a8b9ce","font-size":12,"text-anchor":"middle"},sessionDays===1?sessionDate(t).slice(-5):sessionDate(t).slice(0,5)))}
 box.append(sessionSVG("line",{x1:58,x2:848,y1:Y(base),y2:Y(base),stroke:"#adbac9","stroke-dasharray":"5 4"}));
 let seg=[];const flush=()=>{if(seg.length>1)box.append(sessionSVG("polyline",{points:seg.map(r=>X(r[0])+","+Y(r[idx])).join(" "),fill:"none",stroke:"#79aaff","stroke-width":2.2,"stroke-linejoin":"round"}));else if(seg.length===1)box.append(sessionSVG("circle",{cx:X(seg[0][0]),cy:Y(seg[0][idx]),r:3,fill:"#79aaff"}));seg=[]};
 for(const r of rows){if(seg.length&&r[0]-seg.at(-1)[0]>2*sessionStep)flush();seg.push(r)}flush();
 box.append(sessionSVG("line",{x1:58,x2:848,y1:329,y2:329,stroke:"#52657a"}),sessionSVG("text",{x:58,y:270,fill:"#efc56c","font-size":12},"觀測成交量（股）"));
 const width=Math.max(1,Math.min(6,790*sessionStep/(end-start)*.75));for(const r of arr)if(Number.isFinite(r[vi])&&r[vi]>0)box.append(sessionSVG("rect",{x:X(r[0])-width/2,y:V(r[vi]),width,height:329-V(r[vi]),fill:"#f0b94f"}));
 const haveVolume=arr.some(r=>Number.isFinite(r[vi]));box.append(sessionSVG("text",{x:48,y:333,fill:"#a8b9ce","font-size":11,"text-anchor":"end"},"0"),sessionSVG("text",{x:48,y:268,fill:"#a8b9ce","font-size":11,"text-anchor":"end"},haveVolume?max:"—"),sessionSVG("text",{x:848,y:350,fill:"#a8b9ce","font-size":11,"text-anchor":"end"},haveVolume?"認股＋同檔換倉，非對戰場次":"等待新版同步成交量"));
 const last=rows.at(-1);box.append(sessionSVG("circle",{cx:X(last[0]),cy:Y(last[idx]),r:3.5,fill:"#efc56c"}));if(hover)hover.textContent="末筆 "+sessionDate(last[0])+" ｜ "+sessionFmt(last[idx])+" 點";
 sessionHover={rows,arr,idx,vi,start,end,X,feed};box.onpointermove=e=>{const r=box.getBoundingClientRect(),px=(e.clientX-r.left)*900/r.width;if(px<58||px>848)return;const t=start+(px-58)/790*(end-start),p=rows.reduce((a,b)=>Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a,rows[0]);if(hover)hover.textContent=sessionDate(p[0])+" ｜ "+sessionFmt(p[idx])+" 點 ｜ 觀測量 "+(Number.isFinite(p[vi])?p[vi]+" 股":"—")};box.onpointerleave=()=>{if(hover)hover.textContent="末筆 "+sessionDate(last[0])+" ｜ "+sessionFmt(last[idx])+" 點"}
}
function initSessionChart(){document.querySelectorAll("[data-session-days]").forEach(b=>b.onclick=()=>{sessionDays=+b.dataset.sessionDays;document.querySelectorAll("[data-session-days]").forEach(x=>x.classList.toggle("active",x===b));renderSessionChart(sessionFeed,sessionSide)})}

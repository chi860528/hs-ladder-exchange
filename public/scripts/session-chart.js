/* Reusable, read-only intraday observations. Actual coverage, not fabricated sessions. */
let sessionFeed=null,sessionSide="long",sessionDays=1,sessionHover=null;
const sessionDay=86400000,sessionTW=28800000,sessionStep=300000,sessionHour=3600000;
const sessionDayStart=t=>Math.floor((t+sessionTW)/sessionDay)*sessionDay-sessionTW;
const sessionFmt=n=>Number.isFinite(n)?n.toFixed(2):"—";
const sessionDate=t=>new Intl.DateTimeFormat("zh-TW",{timeZone:"Asia/Taipei",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(t));
function sessionSVG(tag,a,text){const n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n}
function sessionRows(d){
 if(Array.isArray(d.intraday)&&d.intraday.length)return d.intraday;
 const map=new Map;for(const p of d.points||[]){if(!Number.isFinite(p.t))continue;const t=p.t;map.set(t,[t,Number.isFinite(p.long)?p.long:null,Number.isFinite(p.inverse)?p.inverse:null,null,null])}
 return [...map.values()].sort((a,b)=>a[0]-b[0])
}
function sessionExtent(arr,idx,vi){
 // A positive recorded volume is an actual observation as well, but zero/empty placeholders do not extend the chart.
 const observed=arr.filter(r=>Number.isFinite(r[idx])||Number.isFinite(r[vi])&&r[vi]>0);
 if(!observed.length)return null;
 const first=observed[0][0],last=observed.at(-1)[0];let start=Math.floor(first/sessionHour)*sessionHour,end=Math.ceil(last/sessionHour)*sessionHour;
 if(end-start<sessionHour)end=start+sessionHour;
 return {start,end,first,last};
}
function sessionTicks(start,end){
 const span=end-start,steps=[sessionStep*3,sessionStep*6,sessionHour,2*sessionHour,3*sessionHour,4*sessionHour,6*sessionHour,12*sessionHour,sessionDay],step=steps.find(s=>s>=span/6)??sessionDay;
 const ticks=[start];for(let t=start+step;t<end;t+=step)ticks.push(t);
 if(end-ticks.at(-1)>=step*.65)ticks.push(end);return ticks;
}
// Compress only long, genuinely unobserved gaps. A visible break and the
// inverse mapping preserve real timestamps, hover semantics and the scale of
// recorded intervals; no price/volume sample is invented or connected.
function sessionAxis(arr,idx,vi,start,end){
 const obs=[...new Set(arr.filter(r=>Number.isFinite(r[idx])||Number.isFinite(r[vi])&&r[vi]>0).map(r=>r[0]))];
 const gaps=[];let removed=0;
 for(let i=1;i<obs.length;i++){
  const from=obs[i-1],to=obs[i],duration=to-from;
  if(duration<=2*sessionHour)continue;
  const keep=Math.min(sessionHour/3,duration),a=from-start-removed,b=a+keep;
  gaps.push({from,to,duration,keep,a,b,removedBefore:removed});
  removed+=duration-keep;
 }
 const span=end-start-removed;
 const offset=t=>{
  let n=t-start;
  for(const g of gaps){if(t<=g.from)break;if(t<g.to)return g.a+(t-g.from)/g.duration*g.keep;n-=g.duration-g.keep}
  return n;
 };
 const X=t=>58+offset(t)/span*790;
 const unproject=x=>{
  const n=(x-58)/790*span;
  let add=0;
  for(const g of gaps){if(n<g.a)break;if(n<=g.b)return g.from+(n-g.a)/g.keep*g.duration;add+=g.duration-g.keep}
  return start+n+add;
 };
 // Tick labels remain actual local times. Do not place labels in breaks.
 const ticks=(()=>{
  if(!gaps.length)return sessionTicks(start,end);
  const step=[sessionStep*3,sessionStep*6,sessionHour,2*sessionHour,3*sessionHour,4*sessionHour,6*sessionHour,12*sessionHour,sessionDay].find(s=>s>=span/6)??sessionDay;
  const intervals=[];let a=start;
  for(const g of gaps){intervals.push([a,g.from]);a=g.to}
  intervals.push([a,end]);
  const candidates=[];
  for(const [lo,hi] of intervals){
   candidates.push(lo);
   for(let t=Math.ceil(lo/step)*step;t<=hi;t+=step)candidates.push(t);
   candidates.push(hi);
  }
  const sorted=[...new Set(candidates)].sort((a,b)=>a-b),out=[];
  for(const t of sorted)if(!out.length||X(t)-X(out.at(-1))>=98)out.push(t);
  if(!out.length)out.push(start);
  return out;
 })();
 return {span,gaps,X,unproject,ticks,gapAt:x=>gaps.find(g=>x>X(g.from)&&x<X(g.to))};
}
const sessionUp="#ff637d",sessionDown="#37cfb0",sessionNeutral="#aebdce",sessionMeanColor="#a2a9b3";
function sessionSegments(rows,idx,hasGap){
 const out=[];let seg=[];
 for(const r of rows){if(seg.length&&hasGap(seg.at(-1)[0],r[0])){out.push(seg);seg=[]}seg.push([r[0],r[idx]])}
 if(seg.length)out.push(seg);return out;
}
// A baseline crossing only splits connected drawing geometry; it never adds a synthetic observation.
function sessionColoredRuns(seg,base){
 const pieces=[];
 for(let i=1;i<seg.length;i++){
  const a=seg[i-1],b=seg[i],da=a[1]-base,db=b[1]-base;
  if(da*db<0){const cut=[a[0]+(b[0]-a[0])*(-da)/(db-da),base];pieces.push({side:Math.sign(da),points:[a,cut]},{side:Math.sign(db),points:[cut,b]})}
  else pieces.push({side:Math.sign(da||db),points:[a,b]});
 }
 const merged=[];for(const p of pieces){const m=merged.at(-1);if(m?.side===p.side)m.points.push(p.points[1]);else merged.push({side:p.side,points:[...p.points]})}
 return merged;
}
function sessionMeanRows(rows,idx){
 let sum=0,n=0;return rows.map(r=>{sum+=r[idx];return [r[0],sum/++n]});
}
function sessionPriceColor(v,base){return v>base?sessionUp:v<base?sessionDown:sessionNeutral}
function renderSessionChart(feed,side){
 sessionFeed=feed;sessionSide=side;const box=document.getElementById("sessionChart"),desc=document.getElementById("sessionDesc"),hover=document.getElementById("sessionHover");if(!box)return;box.replaceChildren();box.onpointermove=null;box.onpointerleave=null;sessionHover=null;if(hover)hover.textContent="";if(!feed||!Number.isFinite(feed.quoteAt)){if(desc)desc.textContent="尚無有效觀測";box.append(sessionSVG("text",{x:450,y:150,fill:"#9eb1c6","text-anchor":"middle"},"等待本機行情"));return}
 const lastDay=sessionDayStart(feed.quoteAt),requestedStart=lastDay-(sessionDays-1)*sessionDay,idx=side==="inverse"?2:1,vi=side==="inverse"?4:3,arr=sessionRows(feed).filter(r=>Array.isArray(r)&&Number.isFinite(r[0])&&r[0]>=requestedStart&&r[0]<=feed.quoteAt).sort((a,b)=>a[0]-b[0]),rows=arr.filter(r=>Number.isFinite(r[idx]));
 const selectedLabel="所選 "+sessionDate(requestedStart).slice(0,5)+" – "+sessionDate(feed.quoteAt);
 if(!rows.length){if(desc)desc.textContent=selectedLabel+" ｜ 尚無有效價格觀測，缺 "+sessionDays+" 日";box.append(sessionSVG("text",{x:450,y:150,fill:"#9eb1c6","text-anchor":"middle"},"資料不足，留白"));return}
 // A session can include five-minute observations from before the server
 // upgrade. Use actual timestamps and retain their original spacing.
 const firstMinute=rows.findIndex((r,i)=>i>0&&r[0]>rows[i-1][0]&&r[0]-rows[i-1][0]<=90000);
 const minuteFrom=firstMinute>0?rows[firstMinute-1][0]:Infinity;
 const interval=t=>t>=minuteFrom?60000:sessionStep;
 const hasGap=(a,b)=>b-a>(a>=minuteFrom?90000:2*sessionStep);
 const cadence=firstMinute>0?"分鐘報價 · 天梯每 5 分鐘擷取":feed.minuteQuotes?"天梯每 5 分鐘擷取":"5分鐘快照";
 const {start,end,first,last:actualEnd}=sessionExtent(arr,idx,vi),observedFirst=rows[0][0],observedLast=rows.at(-1)[0],observedDays=new Set(rows.map(r=>sessionDayStart(r[0]))).size,missingDays=Math.max(0,sessionDays-observedDays),gapCount=rows.slice(1).filter((r,i)=>hasGap(rows[i][0],r[0])).length;
 // Reference the last verified daily close before the first actually observed price day, not a fabricated close on an empty requested day.
 const daily=(feed.daily||[]).filter(b=>b.side===side&&Number.isFinite(b.c)&&Number.isFinite(b.t)&&b.t<sessionDayStart(observedFirst)&&(b.season==null||feed.season==null||b.season===feed.season)&&(side!=="inverse"||!b.seriesId||!feed.inverseSeriesId||b.seriesId===feed.inverseSeriesId)).sort((a,b)=>a.t-b.t),prior=daily.at(-1),base=prior?.c??rows[0][idx],vals=[base,...rows.map(r=>r[idx])],lo=Math.min(...vals),hi=Math.max(...vals),mid=(lo+hi)/2;
 // A small but economically meaningful minimum vertical scale prevents tiny feed fluctuations looking like dramatic swings.
 const pad=Math.max(.10,Math.abs(mid)*.0015,(hi-lo)*.13,(Math.abs(mid)*.005-(hi-lo))/2),max=Math.max(1,...arr.map(r=>Number.isFinite(r[vi])?r[vi]:0)),axis=sessionAxis(arr,idx,vi,start,end),{X}=axis,Y=v=>232-(v-lo+pad)/(hi-lo+2*pad)*194,V=n=>329-n/max*64;
 const baseLabel=prior?"前觀測日末價 "+sessionDate(prior.t).slice(0,5)+" "+sessionFmt(base):"首筆觀測基準 "+sessionDate(observedFirst)+" "+sessionFmt(base);
 if(desc)desc.textContent=selectedLabel+" ｜ 價格實際觀測 "+sessionDate(observedFirst)+" – "+sessionDate(observedLast)+" ｜ "+observedDays+"/"+sessionDays+" 日有價格"+(missingDays?"，缺 "+missingDays+" 日":"")+" ｜ "+baseLabel+" ｜ "+cadence+(gapCount?"；中間缺觀測時段留白":"；缺資料留白")+(axis.gaps.length?"，超過2小時缺口以 // 壓縮（"+axis.gaps.length+" 處，非等距時間軸）":"");
 box.append(sessionSVG("line",{x1:58,x2:75,y1:15,y2:15,stroke:sessionUp,"stroke-width":2}),sessionSVG("line",{x1:75,x2:92,y1:15,y2:15,stroke:sessionDown,"stroke-width":2}),sessionSVG("text",{x:98,y:19,fill:"#d3dce8","font-size":12},"觀測價"),sessionSVG("line",{x1:174,x2:197,y1:15,y2:15,stroke:sessionMeanColor,"stroke-width":1.6}),sessionSVG("text",{x:203,y:19,fill:sessionMeanColor,"font-size":12},"觀測均價（等權，非 VWAP）"),sessionSVG("line",{x1:409,x2:432,y1:15,y2:15,stroke:"#adbac9","stroke-dasharray":"4 3"}),sessionSVG("text",{x:438,y:19,fill:"#a8b9ce","font-size":12},"基準 "+sessionFmt(base)));
 for(let i=0;i<5;i++){const v=lo-pad+(hi-lo+2*pad)*i/4,y=Y(v);box.append(sessionSVG("line",{x1:58,x2:848,y1:y,y2:y,stroke:"#2d3a4b"}),sessionSVG("text",{x:48,y:y+4,fill:sessionPriceColor(v,base),"text-anchor":"end","font-size":12},sessionFmt(v)))}
 const showDate=sessionDayStart(start)!==sessionDayStart(end);for(const t of axis.ticks){const x=X(t);box.append(sessionSVG("line",{x1:x,x2:x,y1:32,y2:329,stroke:"#253344"}),sessionSVG("text",{x,y:250,fill:"#a8b9ce","font-size":12,"text-anchor":"middle"},showDate?sessionDate(t):sessionDate(t).slice(-5)))}
 // Mark the omitted wall-clock duration across both price and volume panels.
 for(const g of axis.gaps){
  const l=X(g.from),r=X(g.to),x=(l+r)/2,diff=g.duration/sessionHour,label=diff>=24?(diff/24).toFixed(1)+"日":diff.toFixed(1)+"時";
  box.append(sessionSVG("line",{x1:x,x2:x,y1:32,y2:329,stroke:"#637589","stroke-dasharray":"2 5","stroke-opacity":.65,"data-role":"session-gap"}),sessionSVG("path",{d:"M"+(x-7)+",239 l5,-10 m3,10 l5,-10 M"+(x-7)+",334 l5,-10 m3,10 l5,-10",stroke:"#c2cedb","stroke-width":1.6,fill:"none","data-role":"session-break"}),sessionSVG("text",{x,y:37,fill:"#a8b9ce","font-size":10,"text-anchor":"middle","paint-order":"stroke",stroke:"#17222f","stroke-width":3,"data-role":"session-gap-label"},"缺 "+label))
 }
 const segments=sessionSegments(rows,idx,hasGap),runs=segments.flatMap(s=>sessionColoredRuns(s,base)),coord=p=>X(p[0])+","+Y(p[1]);
 for(const run of runs){if(run.side===0)continue;const ps=run.points,c=run.side>0?sessionUp:sessionDown;box.append(sessionSVG("polygon",{points:[X(ps[0][0])+","+Y(base),...ps.map(coord),X(ps.at(-1)[0])+","+Y(base)].join(" "),fill:c,"fill-opacity":.16,stroke:"none","data-role":"price-area"}))}
 box.append(sessionSVG("line",{x1:58,x2:848,y1:Y(base),y2:Y(base),stroke:"#adbac9","stroke-dasharray":"5 4","data-role":"baseline"}));
 for(const run of runs){const color=run.side>0?sessionUp:run.side<0?sessionDown:sessionNeutral;box.append(sessionSVG("polyline",{points:run.points.map(coord).join(" "),fill:"none",stroke:color,"stroke-width":2.2,"stroke-linejoin":"round","stroke-linecap":"round","data-role":"price-line"}))}
 for(const seg of segments)if(seg.length===1)box.append(sessionSVG("circle",{cx:X(seg[0][0]),cy:Y(seg[0][1]),r:2.8,fill:sessionPriceColor(seg[0][1],base),"data-role":"price-point"}));
 // Equal-weight mean of valid price snapshots inside the selected interval.
 // The gray path, like the price path, is discontinuous through missing intervals.
 const mean=sessionMeanRows(rows,idx);let meanPath="",prev=null;
 for(const p of mean){meanPath+=(prev&&!hasGap(prev[0],p[0])?" L":" M")+coord(p);prev=p}
 box.append(sessionSVG("path",{d:meanPath.trim(),fill:"none",stroke:sessionMeanColor,"stroke-width":1.45,"stroke-linecap":"round","stroke-linejoin":"round","data-role":"observation-mean"}));
 const hiRow=rows.reduce((a,b)=>b[idx]>a[idx]?b:a),loRow=rows.reduce((a,b)=>b[idx]<a[idx]?b:a);
 function mark(r,label,dy){const x=X(r[0]),y=Y(r[idx]),align=x>770?"end":"start",tx=align==="end"?x-7:x+7;
  box.append(sessionSVG("circle",{cx:x,cy:y,r:3.1,fill:sessionPriceColor(r[idx],base),stroke:"#17222f","stroke-width":1.2,"data-role":"extreme"}),sessionSVG("text",{x:tx,y:y+dy,fill:"#e2edf6","font-size":12,"text-anchor":align,"paint-order":"stroke",stroke:"#101821","stroke-width":3,"stroke-linejoin":"round"},label+" "+sessionFmt(r[idx])))
 }
 if(hiRow[idx]===loRow[idx])mark(hiRow,"高低", -9);else{mark(hiRow,"高", -9);mark(loRow,"低",14)}
 box.append(sessionSVG("line",{x1:58,x2:848,y1:329,y2:329,stroke:"#52657a"}),sessionSVG("text",{x:58,y:270,fill:"#efc56c","font-size":12},"觀測成交量（股）"));
 const width=Math.max(1,Math.min(6,790*interval(observedLast)/axis.span*.75));for(const r of arr)if(Number.isFinite(r[vi])&&r[vi]>0)box.append(sessionSVG("rect",{x:X(r[0])-width/2,y:V(r[vi]),width,height:329-V(r[vi]),fill:"#f0b94f"}));
 const haveVolume=arr.some(r=>Number.isFinite(r[vi]));box.append(sessionSVG("text",{x:48,y:333,fill:"#a8b9ce","font-size":11,"text-anchor":"end"},"0"),sessionSVG("text",{x:48,y:268,fill:"#a8b9ce","font-size":11,"text-anchor":"end"},haveVolume?max:"—"),sessionSVG("text",{x:848,y:350,fill:"#a8b9ce","font-size":11,"text-anchor":"end"},haveVolume?"認股＋同檔換倉，非對戰場次":"等待新版同步成交量"));
 const last=rows.at(-1),meanByTime=new Map(mean),volumeSum=arr.reduce((s,r)=>s+(Number.isFinite(r[vi])?r[vi]:0),0),partialVolume=haveVolume&&arr.some(r=>!Number.isFinite(r[vi])),summary="末筆 "+sessionDate(last[0])+" ｜ "+sessionFmt(last[idx])+" 點 ｜ 高 "+sessionFmt(hiRow[idx])+" · 低 "+sessionFmt(loRow[idx])+" ｜ 觀測均價 "+sessionFmt(mean.at(-1)[1])+" ｜ 已記錄觀測量 "+(haveVolume?volumeSum.toLocaleString("zh-TW")+" 股"+(partialVolume?"（部分）":""):"—");
 box.append(sessionSVG("circle",{cx:X(last[0]),cy:Y(last[idx]),r:3.5,fill:sessionPriceColor(last[idx],base),stroke:"#e2edf6","stroke-width":.75,"data-role":"last-price"}));if(hover)hover.textContent=summary;
 sessionHover={rows,arr,idx,vi,start,end,requestedStart,first,actualEnd,observedFirst,observedLast,missingDays,gapCount,X,axis,feed,mean};box.onpointermove=e=>{const r=box.getBoundingClientRect(),px=(e.clientX-r.left)*900/r.width;if(px<58||px>848)return;const gap=axis.gapAt(px);if(gap){if(hover)hover.textContent=sessionDate(gap.from)+" – "+sessionDate(gap.to)+" ｜ 缺觀測／壓縮時間缺口";return}const t=axis.unproject(px),obs=arr.filter(r=>Number.isFinite(r[idx])||Number.isFinite(r[vi])&&r[vi]>0),p=obs.reduce((a,b)=>Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a),before=obs.findLast(r=>r[0]<=t),after=obs.find(r=>r[0]>=t),missing=before&&after&&hasGap(before[0],after[0])&&Math.abs(p[0]-t)>interval(p[0])/2;if(hover)hover.textContent=missing||Math.abs(p[0]-t)>2*interval(p[0])?sessionDate(t)+" ｜ 缺觀測":sessionDate(p[0])+" ｜ "+sessionFmt(p[idx])+" 點 ｜ 觀測均價 "+sessionFmt(meanByTime.get(p[0]))+" ｜ 觀測量 "+(Number.isFinite(p[vi])?p[vi]+" 股":"—")};box.onpointerleave=()=>{if(hover)hover.textContent=summary}
}
function initSessionChart(){document.querySelectorAll("[data-session-days]").forEach(b=>b.onclick=()=>{sessionDays=+b.dataset.sessionDays;document.querySelectorAll("[data-session-days]").forEach(x=>x.classList.toggle("active",x===b));renderSessionChart(sessionFeed,sessionSide)})}

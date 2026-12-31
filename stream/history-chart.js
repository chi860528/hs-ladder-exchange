/* V20: common desktop candle renderer. History is display-only, segmented by calculation basis. */
const historyMAColors={5:"#e9be65",10:"#78aaf5",20:"#d798ef"};
function drawHistoryChart({box,all,reference=[],minutes,rangeDays=30,mode,side,svg,fmt,clock,maPeriods=[5,10,20],volumeMap=null}){
 box.replaceChildren();
 const valid=b=>Number.isFinite(b.t)&&[b.o,b.h,b.l,b.c].every(Number.isFinite);
 all=all.filter(valid).sort((a,b)=>a.t-b.t);reference=reference.filter(valid).sort((a,b)=>a.t-b.t);
 if(!all.length&&!reference.length){box.append(svg("text",{x:550,y:200,fill:"#9aa7b8","text-anchor":"middle","font-size":16},"等待有效行情"));return {note:"尚無有效觀測",ohlc:"等待資料",current:0,reference:0}}
 const series=[{list:reference,opacity:.82},{list:all,opacity:1}],tail=all.at(-1)||reference.at(-1),last=tail.t,slotLast=chartSlot(last,minutes),
 earliest=Math.min(...series.flatMap(x=>x.list.map(b=>chartSlot(b.t,minutes)))),slotFirst=minutes===1440?Math.max(earliest,slotLast-rangeDays+1):minutes===MONTH_K?Math.max(earliest,slotLast-11):Math.max(earliest,slotLast-79),
 first=chartTime(slotFirst,minutes),visible=all.filter(b=>b.t>=first),refVisible=reference.filter(b=>b.t>=first),shown=[...refVisible,...visible],slots=Math.max(1,Math.round(slotLast-slotFirst)+1);
 // The entire moving-average window must be contiguous and of the same calculation basis.
 const mean=(list,i,n)=>{if(i<n-1)return null;const win=list.slice(i-n+1,i+1);for(let j=1;j<win.length;j++)if(win[j].segment!==win[j-1].segment||chartSlot(win[j].t,minutes)-chartSlot(win[j-1].t,minutes)!==1)return null;return win.reduce((s,x)=>s+x.c,0)/n};
 const ma=series.map(({list,opacity})=>({opacity,lines:maPeriods.map(n=>({n,points:list.map((b,i)=>({t:b.t,v:mean(list,i,n),segment:b.segment})).filter(b=>b.t>=first)}))}));
 const vals=shown.flatMap(b=>mode==="candle"?[b.h,b.l]:[b.c]);for(const s of ma)for(const l of s.lines)for(const p of l.points)if(Number.isFinite(p.v))vals.push(p.v);
 const lo=Math.min(...vals),hi=Math.max(...vals),pad=Math.max((hi-lo)*.11,Math.abs(tail.c)*.002,.1),top=35,bottom=volumeMap?330:385,left=35,right=996,width=right-left,
 X=t=>left+(chartSlot(t,minutes)-slotFirst+.5)*width/slots,Y=v=>bottom-(v-lo+pad)/(hi-lo+2*pad)*(bottom-top),w=Math.min(24,Math.max(3,width/Math.max(slots,12)*.62));
 const label=refVisible.length?(side==="inverse"?"歷史反1模擬回算（AP，末日=100）":"舊亞服排名歷史參考"):"現行共同計價";
 const line=(points,color,opacity=1,kind="price")=>{let seg=[];const paint=()=>{if(seg.length>1)box.append(svg("polyline",{"data-series":kind,points:seg.map(p=>X(p.t)+","+Y(p.v)).join(" "),fill:"none",stroke:color,"stroke-width":2.05,"stroke-linejoin":"round",opacity}));if(seg.length===1)box.append(svg("circle",{"data-series":kind,cx:X(seg[0].t),cy:Y(seg[0].v),r:2.7,fill:color,opacity}));seg=[]};for(const p of points){if(!Number.isFinite(p.v)){paint();continue}if(seg.length&&(chartSlot(p.t,minutes)-chartSlot(seg.at(-1).t,minutes)!==1||p.segment!==seg.at(-1).segment))paint();seg.push(p)}paint()};
 box.append(svg("text",{x:left+5,y:19,fill:"#a8b8cd","font-size":13},refVisible.length?label+" · 淡色歷史 / 實色現行":"實際觀測 · "+visible.length+" 根"));
 for(let i=0;i<6;i++){const v=lo-pad+(hi-lo+2*pad)*i/5,y=Y(v);box.append(svg("line",{x1:left,x2:right,y1:y,y2:y,stroke:"#303846"}),svg("text",{x:right+11,y:y+4,fill:"#a2b0c1","font-size":13},fmt(v)))}
 const n=Math.min(7,slots);for(let i=0;i<n;i++){const t=chartTime(slotFirst+Math.round(i*(slots-1)/Math.max(1,n-1)),minutes),x=X(t);box.append(svg("line",{x1:x,x2:x,y1:top,y2:bottom,stroke:"#303846",opacity:.55}),svg("text",{x,y:420,fill:"#a2b0c1","font-size":13,"text-anchor":"middle"},minutes===MONTH_K?new Intl.DateTimeFormat("zh-TW",{timeZone:"Asia/Taipei",year:"2-digit",month:"2-digit"}).format(new Date(t)):clock(t).slice(0,minutes>=1440?5:11)))}
 function candles(list,opacity,source){for(const b of list){const x=X(b.t),c=b.c>b.o?"#f26376":b.c<b.o?"#32c99b":"#aeb9c6",attr={"data-source":source};const wick=svg("line",{...attr,x1:x,x2:x,y1:Y(b.h),y2:Y(b.l),stroke:c,"stroke-width":1.3,opacity}),body=svg("rect",{...attr,x:x-w/2,y:Math.min(Y(b.o),Y(b.c)),width:w,height:Math.max(2,Math.abs(Y(b.o)-Y(b.c))),fill:c,opacity});body.append(svg("title",{},clock(b.t)+"｜O "+fmt(b.o)+" H "+fmt(b.h)+" L "+fmt(b.l)+" C "+fmt(b.c)+(source==="reference"?"｜歷史參考":"｜現行觀測")));box.append(wick,body)}}
 if(mode==="candle"){candles(refVisible,.82,"reference");candles(visible,1,"actual")}else{line(refVisible.map(b=>({t:b.t,v:b.c,segment:b.segment})),"#aeb9c6",.82);if(visible.length)line(visible.map(b=>({t:b.t,v:b.c,segment:b.segment})),visible.at(-1).c>=visible[0].c?"#f26376":"#32c99b")}
 for(const s of ma)for(const l of s.lines)line(l.points,historyMAColors[l.n],s.opacity,"ma"+l.n);
 if(mode==="candle"){
  const hiBar=shown.reduce((a,b)=>b.h>a.h?b:a),loBar=shown.reduce((a,b)=>b.l<a.l?b:a);
  for(const [b,val,color,offset] of [[hiBar,hiBar.h,"#f26376",-8],[loBar,loBar.l,"#32c99b",15]]){const x=X(b.t),y=Y(val)+offset;box.append(svg("text",{x:Math.max(left+28,Math.min(right-30,x)),y,fill:color,"font-size":12,"text-anchor":"middle"},fmt(val)))}
 }
 const y=Y(tail.c);box.append(svg("line",{x1:left,x2:right,y1:y,y2:y,stroke:"#e9be65","stroke-dasharray":"4 4"}),svg("rect",{x:right+3,y:y-11,width:93,height:22,rx:3,fill:"#e9be65"}),svg("text",{x:right+49,y:y+4,fill:"#19150e","font-size":13,"font-weight":600,"text-anchor":"middle"},fmt(tail.c)));
 if(volumeMap){const rows=[...volumeMap].filter(([t,v])=>t>=first&&t<=last&&Number.isFinite(v.volume)),max=Math.max(1,...rows.map(([,v])=>v.volume));box.append(svg("text",{x:left,y:350,fill:"#a8b8cd","font-size":12},rows.length?"認股／換倉觀測量（股）":"觀測量尚無歷史紀錄"));box.append(svg("line",{x1:left,x2:right,y1:396,y2:396,stroke:"#303846"}));for(const [t,v] of rows){if(v.volume<=0)continue;const h=v.volume/max*34,bu=Number.isFinite(v.buy)?Math.min(v.buy,v.volume)/v.volume*h:null,x=X(t)-w/2;if(bu===null)box.append(svg("rect",{x,y:396-h,width:w,height:h,fill:"#aeb9c6",opacity:.8}));else{box.append(svg("rect",{x,y:396-bu,width:w,height:bu,fill:"#f26376",opacity:.8}),svg("rect",{x,y:396-h,width:w,height:h-bu,fill:"#32c99b",opacity:.8}))}}}
 const b=tail,refNote=refVisible.length?(side==="inverse"?"淡色K棒以舊亞服實際日報酬回算每日反向指數、歷史末日歸一100，非反1實際成交。":"淡色K棒為舊亞服實際排名參考。")+"歷史與現行均線各自計算，不跨基準連接。":"資料缺漏留白；均線需要連續且同基準的完整樣本。";
 const note=(minutes===1440?"近"+rangeDays+"日｜":minutes===MONTH_K?"月K｜":"")+refNote;
 const maValues=maPeriods.map(n=>{const v=mean(all,all.length-1,n),r=mean(reference,reference.length-1,n);return {n,v:Number.isFinite(v)?v:null,ref:Number.isFinite(r)?r:null}});
 return {current:visible.length,reference:refVisible.length,ohlc:(all.length?"現行 ":"歷史參考 ")+"O "+fmt(b.o)+"　H "+fmt(b.h)+"　L "+fmt(b.l)+"　C "+fmt(b.c)+"　"+visible.length+" 根共同計價K"+(refVisible.length?" ｜ "+(side==="inverse"?"歷史回算 ":"舊亞服參考 ")+refVisible.length+" 根":""),note,maValues}
}
function updateHistoryLegend(result,fmt){for(const v of result.maValues||[]){const el=document.getElementById("maValue"+v.n);if(el)el.textContent=Number.isFinite(v.v)?fmt(v.v):Number.isFinite(v.ref)?"參考 "+fmt(v.ref):"資料不足"}}

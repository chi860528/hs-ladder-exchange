// Calendar aggregates are from recorded daily observations, not retroactively filled prices.
const chartDay=86400000,chartTW=28800000,MONTH_K=43200;
function monthOrdinal(t){const d=new Date(t+chartTW);return d.getUTCFullYear()*12+d.getUTCMonth()}
function monthStamp(n){return Date.UTC(Math.floor(n/12),n%12,1)-chartTW}
function calendarBucket(t,m){if(m===MONTH_K)return monthStamp(monthOrdinal(t));if(m===10080){const d=Math.floor((t+chartTW)/chartDay);return (d-((d+3)%7+7)%7)*chartDay-chartTW}return Math.floor((t+chartTW)/(m*60000))*m*60000-chartTW}
function chartSlot(t,m){return m===MONTH_K?monthOrdinal(t):t/(m*60000)}
function chartTime(slot,m){return m===MONTH_K?monthStamp(slot):slot*m*60000}
function selectDaily(daily,side,currentSeason){
 const map=new Map;for(const p of (daily||[]).filter(p=>p.side===side&&Number.isFinite(p.t)&&[p.o,p.h,p.l,p.c].every(Number.isFinite)).sort((a,b)=>a.t-b.t||(a.season||0)-(b.season||0))){
  const season=Number.isSafeInteger(p.season)?p.season:currentSeason,segment=String(season??"unknown")+"/"+(p.seriesId||side);
  map.set(p.t,{...p,season,segment});
 }return [...map.values()].sort((a,b)=>a.t-b.t)
}
function observedCalendarBars(daily,side,m,currentSeason){
 const all=selectDaily(daily,side,currentSeason);if(m===1440)return all;
 const map=new Map;for(const p of all){const t=calendarBucket(p.t,m),b=map.get(t);if(!b||b.segment!==p.segment)map.set(t,{...p,t,days:1,partial:!!b});else{b.h=Math.max(b.h,p.h);b.l=Math.min(b.l,p.l);b.c=p.c;b.days++}}
 return [...map.values()].sort((a,b)=>a.t-b.t);
}

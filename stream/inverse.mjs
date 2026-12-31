import {price,freshQuote} from "./ledger.mjs";
const DAY=86400000,TW=28800000;
export const taipeiDay=t=>Math.floor((t+TW)/DAY);
const anchorTime=Date.parse("2026-12-29T23:50:17+08:00");
// Explicit prior observed rank, from the same verified hearthgg baseline already in the NAGI page.
// The inverse launches at 100 reference points. No historical reverse prices are fabricated.
export const newInverse=()=>({version:1,series:null,points:[]});
export function advanceInverse(state,q,now=Date.now(),bridge=null){
 if(!freshQuote(q,now))return null;
 const t=q.quoteAt??q.observedAt,day=taipeiDay(t),p=q.market?.price??price(q.rank);let s=state.series;
 if(s&&t<=s.lastAt)return t===s.lastAt&&q.season===s.season&&q.rank===s.lastRank&&p===(s.lastLong??price(s.lastRank))?{...s.lastQuote,observedAt:q.observedAt}:null;
 const start=(reason,anchorRank=q.rank,anchorAt=t,anchorPrice=100)=>({season:q.season,seriesId:q.season+":"+anchorAt,lastAt:anchorAt,lastRank:anchorRank,lastPrice:anchorPrice,lastLong:anchorAt===t?p:price(anchorRank),day:taipeiDay(anchorAt),baseRank:anchorRank,baseAt:anchorAt,basePrice:anchorPrice,baseLong:anchorAt===t?p:price(anchorRank),reason});
 if(!s||s.season!==q.season){
  if(bridge&&s&&s.season===bridge.season&&s.seriesId===bridge.seriesId&&bridge.inverse>0&&s.lastPrice===bridge.inverse)s=start("新賽季續倉：上期最後有效反1價格",q.rank,t,bridge.inverse);
  else if(!s&&(q.region==="AP"||q.primaryRegion==="AP")&&q.season===158&&day===taipeiDay(anchorTime)+1)s=start("2026/12/29 末筆歷史快照（第21名）",21,anchorTime,100);
  else s=start("新基期：首次有效快照");
 }
 if(s.day!==day){
  if(day-s.day>1||!(s.lastPrice>0))s=start("跨缺日或價格失效，另建100點基期；不延續舊報酬");
  else s={...s,day,baseRank:s.lastRank,baseAt:s.lastAt,basePrice:s.lastPrice,baseLong:s.lastLong??price(s.lastRank),reason:"前觀測日最後一筆官方快照"};
 }
 const baseLong=s.baseLong??price(s.baseRank),change=-(p/baseLong-1),v=s.lastPrice===null?0:s.basePrice*(1+change);
 const quote={price:v>0?v:null,dayChange:v>0?change*100:null,basePrice:s.basePrice,baseRank:s.baseRank,baseAt:s.baseAt,baseLong,longDayChange:-change*100,seriesId:s.seriesId,season:q.season,observedAt:q.observedAt,quoteAt:t,newBase: taipeiDay(s.baseAt)===day,reason:v>0?s.reason:"反向計價觸及零以下，暫停認列、下個觀測日另建基期"};
 s.lastAt=t;s.lastRank=q.rank;s.lastPrice=quote.price;s.lastLong=p;s.lastQuote=quote;state.series=s;
 state.points.push({t,season:q.season,rank:q.rank,long:p,fundamental:q.market?.fundamental??q.fundamentalPrice??price(q.rank),sourceAt:q.observedAt,marketModel:q.market?.model||"v8",inverse:quote.price,seriesId:quote.seriesId});if(state.points.length>12000)state.points=state.points.slice(-12000);
 return quote;
}

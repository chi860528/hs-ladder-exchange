// The stream overlay is a read-only projection of one committed market row.
// The independent desktop quote, legacy portfolio and order book never price it.
import {nativePublication,currentLeveraged} from './native-public.mjs';
export function overlaySnapshot(state,now){
 const {source,feed:f}=nativePublication(state,now);
 const pending={source,phase:'unknown',status:'unavailable',price:null};
 if(!f)return {source,fresh:false,quote:null,points:[],nagi2:pending};
 const base=q=>q.change>-100?q.price/(1+q.change/100):null;
 const main=f.regions.filter(r=>r.status==='found'&&r.weight>0).sort((a,b)=>b.weight-a.weight||a.rank-b.rank)[0];
 const quote={source,primaryRegion:main?.region,rank:main?.rank,quoteAt:f.quoteAt,observedAt:f.observedAt,season:f.season,market:{price:f.long.price},
  inverse:{seriesId:f.inverseSeriesId,price:f.inverse.price,baseLong:base(f.long),basePrice:base(f.inverse),
   longDayChange:f.long.change,dayChange:f.inverse.change,newBase:f.points.length===1}};
 const points=f.points.slice(-120).map(({t,long,inverse})=>({t,long,inverse,season:f.season,seriesId:f.inverseSeriesId}));
 const l=state.leveraged;
 const listed=l?.listing?.seriesId==='NAGI2-IPO-2027'&&l.listing.shareExposure===2&&l.listing.indexExposure===0&&
  l.at===f.quoteAt&&l.lastUnderlying===f.long.price&&Number.isFinite(l.price)&&l.price>0;
 const nagi2=listed?{source,phase:'listed',seriesId:l.listing.seriesId,observedAt:l.at,price:l.price,
   pct:l.priorClose>0?100*(l.price/l.priorClose-1):null,status:f.fresh&&l.status==='active'&&currentLeveraged(state,now)?'fresh':'stale'}
   :pending;
 return {source,fresh:f.fresh,quote,points,nagi2};
}
export {OVERLAY} from './ticker-view.mjs';

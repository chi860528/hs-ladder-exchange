// Pure market quote and reference rules; no dependency on the ledger or holdings.
export const price = rank => 100 * Math.pow(100 / rank, 0.25);
export const EPS=1e-10;
export const zeroNoise=n=>Math.abs(n)<EPS?0:n;
const rankOk = r => Number.isSafeInteger(r) && r > 0;
export function freshQuote(q, now=Date.now()){
 return Boolean(q && (q.region==="AP"||(q.region==="GLOBAL"&&Number.isFinite(q.fundamentalPrice)&&q.fundamentalPrice>0)) && q.player==="Nagitololz" && !q.isFallback && rankOk(q.rank) && Number.isSafeInteger(q.season) && q.season>0 && Number.isFinite(q.observedAt) && now-q.observedAt>=-2000 && now-q.observedAt<=120000);
}
export function quoteForInstrument(q,instrument="long",now=Date.now()){
 if(!freshQuote(q,now))return null;
 if(instrument==="inverse"){const r=q.inverse;if(!r||r.season!==q.season||r.observedAt!==q.observedAt||!Number.isFinite(r.price)||r.price<=0||typeof r.seriesId!=="string")return null;return {rank:q.rank,season:q.season,price:r.price,observedAt:q.observedAt,seriesId:r.seriesId,...(q.region==="GLOBAL"?{region:q.region,primaryRegion:q.primaryRegion}: {})}}
 return {rank:q.rank,season:q.season,observedAt:q.observedAt,price:q.market?.price??q.fundamentalPrice??price(q.rank),...(q.region==="GLOBAL"?{region:q.region,primaryRegion:q.primaryRegion}:{})};
}
export const isValidReference=(r,side)=>r&&Number.isSafeInteger(r.season)&&r.season>0&&Number.isFinite(r.price)&&r.price>0&&Number.isFinite(r.observedAt)&&(side!=="inverse"||typeof r.seriesId==="string");
// Snapshot comparability is a historical display policy: inverse references match
// the same season AND series, or both continuity lists. Keep distinct from the
// switch planner's historical independently matching season/series rule.
export function isSameSeries(ref,target,side="long",continuity){
 if(!ref||!target)return false;
 const sameSeason=ref.season===target.season;
 if(side==="inverse")return Boolean((sameSeason&&ref.seriesId===target.seriesId)||(continuity?.seasons?.includes(ref.season)&&continuity?.inverseSeriesIds?.includes(ref.seriesId)));
 return Boolean(sameSeason||continuity?.seasons?.includes(ref.season));
}

export function isSwitchSourceComparable(ref,target,side="long",continuity){
 if(!ref||!target)return false;
 return Boolean((ref.season===target.season||continuity?.seasons?.includes(ref.season))&&(side!=="inverse"||ref.seriesId===target.seriesId||continuity?.inverseSeriesIds?.includes(ref.seriesId)));
}

export function comparableReference(ref,q,instrument="long",now=Date.now()){
 const current=quoteForInstrument(q,instrument,now);
 return current&&isSameSeries(ref,current,instrument,q.continuity)?current:null;
}

// A stale/fallback display quote is not a valid acquisition reference.
export function fallbackQuote(q,instrument="long"){
 return instrument==="inverse"?(q?.inverse&&Number.isFinite(q.inverse.price)?{rank:q.rank,season:q.season,observedAt:q.observedAt,price:q.inverse.price}:null):(q?{rank:q.rank,season:q.season,observedAt:q.observedAt,price:q.market?.price??q.fundamentalPrice??price(q.rank)}:null);
}

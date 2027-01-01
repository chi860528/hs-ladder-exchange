// Shared primitives for certified season-close records and read-side comparison.
export const positive=n=>Number.isFinite(n)&&n>0;
export const seasonOk=n=>Number.isSafeInteger(n)&&n>0;
export const timestamp=n=>Number.isFinite(n)&&n>=0;
export const validRef=(r,side)=>!!r&&positive(r.price)&&seasonOk(r.season)&&timestamp(r.observedAt)&&(side!=="inverse"||typeof r.seriesId==="string"&&r.seriesId.length>0);

// Quote snapshots are untrusted/read-only: skip malformed or ambiguous closes.
// Keep normalization before the as-of filter (including duplicate resolution).
export function normalizeCloses(raw){
 const used=new Set(),dest=new Set(),out=[];
 for(const c of Array.isArray(raw)?raw:[]){
  if(!c||!seasonOk(c.season)||!seasonOk(c.nextSeason)||c.nextSeason<=c.season||!timestamp(c.closeAt)||!timestamp(c.observedAt)||c.observedAt>c.closeAt+2000||!positive(c.long)||used.has(c.season)||dest.has(c.nextSeason))continue;
  const openedAt=timestamp(c.openedAt)&&c.openedAt>=c.closeAt?c.openedAt:null;
  const inverse=positive(c.inverse)?c.inverse:null,seriesId=typeof c.seriesId==="string"&&c.seriesId.length?c.seriesId:null,nextSeriesId=openedAt!==null&&typeof c.nextSeriesId==="string"&&c.nextSeriesId.length?c.nextSeriesId:null;
  out.push({season:c.season,nextSeason:c.nextSeason,closeAt:c.closeAt,observedAt:c.observedAt,long:c.long,inverse,seriesId,nextSeriesId,openedAt});
  used.add(c.season);dest.add(c.nextSeason);
 }
 return out.sort((a,b)=>a.closeAt-b.closeAt||a.season-b.season);
}

export function closeRef(c,side){
 if(!c)return null;
 return side==="inverse"?c.inverse&&c.seriesId?{season:c.season,price:c.inverse,seriesId:c.seriesId,observedAt:c.observedAt}:null:{season:c.season,price:c.long,observedAt:c.observedAt};
}

export function comparable(a,b,side,edges){
 if(!validRef(a,side)||!validRef(b,side)||a.season>b.season)return false;
 if(a.season===b.season)return side!=="inverse"||a.seriesId===b.seriesId;
 let season=a.season,id=a.seriesId,n=0;
 while(season<b.season&&n++<=edges.size){
  const edge=edges.get(season);
  if(!edge||edge.openedAt===null||edge.nextSeason>b.season)return false;
  if(side==="inverse"){
   if(!edge.inverse||edge.seriesId!==id||!edge.nextSeriesId)return false;
   id=edge.nextSeriesId;
  }
  season=edge.nextSeason;
 }
 return season===b.season&&(side!=="inverse"||id===b.seriesId);
}

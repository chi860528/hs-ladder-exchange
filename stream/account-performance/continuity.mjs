import {normalizeCloses,comparable,seasonOk} from "../continuity-schema.mjs";
export {closeRef,validRef} from "../continuity-schema.mjs";

// A read-only, as-of snapshot; Maps never escape the context.
export function buildContinuity(q,now){
 const closes=normalizeCloses(q?.continuity?.closes).filter(c=>c.closeAt<=now).map(Object.freeze);
 const edges=new Map(closes.map(c=>[c.season,c]));
 const previous=new Map(closes.filter(c=>c.openedAt!==null).map(c=>[c.nextSeason,c]));
 const season=seasonOk(q?.season)?q.season:null;
 const closedCurrent=season!==null&&edges.has(season);
 const liveSeason=closedCurrent?edges.get(season).nextSeason:season;
 const getPreviousClose=season=>previous.get(season)??null;
 const live=Object.freeze({
  season:liveSeason,
  closedCurrent,
  start:getPreviousClose(liveSeason)??(closedCurrent?edges.get(season):null)
 });
 return Object.freeze({
  closeCount:closes.length,
  isComparable:(a,b,side)=>comparable(a,b,side,edges),
  getPreviousClose,
  getArchivedCloses:limit=>Object.freeze(closes.slice(-limit)),
  getLiveContext:()=>live
 });
}

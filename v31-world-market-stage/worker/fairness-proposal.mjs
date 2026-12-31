// Research-only model. No live index or original NAGI ledger mutation.
// All rank-derived returns calculated against fixed daily anchors; no per-tick compounding.
const valid=r=>Number.isInteger(r)&&r>0;
export const quality=r=>{if(!valid(r))throw Error('rank must be positive');return 100/(1+Math.log10(r))};
export const qualificationPotential=r=>{if(!valid(r))throw Error('rank must be positive');const t=Math.max(0,Math.min(1,(70-r)/40));return t*t*(3-2*t)};
export const qualityScore=(r,{qualifying=false,premiumPoints=5}={})=>quality(r)+(qualifying?premiumPoints*qualificationPotential(r):0);
export const rankMove=(a,b,{rate=0.001,cap=0.03,qualifying=false,premiumPoints=5}={})=>{
 if(!valid(a)||!valid(b))return null;
 const points=qualityScore(b,{qualifying,premiumPoints})-qualityScore(a,{qualifying,premiumPoints}),raw=rate*points;
 return {points,basePoints:quality(b)-quality(a),qualificationPoints:qualifying?premiumPoints*(qualificationPotential(b)-qualificationPotential(a)):0,raw,applied:Math.max(-cap,Math.min(cap,raw))};
};
export function qualificationPeriod(y,m){return y===2027&&m>=1&&m<=8?`2027-S${Math.ceil(m/2)}`:null}
export function dayReturn(eligible,dayAnchors,observed,{rate=0.001,cap=0.03,qualifying=false,premiumPoints=5,priorContributions={}}={}){
 if(!Array.isArray(eligible)||!eligible.length||eligible.length>3||new Set(eligible).size!==eligible.length||eligible.some(s=>!['AP','NA','EU'].includes(s)))throw Error('eligible server roster must be unique and fixed for cycle');
 let sum=0,contributions={};
 for(const s of eligible){
  const a=dayAnchors[s],b=observed[s];
  // first new-season rank is a neutral anchor (existing day contribution carries if mid-day);
  // missing updates carry last accepted in-day contribution, never undo gains/losses.
  const matching=a&&b&&a.season===b.season&&valid(a.rank)&&valid(b.rank);
  const m=matching?rankMove(a.rank,b.rank,{rate,cap,qualifying,premiumPoints}):null;
  const carry=priorContributions[s]?.return??0;
  const applied=m?.applied??carry;
  contributions[s]={weight:1/eligible.length,points:m?.points??null,qualificationPoints:m?.qualificationPoints??null,return:applied,weighted:applied/eligible.length,status:m?'valid':b?'new-season-anchor':'missing-carry'};
  sum+=contributions[s].weighted;
 }
 return {return:sum,contributions};
}
// Official final verification event is separate from the provisional quality score.
// A player's competitive qualification (one entry per tournament period) is recognized once, not per server.
// Deliberately no automatic award by rank alone: finalVerified AND eligibilityConfirmed AND identityConfirmed are required.
export function recordQualification(ledger,event,{award=0.005}={}){
 const period=qualificationPeriod(event.year,event.month),key=period&&event.playerId?`${period}:${event.playerId}`:null;
 const eligible=key&&event.finalVerified===true&&event.eligibilityConfirmed===true&&event.identityConfirmed===true&&Array.isArray(event.finalRankRows)&&event.finalRankRows.some(r=>['AP','NA','EU'].includes(r.server)&&valid(r.rank)&&r.rank<=50);
 if(!eligible||ledger[key])return {ledger,award:0,applied:false};
 return {ledger:{...ledger,[key]:{at:event.at,rankRows:event.finalRankRows,period,playerId:event.playerId}},award,applied:true};
}

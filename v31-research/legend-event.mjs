// Research-only: first confirmed Legend observation bonus, no live prices or accounts.
// The public capture can prove first observed, not literal first achievement.
const SERVER_NAMES=['AP','NA','EU'];
const CONFIRM_MS=5*60*1000;
const MAX_GAP_MS=30*60*1000;
export const proposedFullLogBonus=Math.log1p(.003);
export function newLegendSeason(season,eligible){
 if(!Number.isInteger(season)||season<159||!Array.isArray(eligible)||!eligible.length||eligible.length>3||new Set(eligible).size!==eligible.length||eligible.some(s=>!SERVER_NAMES.includes(s)))throw Error('invalid season/roster');
 return {season,eligible:[...eligible],seen:{},awards:{},lastAt:0};
}
export function observeLegend(prev,obs){
 // Scope is a stable verified player identity and a season. A partial scan never proves rank absence.
 const {server,season,rank,at,identityConfirmed}=obs??{};
 if(!prev.eligible.includes(server)||season!==prev.season||identityConfirmed!==true||!Number.isSafeInteger(rank)||rank<1||!Number.isSafeInteger(at)||at<=0||at<prev.lastAt||prev.awards[server])return {state:prev,awardLog:0};
 const prior=prev.seen[server];
 if(prior&&at<=prior.lastAt)return {state:prev,awardLog:0};
 const next=structuredClone(prev);next.lastAt=at;
 const first=prior&&at-prior.lastAt<=MAX_GAP_MS?prior.firstAt:at;
 next.seen[server]={firstAt:first,lastAt:at,rank};
 // Repeated unchanged timestamp is never a second confirmation. Missing observations
 // do not forfeit an award; a long gap requires an independent confirmation again.
 if(at-first<CONFIRM_MS)return {state:next,awardLog:0};
 const awardLog=proposedFullLogBonus/next.eligible.length;
 next.awards[server]={at,rank,awardLog};
 return {state:next,awardLog};
}
// This event is separate from ranking alpha and must share the overall daily cap;
// never compose it repeatedly or pay any redeemable points.
export function totalLegendBonus(state){return Math.expm1(Object.values(state.awards).reduce((s,e)=>s+e.awardLog,0));}

// Shared structured leaderboard contract, independent of HTTP transport.
export const REGIONS=["AP","US","EU"];
export const PAGE_SIZE=25,MAX_PAGE=5000,PLAYER="Nagitololz";
export const validRegion=region=>REGIONS.includes(region);
export const validSeason=season=>!season||/^[1-9]\d{0,3}$/.test(season);
export const validPage=page=>Number.isSafeInteger(page)&&page>=1&&page<=MAX_PAGE;
export const rankInPage=(rank,page)=>Number.isSafeInteger(rank)&&rank>=(page-1)*PAGE_SIZE+1&&rank<=page*PAGE_SIZE;

// Locators must not treat a fallback or a malformed/mismatched provider page
// as an official observation. Freshness at quote consumption is a separate rule.
export function verifiedPage(response,{region,page,season=""}){
 const d=response?.data;
 if(!response?.ok||!d||d.isFallback||d.region!==region||!Number.isSafeInteger(d.seasonId)||(season&&d.seasonId!==Number(season))||!Number.isSafeInteger(d.totalPages)||!Array.isArray(d.rows)||!d.rows.every(r=>r&&typeof r.accountid==="string"&&rankInPage(r.rank,page)))return null;
 return d;
}
export const playerMatches=d=>d.rows.filter(r=>r.accountid===PLAYER);

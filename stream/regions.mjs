import {price} from "./quote.mjs";
import {REGIONS,PAGE_SIZE,PLAYER} from "../worker/leaderboard-page.mjs";
export {REGIONS};
export const newRegions=()=>({version:1,trackers:Object.fromEntries(REGIONS.map(r=>[r,{hint:r==="AP"?2:1,scanning:r!=="AP",status:"waiting",last:null,checkedPages:[]} ])),basket:null});
export function validateRegionState(s){if(s?.version!==1||!s.trackers||REGIONS.some(r=>!s.trackers[r]||!Number.isSafeInteger(s.trackers[r].hint)||s.trackers[r].hint<1))throw Error("三區資料格式異常");if(s.basket&&(!Number.isFinite(s.basket.baseValue)||s.basket.baseValue<=0||!Array.isArray(s.basket.members)||!s.basket.members.length||s.basket.members.some(r=>!REGIONS.includes(r)||!Number.isSafeInteger(s.basket.baseRanks?.[r])||s.basket.baseRanks[r]<=0)))throw Error("三區基準異常");return s}
export function regionalStatus(state){
 return REGIONS.map(region=>{const x=state.trackers[region],b=state.basket,active=b?.members.includes(region)||false;return {region,status:x.status,last:x.last,checkedPages:x.checkedPages,totalPages:x.totalPages??null,included:active,weight:active?1/b.members.length:0,baseRank:active?b.baseRanks[region]:null,nextHint:x.hint}})
}
export function processRegional(state,region,res,now=Date.now()){
 const t=state.trackers[region],d=res?.data,rank=d?.rows?.[0]?.rank;
 const good=res?.ok&&!d?.isFallback&&d?.region===region&&d.rows?.length===1&&d.rows[0].accountid===PLAYER&&Number.isSafeInteger(rank)&&rank>0&&Number.isSafeInteger(d.seasonId)&&Number.isFinite(d.observedAt)&&now-d.observedAt>=-2000&&now-d.observedAt<=120000;
 if(good){const result={region,rank,season:d.seasonId,observedAt:d.observedAt,foundPage:d.foundPage||Math.ceil(rank/PAGE_SIZE)};t.last=result;t.hint=result.foundPage;t.scanning=false;t.status="found";t.checkedPages=[result.foundPage];t.totalPages=d.totalPages;return result}
 if(res?.status===404&&d?.region===region&&Array.isArray(d.checkedPages)&&d.checkedPages.length&&Number.isSafeInteger(d.totalPages)){
  t.status="notFound";t.checkedPages=d.checkedPages;t.totalPages=d.totalPages;
  // Progressively examine a bounded set rather than pretend a few pages imply absence from the whole region.
  if(t.scanning){const max=Math.max(...d.checkedPages);t.hint=max+1>d.totalPages?1:max+1}
  else {t.scanning=true;t.hint=1}
 }else{t.status="unavailable";t.checkedPages=[]}
 return null;
}
// A confirmed page with no matching player, or a pending close, can supply
// seasonHint. If AP is a constituent, its outage cannot delegate a rollover.
function selectSeason(basket,verified,valid,seasonHint){
 if(Number.isSafeInteger(seasonHint))return seasonHint;
 if(valid.includes("AP"))return verified.AP.season;
 if(basket?.members.includes("AP"))return basket.season;
 return Math.max(...valid.map(r=>verified[r].season));
}
export function composeRegional(state,verified,{now=Date.now(),legacyFundamental=null,legacySeason=null,seasonHint=null}={}){
 const valid=REGIONS.filter(r=>verified[r]&&now-verified[r].observedAt<=120000&&now-verified[r].observedAt>=-2000);
 if(!valid.length)return null;
 let b=state.basket;
 const season=selectSeason(b,verified,valid,seasonHint);
 if(!b||season>b.season){
  const members=valid.filter(r=>verified[r].season===season);
  if(!members.length)return null;
  const baseValue=members.includes("AP")?price(verified.AP.rank):!b&&legacySeason===season&&Number.isFinite(legacyFundamental)&&legacyFundamental>0?legacyFundamental:100;
  b={season,members,baseValue,baseRanks:Object.fromEntries(members.map(r=>[r,verified[r].rank])),at:now,reason:b?"新賽季基期":"三區綜合初始基期"};
 }else if(b.members.some(r=>!valid.includes(r)||verified[r].season!==b.season)){
  return null; // never remove a missing constituent or manufacture a value.
 }
 let fundamental=b.baseValue*b.members.reduce((n,r)=>n+price(verified[r].rank)/price(b.baseRanks[r]),0)/b.members.length;
 const added=valid.filter(r=>verified[r].season===b.season&&!b.members.includes(r));
 if(added.length){
  const members=REGIONS.filter(r=>b.members.includes(r)||added.includes(r));
  b={season:b.season,members,baseValue:fundamental,baseRanks:Object.fromEntries(members.map(r=>[r,verified[r].rank])),at:now,reason:"新增伺服器，從當下等權重重新設基（不跳價）"};
 }
 state.basket=b;const primary=b.members.includes("AP")?"AP":b.members[0];
 return {region:"GLOBAL",player:"Nagitololz",season:b.season,rank:verified[primary].rank,primaryRegion:primary,fundamentalPrice:fundamental,includedRegions:[...b.members],regionBaseAt:b.at,regionBaseReason:b.reason,observedAt:Math.min(...b.members.map(r=>verified[r].observedAt)),isFallback:false};
}

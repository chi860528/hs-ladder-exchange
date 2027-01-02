import {price} from "./quote.mjs";
import {REGIONS,PAGE_SIZE,PLAYER} from "../worker/leaderboard-page.mjs";
export {REGIONS};
export const newRegions=()=>({version:1,trackers:Object.fromEntries(REGIONS.map(r=>[r,{hint:r==="AP"?2:1,scanning:r!=="AP",status:"waiting",last:null,checkedPages:[]} ])),basket:null});
export function validateRegionState(s){if(s?.version!==1||!s.trackers||REGIONS.some(r=>!s.trackers[r]||!Number.isSafeInteger(s.trackers[r].hint)||s.trackers[r].hint<1))throw Error("三區資料格式異常");if(s.basket&&(!Number.isFinite(s.basket.baseValue)||s.basket.baseValue<=0||!Array.isArray(s.basket.members)||!s.basket.members.length||s.basket.members.some(r=>!REGIONS.includes(r)||!Number.isSafeInteger(s.basket.baseRanks?.[r])||s.basket.baseRanks[r]<=0)))throw Error("三區基準異常");return s}
export function regionalStatus(state){
 return REGIONS.map(region=>{const x=state.trackers[region],b=state.basket,active=b?.members.includes(region)||false;return {region,status:x.status,last:x.last,checkedPages:x.checkedPages,totalPages:x.totalPages??null,included:active,weight:active?1/b.members.length:0,baseRank:active?b.baseRanks[region]:null,nextHint:x.hint,...(state.fairPricing&&active?{fairPrice:100*Math.exp(state.fairPricing.appliedLogs[region==="US"?"NA":region]??0),fairChange:100*Math.expm1(state.fairPricing.moves[region==="US"?"NA":region]??0)}:{})}})
}
export function processRegional(state,region,res,now=Date.now()){
 const t=state.trackers[region],d=res?.data,rank=d?.rows?.[0]?.rank;
 const good=res?.ok&&!d?.isFallback&&d?.region===region&&d.rows?.length===1&&d.rows[0].accountid===PLAYER&&Number.isSafeInteger(rank)&&rank>0&&Number.isSafeInteger(d.seasonId)&&Number.isFinite(d.observedAt)&&now-d.observedAt>=-2000&&now-d.observedAt<=120000;
 if(good){const result={region,rank,season:d.seasonId,observedAt:d.observedAt,foundPage:d.foundPage||Math.ceil(rank/PAGE_SIZE)};t.last=result;t.hint=result.foundPage;t.scanning=false;t.status="found";t.scanSeason=result.season;t.checkedPages=[result.foundPage];t.totalPages=d.totalPages;return result}
 if(res?.status===404&&d?.region===region&&Array.isArray(d.checkedPages)&&d.checkedPages.length&&Number.isSafeInteger(d.totalPages)){
  t.status="notFound";t.scanSeason=d.seasonId;t.checkedPages=d.checkedPages;t.totalPages=d.totalPages;
  // Progressively examine a bounded set rather than pretend a few pages imply absence from the whole region.
  const swept = t.scanning || d.sweepStarted === true;
  const lastChecked = swept ? Math.max(...d.checkedPages) : 0;
  t.scanning = true;
  t.hint = lastChecked < d.totalPages ? lastChecked + 1 : 1;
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

// V28 沙盒：沿用 V26 股票及股東帳本，只替換區域排名的基本面因子。
// AP/US/EU 來源與現有驗證不變；公平核心使用 AP/NA/EU 內部鍵。
import {startFair,stepFair} from './fairness-state.mjs';
const toFair=r=>r==='US'?'NA':r,fromFair=r=>r==='NA'?'US':r;
const fairObs=x=>x&&Number.isSafeInteger(x.rank)&&x.rank>0&&Number.isSafeInteger(x.season)&&Number.isFinite(x.observedAt)?{rank:x.rank,season:x.season,at:x.observedAt}:null;
export function composeRegionalFair(state,verified,{now=Date.now(),legacyFundamental=null,legacySeason=null,legacyScale=1,seasonHint=null}={}){
 const valid=REGIONS.filter(r=>verified[r]&&now-verified[r].observedAt<=120000&&now-verified[r].observedAt>=-2000);
 if(!valid.length)return null;
 const observedSeason=selectSeason(state.basket,verified,valid,seasonHint);
 const previousSeason=state.basket?.season??legacySeason??observedSeason;
 if(observedSeason<previousSeason)return null;
 const fresh=valid.filter(r=>verified[r].season===observedSeason);
 if(!fresh.length)return null;
 let fair=state.fairPricing;
 if(!fair){
  const seeded={};
  for(const r of REGIONS){
   const track=fairObs(state.trackers[r]?.last);
   const oldBase=state.basket?.baseRanks?.[r];
   if(track)seeded[toFair(r)]=track;
   else if(Number.isSafeInteger(oldBase)&&oldBase>0)seeded[toFair(r)]={rank:oldBase,season:state.basket.season,at:state.basket.at};
  }
  for(const r of fresh)seeded[toFair(r)]??=fairObs(verified[r]);
  const oldMembers=state.basket?.members??[];
  const current=Object.fromEntries(Object.entries(seeded).filter(([,r])=>r.season===observedSeason));
  const eligible=[...new Set([...oldMembers.map(toFair).filter(r=>current[r]),...fresh.map(toFair)])];
  const rawPrice=Number.isFinite(legacyFundamental)&&legacyFundamental>0&&Number.isFinite(legacyScale)&&legacyScale>0?legacyFundamental/legacyScale:state.basket?.baseValue??price(verified[fresh[0]].rank);
  fair=startFair({price:rawPrice,at:now,observations:current,eligible});
 }
 const input=Object.fromEntries(fresh.map(r=>[toFair(r),fairObs(verified[r])]));
 fair=stepFair(fair,input,now);
 // If no registered server reported a fresh valid rank, don't publish a tradable quote.
 const active=fresh.filter(r=>fair.eligible.includes(toFair(r)));
 if(!active.length){state.fairPricing=fair;return null}
 const members=fair.eligible.map(fromFair),primary=active.includes('AP')?'AP':active[0];
 const baseRanks=Object.fromEntries(members.map(r=>[r,fair.anchors[toFair(r)]?.rank??fair.observations[toFair(r)].rank]));
 state.basket={season:observedSeason,members,baseValue:fair.base,baseRanks,at:fair.activatedAt,reason:'公平計價：當季有效伺服器等權／單日品質差'};
 state.fairPricing=fair;
 return {region:'GLOBAL',player:'Nagitololz',season:observedSeason,rank:verified[primary].rank,primaryRegion:primary,
  fundamentalPrice:fair.value,includedRegions:members,regionBaseAt:fair.activatedAt,regionBaseReason:state.basket.reason,
  observedAt:Math.min(...active.map(r=>verified[r].observedAt)),isFallback:false};
}

import {minimumSeason} from './season.mjs';
import {canRepriceNative} from './native-quote.mjs';
import {startFair,stepFair,continuityDivisor} from './fairness-state.mjs';
export const SER=['AP','NA','EU'];
export const NAGI2_IPO_PRICE=54.08;
const valid=n=>Number.isFinite(n)&&n>0;
const day=t=>new Date(t+8*3600000).toISOString().slice(0,10);
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length;
const cap=m=>m.value; // fixed equal issued units at inception, normalized base price 100.
function assert(ok,msg){if(!ok)throw Error(msg)}
const registry=seed=>Object.fromEntries(seed.members.map(m=>[m.id,{market:m.market,type:m.type,lookup:m.lookup}]));
function validateRoster(seed){
 const ids=new Set(seed.members.map(m=>m.id));assert(ids.size===seed.members.length&&ids.size>0,'invalid roster ids');
 assert(seed.members.filter(m=>m.type==='linked').length===1,'one linked underlying required');
 assert(seed.members.every(m=>typeof m.id==='string'&&m.id&&Object.hasOwn(seed.markets,m.market)&&m.market!=='GLOBAL'&&m.ranks&&typeof m.lookup==='string'),'invalid constituent');
 assert(Object.keys(seed.markets).filter(k=>k!=='GLOBAL').every(k=>seed.members.some(m=>m.market===k)),'each market must retain a constituent');
}
function initialMember(m,season){
 return {id:m.id,value:100,status:'baseline',freshRegions:0,regions:Object.fromEntries(SER.filter(s=>valid(m.ranks[s])&&Number.isSafeInteger(m.sourceAt?.[s])).map(s=>[s,{rank:m.ranks[s],anchorRank:m.ranks[s],anchor:100,value:100,season,at:m.sourceAt[s],status:'baseline'}])),...(m.type==='linked'?{linkedAt:m.linkedBase.at,linkedPrice:m.linkedBase.price}:{})};
}
// A private, approved roster revision can safely add/remove constituents by stable ID.
// Non-market changes adjust the divisor to preserve each index's prior level.
export function reconcileRoster(seed,state){
 validateRoster(seed);const nextRegistry=registry(seed),prevRegistry=state.roster??Object.fromEntries(state.members.map(m=>[m.id,nextRegistry[m.id]]));
 assert(Object.values(prevRegistry).every(Boolean),'previous roster mapping required for removal');
 const oldIds=new Set(state.members.map(m=>m.id));assert(oldIds.size===state.members.length,'duplicate saved constituent');
 const changed=JSON.stringify(Object.entries(prevRegistry).sort())!==JSON.stringify(Object.entries(nextRegistry).sort())||state.members.some((m,i)=>seed.members[i]?.id!==m.id);
 if(!changed)return state.roster?state:{...state,roster:nextRegistry};
 const oldCaps={},oldCounts={};for(const m of state.members){const k=prevRegistry[m.id]?.market;assert(k&&valid(m.value),'invalid prior constituent');oldCaps[k]=(oldCaps[k]??0)+m.value;oldCounts[k]=(oldCounts[k]??0)+1}
 const oldLevel=Object.fromEntries(Object.keys(seed.markets).filter(k=>k!=='GLOBAL').map(k=>[k,oldCaps[k]/(state.divisors?.[k]??oldCounts[k]/100)]));
 const saved=new Map(state.members.map(m=>[m.id,m]));
 const members=seed.members.map(s=>{const prev=saved.get(s.id);if(prev){assert(prevRegistry[s.id].type===s.type&&prevRegistry[s.id].lookup===s.lookup,'existing member identity must be reviewed');return prev}
 return {...initialMember(s,seed.season),status:'pending-season',delta:0,...(state.indexListing&&s.type==='linked'?{listingBasePrice:null}:{})}});
 const caps={};for(let i=0;i<members.length;i++){const k=seed.members[i].market;caps[k]=(caps[k]??0)+members[i].value}
 const divisors=Object.fromEntries(Object.keys(oldLevel).map(k=>[k,continuityDivisor(caps[k],oldLevel[k])]));
 return {...state,roster:nextRegistry,members,divisors,rosterRevision:{at:state.lastAt,added:seed.members.filter(m=>!oldIds.has(m.id)).map(m=>m.id),removed:state.members.filter(m=>!nextRegistry[m.id]).map(m=>m.id)}};
}

export function initialize(seed){
 validateRoster(seed);
 const members=seed.members.map(m=>initialMember(m,seed.season));
 const linked=seed.members.find(m=>m.type==='linked');
 assert(linked&&valid(linked.linkedBase.price),'missing underlying reference');
 const state={version:1,roster:registry(seed),seedAt:seed.baseAt,lastAt:seed.baseAt,day:day(seed.baseAt),members,regionSeasons:{AP:158,NA:158,EU:158},prevClose:Object.fromEntries(Object.keys(seed.markets).filter(k=>k!=='GLOBAL').map(s=>[s,10000])),leveraged:{baseUnderlying:linked.linkedBase.price,baseIndex:10000,lastIndex:10000,basePrice:100,price:100,day:day(seed.baseAt),at:linked.linkedBase.at,lastUnderlying:linked.linkedBase.price,status:'baseline',priorClose:100},lastError:null};
 return state;
}
function pickRank(spec,reg,snap,server){
 if(spec.verifiedServers&&!spec.verifiedServers.includes(server))return {reason:'identity-unconfirmed'};
 const candidates=snap.byName.get(spec.lookup)||[];
 if(spec.identityPolicy){
  if(server!=='AP')return {reason:'identity-unconfirmed'};
  if(snap.season!==158)return {reason:'identity-awaiting-new-season'};
  // Match selected original account only when continuity makes it unambiguous; never use name alone.
  if(!reg)return {reason:'identity-unconfirmed'};
  const limit=Math.max(5,Math.ceil(reg.rank*0.2)),nearest=candidates.filter(r=>Math.abs(r-reg.rank)<=limit);
  if(nearest.length!==1)return {reason:candidates.length?'identity-ambiguous':'outside-capture'};
  if(candidates.some(r=>r!==nearest[0]&&Math.abs(r-reg.rank)<=limit*2))return {reason:'identity-ambiguous'};
  return {rank:nearest[0]};
 }
 if(candidates.length!==1)return {reason:candidates.length?'identity-ambiguous':'outside-capture'};
 return {rank:candidates[0]};
}
function linkedValue(spec,old,price,listed){
 const base=listed?(old.listingBasePrice??price):spec.linkedBase.price;
 return {value:100*price/base,...(listed?{listingBasePrice:base}:{})};
}
function stepMember(spec,prev,snaps,linked,at,listed){
 if(spec.type==='linked'){
  // Existing 皓賢正股 only. Never use inverse or change existing ledger.
  if(linked?.fresh&&valid(linked.price)&&linked.at>prev.linkedAt&&linked.at<=at+120000&&at-linked.at<=12*60000){
   return {...prev,...linkedValue(spec,prev,linked.price,listed),linkedPrice:linked.price,linkedAt:linked.at,linkedSeason:linked.season,status:'active',freshRegions:1,regions:Object.fromEntries(SER.filter(s=>linked.ranks?.[s]!=null).map(s=>[s,{rank:linked.ranks[s],at:linked.at,season:linked.season,status:'linked'}]))};
  }
  return {...prev,status:'stale',freshRegions:0};
 }
 let regs={...prev.regions};
 const priorMean=Object.values(regs).length?mean(Object.values(regs).map(r=>r.value)):prev.value;
 let fresh=0,pending=0,ambig=0;const newServers=[];
 for(const server of SER){
  const old=regs[server],snap=snaps[server];
  if(!snap||snap.error){if(old)regs[server]={...old,status:'stale'};continue}
  const result=pickRank(spec,old,snap,server),rank=result.rank;
  if(!valid(rank)){
   const reason=old&&snap.season!==old.season?'pending-season':result.reason;
   if(old)regs[server]={...old,status:reason};
   if(reason==='pending-season'||result.reason==='identity-awaiting-new-season')pending++;
   if(result.reason==='identity-ambiguous'||result.reason==='identity-awaiting-new-season')ambig++;
   continue;
  }
  if(old&&snap.at<old.at){regs[server]={...old,status:'stale'};continue;}
  if(old&&snap.season<old.season){regs[server]={...old,status:'stale'};continue;}
  if(old&&snap.season===old.season&&snap.at===old.at&&rank!==old.rank){regs[server]={...old,status:'stale'};continue;}
  let r;
  if(!old||old.season!==snap.season){
   // New server or season starts at existing contribution, avoiding a mechanical gap.
   const value=old?.value??priorMean;
   r={rank,anchorRank:rank,anchor:value,value,season:snap.season,at:snap.at,status:'active',reanchored:true}
  }else r={...old,rank,at:snap.at,value:old.anchor*Math.pow(old.anchorRank/rank,0.25),status:'active',reanchored:false};
  regs[server]=r;fresh++;if(!old)newServers.push(server);
 }
 if(newServers.length){const established=Object.entries(regs).filter(([s])=>!newServers.includes(s)).map(([,r])=>r.value);const anchor=established.length?mean(established):priorMean;for(const s of newServers)regs[s]={...regs[s],anchor,value:anchor};}
 const values=Object.values(regs).filter(r=>valid(r.value)).map(r=>r.value);
 const p=values.length?mean(values):prev.value;
 return {...prev,value:p,regions:regs,freshRegions:fresh,status:fresh?(fresh<values.length?'partial':'active'):pending?'pending-season':ambig?'identity-review':'stale'};
}
export function readIndices(seed,state){
 const marketName=Object.fromEntries(Object.entries(seed.markets).filter(([k])=>k!=='GLOBAL'));
 const gs=Object.fromEntries(Object.keys(marketName).map(k=>[k,{symbol:k,name:marketName[k],cap:0,freshCap:0,count:0,fresh:0,partial:0,up:0,down:0,flat:0,baseline:state.lastAt===seed.baseAt}]));
 let totalCap=0;
 for(let i=0;i<seed.members.length;i++){
  const s=seed.members[i],m=state.members[i];totalCap+=cap(m);
  for(const g of [gs[s.market]]){
   g.cap+=cap(m);g.count++;
   if(m.status==='active'||m.status==='partial'){g.freshCap+=cap(m);g.fresh++}
   if(m.status==='partial')g.partial++;
   if(m.delta>1e-9)g.up++;else if(m.delta< -1e-9)g.down++;else if(m.status==='active'||m.status==='partial')g.flat++;
  }
 }
 const out={};
 for(const [k,g] of Object.entries(gs)){
  const level=state.divisors?.[k]?g.cap/state.divisors[k]:g.cap/g.count*100,prev=state.prevClose[k];
  out[k]={symbol:k,name:g.name,basePoint:state.indexListing?.bases?.[k]??10000,level,change:level-prev,pct:100*(level/prev-1),count:g.count,marketCap:g.cap,activeCount:g.fresh,partialCount:g.partial,up:g.up,down:g.down,flat:g.flat,coverage:g.freshCap/g.cap,weightOfGlobal:g.cap/totalCap,status:g.baseline?'baseline':g.fresh===0?'paused':g.fresh<g.count||g.partial?'partial':'active'};
 }
 return out;
}
export function advance(seed,state,raw,linked,at=Date.now(),{fairness=false,formalOpen=false}={}){
 assert(Number.isSafeInteger(at)&&at>state.lastAt,'clock not monotonic');state=reconcileRoster(seed,state);
 if(formalOpen&&!state.indexListing&&at>=Date.parse('2027-01-01T00:00:00+08:00')){
  const prior=readIndices(seed,state),bases=Object.fromEntries(Object.entries(prior).map(([k,v])=>[k,v.count*100]));
  state={...state,indexListing:{seriesId:'GX-2027-OPEN',at,bases,prior:Object.fromEntries(Object.entries(prior).map(([k,v])=>[k,v.level]))},
   divisors:Object.fromEntries(Object.keys(bases).map(k=>[k,1])),prevClose:bases,day:day(at),
   members:state.members.map(m=>{const {fair,delta,...rest}=m;return {...rest,value:100,status:'pending-season',freshRegions:0,...(m.linkedPrice?{listingBasePrice:null}:{})}})};
 }
 
 const snaps={};for(const server of SER){const x=raw[server];if(!x||x.error){snaps[server]={error:true};continue}
  if(!Number.isInteger(x.season)||!Number.isSafeInteger(x.at)||x.at>at+120000||at-x.at>12*60000||x.at<=(state.regionObservations?.[server]?.at??-1)||x.season<state.regionSeasons[server]){snaps[server]={error:true};continue}
  const byName=new Map;for(const row of x.rows){if(!valid(row.rank)||typeof row.name!=='string')continue;const a=byName.get(row.name)||[];if(!a.includes(row.rank))a.push(row.rank);byName.set(row.name,a);}
  snaps[server]={...x,byName};
 }
 const nextDay=day(at),oldIndices=readIndices(seed,state),prevClose=nextDay!==state.day?Object.fromEntries(Object.entries(oldIndices).map(([k,v])=>[k,v.level])):state.prevClose;
 const fairEnabled=fairness||state.pricingModel==='fair-v1';
 const divisors=fairEnabled?(state.divisors??Object.fromEntries(Object.entries(oldIndices).map(([k,v])=>{
   const capitalization=state.members.reduce((sum,m,i)=>sum+(seed.members[i].market===k?cap(m):0),0);
   return [k,continuityDivisor(capitalization,v.level)];
 }))):state.divisors;
 const floor=state.indexListing?Math.max(seed.season+1,minimumSeason(at)):minimumSeason(at);
 const inputs=Object.fromEntries(SER.map(k=>[k,snaps[k]?.season>=floor&&!snaps[k].oldSeasonProbe?snaps[k]:{error:true}]));
 const members=seed.members.map((s,i)=>{
  const old=state.members[i];
  const source=linked?.season>=Math.max(floor,old.linkedSeason??0)?linked:null;
  let m=stepMember(s,old,inputs,source,at,state.indexListing);
  if(state.indexListing&&s.type==='linked'&&m.status!=='active')m={...m,value:old.value,status:'pending-season'};
  if(fairEnabled&&s.type!=='linked'){
   const obs=regs=>Object.fromEntries(Object.entries(regs).filter(([,r])=>Number.isSafeInteger(r.rank)&&r.rank>0&&Number.isSafeInteger(r.at)&&Number.isSafeInteger(r.season)).map(([k,r])=>[k,{rank:r.rank,season:r.season,at:r.at}]));
   const previousObs=obs(old.regions);
   const fresh=obs(Object.fromEntries(Object.entries(m.regions).filter(([,r])=>r.status==='active')));
   const prior=old.fair??(Object.keys(previousObs).length?startFair({price:old.value,at:state.lastAt,observations:previousObs}):Object.keys(fresh).length?startFair({price:old.value,at,observations:fresh}):null);
   if(!prior)return {...m,value:old.value,activeServers:[],freshRegions:0,status:'pending-season',delta:0};
   const fair=stepFair(prior,fresh,at);
   const active=fair.eligible.filter(k=>fresh[k]).length;
   const status=active?(active===fair.eligible.length?'active':'partial'):m.status==='active'||m.status==='partial'?'stale':m.status;
   m={...m,value:fair.value,regions:m.regions,activeServers:fair.eligible,freshRegions:active,status,fair};
  }
  return {...m,delta:m.value-old.value};
 });
 const regionSeasons={...state.regionSeasons},regionObservations={...state.regionObservations};
 for(const s of SER){
  const snap=snaps[s],previous=regionObservations[s];
  if(!snap||snap.error||previous?.at>snap.at||at-snap.at>12*60000){
   regionObservations[s]={...previous,season:regionSeasons[s],at:previous?.at??null,status:'unavailable'};
   continue;
  }
  regionSeasons[s]=snap.season;
  regionObservations[s]={season:snap.season,at:snap.at,rows:snap.rows.length,totalPages:snap.totalPages??null,status:'observed',...(snap.oldSeasonProbe||snap.season<floor?{oldSeasonProbe:true}:{}),...(snap.explicitSeasonProbe?{explicitSeasonProbe:true}:{})};
 }
 let lever={...state.leveraged};
 // The legacy three-product projection is display only. Pricing comes from the native quote.
 const rawSupport=linked?.support,sv=rawSupport?.symbols?.NAGIL;
 if(rawSupport?.enabled===true&&typeof rawSupport.listening==='boolean'&&Number.isSafeInteger(rawSupport.at)&&rawSupport.at<=at+120000&&at-rawSupport.at<=12*60000&&Number.isSafeInteger(rawSupport.nextReset)&&rawSupport.nextReset>rawSupport.at&&sv&&[sv.up,sv.down,sv.accounts].every(n=>Number.isSafeInteger(n)&&n>=0)&&sv.accounts===sv.up+sv.down&&Number.isFinite(sv.pressure)&&Math.abs(sv.pressure)<=1&&sv.adjustment===0){lever.support={at:rawSupport.at,listening:rawSupport.listening,nextReset:rawSupport.nextReset,up:sv.up,down:sv.down,accounts:sv.accounts,pressure:sv.pressure,adjustment:0};}
 const stats=linked?.nagi2;if(stats&&['holders','units','volume','events'].every(k=>Number.isSafeInteger(stats[k])&&stats[k]>=0)&&Number.isSafeInteger(stats.at)&&stats.at<=at+120000&&at-stats.at<=12*60000)lever.stats={holders:stats.holders,units:stats.units,volume:stats.volume,events:stats.events,at:stats.at};
 // Daily-reset 2x virtual benchmark, independent of 皓賢正股 and all indices. No shareholder operations.
 if(nextDay!==lever.day){lever={...lever,day:nextDay,baseUnderlying:lever.lastUnderlying,baseIndex:lever.lastIndex,basePrice:lever.trackingPrice??lever.price,priorClose:lever.price}}
 const lm=members[seed.members.findIndex(m=>m.type==='linked')];
 const thmi=readIndices(seed,{...state,lastAt:at,members,prevClose,divisors}).THMI;
 const stockFresh=lm.status==='active'&&valid(lm.linkedPrice)&&lm.linkedAt>=lever.at;
 const canPrice=stockFresh&&(lever.listing||thmi.activeCount>0&&valid(thmi.level));
 // Formal issue only on a verified new-season underlying, after the agreed
 // January open. Preview values remain in history and are not acquisition prices.
 const ipoReady=fairEnabled&&stockFresh&&!lever.listing&&linked?.fresh&&Number.isInteger(linked.season)&&linked.season>seed.season&&at>=Date.parse('2027-01-01T00:00:00+08:00');
 if(ipoReady){
  lever={...lever,baseUnderlying:lm.linkedPrice,baseIndex:thmi.level,lastUnderlying:lm.linkedPrice,lastIndex:thmi.level,basePrice:NAGI2_IPO_PRICE,priorClose:NAGI2_IPO_PRICE,price:NAGI2_IPO_PRICE,trackingPrice:NAGI2_IPO_PRICE,supportAdjustment:0,at:lm.linkedAt,status:'active',listing:{shareExposure:2,indexExposure:0,seriesId:'NAGI2-IPO-2027',at,season:linked.season,initialPrice:NAGI2_IPO_PRICE}};
 }else if(canPrice){
  lever=priceLeveraged(lever,lm,thmi,linked);
 }else lever.status=lever.price>0?'stale':'halted';
 return {...state,lastAt:at,day:nextDay,members,regionSeasons,regionObservations,prevClose,leveraged:lever,lastError:null,...(fairEnabled?{pricingModel:'fair-v1',divisors}: {})};
}
function priceLeveraged(lever,lm,thmi,linked){
  const rStock=lm.linkedPrice/lever.baseUnderlying-1,rIndex=thmi.level/lever.baseIndex-1;
  const trackingPrice=lever.basePrice*Math.max(0,1+(lever.listing?2*rStock:1.7*rStock+0.3*rIndex));
  const supportAdjustment=lever.listing&&linked?.fresh===true&&linked.at===lm.linkedAt&&Number.isFinite(linked.leveragedRate)&&Math.abs(linked.leveragedRate)<=.02?linked.leveragedRate:0;
  const price=trackingPrice*(1+supportAdjustment);
  return {...lever,trackingPrice,supportAdjustment,price,at:lm.linkedAt,lastUnderlying:lm.linkedPrice,lastIndex:thmi.level,status:price>0?(lever.listing||thmi.status==='active'?'active':'partial'):'halted'};
}

// Do not run advance() here: empty ladder inputs would mark every other
// constituent stale and replace real rank observations with a pricing clock.
export function withMinuteQuote(seed,state,native,at){
 const prior=state?.nativeQuote,f=native?.feed,linked=native?.linked;
 if(!canRepriceNative(prior,at)||!f?.fresh||!linked?.fresh||native===prior||
    !Number.isSafeInteger(state.lastAt)||Math.floor(at/60000)<=Math.floor(state.lastAt/60000)||
    f.quoteAt!==at||linked.at!==at||linked.price!==f.long.price||!valid(linked.price)||
    f.season!==prior.feed.season||linked.season!==f.season||f.observedAt!==prior.feed.observedAt||
    native.fair?.at!==prior.fair.at||state.day!==day(at)||state.leveraged?.day!==state.day||
    !state.leveraged.listing||state.leveraged.at!==prior.feed.quoteAt||
    state.leveraged.status!=='active')return state;
 const i=seed.members.findIndex(s=>s.type==='linked'),old=state.members[i];
 if(!old||old.id!==seed.members[i].id||old.status!=='active'||old.linkedAt!==prior.feed.quoteAt||
    old.linkedPrice!==prior.feed.long.price||old.linkedSeason!==f.season)return state;
 const members=state.members.slice(),valuation=linkedValue(seed.members[i],old,linked.price,state.indexListing);
 const lm={...old,...valuation,linkedPrice:linked.price,linkedAt:at,delta:valuation.value-old.value};
 members[i]=lm;
 const next={...state,members,lastAt:at,ladderAt:state.ladderAt??state.lastAt,nativeQuote:native};
 next.leveraged=priceLeveraged(state.leveraged,lm,readIndices(seed,next).THMI,linked);
 return next;
}
export function linkedSummary(state){
 const l=state.leveraged;
 return {name:'皓賢正2',symbol:'NAGIL',legacySymbol:'NAGI2',quoteSeason:state.members.find(m=>m.linkedPrice)?.linkedSeason??null,listing:l.listing??null,recognition:l.stats&&state.lastAt-l.stats.at<=12*60000?l.stats:null,support:l.support??null,supportAdjustment:l.supportAdjustment??0,phase:l.listing?'listed':'pre-ipo',ipoPrice:NAGI2_IPO_PRICE,price:l.price,pct:l.priorClose>0?100*(l.price/l.priorClose-1):null,at:l.at,status:l.status,underlying:l.lastUnderlying,underlyingDayBase:l.baseUnderlying,underlyingPct:100*(l.lastUnderlying/l.baseUnderlying-1),index:l.lastIndex,indexDayBase:l.baseIndex,indexPct:100*(l.lastIndex/l.baseIndex-1),stockWeight:l.listing?1:0.85,indexWeight:l.listing?0:0.15,stockExposure:l.listing?2:1.7,indexExposure:l.listing?0:0.3,officialStockWeight:1,officialIndexWeight:0,officialStockExposure:2,officialIndexExposure:0,note:l.listing?'追蹤皓賢正股單日兩倍漲跌，每日重設，再計入正2自身應援。模擬商品無金錢價值。':'上市前試算採85%皓賢正股＋15%台港澳；正式IPO改為皓賢正股單日200%。'};
}
export function publicSummary(seed,state){
 const ind=readIndices(seed,state);
 return {rosterRevision:state.rosterRevision??null,pricingModel:state.pricingModel??'legacy',indexListing:state.indexListing??null,baseAt:state.indexListing?.at??seed.baseAt,basePoint:state.indexListing?null:10000,asOf:state.lastAt,ladderAt:state.ladderAt??state.lastAt,sourceTimes:seed.sourceTimes,referenceSourceTimes:seed.sourceTimes,regionSeasons:state.regionSeasons,regionObservations:Object.fromEntries(SER.map(s=>[s,state.regionObservations?.[s]??{season:state.regionSeasons[s],at:null,status:'unknown'}])),indices:ind,linked:linkedSummary(state),members:seed.members.map((s,i)=>{const m=state.members[i];return {id:s.id,name:s.name,lookup:s.lookup,market:s.market,country:s.country,regionMarker:s.regionMarker,status:m.status,activeServers:m.activeServers??null,normalized:m.value,pct:(m.value/100-1)*100,delta:m.delta??0,ranks:Object.fromEntries(SER.map(k=>[k,{rank:m.regions[k]?.rank??null,status:m.regions[k]?.status??'unobserved',season:m.regions[k]?.season??null,at:m.regions[k]?.at??null}]))}})};
}
export function historyPoint(seed,state){const x=readIndices(seed,state);return {at:state.lastAt,points:Object.fromEntries(Object.entries(x).filter(([,v])=>v.status!=='paused').map(([k,v])=>[k,{v:v.level,coverage:v.coverage,status:v.status,seriesId:state.indexListing?.seriesId??null}])),leveraged:state.leveraged.status==='stale'||state.leveraged.status==='halted'?null:{v:state.leveraged.price,status:state.leveraged.status,phase:state.leveraged.listing?'listed':'pre-ipo',seriesId:state.leveraged.listing?.seriesId??null}}}

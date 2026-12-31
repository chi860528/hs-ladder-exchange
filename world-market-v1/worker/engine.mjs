import {startFair,stepFair,continuityDivisor} from './fairness-state.mjs';
export const SER=['AP','NA','EU'];
const valid=n=>Number.isFinite(n)&&n>0;
const day=t=>new Date(t+8*3600000).toISOString().slice(0,10);
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length;
const cap=m=>m.value; // fixed equal issued units at inception, normalized base price 100.
function assert(ok,msg){if(!ok)throw Error(msg)}
export function initialize(seed){
 assert(seed.members.length===302&&new Set(seed.members.map(m=>m.id)).size===302,'invalid roster');
 const members=seed.members.map(m=>({id:m.id,value:100,status:'baseline',freshRegions:0,regions:Object.fromEntries(SER.filter(s=>valid(m.ranks[s])).map(s=>[s,{rank:m.ranks[s],anchorRank:m.ranks[s],anchor:100,value:100,season:seed.season,at:m.sourceAt[s],status:'baseline'}])),...(m.type==='linked'?{linkedAt:m.linkedBase.at,linkedPrice:m.linkedBase.price}:{})}));
 const linked=seed.members.find(m=>m.type==='linked');
 assert(linked&&valid(linked.linkedBase.price),'missing underlying reference');
 const state={version:1,seedAt:seed.baseAt,lastAt:seed.baseAt,day:day(seed.baseAt),members,regionSeasons:{AP:158,NA:158,EU:158},prevClose:Object.fromEntries(Object.keys(seed.markets).filter(k=>k!=='GLOBAL').map(s=>[s,10000])),leveraged:{baseUnderlying:linked.linkedBase.price,baseIndex:10000,lastIndex:10000,basePrice:100,price:100,day:day(seed.baseAt),at:linked.linkedBase.at,lastUnderlying:linked.linkedBase.price,status:'baseline',priorClose:100},lastError:null};
 return state;
}
function pickRank(spec,reg,snap,server){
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
function stepMember(spec,prev,snaps,linked,at){
 if(spec.type==='linked'){
  // Existing 皓賢正股 only. Never use inverse or change existing ledger.
  if(linked?.fresh&&valid(linked.price)&&linked.at>=prev.linkedAt&&linked.at<=at+120000&&at-linked.at<=12*60000){
   if(linked.at===prev.linkedAt&&linked.price!==prev.linkedPrice)return {...prev,status:'stale',freshRegions:0};
   return {...prev,value:100*linked.price/spec.linkedBase.price,linkedPrice:linked.price,linkedAt:linked.at,status:'active',freshRegions:1,regions:Object.fromEntries(SER.filter(s=>linked.ranks?.[s]!=null).map(s=>[s,{rank:linked.ranks[s],at:linked.at,season:linked.season,status:'linked'}]))};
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
  out[k]={symbol:k,name:g.name,level,change:level-prev,pct:100*(level/prev-1),count:g.count,activeCount:g.fresh,partialCount:g.partial,up:g.up,down:g.down,flat:g.flat,coverage:g.freshCap/g.cap,weightOfGlobal:g.cap/totalCap,status:g.baseline?'baseline':g.fresh===0?'paused':g.fresh<g.count||g.partial?'partial':'active'};
 }
 return out;
}
export function advance(seed,state,raw,linked,at=Date.now(),{fairness=false}={}){
 assert(Number.isSafeInteger(at)&&at>state.lastAt,'clock not monotonic');
 const snaps={};for(const server of SER){const x=raw[server];if(!x||x.error){snaps[server]={error:true};continue}
  if(!Number.isInteger(x.season)||!Number.isSafeInteger(x.at)||x.at>at+120000||x.season<state.regionSeasons[server]){snaps[server]={error:true};continue}
  const byName=new Map;for(const row of x.rows){if(!valid(row.rank)||typeof row.name!=='string')continue;const a=byName.get(row.name)||[];if(!a.includes(row.rank))a.push(row.rank);byName.set(row.name,a);}
  snaps[server]={...x,byName};
 }
 const nextDay=day(at),oldIndices=readIndices(seed,state),prevClose=nextDay!==state.day?Object.fromEntries(Object.entries(oldIndices).map(([k,v])=>[k,v.level])):state.prevClose;
 const fairEnabled=fairness||state.pricingModel==='fair-v1';
 const divisors=fairEnabled?(state.divisors??Object.fromEntries(Object.entries(oldIndices).map(([k,v])=>{
   const capitalization=state.members.reduce((sum,m,i)=>sum+(seed.members[i].market===k?cap(m):0),0);
   return [k,continuityDivisor(capitalization,v.level)];
 }))):state.divisors;
 const members=seed.members.map((s,i)=>{
  const old=state.members[i];let m=stepMember(s,old,snaps,linked,at);
  if(fairEnabled&&s.type!=='linked'){
   const obs=regs=>Object.fromEntries(Object.entries(regs).filter(([,r])=>Number.isSafeInteger(r.rank)&&r.rank>0&&Number.isSafeInteger(r.at)&&Number.isSafeInteger(r.season)).map(([k,r])=>[k,{rank:r.rank,season:r.season,at:r.at}]));
   const prior=old.fair??startFair({price:old.value,at:state.lastAt,observations:obs(old.regions)});
   const fresh=obs(Object.fromEntries(Object.entries(m.regions).filter(([,r])=>r.status==='active')));
   const fair=stepFair(prior,fresh,at);
   const active=fair.eligible.filter(k=>fresh[k]).length;
   const status=active?(active===fair.eligible.length?'active':'partial'):m.status==='active'||m.status==='partial'?'stale':m.status;
   m={...m,value:fair.value,regions:m.regions,activeServers:fair.eligible,freshRegions:active,status,fair};
  }
  return {...m,delta:m.value-old.value};
 });
 const regionSeasons={...state.regionSeasons};for(const s of SER)if(!snaps[s]?.error)regionSeasons[s]=snaps[s].season;
 let lever={...state.leveraged};
 // Daily-reset 2x virtual benchmark, independent of 皓賢正股 and all indices. No shareholder operations.
 if(nextDay!==lever.day){lever={...lever,day:nextDay,baseUnderlying:lever.lastUnderlying,baseIndex:lever.lastIndex,basePrice:lever.price,priorClose:lever.price}}
 const lm=members[seed.members.findIndex(m=>m.type==='linked')];
 const thmi=readIndices(seed,{...state,lastAt:at,members,prevClose,divisors}).THMI;
 if(lm.status==='active'&&valid(lm.linkedPrice)&&lm.linkedAt>=lever.at&&thmi.activeCount>0&&valid(thmi.level)){
  const rStock=lm.linkedPrice/lever.baseUnderlying-1,rIndex=thmi.level/lever.baseIndex-1;
  let price=lever.basePrice*Math.max(0,1+1.7*rStock+0.3*rIndex);
  lever={...lever,price,at:lm.linkedAt,lastUnderlying:lm.linkedPrice,lastIndex:thmi.level,status:price>0?(thmi.status==='active'?'active':'partial'):'halted'};
 }else lever.status=lever.price>0?'stale':'halted';
 return {...state,lastAt:at,day:nextDay,members,regionSeasons,prevClose,leveraged:lever,lastError:null,...(fairEnabled?{pricingModel:'fair-v1',divisors}: {})};
}
export function publicSummary(seed,state){
 const ind=readIndices(seed,state),l=state.leveraged;
 return {pricingModel:state.pricingModel??'legacy',baseAt:seed.baseAt,basePoint:10000,asOf:state.lastAt,sourceTimes:seed.sourceTimes,regionSeasons:state.regionSeasons,indices:ind,linked:{name:'皓賢正2',symbol:'NAGI2',price:l.price,pct:l.priorClose>0?100*(l.price/l.priorClose-1):null,at:l.at,status:l.status,underlying:l.lastUnderlying,underlyingDayBase:l.baseUnderlying,underlyingPct:100*(l.lastUnderlying/l.baseUnderlying-1),index:l.lastIndex,indexDayBase:l.baseIndex,indexPct:100*(l.lastIndex/l.baseIndex-1),stockWeight:0.85,indexWeight:0.15,stockExposure:1.7,indexExposure:0.3,note:'85%皓賢正股＋15%台港澳指數，單日兩倍（170%＋30%名目曝險）；每日重新設定，僅觀測、不含股東交易。'},members:seed.members.map((s,i)=>{const m=state.members[i];return {id:s.id,name:s.name,lookup:s.lookup,market:s.market,country:s.country,regionMarker:s.regionMarker,status:m.status,activeServers:m.activeServers??null,normalized:m.value,pct:(m.value/100-1)*100,delta:m.delta??0,ranks:Object.fromEntries(SER.map(k=>[k,{rank:m.regions[k]?.rank??null,status:m.regions[k]?.status??'unobserved',season:m.regions[k]?.season??null,at:m.regions[k]?.at??null}]))}})};
}
export function historyPoint(seed,state){const x=readIndices(seed,state);return {at:state.lastAt,points:Object.fromEntries(Object.entries(x).filter(([,v])=>v.status!=='paused').map(([k,v])=>[k,{v:v.level,coverage:v.coverage,status:v.status}])),leveraged:state.leveraged.status==='stale'||state.leveraged.status==='halted'?null:{v:state.leveraged.price,status:state.leveraged.status}}}

import {accountPerformances} from "./account-performance.mjs";
import {portfolioTotals} from "./valuation.mjs";
import {createPositionReadModel} from "./position-read-model.mjs";
import {switchable} from "./switch-planner.mjs";
import {localDay} from "./time.mjs";
import {comparableReference,zeroNoise} from "./quote.mjs";
import {entryInstrument,entryUnits} from "./ledger-core.mjs";
function comparePosition(p,q,now,details){
 const current=comparableReference(p,q,p.instrument,now),avg=p.total/p.shares;
 const valued={...p,avg,cost:p.total,marketValue:current?current.price*p.shares:null,current:current?.price??null,pct:current?zeroNoise((current.price/avg-1)*100):null,change:current?zeroNoise((current.price-avg)*p.shares):null};
 if(details)valued.lots=p.lots.map(l=>{
  const c=comparableReference(l.reference,q,p.instrument,now);
  return {...l,current:c?.price??null,pct:c?zeroNoise((c.price/l.price-1)*100):null};
 });
 return valued;
}
// Shared read-only grouping and valuation; the holder feed need not build
// management-only redemption histories, switch controls or individual lot valuations.
function projectAccounts(ledger,q,now,details,readModel){
 const accounts=new Map(),performance=accountPerformances(ledger,q,now);
 for(const e of Object.values(ledger.events)){
  let a=accounts.get(e.uid);
  if(!a){
   a={uid:e.uid,alias:e.alias,shares:0,positions:new Map()};
   if(details)Object.assign(a,{longShares:0,inverseShares:0,switchableLong:0,switchableInverse:0,pendingShares:0,completed:0,history:[],switchHistory:[]});
   accounts.set(e.uid,a);
  }
  if(details){
   const count=entryUnits(e),instrument=entryInstrument(e);
   a.history.push({...e,instrument,units:count});
   if(["pending","awaiting_quote"].includes(e.state))a.pendingShares+=count;
   if(e.state==="granted"&&e.reference)a.completed++;
  }
 }
 for(const e of readModel.getLots(ledger)){
  const a=accounts.get(e.uid),count=entryUnits(e),instrument=entryInstrument(e);
  a.shares+=count;
  if(details){
   if(instrument==="inverse"){a.inverseShares+=count;if(switchable(e,now))a.switchableInverse+=count}
   else{a.longShares+=count;if(switchable(e,now))a.switchableLong+=count}
  }
  const season=e.reference.season,seriesId=e.reference.seriesId,key=instrument+"|"+season+"|"+(seriesId||"");
  let p=a.positions.get(key);
  if(!p){
   p={instrument,season,seriesId,shares:0,total:0};
   if(details)p.lots=[];
   a.positions.set(key,p);
  }
  p.shares+=count;p.total+=e.reference.price*count;
  if(details)p.lots.push({price:e.reference.price,units:count,time:e.effectiveAt,source:e.source||"redemption",executionBasis:e.executionBasis,reference:e.reference});
 }
 const switched=new Set();
 if(details)for(const sw of ledger.switches||[]){
  accounts.get(sw.uid)?.switchHistory.push(sw);
  if(localDay(sw.at)===localDay(now))switched.add(sw.uid);
 }
 return [...accounts.values()].filter(a=>details||a.shares>0).map(a=>{
  const positions=[...a.positions.values()].map(p=>comparePosition(p,q,now,details));
  return {...a,...(details?{switchedToday:switched.has(a.uid),history:a.history.sort((x,y)=>y.seenAt-x.seenAt),switchHistory:a.switchHistory.slice().reverse()}:{}),
   positions,performance:performance.get(a.uid)??null,portfolio:portfolioTotals(positions),longPortfolio:portfolioTotals(positions.filter(p=>p.instrument==="long")),inversePortfolio:portfolioTotals(positions.filter(p=>p.instrument==="inverse"))};
 }).sort((a,b)=>b.shares-a.shares||String(a.alias).localeCompare(String(b.alias)));
}
export function adminRows(ledger,q,now=Date.now(),readModel=createPositionReadModel(ledger)){
 return projectAccounts(ledger,q,now,true,readModel);
}
export function holderRows(ledger,q,now=Date.now(),readModel=createPositionReadModel(ledger)){
 return projectAccounts(ledger,q,now,false,readModel);
}

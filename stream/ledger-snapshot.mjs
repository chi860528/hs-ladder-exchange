import {portfolioTotals} from "./valuation.mjs";
import {createPositionReadModel} from "./position-read-model.mjs";
import {entryInstrument,entryUnits} from "./ledger-core.mjs";
import {quoteForInstrument,comparableReference,zeroNoise,fallbackQuote} from "./quote.mjs";
export function snapshot(ledger,q,{mode="live",connection="offline",now=Date.now(),instrument="long",readModel=createPositionReadModel(ledger)}={}){
 const entries=Object.values(ledger.events).filter(e=>entryInstrument(e)===instrument),grants=readModel.getLots(ledger).filter(e=>entryInstrument(e)===instrument);
 const users=new Map(),current=quoteForInstrument(q,instrument,now),fresh=Boolean(current);
 for(const e of grants){const key=e.uid+"|"+e.reference.season+"|"+(e.reference.seriesId||"");let p=users.get(key);if(!p){p={alias:e.alias,season:e.reference.season,seriesId:e.reference.seriesId,units:0,total:0,latest:0};users.set(key,p)}const units=entryUnits(e);p.units+=units;p.total+=e.reference.price*units;p.latest=Math.max(p.latest,e.fulfilledAt||e.seenAt)}
 const positions=[...users.values()].map(p=>{const avg=p.total/p.units,same=Boolean(comparableReference(p,q,instrument,now));return{alias:p.alias,season:p.season,units:p.units,avg,cost:p.total,marketValue:same?current.price*p.units:null,nonComparable:fresh&&!same,change:same?zeroNoise((current.price-avg)*p.units):null,pct:same?zeroNoise((current.price/avg-1)*100):null,latest:p.latest}}).sort((a,b)=>b.latest-a.latest);
 const oldQuote=fallbackQuote(q,instrument);
 return {mode,instrument,connection,fresh,quote:current||oldQuote,holders:new Set(grants.map(e=>e.uid)).size,units:grants.reduce((n,e)=>n+entryUnits(e),0),completedRedemptions:entries.filter(e=>e.state==="granted"&&e.reference).length,switchIns:(ledger.switches||[]).filter(e=>e.to===instrument).length,pending:entries.filter(e=>["pending","awaiting_quote"].includes(e.state)).length,portfolio:portfolioTotals(positions),positions:positions.slice(0,20),recent:positions[0]||null};
}
// Both instruments are evaluated against one query time and one holdings replay.
export function snapshotPair(ledger,q,{now=Date.now(),...options}={}){
 const readModel=createPositionReadModel(ledger);
 return {long:snapshot(ledger,q,{...options,now,readModel,instrument:"long"}),inverse:snapshot(ledger,q,{...options,now,readModel,instrument:"inverse"})};
}

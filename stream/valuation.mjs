// Read-only portfolio accounting in simulated index points, not money or redeemable balances.
export function portfolioTotals(positions){
 let units=0,valuedUnits=0,cost=0,comparableCost=0,value=0;
 for(const p of positions){
  const n=p.units??p.shares;
  if(!Number.isSafeInteger(n)||n<=0||!Number.isFinite(p.cost)||p.cost<0)continue;
  units+=n;cost+=p.cost;
  if(Number.isFinite(p.marketValue)&&p.marketValue>=0){valuedUnits+=n;comparableCost+=p.cost;value+=p.marketValue}
 }
 const known=valuedUnits>0||units===0,marketValue=known?value:null;
 const difference=known?value-comparableCost:null;
 const unrealized=Number.isFinite(difference)&&Math.abs(difference)<1e-8?0:difference;
 return {units,valuedUnits,unvaluedUnits:units-valuedUnits,cost,comparableCost,marketValue,unrealized,pct:comparableCost>0?unrealized/comparableCost*100:null};
}

const positive=n=>Number.isFinite(n)&&n>0;
const zero=n=>Math.abs(n)<1e-8?0:n;

// Independent of ledger, lot, side and period. Missing marks are not zero P/L.
export function createAccumulator(){
 const sum={realized:0,unrealized:0,comparableUnits:0,unvaluedUnits:0,basis:0,realizedUnits:0,realizedMissing:0,unrealizedUnits:0,unrealizedMissing:0};
 return {
  add(kind,n,basis,mark){
   if(!Number.isSafeInteger(n)||n<=0)return;
   if(!positive(basis)||!positive(mark)){
    sum.unvaluedUnits+=n;sum[kind+"Missing"]+=n;return;
   }
   sum.comparableUnits+=n;sum[kind+"Units"]+=n;sum.basis+=basis*n;sum[kind]+=(mark-basis)*n;
  },
  result(){
   const {comparableUnits,unvaluedUnits}=sum,partial=unvaluedUnits>0,has=!!comparableUnits||!partial,
         realized=sum.realizedUnits||!sum.realizedMissing?zero(sum.realized):null,
         unrealized=sum.unrealizedUnits||!sum.unrealizedMissing?zero(sum.unrealized):null,
         gain=has?zero(sum.realized+sum.unrealized):null,basis=has?sum.basis:null;
   return {gain,realized,unrealized,pct:has&&positive(basis)?gain/basis*100:null,basis,comparableUnits,unvaluedUnits,partial,
    realizedUnits:sum.realizedUnits,realizedMissing:sum.realizedMissing,unrealizedUnits:sum.unrealizedUnits,unrealizedMissing:sum.unrealizedMissing};
  }
 };
}

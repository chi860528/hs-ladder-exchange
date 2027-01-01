import {timestamp} from "../continuity-schema.mjs";
import {closeRef,validRef} from "./continuity.mjs";
import {createAccumulator} from "./valuation.mjs";

const acquisitionRef=lot=>validRef(lot.ref,lot.side)?lot.ref:null;
export function lifetimePolicy(){
 return {baseline:acquisitionRef,includes:()=>true,undatedKind:"unrealized"};
}

function periodRules(season,start,continuity){
 const startAt=start?.closeAt??null;
 return {
  baseline(lot){
   if(startAt!==null&&lot.at<=startAt){
    const ref=closeRef(start,lot.side);
    return continuity.isComparable(lot.ref,ref,lot.side)?ref:null;
   }
   if(startAt===null&&lot.ref?.season!==season)return null;
   return acquisitionRef(lot);
  },
  includes:op=>startAt!==null?op.at>startAt:op.ref?.season===season||op.source?.season===season
 };
}

export function statementPolicy(season,start,continuity){
 return {...periodRules(season,start,continuity),undatedKind:null};
}
export function currentPolicy(season,start,continuity){
 return {...periodRules(season,start,continuity),undatedKind:"unrealized"};
}

// Replay a single period. Pre-period operations still reconstruct inventory;
// only the policy decides which source legs contribute realized P/L.
export function evaluate(ops,{end,marks,continuity,policy}){
 const lots=new Map(),sum=createAccumulator();
 const value=(kind,lot,n,mark)=>{
  const ref=policy.baseline(lot);
  sum.add(kind,n,ref?.price,continuity.isComparable(ref,mark,lot.side)?mark.price:null);
 };
 for(const op of ops){
  if(!timestamp(op.at)){
   if(policy.undatedKind)sum.add(policy.undatedKind,op.units,null,null);
   continue;
  }
  if(op.at>end)break;
  if(op.kind==="switch"||op.kind==="close"){
   const count=Number.isSafeInteger(op.units)&&op.units>0?op.units:0;
   let consumed=0;
   const seen=new Set();
   for(const c of Array.isArray(op.consumed)?op.consumed:[]){
    if(!c||seen.has(c.lotId)||!Number.isSafeInteger(c.units)||c.units<=0)continue;
    seen.add(c.lotId);
    const lot=lots.get(c.lotId);
    if(!lot||lot.side!==op.from||lot.left<c.units||consumed+c.units>count)continue;
    // The consumed lot, not an aggregate sourceAverage, owns its acquisition ref.
    if(policy.includes(op))value("realized",lot,c.units,op.source);
    lot.left-=c.units;consumed+=c.units;
   }
   if(policy.includes(op)&&consumed<count)sum.add("realized",count-consumed,null,null);
  }
  if((op.side==="long"||op.side==="inverse")&&Number.isSafeInteger(op.units)&&op.units>0&&typeof op.id==="string"&&!lots.has(op.id)){
   lots.set(op.id,{side:op.side,ref:op.ref,left:op.units,at:op.at});
  }
 }
 for(const lot of lots.values())if(lot.left>0)value("unrealized",lot,lot.left,marks[lot.side]);
 return sum.result();
}

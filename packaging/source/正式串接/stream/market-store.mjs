// V34 desktop adapter for the recoverable market journal in PR #1.
import {createMarketTransaction,INVERSE,REGIONS} from "./market-transaction.mjs";
import {archiveDaily} from "./market-tape.mjs";

export function createMarketStore(dir,{fault,onFailure=()=>{}}={}){
 const transaction=createMarketTransaction(dir,{fault});
 // Never read, upgrade or back up a mixture of two snapshots.
 transaction.recover();
 let notified=false;
 function isHealthy(){
  if(transaction.isHealthy())return true;
  if(!notified){notified=true;onFailure()}
  return false;
 }
 function requireHealthy(){if(!isHealthy())transaction.requireHealthy()}
 function commit({ledger,productLedger,supportLedger,regions,projected,inverseState,quote}={}){
  requireHealthy();
  const images=[];
  for(const [value,type] of [[ledger,"multi"],[productLedger,"nagi2"],[supportLedger,"support"]]){
   if(value!==undefined)images.push({name:"twitch-"+value.broadcasterId+"-"+type+".json",text:JSON.stringify(value,null,2)});
  }
  if(projected?.changed){
   inverseState=projected.state;
   archiveDaily(inverseState);
  }
  if(inverseState!==undefined)images.push({name:INVERSE,text:JSON.stringify(inverseState)});
  if(regions!==undefined)images.push({name:REGIONS,text:JSON.stringify(regions)});
  try{transaction.commit(images)}catch(e){isHealthy();throw e}
  // The caller publishes only this successfully persisted frame.
  return {ledger,productLedger,supportLedger,regions,inverseState,quote:projected?projected.quote:quote};
 }
 return {commit,isHealthy,requireHealthy};
}

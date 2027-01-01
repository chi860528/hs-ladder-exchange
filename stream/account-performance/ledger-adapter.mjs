import {timestamp} from "../continuity-schema.mjs";
import {entryInstrument,entryUnits} from "../ledger-core.mjs";
const refAt=e=>[e.referenceAt,e.fulfilledAt,e.seenAt].find(timestamp)??null;

// Share extraction logic; reject other users before materializing an operation.
// Ordinal breaks ties: grants in entry order, then switches and closes in stored order.
function* operations(ledger,accept){
 let index=0;
 for(const [id,e] of Object.entries(ledger.events||{})){
  if(!e||!accept(e.uid)||e.state!=="granted"||!e.reference)continue;
  // Delayed fulfillment is recognized when its acquisition reference was applied.
  yield [e.uid,{kind:"grant",id,at:refAt(e),side:entryInstrument(e),units:entryUnits(e),ref:e.reference,index:index++}];
 }
 for(const sw of Array.isArray(ledger.switches)?ledger.switches:[]){
  if(!sw||!accept(sw.uid))continue;
  yield [sw.uid,{kind:"switch",id:sw.id,at:timestamp(sw.at)?sw.at:null,side:sw.to,units:sw.units,ref:sw.reference,source:sw.sourceQuote,from:sw.from,consumed:sw.consumed,index:index++}];
 }
 for(const cl of Array.isArray(ledger.closes)?ledger.closes:[]){
  if(!cl||!accept(cl.uid))continue;
  yield [cl.uid,{kind:"close",id:cl.id,at:cl.at,units:cl.units,source:cl.sourceQuote,from:cl.from,consumed:cl.consumed,index:index++}];
 }
}
const sortOperations=ops=>ops.sort((x,y)=>(x.at??Infinity)-(y.at??Infinity)||x.index-y.index);

export function extractAllOperations(ledger){
 const by=new Map();
 for(const [uid,op] of operations(ledger,uid=>typeof uid==="string")){
  if(!by.has(uid))by.set(uid,[]);
  by.get(uid).push(op);
 }
 for(const ops of by.values())sortOperations(ops);
 return by;
}

export function extractUserOperations(ledger,uid){
 if(typeof uid!=="string")return [];
 const ops=[];
 for(const [,op] of operations(ledger,id=>id===uid))ops.push(op);
 return sortOperations(ops);
}

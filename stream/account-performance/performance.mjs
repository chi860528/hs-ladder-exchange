import {quoteForInstrument} from "../ledger.mjs";
import {buildContinuity,closeRef} from "./continuity.mjs";
import {extractAllOperations,extractUserOperations} from "./ledger-adapter.mjs";
import {evaluate,lifetimePolicy,statementPolicy,currentPolicy} from "./evaluator.mjs";
const MAX_STATEMENTS=36;

function preparePerformance(q,now){
 const continuity=buildContinuity(q,now);
 const {season,closedCurrent,start}=continuity.getLiveContext();
 const liveMarks={long:quoteForInstrument(q,"long",now),inverse:quoteForInstrument(q,"inverse",now)};
 const marks=closedCurrent?{long:null,inverse:null}:liveMarks;
 const archived=continuity.getArchivedCloses(MAX_STATEMENTS);
 // Construct period definitions once per query; replay only the requested users.
 const lifetime={end:now,marks,continuity,policy:lifetimePolicy()};
 const statements=archived.map(c=>{
  const start=continuity.getPreviousClose(c.season);
  return {
   metadata:{season:c.season,nextSeason:c.nextSeason,closeAt:c.closeAt,openedAt:c.openedAt,observedAt:c.observedAt,startAt:start?.closeAt??null},
   evaluation:{end:c.closeAt,marks:{long:closeRef(c,"long"),inverse:closeRef(c,"inverse")},continuity,policy:statementPolicy(c.season,start,continuity)}
  };
 });
 const current=season===null?null:{
  metadata:{season,startAt:start?.closeAt??null,endAt:now,observedAt:closedCurrent?null:q?.observedAt??null},
  evaluation:{end:now,marks,continuity,policy:currentPolicy(season,start,continuity)}
 };
 const omittedStatements=Math.max(0,continuity.closeCount-archived.length);
 return ops=>({
  version:1,
  lifetime:evaluate(ops,lifetime),
  current:current?{...current.metadata,...evaluate(ops,current.evaluation)}:null,
  statements:statements.map(({metadata,evaluation})=>({...metadata,...evaluate(ops,evaluation)})),
  omittedStatements
 });
}

export function accountPerformances(ledger,q,now=Date.now()){
 const performance=preparePerformance(q,now);
 const out=new Map();
 for(const [uid,ops] of extractAllOperations(ledger))out.set(uid,performance(ops));
 return out;
}

export function accountPerformance(ledger,uid,q,now=Date.now()){
 const performance=preparePerformance(q,now);
 const ops=extractUserOperations(ledger,uid);
 return ops.length?performance(ops):null;
}

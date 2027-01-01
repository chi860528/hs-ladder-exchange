import {activitySummary,attribution} from "./market-tape.mjs";
import {chartSeries} from "./intraday.mjs";
import {freshQuote} from "./quote.mjs";
import {regionalStatus} from "./regions.mjs";

// Query-scoped only: a new query replays the current ledger, including events
// whose timestamps have just become eligible. No stale cache on mutable inputs.
export function marketReadModel({ledger,q,inverseState,regions},now=Date.now(),{includeBreadth=false}={}){
 const activity=activitySummary(ledger,now),fresh=freshQuote(q,now);
 return {activity,fresh,regions:regionalStatus(regions),attribution:fresh?attribution(q,inverseState.points):null,
  ...chartSeries(q,inverseState,activity,{includeBreadth})};
}

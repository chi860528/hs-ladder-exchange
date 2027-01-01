import {adminRows} from "./account-projection.mjs";
import {portfolioTotals} from "./valuation.mjs";
import {sentimentAccounts} from "./sentiment-model.mjs";
export {adminRows};
export function buildAdminViewModel(ledger,q,now=Date.now()){
 const rows=adminRows(ledger,q,now),sentiment=sentimentAccounts(ledger,now),allPositions=rows.flatMap(a=>a.positions);
 const summary={
  holders:rows.filter(a=>a.shares>0).length,
  granted:rows.reduce((n,a)=>n+a.shares,0),
  longShares:rows.reduce((n,a)=>n+a.longShares,0),
  inverseShares:rows.reduce((n,a)=>n+a.inverseShares,0),
  pendingShares:rows.reduce((n,a)=>n+a.pendingShares,0),
  total:portfolioTotals(allPositions),longTotal:portfolioTotals(allPositions.filter(p=>p.instrument==="long")),inverseTotal:portfolioTotals(allPositions.filter(p=>p.instrument==="inverse"))
 };
 return {summary,sentiment:{...sentiment,activeCount:[...sentiment.accounts.values()].filter(a=>a.active).length,totalCount:sentiment.accounts.size},rows,recentResets:(ledger.sentimentResets||[]).slice(-4).reverse()};
}

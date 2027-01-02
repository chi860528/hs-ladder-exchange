import {nagi2Accounts,freshNagi2} from "./nagi2-ledger.mjs";
import {portfolioTotals} from "./valuation.mjs";
import {digest,holderCode,holderKey,lookupHash,twitchLookup,twitchKey,seal} from "./holder-crypto.mjs";
import {holderRows} from "./account-projection.mjs";
import {freshQuote} from "./quote.mjs";

// Explicitly whitelist nested values as well as top-level fields. Never copy
// a private account, position or performance object into the publication DTO.
const scalar=v=>v===null||typeof v==="number"||typeof v==="boolean"?v:undefined;
const pick=(data,keys)=>Object.fromEntries(keys.map(k=>[k,scalar(data?.[k])]));
const portfolioKeys=["units","valuedUnits","unvaluedUnits","cost","marketValue","unrealized","pct"];
const performanceKeys=["gain","realized","unrealized","pct","basis","comparableUnits","unvaluedUnits","partial","realizedUnits","realizedMissing","unrealizedUnits","unrealizedMissing"];
const currentKeys=["season","startAt","endAt","observedAt"];
const statementKeys=["season","nextSeason","closeAt","openedAt","observedAt","startAt"];
function performancePayload(p){
 return {version:scalar(p.version),lifetime:pick(p.lifetime,performanceKeys),current:p.current?pick(p.current,[...currentKeys,...performanceKeys]):null,
  statements:(Array.isArray(p.statements)?p.statements:[]).map(s=>pick(s,[...statementKeys,...performanceKeys])),omittedStatements:scalar(p.omittedStatements)};
}
const instruments=["long","inverse","leveraged"];
const transactionStates=["granted","canceled","pending","awaiting_quote"];
const numberOrNull=n=>Number.isFinite(n)?n:null;
function transaction(e){
 return {
  instrument:instruments.includes(e.instrument)?e.instrument:"long",units:numberOrNull(e.units),
  state:transactionStates.includes(e.state)?e.state:null,
  redeemedAt:numberOrNull(e.redeemedEventAt),receivedAt:numberOrNull(e.seenAt),
  recognizedAt:e.state==="granted"?numberOrNull(e.referenceAt??e.fulfilledAt):null,
  price:numberOrNull(e.reference?.price),sourceAt:numberOrNull(e.reference?.observedAt)
 };
}
export function buildHolderPayload(account,q,now=Date.now()){
 const transactions=(Array.isArray(account.history)?account.history:[]).map(transaction)
  .sort((a,b)=>(b.redeemedAt??b.receivedAt??0)-(a.redeemedAt??a.receivedAt??0));
 return {version:1,transactions:transactions.slice(0,200),transactionCount:transactions.length,observedAt:scalar(q?.observedAt)??null,fresh:freshQuote(q,now),
  total:pick(account.portfolio,portfolioKeys),long:pick(account.longPortfolio,portfolioKeys),inverse:pick(account.inversePortfolio,portfolioKeys),
  ...(account.performance?{performance:performancePayload(account.performance)}:{}),
  ...(account.leveragedPortfolio?{
   leveraged:pick(account.leveragedPortfolio,portfolioKeys),combined:pick(account.combinedPortfolio,portfolioKeys),
   leveragedRealized:numberOrNull(account.leveragedRealized)??0,leveragedFresh:scalar(account.leveragedFresh),
   leveragedObservedAt:numberOrNull(account.leveragedObservedAt)
  }:{}),
  positions:account.positions.map(p=>({instrument:instruments.includes(p.instrument)?p.instrument:undefined,...pick(p,["season","shares","avg","cost","current","marketValue","change","pct"])}))};
}
export function encryptHolder(secret,account,q,now=Date.now(),publisherHash=null){
 const code=holderCode(secret,account.uid),payload=buildHolderPayload(account,q,now);
 const record={hash:lookupHash(code),...seal(payload,holderKey(code))};
 // Separate encrypted OAuth lookup; do not put the raw Twitch ID in the feed.
 if(publisherHash){const t=seal(payload,twitchKey(publisherHash,account.uid));record.twitchHash=twitchLookup(publisherHash,account.uid);record.twitchIv=t.iv;record.twitchData=t.data}
 return record;
}
export function holderFeed(secret,ledger,q,{publicKey="",clientId="",now=Date.now(),productLedger=null,productMark=null,readModel}={}){
 const auth=/^[A-Za-z0-9]{16,100}$/.test(clientId)&&/^[A-Za-z0-9_-]{43}$/.test(publicKey),publisherHash=auth?digest(publicKey).toString("hex"):null;
 const rows=holderRows(ledger,q,now,readModel),by=new Map(rows.map(a=>[a.uid,a]));
 if(productLedger)for(const b of nagi2Accounts(productLedger,productMark,now)){
  if(!b.units&&!b.closeHistory?.length)continue;
  const empty=portfolioTotals([]);
  const a=by.get(b.uid)??{uid:b.uid,shares:0,portfolio:empty,longPortfolio:empty,inversePortfolio:empty,positions:[],history:[]};
  const positions=[...a.positions,b.position];
  by.set(b.uid,{
   ...a,shares:a.shares+b.units,positions,
   history:[...a.history,...b.history.map(e=>({...e,instrument:"leveraged"}))],
   leveragedPortfolio:b.portfolio,leveragedRealized:b.realizedPoints??0,
   leveragedCloseHistory:b.closeHistory??[],combinedPortfolio:portfolioTotals(positions),
   leveragedFresh:freshNagi2(productMark,now),leveragedObservedAt:productMark?.observedAt??null
  });
 }
 const records=[...by.values()]
  .filter(a=>a.shares>0||a.history.some(e=>e.state==="granted")||a.leveragedCloseHistory?.length)
  .map(a=>encryptHolder(secret,a,q,now,publisherHash));
 return {version:1,clientId:auth?clientId:null,records};
}

import {createHmac,createHash,createCipheriv,randomBytes} from "node:crypto";
import {adminRows} from "./twitch-admin.mjs";
import {freshQuote} from "./ledger.mjs";
import {nagi2Accounts,freshNagi2} from "./nagi2-ledger.mjs";
import {portfolioTotals} from "./valuation.mjs";
const digest=s=>createHash("sha256").update(s).digest();
const hmac=(key,s)=>createHmac("sha256",key).update(s).digest();
export const holderCode=(secret,uid)=>"NAGI-"+hmac(secret,String(uid)).subarray(0,16).toString("base64url");
export const lookupHash=code=>digest("lookup:"+code).toString("hex");
export const twitchLookup=(publisherHash,uid)=>hmac(publisherHash,"twitch-lookup:"+uid).toString("hex");
export const twitchKey=(publisherHash,uid)=>hmac(publisherHash,"twitch-encryption:"+uid);
function seal(payload,key){const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key,iv);const encrypted=Buffer.concat([cipher.update(JSON.stringify(payload),"utf8"),cipher.final(),cipher.getAuthTag()]);return {iv:iv.toString("base64url"),data:encrypted.toString("base64url")}}
export function encryptHolder(secret,account,q,now=Date.now(),publisherHash=null){
 const code=holderCode(secret,account.uid),key=digest("encryption:"+code);
 const portfolio=({units,valuedUnits,unvaluedUnits,cost,marketValue,unrealized,pct})=>({units,valuedUnits,unvaluedUnits,cost,marketValue,unrealized,pct});
 const history=Array.isArray(account.history)?account.history:[];
 const tx=history.map(e=>({instrument:e.instrument==="leveraged"?"leveraged":e.instrument==="inverse"?"inverse":"long",units:e.units,state:e.state,redeemedAt:Number.isFinite(e.redeemedEventAt)?e.redeemedEventAt:null,receivedAt:Number.isFinite(e.seenAt)?e.seenAt:null,recognizedAt:e.state==="granted"?(e.referenceAt??e.fulfilledAt??null):null,price:e.reference?.price??null,sourceAt:e.reference?.observedAt??null})).sort((a,b)=>(b.redeemedAt??b.receivedAt??0)-(a.redeemedAt??a.receivedAt??0));
 const payload={version:1,transactions:tx.slice(0,200),transactionCount:tx.length,observedAt:q?.observedAt??null,fresh:freshQuote(q,now),total:portfolio(account.portfolio),long:portfolio(account.longPortfolio),inverse:portfolio(account.inversePortfolio),...(account.performance?{performance:account.performance}:{}),...(account.leveragedPortfolio?{leveraged:portfolio(account.leveragedPortfolio),combined:portfolio(account.combinedPortfolio),leveragedRealized:account.leveragedRealized??0,leveragedFresh:account.leveragedFresh,leveragedObservedAt:account.leveragedObservedAt}:{}),positions:account.positions.map(({instrument,season,shares,avg,cost,current,marketValue,change,pct})=>({instrument,season,shares,avg,cost,current,marketValue,change,pct}))};
 const record={hash:lookupHash(code),...seal(payload,key)};
 // Separate encrypted OAuth lookup. Only the server can derive this key after
 // validation of the viewer's own Twitch token; no raw Twitch ID stored in D1.
 if(publisherHash){const t=seal(payload,twitchKey(publisherHash,account.uid));record.twitchHash=twitchLookup(publisherHash,account.uid);record.twitchIv=t.iv;record.twitchData=t.data}
 return record;
}
export function holderFeed(secret,ledger,q,{publicKey="",clientId="",now=Date.now(),productLedger=null,productMark=null}={}){
 const auth=/^[A-Za-z0-9]{16,100}$/.test(clientId)&&/^[A-Za-z0-9_-]{43}$/.test(publicKey),publisherHash=auth?digest(publicKey).toString("hex"):null;
 const rows=adminRows(ledger,q,now),by=new Map(rows.map(a=>[a.uid,a]));
 if(productLedger){for(const b of nagi2Accounts(productLedger,productMark,now)){
  if(!b.units&&!b.closeHistory?.length)continue;let a=by.get(b.uid);if(!a){const empty=portfolioTotals([]);a={uid:b.uid,alias:b.alias,shares:0,portfolio:empty,longPortfolio:empty,inversePortfolio:empty,positions:[],history:[]};by.set(b.uid,a)}
  const positions=[...a.positions,b.position];by.set(b.uid,{...a,shares:a.shares+b.units,positions,history:[...(a.history??[]),...b.history.map(e=>({...e,instrument:"leveraged"}))],leveragedPortfolio:b.portfolio,leveragedRealized:b.realizedPoints??0,leveragedCloseHistory:b.closeHistory??[],combinedPortfolio:portfolioTotals(positions),leveragedFresh:freshNagi2(productMark,now),leveragedObservedAt:productMark?.observedAt??null});
 }}
 return {version:1,clientId:auth?clientId:null,records:[...by.values()].filter(a=>a.shares>0||a.history?.some(e=>e.state==="granted")||a.leveragedCloseHistory?.length).map(a=>encryptHolder(secret,a,q,now,publisherHash))};
}

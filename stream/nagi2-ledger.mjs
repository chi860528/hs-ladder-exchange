import {validateRecognitionReceipts} from "./recognition-receipts.mjs";
// Isolated, non-redeemable simulated spectator holdings. No currency or point payout.
import {portfolioTotals} from './valuation.mjs';
const SERIES='NAGI2-IPO-2027',IPO=54.08,MAX_AGE=8*60000,positive=n=>Number.isFinite(n)&&n>0;
const uidOk=x=>typeof x==='string'&&/^\d+$/.test(x);
const rewardOk=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/i.test(x);
const eventOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,90}$/.test(x);
const tier=n=>[10,50,100,1000].includes(n);
export const newNagi2Ledger=broadcasterId=>({version:1,product:'NAGI2',broadcasterId,rewardUnits:{},events:{}});
export function validateNagi2Ledger(l){
 if(l?.version!==1||l.product!=='NAGI2'||!uidOk(l.broadcasterId)||!l.events||Array.isArray(l.events)||!l.rewardUnits||Array.isArray(l.rewardUnits))throw Error('正2名冊格式不符');
 for(const [id,n] of Object.entries(l.rewardUnits))if(!rewardOk(id)||!tier(n))throw Error('正2獎勵設定不符');
 for(const [key,e] of Object.entries(l.events)){
  if(!key.startsWith('r:')||!eventOk(key.slice(2))||!uidOk(e.uid)||!rewardOk(e.rewardId)||l.rewardUnits[e.rewardId]!==e.units||!['pending','awaiting_quote','granted','canceled'].includes(e.state)||!Number.isFinite(e.seenAt))throw Error('正2兌換紀錄不符');
  if(e.state==='granted'&&(!positive(e.reference?.price)||e.reference.seriesId!==SERIES||!Number.isFinite(e.referenceAt)||!Number.isFinite(e.reference.observedAt)))throw Error('正2買點資料不符');
 }
 nagi2ActiveLots(l);validateRecognitionReceipts(l,{product:true});return l;
}
export function bindNagi2Rewards(old,units){
 const l=structuredClone(validateNagi2Ledger(old));
 for(const [id,n] of Object.entries(units)){if(!rewardOk(id)||!tier(n)||Object.hasOwn(l.rewardUnits,id)&&l.rewardUnits[id]!==n)throw Error('正2舊獎勵對應不可重算');l.rewardUnits[id]=n}
 return validateNagi2Ledger(l);
}
export function nagi2Mark(summary,now=Date.now()){
 const x=summary?.linked,l=x?.listing;
 if(summary?.collector!=='recent'||x?.phase!=='listed'||l?.seriesId!==SERIES||l.initialPrice!==IPO||l.shareExposure!==2||l.indexExposure!==0||!Number.isSafeInteger(l.season)||!Number.isFinite(l.at)||summary.asOf<l.at||now-summary.asOf>MAX_AGE||summary.asOf>now+120000||!positive(x.price)||!['active','partial'].includes(x.status)||!Number.isFinite(x.at)||now-x.at>MAX_AGE||x.at>now+120000)return null;
 return {product:'NAGI2',seriesId:SERIES,ipoPrice:IPO,price:x.price,season:l.season,observedAt:x.at,asOf:summary.asOf,listingAt:l.at,pct:x.pct};
}
export const freshNagi2=(m,now=Date.now())=>!!(m?.product==='NAGI2'&&m.seriesId===SERIES&&m.ipoPrice===IPO&&positive(m.price)&&now-m.observedAt<=MAX_AGE&&now-m.observedAt>=-120000&&now-m.asOf<=MAX_AGE&&m.asOf>=m.listingAt);
const ref=m=>({seriesId:m.seriesId,season:m.season,price:m.price,observedAt:m.observedAt});
export function recordNagi2(old,{data,allowed,mark,now=Date.now(),legacyAliases=new Map()}={}){
 validateNagi2Ledger(old);
 const id=data?.redemptionId,uid=data?.user?.id,rid=data?.reward?.id,n=allowed?.[rid],status=String(data?.status||'').toUpperCase();
 if(data?.isTest||data?.isFromSharedChatGuest||data?.broadcaster?.id!==old.broadcasterId||!uidOk(uid)||!rewardOk(rid)||!eventOk(id)||!tier(n)||old.rewardUnits[rid]!==n||!['UNFULFILLED','FULFILLED','CANCELED'].includes(status))return {ledger:old,result:'ignored'};
 const key='r:'+id,prior=old.events[key];
 if(prior&&(prior.uid!==uid||prior.units!==n||prior.rewardId!==rid))return {ledger:old,result:'conflict'};
 if(['granted','canceled'].includes(prior?.state)||prior?.state==='awaiting_quote'&&status==='FULFILLED')return {ledger:old,result:'duplicate'};
 if(prior?.state==='awaiting_quote'&&status==='UNFULFILLED')return {ledger:old,result:'duplicate'};
 const alias=prior?.alias??legacyAliases.get(uid)??Object.values(old.events).find(e=>e.uid===uid)?.alias??('正2股東 '+String(new Set(Object.values(old.events).map(e=>e.uid)).size+1).padStart(3,'0'));
 const e={...(prior||{uid,rewardId:rid,units:n,seenAt:now,alias}),state:'pending',reference:null};
 if(Number.isFinite(data.redeemedEventAt)&&data.redeemedEventAt<=now+2000&&!Number.isFinite(e.redeemedEventAt))e.redeemedEventAt=Math.min(now,data.redeemedEventAt);
 if(status==='CANCELED')e.state='canceled';
 if(status==='FULFILLED'){e.fulfilledAt=now;if(Number.isFinite(data.fulfilledEventAt)&&data.fulfilledEventAt<=now+2000)e.fulfilledEventAt=Math.min(now,data.fulfilledEventAt);e.state='awaiting_quote';if(freshNagi2(mark,now)){e.state='granted';e.reference=ref(mark);e.referenceAt=now}}
 const ledger={...old,events:{...old.events,[key]:e}};validateNagi2Ledger(ledger);return {ledger,result:e.state};
}
export function settleNagi2(old,mark,now=Date.now()){
 if(!freshNagi2(mark,now))return {ledger:old,count:0};
 const entries={...old.events};let count=0;
 for(const [id,e] of Object.entries(entries))if(e.state==='awaiting_quote'){entries[id]={...e,state:'granted',reference:ref(mark),referenceAt:now};count++}
 return {ledger:count?validateNagi2Ledger({...old,events:entries}):old,count};
}
// Append-only retirement of existing isolated leveraged recognition lots. No points returned.
export function nagi2ActiveLots(l){
 const lots=new Map(Object.entries(l?.events??{}).filter(([,e])=>e.state==="granted"&&e.reference?.seriesId===SERIES).map(([id,e])=>[id,{...e,lotId:id,units:e.units}]));
 if(l?.closes!==undefined&&!Array.isArray(l.closes))throw Error("正2平倉名冊格式異常");
 const ids=new Set();
 for(const c of l?.closes??[]){
  if(!/^c:[A-Za-z0-9_-]{16,90}$/.test(c?.id||"")||ids.has(c.id)||!uidOk(c.uid)||!Number.isSafeInteger(c.units)||c.units<=0||c.sourceQuote?.seriesId!==SERIES||!positive(c.sourceQuote.price)||!Number.isFinite(c.at)||!Array.isArray(c.consumed))throw Error("正2平倉紀錄不符");
  ids.add(c.id);let total=0,cost=0;const seen=new Set();
  for(const x of c.consumed){const lot=lots.get(x.lotId);if(!lot||lot.uid!==c.uid||seen.has(x.lotId)||!Number.isSafeInteger(x.units)||x.units<=0||lot.units<x.units)throw Error("正2平倉持股不足");seen.add(x.lotId);if(!x.reference||x.reference.price!==lot.reference.price||x.reference.seriesId!==SERIES||lot.referenceAt>c.at)throw Error("正2平倉買點不符");cost+=x.units*lot.reference.price;lot.units-=x.units;total+=x.units}
  if(total!==c.units||!Number.isFinite(c.realizedPoints)||Math.abs(c.realizedPoints-(c.sourceQuote.price*total-cost))>1e-7*Math.max(1,cost))throw Error("正2平倉數量不符");
 }
 return [...lots.values()].filter(l=>l.units>0);
}
export function planNagi2Close(l,{id,uid,quantity,mark,now=Date.now()}){
 validateNagi2Ledger(l);
 if(!/^c:[A-Za-z0-9_-]{16,90}$/.test(id||"")||!uidOk(uid)||!Number.isSafeInteger(quantity)||quantity<=0||!freshNagi2(mark,now))throw Error("正2平倉資料或行情無效");
 const old=(l.closes||[]).find(c=>c.id===id);if(old){if(old.uid!==uid||old.units!==quantity)throw Error("正2平倉識別碼衝突");return null}
 const lots=nagi2ActiveLots(l).filter(x=>x.uid===uid).sort((a,b)=>a.referenceAt-b.referenceAt||a.lotId.localeCompare(b.lotId));
 if(lots.reduce((n,e)=>n+e.units,0)<quantity)throw Error("正2持股不足");
 let left=quantity,cost=0;const consumed=[];
 for(const e of lots){if(!left)break;const n=Math.min(left,e.units);left-=n;cost+=n*e.reference.price;consumed.push({lotId:e.lotId,units:n,reference:e.reference});}
 return {id,uid,from:"leveraged",units:quantity,sourceQuote:ref(mark),at:now,consumed,sourceAverage:cost/quantity,sourcePct:(mark.price/(cost/quantity)-1)*100,realizedPoints:mark.price*quantity-cost};
}
export function nagi2Accounts(ledger,mark,now=Date.now()){
 const accounts=new Map(),fresh=freshNagi2(mark,now);
 for(const e of Object.values(ledger?.events??{})){
  const a=accounts.get(e.uid)||{uid:e.uid,alias:e.alias,units:0,cost:0,pending:0,history:[]};
  if(['pending','awaiting_quote'].includes(e.state))a.pending+=e.units;
  a.history.push(e);accounts.set(e.uid,a);
 }
 for(const e of nagi2ActiveLots(ledger)){const a=accounts.get(e.uid);a.units+=e.units;a.cost+=e.units*e.reference.price}
 for(const c of ledger?.closes||[]){const a=accounts.get(c.uid);if(a){(a.closeHistory??=[]).push(c);a.realizedPoints=(a.realizedPoints??0)+c.realizedPoints}}
 return [...accounts.values()].map(a=>{const avg=a.units?a.cost/a.units:null,value=fresh&&a.units?mark.price*a.units:null,p={instrument:'leveraged',season:mark?.season??a.history.find(e=>e.reference)?.reference?.season??null,shares:a.units,units:a.units,cost:a.cost,avg,current:fresh?mark.price:null,marketValue:value,change:a.units&&value!==null?value-a.cost:null,pct:a.cost>0&&value!==null?(value/a.cost-1)*100:null};return {...a,position:p,portfolio:portfolioTotals(a.units?[p]:[])}});
}
export function nagi2Stats(ledger,mark,now=Date.now()){
 const accounts=nagi2Accounts(ledger,mark,now),day=Math.floor((now+28800000)/86400000)*86400000-28800000,events=Object.values(ledger?.events??{}).filter(e=>e.state==='granted'&&e.referenceAt>=day&&e.referenceAt<=now);
 return {holders:accounts.filter(a=>a.units>0).length,units:accounts.reduce((sum,a)=>sum+a.units,0),volume:events.reduce((sum,e)=>sum+e.units,0),events:events.length,fresh:freshNagi2(mark,now)};
}

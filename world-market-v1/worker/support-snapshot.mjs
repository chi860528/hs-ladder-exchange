// Stateless decoder shared by HTTP ingestion and storage reads.
import {supportCutoff} from './season.mjs';
import {supportSymbols as tickers,supportTTL,supportSkew,supportEffect} from './support-contract.mjs';
const legacyZero=new Set(['NAGIL','NAGIR']);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
export function sanitizeSupport(s,now=Date.now(),maxAge=86400000){
 if(!s||typeof s.enabled!=='boolean'||typeof s.listening!=='boolean'||!nonnegative(s.at)||s.at>now+supportSkew||now-s.at>maxAge||!Array.isArray(s.configured)||s.configured.some(k=>!tickers.includes(k))||new Set(s.configured).size!==s.configured.length)throw Error('invalid popularity');
 const monitored=s.monitoring??(s.listening?s.configured:[]);
 if(!Array.isArray(monitored)||monitored.some(k=>!s.configured.includes(k))||new Set(monitored).size!==monitored.length)throw Error('invalid monitored symbols');
 const symbols={};
 for(const k of tickers){const v=s.symbols?.[k];if(!v||![v.up,v.down,v.accounts].every(nonnegative)||v.accounts!==v.up+v.down||![v.weightedUp,v.weightedDown,v.pressure,v.adjustment].every(finite)||v.weightedUp<0||v.weightedDown<0||v.weightedUp>v.up+1e-9||v.weightedDown>v.down+1e-9)throw Error('invalid popularity row');
  const {pressure,adjustment:priceAdjustment}=supportEffect(v.weightedUp,v.weightedDown);
  // V33.10 broadcasters send and verify a zero for both derivatives. Keep
  // that echo, but only recomputed, authenticated weights drive pricing.
  const adjustment=legacyZero.has(k)&&v.adjustment===0?0:priceAdjustment;
  if(Math.abs(v.pressure-pressure)>1e-8||Math.abs(v.adjustment-adjustment)>1e-8)throw Error('invalid contribution');
  if(v.expiresAt!=null&&(!v.accounts||!Number.isSafeInteger(v.expiresAt)||v.expiresAt<=s.at||v.expiresAt>supportCutoff(s.at)))throw Error('invalid popularity expiry');
  symbols[k]={...(v.expiresAt!=null?{expiresAt:v.expiresAt}:{}),up:v.up,down:v.down,accounts:v.accounts,weightedUp:v.weightedUp,weightedDown:v.weightedDown,pressure,adjustment,priceAdjustment};
 }
 const out={enabled:s.enabled,listening:s.listening,at:s.at,monitoring:[...monitored],configured:s.configured.filter(k=>tickers.includes(k)),symbols};
 if(s.audit!=null){
  const a=s.audit,valid=t=>Number.isSafeInteger(t)&&t>0&&t<=s.at,recent=t=>valid(t)&&s.at-t<=supportTTL;
  const live=valid(a.connectedAt)&&recent(a.signalAt)&&a.connectedAt<=a.signalAt;
  if((a.checkedAt!==null&&!recent(a.checkedAt))||(!live&&(a.connectedAt!==null||a.signalAt!==null)))throw Error('invalid audit clock');
  const subset=(keys,allowed)=>{
   if(!Array.isArray(keys)||keys.length>tickers.length||new Set(keys).size!==keys.length||keys.some(k=>!allowed.includes(k)))throw Error('invalid audit symbols');
   return tickers.filter(k=>keys.includes(k));
  };
  const paired=subset(a.paired,a.checkedAt?s.configured:[]),redeemable=subset(a.redeemable,paired);
  const add=subset(a.add,live?s.configured:[]),update=subset(a.update,live?s.configured:[]);
  if(monitored.some(k=>!paired.includes(k)||!add.includes(k)||!update.includes(k))||s.listening!==!!monitored.length||!s.enabled)throw Error('unconfirmed monitoring');
  const counted={};
  for(const k of tickers){
   const count=a.counted?.[k];
   if(!nonnegative(count)||(count>0&&!add.includes(k)))throw Error('invalid session counts');
   counted[k]=count;
  }
  out.audit={checkedAt:a.checkedAt,connectedAt:a.connectedAt,signalAt:a.signalAt,paired,redeemable,add,update,counted};
 }
 return out;
}

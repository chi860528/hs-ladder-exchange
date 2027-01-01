import {activeLots} from "./lots.mjs";
import {price} from "./quote.mjs";
import {DAY_MS as DAY,TAIPEI_OFFSET_MS as TW,localDay} from "./time.mjs";
export function weekStart(now=Date.now()){const day=localDay(now),dow=(day+3)%7;return (day-dow)*DAY-TW}
export function sentimentEpoch(ledger,now=Date.now()){
 const week=weekStart(now),latest=(ledger.sentimentResets||[]).filter(r=>r.at>=week&&r.at<=now).at(-1);
 return {id:"week:"+week+(latest?"|"+latest.id:""),at:latest?.at??week,kind:latest?.kind??"weekly",nextAt:week+7*DAY};
}
export function activatedAccounts(ledger,now=Date.now(),id=sentimentEpoch(ledger,now).id){
 const result=new Set();
 for(const e of Object.values(ledger.events||{}))if(e.state==="granted"&&e.sentimentEpoch===id)result.add(e.uid);
 for(const s of ledger.switches||[])if(s.sentimentEpoch===id)result.add(s.uid);
 for(const c of ledger.sentimentConfirmations||[])if(c.epoch===id)result.add(c.uid);
 return result;
}
export function sentimentAccounts(ledger,now=Date.now()){
 const epoch=sentimentEpoch(ledger,now),activated=activatedAccounts(ledger,now,epoch.id),accounts=new Map();
 for(const e of activeLots(ledger)){
  const a=accounts.get(e.uid)||{uid:e.uid,long:0,inverse:0,weightedLong:0,weightedInverse:0};const side=e.instrument;
  a[side]+=e.units;
  // Only this epoch's recent switched lots carry the 50% weight. Earlier positions have no lingering switch penalty.
  const factor=e.source==="switch"&&e.sentimentEpoch===epoch.id?0.5:1;
  a[side==="long"?"weightedLong":"weightedInverse"]+=e.units*factor;accounts.set(e.uid,a);
 }
 for(const a of accounts.values()){const total=a.long+a.inverse;a.active=activated.has(a.uid);a.longRatio=a.long/total;a.inverseRatio=a.inverse/total;a.longVote=a.active?a.weightedLong/total:0;a.inverseVote=a.active?a.weightedInverse/total:0;a.net=a.longVote-a.inverseVote}
 return {epoch,accounts};
}
export function marketQuoteV10(ledger,q,now=Date.now()){
 const {epoch,accounts}=sentimentAccounts(ledger,now);let long=0,inverse=0,n=0;
 for(const a of accounts.values())if(a.active){long+=a.longVote;inverse+=a.inverseVote;n++}
 const net=long-inverse,ratio=n?net/n:0,adjustment=0.05*net/(n+4),fundamental=q.fundamentalPrice??price(q.rank);
 return {model:"v10",fundamental,price:fundamental*(1+adjustment),crowd:{long,inverse,net,ratio,adjustment,accounts:n,totalAccounts:accounts.size,neutral:Math.max(0,n-long-inverse),epochId:epoch.id,epochAt:epoch.at,epochKind:epoch.kind,nextResetAt:epoch.nextAt,switchWeight:0.5}};
}
const okId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{16,90}$/.test(x);
export function appendReset(ledger,{id,reason,at=Date.now(),kind="manual"}){
 if(!okId(id)||!["manual","initial"].includes(kind)||typeof reason!=="string"||reason.trim().length===0||reason.length>100||!Number.isFinite(at))throw Error("請輸入重置原因，並重新確認。");
 const old=(ledger.sentimentResets||[]).find(r=>r.id===id);
 if(old){if(old.reason!==reason.trim()||old.kind!==kind)throw Error("重置識別碼衝突");return false}
 (ledger.sentimentResets??=[]).push({id,kind,reason:reason.trim(),at});return true;
}
export function confirmStance(ledger,{id,uid,now=Date.now()}){
 if(!okId(id)||typeof uid!=="string"||!/^\d+$/.test(uid))throw Error("股東或操作識別碼不正確。");
 const old=(ledger.sentimentConfirmations||[]).find(c=>c.id===id);
 if(old){if(old.uid!==uid)throw Error("確認識別碼衝突");return false}
 if(!activeLots(ledger).some(e=>e.uid===uid))throw Error("這位股東沒有有效持股。");
 if(activatedAccounts(ledger,now).has(uid))return false;
 (ledger.sentimentConfirmations??=[]).push({id,uid,epoch:sentimentEpoch(ledger,now).id,at:now});return true;
}
export function validateSentiment(ledger){
 for(const [key,check] of [["sentimentResets",x=>["manual","initial"].includes(x.kind)&&typeof x.reason==="string"&&x.reason.length>0&&x.reason.length<=100],["sentimentConfirmations",x=>/^\d+$/.test(x.uid||"")&&typeof x.epoch==="string"&&x.epoch.length<150]]){
  const arr=ledger[key];if(arr===undefined)continue;
  if(!Array.isArray(arr))throw Error("人氣週期紀錄異常，停止覆寫。");
  const ids=new Set();for(const x of arr){if(!x||!okId(x.id)||ids.has(x.id)||!Number.isFinite(x.at)||!check(x))throw Error("人氣週期紀錄異常，停止覆寫。");ids.add(x.id)}
 }
}

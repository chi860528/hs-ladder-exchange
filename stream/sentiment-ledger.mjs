import {activeLots} from "./lots.mjs";
import {DAY_MS as DAY,taipeiWeekStart as weekStart} from "./time.mjs";
export function sentimentEpoch(ledger,now=Date.now()){
 const week=weekStart(now),latest=(ledger.sentimentResets||[]).filter(r=>r.at>=week&&r.at<=now).at(-1);
 return {id:"week:"+week+(latest?"|"+latest.id:""),at:latest?.at??week,kind:latest?.kind??"weekly",nextAt:week+7*DAY};
}
export function activatedAccountIds(ledger,now=Date.now(),id=sentimentEpoch(ledger,now).id){
 const result=new Set();
 for(const e of Object.values(ledger.events||{}))if(e.state==="granted"&&e.sentimentEpoch===id)result.add(e.uid);
 for(const s of ledger.switches||[])if(s.sentimentEpoch===id)result.add(s.uid);
 for(const c of ledger.sentimentConfirmations||[])if(c.epoch===id)result.add(c.uid);
 return result;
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
 const epoch=sentimentEpoch(ledger,now);
 if(activatedAccountIds(ledger,now,epoch.id).has(uid))return false;
 (ledger.sentimentConfirmations??=[]).push({id,uid,epoch:epoch.id,at:now});return true;
}
export function validateSentiment(ledger){
 for(const [key,check] of [["sentimentResets",x=>["manual","initial"].includes(x.kind)&&typeof x.reason==="string"&&x.reason.length>0&&x.reason.length<=100],["sentimentConfirmations",x=>/^\d+$/.test(x.uid||"")&&typeof x.epoch==="string"&&x.epoch.length<150]]){
  const arr=ledger[key];if(arr===undefined)continue;
  if(!Array.isArray(arr))throw Error("人氣週期紀錄異常，停止覆寫。");
  const ids=new Set();for(const x of arr){if(!x||!okId(x.id)||ids.has(x.id)||!Number.isFinite(x.at)||!check(x))throw Error("人氣週期紀錄異常，停止覆寫。");ids.add(x.id)}
 }
}

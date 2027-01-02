// Read-only Twitch gap audit. Acknowledging an interval is not proof that
// redemptions were recovered. No remote mutation, UID or reward payload here.
import {randomBytes} from "node:crypto";
export const newGapLog=()=>({version:1,lastCheckpointAt:null,gaps:[],reviews:[]});
export function validateGapLog(l){
 if(l?.version!==1||!(l.lastCheckpointAt===null||Number.isSafeInteger(l.lastCheckpointAt))||!Array.isArray(l.gaps)||!Array.isArray(l.reviews))throw Error("斷線稽核資料不符");
 const ids=new Set(),reviewed=new Set();for(const g of l.gaps){if(!/^[a-f0-9]{32}$/.test(g?.id||"")||ids.has(g.id)||!Number.isSafeInteger(g.at)||!(g.since===null||Number.isSafeInteger(g.since)&&g.since<=g.at)||g.resumedAt!=null&&(!Number.isSafeInteger(g.resumedAt)||g.resumedAt<g.at)||typeof g.reason!=="string"||!g.reason.trim()||g.reason.length>140)throw Error("斷線稽核紀錄異常");ids.add(g.id)}
 for(const r of l.reviews){if(!ids.has(r.id)||reviewed.has(r.id)||!Number.isSafeInteger(r.at)||typeof r.note!=="string"||!r.note.trim()||r.note.length>180)throw Error("斷線人工核對紀錄異常");reviewed.add(r.id)}
 return l;
}
export function appendGap(old,reason,at=Date.now(),since=old.lastCheckpointAt){
 const r=String(reason).trim().slice(0,140);if(!r)throw Error("缺少原因");
 return validateGapLog({...old,lastCheckpointAt:at,gaps:[...old.gaps,{id:randomBytes(16).toString("hex"),at,resumedAt:null,since:Number.isSafeInteger(since)&&since<=at?since:null,reason:r}]});
}
// Only a fully subscribed session closes a gap. Earlier archives lack
// resumedAt and remain unmodified. Do not infer their recovery times.
export function checkpointGap(old,at=Date.now()){
 const gaps=old.gaps.map(g=>g.resumedAt===null&&at>=g.at?{...g,resumedAt:at}:g);
 return validateGapLog({...old,gaps,lastCheckpointAt:at});
}
export function reviewGap(old,id,note,at=Date.now()){
 if(!old.gaps.some(g=>g.id===id)||old.reviews.some(r=>r.id===id)||typeof note!=="string"||!note.trim()||note.length>180)throw Error("稽核識別碼或說明異常");
 return validateGapLog({...old,reviews:[...old.reviews,{id,at,note:note.trim()}]});
}

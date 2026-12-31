// A receipt lives in the same atomic file as the exact append-only operation it acknowledges.
export function validateRecognitionReceipts(ledger,{product=false}={}){
 const rows=ledger.recognitionReceipts;
 if(rows===undefined)return;
 if(!Array.isArray(rows))throw Error("認股申請收據異常");
 const ids=new Set();
 for(const r of rows){
  if(!r||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(r.id||"")||ids.has(r.id)||!/^[a-f0-9]{64}$/.test(r.account||"")||!["reduce","close","swap"].includes(r.action)||!Number.isSafeInteger(r.quantity)||r.quantity<=0||!Number.isFinite(r.at))throw Error("認股申請收據不符");
  ids.add(r.id);
  const side=({NAGI:"long",NAGIR:"inverse",NAGIL:"leveraged"})[r.symbol],prefix=r.action==="swap"?"s:":"c:";
  const op=(r.action==="swap"?ledger.switches:ledger.closes)?.find(x=>x.id===r.operationId);
  if(!side||product!==(side==="leveraged")||product&&r.action==="swap"||r.operationId!==prefix+r.id||!op||op.from!==side||op.units!==r.quantity||op.at!==r.at)throw Error("認股申請收據與原操作不符");
 }
}

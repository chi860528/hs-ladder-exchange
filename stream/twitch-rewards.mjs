// Only the named rewards and explicit shares are accepted from the user's request.
const tierMap=new Map([["認購皓賢股(10股)",10],["認購皓賢股(100股)",100],["認購皓賢股(1張)",1000]]);
export const sharesForTitle=title=>tierMap.get(String(title||"").normalize("NFKC").replace(/\s/g,""))||0;
export function selectedRewardUnits(rewards,ids){
 if(!ids.length||new Set(ids).size!==ids.length||ids.length>3)throw Error("請選擇 1 至 3 種皓賢專用獎勵");
 const result={};
 for(const id of ids){
  const r=rewards.find(r=>r.id===id&&r.is_enabled);
  const units=sharesForTitle(r?.title);
  if(!r||!/^[0-9a-f-]{36}$/i.test(id)||!units)throw Error("請選擇已啟用的皓賢專用獎勵");
  if(Object.values(result).includes(units))throw Error("同一股數有多個獎勵，請只選其中一個");
  result[id]=units;
 }
 return result;
}
export function mergeLegacy(target,legacy,rewardId,units){
 if(legacy.version!==1||legacy.rewardId!==rewardId||legacy.broadcasterId!==target.broadcasterId||!legacy.events||typeof legacy.events!=="object"||Array.isArray(legacy.events))throw Error("舊版資料不符，請備份後檢查");
 for(const [key,e] of Object.entries(legacy.events)){
  if(!/^r:[A-Za-z0-9_-]{1,90}$/.test(key)||!e||!/^\d+$/.test(e.uid||"")||(e.rewardId&&e.rewardId!==rewardId)||!["pending","granted","canceled","awaiting_quote"].includes(e.state))throw Error("舊版資料異常，停止移轉");
  const existing=target.events[key];if(existing){if(existing.uid!==e.uid||existing.rewardId!==rewardId||existing.units!==units)throw Error("舊版兌換 ID 衝突");continue;}
  const list=Object.values(target.events),same=list.find(v=>v.uid===e.uid);let alias=same?.alias;
  if(!alias){let i=1,used=new Set(list.map(v=>v.alias));do{alias="股東 "+String(i++).padStart(3,"0")}while(used.has(alias))}
  target.events[key]={...e,rewardId,units,alias};
 }
}

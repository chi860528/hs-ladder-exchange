// Only the named rewards and explicit shares are accepted from the user's request.
const tiers=new Map();
for(const [suffix,units] of [["10股",10],["50股",50],["100股",100],["1000股",1000],["1張",1000]])for(const [prefix,instrument] of [["認購皓賢股","long"],["認購皓賢反1","inverse"],["認購皓賢反1股","inverse"],["認購皓賢正2","leveraged"],["認購皓賢正2股","leveraged"]])tiers.set(prefix+"("+suffix+")",{units,instrument});
export const rewardTier=title=>tiers.get(String(title||"").normalize("NFKC").replace(/\s/g,""))||null;
export const sharesForTitle=title=>rewardTier(title)?.units||0;
export const productForTitle=title=>rewardTier(title)?.instrument||null;
export function selectedRewardUnits(rewards,ids){
 if(!ids.length||new Set(ids).size!==ids.length||ids.length>9)throw Error("請選擇 1 至 9 種皓賢正股／反1／正2專用獎勵");
 const result={},seen=new Set();
 for(const id of ids){
  const r=rewards.find(r=>r.id===id&&r.is_enabled),tier=rewardTier(r?.title);
  if(!r||!/^[0-9a-f-]{36}$/i.test(id)||!tier)throw Error("請選擇已啟用的三商品專用獎勵");
  const key=tier.instrument+"|"+tier.units;if(seen.has(key))throw Error("同一商品及股數有重複獎勵，請只選其中一個");
  seen.add(key);result[id]=tier.units;
 }
 return result;
}
export function selectedRewardProducts(rewards,ids){selectedRewardUnits(rewards,ids);return Object.fromEntries(ids.map(id=>[id,productForTitle(rewards.find(r=>r.id===id)?.title)]))}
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

import {supportSymbols as symbols,supportEffect,supportCap} from "./support-contract.mjs";
// Nontransferable cheering only. No shares, balance, payout, prizes or refund.
import {taipeiWeekStart as weekStart} from "./time.mjs";
const DAY=86400000,uidOk=s=>typeof s==="string"&&/^\d{1,30}$/.test(s),ridOk=s=>typeof s==="string"&&/^[0-9a-f-]{36}$/i.test(s),idOk=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,90}$/.test(s);
const direction=["up","down"],control=["enable","pause","resume"];
export const SUPPORT_TITLE="個股應援", SUPPORT_CAP=supportCap, SUPPORT_DECAY=DAY;
export const PRODUCT_SUPPORT_TITLES={NAGI:"人氣聲援皓賢股",NAGIL:"人氣聲援皓賢正2",NAGIR:"人氣聲援皓賢反1",JS5:"人氣聲援賊克股",SHAXY:"人氣聲援薛喜股",TW10:"人氣聲援台灣Top10"};
export function productSupportRewards(rewards){
 const map={};for(const [symbol,title] of Object.entries(PRODUCT_SUPPORT_TITLES)){const rows=rewards.filter(r=>ridOk(r.id)&&r.title===title&&r.is_enabled===true&&r.is_user_input_required!==true);if(rows.length>1)throw Error("同一商品應援獎勵重複");if(rows.length)map[symbol]=rows[0].id}
 if(new Set(Object.values(map)).size!==Object.values(map).length)throw Error("獎勵ID重複");return map;
}
export function supportRewardDiagnostics(rewards){
 const result={};for(const [symbol,title] of Object.entries(PRODUCT_SUPPORT_TITLES)){
  const exact=rewards.filter(r=>r.title===title),similar=rewards.filter(r=>typeof r.title==="string"&&r.title!==title&&r.title.normalize("NFKC").trim()===title);
  const valid=exact.filter(r=>ridOk(r.id)&&r.is_enabled===true&&r.is_user_input_required!==true);
  if(valid.length===1){
   const reward=valid[0],notes=[reward.should_redemptions_skip_request_queue===true?"已找到（自動完成）":"已找到"];
   if(reward.cost!==undefined)notes.push(reward.cost===1500?"1,500 點":"點數異動，請核對（目前 "+(Number.isSafeInteger(reward.cost)?reward.cost.toLocaleString("en-US"):"未知")+" 點，預期 1,500 點）");
   if(reward.is_paused===true)notes.push("Twitch 已暫停兌換");
   if(reward.is_in_stock===false)notes.push("Twitch 目前無可兌換庫存");
   result[symbol]=notes.join("；");
  }
  else if(valid.length>1)result[symbol]="符合的獎勵重複，請只保留一項";
  else if(!exact.length)result[symbol]=similar.length?"名稱不完全相符（空格或全半形）":"未找到指定名稱";
  else result[symbol]=[...new Set(exact.flatMap(r=>[!ridOk(r.id)?"獎勵ID異常":null,r.is_enabled!==true?"Twitch 獎勵未開啟":null,r.is_user_input_required===true?"需關閉文字輸入":null]).filter(Boolean))].join("；")||"未符合設定";
 }return result;
}
export const supportIds=l=>l?.version===2?Object.values(l.rewardMap):l?.rewardId?[l.rewardId]:[];
const productVote=(l,data)=>l.version===2?{symbol:Object.keys(l.rewardMap).find(s=>l.rewardMap[s]===data.reward.id),direction:"up"}:parseSupportInput(data.userInput);
// Redemption IDs are immutable. Old preview records without rewardId remain
// valid, but the recorded UID and parsed symbol/direction still bind them.
const sameRedemption=(prior,data,vote)=>prior.uid===data.user.id&&(!prior.rewardId||prior.rewardId===data.reward.id)&&(prior.symbol??null)===(vote?.symbol??null)&&(prior.direction??null)===(vote?.direction??null);
export function newProductSupportLedger(broadcasterId,rewardMap,at=Date.now()){
 return validateSupportLedger({version:2,broadcasterId,rewardMap,activatedAt:at,listening:true,controls:[{action:"enable",at}],events:{},previews:{}});
}
export const findSupportReward=(rewards,id)=>rewards.find(r=>r.id===id&&ridOk(r.id)&&r.title===SUPPORT_TITLE&&r.is_enabled===true&&r.is_user_input_required===true)??null;
export function parseSupportInput(value){
 if(typeof value!=="string"||value.length>60)return null;
 const m=value.normalize("NFKC").trim().match(/^(NAGIL|NAGIR|NAGI|JS5|SHAXY|TW10)\s+(看好|看淡)$/i);
 return m?{symbol:m[1].toUpperCase(),direction:m[2]==="看好"?"up":"down"}:null;
}
export function newSupportLedger(broadcasterId,rewardId,at=Date.now()){
 return validateSupportLedger({version:1,broadcasterId,rewardId,activatedAt:at,listening:true,controls:[{action:"enable",at}],events:{},previews:{}});
}
export function validateSupportLedger(l){
 if(![1,2].includes(l?.version)||!uidOk(l.broadcasterId)||(l.version===1?!ridOk(l.rewardId):!l.rewardMap||typeof l.rewardMap!=="object"||Array.isArray(l.rewardMap)||Object.keys(l.rewardMap).length<1||Object.keys(l.rewardMap).some(k=>!symbols.includes(k))||!Object.values(l.rewardMap).every(ridOk)||new Set(Object.values(l.rewardMap)).size!==Object.keys(l.rewardMap).length)||!Number.isSafeInteger(l.activatedAt)||typeof l.listening!=="boolean"||!Array.isArray(l.controls)||!l.controls.length||typeof l.events!=="object"||!l.events||Array.isArray(l.events))throw Error("應援資料格式異常");
 if(l.rewardActivatedAt!==undefined&&(!l.rewardActivatedAt||l.version!==2||Array.isArray(l.rewardActivatedAt)||Object.entries(l.rewardActivatedAt).some(([k,v])=>!Object.hasOwn(l.rewardMap,k)||!Number.isSafeInteger(v)||v<l.activatedAt)))throw Error("商品應援啟用時間異常");
 let last=l.activatedAt,enabled=false;
 for(let i=0;i<l.controls.length;i++){const c=l.controls[i];if(!c||!control.includes(c.action)||!Number.isSafeInteger(c.at)||c.at<last||i===0&&(c.action!=="enable"||c.at!==l.activatedAt)||i>0&&(c.action==="enable"||(c.action==="resume")===enabled))throw Error("應援啟停紀錄異常");enabled=c.action!=="pause";last=c.at}
 if(enabled!==l.listening)throw Error("應援啟停狀態不符");
 const accepted=new Map(),rows=Object.entries(l.events).sort(([,a],[,b])=>a.receivedAt-b.receivedAt);
 for(const [key,e] of rows){
  if(!key.startsWith("r:")||!idOk(key.slice(2))||!e||!uidOk(e.uid)||!supportIds(l).includes(e.rewardId)||!Number.isSafeInteger(e.sourceAt)||!Number.isSafeInteger(e.receivedAt)||e.sourceAt>e.receivedAt+2000||!["counted","repeat","invalid","outside"].includes(e.state))throw Error("應援事件紀錄異常");
  if(e.state==="counted"||e.state==="repeat"){if(!symbols.includes(e.symbol)||!direction.includes(e.direction)||l.version===2&&(l.rewardMap[e.symbol]!==e.rewardId||e.direction!=="up")||e.sourceAt<l.activatedAt)throw Error("應援方向資料異常");const k=e.uid+"|"+e.symbol;if(e.state==="counted"){const previous=accepted.get(k);if(previous!==undefined&&e.sourceAt-previous<SUPPORT_DECAY)throw Error("應援冷卻期間重覆計入");accepted.set(k,e.sourceAt)}}
 }
 if(l.previews!==undefined){if(!l.previews||typeof l.previews!=="object"||Array.isArray(l.previews))throw Error("應援待審預覽異常");for(const [id,e] of Object.entries(l.previews))if(!id.startsWith("r:")||!idOk(id.slice(2))||!uidOk(e?.uid)||!Number.isSafeInteger(e.sourceAt)||!Number.isSafeInteger(e.receivedAt)||e.rewardId!==undefined&&!supportIds(l).includes(e.rewardId)||!["pending","canceled","fulfilled"].includes(e.status)||e.symbol!==undefined&&(!symbols.includes(e.symbol)||!direction.includes(e.direction)))throw Error("應援待審預覽異常")}
 return l;
}
// Add exact product reward IDs without erasing original votes or changing any existing ID.
export function extendProductSupport(old,found,at=Date.now()){
 validateSupportLedger(old);
 if(old.version!==2||!Number.isSafeInteger(at)||!Object.entries(old.rewardMap).every(([s,id])=>found[s]===id))throw Error("原獎勵ID不符");
 const add=Object.keys(found).filter(s=>!Object.hasOwn(old.rewardMap,s));
 if(!add.length)return old;
 return validateSupportLedger({...old,rewardMap:{...found},rewardActivatedAt:{...(old.rewardActivatedAt??{}),...Object.fromEntries(add.map(s=>[s,at]))}});
}
// Keep old IDs and votes even for a missing or renamed reward. An ID already
// reserved for another symbol cannot be reused to expand the ledger.
export function matchProductSupport(old,found,at=Date.now()){
 validateSupportLedger(old);
 if(old.version!==2)throw Error("需要商品應援名冊");
 const saved=old.rewardMap,used=new Set(Object.values(saved));
 const matched=Object.fromEntries(Object.entries(found).filter(([k,id])=>
   Object.hasOwn(saved,k)?saved[k]===id:!used.has(id)));
 const ledger=extendProductSupport(old,{...saved,...matched},at);
 return {ledger,matched,ids:Object.values(matched)};
}
export function setSupportListening(old,listening,at=Date.now()){
 validateSupportLedger(old);if(old.listening===listening)return old;
 if(!Number.isSafeInteger(at)||at<old.controls.at(-1).at)throw Error("應援設定時間異常");
 return validateSupportLedger({...old,listening,controls:[...old.controls,{action:listening?"resume":"pause",at}]});
}
// Full 24-hour cooldown is independent of the Taipei weekly impact reset.
function supportCooldownUntil(l,uid,symbol){let latest=null;for(const e of Object.values(l?.events??{}))if(e.uid===uid&&e.symbol===symbol&&e.state==="counted"&&(latest===null||e.sourceAt>latest))latest=e.sourceAt;return latest===null?null:latest+SUPPORT_DECAY}
export function recordSupport(old,data,now=Date.now()){
 validateSupportLedger(old);
 if(!old.listening||!["FULFILLED","UNFULFILLED","CANCELED"].includes(data?.status)||data.isTest||data.isFromSharedChatGuest||data.broadcaster?.id!==old.broadcasterId||!supportIds(old).includes(data.reward?.id)||!idOk(data.redemptionId)||!uidOk(data.user?.id))return {ledger:old,result:"ignored"};
 if(data.status!=="FULFILLED"){
  if(!Number.isSafeInteger(data.redeemedEventAt)||data.redeemedEventAt>now+2000)return {ledger:old,result:"ignored"};
  const id="r:"+data.redemptionId,prior=old.previews?.[id],existing=old.events[id],vote=productVote(old,data);
  if(existing&&!sameRedemption(existing,data,vote)||prior&&(!sameRedemption(prior,data,vote)||prior.sourceAt!==data.redeemedEventAt))return {ledger:old,result:"conflict"};
  // Terminal states cannot regress on a delayed event.
  if(existing||prior?.status==="fulfilled"||prior?.status==="canceled")return {ledger:old,result:"duplicate"};
  const next={uid:data.user.id,rewardId:data.reward.id,sourceAt:data.redeemedEventAt,receivedAt:now,status:data.status==="CANCELED"?"canceled":"pending",...(vote??{})};
  if(prior?.status===next.status)return {ledger:old,result:"duplicate"};
  return {ledger:validateSupportLedger({...old,previews:{...(old.previews??{}),[id]:next}}),result:"preview"};
 }
 if(!Number.isSafeInteger(data.fulfilledEventAt)||data.fulfilledEventAt>now+2000)return {ledger:old,result:"ignored"};
 const key="r:"+data.redemptionId,uid=data.user.id,sourceAt=data.fulfilledEventAt,prior=old.events[key],preview=old.previews?.[key],vote=productVote(old,data);
 if(preview&&(!sameRedemption(preview,data,vote)||Number.isSafeInteger(data.redeemedEventAt)&&preview.sourceAt!==data.redeemedEventAt||preview.status==="canceled"))return {ledger:old,result:"conflict"};
 if(prior)return {ledger:old,result:sameRedemption(prior,data,vote)?"duplicate":"conflict"};
 if(preview?.status==="fulfilled")return {ledger:old,result:"conflict"};
 const lastControl=old.controls.at(-1),productStart=old.rewardActivatedAt?.[vote?.symbol]??old.activatedAt;
 let state="counted";
 // No backdating across activation/pause/restart. Delayed historic events are
 // archived but cannot alter current price. Never invent an observation time.
 if(sourceAt<old.activatedAt||sourceAt<productStart||sourceAt<lastControl.at||(old.version===2&&(!Number.isSafeInteger(data.redeemedEventAt)||data.redeemedEventAt<old.activatedAt||data.redeemedEventAt<productStart||data.redeemedEventAt<lastControl.at))||weekStart(sourceAt)!==weekStart(now)||now-sourceAt>=SUPPORT_DECAY)state="outside";
 else if(!vote)state="invalid";
 else if((supportCooldownUntil(old,uid,vote.symbol)??-Infinity)>sourceAt)state="repeat";
 const e={uid,rewardId:data.reward.id,sourceAt,receivedAt:now,state,...(vote??{})};
 const previews={...(old.previews??{})};if(previews[key])previews[key]={...previews[key],status:"fulfilled"};
 return {ledger:validateSupportLedger({...old,events:{...old.events,[key]:e},previews}),result:state};
}
export function supportSummary(ledger,now=Date.now()){
 const week=weekStart(now),out=Object.fromEntries(symbols.map(s=>[s,{up:0,down:0,weightedUp:0,weightedDown:0,accounts:0,pressure:0,adjustment:0}]));
 for(const e of Object.values(ledger?.events??{}))if(e.state==="counted"&&weekStart(e.sourceAt)===week&&e.sourceAt<=now&&now-e.sourceAt<SUPPORT_DECAY){
  const x=out[e.symbol],w=1-(now-e.sourceAt)/SUPPORT_DECAY;
  x.expiresAt=Math.min(week+7*DAY,Math.max(x.expiresAt??0,e.sourceAt+SUPPORT_DECAY));
  x.accounts++;x[e.direction]++;x[e.direction==="up"?"weightedUp":"weightedDown"]+=w;
 }
 // Each product's own premium is independent of its tracking multiplier.
 // Match the server's operation order for exact anonymous readback.
 for(const x of Object.values(out)){
  Object.assign(x,supportEffect(x.weightedUp,x.weightedDown));
 }
 const configured=ledger?.version===2?Object.keys(ledger.rewardMap):ledger?["NAGI","NAGIL","NAGIR"]:[];
 const monitoring=ledger?.listening?configured.filter(k=>!ledger.monitoring||ledger.monitoring.includes(k)):[];
 return {enabled:!!ledger,listening:monitoring.length>0,at:now,week,nextReset:week+7*DAY,configured,monitoring,symbols:out};
}
// Overall legacy price effect remains capped. Existing V29 flow/cost inputs remain unchanged.
export const combinedSupportPremium=(legacy,summary)=>Math.max(-.05,Math.min(.05,legacy+(summary?.symbols?.NAGI?.adjustment??0)));

export function pendingSupportPreviews(l,now=Date.now()){
 return Object.entries(l?.previews??{}).filter(([,e])=>e.status==="pending").map(([id,e])=>{
  const until=e.symbol?supportCooldownUntil(l,e.uid,e.symbol):null;
  const activeSince=Math.max(l.activatedAt,l.rewardActivatedAt?.[e.symbol]??0,l.controls.at(-1).at);
  const status=!e.symbol?"輸入無效":!l.listening?"暫停中，請勿完成兌換":
   e.sourceAt<l.activatedAt?"啟用前事件，不計票":
   l.version===2&&e.sourceAt<activeSince?"啟用或恢復前的兌換，不計票，請至 Twitch 核對":
   until!==null&&until>now?"24小時冷卻中":"目前可核對";
  return {id,sourceAt:e.sourceAt,symbol:e.symbol??null,direction:e.direction??null,
   nextEligibleAt:status==="24小時冷卻中"?until:null,status};
 });
}

// Only current, ID-matched Twitch rewards can pass the six-product check.
// Aggregate session counts are independent of the weekly/24-hour price window.
export function supportAudit(ledger,rewards,checkedAt,subscriptions,now=Date.now()){
 const active=ledger?.version===2&&ledger.listening;
 const verified=Number.isSafeInteger(checkedAt)&&checkedAt>0&&checkedAt<=now&&now-checkedAt<=120000;
 const rows=verified?rewards.filter(r=>r.broadcaster_id===ledger?.broadcasterId):[];
 let eligible={};try{eligible=productSupportRewards(rows)}catch{}
 const saved=ledger?.version===2?ledger.rewardMap:{};
 const paired=symbols.filter(k=>saved[k]&&saved[k]===eligible[k]&&rows.some(r=>r.id===saved[k]&&r.is_user_input_required===false));
 const redeemable=paired.filter(k=>rows.some(r=>r.id===saved[k]&&r.is_paused===false&&r.is_in_stock===true&&r.cost===1500));
 const connected=active&&Number.isSafeInteger(subscriptions?.connectedAt)&&subscriptions.connectedAt>0&&
  Number.isSafeInteger(subscriptions.signalAt)&&subscriptions.connectedAt<=subscriptions.signalAt&&subscriptions.signalAt<=now&&now-subscriptions.signalAt<=120000;
 const confirmed=kind=>connected?symbols.filter(k=>saved[k]&&subscriptions[kind]?.includes(saved[k])):[];
 const counted=Object.fromEntries(symbols.map(k=>[k,0]));
 if(connected)for(const e of Object.values(ledger.events)){
  if(e.state==="counted"&&e.receivedAt>=subscriptions.connectedAt&&e.receivedAt<=now&&saved[e.symbol]===e.rewardId)counted[e.symbol]++;
 }
 return {checkedAt:verified?checkedAt:null,connectedAt:connected?subscriptions.connectedAt:null,signalAt:connected?subscriptions.signalAt:null,
  paired,redeemable,add:confirmed("add"),update:confirmed("update"),counted};
}

// Nontransferable cheering only. No shares, balance, payout, prizes or refund.
import {weekStart} from "./sentiment.mjs";
const DAY=86400000,uidOk=s=>typeof s==="string"&&/^\d{1,30}$/.test(s),ridOk=s=>typeof s==="string"&&/^[0-9a-f-]{36}$/i.test(s),idOk=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,90}$/.test(s);
const symbols=["NAGI","NAGIL","NAGIR"],direction=["up","down"],control=["enable","pause","resume"];
export const SUPPORT_TITLE="個股應援", SUPPORT_CAP=.02, SUPPORT_DECAY=DAY;
export const PRODUCT_SUPPORT_TITLES={NAGI:"人氣聲援皓賢股",NAGIL:"人氣聲援皓賢正2",NAGIR:"人氣聲援皓賢反1"};
export function productSupportRewards(rewards){
 const map={};for(const [symbol,title] of Object.entries(PRODUCT_SUPPORT_TITLES)){const rows=rewards.filter(r=>ridOk(r.id)&&r.title===title&&r.is_enabled===true&&r.is_user_input_required!==true&&r.should_redemptions_skip_request_queue!==true);if(rows.length>1)throw Error("同一商品應援獎勵重複");if(rows.length)map[symbol]=rows[0].id}
 if(new Set(Object.values(map)).size!==Object.values(map).length)throw Error("獎勵ID重複");return map;
}
export const supportIds=l=>l?.version===2?Object.values(l.rewardMap):l?.rewardId?[l.rewardId]:[];
const productVote=(l,data)=>l.version===2?{symbol:Object.keys(l.rewardMap).find(s=>l.rewardMap[s]===data.reward.id),direction:"up"}:parseSupportInput(data.userInput);
export function newProductSupportLedger(broadcasterId,rewardMap,at=Date.now()){
 return validateSupportLedger({version:2,broadcasterId,rewardMap,activatedAt:at,listening:true,controls:[{action:"enable",at}],events:{},previews:{}});
}
export const findSupportReward=(rewards,id)=>rewards.find(r=>r.id===id&&ridOk(r.id)&&r.title===SUPPORT_TITLE&&r.is_enabled===true&&r.is_user_input_required===true)??null;
export function parseSupportInput(value){
 if(typeof value!=="string"||value.length>60)return null;
 const m=value.normalize("NFKC").trim().match(/^(NAGIL|NAGIR|NAGI)\s+(看好|看淡)$/i);
 return m?{symbol:m[1].toUpperCase(),direction:m[2]==="看好"?"up":"down"}:null;
}
export function newSupportLedger(broadcasterId,rewardId,at=Date.now()){
 return validateSupportLedger({version:1,broadcasterId,rewardId,activatedAt:at,listening:true,controls:[{action:"enable",at}],events:{},previews:{}});
}
export function validateSupportLedger(l){
 if(![1,2].includes(l?.version)||!uidOk(l.broadcasterId)||(l.version===1?!ridOk(l.rewardId):!l.rewardMap||typeof l.rewardMap!=="object"||Array.isArray(l.rewardMap)||Object.keys(l.rewardMap).length<1||Object.keys(l.rewardMap).some(k=>!symbols.includes(k))||!Object.values(l.rewardMap).every(ridOk)||new Set(Object.values(l.rewardMap)).size!==Object.keys(l.rewardMap).length)||!Number.isSafeInteger(l.activatedAt)||typeof l.listening!=="boolean"||!Array.isArray(l.controls)||!l.controls.length||typeof l.events!=="object"||!l.events||Array.isArray(l.events))throw Error("應援資料格式異常");
 let last=l.activatedAt,enabled=false;
 for(let i=0;i<l.controls.length;i++){const c=l.controls[i];if(!c||!control.includes(c.action)||!Number.isSafeInteger(c.at)||c.at<last||i===0&&(c.action!=="enable"||c.at!==l.activatedAt)||i>0&&(c.action==="enable"||(c.action==="resume")===enabled))throw Error("應援啟停紀錄異常");enabled=c.action!=="pause";last=c.at}
 if(enabled!==l.listening)throw Error("應援啟停狀態不符");
 const accepted=new Map(),rows=Object.entries(l.events).sort(([,a],[,b])=>a.receivedAt-b.receivedAt);
 for(const [key,e] of rows){
  if(!key.startsWith("r:")||!idOk(key.slice(2))||!e||!uidOk(e.uid)||!supportIds(l).includes(e.rewardId)||!Number.isSafeInteger(e.sourceAt)||!Number.isSafeInteger(e.receivedAt)||e.sourceAt>e.receivedAt+2000||!["counted","repeat","invalid","outside"].includes(e.state))throw Error("應援事件紀錄異常");
  if(e.state==="counted"||e.state==="repeat"){if(!symbols.includes(e.symbol)||!direction.includes(e.direction)||l.version===2&&(l.rewardMap[e.symbol]!==e.rewardId||e.direction!=="up")||e.sourceAt<l.activatedAt)throw Error("應援方向資料異常");const k=e.uid+"|"+e.symbol;if(e.state==="counted"){const previous=accepted.get(k);if(previous!==undefined&&e.sourceAt-previous<SUPPORT_DECAY)throw Error("應援冷卻期間重覆計入");accepted.set(k,e.sourceAt)}}
 }
 if(l.previews!==undefined){if(!l.previews||typeof l.previews!=="object"||Array.isArray(l.previews))throw Error("應援待審預覽異常");for(const [id,e] of Object.entries(l.previews))if(!id.startsWith("r:")||!idOk(id.slice(2))||!uidOk(e?.uid)||!Number.isSafeInteger(e.sourceAt)||!Number.isSafeInteger(e.receivedAt)||!["pending","canceled","fulfilled"].includes(e.status)||e.symbol!==undefined&&(!symbols.includes(e.symbol)||!direction.includes(e.direction)))throw Error("應援待審預覽異常")}
 return l;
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
  const id="r:"+data.redemptionId,prior=old.previews?.[id];if(old.events[id]||prior?.status==="fulfilled"||prior?.status==="canceled")return {ledger:old,result:"duplicate"};
  if(prior&&prior.uid!==data.user.id)return {ledger:old,result:"conflict"};
  const next={uid:data.user.id,sourceAt:data.redeemedEventAt,receivedAt:now,status:data.status==="CANCELED"?"canceled":"pending",...(productVote(old,data)??{})};
  if(prior?.status===next.status)return {ledger:old,result:"duplicate"};
  return {ledger:validateSupportLedger({...old,previews:{...(old.previews??{}),[id]:next}}),result:"preview"};
 }
 if(!Number.isSafeInteger(data.fulfilledEventAt)||data.fulfilledEventAt>now+2000)return {ledger:old,result:"ignored"};
 const key="r:"+data.redemptionId,uid=data.user.id,sourceAt=data.fulfilledEventAt,prior=old.events[key],vote=productVote(old,data);
 if(prior)return {ledger:old,result:prior.uid===uid&&prior.rewardId===data.reward.id?"duplicate":"conflict"};
 const lastControl=old.controls.at(-1);
 let state="counted";
 // No backdating across activation/pause/restart. Delayed historic events are
 // archived but cannot alter current price. Never invent an observation time.
 if(sourceAt<old.activatedAt||sourceAt<lastControl.at||(old.version===2&&(!Number.isSafeInteger(data.redeemedEventAt)||data.redeemedEventAt<old.activatedAt||data.redeemedEventAt<lastControl.at))||weekStart(sourceAt)!==weekStart(now)||now-sourceAt>=SUPPORT_DECAY)state="outside";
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
  x.accounts++;x[e.direction]++;x[e.direction==="up"?"weightedUp":"weightedDown"]+=w;
 }
 for(const [s,x] of Object.entries(out)){const net=x.weightedUp-x.weightedDown,gross=x.weightedUp+x.weightedDown;x.pressure=net/(2+gross);x.adjustment=s==="NAGI"?SUPPORT_CAP*x.pressure:0}
 return {enabled:!!ledger,listening:!!ledger?.listening,at:now,week,nextReset:week+7*DAY,symbols:out};
}
// Overall legacy price effect remains capped. Existing V29 flow/cost inputs remain unchanged.
export const combinedSupportPremium=(legacy,summary)=>Math.max(-.05,Math.min(.05,legacy+(summary?.symbols?.NAGI?.adjustment??0)));

export function pendingSupportPreviews(l,now=Date.now()){
 return Object.entries(l?.previews??{}).filter(([,e])=>e.status==="pending").map(([id,e])=>{const until=e.symbol?supportCooldownUntil(l,e.uid,e.symbol):null;return {id,sourceAt:e.sourceAt,symbol:e.symbol??null,direction:e.direction??null,nextEligibleAt:until!==null&&until>now?until:null,status:!e.symbol?"輸入無效":e.sourceAt<l.activatedAt?"啟用前事件":until!==null&&until>now?"24小時冷卻中":"目前可核對"}});
}

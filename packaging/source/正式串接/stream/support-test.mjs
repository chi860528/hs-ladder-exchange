import assert from "node:assert/strict";
import {newSupportLedger,newProductSupportLedger,recordSupport,supportSummary,parseSupportInput,setSupportListening,findSupportReward,pendingSupportPreviews} from "./support-ledger.mjs";
import {newGapLog,appendGap,checkpointGap,reviewGap} from "./gap-log.mjs";
import {marketQuoteV29} from "./flow-v29.mjs";
import {eventData,selectedRewards,kinds,subscriptionKey} from "./twitch-events.mjs";
import {renderSupportAdmin} from "./support-admin.mjs";
import {cleanPublicFeed} from "./public-feed.mjs";
import {newLedger} from "./ledger.mjs";
const key="00000000-0000-0000-0000-000000000001",t=Date.parse("2027-01-03T10:00:00+08:00"),day=86400000,uid="123";
let s=newSupportLedger("1",key,t);
const reward={id:key,title:"個股應援",is_enabled:true,is_user_input_required:true};
assert(findSupportReward([reward],key));assert.equal(findSupportReward([{...reward,title:"冒名個股應援"}],key),null);assert.equal(findSupportReward([{...reward,is_user_input_required:false}],key),null);
const event=(id,userInput,at=t+100,extra={})=>({redemptionId:id,user:{id:uid},broadcaster:{id:"1"},reward:{id:key},status:"FULFILLED",fulfilledEventAt:at,userInput,...extra});
const accept=(...args)=>{const x=recordSupport(s,...args);s=x.ledger;return x.result};
assert.equal(accept(event("a","NAGI 看好"),t+200),"counted");assert.equal(accept(event("a","NAGI 看好"),t+200),"duplicate");
assert.equal(accept(event("b","NAGI 看淡"),t+300),"repeat");assert.equal(accept(event("c","NAGI 看好"),t+400),"repeat");
assert.equal(accept(event("d","NAGIL 看好"),t+500),"counted");assert.equal(accept(event("e","NAGIR 看淡"),t+600),"counted");
assert.equal(accept(event("f","NAGI 看好",t+100,{status:"UNFULFILLED"}),t+800),"ignored");assert.equal(accept(event("g","BAD"),t+900),"invalid");
assert.equal(accept(event("pending","NAGI 看淡",t+100,{status:"UNFULFILLED",redeemedEventAt:t+100}),t+950),"preview");assert.equal(pendingSupportPreviews(s,t+950)[0].status,"24小時冷卻中");assert.equal(accept(event("pending","NAGI 看淡",t+100,{status:"CANCELED",redeemedEventAt:t+100}),t+960),"preview");assert.equal(pendingSupportPreviews(s,t+960).length,0);
assert.equal(accept(event("h","NAGI 看好",t-1),t+1000),"outside");
assert.deepEqual(parseSupportInput("ＮＡＧＩ 看淡"),{symbol:"NAGI",direction:"down"});
const full=supportSummary(s,t+1000),later=supportSummary(s,t+day/2),monday=supportSummary(s,Date.parse("2027-01-04T00:00:00+08:00"));
assert.equal(full.symbols.NAGI.accounts,1);assert.equal(full.symbols.NAGI.down,0);assert(full.symbols.NAGI.adjustment>0&&full.symbols.NAGI.adjustment<.02);assert.equal(full.symbols.NAGIL.adjustment,full.symbols.NAGI.adjustment);assert.equal(full.symbols.NAGIR.adjustment,-full.symbols.NAGI.adjustment);assert(later.symbols.NAGI.adjustment<full.symbols.NAGI.adjustment);assert.equal(monday.symbols.NAGI.adjustment,0);
// Weekly reset stops prior vote impact, but cannot bypass its 24-hour eligibility.
const mon=Date.parse("2027-01-04T00:00:00+08:00"),firstAt=t+100;
const monAttempt=recordSupport(s,event("monday-too-soon","NAGI 看淡",mon),mon);assert.equal(monAttempt.result,"repeat");
const almost=recordSupport(monAttempt.ledger,event("before-24h","NAGI 看淡",firstAt+day-1),firstAt+day-1);assert.equal(almost.result,"repeat");
const accepted=recordSupport(almost.ledger,event("after-24h","NAGI 看淡",firstAt+day),firstAt+day);assert.equal(accepted.result,"counted");
assert.deepEqual([supportSummary(accepted.ledger,firstAt+day).symbols.NAGI.up,supportSummary(accepted.ledger,firstAt+day).symbols.NAGI.down],[0,1]);
assert.equal(recordSupport(accepted.ledger,event("instant-reverse","NAGI 看好",firstAt+day+1),firstAt+day+1).result,"repeat");
// Same-week day two also allows a fresh vote; old vote expired fully.
const wed=Date.parse("2027-01-06T08:00:00+08:00"),dayOne=recordSupport(newSupportLedger("1",key,wed),event("day-one","NAGI 看好",wed),wed);
const dayTwo=recordSupport(dayOne.ledger,event("day-two","NAGI 看淡",wed+day),wed+day);assert.equal(dayTwo.result,"counted");assert.equal(supportSummary(dayTwo.ledger,wed+day).symbols.NAGI.accounts,1);
assert.equal(recordSupport(dayTwo.ledger,event("day-two","NAGI 看淡",wed+day),wed+day+1).result,"duplicate");
const pv=recordSupport(dayOne.ledger,event("tomorrow-preview","NAGI 看淡",wed+1,{status:"UNFULFILLED",redeemedEventAt:wed+1}),wed+1);assert.equal(pendingSupportPreviews(pv.ledger,wed+day-1)[0].nextEligibleAt,wed+day);assert.equal(pendingSupportPreviews(pv.ledger,wed+day)[0].status,"目前可核對");
const old=newLedger(),before=JSON.stringify(old),q={rank:20,fundamentalPrice:100};
const base=marketQuoteV29(old,q,t+1000),zero=marketQuoteV29(old,q,t+1000,null,newSupportLedger("1",key,t)),cheer=marketQuoteV29(old,q,t+1000,null,s);assert.equal(base.price,zero.price);assert(cheer.price>base.price&&cheer.price<102);assert.equal(JSON.stringify(old),before);
s=setSupportListening(s,false,t+1100);assert.equal(accept(event("i","NAGI 看淡"),t+1200),"ignored");assert(supportSummary(s,t+1200).symbols.NAGI.adjustment>0);
s=setSupportListening(s,true,t+1300);assert.equal(accept(event("j","NAGI 看好"),t+1400),"outside");
const cfg={broadcasterId:"1",rewardUnits:{},supportRewardId:key},kind=kinds[1],m={metadata:{message_type:"notification",subscription_type:kind,message_timestamp:new Date(t+1500).toISOString()},payload:{subscription:{id:"sub",type:kind,version:"1",status:"enabled",condition:{reward_id:key,broadcaster_user_id:"1"}},event:{id:"ev",broadcaster_user_id:"1",broadcaster_user_login:"linheng0310",user_id:uid,reward:{id:key},user_input:"NAGI 看好",status:"fulfilled",redeemed_at:new Date(t+1000).toISOString()}}};
assert.deepEqual(selectedRewards(cfg),[key]);const ev=eventData(m,cfg,new Map([[subscriptionKey(cfg,kind,key),"sub"]]));assert.equal(ev.userInput,"NAGI 看好");assert.equal(ev.fulfilledEventAt,t+1500);
let g=checkpointGap(newGapLog(),t);g=appendGap(g,"synthetic reconnect",t+1000);g=reviewGap(g,g.gaps[0].id,"manual check only",t+2000);assert.equal(g.reviews.length,1);assert(g.gaps[0].since===t);
const page=renderSupportAdmin({key:"x",rewards:[reward],ledger:s,gapLog:g,connection:"test",monitoring:true});assert(page.includes("不發股份")&&page.includes("已人工檢視")&&page.includes("預估應援調整")&&page.includes("反1同樣上漲")&&!page.includes("只顯示，不計價"));
const pub=cleanPublicFeed({season:159,observedAt:t,quoteAt:t,long:{price:100},support:{...full,secret:uid,symbols:{...full.symbols,NAGIL:{...full.symbols.NAGIL,uid,adjustment:99}}}});assert(!JSON.stringify(pub).includes('"uid"')&&!JSON.stringify(pub).includes('"secret"'));assert.equal(pub.support.symbols.NAGIL.adjustment,0);assert.equal(pub.support.symbols.NAGIR.adjustment,0);
console.log("PASS V31 support: exact reward/input, fulfilled dedupe, full 24h source cooldown across Taipei reset, decay, Taipei reset, signed independent premiums, legacy stock feed excludes derivative adjustments, activation continuity, pause/restart, immutable legacy holdings, event subscription and audit sanitization");

const {supportRewardDiagnostics}=await import("./support-ledger.mjs");const title="人氣聲援皓賢反1",rewardId="f".repeat(8)+"-"+"f".repeat(4)+"-"+"f".repeat(4)+"-"+"f".repeat(4)+"-"+"f".repeat(12);
const baseReward={id:rewardId,title,is_enabled:true,is_user_input_required:false,should_redemptions_skip_request_queue:false};
assert.equal(supportRewardDiagnostics([baseReward]).NAGIR,"已找到");
assert.match(supportRewardDiagnostics([{...baseReward,title:"人氣聲援皓賢反１"}]).NAGIR,/全半形/);
assert.match(supportRewardDiagnostics([{...baseReward,is_enabled:false,is_user_input_required:true,should_redemptions_skip_request_queue:true}]).NAGIR,/未開啟.*關閉文字輸入/);
assert.match(supportRewardDiagnostics([{...baseReward,should_redemptions_skip_request_queue:true}]).NAGIR,/自動完成/);assert.match(supportRewardDiagnostics([]).NAGIR,/未找到指定名稱/);console.log("PASS reward diagnosis: exact title, disabled, input, queue, fullwidth mismatches");
const readyPage=renderSupportAdmin({key:"test",rewards:[baseReward],ledger:null,gapLog:newGapLog(),connection:"fixture",marketReady:true,legacyClear:true});
const blockedPage=renderSupportAdmin({key:"test",rewards:[baseReward],ledger:null,gapLog:newGapLog(),connection:"fixture",marketReady:false,legacyClear:true});
assert(readyPage.indexOf('action="/admin/support/control"')<readyPage.indexOf('人氣統計'));
assert(readyPage.indexOf('人氣統計')<readyPage.indexOf('應援與點數規則'));
assert.match(readyPage,/<details class="support-fold"><summary>應援與點數規則/);
assert.match(readyPage,/<button class="primary" >啟用應援/);
assert.match(blockedPage,/待上市時可紀錄應援/);
assert.match(blockedPage,/<button class="primary" >啟用應援/);assert.match(blockedPage,/已辨識 1 \/ 6 項獎勵/);
assert(!readyPage.includes('support-guide'));console.log("PASS compact support: six independent cards, visible controls, collapsed rules, no quote required to enable");

const beforeRecovery=appendGap(checkpointGap(newGapLog(),t),'斷線',t+10000);
const afterRecovery=checkpointGap(beforeRecovery,t+20000);
assert.equal(afterRecovery.gaps[0].at,t+10000);
assert.equal(afterRecovery.gaps[0].resumedAt,t+20000);
assert.equal(checkpointGap(afterRecovery,t+30000).gaps[0].resumedAt,t+20000);
const oldGap=structuredClone(beforeRecovery);delete oldGap.gaps[0].resumedAt;
assert.equal(checkpointGap(oldGap,t+20000).gaps[0].resumedAt,undefined);
assert.equal(full.symbols.NAGI.expiresAt,mon);
assert.equal(monday.symbols.NAGI.expiresAt,undefined);
const legacyCfg={...cfg,supportRewardIds:[key]};
const legacyInput=eventData(m,legacyCfg,new Map([[subscriptionKey(legacyCfg,kind,key),'sub']]));
assert.equal(legacyInput.userInput,'NAGI 看好');
assert.equal(recordSupport(newSupportLedger('1',key,t),legacyInput,t+1600).result,'counted');
console.log('PASS V33.0.1 gap end retained, old gaps unchanged, weekly impact expiry, legacy text event');

// Render an isolated two-viewer example at a stable instant, including
// the manual queue reminder and the estimated premium once approved.
{
 const oldClock=Date.now;
 try{
  Date.now=()=>t;
  let current=newProductSupportLedger('1',{NAGIR:rewardId},t-10_000);
  const requests=['12','34'].map(userId=>event('inverse'+userId,'',t,{user:{id:userId},reward:{id:rewardId},redeemedEventAt:t-1_000}));
  const render=()=>renderSupportAdmin({key:'test',rewards:[baseReward],ledger:current,gapLog:newGapLog(),connection:'fixture',monitoring:true,monitoringIds:[rewardId]});
  for(const request of requests)current=recordSupport(current,{...request,status:'UNFULFILLED'},t-500).ledger;
  const awaiting=render();
  assert.match(awaiting,/待審尚未計票/);
  assert.match(awaiting,/需在 Twitch 標記完成.*待審 2 筆，尚未計票/);
  assert.equal((awaiting.match(/NAGIR · 目前可核對/g)||[]).length,2);
  for(const request of requests)current=recordSupport(current,request,t).ledger;
  const counted=render();
  assert.doesNotMatch(counted,/待審尚未計票/);
  assert.ok(counted.includes('<td>NAGIR</td><td>2</td><td>0</td><td>2</td><td>50.00%</td><td>+1.00%</td>'));
  assert.ok(counted.includes('<td>NAGIL</td><td>0</td><td>0</td><td>0</td><td>0.00%</td><td>0.00%</td>'));
  console.log('PASS pending queue and NAGIR premium preview remain distinct from NAGIL');
 }finally{Date.now=oldClock}
}

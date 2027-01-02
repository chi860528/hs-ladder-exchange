import {unitsFor} from "./ledger-core.mjs";
export const scope="channel:read:redemptions";
export const kinds=["channel.channel_points_custom_reward_redemption.add","channel.channel_points_custom_reward_redemption.update"];
export const WS="wss://eventsub.wss.twitch.tv/ws";
export function validAccount(v,clientId){return v?.client_id===clientId&&v.login==="linheng0310"&&/^\d+$/.test(v.user_id||"")&&Array.isArray(v.scopes)&&v.scopes.includes(scope)&&Number.isFinite(v.expires_in)&&v.expires_in>0}
export function subscription(type,broadcasterId,rewardId,sessionId){return {type,version:"1",condition:{broadcaster_user_id:broadcasterId,reward_id:rewardId},transport:{method:"websocket",session_id:sessionId}}}
export const selectedRewards=config=>[...new Set([...(config.rewardUnits?Object.keys(config.rewardUnits).filter(id=>unitsFor(config,id)):[config.rewardId]),config.supportRewardId,...(config.supportRewardIds||[])].filter(Boolean))];
export const subscriptionKey=(config,kind,rewardId)=>config.rewardUnits?kind+"|"+rewardId:kind;
export function eventData(m,config,subscriptions){
 const s=m?.payload?.subscription,e=m?.payload?.event;
 if(m?.metadata?.message_type!=="notification"||!s||typeof s.id!=="string"||!s.id||!e||!kinds.includes(s.type)||m.metadata.subscription_type!==s.type||s.version!=="1"||s.status!=="enabled"||subscriptions.get(subscriptionKey(config,s.type,s.condition?.reward_id))!==s.id||s.condition?.broadcaster_user_id!==config.broadcasterId||(!unitsFor(config,s.condition?.reward_id)&&s.condition?.reward_id!==config.supportRewardId&&!(config.supportRewardIds||[]).includes(s.condition?.reward_id))||e.broadcaster_user_id!==config.broadcasterId||e.broadcaster_user_login!=="linheng0310"||e.reward?.id!==s.condition?.reward_id||!["unfulfilled","fulfilled","canceled"].includes(e.status)||!/^\d+$/.test(e.user_id||"")||typeof e.id!=="string"||!Number.isFinite(Date.parse(e.redeemed_at)))return null;
 const sent=Date.parse(m.metadata.message_timestamp),completed=e.status==="fulfilled"?(s.type.endsWith(".add")?Date.parse(e.redeemed_at):sent):NaN;
 return {redemptionId:e.id,user:{id:e.user_id},reward:{id:e.reward.id},broadcaster:{id:e.broadcaster_user_id},status:e.status.toUpperCase(),...(e.reward.id===config.supportRewardId?{userInput:typeof e.user_input==="string"?e.user_input:""}:{}),redeemedEventAt:Date.parse(e.redeemed_at),...(Number.isFinite(completed)?{fulfilledEventAt:completed}:{})};
}
export function reconnectURL(raw){try{const u=new URL(raw);return u.protocol==="wss:"&&u.hostname==="eventsub.wss.twitch.tv"&&!u.username&&!u.password&&(!u.port||u.port==="443")?u.href:null}catch{return null}}

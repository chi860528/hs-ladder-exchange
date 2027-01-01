import {marketRules} from './market-rules.mjs';
export function currentLeveraged(state,now){
 const quote=state?.leveraged?.at,ladder=state?.ladderAt??quote;
 return Number.isSafeInteger(quote)&&Number.isSafeInteger(ladder)&&ladder<=quote&&quote<=now&&
  now-ladder<=marketRules.quoteAge('NAGI2')&&minimumSeason(ladder)===minimumSeason(now);
}
import {minimumSeason} from './season.mjs';
import {cleanPublicFeed} from './public-feed.mjs';

// A missing snapshot is a first listing, never a reason to replay the desktop
// December close. Future seasons retain the persisted continuous NAV.
export function nativePublication(state,now=Date.now()){
 const source='official-ladder-v1',n=state?.nativeQuote;
 if(!n)return {source,syncedAt:null,feed:null};
 const feed=cleanPublicFeed(n.feed);
 const m=state.members?.find(x=>x.id==='H037');
 const valid=t=>Number.isSafeInteger(t)&&t<=now&&now-t<=720000&&minimumSeason(t)===minimumSeason(now);
 const found=feed.regions.filter(r=>r.status==='found');
 // The trading engine checks every contributing observation, including earlier pages.
 const current=found.some(r=>r.weight>0)&&found.every(r=>valid(r.observedAt)&&r.observedAt<=feed.quoteAt)&&
  Math.max(...found.map(r=>r.observedAt))===feed.observedAt;
 feed.fresh=feed.fresh&&current&&n.linked?.fresh===true&&n.linked.at===feed.quoteAt&&
  feed.season===minimumSeason(now)&&m?.status==='active'&&m.linkedPrice===feed.long.price&&
  m.linkedSeason===feed.season&&m.linkedAt===feed.quoteAt&&valid(feed.quoteAt)&&valid(feed.observedAt)&&
  feed.observedAt<=feed.quoteAt&&feed.quoteAt<=state.lastAt;
 // Publish only the named instrument's rank anchors, never the raw roster.
 const anchors=feed.regions.flatMap(r=>{
  const a=n.fair?.anchors?.[r.region==='US'?'NA':r.region];
  return r.weight>0&&a?.season===feed.season&&Number.isSafeInteger(a.rank)&&a.rank>0&&
   Number.isSafeInteger(a.at)&&a.at>0&&a.at<=feed.quoteAt
   ?[{region:r.region,rank:a.rank,at:a.at}]:[];
 });
 return {source,syncedAt:feed.quoteAt,feed,anchors};
}

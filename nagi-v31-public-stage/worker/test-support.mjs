import assert from 'node:assert/strict';import {cleanSupport,cleanPublicFeed} from './feed.mjs';
const t=Date.now(),sym={up:2,down:1,accounts:3,weightedUp:1.5,weightedDown:.2,pressure:.3,adjustment:.006,uid:"PRIVATE-VIEWER"};
const e={enabled:true,listening:true,at:t,week:t-1000,nextReset:t-1000+7*86400000,symbols:{NAGI:sym,NAGIL:{...sym,adjustment:0},NAGIR:{...sym,adjustment:0}},rewardId:"PRIVATE-REWARD"};
const got=cleanSupport(e);assert.equal(got.symbols.NAGI.adjustment,.006);assert.equal(got.symbols.NAGIL.adjustment,0);assert(!JSON.stringify(got).includes("PRIVATE"));
const f=cleanPublicFeed({season:159,observedAt:t,quoteAt:t,long:{price:160},support:e});assert.deepEqual(f.support,got);
assert.equal(cleanSupport({...e,symbols:{...e.symbols,NAGIR:sym}}),null);assert.equal(cleanSupport({...e,symbols:{...e.symbols,NAGI:{...sym,accounts:4}}}),null);
assert.equal(cleanSupport({...e,week:t+1}),null);assert(!("support" in cleanPublicFeed({season:159,observedAt:t,quoteAt:t,long:{price:160}})));
console.log('PASS support aggregate whitelist, derivative impact zero, invalid consistency rejected, backward compatibility');

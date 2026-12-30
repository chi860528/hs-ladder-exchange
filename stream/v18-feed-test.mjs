import assert from "node:assert/strict";
import {archiveDaily} from "./market-tape.mjs";
import {makePublicFeed,cleanPublicFeed} from "./public-feed.mjs";
const D=86400000;
const t=s=>Date.parse(s+"+08:00");
const seasonOld=158,seasonNew=159,from=t("2026-12-26T10:00:00"),reset=t("2027-01-01T02:00:00"),reset2=t("2027-01-01T14:00:00"),now=t("2027-01-02T09:30:00");
const old=seasonOld+":"+from,seriesNew=seasonNew+":"+reset,newSeries2=seasonNew+":"+reset2;
const qpoint=(time,season,seriesId,long,inverse)=>({t:time,season,seriesId,long,inverse,uid:"PRIVATE_UID"});
const state={points:[
 qpoint(from,seasonOld,old,145,100),qpoint(t("2026-12-26T20:00:00"),seasonOld,old,146,99),
 qpoint(t("2026-12-28T10:00:00"),seasonOld,old,147,98),
 qpoint(t("2026-12-31T11:00:00"),seasonOld,old,151.8,97.23),
 qpoint(t("2027-01-01T01:00:00"),seasonOld,old,152,97),
 qpoint(reset,seasonNew,seriesNew,100,100),qpoint(t("2027-01-01T13:00:00"),seasonNew,seriesNew,101,99),
 qpoint(reset2,seasonNew,newSeries2,101,100),qpoint(now,seasonNew,newSeries2,102,98)
]};
archiveDaily(state);
const q={season:seasonNew,observedAt:now,quoteAt:now,market:{price:102},inverse:{price:98,seriesId:newSeries2,longDayChange:1,dayChange:-1}};
const f=makePublicFeed(q,state,[],{},null,true);
assert.equal(f.inverseSeriesId,newSeries2);
assert(f.daily.some(b=>b.season===seasonOld&&b.side==="long"&&b.t===t("2026-12-26T00:00:00")&&b.o===145&&b.h===146&&b.l===145&&b.c===146&&b.n===2));
assert(f.daily.some(b=>b.season===seasonOld&&b.side==="inverse"&&b.seriesId===old&&b.t===t("2026-12-31T00:00:00")&&b.c===97.23));
assert.equal(f.daily.filter(b=>b.t===t("2026-12-27T00:00:00")).length,0,"unobserved dates are not filled");
const resetBars=f.daily.filter(b=>b.t===t("2027-01-01T00:00:00"));
assert.equal(resetBars.filter(b=>b.side==="long").length,2,"January same-day season reset creates separate bars");
assert.equal(resetBars.filter(b=>b.side==="inverse").length,3,"same-day inverse resets must not merge");
assert.deepEqual(resetBars.filter(b=>b.side==="inverse").map(b=>b.seriesId),[old,seriesNew,newSeries2]);
assert.equal(f.points.filter(p=>p.t<reset).length,0,"intraday still uses current season");
assert.equal(f.points.find(p=>p.t===reset).inverse,null,"intraday inverse still uses current series");
assert.deepEqual(cleanPublicFeed(f),f,"double-cleaned feed from public worker retains archive metadata verbatim");
const legacy=cleanPublicFeed({season:159,quoteAt:now,observedAt:now,long:{price:102},daily:[{t:now-D,side:"inverse",o:100,h:103,l:99,c:101}]});
assert.equal(legacy.daily.length,1);assert.equal(legacy.daily[0].season,null);assert.equal(legacy.daily[0].seriesId,null);assert.equal(legacy.daily[0].n,undefined);assert.equal(legacy.inverseSeriesId,null);
const bad=cleanPublicFeed({...f,inverseSeriesId:"SECRET_UID",daily:[...f.daily,{t:now+D,side:"long",o:1,h:1,l:1,c:1,season:159,seriesId:"long"},{t:now,side:"inverse",o:100,h:100,l:100,c:100,season:159,seriesId:"SECRET_UID",n:"PRIVATE_N",uid:"PRIVATE_UID"}]});
assert(!JSON.stringify(bad).includes("SECRET")&&!JSON.stringify(bad).includes("PRIVATE"));
assert(!bad.daily.some(b=>b.t>now));assert.equal(bad.daily.at(-1).seriesId,null);assert.equal(bad.daily.at(-1).n,undefined);
const fullArchive=Array.from({length:500},(_,i)=>({t:now-(499-i)*D,side:i%2?"long":"inverse",season:159,seriesId:i%2?"long":newSeries2,o:150.123456789,h:160.123456789,l:149.123456789,c:151.123456789,n:1000}));
const big=cleanPublicFeed({...f,points:Array.from({length:1000},(_,i)=>({t:now-i,long:152.123456789,inverse:97.123456789})),
 daily:fullArchive,intraday:Array.from({length:1440},(_,i)=>[now-i*300000,152.123456789,97.123456789,1000,1000])});
assert.equal(big.daily.length,360);assert.equal(big.daily[0].t,fullArchive[140].t);assert.equal(big.daily.at(-1).t,now);
const size=Buffer.byteLength(JSON.stringify(big));assert(size<260000,"public payload must fit worker limit");
console.log("PASS V18 feed: January cross-season daily archive, same-day resets, legacy data, metadata privacy, newest 360 rows, size "+size+" bytes");

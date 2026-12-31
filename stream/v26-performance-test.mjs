import assert from "node:assert/strict";
import {accountPerformance} from "./account-performance.mjs";
import {adminRows,renderAdmin} from "./twitch-admin.mjs";
import {holderFeed,holderCode,lookupHash,twitchKey} from "./holder-access.mjs";
import {createHash,createDecipheriv} from "node:crypto";
const day=s=>Date.parse(s+"+08:00"),t1=day("2026-12-15T12:00:00"),t2=day("2026-12-20T12:00:00"),s1=day("2026-12-25T12:00:00"),dclose=day("2026-12-31T23:55:00"),jopen=day("2027-01-01T01:00:00"),s2=day("2027-01-15T12:00:00"),t3=day("2027-01-18T12:00:00"),now=day("2027-01-20T12:00:00");
const decInverse="158:dec",janInverse="159:jan",id="12345678",other="87654321";
const ref=(season,price,at,side="long",seriesId=side==="inverse"?(season===158?decInverse:janInverse):undefined)=>({season,price,observedAt:at,rank:20,...(side==="inverse"?{seriesId}:{})});
const grant=(uid,instrument,units,reference,at,extra={})=>({uid,instrument,units,reference,fulfilledAt:at,referenceAt:at,seenAt:at,state:"granted",alias:"owner "+uid,...extra});
const l={version:1,events:{
 "r:long":grant(id,"long",100,ref(158,100,t1),t1),
 "r:inverse":grant(id,"inverse",50,ref(158,100,t2,"inverse"),t2),
 // A delayed claim was fulfilled in December but only assigned its reference after rollover.
 "r:late":grant(id,"long",10,ref(159,130,t3),t3,{fulfilledAt:t2,seenAt:t2}),
 "r:pending":grant(id,"long",999,ref(158,5,t1),t1,{state:"awaiting_quote"}),
 "r:other":grant(other,"long",99,ref(158,11,t1),t1),
},switches:[
 {id:"s:switch_first_00001",uid:id,from:"long",to:"inverse",units:40,at:s1,sourceQuote:ref(158,110,s1),reference:ref(158,90,s1,"inverse"),consumed:[{lotId:"r:long",units:40,reference:ref(158,100,t1)}]},
 {id:"s:switch_second_0001",uid:id,from:"inverse",to:"long",units:50,at:s2,sourceQuote:ref(159,95,s2,"inverse"),reference:ref(159,110,s2),consumed:[{lotId:"r:inverse",units:50,reference:ref(158,100,t2,"inverse")}]}
]};
const closes=[{season:158,nextSeason:159,closeAt:dclose,observedAt:dclose-60000,long:120,inverse:80,seriesId:decInverse,nextSeriesId:janInverse,openedAt:jopen}];
const q={region:"AP",player:"Nagitololz",rank:19,season:159,observedAt:now,quoteAt:now,isFallback:false,market:{price:140},inverse:{price:70,seriesId:janInverse,season:159,observedAt:now},continuity:{seasons:[158,159],inverseSeriesIds:[decInverse,janInverse],closes}};
const immutable=JSON.stringify(l),p=accountPerformance(l,id,q,now);
assert.equal(p.statements.length,1);
const dec=p.statements[0],jan=p.current,life=p.lifetime;
assert.deepEqual([dec.realized,dec.unrealized,dec.gain,dec.basis,dec.comparableUnits,dec.partial],[400,-200,200,18600,190,false]);
assert.equal(dec.pct,200/18600*100);assert.equal(dec.closeAt,dclose);assert.equal(dec.observedAt,dclose-60000);
assert.deepEqual([jan.realized,jan.unrealized,jan.gain,jan.basis,jan.comparableUnits,jan.partial],[750,2400,3150,21200,210,false]);
assert.deepEqual([life.realized,life.unrealized,life.gain,life.basis,life.comparableUnits,life.partial],[150,3200,3350,25400,250,false]);
assert.equal(life.gain,dec.gain+jan.gain);assert.equal(jan.pct,3150/21200*100);
const future=structuredClone(l);future.events["r:future"]=grant(id,"long",123,ref(159,25,now+60000),now+60000);assert.deepEqual(accountPerformance(future,id,q,now),p);
const beforeRollover=accountPerformance(l,id,{...q,season:158,observedAt:dclose,market:{price:120},inverse:{season:158,observedAt:dclose,seriesId:decInverse,price:80},continuity:{seasons:[158],closes:[]}},dclose);assert.equal(beforeRollover.current.gain,dec.gain);assert.equal(beforeRollover.current.basis,dec.basis);
const stale=accountPerformance(l,id,{...q,observedAt:now-121000},now);assert.equal(stale.current.realized,750);assert.equal(stale.current.unrealized,null);assert.equal(stale.current.gain,750);assert.equal(stale.current.basis,4000);assert(stale.current.partial);assert.equal(stale.lifetime.gain,150);assert(stale.lifetime.partial);assert.deepEqual(stale.statements,p.statements);
const gap=accountPerformance(l,id,{...q,continuity:{seasons:[158,159],closes:[{...closes[0],nextSeriesId:"159:unlinked"}]}},now);assert.equal(gap.current.realized,null);assert(gap.current.partial);assert(gap.lifetime.partial);assert.deepEqual(gap.statements[0].gain,p.statements[0].gain);
const noClose=accountPerformance(l,id,{...q,continuity:{seasons:[159],closes:[]}},now);assert(noClose.current.partial);assert.equal(noClose.current.unrealized,1600);assert.equal(noClose.current.realized,null);assert.equal(noClose.current.gain,1600);assert.equal(noClose.current.basis,6800);assert.equal(noClose.statements.length,0);
const pending=accountPerformance(l,id,{...q,season:158,observedAt:dclose,market:{price:120},inverse:{season:158,observedAt:dclose,seriesId:decInverse,price:80},continuity:{closes:[{...closes[0],openedAt:null,nextSeriesId:null}]}},dclose+1000);assert.equal(pending.current.season,159);assert.equal(pending.current.gain,null);assert.equal(pending.statements[0].gain,200);
// A single switch can consume lots with different bases. Do not turn an
// unavailable old leg into zero or rely on aggregate sourceAverage/sourcePct.
const mixed={version:1,events:{
 "r:old":grant(id,"long",10,ref(157,50,t1),t1),
 "r:new":grant(id,"long",20,ref(158,100,t2),t2),
},switches:[{id:"s:mixed_lots_000001",uid:id,from:"long",to:"inverse",units:15,at:s1,sourceQuote:ref(158,130,s1),sourceAverage:1,sourcePct:999,reference:ref(158,90,s1,"inverse"),consumed:[{lotId:"r:old",units:10,reference:ref(157,50,t1)},{lotId:"r:new",units:5,reference:ref(158,100,t2)}]}]};
const mix=accountPerformance(mixed,id,{...q,season:158,observedAt:dclose,market:{price:110},inverse:{season:158,seriesId:decInverse,observedAt:dclose,price:100},continuity:{closes:[]}},dclose);
assert.deepEqual([mix.lifetime.realized,mix.lifetime.unrealized,mix.lifetime.gain,mix.lifetime.basis,mix.lifetime.realizedMissing,mix.lifetime.partial],[150,300,450,3350,10,true]);
assert.deepEqual([mix.current.gain,mix.current.basis,mix.current.realizedMissing],[450,3350,10]);
const rows=adminRows(l,q,now);assert.deepEqual(rows.find(x=>x.uid===id).performance,p);
assert(renderAdmin(l,q).includes("個人績效（模擬點）"));
assert.equal(JSON.stringify(l),immutable,"entire immutable ledger unchanged");
const secret=Buffer.alloc(32,9),pk="A".repeat(43),cid="B".repeat(30),feed=holderFeed(secret,l,q,{publicKey:pk,clientId:cid,now});
assert(!JSON.stringify(feed).includes("owner"));const record=feed.records.find(r=>r.hash===lookupHash(holderCode(secret,id)));
const b=Buffer.from(record.twitchData,"base64url"),cipher=createDecipheriv("aes-256-gcm",twitchKey(createHash("sha256").update(pk).digest("hex"),id),Buffer.from(record.twitchIv,"base64url"));cipher.setAuthTag(b.subarray(-16));
const payload=JSON.parse(Buffer.concat([cipher.update(b.subarray(0,-16)),cipher.final()]).toString());assert.deepEqual(payload.performance,p);assert(!JSON.stringify(payload).includes(other));assert(!JSON.stringify(payload).includes(id));
assert.equal(payload.total.units,160);
console.log("PASS V26 exact partial switch realization, next-month opening marks, linked lineage, no archived lookahead, pending/stale/gap partials, immutable ledger, encrypted scoped viewer performance");

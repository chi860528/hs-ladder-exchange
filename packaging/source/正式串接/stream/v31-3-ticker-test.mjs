import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const html=readFileSync(new URL("ticker.html",import.meta.url),"utf8"),script=html.match(/<script>([\s\S]+)<\/script>/)[1];
const source="official-ladder-v1",now=Date.now(),dt=new Date(now+28800000),season=159+12*(dt.getUTCFullYear()-2027)+dt.getUTCMonth(),q={source,season,observedAt:now,quoteAt:now,market:{price:151.8},inverse:{price:97.2,baseLong:151,basePrice:98,longDayChange:.53,dayChange:-.82,seriesId:"series"}};
class E{
 constructor(){this.children=[];this.textContent="";this.className="";this.dataset={};this.hidden=false;this.classes=new Set();this.parentElement={className:""};this.classList={toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k),add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)}}
 append(...xs){this.children.push(...xs)}replaceChildren(){this.children=[]}setAttribute(k,v){this[k]=v}
}
async function page(search="",data={quote:q,fresh:true,points:[]}){
 const nodes=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()])),row=new E(),document={getElementById:id=>nodes.get(id),createElementNS:()=>new E(),querySelector:()=>row};
 let payload=data,error=false,url;
 const ctx={document,location:{search},URLSearchParams,Intl,Date,Math,Number,fetch:async(path,opts)=>{url=path;if(error)throw Error("network");return {ok:true,json:async()=>payload}},setInterval:()=>{}};
 runInNewContext(script,ctx);
 await new Promise(r=>setImmediate(r));
 return {nodes,row,ctx,url,set:d=>payload=d,fail:()=>error=true,refresh:()=>runInNewContext("refresh()",ctx)};
}
const formatClock=t=>new Intl.DateTimeFormat("zh-TW",{timeZone:"Asia/Taipei",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(new Date(t));
const formal={source,phase:"listed",status:"fresh",seriesId:"NAGI2-IPO-2027",price:55.08,pct:(55.08/54.08-1)*100,observedAt:now};
const pending={source,phase:"pre-ipo",status:"pending",price:54.08,pct:0,observedAt:now}; // indication is deliberately non-zero
const all={source,quote:q,fresh:true,points:[],nagi2:formal};
const a=await page("",all);
assert.equal(a.url,"/api/ticker");
for(const id of ["long","inverse","leveraged"])assert.equal(a.nodes.get(id).hidden,false);
assert(html.includes("● 皓賢正2")&&html.includes("NAGIL ·")&&html.includes(".row{width:245px"));
assert.equal(a.nodes.get("longArrow").textContent,"▲");assert.equal(a.nodes.get("inverseArrow").textContent,"▼");
assert.equal(a.nodes.get("leveragedPrice").textContent,"55.08");
assert.equal(a.nodes.get("leveragedDay").textContent,"+1.00 (+1.85%)");assert.equal(a.nodes.get("leveragedArrow").textContent,"▲");
assert(a.nodes.get("leveragedPrice").className.includes("up"));
assert(a.nodes.get("leveragedTime").textContent.startsWith("NAGIL · ")&&!a.nodes.get("leveragedTime").textContent.endsWith("—"));
assert(!a.nodes.get("leveraged").classes.has("stale"));
a.set({...all,quote:{...q,observedAt:now-50000,quoteAt:now-1000}});await a.refresh();
assert.equal(a.nodes.get("longTime").textContent,"NAGI · "+formatClock(now-1000));
assert.equal(a.nodes.get("inverseTime").textContent,"NAGIR · "+formatClock(now-1000));
a.set({...all,nagi2:{...formal,price:53.08,pct:(53.08/54.08-1)*100}});await a.refresh();
assert.equal(a.nodes.get("leveragedDay").textContent,"-1.00 (-1.85%)");assert.equal(a.nodes.get("leveragedArrow").textContent,"▼");assert(a.nodes.get("leveragedPrice").className.includes("down"));
a.set({...all,fresh:false});await a.refresh();
assert(a.nodes.get("long").classes.has("stale"));assert(!a.nodes.get("leveraged").classes.has("stale"),"leveraged freshness must be independent");
a.set({...all,nagi2:{...formal,status:"stale"}});await a.refresh();
assert.equal(a.nodes.get("leveragedPrice").textContent,"55.08");assert.equal(a.nodes.get("leveragedDay").textContent,"行情暫停");assert.equal(a.nodes.get("leveragedArrow").textContent,"");assert(a.nodes.get("leveraged").classes.has("stale"));
a.set({...all,quote:{...q,quoteAt:now-9*60000},nagi2:{...formal,observedAt:now-9*60000}});await a.refresh();assert.equal(a.nodes.get("leveragedDay").textContent,"行情暫停");
a.set({...all,nagi2:pending});await a.refresh();assert.equal(a.nodes.get("leveragedPrice").textContent,"—");assert.equal(a.nodes.get("leveragedDay").textContent,"尚未上市");assert.equal(a.nodes.get("leveragedArrow").textContent,"");
a.set({...all,nagi2:{...formal,seriesId:"indicative",phase:"listed"}});await a.refresh();assert.equal(a.nodes.get("leveragedPrice").textContent,"—");
a.set({...all,nagi2:undefined});await a.refresh();assert.equal(a.nodes.get("leveragedPrice").textContent,"—");assert.equal(a.nodes.get("leveragedDay").textContent,"報價待更新");
a.set({...all,nagi2:{...formal,pct:null}});await a.refresh();assert.equal(a.nodes.get("leveragedDay").textContent,"漲跌待定");assert.equal(a.nodes.get("leveragedArrow").textContent,"");
a.set(all);await a.refresh();a.fail();await a.refresh();for(const id of ["long","inverse","leveraged"]){assert.equal(a.nodes.get(id+"Day").textContent,id==="leveraged"?"末筆 · 待同步":"行情未連線");assert(a.nodes.get(id).classes.has("stale"));assert.equal(a.nodes.get(id+"Arrow").textContent,"")}
for(const [query,expected] of [["?instrument=long","long"],["?instrument=inverse","inverse"],["?instrument=NAGIL","leveraged"],["?instrument=nagi2","leveraged"],["?instrument=leveraged&spark=line","leveraged"]]){
 const p=await page(query,all);for(const id of ["long","inverse","leveraged"])assert.equal(p.nodes.get(id).hidden,id!==expected);
 assert(p.nodes.get("leveraged").classes.has("no-spark"),"never fabricate leveraged series");
}
const wrong=await page("",{...all,source:"legacy",quote:{...q,market:{price:180.21},inverse:{...q.inverse,price:80.55}}});
for(const id of ["long","inverse","leveraged"])assert.equal(wrong.nodes.get(id+"Price").textContent,"—");
const mixed=await page("",{...all,nagi2:{...formal,observedAt:now-5000}});
assert.equal(mixed.nodes.get("leveragedPrice").textContent,"—");
console.log("PASS V33.3 ticker: all 3 rows, formal/listed-only NAGIL, pending, fresh/stale, partial pct, fallback, independent freshness, symbol query aliases and compact markup");

const liveRank=await page("",{...all,quote:{...q,primaryRegion:"AP",rank:1}});
assert.equal(liveRank.nodes.get("srcMark").textContent,"已上市 AP #1");
liveRank.set({source,fresh:false,quote:null,nagi2:{source,phase:"unknown",status:"unavailable",price:null}});
await liveRank.refresh();assert.equal(liveRank.nodes.get("srcMark").textContent,"待更新");
assert.equal(liveRank.nodes.get("leveragedDay").textContent,"末筆 · 待同步");
liveRank.fail();await liveRank.refresh();assert.equal(liveRank.nodes.get("srcMark").textContent,"未連線");

assert.equal(a.nodes.get("leveragedPrice").textContent,"55.08");
const partial=await page("",all);
partial.set({...all,nagi2:{...formal,observedAt:now-5000,price:88}});
await partial.refresh();
assert.equal(partial.nodes.get("leveragedPrice").textContent,"55.08");
assert.equal(partial.nodes.get("leveragedDay").textContent,"末筆 · 待同步");
assert.equal(partial.nodes.get("leveragedTime").textContent,"NAGIL · "+formatClock(now));
assert.equal(partial.nodes.get("leveragedArrow").textContent,"");
partial.ctx.Date=class extends Date {static now(){return now+100001}};
await partial.refresh();
assert.equal(partial.nodes.get("leveragedPrice").textContent,"—");
partial.set({...all,quote:{...q,quoteAt:now+100000},nagi2:{...formal,price:56.19,observedAt:now+100000}});
await partial.refresh();
assert.equal(partial.nodes.get("leveragedPrice").textContent,"56.19");
assert(!partial.nodes.get("leveraged").classes.has("stale"));

const extraKeys=["JS5","SHAXY","TW10"];
const trials={asOf:now,ladderAt:now,products:Object.fromEntries(extraKeys.map(k=>[k,{
 symbol:k,phase:"pre-ipo",status:"pending",price:null,listing:null,at:null,asOf:now,ladderAt:now,regions:{},history:[],
 ...(k==="TW10"?{size:10,selectionWaiting:true,candidatesCurrent:true,candidateSeason:season,candidateCount:5,coverage:0}:{lookup:k==="JS5"?"js5":"Shaxy"})
}]))};
const screens=await page("?view=extra",trials);
assert.equal(screens.url,"/api/products");
for(const id of ["long","inverse","leveraged"])assert(screens.nodes.get(id).hidden);
for(const k of extraKeys){
 assert(!screens.nodes.get(k).hidden);
 assert.equal(screens.nodes.get(k+"Price").textContent,"100.00");
 assert.equal(screens.nodes.get(k+"Day").textContent,"試撮基準");
 assert.equal(screens.nodes.get(k+"Arrow").textContent,"");
}
const broken=structuredClone(trials);
broken.products.TW10.candidatesCurrent=false;broken.products.SHAXY.price=108;
screens.set(broken);await runInNewContext("refreshExtra()",screens.ctx);
for(const k of ["SHAXY","TW10"])assert.equal(screens.nodes.get(k+"Price").textContent,"—");
assert.equal(screens.nodes.get("JS5Price").textContent,"100.00");
const listed=structuredClone(trials);
for(const k of extraKeys){
 const at=now-600000;
 Object.assign(listed.products[k],{price:102.5,prevClose:100,phase:"listed",status:"active",at:now,quoteSeason:season,listing:{at,initialPrice:100,season,seriesId:k+":"+at},history:[{at,v:100},{at:now,v:102.5}]});
}
const {projectObsProducts}=await import("./obs-products.mjs");
screens.set(projectObsProducts(listed));await runInNewContext("refreshExtra()",screens.ctx);
for(const k of extraKeys){
 assert.equal(screens.nodes.get(k+"Price").textContent,"102.50");
 assert.equal(screens.nodes.get(k+"Day").textContent,"+2.50 (+2.50%)");
 assert.equal(screens.nodes.get(k+"Arrow").textContent,"▲");
 const one=await page("?instrument="+k,listed);
 for(const sym of ["long","inverse","leveraged",...extraKeys])assert.equal(one.nodes.get(sym).hidden,sym!==k);
}
const six=await page("?layout=grid",all);
assert(six.row.classes.has("grid"));
six.set(listed);await runInNewContext("refreshExtra()",six.ctx);
six.fail();await runInNewContext("refreshExtra()",six.ctx);
assert.equal(six.nodes.get("JS5Day").textContent,"行情未連線");
assert.equal(six.nodes.get("leveragedPrice").textContent,"55.08");
const cold=await page("?instrument=NAGIL",{source,fresh:false,quote:null});
assert.equal(cold.nodes.get("leveragedPrice").textContent,"—");
assert.equal(cold.nodes.get("leveragedDay").textContent,"報價待更新");
console.log("PASS six OBS rows, trial and listed prices, projection, malformed data, isolated feeds, single symbols, bounded hold, recovery and grid");

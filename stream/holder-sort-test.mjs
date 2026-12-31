import assert from "node:assert/strict";
import {runInNewContext} from "node:vm";
import {adminRows,renderAdmin} from "./twitch-admin.mjs";
import {newLedger} from "./ledger.mjs";
const l=newLedger(),now=Date.now(),q={region:"GLOBAL",player:"Nagitololz",rank:20,season:158,observedAt:now,quoteAt:now,isFallback:false,fundamentalPrice:110,market:{price:110},primaryRegion:"AP",includedRegions:["AP"],inverse:{price:90,seriesId:"158:123",season:158,observedAt:now}};
function add(uid,id,count,basis,side="long",season=158,state="granted"){
 l.events["r:"+id]={uid,alias:"holder "+uid,units:count,instrument:side,state,seenAt:now,fulfilledAt:now,reference:{price:basis,rank:20,season,observedAt:now,...(side==="inverse"?{seriesId:"158:123"}:{})}};
}
add("1","profit",50,10); // +5000, +1000%
add("2","loss",100,120); // -1000
add("3","flat",30,110); // zero
add("4","partial",1,1);add("4","old",1000,10,"long",157); // show partial, never rank
add("5","missing",2000,50,"long",157); // missing
add("6","pending",50000,100,"long",158,"pending"); // no shares
add("7","inverse",80,50,"inverse"); // +3200, +80%
const before=JSON.stringify(l),names=new Map(Array.from({length:7},(_,i)=>[String(i+1),{login:"account_"+(i+1),display:i===0?"中文股東":"name "+(i+1)}]));
const html=renderAdmin(l,q,{names,controlKey:"synthetic-private-key"});
const source=html.match(/<script>([\s\S]+)<\/script>/)[1];
assert(html.includes("股東樞紐")&&html.includes("持倉報酬率")&&html.includes("未完整估值"));
assert(html.includes('/admin/switch'),"private switch form preserved");
assert.equal(JSON.stringify(l),before);
class E{
 constructor(dataset={}){this.dataset=dataset;this.events={};this.hidden=false;this.value="";this.open=false}
 addEventListener(n,fn){(this.events[n]??=[]).push(fn)}
 event(n,extra={}){for(const fn of this.events[n]||[])fn({target:this,...extra})}
 setAttribute(n,x){this[n]=x}
}
const attrs=s=>Object.fromEntries([...s.matchAll(/data-([\w-]+)="([^"]*)"/g)].map(m=>[m[1].replace(/-([a-z])/g,(_,x)=>x.toUpperCase()),m[2]]));
const rows=[...html.matchAll(/<details ([^>]+)>/g)].map(m=>new E(attrs(m[1])));
const sortBtns=[...html.matchAll(/<button[^>]*data-holder-sort="[^"]+"[^>]*>/g)].map(m=>new E(attrs(m[0])));
const filterBtns=[...html.matchAll(/<button[^>]*data-holder-filter="[^"]+"[^>]*>/g)].map(m=>new E(attrs(m[0])));
assert.equal(sortBtns.length,12);assert.equal(filterBtns.length,5);assert.equal(rows.length,7);
const input=new E(),counter=new E(),rowParent={appendChild(row){rows.splice(rows.indexOf(row),1);rows.push(row)}};
const document={querySelector:s=>({"#search":input,"#rows":rowParent,"#holder-visible":counter})[s],querySelectorAll:s=>({"#rows details":rows,"[data-holder-sort]":sortBtns,"[data-holder-filter]":filterBtns,"form.switch":[]})[s]||[]};
runInNewContext(source,{document});
function order(){return rows.map(r=>r.dataset.search.match(/account_(\d+)/)[1])}
const sort=(key,dir)=>sortBtns.find(b=>b.dataset.holderSort===key&&b.dataset.direction===dir).event("click");
const filter=key=>filterBtns.find(b=>b.dataset.holderFilter===key).event("click");
const visible=()=>rows.filter(r=>!r.hidden).map(r=>r.dataset.search.match(/account_(\d+)/)[1]);
assert.deepEqual(order(),["5","4","2","7","1","3","6"]);
const profit=rows.find(r=>r.dataset.search.includes("account_1"));profit.open=true;
sort("unrealized","desc");assert.deepEqual(order().slice(0,4),["1","7","3","2"]);assert.deepEqual(order().slice(4).sort(),["4","5","6"]);assert(profit.open);
sort("unrealized","asc");assert.deepEqual(order().slice(0,4),["2","3","7","1"]);assert.deepEqual(order().slice(4).sort(),["4","5","6"]);
sort("returnPct","desc");assert.deepEqual(order().slice(0,4),["1","7","3","2"]);
sort("marketValue","desc");assert.deepEqual(order().slice(0,4),["2","7","1","3"]);
sort("marketValue","asc");assert.deepEqual(order().slice(0,4),["3","1","7","2"]);
sort("shares","asc");assert.deepEqual(order(),["6","3","1","7","2","4","5"]);
sort("inverse","desc");assert.equal(order()[0],"7");
filter("positive");assert.deepEqual(visible().sort(),["1","7"]);assert.equal(counter.textContent,"顯示 2／7 位");
filter("negative");assert.deepEqual(visible(),["2"]);
filter("flat");assert.deepEqual(visible(),["3"]);
filter("unknown");assert.deepEqual(visible().sort(),["4","5","6"]);
filter("all");
input.event("compositionstart");input.value="ㄓㄨㄥ";input.event("input",{isComposing:true});assert.equal(visible().length,7);
input.value="中文股東";input.event("compositionend");assert.deepEqual(visible(),["1"]);
filter("negative");assert.equal(visible().length,0);
filter("positive");assert.deepEqual(visible(),["1"]);
input.value="";input.event("input");assert.deepEqual(visible().sort(),["1","7"]);
assert.equal(sortBtns.filter(b=>b["aria-pressed"]==="true").length,1);
assert.equal(filterBtns.filter(b=>b["aria-pressed"]==="true").length,1);
assert.equal(JSON.stringify(l),before,"ledger untouched");
const stale=renderAdmin(l,{...q,observedAt:now-1000000});
assert([...stale.matchAll(/<details ([^>]+)>/g)].every(m=>attrs(m[1]).unrealized===""&&attrs(m[1]).returnPct===""));
console.log("PASS shareholder pivot: six metrics both directions, incomplete valuations at end, sign and IME filters combine, expanded forms preserved, ledger immutable");

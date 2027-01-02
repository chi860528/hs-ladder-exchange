import {readLocalPage} from "./views/local-pages.mjs";
import assert from "node:assert/strict";
import {newLedger,snapshot} from "./ledger.mjs";
import {adminRows,renderAdmin} from "./twitch-admin.mjs";
import {portfolioTotals} from "./valuation.mjs";
import {readFileSync} from "node:fs";
import {Script,runInNewContext} from "node:vm";
const now=Date.now(),l=newLedger(),q={region:"GLOBAL",player:"Nagitololz",season:158,rank:20,observedAt:now,quoteAt:now,isFallback:false,fundamentalPrice:110,market:{price:110},primaryRegion:"AP",includedRegions:["AP","US","EU"],inverse:{price:90,seriesId:"158:123",season:158,observedAt:now,longDayChange:10,dayChange:-10}};
function add(id,uid,units,price,instrument="long",season=158,seriesId="158:123",state="granted"){
 l.events["r:"+id]={uid,alias:"holder "+uid,units,instrument,state,seenAt:now,fulfilledAt:now,reference:{price,rank:20,season,observedAt:now,...(instrument==="inverse"?{seriesId}:{})}};
}
add("a","1",1000,100);add("b","1",100,100,"inverse");add("c","1",500,150,"long",157);add("d","2",50,100,"inverse",158,"158:old");add("pending","1",99,200,"long",158,undefined,"pending");
const before=JSON.stringify(l),long=snapshot(l,q,{now}),inv=snapshot(l,q,{now,instrument:"inverse"}),admin=adminRows(l,q);
assert.equal(long.portfolio.units,1500);assert.equal(long.portfolio.cost,175000);assert.equal(long.portfolio.marketValue,110000);assert.equal(long.portfolio.unvaluedUnits,500);assert.equal(long.portfolio.unrealized,10000);assert.equal(long.portfolio.pct,10);
assert.equal(inv.portfolio.marketValue,9000);assert.equal(inv.portfolio.unvaluedUnits,50);assert.equal(inv.portfolio.unrealized,-1000);
assert.equal(admin[0].portfolio.marketValue,119000);assert.equal(admin[0].portfolio.unrealized,9000);assert.equal(admin[0].portfolio.units,1600);assert.equal(admin[0].portfolio.valuedUnits,1100);assert.equal(admin[0].portfolio.cost,185000);
assert.equal(admin[0].positions.find(x=>x.season===157).marketValue,null);assert.equal(admin[1].portfolio.marketValue,null);
const stale=snapshot(l,{...q,observedAt:now-200000},{now});assert.equal(stale.portfolio.marketValue,null);assert.equal(stale.portfolio.unrealized,null);assert.equal(stale.portfolio.cost,175000);
assert.equal(portfolioTotals([]).marketValue,0);
const up=snapshot(l,{...q,market:{price:120}},{now});assert.equal(up.portfolio.marketValue,120000);assert.equal(up.units,long.units);assert.equal(up.portfolio.unrealized,20000);
const html=renderAdmin(l,q);assert(html.includes("全市場持倉市值")&&html.includes("持股成本（點）")&&html.includes("持股市值（點）")&&html.includes("119,000.00")&&html.includes("9,000.00")&&html.includes("1,100／1,600 股可估")&&html.includes("未能估值"));assert.equal(JSON.stringify(l),before);
assert(!JSON.stringify(long).includes('"uid"'));assert(!JSON.stringify(inv).includes('"uid"'));
for(let i=4;i<=30;i++)add("extra"+i,String(i),1,100);
const many=snapshot(l,q,{now});assert.equal(many.positions.length,20);assert.equal(many.portfolio.units,1527);assert.equal(many.portfolio.marketValue,112970);
// Exercise the actual local quote UI with a synthetic, valid current-price payload.
const page=readLocalPage("quotes.html");
class E{constructor(){this.children=[];this.textContent="";this.className="";this.dataset={};this.checked=true;this.hidden=false;this.classList={toggle(){},add(){},remove(){}}}append(...a){this.children.push(...a)}replaceChildren(){this.children=[]}setAttribute(k,v){this[k]=v}}
const nodes=new Map([...page.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()])),tabs=k=>[...page.matchAll(new RegExp("data-"+k+'="(\\d+)"',"g"))].map(m=>Object.assign(new E(),{dataset:{[k.replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]:m[1]}})),document={getElementById:k=>nodes.get(k),createElementNS:(ns,tag)=>Object.assign(new E(),{tag}),createElement:tag=>Object.assign(new E(),{tag}),querySelectorAll:k=>({"[data-min]":tabs("min"),"[data-session-days]":tabs("session-days")}[k]||[])};
const data={fresh:true,quote:q,points:[],connection:"fixture",regions:[],long, inverse:inv};
runInNewContext(page.match(/<script>([\s\S]+)<\/script>/)[1],{document,location:{href:"http://localhost:8789/quotes",search:""},history:{replaceState(){}},URL,URLSearchParams,Intl,Date,Number,Math,Map,fetch:async()=>({ok:true,json:async()=>data}),setInterval:()=>{},setTimeout,localStorage:{getItem:()=>null}});
await new Promise(r=>setTimeout(r,30));assert(nodes.get("holderValue").textContent.includes("110,000.00"));assert(nodes.get("holderValue").textContent.includes("1000")||nodes.get("holderValue").textContent.includes("1,000"));assert(nodes.get("holderValue").textContent.includes("部分"));
nodes.get("inverseBtn").onclick();assert(nodes.get("holderValue").textContent.includes("9,000.00"));assert(nodes.get("holderValue").textContent.includes("-1,000.00"));assert(nodes.get("holders").children.some(row=>row.children.some(cell=>cell.textContent==="9,000.00")));
const overlay=readFileSync(new URL("overlay.html",import.meta.url),"utf8");new Script(overlay.match(/<script>([\s\S]+)<\/script>/)[1]);assert(overlay.includes("持股市值（點）")&&overlay.includes("portfolioValue"));
for(const [side,fixture,value] of [["long",long,"110000.00"],["inverse",inv,"9000.00"]]){
 const els=new Map([...overlay.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()])),doc={getElementById:id=>els.get(id),createElement:tag=>Object.assign(new E(),{tag}),querySelector:()=>new E(),body:new E()};
 runInNewContext(overlay.replace('const MODE="site-demo";','const MODE="local-live";').match(/<script>([\s\S]+)<\/script>/)[1],{document:doc,location:{search:side==="inverse"?"?instrument=inverse":""},URLSearchParams,Date,Math,Number,JSON,Map,localStorage:{getItem:()=>null},fetch:async()=>({ok:true,json:async()=>fixture}),setInterval:()=>{}});
 await new Promise(r=>setTimeout(r,20));assert(els.get("portfolioValue").textContent.includes(value));assert(els.get("positions").children.some(row=>row.children.some(cell=>cell.textContent===value)));
}
console.log("PASS V23: priced quantities fixed, live simulated NAV & unrealized P/L, long/inverse separation, mixed basis and stale quote exclusions, all-holder aggregation despite row limit, private admin and both side UI, no ledger changes");

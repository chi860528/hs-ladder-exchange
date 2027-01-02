import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const DAY=86400000,TW=28800000,now=Date.now(),today=Math.floor((now+TW)/DAY)*DAY-TW;
class E{
 constructor(tag=""){this.tag=tag;this.children=[];this.textContent="";this.className="";this.dataset={};this.style={};this.classes=new Set();this.parentElement={className:""};this.classList={toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k),add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)}}
 append(...a){this.children.push(...a)}replaceChildren(){this.children=[]}setAttribute(k,v){this[k]=v}
}
function dom(html){const nodes=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()])),tabs=[...html.matchAll(/data-range="([^"]+)"/g)].map(m=>Object.assign(new E(),{dataset:{range:m[1]}})),row=new E();return {nodes,tabs,row,document:{body:new E(),getElementById:id=>nodes.get(id),createElementNS:(ns,tag)=>new E(tag),querySelector:()=>row,querySelectorAll:()=>tabs}}}
const mk=(s,t,bull,active,adv,dec,line,price=150)=>({season:158,t,long:price,audienceBreadth:{epochId:s,bull,bear:active-bull,neutral:0,active,advances:adv,declines:dec,line}});
const old=[mk("old",today-5*DAY,10,10,30,0,999,199),mk("old",today-DAY+3000,10,10,60,0,1000,190)];
const points=[...old,mk("current",today-4*DAY+1000,2,4,0,0,0,145),mk("current",today-3*DAY+1000,3,4,2,0,2,148),mk("current",today-2*DAY+1000,4,4,1,0,3,153),mk("current",today-DAY+1000,3,4,0,1,2,151),mk("current",today,2,4,0,1,1,150)];
const q={season:158,rank:18,quoteAt:now,observedAt:now,market:{price:150,breadth:{epochId:"current",bull:2,bear:2,neutral:0,active:4,all:8,line:1,advances:0,declines:1},crowd:{epochAt:today-4*DAY}},inverse:{seriesId:"series"}};
const data={fresh:true,quote:q,points:[],breadthPoints:points};
const html=readFileSync(new URL("trend.html",import.meta.url),"utf8"),d=dom(html);
let fetchResult=data;const ctx={document:d.document,location:{search:""},URLSearchParams,Intl,Date,Number,Math,fetch:async()=>({ok:true,json:async()=>fetchResult}),setInterval:()=>{}};
runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1],ctx);
await new Promise(r=>setTimeout(r,20));
assert.equal(d.nodes.get("avg5").textContent,"70.0%");assert.equal(d.nodes.get("avg3").textContent,"75.0%");assert.equal(d.nodes.get("yesterday").textContent,"75.0%");assert.equal(d.nodes.get("today").textContent,"50.0%");assert.equal(d.nodes.get("todayAdv").textContent,0);assert.equal(d.nodes.get("todayDec").textContent,1);assert.equal(d.nodes.get("todayNet").textContent,"-1");
assert.equal(d.nodes.get("marketBias").textContent,"目前多空：持平");assert.equal(d.nodes.get("priceNow").textContent,"150.00");assert.equal(d.nodes.get("audLine").textContent,"+1");
const path=d.nodes.get("audChart").children.filter(e=>e.tag==="path");assert.equal(path.length,2);assert(!path.some(e=>e.d.includes("NaN")));assert.equal(d.nodes.get("netChart").children.filter(e=>e.tag==="rect").length,4);
d.tabs.find(t=>t.dataset.range==="1").onclick();assert.equal(d.nodes.get("periodNet").textContent,"所選期間淨轉強：-1 次");assert.equal(d.nodes.get("netChart").children.filter(e=>e.tag==="rect").length,1);
d.tabs.find(t=>t.dataset.range==="day").onclick();assert.equal(d.nodes.get("periodNet").textContent,"所選期間淨轉強：+1 次");
const reset={fresh:true,quote:{...q,market:{...q.market,breadth:{...q.market.breadth,epochId:"new",active:0,bull:0,neutral:0,bear:0,line:0,advances:0,declines:0}}},points:[],breadthPoints:points};
runInNewContext("render("+JSON.stringify(reset)+")",ctx);assert.equal(d.nodes.get("avg3").textContent,"—");assert.equal(d.nodes.get("audLine").textContent,"0");assert.equal(d.nodes.get("marketBias").textContent,"等待人氣");assert.equal(d.nodes.get("audChart").children.filter(e=>e.tag==="path").length,0);
const ticker=readFileSync(new URL("ticker.html",import.meta.url),"utf8");assert(ticker.includes(".row{width:245px;"));assert(ticker.includes(".row.with-spark{width:300px}"));const q2={...q,market:{price:151.8},inverse:{price:97.23,baseLong:151.99,basePrice:97.11,longDayChange:-.13,dayChange:.13,seriesId:"s"}};
for(const search of ["","?spark=arrow","?spark=line"]){const t=dom(ticker);const tt=[{t:now,season:158,seriesId:"s",long:151.80,inverse:97.23},{t:now+1,season:158,seriesId:"s",long:151.79,inverse:97.24}];runInNewContext(ticker.match(/<script>([\s\S]+)<\/script>/)[1],{document:t.document,location:{search},URLSearchParams,Intl,Date,Number,Math,fetch:async()=>({ok:true,json:async()=>({source:"official-ladder-v1",fresh:true,quote:{...q2,source:"official-ladder-v1"},points:tt})}),setInterval:()=>{}});await new Promise(r=>setTimeout(r,20));assert.equal(t.nodes.get("longArrow").textContent,"▼");assert.equal(t.nodes.get("inverseArrow").textContent,"▲");assert.equal(t.nodes.get("long").classes.has("no-spark"),search!=="?spark=line");assert.equal(t.row.classes.has("with-spark"),search==="?spark=line")}
console.log("PASS V16 radar/OBS: epoch-isolated dual axes, net bars, daily 3/5-day observations and reset behavior; default compact arrow overlay, opt-in sparkline");

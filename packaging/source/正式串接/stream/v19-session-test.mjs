import {readLocalPage} from "./views/local-pages.mjs";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const D=86400000,S=300000,mid=Date.parse("2026-12-31T00:00:00+08:00"),t=mid+12*3600000;
class E{constructor(tag=""){this.tag=tag;this.children=[];this.textContent="";this.dataset={};this.classList={toggle(){}}}replaceChildren(){this.children=[]}append(...xs){this.children.push(...xs)}setAttribute(k,v){this[k]=v}getBoundingClientRect(){return {left:0,width:900}}}
const file=readFileSync(new URL("../public/scripts/session-chart.js",import.meta.url),"utf8"),nodes=new Map(["sessionChart","sessionDesc","sessionHover"].map(k=>[k,new E()])),document={getElementById:id=>nodes.get(id),createElementNS:(ns,tag)=>new E(tag),querySelectorAll:()=>[]},ctx={document,Number,Math,Date,Intl,Map,Set};
runInNewContext(file,ctx);
const feed={quoteAt:t+9*S,daily:[{t:mid-D,side:"long",c:100},{t:mid-D,side:"inverse",c:100}],intraday:[[t,99,101,100,20],[t+S,101,99,1,1],[t+2*S,100.5,99.5,1,1],[t+8*S,100,100,null,0],[t+9*S,99.5,100.5,1,1]]};
ctx.feed=feed;runInNewContext('sessionDays=5;renderSessionChart(feed,"long")',ctx);
const svg=nodes.get("sessionChart").children,role=k=>svg.filter(e=>e["data-role"]===k),g=runInNewContext("sessionHover",ctx);
const lines=role("price-line");assert.equal(lines.length,3);assert.deepEqual(lines.map(e=>e.stroke),["#37cfb0","#ff637d","#37cfb0"]);
assert.equal(lines[0].points.split(" ").at(-1),lines[1].points.split(" ")[0],"crossing is split at identical baseline geometry");
assert.equal(role("price-area").length,3);assert(role("price-area").every(e=>e["fill-opacity"]===.16));
assert.equal(role("observation-mean").length,1);assert.equal((role("observation-mean")[0].d.match(/M/g)||[]).length,2,"mean line must not bridge missing intervals");
assert.deepEqual(Array.from(g.mean,p=>p[1]),[99,100,100.16666666666667,100.125,100],"mean is unweighted cumulative observations, not volume-weighted");
assert.equal(role("extreme").length,2);
assert(svg.some(e=>e.textContent==="高 101.00")&&svg.some(e=>e.textContent==="低 99.00"));
assert.equal(svg.filter(e=>e.tag==="rect").length,4,"only positive actual recognized volume bars");
assert(svg.some(e=>e.textContent.includes("非 VWAP")));
const summary=nodes.get("sessionHover").textContent;assert(summary.includes("觀測均價 100.00"));assert(summary.includes("103 股（部分）"));
nodes.get("sessionChart").onpointermove({clientX:g.X(t+S)});assert(nodes.get("sessionHover").textContent.includes("觀測均價 100.00"));
nodes.get("sessionChart").onpointermove({clientX:g.X(t+5*S)});assert(nodes.get("sessionHover").textContent.includes("缺觀測"));
nodes.get("sessionChart").onpointerleave();assert.equal(nodes.get("sessionHover").textContent,summary);
assert.equal(g.missingDays,4);
console.log("PASS V19 session: red/teal baseline strips, transparent area, real extrema, equal-weight mean separate from volume, missing intervals retained, actual-volume bars");

// A mixed session retains its old five-minute points, renders individual
// minute quotes and leaves the missing minute blank, including the mean.
const M=60000;
ctx.feed={quoteAt:t+10*M,minuteQuotes:true,points:[0,5,6,7,9,10].map((m,i)=>({t:t+m*M+1234,long:101+i,inverse:99-i}))};
ctx.feed.quoteAt+=1234;
runInNewContext('sessionDays=1;renderSessionChart(feed,"long")',ctx);
const minute=runInNewContext('sessionHover',ctx);
assert.equal(minute.rows.length,6);
assert.equal(minute.rows.at(-1)[0],ctx.feed.quoteAt);
assert.equal(minute.gapCount,1);
assert.match(nodes.get("sessionDesc").textContent,/分鐘報價 · 天梯每 5 分鐘擷取/);
const paths=nodes.get("sessionChart").children.filter(e=>e["data-role"]==="observation-mean");
assert.equal((paths[0].d.match(/M/g)||[]).length,2);
nodes.get("sessionChart").onpointermove({clientX:minute.X(t+8*M+1234)});
assert.match(nodes.get("sessionHover").textContent,/缺觀測/);
const page=readLocalPage("quotes.html");
assert(!page.includes("/* @include "));
for(const chart of ["inverse-reference","calendar-chart","history-chart","session-chart","market-view"]){
 const source=readFileSync(new URL("../public/scripts/"+chart+".js",import.meta.url),"utf8").trim();
 assert.equal(page.split(source).length,2,chart+" should be rendered exactly once");
}
console.log("PASS mixed five-minute and one-minute sessions, actual timestamps and missing-minute gap");

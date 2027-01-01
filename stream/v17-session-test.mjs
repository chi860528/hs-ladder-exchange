import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const H=3600000,D=86400000,S=300000,t=Date.parse("2026-12-31T13:22:00+08:00"),mid=Date.parse("2026-12-31T00:00:00+08:00"),first=Date.parse("2026-12-31T11:10:00+08:00"),last=Date.parse("2026-12-31T13:20:00+08:00");
class E{constructor(tag=""){this.tag=tag;this.children=[];this.textContent="";this.dataset={};this.classList={toggle(){}}}replaceChildren(){this.children=[]}append(...xs){this.children.push(...xs)}setAttribute(k,v){this[k]=v}getBoundingClientRect(){return {left:0,width:900}}}
const file=readFileSync(new URL("../public/scripts/session-chart.js",import.meta.url),"utf8"),nodes=new Map(["sessionChart","sessionDesc","sessionHover"].map(k=>[k,new E()])),document={getElementById:id=>nodes.get(id),createElementNS:(ns,tag)=>new E(tag),querySelectorAll:()=>[]},ctx={document,Number,Math,Date,Intl,Map,Set};
runInNewContext(file,ctx);
const draw=(days,feed,side="long")=>{ctx.feed=feed;ctx.side=side;runInNewContext("sessionDays="+days+";renderSessionChart(feed,side)",ctx);return runInNewContext("sessionHover",ctx)};
const feed={quoteAt:t,daily:[{t:mid-D,side:"long",c:151.79},{t:mid-D,side:"inverse",c:100.14}],intraday:[
 // A non-observation placeholder cannot expand the plotted extent.
 [mid-3*D,null,null,0,null],[first,151.80,100.12,10,3],[first+S,151.81,100.11,0,2],
 [last-S,151.82,100.10,6,5],[last,151.83,100.09,2,4]
]};
for(const days of [1,3,5]){
 const g=draw(days,feed);assert.equal(g.start,first-10*60000);assert.equal(g.end,mid+14*H);assert.equal(g.requestedStart,mid-(days-1)*D);assert.equal(g.missingDays,days-1);
 assert(g.X(first)<110&&g.X(last)>640,"real observations spread over chart, not compressed on right");
 assert(nodes.get("sessionDesc").textContent.includes("1/"+days+" 日有價格"));assert(nodes.get("sessionDesc").textContent.includes("價格實際觀測"));assert(nodes.get("sessionDesc").textContent.includes("前觀測日末價 12/30 151.79"));
 const polys=nodes.get("sessionChart").children.filter(e=>e.tag==="polyline");assert.equal(polys.length,2,"missing interval should not create joining line");
 const vol=nodes.get("sessionChart").children.filter(e=>e.tag==="rect");assert.equal(vol.length,3);
 const ys=polys.flatMap(e=>e.points.split(" ").map(p=>Number(p.split(",")[1])));assert(Math.max(...ys)-Math.min(...ys)<20,"tiny price changes should not fill entire y-axis");
 const middle=(first+last)/2;nodes.get("sessionChart").onpointermove({clientX:g.X(middle)});assert(nodes.get("sessionHover").textContent.includes("缺觀測"));nodes.get("sessionChart").onpointerleave();assert(nodes.get("sessionHover").textContent.includes("151.83"));
}
const inverse=draw(5,feed,"inverse");assert.equal(inverse.idx,2);assert(nodes.get("sessionDesc").textContent.includes("100.14"));assert(nodes.get("sessionHover").textContent.includes("100.09"));
const single=draw(5,{quoteAt:t,intraday:[[last,151.8,100,0,0]],daily:[]});assert(single.end-single.start>=H);assert(nodes.get("sessionDesc").textContent.replace(/\s+/g," ").includes("首筆觀測基準 12/31 13:20"));
const interior=draw(5,{quoteAt:t,intraday:[[last-2*D,150,100,0,0],[last-2*D+S,150.1,100,0,0],[last-S,151,101,0,0],[last,151.1,101.1,0,0]]});assert(interior.end-interior.start>2*D);assert.equal(interior.missingDays,3);assert.equal(nodes.get("sessionChart").children.filter(e=>e.tag==="polyline").length,2,"missing full interior day preserved");
console.log("PASS V17 session: 1/3/5-day selection preserves filter but actual coverage sets axis; placeholders excluded, gaps stay blank, baseline date, minimum scale, volume and inverse preserved");

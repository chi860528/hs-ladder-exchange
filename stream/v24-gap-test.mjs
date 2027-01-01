import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const S=300000,H=3600000,D=86400000,at=s=>Date.parse("2026-12-"+s+":00+08:00");
class E{constructor(tag=""){this.tag=tag;this.children=[];this.textContent="";this.dataset={};this.classList={toggle(){}}}replaceChildren(){this.children=[]}append(...xs){this.children.push(...xs)}setAttribute(k,v){this[k]=v}getBoundingClientRect(){return {left:0,width:900}}}
const file=readFileSync(new URL("../public/scripts/session-chart.js",import.meta.url),"utf8"),nodes=new Map(["sessionChart","sessionDesc","sessionHover"].map(k=>[k,new E()])),document={getElementById:id=>nodes.get(id),createElementNS:(ns,tag)=>new E(tag),querySelectorAll:()=>[]},ctx={document,Number,Math,Date,Intl,Map,Set};
runInNewContext(file,ctx);
const draw=(days,feed,side="long")=>{ctx.feed=feed;ctx.side=side;runInNewContext("sessionDays="+days+";renderSessionChart(feed,side)",ctx);return runInNewContext("sessionHover",ctx)};
const first=at("30T21:20"),last1=at("30T23:30"),first2=at("31T15:00"),last=at("31T16:15"),rows=[];
for(let t=first;t<=last1;t+=S){if(t===at("30T22:00")||t===at("30T22:05")||t===at("30T22:10"))continue;rows.push([t,153.5-(t-first)/H,97+(t-first)/H,20,2])}
for(let t=first2;t<=last;t+=S)rows.push([t,149.4+(t-first2)/H,101-(t-first2)/H,3,7]);
const before=JSON.stringify(rows),feed={quoteAt:last+S,daily:[],intraday:[[first-3*D,null,null,0,0],...rows,[at("31T10:00"),null,null,0,null]]};
for(const side of ["long","inverse"]){
 const g=draw(5,feed,side),svg=nodes.get("sessionChart").children,role=k=>svg.filter(e=>e["data-role"]===k);
 assert.equal(g.missingDays,3);assert.equal(g.rows.length,rows.length);
 assert.equal(g.axis.gaps.length,1);assert.equal(g.axis.gaps[0].from,last1);assert.equal(g.axis.gaps[0].to,first2);
 assert(g.X(last1)-g.X(first)>200,"first night's useful observations should use chart width");
 assert(g.X(last)-g.X(first2)>140,"today's useful observations should use chart width");
 assert(g.X(first2)-g.X(last1)<100,"multi-hour missing period should be compressed");
 assert(Math.abs((g.X(rows[1][0])-g.X(rows[0][0]))-(g.X(last)-g.X(last-S)))<1e-6,"recorded periods retain the same rate of time");
 assert(Math.abs(g.axis.unproject(g.X(first2))-first2)<1);
 assert.equal(role("session-break").length,1);assert.equal(role("session-gap-label").length,1);
 assert(nodes.get("sessionDesc").textContent.includes("2/5 日有價格，缺 3 日"));
 assert(nodes.get("sessionDesc").textContent.includes("非等距時間軸"));
 const gapMid=(g.X(last1)+g.X(first2))/2;
 nodes.get("sessionChart").onpointermove({clientX:gapMid});
 assert(nodes.get("sessionHover").textContent.includes("缺觀測／壓縮時間缺口"));
 nodes.get("sessionChart").onpointermove({clientX:g.X(last)});
 assert(nodes.get("sessionHover").textContent.includes(side==="long"?"150.65":"99.75"));
 nodes.get("sessionChart").onpointermove({clientX:g.X(at("30T22:05"))});
 assert(nodes.get("sessionHover").textContent.includes("缺觀測"));
 assert.equal((role("observation-mean")[0].d.match(/M/g)||[]).length,3,"mean never bridges missing intervals");
 assert.equal(svg.filter(e=>e.tag==="rect").length,rows.length,"actual volume bars only");
 const boundaries=[g.X(at("30T21:55")),g.X(at("30T22:15")),g.X(last1),g.X(first2)];
 for(const line of role("price-line")){
  const xx=line.points.split(" ").map(p=>+p.split(",")[0]);
  assert(!(Math.min(...xx)<=boundaries[0]&&Math.max(...xx)>=boundaries[1]),"short gap not connected");
  assert(!(Math.min(...xx)<=boundaries[2]&&Math.max(...xx)>=boundaries[3]),"long gap not connected");
 }
}
assert.equal(JSON.stringify(rows),before);
console.log("PASS V24 five-day compressed missing intervals, exact real-time hover, honest short and long gaps, preserved observations and volume, both sides");

import assert from "node:assert/strict";
import {intradaySeries,breadthPoints} from "./intraday.mjs";
import {makePublicFeed,cleanPublicFeed} from "./public-feed.mjs";
import {readFileSync} from "node:fs";
import {Script,runInNewContext} from "node:vm";
const t=Date.parse("2026-12-31T01:15:00+08:00"),q={quoteAt:t,observedAt:t,season:158,inverse:{seriesId:"s",price:97},market:{price:152}};
const qpoint=(t,long,inverse,a)=>({t,season:158,long,inverse,seriesId:"s",audienceBreadth:{epochId:"e",bull:2,bear:1,neutral:0,active:3,all:4,advances:a,declines:0,line:a}});
const state={points:[qpoint(t-300000,153,96,1),qpoint(t-240000,152.5,96.5,2),qpoint(t,152,97,0)],dailyBars:[]},activity={volumes:{5:[{t:t-300000,long:{volume:100},inverse:{volume:20}}]},sides:{long:{volume:100},inverse:{volume:20}}};
const series=intradaySeries(q,state,activity);assert.deepEqual(series,[[t-300000,152.5,96.5,100,20],[t,152,97,0,0]]);const bs=breadthPoints(state,q);assert.equal(bs[0].audienceBreadth.advances,3);assert.equal(bs[0].audienceBreadth.line,2);
const f=makePublicFeed(q,state,[],activity,null,true,series);assert.deepEqual(f.intraday,series);assert.equal(cleanPublicFeed({...f,intraday:[[t,152,97,0,0,"secret"]]}).intraday[0].length,5);
const big=cleanPublicFeed({...f,points:Array.from({length:1000},(_,i)=>({t:t-i,long:152.123456789,inverse:97.123456789})),daily:Array.from({length:500},(_,i)=>({t:t-i*86400000,side:i%2?"long":"inverse",o:150.123456789,h:160.123456789,l:149.123456789,c:151.123456789})),intraday:Array.from({length:1440},(_,i)=>[t-i*300000,152.123456789,97.123456789,1000,1000])});assert(Buffer.byteLength(JSON.stringify(big))<260000);
const file=readFileSync(new URL("../public/scripts/session-chart.js",import.meta.url),"utf8");new Script(file);
class E{constructor(){this.children=[];this.textContent="";this.dataset={};this.classList={toggle(){}}}replaceChildren(){this.children=[]}append(...x){this.children.push(...x)}setAttribute(k,v){this[k]=v}}
const nodes=new Map(["sessionChart","sessionDesc","sessionHover"].map(k=>[k,new E()]));const document={getElementById:k=>nodes.get(k),createElementNS:()=>new E(),querySelectorAll:()=>[]};runInNewContext(file+'\nrenderSessionChart(feed,"long")',{document,feed:f,Number,Math,Date,Intl,Map});assert(nodes.get("sessionChart").children.length>10);assert(nodes.get("sessionDesc").textContent.includes("5分鐘"));assert(nodes.get("sessionHover").textContent.includes("152.00"));
console.log("PASS V16 session observations, aggregate volume, account breadth events, public size/allowlist, session chart DOM");

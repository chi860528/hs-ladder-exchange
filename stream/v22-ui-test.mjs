import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {newLedger} from "./ledger.mjs";
import {newInverse} from "./inverse.mjs";
import {projectMarket} from "./execution.mjs";
import {sentimentEpoch} from "./sentiment.mjs";
const t=Date.parse("2026-12-31T12:00:00+08:00"),raw={region:"GLOBAL",player:"Nagitololz",rank:20,season:158,observedAt:t,isFallback:false,fundamentalPrice:100,primaryRegion:"AP",includedRegions:["AP","US","EU"]};
const l=newLedger(),epoch=sentimentEpoch(l,t).id;
function add(id,side,units){l.events[id]={uid:id,alias:id,instrument:side,units,state:"granted",reference:{price:100,season:158,observedAt:t},fulfilledAt:t,referenceAt:t,sentimentEpoch:epoch}}
add("a","long",1000); for(let i=0;i<10;i++)add(String(i),"inverse",100);
const projected=projectMarket(l,raw,null,newInverse(),{now:t,model:"v22"});assert(Math.abs(projected.quote.market.price-98.84615384615384)<1e-9);
const q=projected.quote;q.market.modelChangedToday=true;q.market.modelTransitionAt=t;
const html=readFileSync(new URL("quotes.html",import.meta.url),"utf8");
class E{constructor(){this.children=[];this.textContent="";this.className="";this.dataset={};this.checked=true;this.hidden=false;this.classList={toggle(){},add(){},remove(){}}}append(...a){this.children.push(...a)}replaceChildren(){this.children=[]}setAttribute(k,v){this[k]=v}}
const nodes=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()])),tabs=k=>[...html.matchAll(new RegExp("data-"+k+'="(\\d+)"',"g"))].map(m=>Object.assign(new E(),{dataset:{[k.replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]:m[1]}})),document={getElementById:k=>nodes.get(k),createElementNS:(ns,tag)=>Object.assign(new E(),{tag}),createElement:tag=>Object.assign(new E(),{tag}),querySelectorAll:k=>({"[data-min]":tabs("min"),"[data-session-days]":tabs("session-days")}[k]||[])};
const data={fresh:true,quote:q,points:projected.state.points,connection:"fixture",regions:[],activity:{sides:{long:{volume:1000,claim:1000,buy:1000,sell:0},inverse:{volume:1000,claim:1000,buy:1000,sell:0}},events:11,total:2000,recent:[]},long:{holders:1,units:1000},inverse:{holders:10,units:1000}};
runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1],{document,location:{href:"http://localhost:8789/quotes",search:""},history:{replaceState(){}},URL,URLSearchParams,Intl,Date,Number,Math,Map,fetch:async()=>({ok:true,json:async()=>data}),setInterval:()=>{},setTimeout,localStorage:{getItem:()=>null}});
await new Promise(r=>setTimeout(r,30));
assert.equal(nodes.get("crowd").textContent,"-1.15%");assert.equal(nodes.get("flowAdj").textContent,"0");assert.equal(nodes.get("switchAdj").textContent,"0");assert(nodes.get("stanceAdj").textContent.includes("-23.08%"));assert(nodes.get("reason").textContent.includes("V22"));assert(!html.includes("上限3.5%"));
console.log("PASS V22 quote UI: equal raw shares can differ by weighted account pressure; displayed actual premium, true net shares, separate stance and V22 labels.");

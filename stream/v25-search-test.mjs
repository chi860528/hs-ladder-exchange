import assert from "node:assert/strict";
import {runInNewContext} from "node:vm";
import worker from "../scripts/test-worker.mjs";
import {renderAdmin} from "./twitch-admin.mjs";
import {newLedger,ingest} from "./ledger.mjs";

class Input{
 constructor(){this.value="";this.events={}}
 addEventListener(name,fn){(this.events[name]??=[]).push(fn)}
 event(name,opts={}){for(const fn of this.events[name]||[])fn({target:this,...opts})}
}
const page=await (await worker.fetch(new Request("https://test.local/stock/Nagitololz?archive=ap"))).text();
assert.match(page,/<input id="search" type="text" lang="zh-Hant" inputmode="text"/);
const body=page.match(/<script>([\s\S]+)<\/script>/)[1],fn=body.slice(body.indexOf("const normalizeStockSearch="),body.indexOf("function renderPins("));
const input=new Input(),table={children:[],replaceChildren(){this.children=[]},append(x){this.children.push(x)}};
const rows=[{rank:1,accountid:"Nagitololz"},{rank:2,accountid:"中文玩家"},{rank:3,accountid:"TestPlayer"}];
const ctx={document:{createElement:()=>({setAttribute(){}})},$:id=>id==="search"?input:table,rows,selected:null,meta:null,key:()=>"",latest:()=>[],P:()=>100,fmt:n=>String(n),signed:n=>String(n),tone:()=>"muted",cell:(tr,text)=>{if(typeof text==="string")tr.lastText=text;return {}},render(){}};
runInNewContext(fn+'\nbindStockSearch($("search"));renderRows()',ctx);
assert.equal(table.children.length,3);
input.event("compositionstart"); input.value="ㄏㄠ"; input.event("input",{isComposing:true});
assert.equal(table.children.length,3,"IME composition must not execute filtering");
runInNewContext("renderRows()",ctx);assert.equal(table.children.length,3,"polling redraw during composition retains last committed filter");
input.value="皓賢";input.event("compositionend"); assert.equal(table.children.length,1);
assert(runInNewContext('matchStockName("Nagitololz",committedStockSearch)',ctx));
input.value="中文玩家";input.event("input",{isComposing:false});assert.equal(table.children.length,1);
assert(runInNewContext('matchStockName("中文玩家",committedStockSearch)',ctx));
input.event("compositionstart");input.value="測試";input.event("keydown",{key:"Enter",isComposing:true,keyCode:229});assert.equal(table.children.length,1);
input.value="ＴＥＳＴ";input.event("compositionend");assert(runInNewContext('matchStockName("TestPlayer",committedStockSearch)',ctx));
input.value="";input.event("input");assert.equal(table.children.length,3);
const ledger=newLedger(),now=Date.now(),q={region:"AP",player:"Nagitololz",season:158,rank:19,observedAt:now,isFallback:false},cfg={rewardUnits:{a:10},broadcasterId:"123"};
ingest(ledger,{redemptionId:"r1",user:{id:"10"},reward:{id:"a"},broadcaster:{id:"123"},status:"FULFILLED"},cfg,q,now);
ingest(ledger,{redemptionId:"r2",user:{id:"20"},reward:{id:"a"},broadcaster:{id:"123"},status:"FULFILLED"},cfg,q,now);
const admin=renderAdmin(ledger,q,{names:new Map([["10",{login:"account_one",display:"中文股東"}],["20",{login:"account_two",display:"另一位觀眾"}]])});
assert.match(admin,/<input id="search" type="text" lang="zh-Hant" inputmode="text"/);
const details=[...admin.matchAll(/<details data-search="([^"]+)"/g)].map(m=>({dataset:{search:m[1]},hidden:false}));assert.equal(details.length,2);
const adminInput=new Input();
runInNewContext(admin.match(/<script>([\s\S]+)<\/script>/)[1],{document:{querySelector:()=>adminInput,querySelectorAll:q=>q==="#rows details"?details:[]}});
adminInput.event("compositionstart");adminInput.value="ㄓㄨㄥ";adminInput.event("input",{isComposing:true});assert(details.every(d=>!d.hidden));
adminInput.value="中文股東";adminInput.event("compositionend");assert.equal(details.filter(d=>!d.hidden).length,1);assert(!details.find(d=>d.dataset.search.includes("中文股東")).hidden);
adminInput.value="@ＡＣＣＯＵＮＴ＿ＴＷＯ";adminInput.event("input");assert(!details.find(d=>d.dataset.search.includes("account_two")).hidden);assert(details.find(d=>d.dataset.search.includes("account_one")).hidden);
adminInput.value="";adminInput.event("input");assert(details.every(d=>!d.hidden));
console.log("PASS V25 search: ordinary multilingual input; Chinese IME commit, no filtering during composition or refresh; aliases, full-width input and @username");

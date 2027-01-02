import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const html=readFileSync(new URL("page.html",import.meta.url),"utf8"),code=html.match(/<script>([\s\S]+)<\/script>/)[1];
new Function(code);
// Static mobile viewport contract: SVG labels no longer shrink below their
// native 10–13px scale. Scroll is on the chart wrapper, never the whole page.
assert.match(html,/id="sessionScroll" class="chart-scroll" tabindex="0" role="region"[^>]*><svg id="sessionChart"[^>]*tabindex="0"/);
assert.match(html,/id="historyScroll" class="chart-scroll" tabindex="0" role="region"[^>]*><svg id="chart"/);
assert.match(html,/\.chart-scroll\{overflow-x:auto;overflow-y:hidden/);
assert.match(html,/\.chart-scroll #sessionChart\{width:900px!important;min-width:900px/);
assert.match(html,/\.chart-scroll #chart\{width:1100px!important;min-width:1100px/);
assert(html.includes('data-chart-jump="sessionScroll"')&&html.includes('data-chart-jump="historyScroll"'));
class E{constructor(tag=""){this.tag=tag;this.children=[];this.textContent="";this.dataset={};this.classList={toggle(){}};this.clientWidth=320;this.scrollWidth=900;this.scrollLeft=0}replaceChildren(){this.children=[]}append(...xs){this.children.push(...xs)}setAttribute(k,v){this[k]=v}getBoundingClientRect(){return {left:0,width:900}}}
const nodes=new Map(["sessionChart","sessionDesc","sessionHover","sessionKeyboardStatus","sessionScroll","historyScroll","status"].map(k=>[k,new E()]));
nodes.get("historyScroll").scrollWidth=1100;
const $=id=>nodes.get(id),document={getElementById:$,createElementNS:(ns,tag)=>new E(tag),querySelectorAll:()=>[]},
ctx={document,$,Number,Math,Date,Intl,Map,Set,side:"long",minutes:1440,rangeDays:30,mode:"candle"};
const session=code.slice(code.indexOf("/* Reusable, read-only intraday observations."),code.indexOf("/* V19: desktop quote/K-line"));
const scroll=code.slice(code.indexOf('let marketViewMode="quote";'),code.indexOf("function marketURL("));
vm.createContext(ctx);vm.runInContext(session+"\n"+scroll,ctx);
const S=300000,start=Date.parse("2026-12-31T13:00:00+08:00"),feed={quoteAt:start+3*S,daily:[],intraday:[[start,100,101,1,2],[start+S,101,100,3,4],[start+3*S,103,98,2,1]]};ctx.feed=feed;
vm.runInContext('renderSessionChart(feed,"long");syncChartScroll()',ctx);
assert.equal($("sessionScroll").scrollLeft,580,"new mobile session starts at recent time");
$("sessionScroll").scrollLeft=105;vm.runInContext("syncChartScroll()",ctx);assert.equal($("sessionScroll").scrollLeft,105,"auto-refresh must not steal a swipe");
vm.runInContext("sessionDays=5;syncChartScroll()",ctx);assert.equal($("sessionScroll").scrollLeft,580,"new range focuses latest");
vm.runInContext('marketViewMode="kline";syncChartScroll()',ctx);assert.equal($("historyScroll").scrollLeft,780);
const graph=vm.runInContext("sessionHover",ctx),box=$("sessionChart"),hover=$("sessionHover");
const lastText=hover.textContent;
box.onclick({clientX:graph.X(start+S),clientY:160});assert(hover.textContent.includes("101.00 點"),"touch or mouse tap shows actual observation");
box.onpointermove({pointerType:"touch",clientX:graph.X(start),clientY:150});assert(hover.textContent.includes("101.00 點"),"touch pan is not hover");
let prevented=false;box.onkeydown({key:"Home",preventDefault(){prevented=true}});assert(prevented);assert(hover.textContent.includes("100.00 點"));assert($("sessionKeyboardStatus").textContent.includes("100.00 點"));
box.onkeydown({key:"ArrowRight",preventDefault(){}});assert(hover.textContent.includes("101.00 點"));
box.onkeydown({key:"End",preventDefault(){}});assert(hover.textContent.includes("103.00 點"));
box.onpointerleave({pointerType:"mouse"});assert.equal(hover.textContent,lastText);
const block=code.slice(code.indexOf("let marketLoading=false;"),code.indexOf('document.querySelectorAll("[data-main-days]")'));
let calls=0,fulfill=null,fail=null,renderCount=0;
const net={Date,Number,raw:null,fetch:()=>{calls++;return new Promise((res,rej)=>{fulfill=res;fail=rej})},render:()=>renderCount++,set(id,text,cls){nodes.get(id).textContent=text;nodes.get(id).className=cls}};
vm.createContext(net);vm.runInContext(block,net);
const first=vm.runInContext("load()",net);await vm.runInContext("load()",net);assert.equal(calls,1,"interval cannot duplicate an inflight market request");
fulfill({ok:true,json:async()=>({syncedAt:200,feed:{long:{price:101}}})});await first;assert.equal(renderCount,1);assert.equal(net.raw.syncedAt,200);
const old=vm.runInContext("load()",net);fulfill({ok:true,json:async()=>({syncedAt:150,feed:{long:{price:99}}})});await old;assert.equal(net.raw.syncedAt,200);assert.equal(net.raw.feed.long.price,101,"older response never overwrites newest");
const bad=vm.runInContext("load()",net);fail(Error("offline"));await bad;assert($("status").textContent.includes("保留末筆"));assert.equal($("status").className,"muted");
const latest=vm.runInContext("load()",net);fulfill({ok:true,json:async()=>({syncedAt:250,feed:{long:{price:102}}})});await latest;assert.equal(net.raw.syncedAt,250);
console.log("PASS mobile chart: responsive isolated scroll contract, latest jump/preserved swipe, pointer tap and keyboard actual observations, overlap guard, older response rejection, stale status/recovery; real browser not installed");

import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const html=readFileSync(new URL("holders.html",import.meta.url),"utf8"),script=html.match(/<script>([\s\S]+)<\/script>/)[1];
new Function(script);
assert(html.includes('class="mobile-site-nav"')&&html.includes('href="/holders" aria-current="page"')&&html.includes("code_challenge_method")&&html.includes("/api/holder-login"));
class E{
 constructor(tag=""){this.tag=tag;this.children=[];this.textContent="";this.hidden=false}
 append(...xs){this.children.push(...xs)}
 replaceChildren(){this.children=[]}
 get text(){return this.textContent+" "+this.children.map(x=>x.text).join(" ")}
}
const ids=["result","cards","rows","performance","performanceCards","performanceMonth","performanceStatus","performanceOmitted","time","clear","status"],nodes=new Map(ids.map(id=>[id,new E()]));
const document={getElementById:id=>nodes.get(id),createElement:tag=>new E(tag)};
const constants=script.slice(script.indexOf("const $="),script.indexOf("let config=null;")),renderers=script.slice(script.indexOf("function node("),script.indexOf("async function post(")),ctx={document,Date,Intl,TextEncoder,TextDecoder,Number,Math};
vm.runInNewContext(constants+"\n"+renderers,ctx);
const aggregate={units:1,marketValue:120,cost:110,valuedUnits:1,unvaluedUnits:0,unrealized:10,pct:9.09};
const performance={version:1,lifetime:{gain:30,realized:20,unrealized:10,pct:15,basis:200,comparableUnits:2,unvaluedUnits:0,partial:false},current:{season:159,gain:10,realized:20,unrealized:-10,pct:5,basis:200,comparableUnits:2,unvaluedUnits:1,partial:true},statements:[{season:158,closeAt:Date.now()-100,observedAt:Date.now()-1000,gain:20,realized:20,unrealized:0,pct:10,basis:200,comparableUnits:2,unvaluedUnits:0,partial:false}],omittedStatements:0};
ctx.h={fresh:true,observedAt:Date.now(),total:aggregate,long:aggregate,positions:[],performance};
vm.runInNewContext("render(h,Date.now())",ctx);
assert.equal(nodes.get("performance").hidden,false);
assert(nodes.get("performanceCards").text.includes("累計損益")&&nodes.get("performanceCards").text.includes("+30.00")&&nodes.get("performanceCards").text.includes("+15.00%"));
assert(nodes.get("performanceCards").text.includes("本期績效")&&nodes.get("performanceCards").text.includes("部分可估")&&nodes.get("performanceCards").text.includes("股次待估"));
assert(nodes.get("performanceMonth").text.includes("158")&&nodes.get("performanceMonth").text.includes("來源")&&nodes.get("performanceMonth").text.includes("+20.00"));
assert(nodes.get("cards").text.includes("120.00"));
vm.runInNewContext("render({...h,fresh:false},Date.now()-1000000)",ctx);assert(nodes.get("performanceStatus").textContent.includes("未更新"));
vm.runInNewContext("clear()",ctx);assert(nodes.get("performance").hidden&&nodes.get("performanceCards").children.length===0&&nodes.get("performanceMonth").children.length===0);
vm.runInNewContext("render({...h,performance:undefined},Date.now())",ctx);assert(nodes.get("performance").hidden&&nodes.get("cards").text.includes("120.00"));
console.log("PASS public V26 private holder performance cards, archived table, partial/stale label, clear action, old payload fallback; OAuth and mobile nav retained");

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

// Both presentations must keep pending short funds, posted margin and locked proceeds distinct.
ctx.assetRows=new E();
vm.runInNewContext(script.slice(script.indexOf("const paperUnits="),script.indexOf("const paperSigned="))+
 script.slice(script.indexOf("const sheetAssetNames="),script.indexOf("function renderBalanceSheet(")),ctx);
const keys=vm.runInNewContext("Object.keys(sheetAssetNames)",ctx);
assert.deepEqual(Array.from(vm.runInNewContext("sheetAssetGroups.flatMap(g=>g[1])",ctx)).sort(),Array.from(keys).sort());
ctx.assets=Object.fromEntries(keys.map(k=>[k,0]));
Object.assign(ctx.assets,{availableCashCents:10000,orderBuyEscrowCents:1500,orderShortEscrowCents:2000,
 bookShortCollateralCents:5000,bookShortProceedsCents:5000,marginShortCollateralCents:900,sblCollateralCents:1400,daytradeCollateralCents:300});
for(const full of [false,true]){
 ctx.full=full;
 vm.runInNewContext("sheetGroups(assetRows,assets,sheetAssetNames,sheetAssetGroups,full)",ctx);
 const rows=new Map(ctx.assetRows.children.map(r=>r.children.map(e=>e.textContent)));
 assert.equal(rows.get("買進與回補預留符文石"),"15.00");
 assert.equal(rows.get("開空掛單預留保證金"),"20.00");
 assert.equal(rows.get("虛擬空單自有保證金"),"50.00");
 assert.equal(rows.get("虛擬空單鎖定賣款"),"50.00");
 assert.equal(rows.get(full?"融券擔保金":"融券鎖定資產"),"9.00");
 assert.equal(rows.get(full?"借券擔保品":"借券相關資產"),"14.00");
 assert.equal(rows.get(full?"當沖鎖定擔保":"當沖鎖定資金"),"3.00");
 assert.equal([...rows.values()].reduce((sum,v)=>sum+Number(v),0),261);
}
console.log("PASS short margin, sell proceeds and pending funds appear once in both balance sheet layouts");

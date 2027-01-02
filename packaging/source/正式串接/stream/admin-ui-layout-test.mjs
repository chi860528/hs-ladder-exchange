import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {existsSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {renderAdmin} from "./twitch-admin.mjs";
import {renderRecognitionQueue} from "./recognition-broker.mjs";
import {renderSupportAdmin} from "./support-admin.mjs";
import {renderCredits,newCreditAudit} from "./credit-broker-ui.mjs";
import {renderMarginPolicy,normalizeMarginPolicy,marginSymbols} from "./margin-policy-ui.mjs";
import {newGapLog} from "./gap-log.mjs";
import {newLedger} from "./ledger.mjs";

const now=Date.now(),q={region:"GLOBAL",player:"Nagitololz",season:158,rank:20,observedAt:now,quoteAt:now,isFallback:false,fundamentalPrice:110,market:{price:110},primaryRegion:"AP",includedRegions:["AP"],inverse:{price:90,seriesId:"158:123",season:158,observedAt:now}};
const l=newLedger();l.events["r:test"]={uid:"1",alias:"股東 001",instrument:"long",state:"granted",units:1000,reference:{season:158,price:100,observedAt:now,rank:20},seenAt:now,fulfilledAt:now};
const policy=normalizeMarginPolicy({policy:Object.fromEntries(marginSymbols.map(symbol=>[symbol,{symbol,financing:0,margin_short:0,borrow:0,revision:0}]))});
const pages=[renderAdmin(l,q,{names:new Map([["1",{login:"syntheticuser",display:"合成測試股東"}]]),controlKey:"x"}),renderRecognitionQueue({settings:{paused:true,reason:"尚未完成驗收",revision:1},requests:[]},{key:"x",ledger:l}),renderSupportAdmin({key:"x",rewards:[],ledger:null,gapLog:newGapLog(),connection:"合成測試"}),renderCredits({key:"x",accounts:[],aliases:new Map(),audit:newCreditAudit()}),renderMarginPolicy(policy,{key:"x"})];
// Always run portable markup/CSS assertions. Browser viewport test is optional
// (the user's Windows ZIP does not require Playwright or Chromium).
assert.equal((pages[0].match(/class="overview-card"/g)||[]).length,3);
assert.equal((pages[0].match(/class="market-card"/g)||[]).length,4);
assert.match(pages[0],/\.market-grid\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)\}/);
assert.match(pages[0],/@media\(max-width:1020px\)\{\.market-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
assert.equal((pages[0].match(/<dt>持股成本<\/dt>/g)||[]).length,4);
assert.equal((pages[0].match(/<dt>可估損益<\/dt>/g)||[]).length,4);
assert.match(pages[1],/class="status-pill paused">已暫停/);
assert.match(pages[1],/placeholder="例如：功能驗收"/);
for(const [i,html] of pages.entries()){
 assert.equal((html.match(/aria-current="page"/g)||[]).length,i<2?0:1);
 const nav=html.match(/<nav class="admin-nav"[\s\S]+?<\/nav>/)?.[0];
 assert.equal((nav.match(/<a href=/g)||[]).length,5);
 assert(!nav.includes("舊帳務")&&!nav.includes("歷史名冊")&&nav.includes("IPO 發行管理"));
 assert.match(html,/<nav class="admin-return"[^>]*><a href="\/"[^>]*>← 返回券商大廳<\/a><\/nav>/);
 assert.ok(html.includes('<a href="https://hs-global-indices.chi860528.workers.dev/studio#health" target="_blank" rel="noopener noreferrer">系統健康 ↗</a>'));
 assert.ok(html.includes('<a href="https://hs-global-indices.chi860528.workers.dev/studio#review" target="_blank" rel="noopener noreferrer">略過審核 ↗</a>'));
 assert.match(html,/@media\(max-width:460px\)/);
}
console.log("PASS V31.1 portable responsive markup/CSS: 3 overview, 4 equal desktop market tracks, 2x2 tablet/mobile, semantic metric rows, status/CTA, five-item current navigation");
let chromium,exe;try{chromium=createRequire(import.meta.url)("playwright").chromium;exe=process.env.NAGI_TEST_CHROMIUM||chromium.executablePath()}catch{}
if(!exe||!existsSync(exe)){console.log("SKIP actual Chromium viewport: browser binary not installed in this runtime");process.exit(0)}
const browser=await chromium.launch({executablePath:exe,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
let shots;
try{
 shots=mkdtempSync(join(tmpdir(),"hs-ui-"));
 const page=await browser.newPage({viewport:{width:1129,height:593}});await page.setContent(pages[0]);
 const boxes=async sel=>page.locator(sel).evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}));
 let cards=await boxes(".overview-grid .overview-card"),market=await boxes(".market-grid .market-card");assert.equal(cards.length,3);assert.equal(new Set(cards.map(x=>x.y)).size,1);assert.equal(market.length,4);assert.equal(new Set(market.map(x=>x.y)).size,1);assert(Math.max(...market.map(x=>x.w))-Math.min(...market.map(x=>x.w))<1);
 assert.equal(await page.locator(".admin-nav a").count(),5);assert.equal(await page.locator(".admin-utility a").count(),4);
 await page.screenshot({path:join(shots,"nagi-admin-ui-pc.png")});await page.setViewportSize({width:768,height:900});market=await boxes(".market-card");assert.equal(new Set(market.map(x=>x.y)).size,2);
 await page.setViewportSize({width:390,height:844});market=await boxes(".market-card");assert.equal(new Set(market.map(x=>x.y)).size,2);await page.screenshot({path:join(shots,"nagi-admin-ui-mobile.png")});
 for(let i=0;i<pages.length;i++){
  await page.setContent(pages[i]);
  assert.equal(await page.locator(".admin-nav [aria-current=page]").count(),i<2?0:1);
  const width=await page.evaluate(()=>({viewport:innerWidth,page:document.documentElement.scrollWidth}));assert(width.page<=width.viewport+1,`page ${i} mobile overflow ${JSON.stringify(width)}`);
 }
 await page.setViewportSize({width:1129,height:593});await page.setContent(pages[1]);assert.equal(await page.locator(".status-pill.paused").textContent(),"已暫停");assert.equal(await page.locator('input[name=reason]').getAttribute("placeholder"),"例如：功能驗收");await page.screenshot({path:join(shots,"nagi-recognition-ui-pc.png")});
 console.log("PASS V31.1 Chromium synthetic desktop 1129x593: three overview + four equal cards; tablet/mobile 2x2, all five pages no horizontal overflow, status/CTA and shared navigation");
}finally{
 try{await browser.close()}finally{if(shots)rmSync(shots,{recursive:true,force:true,maxRetries:3})}
}

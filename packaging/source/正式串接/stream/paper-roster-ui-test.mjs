import {releaseVersion} from './version.mjs'
import assert from "node:assert/strict";
import {fetchPaperRoster,normalizeRosterItem,renderPaperRoster} from "./paper-roster-ui.mjs";
const a="a".repeat(64),b="b".repeat(64),key="A".repeat(43),now=Date.now();
const row={accountRef:a,login:"exact_TwitchName",balanceCents:10000,reservedCashCents:2000,migratedCents:3000,costCents:7000,shares:10,marketCents:8000,unrealizedCents:1000,realizedCents:-100,positions:[{symbol:"NAGI",quantity:5,availableQuantity:2,reservedQuantity:3,reservedCostCents:1800,costCents:3000,marketCents:4000},{symbol:"NAGI2",quantity:5,availableQuantity:5,reservedQuantity:0,reservedCostCents:0,costCents:4000,marketCents:4000}]};
const row2={...row,accountRef:b,login:null,balanceCents:0,reservedCashCents:0,costCents:0,shares:0,marketCents:0,unrealizedCents:0,realizedCents:0,positions:[]};
assert.deepEqual(normalizeRosterItem(row).positions[0],row.positions[0]);
assert.throws(()=>normalizeRosterItem({...row,shares:11}),/合計/);
assert.throws(()=>normalizeRosterItem({...row,positions:[{...row.positions[0],reservedQuantity:4},row.positions[1]]}),/預留/);
assert.throws(()=>normalizeRosterItem({...row,login:'<script>'}),/格式/);
let calls=0;const fetched=await fetchPaperRoster("https://mock.invalid",key,{fetcher:async(url,opt)=>{assert.equal(opt.headers.Authorization,"Bearer "+key);calls++;const u=new URL(url);assert.equal(u.pathname,"/api/paper/portfolio/broker");if(calls===1){assert.equal(u.searchParams.get("after"),null);return Response.json({items:[row],asOf:now,nextAfter:a})}assert.equal(u.searchParams.get("after"),a);return Response.json({items:[row2],asOf:now+1,nextAfter:null})}});
assert.equal(fetched.rows.length,2);assert.equal(fetched.firstAsOf,now);assert.equal(fetched.asOf,now+1);
await assert.rejects(()=>fetchPaperRoster("https://mock.invalid",key,{fetcher:async()=>Response.json({items:[row,row],asOf:now,nextAfter:null})}),/重覆/);
await assert.rejects(()=>fetchPaperRoster("https://mock.invalid",key,{fetcher:async()=>Response.json({items:[row],asOf:now,nextAfter:b})}),/分頁/);
const old={...row,positions:row.positions.map(({availableQuantity,reservedQuantity,reservedCostCents,...p})=>p)};
const html=renderPaperRoster({roster:{rows:[old,row2],asOf:now},aliases:new Map([[a,"測試代號"]])});
assert.match(html,/@exact_TwitchName/);assert.match(html,/測試代號/);assert.match(html,/待服務確認/);assert.match(html,/累計模擬已實現/);assert.match(html,/NAGIL/);assert(!html.includes(a));
const updated=renderPaperRoster({roster:fetched});assert.match(updated,/可售 2/);assert.match(updated,/預留 3 股/);assert.match(updated,/預留成本 18.00/);assert.match(updated,/分頁觀測期間/);assert.match(updated,/mobile-sort/);assert(!updated.includes(b));
assert.match(renderPaperRoster({roster:null}),/目前未取得/);
console.log("PASS V32.1 roster: exact account names, available/reserved cash & shares, position consistency, unknown locked fields, monotonic unique pagination, private masked identifiers, responsive fallback");

const migratedPage=renderPaperRoster({roster:fetched,migrated:true});assert(!migratedPage.includes('/admin/migration'));assert(!migratedPage.includes('歷史結轉額'));assert(migratedPage.includes('<details class="roster-archive">'));assert(migratedPage.includes('/admin/history'));console.log("PASS completed migration removed from daily broker views; archives accessible only through collapsed audit section");

const noWait=async()=>{};
let attempt=0;
const recovered=await fetchPaperRoster("https://mock.invalid",key,{delay:noWait,fetcher:async(url,opt)=>{
 assert.equal(opt.method,"GET");assert.equal(opt.redirect,"error");assert.equal(opt.cache,"no-store");
 assert.equal(opt.headers.Authorization,"Bearer "+key);
 const u=new URL(url);
 if(++attempt===1)return Response.json({items:[row],version:"V33.7",asOf:now,nextAfter:a});
 assert.equal(u.searchParams.get("after"),a);
 if(attempt===2)return Response.json({code:"ROSTER_ORDERS"},{status:503});
 assert.equal(u.searchParams.get("limit"),"12");
 return Response.json({items:[{...row2,migratedCents:null}],warnings:["ROSTER_ARCHIVE"],version:"V33.7",asOf:now+1,nextAfter:null});
}});
assert.equal(recovered.rows.length,2);assert.equal(attempt,3);
assert.match(renderPaperRoster({roster:recovered}),/舊結轉收據暫時無法/);
let retries=0;
await assert.rejects(()=>fetchPaperRoster("https://mock.invalid",key,{delay:noWait,fetcher:async()=>{retries++;return Response.json({code:"ROSTER_ORDERS",error:"private"},{status:503})}}),e=>e.message.includes("ROSTER_ORDERS")&&!e.message.includes("private"));
assert.equal(retries,2);
let denied=0;
await assert.rejects(()=>fetchPaperRoster("https://mock.invalid",key,{delay:noWait,fetcher:async()=>{denied++;return new Response("",{status:401})}}),/授權/);
assert.equal(denied,1);
assert.throws(()=>normalizeRosterItem({...row,accountRef:'0'.repeat(64)}),/格式/);
const failure=renderPaperRoster({roster:null,error:"503"});
assert.ok(failure.includes(releaseVersion+'｜正式股東總名冊'));
assert.match(failure,/重新讀取名冊/);
assert.doesNotMatch(failure,/請重新授權或|尚無正式股東|V32\.2|現行股東總覽/);
console.log("PASS V33.7 broker exclusion, read-only retry, missing metadata, failure UI and 401 behavior");

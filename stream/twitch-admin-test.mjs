import assert from "node:assert/strict";
import {accountNames,adminRows,renderAdmin} from "./twitch-admin.mjs";
import {newLedger,ingest,snapshot} from "./ledger.mjs";
const l=newLedger(),now=Date.now(),q={region:"AP",player:"Nagitololz",season:158,rank:19,observedAt:now,isFallback:false};
const cfg={rewardUnits:{a:10,b:100,c:1000},broadcasterId:"123"};
function add(id,user,reward,status){ingest(l,{redemptionId:id,user:{id:user},reward:{id:reward},broadcaster:{id:"123"},status},cfg,q,now)}
add("r1","10","c","FULFILLED");add("r2","10","b","FULFILLED");add("r3","20","a","FULFILLED");add("r4","20","b","UNFULFILLED");add("r5","30","c","CANCELED");
let calls=[];const lookup=await accountNames(l,async path=>{calls.push(path);return {data:[{id:"10",login:"account_one",display_name:"<script>unsafe</script>",email:"private@example.test"},{id:"20",login:"account_two",display_name:"Name"},{id:"99",login:"unrelated"}]}});assert.equal(calls.length,1);assert.equal(lookup.names.size,2);assert(!lookup.names.has("99"));
let rows=adminRows(l,q);assert.equal(rows[0].shares,1100);assert.equal(rows[1].shares,10);assert.equal(rows[1].pendingShares,100);assert.equal(rows[2].shares,0);
const h=renderAdmin(l,q,lookup);assert(h.includes("@account_one")&&h.includes("@account_two")&&h.includes("1,100")&&h.includes("等待有效行情")===false);assert(!h.includes("<script>unsafe</script>")&&h.includes("&lt;script&gt;unsafe")&&!h.includes("private@example.test"));
const publicView=JSON.stringify(snapshot(l,q));assert(!publicView.includes("account_one")&&!publicView.includes("account_two")&&!publicView.includes('"uid"'));
console.log("PASS: private account lookup and balances, redeemed vs pending/canceled, escaped names, anonymous public API");

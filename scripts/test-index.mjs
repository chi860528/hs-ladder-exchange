import assert from "node:assert/strict";
import vm from "node:vm";
import worker from "../worker/index.js";
const origin="https://test.local";
const h=await (await worker.fetch(new Request(origin+"/index"))).text(),script=h.match(/<script>([\s\S]+)<\/script>/)[1];new Function(script);
const fn=script.slice(script.indexOf("function indexValue"),script.indexOf("let state"));
const context={P:r=>100*Math.pow(100/r,.25),members:[{weight:.5,baseRank:100},{weight:.5,baseRank:25}]};
const base=vm.runInNewContext(fn+"\nindexValue(members,[100,25])",context);assert.equal(base,1000);
const val=vm.runInNewContext(fn+"\nindexValue(members,[100,20])",context);assert(Math.abs(val-1000*(.5+.5*Math.pow(25/20,.25)))<1e-8);
assert.equal(vm.runInNewContext(fn+"\nindexValue(members,[100,null])",context),null);
globalThis.fetch=async url=>{let u=new URL(url),page=Number(u.searchParams.get("page")),region=u.searchParams.get("region"),names=Array.from({length:25},(_,i)=>({rank:25*(page-1)+i+1,accountid:"Player"+(25*(page-1)+i+1)}));if(page===1&&region==="AP")names[18].accountid="Nagitololz";return new Response(JSON.stringify({region,seasonId:158,leaderboard:{rows:names,pagination:{totalSize:125,totalPages:5}}}))};
async function query(m){let path="/api/index";if(m)path+="?members="+encodeURIComponent(JSON.stringify(m));let r=await worker.fetch(new Request(origin+path));return {status:r.status,data:await r.json()}}
let d=(await query()).data;assert(d.complete&&d.rows.length===10&&d.members.length===10);assert.equal(d.members[0].name,"Nagitololz");assert.equal(d.rows[0].rank,19);assert.equal(d.rows[9].rank,9);assert.equal(d.checkedPages.length,1);
d=(await query([{name:"Player1",page:1},{name:"Player27",page:2}])).data;assert(d.complete&&d.rows[1].rank===27);
d=(await query([{name:"Player1",page:1},{name:"Player27",page:1}])).data;assert(d.complete&&d.rows[1].page===2);
d=(await query([{name:"Player1",page:1},{name:"NoSuch",page:2}])).data;assert(!d.complete&&d.unresolved.length===1&&d.unresolved[0].name==="NoSuch"&&d.checkedPages.length<=12);
assert.equal((await query([{name:"Player1",page:1},{name:"Player1",page:2}])).status,400);
assert.equal((await query([{name:"Player1",page:1},{name:"Player2",page:5001}])).status,400);
console.log("PASS: fixed equal-weight index starts 1000, weighted returns, no missing-rank pricing, AP default fixed 10 identities, cross-page/hint and unresolved handling, duplicate guard");

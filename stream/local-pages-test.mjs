import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {createServer,request} from "node:http";
import {fileURLToPath} from "node:url";
import {Script} from "node:vm";
import {renderQuotesPage,renderOverlayPage,readLocalPage} from "./views/local-pages.mjs";
import {createTwitchServer} from "./twitch-server.mjs";

const read=(path)=>readFileSync(new URL(path,import.meta.url),"utf8");
const quotes=renderQuotesPage(),template=read("quotes.html");
const scriptOf=html=>{const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.equal(scripts.length,1);return scripts[0][1]};
const script=scriptOf(quotes);
for(const name of ["inverse-reference","calendar-chart","history-chart","session-chart","market-view"]){
 const source=read("../public/scripts/"+name+".js").trim(),marker="/* @include "+name+" */";
 assert.equal(template.split(marker).length,2);assert(!template.includes(source));
 assert.equal(script.split(source).length,2);
}
assert(!quotes.includes("/* @include "));
new Script(script);
const overlay=read("overlay.html"),expectedOverlay=(mode,isOverlay)=>overlay.replace('const MODE="site-demo";','const MODE="'+mode+'";').replace('const OVERLAY=false;','const OVERLAY='+String(isOverlay)+';');
for(const mode of ["site-demo","local-demo","local-live"])for(const isOverlay of [false,true]){
 const rendered=renderOverlayPage({mode,overlay:isOverlay});
 assert.equal(rendered,expectedOverlay(mode,isOverlay));new Script(scriptOf(rendered));
}
assert.throws(()=>renderOverlayPage({mode:'";alert(1)//'}));assert.throws(()=>renderOverlayPage({overlay:"false"}));
assert.throws(()=>readLocalPage("../server.mjs"));

const dir=mkdtempSync(join(tmpdir(),"hs-local-pages-"));
const get=(port,path,host)=>new Promise((resolve,reject)=>{const r=request({hostname:"127.0.0.1",port,path,headers:{host}},res=>{res.setEncoding("utf8");let body="";res.on("data",v=>body+=v);res.on("end",()=>resolve({status:res.statusCode,headers:res.headers,body}));res.on("error",reject)});r.on("error",reject);r.end()});
try{
 const app=createTwitchServer({dir:join(dir,"twitch"),fetchFn:async()=>{throw Error("unexpected external fetch")}});
 app.server.listen(0,"127.0.0.1");await once(app.server,"listening");
 try{
  const port=app.server.address().port;
  for(const [path,page] of [["/quotes",quotes],["/trend",read("trend.html")],["/overlay",read("ticker.html")],["/dashboard",expectedOverlay("local-live",false)],["/overlay?view=holders&instrument=inverse",expectedOverlay("local-live",true)]]){
   const response=await get(port,path,"localhost:8789");assert.equal(response.status,200);assert.equal(response.body,page);new Script(scriptOf(response.body));
   assert.equal(response.headers["cache-control"],"no-store");
   assert.equal(response.headers["content-type"],"text/html; charset=utf-8");
   assert.equal(response.headers["content-security-policy"],"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  }
 }finally{app.stopTimers();app.server.close();await once(app.server,"close")}

 // Legacy local demo starts without an external request or credentials; verify
 // the original mode/overlay injection using a separate temporary store.
 const reserving=createServer();reserving.listen(0,"127.0.0.1");await once(reserving,"listening");
 const port=reserving.address().port;reserving.close();await once(reserving,"close");
 const child=spawn(process.execPath,[fileURLToPath(new URL("server.mjs",import.meta.url))],{env:{...process.env,NAGI_PORT:String(port),NAGI_DATA_DIR:join(dir,"demo")},stdio:["ignore","pipe","pipe"]});
 try{
  await new Promise((resolve,reject)=>{
   let output="";const timer=setTimeout(()=>reject(Error("Demo startup timeout: "+output)),5000);
   child.once("error",err=>{clearTimeout(timer);reject(err)});child.once("exit",code=>{clearTimeout(timer);reject(Error("Demo exited: "+code+" "+output))});
   child.stderr.on("data",c=>output+=c);child.stdout.on("data",c=>{output+=c;if(output.includes("主持台:")){clearTimeout(timer);resolve()}});
  });
  for(const [path,isOverlay] of [["/",false],["/overlay",true]]){
   const response=await get(port,path,"127.0.0.1:"+port);
   assert.equal(response.status,200);assert.equal(response.body,expectedOverlay("local-demo",isOverlay));
   assert.equal(response.headers["cache-control"],"no-store");new Script(scriptOf(response.body));
  }
 }finally{if(child.exitCode===null&&child.signalCode===null){const exit=once(child,"exit");child.kill();await exit}}
}finally{rmSync(dir,{recursive:true,force:true})}
console.log("PASS local pages: five single-source chart includes, unchanged CSP and local HTTP routes, demo/live overlay modes, ticker/trend parity");

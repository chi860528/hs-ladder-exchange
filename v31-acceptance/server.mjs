import {createServer} from 'node:http';
import {createHash,createHmac,randomBytes,createCipheriv} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker/index.mjs';
import assert from 'node:assert/strict';
const realNow=Date.now,base=Date.parse('2027-01-01T00:05:00+08:00'),started=realNow();
let clockOffset=0,db,key,hash,env,quoteAt,mark={NAGI:100,NAGIR:100,NAGI2:54.08},fresh=true;
const origin='http://127.0.0.1:8790',uid='900000001',client='D'.repeat(30),open=base-300000;
Date.now=()=>base+realNow()-started+clockOffset;
globalThis.fetch=async(url)=>{
 const u=String(url);
 if(u.endsWith('/api/summary'))return Response.json({collector:'recent',asOf:quoteAt,linked:{symbol:'NAGIL',phase:'listed',status:'active',listing:{seriesId:'NAGI2-IPO-2027',initialPrice:54.08,shareExposure:2,indexExposure:0,season:159,at:open+1000},stockExposure:2,indexExposure:0,at:quoteAt,price:mark.NAGI2}});
 if(u.endsWith('/oauth2/token'))return Response.json({access_token:'DEMO-ONLY-NOT-TWITCH-TOKEN'});
 if(u.endsWith('/oauth2/validate'))return Response.json({client_id:client,user_id:uid,expires_in:3600});
 throw Error('Offline demo: external network denied');
};
function stmt(sql,args=[]){return {bind(...a){return stmt(sql,a)},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}}}}
let batchTail=Promise.resolve();
function batch(xs){const run=async()=>{db.exec('BEGIN');try{const rs=[];for(const x of xs)rs.push(await x.run());db.exec('COMMIT');return rs}catch(e){db.exec('ROLLBACK');throw e}};const p=batchTail.then(run);batchTail=p.catch(()=>{});return p}
const hmac=(label,value)=>createHmac('sha256',hash).update(label+value).digest();
function getFixture(){const n=Date.now(),p=(units,price)=>({units,valuedUnits:units,cost:units*price,marketValue:units*price,unrealized:0,pct:0});return {fresh:true,observedAt:n,leveragedFresh:true,leveragedObservedAt:n,total:p(30,100),combined:p(30,100),long:p(20,100),inverse:p(10,100),leveraged:p(0,54.08),positions:[{instrument:'long',season:159,shares:20,avg:100,cost:2000,current:mark.NAGI,marketValue:20*mark.NAGI,change:20*(mark.NAGI-100),pct:mark.NAGI-100},{instrument:'inverse',season:159,shares:10,avg:100,cost:1000,current:mark.NAGIR,marketValue:10*mark.NAGIR,change:10*(mark.NAGIR-100),pct:mark.NAGIR-100}],transactions:[],transactionCount:0}}
function sync(){
 const n=Date.now();
 // Stable 30-second demo quote interval allows confirm preview before a new mark.
 quoteAt=Math.floor(n/30000)*30000;
 const q={fresh,season:159,observedAt:quoteAt,quoteAt,inverseSeriesId:'inverse-2027',settlement:{openedAt:open+1000},long:{price:mark.NAGI},inverse:{price:mark.NAGIR}};
 db.prepare('INSERT OR REPLACE INTO market_feed VALUES(1,?,?,?)').run(quoteAt,n,JSON.stringify(q));
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',hmac('twitch-encryption:',uid),iv),encrypted=Buffer.concat([c.update(JSON.stringify(getFixture()),'utf8'),c.final(),c.getAuthTag()]);
 const feed={version:1,clientId:client,records:[{twitchHash:hmac('twitch-lookup:',uid).toString('hex'),twitchIv:iv.toString('base64url'),twitchData:encrypted.toString('base64url')}]};
 db.prepare('INSERT OR REPLACE INTO holder_feed VALUES(1,?,?)').run(n,JSON.stringify(feed));
}
function reset(){
 db?.close();db=new DatabaseSync(':memory:');for(const f of ['0000_market.sql','0001_holders.sql','0002_paper.sql','0003_recognition.sql','0004_paper_credit.sql','0005_paper_margin.sql','0006_daytrade.sql','0007_credit_approval.sql'])db.exec(readFileSync(new URL('./drizzle/'+f,import.meta.url),'utf8'));
 key=randomBytes(32).toString('base64url');hash=createHash('sha256').update(key).digest('hex');env={PUBLISH_KEY_SHA256:hash,DB:{prepare:stmt,batch}};clockOffset=0;mark={NAGI:100,NAGIR:100,NAGI2:54.08};fresh=true;sync();
}
reset();
const call=(path,method='GET',data,auth)=>worker.fetch(new Request(origin+path,{method,headers:{'content-type':'application/json',origin,...(auth?{authorization:'Bearer '+auth}:{})},...(method==='POST'?{body:JSON.stringify(data??{})}:{})}),env);
const login=()=>call('/api/holder-login','POST',{code:'synthetic-code',verifier:'d'.repeat(43)});
const brokerPaths={'/demo/broker/credits':'/api/paper/credits/broker','/demo/broker/grant':'/api/paper/credits/broker/grant','/demo/broker/margin':'/api/paper/margin/policy','/demo/broker/approval':'/api/paper/margin/approval/broker','/demo/broker/daytrade':'/api/paper/daytrade/broker','/demo/broker/daytrade-policy':'/api/paper/daytrade/broker/policy'};
const json=(x,status=200)=>Response.json(x,{status,headers:{'cache-control':'no-store'}});
async function processRequest(path,method,body,auth,source){
 if(method==='POST'&&source!==origin) return json({error:'本地同源操作才允許'},403);
 if(path==='/demo/reset'&&method==='POST'){reset();return json({ok:true})}
 if(path==='/demo/login'&&method==='POST')return login();
 if(path==='/demo/mark'&&method==='POST'){const x=body;if(x.advance===true)clockOffset+=86400000;else if(x.stale===true)fresh=false;else {for(const s of ['NAGI','NAGIR','NAGI2'])if(Number.isFinite(x[s])&&x[s]>0&&x[s]<=10000)mark[s]=x[s];fresh=true;}sync();return json({mark,fresh,now:Date.now()})}
 if(path==='/demo/mark'&&method==='GET')return json({mark,fresh,now:Date.now()});
 if(brokerPaths[path])return call(brokerPaths[path],method,body,key);
 if(path==='/'&&method==='GET')return new Response(readFileSync(new URL('./broker.html',import.meta.url),'utf8'),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
 if(path==='/holders'&&method==='GET'){
  const resp=await call('/holders');let html=await resp.text();
  // Preserve actual viewer DOM, JS and API calls. Disable all externally navigable links/OAuth UI.
  html=html.replace(/https?:\/\/[^"'\s<>)]+/g,'/demo/disabled');
  html=html.replace('<body>','<body><aside style="background:#824e05;color:white;padding:12px;border-radius:8px;margin-bottom:18px;font-weight:bold">本機驗收沙盒 · 全部使用虛構測試帳戶及報價 · 不會連線正式服務。 <a href="/" style="color:white">券商測試控制台</a></aside>');
  const injected='<script>const demoStart=Date.now();const demoClock='+Date.now()+';const originalClock=Date.now;Date.now=()=>demoClock+originalClock()-demoStart;</script>';
  html=html.replace('<script>',injected+'<script>');
  html=html.replace('</body>', '<script>async function demoLogin(){clear();status("使用虛構測試帳戶登入…");try{const r=await post("/demo/login",{});render(r.holder,r.syncedAt);await openPaperSession(r.paperSession);await openRecognition(r.recognitionSession)}catch(e){status(e.message)}} $("login").onclick=demoLogin;$("login").textContent="登入虛構測試股東";setTimeout(()=>{$("login").disabled=false;demoLogin()},100);</script></body>');
  return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
 }
 if(path==='/demo/disabled')return new Response('正式連結已阻擋（本機驗收）',{status:403});
 // Viewer routes only, publisher and recognition broker endpoints are deliberately unavailable.
 if(path==='/api/holder-config'&&method==='GET')return json({clientId:client,syncedAt:Date.now(),redirectUri:origin+'/holders'});
 if(/^\/api\/paper\/(?:account|start|preview|order|credits\/history|margin\/(?:account|preview|order|risk-check|approval)|daytrade\/(?:account|preview|order))$/.test(path)||/^\/api\/recognition\/(account|request|cancel)$/.test(path))return call(path,method,body,auth);
 return json({error:'本機沙盒不允許此路徑'},404);
}
const execute=async(path,method='GET',data,auth)=>{sync();const r=await processRequest(path,method,data,auth,method==='POST'?origin:undefined);return {status:r.status,data:await r.json()}};
if(process.argv.includes('--self-test')){
 const ok=async(...a)=>{const r=await execute(...a);assert.equal(r.status,200,JSON.stringify(r.data));return r.data};
 const token=(await ok('/demo/login','POST',{})).paperSession.token;
 const start=await ok('/api/paper/start','POST',{},token);assert.equal(start.balanceCents,10000000);
 assert.equal((await execute('/api/paper/daytrade/preview','POST',{symbol:'NAGI',side:'sell_first',quantity:1},token)).status,409);
 await ok('/demo/broker/daytrade-policy','POST',{symbol:'NAGI',enabled:true,revision:0});
 await ok('/demo/broker/margin','POST',{symbol:'NAGI',revision:0,financing:true,margin_short:true,borrow:true});
 const account=(await ok('/demo/broker/credits')).accounts[0];
 assert.equal((await execute('/api/paper/margin/preview','POST',{symbol:'NAGI',action:'finance_buy',quantity:1},token)).status,409);
 await ok('/api/paper/margin/approval','POST',{revision:0,confirmed:true},token);
 assert.equal((await ok('/demo/broker/approval')).items.length,1);
 await ok('/demo/broker/approval','POST',{account:account.account_id,revision:1,status:'approved',financing_cents:10000000,short_cents:10000000,borrow_cents:10000000,reason:'沙盒驗收'});
 const grant=await ok('/demo/broker/grant','POST',{account:account.account_id,revision:account.revision,grantId:crypto.randomUUID(),amountPoints:500,reason:'本機驗收'});assert.equal(grant.account.balance_cents,10050000);
 const p=await ok('/api/paper/daytrade/preview','POST',{symbol:'NAGI',side:'sell_first',quantity:2},token);
 const d=await ok('/api/paper/daytrade/order','POST',{...p,orderId:crypto.randomUUID()},token);assert.equal(d.account.positions[0].quantity,2);
 const m=await ok('/api/paper/margin/preview','POST',{symbol:'NAGI',action:'finance_buy',quantity:2},token);
 const mo=await ok('/api/paper/margin/order','POST',{...m,orderId:crypto.randomUUID()},token);assert.equal(mo.ok,true);
 assert.equal((await execute('/api/publish','POST',{})).status,404);
 await ok('/demo/reset','POST',{});assert.equal((await execute('/api/paper/account','GET',undefined,token)).status,401);
 console.log('PASS offline actual worker: fake OAuth, paper activation, default off, enable policy, credit, sell-first, margin, blocked publish, reset invalidates session');db.close();process.exit(0);
}
const server=createServer(async(req,res)=>{
 try{if(req.headers.host!=='127.0.0.1:8790'&&req.headers.host!=='localhost:8790'){res.writeHead(403);return res.end('local host only')}let body;const chunks=[];let bytes=0;for await(const c of req){bytes+=c.length;if(bytes>65536){res.writeHead(413);return res.end()}chunks.push(c)}if(bytes)body=JSON.parse(Buffer.concat(chunks).toString());
 sync();const path=new URL(req.url,origin).pathname,source=req.headers.origin==='http://localhost:8790'?origin:req.headers.origin;
 const r=await processRequest(path,req.method,body,(req.headers.authorization||'').replace(/^Bearer /,''),source);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){res.writeHead(500,{'content-type':'application/json'});res.end(JSON.stringify({error:'本機測試暫時失敗：'+String(e.message).slice(0,100)}))}
});
server.listen(8790,'127.0.0.1',()=>console.log('OFFLINE demo only: http://127.0.0.1:8790/  — Ctrl+C stops and destroys all simulated data.'));

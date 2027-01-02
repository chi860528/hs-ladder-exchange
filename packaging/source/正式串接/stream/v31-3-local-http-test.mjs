import {releaseVersion} from './version.mjs'
import assert from 'node:assert/strict';
import {recognitionAccount} from './recognition-broker.mjs';
import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {fileURLToPath,pathToFileURL} from 'node:url';
const dir=mkdtempSync(join(tmpdir(),'hs-v313-test-')),base='http://127.0.0.1:8789',client='SYNTHETICCLIENT1234567890';
const mock=join(dir,'mock.mjs'),legacyAccount=recognitionAccount('A'.repeat(43),'10000');
writeFileSync(join(dir,'nagi-public-publish-key.txt'),'A'.repeat(43));
writeFileSync(join(dir,'twitch-12345-multi.json'),JSON.stringify({version:1,broadcasterId:'12345',rewardUnits:{old:50},rewardProducts:{old:'long'},events:{'r:old':{uid:'10000',alias:'股東 001',rewardId:'old',units:50,instrument:'long',state:'granted',seenAt:10,reference:{price:200,rank:10,season:158,observedAt:10}}}}));
writeFileSync(mock,`let paused=false,receipt=null,attempt=0,issued=null;const tickerNow=Date.now();globalThis.fetch=async(url,opts={})=>{const u=String(url);
if(u==='https://hs-global-indices.chi860528.workers.dev/api/products'){
 if(opts.method!=='GET'||opts.headers||opts.credentials!=='omit'||opts.redirect!=='error')throw Error('nonpublic products request');
 const t=tickerNow,D=new Date(t+28800000),season=159+12*(D.getUTCFullYear()-2027)+D.getUTCMonth();
 const products=Object.fromEntries(['JS5','SHAXY','TW10'].map(symbol=>[symbol,{symbol,regions:{},ladderAt:t,asOf:t,at:null,status:'pending',price:null,phase:'pre-ipo',listing:null,history:[],unneeded:'omitted',
 ...(symbol==='TW10'?{size:10,candidateCount:3,candidateSeason:season,candidatesCurrent:true,selectionWaiting:true,coverage:0}:{lookup:symbol==='JS5'?'js5':'Shaxy'})}]));
 return Response.json({ladderAt:t,asOf:t,products});
}
if(u.endsWith('/api/market')||u.endsWith('/api/summary')){
 if(opts.headers||opts.credentials!=='omit'||opts.redirect!=='error')throw Error('unexpected credentials');
 const t=tickerNow,at=Math.max(t-300000,Math.floor((t+28800000)/86400000)*86400000-28800000),D=new Date(at+28800000),season=159+12*(D.getUTCFullYear()-2027)+D.getUTCMonth();
 if(u.endsWith('/api/summary'))return Response.json({collector:'recent',storage:'connected',asOf:at,linked:{symbol:'NAGIL',phase:'listed',price:54.08,pct:0,status:'active',quoteSeason:season,at,listing:{seriesId:'NAGI2-IPO-2027',at,initialPrice:54.08,shareExposure:2,indexExposure:0}}});
 return Response.json({source:'official-ladder-v1',syncedAt:at,feed:{season,quoteAt:at,observedAt:at,fresh:true,inverseSeriesId:season+':'+at,long:{price:100,change:0},inverse:{price:100,change:0},regions:[{region:'US',status:'found',rank:1,weight:1,observedAt:at,price:100,change:0}],points:[{t:at,long:100,inverse:100}]}});
}
if(u.endsWith('/health')){if(opts.headers||opts.credentials!=='omit'||opts.redirect!=='error')throw Error('unexpected credentials');return Response.json({discovery:{at:Date.now(),status:'recent',scanned:30,added:6,pending:0,skipped:20,version:'V33.0.1'}});}
if(u.endsWith('/oauth2/token'))return Response.json({access_token:'SYNTHETIC',refresh_token:'SYNTHETIC'});
if(u.endsWith('/oauth2/validate'))return Response.json({login:'linheng0310',user_id:'12345',client_id:'${client}',scopes:['channel:read:redemptions'],expires_in:3600});
if(u.includes('/helix/channel_points/custom_rewards'))return Response.json({data:[]});
if(u.includes('/helix/users'))return Response.json({data:[{id:'10000',login:'synthetic_holder',display_name:'Synthetic'}]});
if(u.includes('/api/paper/credits/broker'))return Response.json({accounts:[{account_id:'${legacyAccount}',revision:1,balance_cents:40000000,login:null},{account_id:'b'.repeat(64),revision:1,balance_cents:10000000,login:null}],next:null});
if(u.includes('/api/paper/portfolio/broker'))return Response.json({asOf:Date.now(),items:[],nextAfter:null});
const core=['NAGI','NAGIR','NAGI2'];
if(u.includes('/api/paper/margin/policy'))return Response.json({policy:Object.fromEntries(core.map(symbol=>[symbol,{symbol,financing:1,margin_short:1,borrow:1,revision:1}]))});
if(u.includes('/api/paper/daytrade/broker'))return Response.json({today:'2027-01-01',policies:core.map(symbol=>({symbol,enabled:true,revision:1})),positions:[]});
if(u.includes('/api/paper/margin/risk-queue'))return Response.json({items:[],asOf:Date.now(),note:'合成風險查詢',nextAfter:null});
if(u.includes('/api/paper/margin/approval/broker'))return Response.json({items:[{accountRef:'${legacyAccount}',status:'approved',revision:1,financing_cents:10000000,short_cents:10000000,borrow_cents:10000000,reason:'synthetic'}],nextAfter:null,limitCents:100000000});

if(u.includes('/api/exchange/issuer')||u.includes('/api/exchange/capital')){
 const products=['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10'].map(symbol=>{
  const record=issued?.symbol===symbol?issued:null,q=record?.quantity||0;
  return {symbol,ipoPriceCents:symbol==='NAGI2'?5408:10000,reference:{priceCents:12000,at:Date.now()},issued:record,
   capital:{issued:q,increased:0,treasury:0,treasuryCostCents:0,outstanding:q,circulating:0,inventory:q,available:q,reserved:0,untracked:0}};
 });
 if(opts.method==='POST'){const p=JSON.parse(opts.body);if(!u.endsWith('/api/exchange/capital')||opts.headers.Origin!=='https://hs-global-indices.chi860528.workers.dev'||p.symbol!=='NAGI'||p.quantity!==10||p.priceCents!==10000||p.action!=='ipo')return Response.json({error:'bad issuer'}, {status:400});if(issued)return Response.json({error:'duplicate POST'}, {status:409});issued={...p,ipoPriceCents:p.priceCents,issuerLogin:'linheng0310',costCents:p.priceCents*p.quantity,requested:p.quantity,at:Date.now()};return Response.json({ok:true,record:issued})}
 return Response.json({brokerSeparated:true,capitalVersion:2,events:issued?[issued]:[],sellOrders:[],issuer:{login:'linheng0310',accountId:'0'.repeat(64),revision:issued?1:0,balanceCents:0,verifiedAt:Date.now(),holdings:[]},products,records:issued?[issued]:[],maxQuantity:100000})
}
if(u.includes('/api/recognition/broker/settings')){paused=true;return Response.json({ok:true})}
if(u.endsWith('/api/recognition/broker'))return Response.json({settings:{paused,reason:'synthetic',revision:0},requests:[]});
if(u.includes('/api/paper/migration/broker')){if(opts.method==='POST'){if(!paused)return Response.json({error:'not paused'},{status:409});const p=JSON.parse(opts.body);if(p.version!==2||p.prices.long!==1000||p.rows.length!==1||p.rows[0].long!==50)return Response.json({error:'bad plan'},{status:400});attempt++;if(attempt===1)return Response.json({error:'synthetic network uncertain'},{status:503});receipt={id:1,plan_hash:p.planHash,source_hash:p.sourceHash,applied:1,accounts:1,basis_version:2,long_price_cents:p.prices.long,inverse_price_cents:p.prices.inverse,leveraged_price_cents:p.prices.leveraged,appliedCents:50000,total_cents:50000,confirmed_at:Date.now()};return Response.json({ok:true,migration:receipt})}return Response.json({migration:receipt,base:100})}
return Response.json({error:'offline synthetic only'},{status:503});};`);
const child=spawn(process.execPath,['--import',pathToFileURL(mock).href,fileURLToPath(new URL('./twitch-server.mjs',import.meta.url))],{env:{...process.env,NAGI_DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
let logs='';child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);
try{
 let home;for(let i=0;i<50;i++){if(child.exitCode!==null)throw Error(logs);try{home=await fetch(base);break}catch{await new Promise(r=>setTimeout(r,100))}}
 assert(home?.ok,logs);const html=await home.text();assert.ok(html.includes(releaseVersion+' 六檔自動造市版'));assert(!html.includes('<form method="post" action="/select"'));assert.match(html,/正式撮合簿（公開）/);assert.match(html,/<nav class="nav single block"><a href="\/admin">股東總名冊（券商）<\/a><\/nav>/);assert.equal((html.match(/>正式股東交易頁<\/a>/g)||[]).length,1);assert.match(html,/<footer class="block">[\s\S]*三商品漲幅 OBS/);
 assert.match(html,/id="connection"/);assert.match(html,/textContent=d.connection/);
 const beforeLogin=await (await fetch(base+'/api/sync-status')).json();
 assert.match(beforeLogin.connection,/尚未授權/);
 const show=async path=>(await fetch(base+path)).json();
 const extraView=await show('/api/products');
 assert.deepEqual(Object.keys(extraView.products),['JS5','SHAXY','TW10']);
 assert.equal(extraView.products.TW10.candidateCount,3);
 assert(!Object.hasOwn(extraView.products.JS5,'unneeded'));
 for(const url of ['/overlay?layout=grid','/overlay?view=extra','/overlay?instrument=JS5'])assert(html.includes(url));
 const [tickerView,quotesView,historyView,invView]=await Promise.all(['/api/ticker','/api/quotes','/api/state','/api/state?instrument=inverse'].map(show));
 assert.deepEqual([tickerView.quote.market.price,tickerView.quote.inverse.price,tickerView.nagi2.price],[100,100,54.08]);
 assert.equal(tickerView.nagi2.status,'fresh');assert.equal(tickerView.fresh,true);
 assert.deepEqual([quotesView.quote.primaryRegion,historyView.quote.primaryRegion,invView.quote.primaryRegion],['US','US','US']);
 assert.equal(beforeLogin.ladder.regions[1].rank,1);
 assert.equal(historyView.quote.price,100);assert.equal(invView.quote.price,100);
 assert.equal(historyView.quote.quoteAt,tickerView.quote.quoteAt);
 assert.equal(historyView.positions[0].marketValue,null);
 assert(html.includes('https://hs-global-indices.chi860528.workers.dev'+'/holders'));

 assert(html.includes('https://hs-global-indices.chi860528.workers.dev/studio')&&html.includes('自動匡列')&&html.includes('https://hs-global-indices.chi860528.workers.dev/studio#review')&&html.includes('https://hs-global-indices.chi860528.workers.dev/studio#health'));
 assert.match(beforeLogin.discoveryText,/掃描 30 筆 · 新增 6 組 · 略過 20 筆/);assert.doesNotMatch(beforeLogin.discoveryText,/待核對/);
 const unauthorizedSupport=await fetch(base+'/admin/support');assert.equal(unauthorizedSupport.status,403);assert.match(unauthorizedSupport.headers.get('content-type'),/charset=utf-8/);assert.match(await unauthorizedSupport.text(),/同一瀏覽器/);
 const key=html.match(/name="key" value="([^"]+)"/)[1];const before=await fetch(base+'/admin');assert.equal(before.status,403);assert.match(await before.text(),/Twitch/);
 const auth=await fetch(base+'/authorize',{method:'POST',headers:{Origin:base,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({key,client})});
 assert.equal(auth.status,200);const ah=await auth.text();const url=ah.match(/href="(https:\/\/id.twitch.tv\/oauth2\/authorize[^"]+)"/)[1].replaceAll('&amp;','&');
 const state=new URL(url).searchParams.get('state');const cb=await fetch(base+'/oauth/callback?'+new URLSearchParams({state,code:'synthetic'}),{redirect:'manual'});assert.equal(cb.status,303,await cb.clone().text());const cookie=cb.headers.get('set-cookie').split(';')[0];
 for(const [path,pattern] of [['/admin',/現行股東明細/],['/admin/history',/歷史認股名冊/],['/admin/migration',/尚無可核對計畫|預覽及核對/],['/dashboard',/歷史認股/],['/overlay',/皓賢正2/]]){
  const r=await fetch(base+path,{headers:{Cookie:cookie},redirect:'manual'});assert.equal(r.status,200,path+': '+await r.clone().text());assert.match(await r.text(),pattern,path);
 }
 const creditPage=await (await fetch(base+'/admin/credits',{headers:{Cookie:cookie}})).text();assert.match(creditPage,/@synthetic_holder/);assert.match(creditPage,/股東 001/);assert.match(creditPage,/Twitch 帳號待核對/);assert.equal((creditPage.match(/name="account"/g)||[]).length,1);
 const afterLogin=await (await fetch(base+'/api/sync-status')).json();
 assert.match(afterLogin.connection,/已登入/);assert.notEqual(afterLogin.connection,beforeLogin.connection);
 const supportPage=await (await fetch(base+'/admin/support',{headers:{Cookie:cookie}})).text();assert.match(supportPage,/未找到指定名稱/);
 const preview=await (await fetch(base+'/admin/migration?long=10&inverse=100&leveraged=54.08',{headers:{Cookie:cookie}})).text();assert.match(preview,/500/);const plan=preview.match(/name="plan" value="([^"]+)"/)[1];
 const submitted=await fetch(base+'/admin/migration',{method:'POST',headers:{Origin:base,'Content-Type':'application/x-www-form-urlencoded',Cookie:cookie},body:new URLSearchParams({key,plan,long:'10',inverse:'100',leveraged:'54.08',confirmed:'yes'})});assert.equal(submitted.status,409,await submitted.clone().text());assert(existsSync(join(dir,'nagi-legacy-migration-intent-v2.json')));const locked=JSON.parse(readFileSync(join(dir,'nagi-legacy-migration-intent-v2.json'),'utf8'));assert.equal(locked.planHash,plan);assert(!JSON.stringify(locked).includes("股東 001"));
 const changed=await (await fetch(base+'/admin/migration?long=11',{headers:{Cookie:cookie}})).text();assert.match(changed,/已鎖定/);assert(!changed.includes('確認一次性結轉全部股東'));
 const blocked=await fetch(base+'/admin/requests/settings',{method:'POST',headers:{Origin:base,'Content-Type':'application/x-www-form-urlencoded',Cookie:cookie},body:new URLSearchParams({key,confirmed:'yes',revision:'0',paused:'no',reason:'mock'})});assert.equal(blocked.status,400);
 const retry=await fetch(base+'/admin/migration',{method:'POST',headers:{Origin:base,'Content-Type':'application/x-www-form-urlencoded',Cookie:cookie},body:new URLSearchParams({key,plan,long:'10',inverse:'100',leveraged:'54.08',confirmed:'yes'})});assert.equal(retry.status,200,await retry.clone().text());assert.match(await retry.text(),/已完成結轉/);
 const currentRoster=await (await fetch(base+"/admin",{headers:{Cookie:cookie}})).text();assert(!currentRoster.includes("/admin/migration")&&!currentRoster.includes("歷史結轉額"));assert(currentRoster.includes("封存稽核資料"));
 const again=await (await fetch(base+'/admin/migration',{headers:{Cookie:cookie}})).text();assert.match(again,/不.*再次執行/);
 const issuer=await (await fetch(base+'/admin/issuer',{headers:{Cookie:cookie}})).text();assert.match(issuer,/IPO 發行管理/);const issueId=issuer.match(/name="issueId" value="([^"]+)"/)[1];
 const issueBody=new URLSearchParams({key,action:'ipo',unit:'share',revision:'0',symbol:'NAGI',quantity:'10',priceCents:'10000',issueId,confirmed:'yes'}),issue=()=>fetch(base+'/admin/issuer',{method:'POST',headers:{Origin:base,'Content-Type':'application/x-www-form-urlencoded',Cookie:cookie},body:issueBody,redirect:'manual'});
 assert.equal((await issue()).status,303);assert.equal((await issue()).status,303,"exact issuer receipt replay must not POST again");
 // Follow each rendered local navigation destination with the verified synthetic admin cookie.
 const visited=new Map(),todo=['/','/admin','/admin/credits','/admin/margin-policy','/admin/issuer','/admin/support','/overlay','/trend','/admin/history'];
 while(todo.length){
  const path=todo.shift();if(visited.has(path))continue;assert(visited.size<65,"local nav loop");
  const r=await fetch(base+path,{headers:{Cookie:cookie},redirect:'manual'});assert.equal(r.status,200,path+": "+await r.clone().text());
  const markup=await r.text();assert(!markup.includes('目前無法開啟私人管理頁')&&!markup.includes('尚未符合操作條件'),path+" rendered an error");
  visited.set(path,markup.match(/<title>(.*?)<\/title>/)?.[1]||'page');
  for(const m of markup.matchAll(/href="(\/[^"]*)"/g)){const href=m[1].replaceAll('&amp;','&');if(!href.startsWith('//')&&!href.startsWith('/oauth')&&!href.startsWith('/api/')&&!visited.has(href)&&!todo.includes(href))todo.push(href);}
 }
 for(const path of ['/','/admin','/admin/credits','/admin/margin-policy','/admin/issuer','/admin/support','/overlay','/trend','/admin/history'])assert(visited.has(path));
 console.log("PASS actual synthetic authenticated local navigation GET:",[...visited.keys()].join(", "));
 const ticker=await fetch(base+'/api/ticker');assert.equal(ticker.status,200);assert(Object.hasOwn(await ticker.json(),'nagi2'));
 const old=await fetch(base+'/select',{method:'POST',headers:{Origin:base,'Content-Type':'application/x-www-form-urlencoded',Cookie:cookie},body:new URLSearchParams({key})});assert.equal(old.status,410);
 console.log('PASS local HTTP: authorization, no admin redirect loop, current roster/history/migration lock and exact retry, issuer idempotency, dashboard, three-row OBS, old form disabled');
}finally{child.kill();await once(child,'exit').catch(()=>{});rmSync(dir,{recursive:true,force:true})}

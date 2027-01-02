// Node 24. Loopback-only demonstration. No upstream fetch, files, or accounts.
import {createServer} from 'node:http';
import {PAGE,PRODUCT_PAGE,STOCK_PAGE,SEED} from '../開發備份/全球行情/worker/generated.mjs';
import {advance,initialize,publicSummary,historyPoint} from '../開發備份/全球行情/worker/engine.mjs';
import {initializeProducts,advanceProducts,publicProduct} from '../開發備份/全球行情/worker/products.mjs';
import {minimumSeason} from '../開發備份/全球行情/worker/season.mjs';

const port=8791,host='127.0.0.1',origin='http://'+host+':'+port;
const names=['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'];
const date=t=>new Date(t+28800000).toISOString().slice(0,10);
globalThis.fetch=async()=>{throw Error('離線範例禁止連外')};
let quotes=false,cache=null;
function fixtures(now){
 const start=now-45*60000,season=Math.max(159,minimumSeason(now));
 const symbols=Object.fromEntries(names.map((k,i)=>{
  const up=3+i*2,down=i+1,pressure=(up-down)/(2+up+down);
  return [k,{up,down,accounts:up+down,weightedUp:up,weightedDown:down,pressure,adjustment:i===1||i===2?0:.02*pressure}];
 }));
 const support={configured:names,monitoring:names,symbols,at:now,fresh:true,listening:true,enabled:true};
 const seed=structuredClone(SEED);
 seed.baseAt=start-60000;seed.sourceTimes={};
 seed.members=seed.members.map((m,i)=>{
  const name=m.type==='linked'?'皓賢':m.lookup==='js5'?'js5':'範例'+(i+1);
  return {...m,name,lookup:name,ranks:{},sourceAt:{},...(m.type==='linked'?{linkedBase:{at:seed.baseAt,price:100}}:{})};
 });
 let products=initializeProducts(seed,{}),state=initialize(seed);
 for(const p of Object.values(products.products))p.references={};
 const tw=seed.members.filter(m=>m.country==='TW'&&m.type==='rank'&&m.lookup!=='js5'&&!m.identityPolicy).slice(0,10);
 const points=[],ticks=[];
 for(let i=0;i<10;i++){
  const at=start+i*300000,long=100+i*.19+Math.sin(i*1.6)*.7,inverse=200-long;
  const rows=quotes?[...tw.map((m,j)=>({name:m.lookup,rank:j+5+i})),{name:'js5',rank:90-i*5},{name:'Shaxy',rank:45+i*4}]:[];
  const raw=Object.fromEntries(['AP','NA','EU'].map(k=>[k,{season,at,rows:k==='AP'?rows:[],totalPages:k==='AP'&&rows.length?1:0}]));
  const linked=quotes?{season,at,price:long,fresh:true,ranks:{AP:50-i}}:null;
  state=advance(seed,state,raw,linked,at,{fairness:true,formalOpen:true});
  products=advanceProducts(seed,products,raw,at,{},null,{...support,at});
  if(quotes){ticks.push({t:at,long,inverse});points.push(historyPoint(seed,state))}
 }
 const summary=publicSummary(seed,state);summary.collector='recent';
 if(!quotes)Object.assign(summary.linked,{price:null,pct:null,underlyingPct:null,at:null});
 const last=ticks.at(-1);
 const side=key=>({price:last[key],change:last[key]-100,rankContribution:last[key]-100,crowdContribution:0,volume:0,buy:0,sell:0});
 const feed=quotes?{season,observedAt:now,quoteAt:now,fresh:true,long:side('long'),inverse:side('inverse'),
  regions:['AP','US','EU'].map((region,i)=>({region,observedAt:now,rank:i?null:41,weight:i?0:1,status:i?'notFound':'found',price:i?null:last.long,change:i?null:last.long-100})),
  points:ticks,intraday:ticks.map(x=>[x.t,x.long,x.inverse,0,0]),daily:[],total:0}:null;
 const list=Object.fromEntries(['JS5','SHAXY','TW10'].map(k=>[k,publicProduct(products,k,now,support)]));
 return {at:now,prices:{NAGI:last?.long,NAGIL:summary.linked.price,NAGIR:last?.inverse,...Object.fromEntries(Object.entries(list).map(([k,p])=>[k,p.price]))},
  routes:{'/api/support':{support},'/api/market':{syncedAt:quotes?now:null,feed},'/api/summary':summary,
   '/api/history':{points,days:[]},'/api/products':{asOf:now,products:list},...Object.fromEntries(Object.entries(list).map(([k,v])=>['/api/products/'+k,v]))}};
}
function preview(html){
 const banner=`<div id="previewBar" role="navigation"><strong>V33.2 離線範例 · 合成資料</strong><a href="/mode/support" aria-current="${!quotes}">人氣與試撮</a><a href="/mode/quotes" aria-current="${quotes}">含行情</a><a href="/stocks">六檔總覽</a><span id="previewNote">不連外，交易停用</span></div>
 <style>#previewBar{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px 12px;padding:7px 8px;margin-bottom:10px;background:#392f1e;color:#ffdc8c;font:13px/1.5 system-ui}#previewBar a{color:#ffedc3!important;padding:3px 9px;border:1px solid #a58d59;border-radius:5px;text-decoration:none}#previewBar a[aria-current=true]{background:#ffdc8c;color:#25251c!important}</style>
 <script>document.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&(a.origin!==location.origin||a.pathname.startsWith('/preview-only'))){e.preventDefault();e.stopImmediatePropagation();const n=document.getElementById('previewNote');n.textContent='離線預覽已停用外站入口';n.scrollIntoView({block:'nearest'})}},true)</script>`;
 if(!html.includes('<body>'))html=html.replace('<main>','<body><main>');
 return html.replaceAll('https://nagi-market-live.bloomycocoa1024.chatgpt.site','/preview-only')
  .replace(/<body(?:\s[^>]*)?>/i,m=>m+banner);
}
function book(k,d){
 const cents=Math.round(d.prices[k]*100);
 const basis=k==='NAGIL'?5408:10000;
 const trial={source:'ipo',season:minimumSeason(d.at),priceCents:basis,minPriceCents:Math.ceil(basis*95/100),maxPriceCents:Math.floor(basis*105/100)};
 const levels=sign=>quotes?Array.from({length:5},(_,i)=>({priceCents:cents+sign*(i+1),quantity:(i+1)*100})):[];
 const trades=quotes?[{priceCents:cents,quantity:100,at:d.at}]:[];
 return {symbol:k,asOf:d.at,...(quotes?{}:{trial}),bids:levels(-1),asks:levels(1),trades,lastTrade:trades[0]??null,
  daily:{day:date(d.at),volume:quotes?100:0,count:trades.length},reference:quotes?{priceCents:cents,at:d.at}:null};
}
const app=createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
 function send(status,body,type='text/plain'){
  res.writeHead(status,{'Content-Type':type+'; charset=utf-8'});res.end(body);
 }
 try{
  if(req.method!=='GET'||req.headers.host!==host+':'+port)return send(403,'僅限本機預覽');
  const u=new URL(req.url,origin),path=u.pathname;
  if(u.origin!==origin)return send(403,'禁止連外');
  if(path==='/mode/quotes'||path==='/mode/support'){
   quotes=path.endsWith('/quotes');cache=null;res.writeHead(303,{Location:'/stocks'});return res.end();
  }
  if(path==='/favicon.ico')return send(204,'');
  if(path==='/'||path==='/stocks')return send(200,preview(PAGE),'text/html');
  const k=path.split('/')[2];
  if(path==='/stock/'+k&&names.includes(k))return send(200,preview(k==='NAGIL'?PAGE:k==='NAGI'||k==='NAGIR'?STOCK_PAGE:PRODUCT_PAGE),'text/html');
  if(!path.startsWith('/api/'))return send(404,'離線範例不提供交易或外站功能');
  if(!cache||Date.now()-cache.at>15000)cache=fixtures(Date.now());
  const symbol=u.searchParams.get('symbol');
  const value=path==='/api/public-book'&&names.includes(symbol)?book(symbol,cache):cache.routes[path];
  return value?send(200,JSON.stringify(value),'application/json'):send(404,'沒有此範例資料');
 }catch(e){console.error(e.message);send(500,'離線範例載入失敗')}
});
app.on('error',e=>{console.error(e.code==='EADDRINUSE'?'8791 已被其他程序使用，請先關閉舊預覽。':e.message);process.exitCode=1});
app.listen(port,host,()=>{
 console.log('離線六檔預覽 '+origin+'/stocks  ｜  Ctrl+C 關閉')
 if(process.platform==='win32'&&process.argv.includes('--open')){
  const url='http://127.0.0.1:8791/stocks';
  import('node:child_process').then(({spawn})=>{
   const child=spawn('explorer.exe',[url],{detached:true,stdio:'ignore'});
   child.on('error',()=>console.log('請手動開啟 '+url));
   child.unref();
  }).catch(()=>console.log('請手動開啟 '+url));
 }
});

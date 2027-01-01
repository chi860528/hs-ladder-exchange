;(function(){
 const ticker=location.pathname.split('/').pop().toUpperCase(),sym=ticker==='NAGI2'?'NAGIL':ticker;
 if(!['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'].includes(sym))return;
 const find=id=>document.getElementById(id),write=(id,v)=>find(id).textContent=v;
 const cash=v=>Number.isSafeInteger(v)?(v/100).toLocaleString('zh-TW',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
 const qty=v=>Number.isSafeInteger(v)?v.toLocaleString('zh-TW'):'—';
 const clock=v=>Number.isSafeInteger(v)?new Date(v).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}):'—';
 function row(values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}return tr}
 function empty(id,msg,columns){const tr=row([msg]);tr.firstChild.colSpan=columns;find(id).replaceChildren(tr)}
 let inFlight=false;
 function unavailable(){find('pbMetrics').hidden=true;find('pbDetails').hidden=true;for(const id of ['pbLast','pbVolume','pbBid','pbAsk','pbBidQty','pbAskQty'])write(id,'—');write('pbLastTime','未取得');write('pbCount','未取得');write('pbTime','暫時無法讀取撮合簿');write('pbNote','公開撮合暫不可用，不將缺值當成零成交。天梯與應援參考行情仍獨立顯示。');empty('pbDepth','未取得委託資料',4);empty('pbTape','未取得成交資料',3)}
 // Only whitelisted, anonymous market data may cross the two public sites.
 const activeSymbol=sym==='NAGIL'?'NAGI2':sym;
 const referenceAge=sym==='NAGIL'?480000:720000;
 let referenceTimer;
 function cancelReferenceTimer(){
  if(referenceTimer!==undefined){clearTimeout(referenceTimer);referenceTimer=undefined}
 }
 // Expire only the quote message. Orders and trades have their own timestamps.
 function showReference(q){
  const remaining=q?q.at+referenceAge+1-Date.now():0;
  const note=remaining>0?'正式委託參考價 '+cash(q.priceCents)+'（'+clock(q.at)+'）':'暫停新增委託，未成交部分可撤單。';
  write('pbNote',note+'　成交、天梯、應援互相獨立，成交量不代表爐石場次。');
  if(remaining>0&&typeof setTimeout==='function')referenceTimer=setTimeout(()=>showReference(null),remaining);
 }
 const day=stamp=>new Date(stamp+28800000).toISOString().slice(0,10);
 const integer=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
 function readTrial(x,now){
  const t=x.trial,d=new Date(now+28800000),season=159+12*(d.getUTCFullYear()-2027)+d.getUTCMonth();
  if(x.reference!==null||t?.source!=='ipo'||season<159||t.season!==season||day(x.asOf).slice(0,7)!==day(now).slice(0,7))return null;
  const priceCents=sym==='NAGIL'?5408:10000,minPriceCents=Math.ceil(priceCents*95/100),maxPriceCents=Math.floor(priceCents*105/100);
  if(t.priceCents!==priceCents||t.minPriceCents!==minPriceCents||t.maxPriceCents!==maxPriceCents)return null;
  return {priceCents,minPriceCents,maxPriceCents};
 }
 function readDepth(row){
  if(!integer(row?.priceCents,1)||!integer(row.quantity,1))throw Error('invalid depth');
  return {priceCents:row.priceCents,quantity:row.quantity};
 }
 async function readBook(direct){
  const url=direct?'https://nagi-market-live.bloomycocoa1024.chatgpt.site/api/exchange/book?symbol='+sym:'/api/public-book?symbol='+sym;
  const options={cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'};
  if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)options.signal=AbortSignal.timeout(direct?9000:5000);
  const response=await fetch(url,options);
  if(!response.ok)throw Error('unavailable');
  const x=await response.json(),now=Date.now(),onTime=t=>integer(t,1)&&t<=now+10000;
  if(x?.symbol!==(direct?activeSymbol:sym)||!onTime(x.asOf)||now-x.asOf>90000)throw Error('stale book');
  const bids=x.bids.slice(0,5).map(readDepth),asks=x.asks.slice(0,5).map(readDepth);
  const trades=x.trades.slice(0,8).map(v=>{if(!onTime(v.at))throw Error('invalid time');return {...readDepth(v),at:v.at}});
  const d=x.daily;
  const daily=d&&integer(d.volume)&&integer(d.count)&&(!direct||d.day===day(x.asOf))&&day(x.asOf)===day(now)?{volume:d.volume,count:d.count}:null;
  const q=x.reference;
  const reference=integer(q?.priceCents,1)&&onTime(q.at)&&now-q.at<=referenceAge?{priceCents:q.priceCents,at:q.at}:null;
  return {bids,asks,trades,daily,reference,trial:readTrial(x,now),asOf:x.asOf,lastTrade:trades[0]||null};
 }
 async function refreshBook(){
  if(inFlight)return;inFlight=true;
  try{
   let b,source='撮合簿 ';
   try{b=await readBook(false)}catch{b=await readBook(true);source='獨立撮合簿 ';}
   find('pbMetrics').hidden=false;find('pbDetails').hidden=false;const bid=b.bids[0],ask=b.asks[0],last=b.lastTrade;write('pbTime',source+clock(b.asOf));
   write('pbLast',cash(last?.priceCents));write('pbLastTime',last?clock(last.at):'尚無成交');
   write('pbVolume',qty(b.daily?.volume));write('pbCount',b.daily?qty(b.daily.count)+' 筆・台北日界':'今日統計待取得');
   write('pbBid',cash(bid?.priceCents));write('pbBidQty',bid?qty(bid.quantity)+' 股':'無買單');
   write('pbAsk',cash(ask?.priceCents));write('pbAskQty',ask?qty(ask.quantity)+' 股':'無賣單');
   cancelReferenceTimer();
   const trial=b.trial;
   if(trial){
    write('pbNote','開放試撮 ｜ IPO 基準 '+cash(trial.priceCents)+' ｜ 限價範圍 '+cash(trial.minPriceCents)+' 至 '+cash(trial.maxPriceCents)+'。'+
     (ask?'':'目前沒有賣單，買單須等對手掛賣。')+'不同帳戶的買價達到或高於賣價才會成交，並更新部位與符文石餘額。未成交部分可撤單。');
   }else{
    showReference(b.reference);
   }
   const d=find('pbDepth'),t=find('pbTape');d.replaceChildren();t.replaceChildren();
   for(let i=0;i<5;i++){const x=b.bids[i],y=b.asks[i];d.append(row([qty(x?.quantity),cash(x?.priceCents),cash(y?.priceCents),qty(y?.quantity)]))}
   for(const x of b.trades.slice(0,8))t.append(row([clock(x.at),cash(x.priceCents),qty(x.quantity)]));if(!b.trades.length)empty('pbTape','尚無成交',3);
  }catch{cancelReferenceTimer();unavailable()}finally{inFlight=false}
 }
 find('pbDirect').href='https://hs-global-indices.chi860528.workers.dev/book?symbol='+sym;
function capStrip(getSymbol){
 const root=document.getElementById('pbCapital');
 if(!root?.querySelector)return ()=>{};
 const base=['issued','treasury','outstanding','circulating'];
 const fields=['issued', 'treasury', 'outstanding', 'circulating', 'available', 'reserved', 'shortDebt', 'netShares', 'longHoldings', 'sellReserved', 'coverReserved', 'pendingShort', 'tradeVolume', 'shortSold', 'covered', 'preIssueVolume', 'difference', 'shortDifference', 'financed', 'marginShort', 'borrowed', 'borrowShort', 'daytradeShort'];
 const put=(name,value)=>root.querySelector('[data-cap="'+name+'"]').textContent=value;
 let rows=[],asOf=0,last=0,busy=false;
 function draw(){
  const sym=getSymbol(),e=rows.find(x=>x.symbol===(sym==='NAGIL'?'NAGI2':sym));
  const stamp=e?.asOf??asOf;
  const validTime=Number.isSafeInteger(stamp)&&stamp>0&&stamp<=Date.now()+10000&&Date.now()-stamp<=120000;
  const ok=e&&(!stamp||validTime)&&base.every(k=>Number.isSafeInteger(e[k])&&e[k]>=0&&e[k]<=100000000)
   &&e.issued===e.outstanding+e.treasury&&e.circulating<=e.outstanding;
  const detailed=ok&&validTime&&typeof e.reconciled==='boolean';
  for(const k of fields)put(k,ok&&(detailed||base.includes(k))&&Number.isSafeInteger(e[k])?e[k].toLocaleString('zh-TW')+' 股':'—');
  put('time',ok&&validTime?'股本更新 '+new Date(stamp).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})+'（台北）':ok?'來源未提供更新時間':'股本資料暫時無法取得');
  put('issue',ok?(e.issued?'發行完成':'尚未發行'):'發行待確認');
  put('stage',detailed&&e.listingStatus==='listed'?'天梯正式上市':detailed&&e.listingStatus==='trial'?'試撮中':'天梯狀態待確認');
  put('status',detailed?(e.reconciled?'帳務相符':'帳務有差異'):'待核對');
 }
 return async function update(force=false){
  draw();
  if(busy||(!force&&Date.now()-last<25000)||document.hidden)return;
  busy=true;
  try{
   const options={credentials:'omit',cache:'no-store',redirect:'error'};
   if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)options.signal=AbortSignal.timeout(10000);
   const r=await fetch('/api/exchange/capital',options);
   if(!r.ok)throw Error();
   const data=await r.json();
   if(!['V33.2','V33.3'].includes(data.version)||!Array.isArray(data.products))throw Error();
   rows=data.products.filter(p=>p&&typeof p.symbol==='string');asOf=data.asOf??0;
  }catch{rows=[];asOf=0}finally{last=Date.now();busy=false;draw()}
 };
}

 const updateCap=capStrip(()=>sym);updateCap();setInterval(()=>updateCap(),30000);
 find('publicBook').hidden=false;refreshBook();setInterval(refreshBook,30000);
})();

;(function(){
 /*@rules*/
 const ticker = location.pathname.split('/').pop().toUpperCase()
 const sym = marketRules.toPublic(ticker)
 if (!sym) return
 const find=id=>document.getElementById(id),write=(id,v)=>find(id).textContent=v;
 const cash=v=>Number.isSafeInteger(v)?(v/100).toLocaleString('zh-TW',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
 const qty=v=>Number.isSafeInteger(v)?v.toLocaleString('zh-TW'):'—';
 const clock=v=>Number.isSafeInteger(v)?new Date(v).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}):'—';
 function row(values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}return tr}
 function empty(id,msg,columns){const tr=row([msg]);tr.firstChild.colSpan=columns;find(id).replaceChildren(tr)}
 let inFlight=false;
 function unavailable(){find('pbMetrics').hidden=true;find('pbDetails').hidden=true;for(const id of ['pbLast','pbVolume','pbBid','pbAsk','pbBidQty','pbAskQty'])write(id,'—');write('pbLastTime','未取得');write('pbCount','未取得');write('pbTime','暫時無法讀取撮合簿');write('pbNote','公開撮合暫不可用，不將缺值當成零成交。天梯與應援參考行情仍獨立顯示。');empty('pbDepth','未取得委託資料',4);empty('pbTape','未取得成交資料',3)}
 // Only whitelisted, anonymous market data may cross the two public sites.
 const activeSymbol=marketRules.toLedger(sym);
 const referenceAge=marketRules.quoteAge(sym);
 let referenceTimer;
 function cancelReferenceTimer(){
  if(referenceTimer!==undefined){clearTimeout(referenceTimer);referenceTimer=undefined}
 }
 // Expire only the quote message. Orders and trades have their own timestamps.
 function showReference(q){
  const remaining=q?q.at+referenceAge+1-Date.now():0;
  const note=remaining>0?'正式委託參考價 '+cash(q.priceCents)+'（'+clock(q.at)+'）。五檔彙總觀眾與券商的實際委託。券商自動造市隨參考價調整，資金不足時減少或暫停委買，庫存不足時減少或暫停委賣。':'缺少有效參考價，券商暫停自動造市。暫停新增委託，未成交部分可撤單。';
  write('pbNote',note);
  if(remaining>0&&typeof setTimeout==='function')referenceTimer=setTimeout(()=>showReference(null),remaining);
 }
 const day=stamp=>new Date(stamp+28800000).toISOString().slice(0,10);
 const integer=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
 const readTrial=(book,now)=>marketRules.trialFromBook(book,sym,now)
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
     (ask?'':'目前沒有賣單，買單須等對手掛賣。')+'已發行商品在試撮基準有效時，由券商按 IPO 基準自動造市，僅限現股。試撮期間禁止新增開空，可回補或撤單。');
   }else{
    showReference(b.reference);
   }
   const d=find('pbDepth'),t=find('pbTape');d.replaceChildren();t.replaceChildren();
   for(let i=0;i<5;i++){const x=b.bids[i],y=b.asks[i];d.append(row([qty(x?.quantity),cash(x?.priceCents),cash(y?.priceCents),qty(y?.quantity)]))}
   for(const x of b.trades.slice(0,8))t.append(row([clock(x.at),cash(x.priceCents),qty(x.quantity)]));if(!b.trades.length)empty('pbTape','尚無成交',3);
  }catch{cancelReferenceTimer();unavailable()}finally{inFlight=false}
 }
 find('pbDirect').href='https://hs-global-indices.chi860528.workers.dev/book?symbol='+sym;
/*@capitalStrip*/

 const updateCap=capStrip(()=>sym);updateCap();setInterval(()=>updateCap(),30000);
 find('publicBook').hidden=false;refreshBook();setInterval(refreshBook,30000);
})();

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
 async function refreshBook(){
  if(inFlight)return;inFlight=true;
  try{
   const r=await fetch('/api/public-book?symbol='+sym,{cache:'no-store'});if(!r.ok)throw Error();const b=await r.json();
   if(b.symbol!==sym||!Number.isSafeInteger(b.asOf)||Date.now()-b.asOf>90000||b.asOf>Date.now()+10000)throw Error();
   find('pbMetrics').hidden=false;find('pbDetails').hidden=false;const bid=b.bids[0],ask=b.asks[0],last=b.lastTrade;write('pbTime','撮合簿 '+clock(b.asOf));
   write('pbLast',cash(last?.priceCents));write('pbLastTime',last?clock(last.at):'尚無成交');
   write('pbVolume',qty(b.daily?.volume));write('pbCount',b.daily?qty(b.daily.count)+' 筆・台北日界':'今日統計待取得');
   write('pbBid',cash(bid?.priceCents));write('pbBidQty',bid?qty(bid.quantity)+' 股':'無買單');
   write('pbAsk',cash(ask?.priceCents));write('pbAskQty',ask?qty(ask.quantity)+' 股':'無賣單');
   write('pbNote',(b.reference?'正式委託參考價 '+cash(b.reference.priceCents)+'（'+clock(b.reference.at)+'）':'尚未有有效委託參考價；暫停新增委託。')+'　成交、天梯、應援互相獨立，成交量不代表爐石場次。');
   const d=find('pbDepth'),t=find('pbTape');d.replaceChildren();t.replaceChildren();
   for(let i=0;i<5;i++){const x=b.bids[i],y=b.asks[i];d.append(row([qty(x?.quantity),cash(x?.priceCents),cash(y?.priceCents),qty(y?.quantity)]))}
   for(const x of b.trades.slice(0,8))t.append(row([clock(x.at),cash(x.priceCents),qty(x.quantity)]));if(!b.trades.length)empty('pbTape','尚無成交',3);
  }catch{unavailable()}finally{inFlight=false}
 }
 find('pbDirect').href='https://nagi-market-live.bloomycocoa1024.chatgpt.site/book?symbol='+sym;find('publicBook').hidden=false;refreshBook();setInterval(refreshBook,30000);
})();

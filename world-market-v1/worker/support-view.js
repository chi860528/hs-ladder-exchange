// Six independent popularity summaries. A missing ladder quote never hides a valid vote.
;(function(){
 const route=location.pathname.toUpperCase(), directory=route==='/STOCKS';
 if(typeof document==='undefined')return;
 const names=['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'];
 const symbol=route==='/STOCK/NAGI2'?'NAGIL':route.split('/').pop();
 if(!directory&&(!route.startsWith('/STOCK/')||!names.includes(symbol)))return;
 const $=k=>document.getElementById(k);
 const put=(k,v)=>{if($(k))$(k).textContent=v};
 const time=t=>Number.isSafeInteger(t)?new Date(t).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hourCycle:'h23'}):'—';
 const pct=n=>Number.isFinite(n)?(n>0?'+':'')+(n*100).toFixed(2)+'%':'—';
 const integer=n=>Number.isSafeInteger(n)&&n>=0;
 let latest=null,failed=false,busy=false;
 function draw(k){
  const s=latest,item=s?.symbols?.[k], n=Date.now(), age=n-s?.at;
  const bound=Array.isArray(s?.configured)&&s.configured.includes(k);
  const valid=bound&&s.enabled===true&&integer(item?.up)&&integer(item?.down)&&item.up+item.down===item.accounts;
  const fresh=valid&&integer(s.at)&&age>=-10000&&age<=120000&&s.fresh!==false&&(!integer(item.expiresAt)||n<item.expiresAt);
  const active=fresh&&(Array.isArray(s.monitoring)?s.monitoring.includes(k):s.listening===true);
  const label=failed?'人氣連線中斷':!s?'人氣待同步':!bound?'尚未配對':!fresh?'人氣已過期':active?'應援監聽中':'暫停接收應援';
  if(directory){
   const el=$('cheer-'+k); if(!el)return;
   el.textContent=fresh?label+'  ·  看好 '+item.up+'  /  看淡 '+item.down:label;
   el.dataset.live=active&&!failed?'yes':'no';return;
  }
  const panel=$('supportPanel');if(!panel)return;
  panel.hidden=false;
  const derived=k==='NAGIL'||k==='NAGIR',direct=k!=='NAGI'&&!derived;
  const p=direct&&typeof data!=='undefined'&&data?.symbol===k?data:null;
  put('supportStatus',label+(fresh?'　'+time(s.at):''));
  $('supportStatus').dataset.live=active&&!failed?'yes':'no';
  put('supportUp',fresh?item.up:'—');put('supportDown',fresh?item.down:'—');
  put('supportEffectLabel',derived?'淨支持度':'應援貢獻估計');
  put('supportEffect',fresh?pct(derived?item.pressure:item.adjustment):'—');
  put('svLabel',direct?'末筆報價已計入':'應援計價');
  put('svValue',direct?(p?.listing?pct(p.supportAdjustment):'—'):derived?'僅供觀察':'上限 ±2%');
  let note=derived?'應援只顯示觀眾看法，價格依正股追蹤規則計算。':direct?'天梯有有效報價後才計入，個別上限 ±2%。':'應援與原有人氣合併計算，合計限幅 ±5%。';
  if(direct&&p?.carryAt===p?.at&&p?.carryAt)note='換月首筆承接前月收盤，下一次有效觀測恢復計價。';
  else if(direct&&p?.supportState==='held')note='人氣同步中斷，末筆報價暫留 '+time(p.supportAppliedAt)+' 的加成。';
  else if(direct&&p?.supportState==='expired')note='舊應援已到期，未收到新應援前不再加價。';
  if(!fresh)note='目前沒有可核對的即時票數。'+note;
  if(failed&&fresh)note='暫列最近一次同步的票數。'+note;
  put('supportNote',note+' 每帳號每檔 24 小時一票，票效逐步衰減，週一重置人氣。持股按月結算。');
 }
 function repaint(){for(const k of directory?names:[symbol])draw(k)}
 async function refreshSupport(){
  if(busy)return;busy=true;
  try{
   const r=await fetch('/api/support',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(9000)});
   if(!r.ok)throw Error('unavailable');
   const s=(await r.json()).support;
   if(s&&latest&&s.at<latest.at)throw Error('older snapshot');
   latest=s||null;failed=false;
  }catch{failed=true}finally{busy=false;repaint()}
 }
 if(!directory)document.addEventListener('product-quote',repaint);
 repaint();refreshSupport();setInterval(refreshSupport,20000);
})();

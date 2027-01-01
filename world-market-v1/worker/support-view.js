// Six independent popularity summaries. A missing ladder quote never hides a valid vote.
;(function(){
 const route=location.pathname.toUpperCase(), directory=route==='/STOCKS';
 if(typeof document==='undefined')return;
 const names=['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'];
 const currentSymbol=()=>{const k=location.pathname.toUpperCase().split('/').pop();return k==='NAGI2'?'NAGIL':k};
 if(!directory&&(!route.startsWith('/STOCK/')||!names.includes(currentSymbol())))return;
 const $=k=>document.getElementById(k);
 const put=(k,v)=>{if($(k))$(k).textContent=v};
 const time=t=>Number.isSafeInteger(t)?new Date(t).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hourCycle:'h23'}):'—';
 const pct=n=>Number.isFinite(n)?(n>0?'+':'')+(n*100).toFixed(2)+'%':'—';
 const integer=n=>Number.isSafeInteger(n)&&n>=0;
 let latest=null,failed=false,busy=false,missing='人氣待同步';
 // Use the quote already shown on this page. Votes can refresh before a new
 // ladder observation, so the estimate must never stand in for the applied rate.
 function lastQuote(k){
  if(k==='NAGI'||k==='NAGIR')return typeof raw==='undefined'?null:raw?.feed?.[k==='NAGI'?'long':'inverse'];
  const p=typeof data==='undefined'?null:data;
  if(k==='NAGIL')return p?.linked?.listing?p.linked:null;
  return p?.symbol===k&&p.listing?p:null;
 }
 function draw(k){
  const s=latest,item=s?.symbols?.[k], n=Date.now(), age=n-s?.at;
  const bound=Array.isArray(s?.configured)&&s.configured.includes(k);
  const valid=bound&&s.enabled===true&&integer(item?.up)&&integer(item?.down)&&item.up+item.down===item.accounts;
  const fresh=valid&&integer(s.at)&&age>=-10000&&age<=120000&&s.fresh!==false&&(!integer(item.expiresAt)||n<item.expiresAt);
  const audit=s?.audit;
  const paired=!audit||audit.paired?.includes(k)&&audit.checkedAt&&n-audit.checkedAt<=120000;
  const confirmed=!audit||audit.add?.includes(k)&&audit.update?.includes(k)&&audit.signalAt&&n-audit.signalAt<=120000;
  const active=fresh&&paired&&confirmed&&(Array.isArray(s.monitoring)?s.monitoring.includes(k):s.listening===true);
  const open=active&&(!audit||audit.redeemable?.includes(k));
  const label=failed?'人氣連線中斷':!s?missing:!bound?'尚未配對':!fresh?'人氣已過期':!paired?'獎勵待核對':!active?'暫停接收應援':!open?'兌換條件待核對':!audit?'監聽待核對':audit.counted?.[k]>0||item.accounts>0?'應援監聽中':'監聽中，尚無有效票';
  if(directory){
   const el=$('cheer-'+k); if(!el)return;
   el.textContent=fresh?label+'  ·  看好 '+item.up+'  /  看淡 '+item.down:label;
   el.dataset.live=open&&!failed?'yes':'no';return;
  }
  const panel=$('supportPanel');if(!panel)return;
  panel.hidden=false;
  const derived=k==='NAGIL'||k==='NAGIR',direct=k!=='NAGI'&&!derived;
  const p=lastQuote(k);
  put('supportStatus',label+(fresh?'　'+time(s.at):''));
  $('supportStatus').dataset.live=open&&!failed?'yes':'no';
  put('supportUp',fresh?item.up:'—');put('supportDown',fresh?item.down:'—');
  put('supportEffectLabel','本檔應援估計');
  put('supportEffect',fresh?pct(item.priceAdjustment??item.adjustment):'—');
  put('svLabel','末筆報價已計入');
  put('svValue',pct(p?.supportAdjustment));
  let note=k==='NAGIR'?'反1先反向追蹤正股，再計入反1應援。看好反1會調高反1參考價。':
   k==='NAGIL'?'正2先追蹤正股單日報酬的兩倍，再計入正2應援。應援加成不加倍。':
   '有效應援會在下一輪有效報價時計入。';
  if(direct&&p?.carryAt===p?.at&&p?.carryAt)note='換月首筆承接前月收盤，下一次有效觀測恢復計價。';
  else if(direct&&p?.supportState==='held')note='人氣同步中斷，末筆報價暫留 '+time(p.supportAppliedAt)+' 的加成。';
  else if(direct&&p?.supportState==='expired')note='舊應援已到期，未收到新應援前不再加價。';
  if(!fresh)note='目前沒有可核對的即時票數。'+note;
  if(failed&&fresh)note='暫列最近一次同步的票數。'+note;
  put('supportNote',note+' Twitch 確認完成後才核票。天梯每 5 分鐘更新，上市商品每分鐘重算，試撮價維持不變。每檔獨立計算，調整上限 ±2%，應援不會自動成交。每帳號每檔 24 小時一票，票效逐步衰減，週一重置人氣。');
 }
 function repaint(){for(const k of directory?names:[currentSymbol()])draw(k)}
 async function refreshSupport(){
  if(busy)return;busy=true;
  try{
   const r=await fetch('/api/support',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(9000)});
   if(!r.ok)throw Error('unavailable');
   const data=await r.json(),s=data.support;
   missing=({not_received:'尚未收到應援同步',expired:'人氣已過期',invalid:'人氣資料待核對',storage_unavailable:'人氣讀取失敗'})[data.status]||'人氣待同步';
   if(s&&latest&&s.at<latest.at)throw Error('older snapshot');
   latest=s||null;failed=false;
  }catch{failed=true}finally{busy=false;repaint()}
 }
 if(!directory)document.addEventListener('product-quote',repaint);
 repaint();refreshSupport();setInterval(refreshSupport,20000);
})();

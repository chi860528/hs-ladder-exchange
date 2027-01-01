// A request floor only. An official matching region and season must confirm every quote.
export function minimumSeason(at=Date.now()){
 const d=new Date(at+28800000);
 return 159+12*(d.getUTCFullYear()-2027)+d.getUTCMonth();
}
export function ladderStatus(region,r,now=Date.now()){
 const d=r?.data, accepted=(r?.ok||r?.status===404)&&d?.region===region&&
    Number.isSafeInteger(d.seasonId)&&d.seasonId>=minimumSeason(now)&&!d.isFallback;
 const rank=d?.rows?.[0]?.rank;
 const kind=!accepted?'unavailable':r.ok&&Number.isSafeInteger(rank)&&rank>0?'found':
    d.totalSize===0||d.totalPages===0?'empty':'searching';
 return {region,kind,season:accepted?d.seasonId:null,rank:kind==='found'?rank:null,
   total:accepted&&Number.isSafeInteger(d.totalSize)?d.totalSize:null,
   checked:accepted?(d.checkedPages?.length??1):0,
   pages:accepted?d.totalPages:null,at:now};
}
export const ladderPanel=`<section class="sources" aria-label="三服天梯檢查">
<div class="sourceHeading"><h2>皓賢 · 三服標準天梯</h2><span id="ladderClock">正在檢查官方榜單</span></div>
<div class="sourcesGrid">${[['AP','亞服'],['US','美服'],['EU','歐服']].map(([id,name])=>
 '<div class="sourceCard"><div>'+name+' <small>'+id+'</small></div><b id="ladder-'+id+'">查詢中</b><small id="ladder-info-'+id+'">等待官方回應</small></div>').join('')}</div>
<p id="ladderHint">名次以當季官方資料為準。即使沒有報價，六檔人氣仍可獨立接收。</p></section>`;
export const ladderStyle=`
body{overflow-wrap:anywhere}.sources{padding:18px 20px;border:1px solid #405a71;border-radius:12px;background:#101f2d;margin:16px 0 20px}.sourceHeading{display:flex;gap:6px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.sources h2{font-size:19px;margin:0}.sources p,.sources small,#ladderClock{font-size:14px;color:#b2c6d8;margin:0}.sourcesGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0}.sourceCard{border-radius:7px;padding:12px 15px;background:#1b3043}.sourceCard b{display:block;font-size:19px;color:#f1f6fc;margin:3px 0}.sourceCard b[data-state=found]{color:#70d8a0}.sourceCard b[data-state=unavailable],.sourceCard b[data-state=delayed]{color:#ffb37e}
#connection{color:#f4ce8b}#connection[data-state=live]{color:#70d8a0}
@media(max-width:620px){.sources{padding:13px}.sourcesGrid{grid-template-columns:minmax(0,1fr);gap:7px}.sourceCard{padding:9px 12px;display:grid;grid-template-columns:5em 1fr;align-items:center}.sourceCard b{font-size:17px}.sourceCard>small{grid-column:2}.pair-actions form,.sync-channel label,form label{min-width:0;max-width:100%}.nav a{overflow-wrap:anywhere}h1{font-size:24px}}
`;
export const ladderScript=`
function drawLadder(info){
 const el=id=>document.getElementById(id);
 const clock=t=>new Date(t).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hourCycle:'h23'});
 el("ladderClock").textContent=info?.at?'S'+info.floor+'  ·  天梯 '+clock(info.at)+(info.quoteAt?'  ·  報價 '+clock(info.quoteAt):''):'等待全球站行情';
 for(const x of info?.regions||[]){
  const n=el('ladder-'+x.region),t=el('ladder-info-'+x.region);
  if(!n||!t)continue;
  const status=Date.now()-x.at>(info.source==='official-ladder-v1'?720000:120000)?'delayed':x.kind;
  n.dataset.state=status;
  n.textContent=({found:'#'+x.rank,empty:'當季空榜',searching:'本輪未找到',unavailable:'來源未確認',delayed:'等待更新'})[status];
  const size=x.total==null?'':'  ·  共 '+x.total.toLocaleString('zh-TW')+' 人';
  t.textContent=status==='unavailable'?(x.rank?'上次 #'+x.rank+'，等待更新':'稍後自動重試'):'S'+x.season+size+(status==='searching'&&x.pages>1?'  ·  本輪掃描 '+x.checked+' 頁':'');
 }
 const message={pending:'正在讀取全球站報價。',connection:'本機未能連上全球站行情服務。',empty:'全球站尚未提供報價。',validation:'本機已收到全球站資料，但報價未通過檢查。',stale:'全球站尚未更新當季有效報價。'};
 el('ladderHint').textContent=info?.tradable?'已取得皓賢天梯參考價。六檔人氣可獨立同步，監聽狀態請查看人氣聲援管理。':
  (message[info?.issue]||'等待有效的全球站報價。')+(info?.pollSeconds?'本機每 '+info.pollSeconds+' 秒自動重試。':'本機會自動重試。')+'人氣監聽狀態請查看人氣聲援管理。';
}
`;

import {GLOBAL_MARKET_ORIGIN} from './global-stock-sync.mjs';

// Keep the anonymous public read independent from the Twitch and publisher loops.
export async function discoveryStatus(fetcher=fetch,now=Date.now){
 try{
  const r=await fetcher(GLOBAL_MARKET_ORIGIN+'/health',{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)});
  if(!r.ok&&r.status!==503)throw Error();
  const d=(await r.json())?.discovery;
  if(!d)return '雲端尚未提供匡列統計。';
  const time=now();
  if(!Number.isSafeInteger(d.at)||d.at<=0||d.at>time+120000||![d.scanned,d.added].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error();
  const label=d.status==='stale'||time-d.at>720000?'末次紀錄，已逾時':d.status==='recent'&&r.ok?'最近一輪':'部分資料';
  const stamp=new Date(d.at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false});
  return label+'　'+stamp+'（台北）｜掃描 '+d.scanned+' 筆 · 新增 '+d.added+' 組'+(Number.isSafeInteger(d.skipped)&&d.skipped>=0?' · 略過 '+d.skipped+' 筆':'');
 }catch{return '暫時無法取得匡列統計，稍後自動更新。'}
}

import worker from '../worker/index.js';
import {minimumSeason} from '../stream/ladder-health.mjs';
// A manual, read-only page 1 check. No Twitch, credentials, ledger, or write calls.
const floor=minimumSeason(), now=()=>new Date().toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hourCycle:'h23'});
console.log('Blizzard 標準天梯  ·  '+now()+'  ·  台北本月查詢下限 S'+floor);
async function first(region,season){
 const url=new URL('http://localhost/api/leaderboard');
 url.searchParams.set('region',region);url.searchParams.set('page','1');
 if(season)url.searchParams.set('season',String(season));
 const r=await worker.fetch(new Request(url)),d=await r.json();
 if(!r.ok||d.isFallback||d.region!==region||!Number.isSafeInteger(d.seasonId)||d.seasonId<(season||1))return null;
 return d;
}
const results=await Promise.all(['AP','US','EU'].map(async region=>{
 const d=await first(region);
 const s=Math.max(d?.seasonId||0,floor),p=await first(region,s);
 const label=({AP:'亞服',US:'美服',EU:'歐服'})[region]+' '+region+'  ·  預設 '+(d?'S'+d.seasonId:'未確認')+'  ·  指定 S'+s+'  ·  ';
 if(!p){process.exitCode=1;return label+'無法驗證，暫不採用'}
 return label+(p.totalSize===0?'有效空榜':('共 '+p.totalSize+' 名，首頁 '+p.rows.length+' 筆'));
}));
console.log(results.join('\n'));
console.log('只查官方首頁。空榜代表當次沒有名次資料，單頁不能用來判定選手是否已上傳說。');

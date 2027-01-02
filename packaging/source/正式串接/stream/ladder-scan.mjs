// Anonymous, read-only desktop watch. No access to accounts, login or publish keys.
import {collectRegion} from '../../開發備份/全球行情/worker/collector.mjs';
import {minimumSeason} from '../../開發備份/全球行情/worker/season.mjs';
import {flags} from '../../開發備份/全球行情/worker/flag-evidence.mjs';
import {marketByCountry,norm} from '../../開發備份/全球行情/worker/classification.mjs';
import {GLOBAL_MARKET_ORIGIN} from './global-stock-sync.mjs';
const servers=['AP','NA','EU'];
export async function scan(previous=null,fetcher=fetch){
 const start=Date.now(),season=minimumSeason(start);
 const read=async()=>{
  const resp=await fetcher(GLOBAL_MARKET_ORIGIN+'/api/summary',{signal:AbortSignal.timeout(10000),redirect:'error',credentials:'omit',cache:'no-store'});
  const data=await resp.json();
  if(!resp.ok||data.storage!=='connected'||!Array.isArray(data.members)||!data.members.length||!Number.isSafeInteger(data.asOf)||Math.abs(start-data.asOf)>720000)throw Error('名冊暫不可用');
  return data.members;
 };
 const [members,...boards]=await Promise.all([read().catch(()=>null),...servers.map(s=>collectRegion(s,fetcher,{minSeason:Math.max(season,previous?.regions?.[s]?.season||0)}))]);
 const regions={},observed=[],rows=[],counts=new Map(),at=Date.now();
 for(const [i,s] of servers.entries()){
  const b=boards[i],prior=previous?.regions?.[s];
  const ok=!!(!b.error&&!b.oldSeasonProbe&&b.season>=Math.max(minimumSeason(at),prior?.season||0)&&b.at>at-720000&&Number.isInteger(b.totalSize)&&b.totalSize>=0&&
   b.rows.length===Math.min(250,b.totalSize)&&b.rows.slice().sort((a,b)=>a.rank-b.rank).every((r,i)=>r.rank===i+1));
  if(!ok){
   regions[s]={...prior,valid:false};
   continue;
  }
  regions[s]={valid:true,season:b.season,at:b.at,count:Math.min(200,b.rows.length)};
  for(const x of b.rows){
   counts.set(norm(x.name),(counts.get(norm(x.name))||0)+1);
   if(x.rank>200)continue;
   const old=previous?.rows?.find(r=>r.server===s&&r.season===b.season&&r.name===x.name);
   observed.push({...x,server:s,season:b.season,at:b.at,fresh:true,isNew:!old,firstAt:old?.firstAt||b.at});
  }
 }
 const complete=servers.every(s=>regions[s].valid&&regions[s].season===regions.AP.season);
 // Only resolved rows leave this scan. Never carry an unclassified name between polls.
 for(const r of members?observed:[]){
  const key=norm(r.name);
  if(!key||r.name.trim()!==r.name||Array.from(r.name).length>80||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(r.name)||
     counts.get(key)!==1||key==='rex')continue;
  const match=members.filter(m=>norm(m.lookup)===key||norm(m.name)===key);
  if(match.length>1)continue;
  if(match.length===1){
   const m=match[0];
   if(m.lookup!==r.name||m.identityPolicy||m.verifiedServers&&(!Array.isArray(m.verifiedServers)||!m.verifiedServers.includes(r.server)))continue;
   const country=m.country||m.regionMarker;
   const market=country==='EMEA'?'EUMI':country==='AMER'?'USMI':marketByCountry.get(country);
   if(!market||market!==m.market||m.country&&m.regionMarker)continue;
   rows.push({...r,status:'已在冊',country,market});
   continue;
  }
  if(!complete)continue;
  const sources=flags.filter(f=>f.season===r.season&&f.server===r.server&&f.name===r.name&&Number.isSafeInteger(f.at)&&f.at<=r.at);
  if(new Set(sources.map(f=>f.country)).size!==1)continue;
  const country=sources[0].country,market=marketByCountry.get(country);
  if(market)rows.push({...r,status:'有旗幟候選',country,market});
 }
 return {at,regions,rows,rosterCount:members?.length??null,scanned:observed.length,skipped:observed.length-rows.length};
}
export function startWatch(){
 let report=null,reading=false;
 async function run(){
  if(reading)return;reading=true;
  try{
   const fresh=await scan(report);report=fresh;
   const newIds=fresh.rows.filter(r=>r.isNew&&r.status==='有旗幟候選');
   if(newIds.length)console.log('三服匡列｜本輪首次看到 '+newIds.length+' 筆已辨識旗幟候選，詳見 http://localhost:8789/ladder-scan');
  }catch{console.error('三服匡列未完成，下輪再試。')}finally{reading=false}
 }
 run();setInterval(run,300000).unref();
 return ()=>report;
}

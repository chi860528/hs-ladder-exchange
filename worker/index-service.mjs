import {result,validRegion} from "./http.mjs";
export async function indexSnapshot(url,getPage){
 const region=url.searchParams.get("region")||"AP",raw=url.searchParams.get("members");
 if(!validRegion(region))return result({error:"無效伺服器"},400);
 let members=null;
 if(raw){try{members=JSON.parse(raw)}catch{return result({error:"成分股格式錯誤"},400)}
  if(!Array.isArray(members)||members.length<2||members.length>10||members.some(m=>!m||typeof m.name!=="string"||!m.name.trim()||m.name!==m.name.trim()||m.name.length>80||!Number.isSafeInteger(m.page)||m.page<1||m.page>5000)||new Set(members.map(m=>m.name)).size!==members.length)return result({error:"請提供 2～10 位不同選手與合法頁碼"},400);
 }
 const records=new Map();
 const take=async (page,season="")=>{
   if(records.has(page))return records.get(page);
   const promise=(async()=>{try{let d=await getPage(region,page,season);return d&&!d.isFallback&&d.region===region&&Number.isSafeInteger(d.seasonId)&&Number.isFinite(d.observedAt)&&Array.isArray(d.rows)?{...d,page}:null}catch{return null}})();
   records.set(page,promise);return promise
 };
 const first=await take(1);if(!first)return result({error:"官方排行榜暫不可取得；指數未更新"},503);
 const season=first.seasonId, candidates=first.rows.filter((r,i,a)=>a.filter(x=>x.accountid===r.accountid).length===1).sort((a,b)=>a.rank-b.rank);
 if(!members){members=(region==="AP"?[{name:"Nagitololz",page:candidates.some(e=>e.accountid==="Nagitololz")?1:2},...candidates.filter(e=>e.accountid!=="Nagitololz").slice(0,9).map(e=>({name:e.accountid,page:1}))]:candidates.slice(0,10).map(e=>({name:e.accountid,page:1})));if(members.length<2)return result({error:"名單不足，無法建立指數"},503)}
 const direct=members.map(x=>x.page).filter((p,i,a)=>p!==1&&a.indexOf(p)===i&&p<=first.totalPages);
 await Promise.all(direct.map(p=>take(p,String(season))));
 const all=async()=>{let d=(await Promise.all([...records.values()])).filter(x=>x&&x.seasonId===season);return d};
 const match=(list,name)=>list.flatMap(p=>p.rows.filter(r=>r.accountid===name).map(r=>({...r,page:p.page,observedAt:p.observedAt,age:p.age})));
 let list=await all();const missing=members.filter(m=>match(list,m.name).length===0);
 const neighbors=[...missing.flatMap(m=>[m.page-1,m.page+1]),2,3,4].filter((p,i,a)=>p>=1&&p<=Math.min(first.totalPages,5000)&&a.indexOf(p)===i&&!records.has(p)).slice(0,Math.max(0,12-records.size));
 if(missing.length)await Promise.all(neighbors.map(p=>take(p,String(season))));
 list=await all();
 let rows=[],unresolved=[];
 for(const m of members){const x=match(list,m.name);if(x.length===1)rows.push(x[0]);else unresolved.push({name:m.name,reason:x.length>1?"跨頁或同名重複，無法辨識":"已核對頁面找不到"});}
 const times=rows.map(x=>x.observedAt),span=times.length?Math.max(...times)-Math.min(...times):null,latest=times.length?Math.max(...times):null;
 const duplicateRanks=new Set(rows.map(x=>x.rank)).size!==rows.length;
 const timely=span!==null&&span<=45000&&latest<=Date.now()+2000&&Date.now()-Math.min(...times)<=60000;
 const complete=unresolved.length===0&&rows.length===members.length&&timely&&!duplicateRanks;
 return result({region,seasonId:season,complete,rows,members,unresolved,observedAt:latest,spanMs:span,checkedPages:[...records.keys()],candidates:candidates.map(r=>({...r,page:1})),reason:complete?"":duplicateRanks?"跨頁名次重複，暫停計價":!timely&&rows.length===members.length?"各頁擷取時間差過大，暫停計價":"成分股不完整，不估算指數"});
}

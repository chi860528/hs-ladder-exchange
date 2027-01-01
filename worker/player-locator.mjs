import {result,validRegion,validSeason,validPage} from "./http.mjs";
import {NAGI_SEED} from "./seeds.mjs";
export async function locatePlayer(url,fetchLeaderboard){
 const season=url.searchParams.get("season")||"",region=url.searchParams.get("region")||"AP",scan=url.searchParams.get("scan")==="1",hint=Number(url.searchParams.get("hint")||"2");
 if(!validRegion(region)||!validSeason(season)||!validPage(hint))return result({error:"無效的賽季或頁碼"},400);
 const get=async page=>{const r=await fetchLeaderboard({region,page,season}),d=r.data;return {d,page,success:r.ok&&!d.isFallback&&Array.isArray(d.rows)}};
 const find=x=>{if(!x.success)return null;const a=x.d.rows.filter(r=>r.accountid==="Nagitololz");return a.length===1?{...x.d,rows:a,foundPage:x.page}:null};
 const unavailable=()=>region==="AP"&&!scan&&(!season||season==="158")?result({...NAGI_SEED,error:"官方連線失敗"}):result({region,error:"官方連線失敗"},503);
 try{
  const first=await get(hint),found=find(first);if(found)return result(found);
  const nextPages=(scan?[hint+1,hint+2]:[hint-1,hint+1,1,2,3]).filter((p,i,a)=>validPage(p)&&p!==hint&&a.indexOf(p)===i).slice(0,4);
  const rest=await Promise.all(nextPages.map(get)),matches=rest.map(find).filter(Boolean);
  if(matches.length===1)return result(matches[0]);
  if(matches.length>1)return result({error:"跨頁資料暫時不一致，未採用任何名次"},503);
  const checked=[first,...rest].filter(x=>x.success);if(!checked.length)return unavailable();
  const d=checked[0].d;return result({region,seasonId:d.seasonId,totalPages:d.totalPages,observedAt:d.observedAt,checkedPages:checked.map(x=>x.page),error:"未在已核對的排行榜頁面找到 Nagitololz；不以其他選手或推算排名替代。"},404);
 }catch{return unavailable()}
}

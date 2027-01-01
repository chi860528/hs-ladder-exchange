export const jsonResponse=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
export const result=(data,status=200)=>({ok:status===200,data,status});
export const asResponse=r=>jsonResponse(r.data,r.status);
export const REGIONS=["AP","US","EU"];
export const validRegion=region=>REGIONS.includes(region);
export const validSeason=season=>!season||/^[1-9]\d{0,3}$/.test(season);
export const validPage=page=>Number.isSafeInteger(page)&&page>=1&&page<=5000;
export function parseLeaderboardQuery(url){
 const region=url.searchParams.get("region")||"AP",page=Number(url.searchParams.get("page")||"1"),season=url.searchParams.get("season")||"";
 return validRegion(region)&&validPage(page)&&validSeason(season)?{region,page,season}:null;
}
export async function assetResponse(request,assets,path,{page=false}={}){
 if(!assets)return jsonResponse({error:"Static assets unavailable"},503);
 const source=await assets.fetch(new Request(new URL(path,request.url)));
 if(!source.ok)return jsonResponse({error:"Not found"},source.status);
 const headers=new Headers(source.headers);
 headers.set("x-content-type-options","nosniff");
 headers.set("referrer-policy","no-referrer");
 headers.set("cache-control",page?"no-store":path.startsWith("/assets/")?"public, max-age=86400":"no-cache");
 if(page)headers.set("content-type","text/html; charset=utf-8");
 return new Response(source.body,{status:source.status,headers});
}

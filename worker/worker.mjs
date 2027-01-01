import {jsonResponse,asResponse,parseLeaderboardQuery,assetResponse} from "./http.mjs";
import {fetchLeaderboard} from "./leaderboard-service.mjs";
import {locatePlayer} from "./player-locator.mjs";
import {indexSnapshot} from "./index-service.mjs";
import {fetchLiveMarket} from "./live-market-proxy.mjs";
const page=(request,env,path)=>assetResponse(request,env?.ASSETS,path,{page:true});
const terminal=(request,env,url)=>page(request,env,url.searchParams.get("archive")==="ap"?"/archive.html":"/index.html");
const ROUTES=new Map([
 ["/",terminal],["/stock/nagitololz",terminal],
 ["/index",(req,env,url)=>Response.redirect(new URL("/stock/Nagitololz",url.origin),302)],
 ["/stream-demo",(req,env)=>page(req,env,"/stream-demo.html")],
 ["/api/index",async(req,env,url)=>asResponse(await indexSnapshot(url,async(region,page,season)=>{const r=await fetchLeaderboard({region,page,season});return r.ok?r.data:null}))],
 ["/api/live-market",async()=>asResponse(await fetchLiveMarket())],
 ["/api/stock/nagitololz",async(req,env,url)=>asResponse(await locatePlayer(url,fetchLeaderboard))],
 ["/api/leaderboard",async(req,env,url)=>{const query=parseLeaderboardQuery(url);return query?asResponse(await fetchLeaderboard(query)):jsonResponse({error:"無效的伺服器、頁碼或賽季"},400)}]
]);
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(request.method!=="GET")return jsonResponse({error:"Method not allowed"},405);
  const pathname=url.pathname.toLowerCase()==="/stock/nagitololz"?"/stock/nagitololz":url.pathname;
  const handler=ROUTES.get(pathname);
  if(handler)return handler(request,env,url);
  if(/^\/(assets|styles|scripts)\/[A-Za-z0-9/_-]+\.(png|css|js)$/.test(pathname))return assetResponse(request,env?.ASSETS,pathname);
  return jsonResponse({error:"Not found"},404);
 }
};

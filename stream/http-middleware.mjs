const headers={"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"same-origin"};
export function reply(res,body,status=200,content="text/html; charset=utf-8"){res.writeHead(status,{...headers,"content-type":content,"content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(body)}
export const jump=(res,path,extra={})=>{res.writeHead(303,{...headers,"referrer-policy":"no-referrer",location:path,...extra});res.end()};
export const validHost=(req,port)=>["localhost:"+port,"127.0.0.1:"+port].includes(req.headers.host);
export async function form(req,controlKey){
 const same="http://"+req.headers.host,source=req.headers.origin,site=req.headers["sec-fetch-site"];
 if(site==="cross-site"||site==="same-site"||!(source===same||((source==="null"||source===undefined)&&site==="same-origin")))throw Error("禁止跨站操作，請從 http://localhost:8789/ 重新開啟設定頁。");
 if(!req.headers["content-type"]?.startsWith("application/x-www-form-urlencoded"))throw Error("格式錯誤");
 let raw="";for await(const c of req){raw+=c;if(raw.length>4096)throw Error("輸入過長")}
 const f=new URLSearchParams(raw);if(f.get("key")!==controlKey)throw Error("請重新整理設定頁");return f;
}
export function adminSession(req,auth){
 const session=auth.getSession(),cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("nagi_admin="));
 return session&&auth.hasToken()&&cookie==="nagi_admin="+session?session:null;
}
export function isAdminCurrent(auth,session){return !!session&&session===auth.getSession()&&auth.hasToken()}
export async function requireAdmin({req,auth,engine,store,controlKey}){
 const session=adminSession(req,auth);
 if(!session||!engine.getConfig()||!store.hasLedger())return null;
 const f=await form(req,controlKey);
 if(!isAdminCurrent(auth,session))throw Error("主播授權已失效，請重新登入。");
 const v=await auth.ensureToken(),config=engine.getConfig(),{ledger}=engine.getSnapshot();
 if(!isAdminCurrent(auth,session)||!config||v.user_id!==config.broadcasterId||v.user_id!==ledger.broadcasterId)throw Error("主播授權已失效，請重新登入。");
 return {session,f,v};
}

const HOLDER_REDIRECT="https://nagi-market-live.bloomycocoa1024.chatgpt.site/holders";
const encoder=new TextEncoder(),decoder=new TextDecoder();
const hex=arr=>Array.from(new Uint8Array(arr),x=>x.toString(16).padStart(2,"0")).join("");
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const idOk=id=>typeof id==="string"&&/^[A-Za-z0-9]{16,100}$/.test(id);
const hashOk=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const b64=(s,min,max)=>typeof s==="string"&&s.length>=min&&s.length<=max&&/^[A-Za-z0-9_-]+$/.test(s);
async function readLimited(req,max){const reader=req.body?.getReader();if(!reader)throw Error("missing");const chunks=[];let n=0;for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw Error("large")}chunks.push(value)}const bytes=new Uint8Array(n);let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.length}return JSON.parse(decoder.decode(bytes))}
function cleanHolders(x){
 if(x?.version!==1||!Array.isArray(x.records)||x.records.length>1500||x.clientId!==null&&!idOk(x.clientId))throw Error("invalid holder feed");
 const hashes=new Set(),twitch=new Set();
 const records=x.records.map(r=>{
  if(!hashOk(r?.hash)||hashes.has(r.hash)||!b64(r.iv,16,16)||!b64(r.data,24,100000))throw Error("invalid record");
  hashes.add(r.hash);const out={hash:r.hash,iv:r.iv,data:r.data};
  if(x.clientId){if(!hashOk(r.twitchHash)||twitch.has(r.twitchHash)||!b64(r.twitchIv,16,16)||!b64(r.twitchData,24,100000))throw Error("invalid twitch record");twitch.add(r.twitchHash);Object.assign(out,{twitchHash:r.twitchHash,twitchIv:r.twitchIv,twitchData:r.twitchData})}return out;
 });return {version:1,clientId:x.clientId,records}
}
async function holderRow(env){const row=await env.DB.prepare("SELECT synced_at,payload FROM holder_feed WHERE id=1").first();return row?{syncedAt:row.synced_at,feed:JSON.parse(row.payload)}:null}
async function hmacFor(secret,label,uid){const k=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return crypto.subtle.sign("HMAC",k,encoder.encode(label+uid))}
async function selfHolder(env,row,uid){
 const h=hex(await hmacFor(env.PUBLISH_KEY_SHA256,"twitch-lookup:",uid)),r=row.feed.records.find(x=>x.twitchHash===h);if(!r)return null;
 const raw=await hmacFor(env.PUBLISH_KEY_SHA256,"twitch-encryption:",uid),k=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(r.twitchIv)},k,unb64(r.twitchData));
 return JSON.parse(decoder.decode(plain))
}
async function holderRoutes(req,env,path){
 if(req.method==="GET"&&path==="/holders")return new Response(HOLDERS_PAGE,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"}});
 if(req.method==="POST"&&path==="/api/publish-holders"){
  if(!await keyMatches(req,env))return json({error:"unauthorized"},401);
  try{const feed=cleanHolders(await readLimited(req,1500000));await env.DB.prepare("CREATE TABLE IF NOT EXISTS holder_feed (id INTEGER PRIMARY KEY CHECK(id = 1), synced_at INTEGER NOT NULL, payload TEXT NOT NULL)").run();await env.DB.prepare("INSERT INTO holder_feed(id,synced_at,payload) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET synced_at=excluded.synced_at,payload=excluded.payload").bind(Date.now(),JSON.stringify(feed)).run();return json({ok:true})}catch{return json({error:"holder feed unavailable"},400)}
 }
 if(req.method==="GET"&&path==="/api/holder-config"){try{const row=await holderRow(env);return json({clientId:row?.feed?.clientId??null,syncedAt:row?.syncedAt??null,redirectUri:HOLDER_REDIRECT})}catch{return json({clientId:null,syncedAt:null,redirectUri:HOLDER_REDIRECT})}}
 if(req.method==="POST"&&path==="/api/holder-code"){try{const x=await readLimited(req,300);if(!hashOk(x.hash))return json({error:"invalid lookup"},400);const row=await holderRow(env),r=row?.feed.records.find(z=>z.hash===x.hash);return r?json({syncedAt:row.syncedAt,iv:r.iv,data:r.data}):json({error:"查無持股或尚未同步"},404)}catch{return json({error:"查詢暫不可用"},503)}}
 if(req.method==="POST"&&path==="/api/holder-login"){
  try{
   const x=await readLimited(req,1500);if(!b64(x.code,5,300)||typeof x.verifier!=="string"||!/^[A-Za-z0-9._~-]{43,128}$/.test(x.verifier))return json({error:"登入請求不完整"},400);
   const row=await holderRow(env),clientId=row?.feed?.clientId;if(!idOk(clientId)||!hashOk(env.PUBLISH_KEY_SHA256))return json({error:"主播尚未完成 Twitch 同步"},503);
   const resp=await fetch("https://id.twitch.tv/oauth2/token",{method:"POST",body:new URLSearchParams({client_id:clientId,grant_type:"authorization_code",code:x.code,code_verifier:x.verifier,redirect_uri:HOLDER_REDIRECT}),redirect:"error",signal:AbortSignal.timeout(10000)});
   if(!resp.ok)return json({error:"Twitch 登入未完成，請重新登入；主播須註冊公開回呼網址"},401);
   const t=await resp.json();if(typeof t.access_token!=="string")return json({error:"Twitch 驗證失敗"},401);
   const vr=await fetch("https://id.twitch.tv/oauth2/validate",{headers:{Authorization:"OAuth "+t.access_token},redirect:"error",signal:AbortSignal.timeout(10000)});
   if(!vr.ok)return json({error:"Twitch 驗證失敗"},401);const identity=await vr.json();
   if(identity.client_id!==clientId||typeof identity.user_id!=="string"||!/^\d{1,30}$/.test(identity.user_id)||!(identity.expires_in>0))return json({error:"Twitch 身分不符"},401);
   const decoded=await selfHolder(env,row,identity.user_id);return decoded?json({syncedAt:row.syncedAt,holder:decoded,paperSession:await issuePaperSession(env,identity.user_id),recognitionSession:await issueRecognitionSession(env,identity.user_id)}):json({error:"此 Twitch 帳號尚無已同步持股"},404)
  }catch{return json({error:"Twitch 查詢暫不可用"},503)}
 }
 return null;
}

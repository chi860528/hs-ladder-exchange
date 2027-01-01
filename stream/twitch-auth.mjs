import {createHash,randomBytes} from "node:crypto";
import {scope,validAccount} from "./twitch-events.mjs";
const random=()=>randomBytes(32).toString("base64url");
export function createTwitchAuth({redirect,fetchFn=(...args)=>fetch(...args),clock=Date.now}){
 let token=null,clientId="",pending=null,adminSession=null,refreshing=null,generation=0;
 const isCurrent=g=>generation===g;
 function check(g){if(!isCurrent(g))throw Error("授權已失效，請重新登入")}
 function invalidate(expected=generation){
  if(!isCurrent(expected))return false;
  generation++;token=null;pending=null;adminSession=null;refreshing=null;return true;
 }
 function begin(id){
  if(!/^[A-Za-z0-9]{16,100}$/.test(id||""))throw Error("Client ID 格式錯誤");
  invalidate();clientId=id;pending={state:random(),verifier:random(),expires:clock()+300000};
  const params=new URLSearchParams({client_id:id,response_type:"code",redirect_uri:redirect,scope,state:pending.state,code_challenge:createHash("sha256").update(pending.verifier).digest("base64url"),code_challenge_method:"S256",force_verify:"true"});
  return "https://id.twitch.tv/oauth2/authorize?"+params;
 }
 async function postToken(params){const r=await fetchFn("https://id.twitch.tv/oauth2/token",{method:"POST",body:new URLSearchParams(params),signal:AbortSignal.timeout(10000),redirect:"error"});if(!r.ok)throw Error("Twitch 授權失敗（"+r.status+"）");const t=await r.json();if(typeof t.access_token!=="string"||typeof t.refresh_token!=="string")throw Error("授權資料不完整");return t}
 async function validate(t){const r=await fetchFn("https://id.twitch.tv/oauth2/validate",{headers:{Authorization:"OAuth "+t.access_token},signal:AbortSignal.timeout(10000),redirect:"error"});if(r.status===401)return null;if(!r.ok)throw Error("Twitch 驗證暫時失敗");return r.json()}
 async function ensureToken(){
  if(!token)throw Error("請先授權");
  const g=generation,id=clientId,old=token;
  let v=await validate(old);check(g);
  // Concurrent callers may have completed a refresh during this validation.
  if(token!==old)return ensureToken();
  if(!v){
   if(!refreshing){
    const job=(async()=>{const t=await postToken({client_id:id,grant_type:"refresh_token",refresh_token:old.refresh_token});check(g);const val=await validate(t);check(g);if(!validAccount(val,id))throw Error("頻道或權限驗證失敗");token=t;return val})();
    refreshing=job;job.finally(()=>{if(refreshing===job)refreshing=null}).catch(()=>{});
   }
   v=await refreshing;check(g);
  }
  if(!validAccount(v,id))throw Error("請使用西陵珩 @linheng0310 帳號授權，且需有讀取兌換權限");
  return v;
 }
 async function helix(path,opts={}){
  if(!token)throw Error("請先授權");
  const g=generation,id=clientId;
  const send=()=>{check(g);return fetchFn("https://api.twitch.tv/helix"+path,{...opts,headers:{"Client-Id":id,Authorization:"Bearer "+token.access_token,"Content-Type":"application/json"},signal:AbortSignal.timeout(8000),redirect:"error"})};
  let r=await send();check(g);if(r.status===401){await ensureToken();check(g);r=await send();check(g)}
  if(!r.ok)throw Error("Twitch API "+r.status);
  const data=await r.json();check(g);return data;
 }
 function consumeCallback(url){
  if(!pending||pending.expires<clock()||url.searchParams.get("state")!==pending.state)return {error:"授權已逾時或不符，請重新開始。"};
  const a=pending;pending=null;const code=url.searchParams.get("code");
  if(!code)return {error:"未授權，請重試。"};
  return {generation,clientId,verifier:a.verifier,code};
 }
 async function completeCallback(a){
  check(a.generation);const next=await postToken({client_id:a.clientId,grant_type:"authorization_code",code:a.code,redirect_uri:redirect,code_verifier:a.verifier});check(a.generation);token=next;
  const v=await ensureToken();check(a.generation);return v;
 }
 function establishAdmin(g){check(g);adminSession=random();return adminSession}
 return {begin,consumeCallback,completeCallback,ensureToken,helix,invalidate,establishAdmin,isCurrent,
  hasToken:()=>!!token,getSession:()=>adminSession,getGeneration:()=>generation,getClientId:()=>clientId};
}

// Staging-only Twitch callback check. No account key, account routes or ledger access.
export const TRANSFER_PROBE_DDL='CREATE TABLE IF NOT EXISTS transfer_probe(id INTEGER PRIMARY KEY CHECK(id=1),client_id TEXT NOT NULL,verified_at INTEGER NOT NULL)';
const origin='https://hs-global-indices.chi860528.workers.dev';
const redirect=origin+'/holders';
const provider='https://id.twitch.tv/oauth2/';
const cookie='__Host-hs-transfer-probe';
const ttl=600000;
const used=new Map(); // Short-lived random state only. Twitch consumes each code once across isolates.
const enc=new TextEncoder();
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const random=n=>b64(crypto.getRandomValues(new Uint8Array(n)));
const sha=async s=>b64(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const codeOK=x=>typeof x==='string'&&/^[\w-]{5,300}$/.test(x);
const baseHeaders={'cache-control':'private, no-store, max-age=0','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-frame-options':'DENY'};
const setCookie=(value='',seconds=0)=>cookie+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+seconds;
const retry='登入驗證已失效，請在同一個瀏覽器重新開始。';
function json(status,error,clear=false){
 return Response.json(error?{ok:false,error}:{ok:true},{status,headers:{...baseHeaders,...(clear?{'set-cookie':setCookie()}:{})}});
}
function readCookie(req,phase){
 const pairs=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookie+'='));
 if(pairs.length!==1)return null;
 const m=/^([a-z]+)\.(\d{13})\.([\w-]{32})\.([\w-]{43})$/.exec(pairs[0].slice(cookie.length+1));
 if(!m||m[1]!==phase||Date.now()<+m[2]||Date.now()-Number(m[2])>=ttl||used.has(m[3]))return null;
 return {at:+m[2],state:m[3],challenge:m[4]};
}
async function body(req){
 const reader=req.body?.getReader();
 if(!reader||Number(req.headers.get('content-length'))>1500)throw Error();
 const buf=new Uint8Array(1500);
 let n=0;
 while(true){
  const {done,value}=await reader.read();if(done)break;
  if(n+value.length>buf.length){await reader.cancel();throw Error()}
  buf.set(value,n);n+=value.length;
 }
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
}
// This function is embedded as-is. It only exchanges the callback for a pass/fail result.
const script=String.raw`function client(start){
 const get=id=>document.getElementById(id),store='hs-transfer-probe-v1';
 const fail=message=>{get('status').textContent=message;get('restart').hidden=false};
 const expired='登入驗證已失效，請在同一個瀏覽器重新開始。';
 if(start){
  get('login').onclick=()=>{
   try{
    sessionStorage.setItem(store,JSON.stringify({state:start.state,verifier:start.verifier,at:Date.now()}));
    location.assign(start.url);
   }catch{fail('請允許這個網站暫存登入流程，或改用手機瀏覽器開啟。')}
  };
  return;
 }
 const qs=new URLSearchParams(location.search);
 history.replaceState(null,'','/holders?verify=1');
 if(!get('checking')){try{sessionStorage.removeItem(store)}catch{}return}
 (async()=>{
  const pending=JSON.parse(sessionStorage.getItem(store)||'null');sessionStorage.removeItem(store);
  if(!pending||pending.state!==qs.get('state')||Date.now()-pending.at>600000)return fail(expired);
  const r=await fetch('/api/holder-verify',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',
   headers:{'content-type':'application/json'},body:JSON.stringify({code:qs.get('code'),verifier:pending.verifier})});
  const out=await r.json();
  if(!r.ok||out.ok!==true)return fail(out.error||'尚未完成驗證，請重試。');
  get('heading').textContent='Twitch 登入驗證成功';
  get('status').textContent='已確認新站可以使用 Twitch 驗證。你可以關閉這個頁面。';
 })().catch(()=>fail('無法完成驗證，請檢查連線後重試。'));
}
`;
function page({start,checking=false,message='',status=200,session}){
 const nonce=random(18);
 const headers={...baseHeaders,'content-type':'text/html; charset=utf-8',
  'content-security-policy':`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`};
 if(session)headers['set-cookie']=session;
 // Only controlled literals and locally generated URL-safe strings reach the HTML.
 return new Response(`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>交易所｜驗證 Twitch 登入</title><style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;background:#091321;color:#eff6ff;font:17px/1.7 system-ui,sans-serif}
main{width:min(100%,31rem);margin:0 auto;padding:clamp(40px,11vh,120px) 22px 36px}header{color:#f1cf89;font-weight:650}
h1{font-size:1.6rem;line-height:1.35}p{color:#c8d7ec}button,a{display:block;width:100%;border-radius:10px;padding:13px 14px;min-height:50px;color:#101c31;background:#f1cf89;font:inherit;font-weight:650;text-align:center;text-decoration:none;border:0;cursor:pointer}
small{display:block;margin-top:22px;color:#acbdd3}a:focus-visible,button:focus-visible{outline:3px solid white;outline-offset:4px}[hidden]{display:none}
</style></head><body><main><header>爐石全球交易所</header>
<h1 id="heading">驗證 Twitch 登入</h1>
<p id="status" role="status" aria-live="polite">${message}</p>
${start?'<button id="login" type="button">使用 Twitch 驗證</button>':checking?'<span id="checking" hidden></span>':''}
<a id="restart" href="/holders?verify=1" ${start||checking?'hidden':''}>重新開始</a>
<small>這次驗證只會記錄應用程式代號及成功時間。你不會開立帳戶、登入交易系統或變更持股。</small>
</main><script nonce="${nonce}">(${script})(${JSON.stringify(start??null)});</script></body></html>`,{status,headers});
}
async function getPage(req,url,clientId){
 const q=url.searchParams;
 if(q.has('error'))return page({message:'Twitch 未完成授權。若畫面提示回呼網址有誤，請通知主播確認設定。',session:setCookie()});
 if(q.has('code')){
  const session=readCookie(req,'start');
  if(!session||q.getAll('state').length!==1||q.get('state')!==session.state||q.getAll('code').length!==1||!codeOK(q.get('code')))
   return page({status:400,message:retry,session:setCookie()});
  const {at,state,challenge}=session;
  return page({checking:true,message:'正在核對 Twitch 授權，請稍候。',session:setCookie(`returned.${at}.${state}.${challenge}`,Math.ceil((at+ttl-Date.now())/1000))});
 }
 if(q.get('verify')!=='1'||q.getAll('verify').length!==1)return json(404,'找不到驗證頁面。');
 const at=Date.now(),state=random(24),verifier=random(32),challenge=await sha(verifier);
 const target=provider+'authorize?'+new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:'code',scope:'',state,code_challenge:challenge,code_challenge_method:'S256'});
 return page({start:{url:target,state,verifier,at},session:setCookie(`start.${at}.${state}.${challenge}`,ttl/1000),
  message:'請使用 Twitch 確認新網址能完成登入。請在同一個瀏覽器分頁內完成驗證。'});
}
async function verify(req,db,clientId){
 const site=req.headers.get('sec-fetch-site');
 if(req.headers.get('origin')!==origin||(site&&site!=='same-origin'))return json(403,'請從交易所驗證頁面操作。');
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return json(415,'資料格式不正確。');
 const session=readCookie(req,'returned');
 if(!session)return json(403,retry,true);
 let data;
 try{data=await body(req)}catch{return json(400,'驗證資料不完整。',true)}
 if(!codeOK(data?.code)||typeof data?.verifier!=='string'||!/^[\w-]{43}$/.test(data.verifier)||
    Object.keys(data).length!==2||await sha(data.verifier)!==session.challenge)return json(400,retry,true);
 const now=Date.now();
 for(const [k,v] of used)if(v<=now)used.delete(k);
 if(used.has(session.state)||now>=session.at+ttl)return json(403,retry,true);
 if(used.size>=1024)return json(429,'驗證繁忙，請稍後再試。',true);
 used.set(session.state,session.at+ttl);
 // Older Workers compatibility dates reject redirect:'error' before sending a request.
 // Do not follow a redirect at either step. Only a 2xx can be consumed.
 let step='取得 Twitch 授權';
 try{
  const result=await fetch(provider+'token',{method:'POST',redirect:'manual',headers:{'content-type':'application/x-www-form-urlencoded',accept:'application/json'},signal:AbortSignal.timeout(10000),
   body:new URLSearchParams({client_id:clientId,grant_type:'authorization_code',code:data.code,code_verifier:data.verifier,redirect_uri:redirect})});
  if(result.status>=300&&result.status<400)return json(502,'Twitch 授權服務要求轉址，已停止驗證。',true);
  if(!result.ok)return json(401,'Twitch 授權未完成，請重新登入或通知主播確認回呼網址。',true);
  const token=(await result.json())?.access_token;
  if(typeof token!=='string'||!token||token.length>4096)return json(401,'Twitch 未提供有效的授權。',true);
  step='核對 Twitch 身分';
  const validation=await fetch(provider+'validate',{redirect:'manual',signal:AbortSignal.timeout(10000),headers:{Authorization:'OAuth '+token}});
  if(validation.status>=300&&validation.status<400)return json(502,'Twitch 身分服務要求轉址，已停止驗證。',true);
  if(!validation.ok)return json(401,'Twitch 無法確認登入，請重新開始。',true);
  const identity=await validation.json();
  if(identity?.client_id!==clientId||typeof identity?.user_id!=='string'||!/^\d{1,30}$/.test(identity.user_id)||
     !Number.isSafeInteger(identity.expires_in)||identity.expires_in<1)return json(401,'Twitch 登入資料不符或已過期。',true);
 }catch{return json(503,step+'時連線失敗或回應異常，請重新開始。',true)}
 try{
  const created=await db.prepare(TRANSFER_PROBE_DDL).run();
  if(created?.success===false)throw Error();
  const written=await db.prepare('INSERT INTO transfer_probe(id,client_id,verified_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET client_id=excluded.client_id,verified_at=excluded.verified_at WHERE excluded.verified_at>=transfer_probe.verified_at').bind(clientId,Date.now()).run();
  if(written?.success===false||written?.meta?.changes===0)throw Error();
  return json(200,null,true);
 }catch{return json(503,'無法記錄驗證時間，請通知主播檢查設定。',true)}
}
export async function probe(req,db,clientId){
 const url=new URL(req.url),host=req.headers.get('host');
 if(url.origin!==origin||(host&&host.toLowerCase()!==url.host))return json(403,'請使用交易所的驗證網址。');
 const get=req.method==='GET'&&url.pathname==='/holders';
 const post=req.method==='POST'&&url.pathname==='/api/holder-verify'&&!url.search;
 if(!get&&!post)return json(404,'找不到驗證頁面。');
 if(!db||typeof clientId!=='string'||!/^[A-Za-z0-9]{16,100}$/.test(clientId)){
  const message='主播尚未完成 Twitch 設定，請稍後再試。';
  return get?page({status:503,message}):json(503,message);
 }
 return get?getPage(req,url,clientId):verify(req,db,clientId);
}


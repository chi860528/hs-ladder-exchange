// Recognition instructions are an approval queue, not a trading engine or a points payout.
const recSymbols=['NAGI','NAGIR','NAGIL'],recStatuses=['pending','processing','executed','rejected','failed','canceled'];
const recReply=paperReply,recIssue=paperIssue;
const recId=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
async function recKey(env){return crypto.subtle.importKey('raw',await paperSign(env,'recognition-encryption','v1'),{name:'AES-GCM'},false,['encrypt','decrypt'])}
async function issueRecognitionSession(env,uid,now=Date.now()){
 const iv=crypto.getRandomValues(new Uint8Array(12)),key=await recKey(env),p=encoder.encode(JSON.stringify({uid,iat:now,exp:now+900000}));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode('recognition-v1')},key,p);
 return {token:paperB64(iv)+'.'+paperB64(encrypted),expiresAt:now+900000};
}
async function recAuth(req,env,now){
 const m=/^Bearer ([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{40,256})$/.exec(req.headers.get('authorization')||'');
 if(!m)throw recIssue('請重新使用 Twitch 登入',401);
 try{
 const p=JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(m[1]),additionalData:encoder.encode('recognition-v1')},await recKey(env),unb64(m[2]))));
 if(typeof p.uid!=='string'||!/^\d{1,30}$/.test(p.uid)||!Number.isSafeInteger(p.iat)||p.exp-p.iat!==900000||p.iat>now||p.exp<=now)throw Error();
 return {uid:p.uid,k:hex(await paperSign(env,'account',p.uid))};
 }catch{throw recIssue('登入無效或已逾時',401)}
}
const recReason=x=>typeof x==='string'&&x.length<=160&&!/[\u0000-\u001f\u007f]/.test(x);
async function recSettings(env){const x=await env.DB.prepare('SELECT paused,reason,revision,updated_at FROM recognition_settings WHERE id=1').first();if(!x)return {paused:true,reason:'券商尚未開放',revision:0,updated_at:0};return {...x,paused:!!x.paused}}
async function recRows(env,k){const r=await env.DB.prepare('SELECT id,symbol,action,quantity,status,created_at,updated_at,reason FROM recognition_requests WHERE account_id=? ORDER BY created_at DESC LIMIT 100').bind(k).all();return r.results||[]}
async function recHoldings(env,uid,now){
 const row=await holderRow(env);if(!row||now-row.syncedAt>120000||row.syncedAt>now)throw recIssue('持股同步尚未更新，請稍後重試',409);
 const h=await selfHolder(env,row,uid);if(!h)throw recIssue('未找到自己的股東持股',404);
 const holdings={NAGI:h.long?.units??0,NAGIR:h.inverse?.units??0,NAGIL:h.leveraged?.units??0};
 if(!Object.values(holdings).every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('invalid holdings');
 return holdings;
}
const recInput=x=>x&&recId(x.id)&&recSymbols.includes(x.symbol)&&['reduce','close','swap'].includes(x.action)&&Number.isSafeInteger(x.quantity)&&x.quantity>0&&x.quantity<=100000000&&!(x.symbol==='NAGIL'&&x.action==='swap');
const recOwn=(env,k,id)=>env.DB.prepare('SELECT * FROM recognition_requests WHERE account_id=? AND id=?').bind(k,id).first();
function recPublic(r){const {account_id,...safe}=r;return safe}
async function recognitionRoutes(req,env,path){
 if(!path.startsWith('/api/recognition/'))return null;
 try{
 const now=Date.now();
 if(path.startsWith('/api/recognition/broker')){
  if(!await keyMatches(req,env))throw recIssue('unauthorized',401);
  if(path==='/api/recognition/broker'&&req.method==='GET'){
   const q=await env.DB.prepare("SELECT * FROM recognition_requests ORDER BY CASE status WHEN 'processing' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,created_at DESC LIMIT 500").all();
   return recReply({settings:await recSettings(env),requests:q.results||[]});
  }
  if(req.method!=='POST')throw recIssue('not found',404);
  let x;try{x=await readLimited(req,1200)}catch{throw recIssue('invalid payload')}
  if(path==='/api/recognition/broker/settings'){
   if(x.paused===false&&await lmStatus(env))throw recIssue("舊認股已結轉封存，不能重新開啟",409);
   if(typeof x.paused!=='boolean'||!recReason(x.reason)||!Number.isSafeInteger(x.revision)||x.revision<0)throw recIssue('invalid settings');
   const s=await recSettings(env);if(s.revision===x.revision+1&&s.paused===x.paused&&s.reason===x.reason)return recReply({settings:s,replayed:true});
   await env.DB.prepare('INSERT OR IGNORE INTO recognition_settings(id) VALUES(1)').run();
   const result=await env.DB.prepare('UPDATE recognition_settings SET paused=?,reason=?,revision=revision+1,updated_at=? WHERE id=1 AND revision=? AND (?=1 OR NOT EXISTS(SELECT 1 FROM paper_legacy_migration WHERE id=1))').bind(x.paused?1:0,x.reason,now,x.revision,x.paused?1:0).run();
   if(result.meta?.changes!==1)throw recIssue('settings changed',409);
   return recReply({settings:await recSettings(env)});
  }
  if(path==='/api/recognition/broker/resolve'){
   if(!recId(x.id)||!paperValidAccount(x.account)||!recReason(x.reason)||!((x.expectedStatus==='pending'&&['processing','rejected'].includes(x.status))||(x.expectedStatus==='processing'&&['executed','failed'].includes(x.status))))throw recIssue('invalid transition');
   let r=await recOwn(env,x.account,x.id);if(!r)throw recIssue('not found',404);if(r.status===x.status&&r.reason===x.reason)return recReply({request:r,replayed:true});
   if(x.status==='processing'&&(await recSettings(env)).paused)throw recIssue('broker paused',409);
   const result=await env.DB.prepare("UPDATE recognition_requests SET status=?,reason=?,updated_at=? WHERE account_id=? AND id=? AND status=? AND (?!='processing' OR EXISTS (SELECT 1 FROM recognition_settings WHERE id=1 AND paused=0))").bind(x.status,x.reason,now,x.account,x.id,x.expectedStatus,x.status).run();
   if(result.meta?.changes!==1)throw recIssue('request changed or paused',409);
   return recReply({request:await recOwn(env,x.account,x.id)});
  }
  throw recIssue('not found',404);
 }
 if(req.method==='POST'&&req.headers.get('origin')!==new URL(req.url).origin)throw recIssue('拒絕跨站操作',403);
 const {uid,k}=await recAuth(req,env,now),settings=await recSettings(env);
 if(path==='/api/recognition/account'&&req.method==='GET'){
  let holdings=null;try{holdings=await recHoldings(env,uid,now)}catch{}
  return recReply({settings,holdings,requests:await recRows(env,k)});
 }
 if(req.method!=='POST')throw recIssue('無此操作',404);
 let x;try{x=await readLimited(req,1200)}catch{throw recIssue('格式錯誤')}
 if(path==='/api/recognition/request'){
  if(!recInput(x))throw recIssue('請確認商品、數量與申請種類');
  let old=await recOwn(env,k,x.id);if(old){if(old.symbol!==x.symbol||old.action!==x.action||old.quantity!==x.quantity)throw recIssue('申請編號已使用',409);return recReply({request:recPublic(old),replayed:true})}
  if(settings.paused||await lmStatus(env))throw recIssue('舊認股已暫停或封存；請在模擬工作台交易',409);
  const held=(await recHoldings(env,uid,now))[x.symbol];
  if(held<x.quantity||(x.action!=='reduce'&&x.quantity!==held)||(x.action==='reduce'&&x.quantity===held))throw recIssue('申請股數不符：減倉須小於持股；平倉及換向須全部持股',409);
  // Atomic one active request per account/product + broker pause check.
  const result=await env.DB.prepare("INSERT INTO recognition_requests(account_id,id,symbol,action,quantity,status,created_at,updated_at) SELECT ?,?,?,?,?,'pending',?,? WHERE EXISTS(SELECT 1 FROM recognition_settings WHERE id=1 AND paused=0) AND NOT EXISTS(SELECT 1 FROM paper_legacy_migration WHERE id=1) ON CONFLICT DO NOTHING").bind(k,x.id,x.symbol,x.action,x.quantity,now,now).run();
  old=await recOwn(env,k,x.id);
  if(!old||old.symbol!==x.symbol||old.action!==x.action||old.quantity!==x.quantity)throw recIssue('已有申請待處理或券商暫停',409);
  return recReply({request:recPublic(old),replayed:result.meta?.changes!==1});
 }
 if(path==='/api/recognition/cancel'){
  if(!recId(x.id))throw recIssue('申請編號無效');
  const old=await recOwn(env,k,x.id);if(!old)throw recIssue('查無申請',404);
  if(old.status==='canceled')return recReply({request:recPublic(old),replayed:true});
  const r=await env.DB.prepare("UPDATE recognition_requests SET status='canceled',reason='股東取消',updated_at=? WHERE account_id=? AND id=? AND status='pending'").bind(now,k,x.id).run();
  if(r.meta?.changes!==1)throw recIssue('已進入審核，無法自行取消',409);
  return recReply({request:recPublic(await recOwn(env,k,x.id))});
 }
 throw recIssue('無此操作',404);
 }catch(e){return recReply({error:e.paperStatus?e.message:'認購申請暫不可用'},e.paperStatus||503)}
}

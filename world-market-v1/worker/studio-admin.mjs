import {minimumSeason} from './season.mjs';
import {marketByCountry,norm} from './classification.mjs';
import {flags} from './flag-evidence.mjs';
import {discoveryView} from './discovery.mjs';
import {reconcileRoster,readIndices} from './engine.mjs';
import {loadMarketContext,commitRoster,listRosterAudit} from './roster-storage.mjs';
import {STUDIO_PAGE} from './studio-view.mjs';

const encoder=new TextEncoder();
const privateHeaders={'cache-control':'no-store, private, max-age=0','pragma':'no-cache','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-frame-options':'DENY','x-robots-tag':'noindex, nofollow','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
const response=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{...privateHeaders,'content-type':'application/json; charset=utf-8'}});
class InputError extends Error{}
const fail=m=>{throw new InputError(m)};
const hash=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(x)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const configured=env=>typeof env.STUDIO_ADMIN_HASH==='string'&&/^[a-f0-9]{64}$/i.test(env.STUDIO_ADMIN_HASH);
async function authorized(req,env){
 if(!configured(env))return false;
 const m=/^Bearer ([a-zA-Z0-9_-]{32,128})$/.exec(req.headers.get('authorization')||'');
 if(!m)return false;
 const actual=await hash(m[1]),expected=env.STUDIO_ADMIN_HASH.toLowerCase();
 let diff=0;for(let i=0;i<64;i++)diff|=actual.charCodeAt(i)^expected.charCodeAt(i);
 return diff===0;
}

const idOk=id=>typeof id==='string'&&/^[A-Za-z][A-Za-z0-9_-]{1,39}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
function text(x,label,max=80){
 if(typeof x!=='string'||!x.trim()||Array.from(x.trim()).length>max||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(x))fail(label+' 不符格式');
 return x.trim();
}
function classification(x,markets){
 const market=x.market,country=typeof x.country==='string'?x.country.toUpperCase().trim():null;
 if(typeof market!=='string'||!Object.hasOwn(markets,market))fail('請選擇現有指數');
 const regionMarker=country==='EMEA'||country==='AMER'?country:null;
 const expected=regionMarker==='EMEA'?'EUMI':regionMarker==='AMER'?'USMI':marketByCountry.get(country);
 if(!expected||expected!==market)fail('國旗／地區及指數歸屬不一致，請選擇正確組合');
 return {market,country:regionMarker?null:country,regionMarker,classificationSource:'工作室人工核定'};
}
const safeMember=m=>({classificationSource:m.classificationSource??null,id:m.id,name:m.name,lookup:m.lookup,market:m.market,country:m.country??null,regionMarker:m.regionMarker??null,type:m.type});
const canonical=x=>JSON.stringify(x);
// Re-evaluate on both preview and commit. Bind the official name and the
// complete observation to the server's current snapshot, never to the client.
function reviewObservation(x,base,at){
 const scan=discoveryView(base.state.discovery,base.roster,at);
 const row=scan.skippedRows.find(r=>r.name===x.lookup&&r.name===x.name&&
  r.server===x.server&&r.season===x.season&&r.rank===x.rank&&r.at===x.at);
 if(!row)fail('這筆 ID 已不在本輪略過清單，請重新讀取後再核對');
 if(!row.canApprove)fail(row.blockedReason);
 return {server:row.server,season:row.season,rank:row.rank,at:row.at,skippedReason:row.reason};
}
function parseOperation(x,base,at){
 if(!x||typeof x!=='object'||Array.isArray(x))fail('缺少異動內容');
 const {op,id}=x;if(!idOk(id)||!['add','approve','remove','update','restore'].includes(op))fail('異動或成分代碼格式不符');
 const reason=text(x.reason,'異動理由',140);
 const old=base.roster.members.find(m=>m.id===id),retired=base.roster.retired;
 const available=Object.hasOwn(retired,id)?retired[id]:null;
 const locked=old?.type==='linked'||available?.member?.type==='linked';
 if(locked)fail('皓賢連動正股的身分及指數受到保護，不得異動');
 if(op==='remove'){if(!old)fail('該成分不存在');return {op,id,reason}}
 if(op==='restore'){
  if(base.roster.members.length>=600)fail('目前工作室成分上限 600；請先擴充資料容量');
  if(old||!available?.member||x.identityConfirmed!==true)fail('請明確核對已下市身分後才能恢復');
  if(base.roster.members.some(m=>norm(m.lookup)===norm(available.member.lookup)))fail('已有同名 API 身分，須先排除歧義');
  return {op,id,reason,identityConfirmed:true}
 }
 const name=text(x.name,'顯示名稱'),c=classification(x,base.seed.markets);
 if(op==='update'){
  if(!old)fail('該成分不存在');
  if(!base.roster.members.every(m=>m.id===id||norm(m.name)!==norm(name))&&norm(old.name)!==norm(name))fail('顯示名稱已存在，請先辨識身分');
  if(old.name===name&&old.market===c.market&&old.country===c.country&&old.regionMarker===c.regionMarker)fail('沒有異動');
  return {op,id,reason,name,market:c.market,country:c.country??c.regionMarker};
 }
 if(old||available||base.roster.members.some(m=>norm(m.id)===norm(id))||Object.keys(retired).some(k=>norm(k)===norm(id)))fail('成分代碼已存在或曾使用');
 if(x.identityConfirmed!==true)fail('請核對官方 API 精確名稱及國旗，再勾選人工核定');
 const lookup=text(x.lookup,'官方 API 精確名稱');
 const duplicate=m=>[norm(m.lookup),norm(m.name)].some(v=>v===norm(lookup)||v===norm(name));
 if(base.roster.members.some(duplicate))fail('名稱與既有成分相撞；不猜測同名身分');
 if(Object.values(retired).some(r=>duplicate(r.member)))fail('曾有同名成分退場；請從封存清單恢復原代碼或另行核對身分');
 if(base.roster.members.length>=600)fail('目前工作室成分上限 600；請先擴充資料容量');
 if(op==='approve'&&!c.country)fail('請核定實際國旗，不能只指定地區');
 const observation=op==='approve'?reviewObservation(x,base,at):{};
 return {op,id,reason,name,lookup,market:c.market,country:c.country??c.regionMarker,identityConfirmed:true,...observation};
}
export function evaluateOperation(input,base,at){
 const operation=parseOperation(input,base,at);
 const roster={...base.roster,members:base.roster.members.map(m=>structuredClone(m)),retired:structuredClone(base.roster.retired)};
 const i=roster.members.findIndex(m=>m.id===operation.id),old=i>=0?roster.members[i]:null;
 let result=null;
 if(operation.op==='remove'){
  if(roster.members.filter(m=>m.market===old.market).length<=1)fail('每個指數至少保留一個核定成分');
  roster.members.splice(i,1);roster.retired[old.id]={member:old,removedAt:at};
 }else if(operation.op==='update'){
  const c=classification(operation,base.seed.markets);
  if(old.market!==c.market&&roster.members.filter(m=>m.market===old.market).length<=1)fail('不可移走指數最後一個成分');
  result={...old,...c,name:operation.name};roster.members[i]=result;
 }else if(operation.op==='restore'){
  const archived=roster.retired[operation.id].member;
  result={...archived,ranks:{},sourceAt:{},classificationSource:'工作室人工核定恢復'};delete roster.retired[operation.id];
  roster.members.push(result);
 }else{
  const c=classification(operation,base.seed.markets);
  result={id:operation.id,name:operation.name,lookup:operation.lookup,...c,type:'rank',ranks:{},sourceAt:{},sourceFlags:c.country?[c.country]:[],identityPolicy:null};
  if(operation.op==='approve'){
   result.verifiedServers=[operation.server];
   result.detectedAt=operation.at;
   result.flagAt=at;
  }
  roster.members.push(result);
 }
 const seed={...base.seed,members:roster.members},before=readIndices(base.seed,base.state);
 const state=reconcileRoster(seed,base.state),after=readIndices(seed,state);
 const impact=Object.keys(before).map(k=>({
  market:k,name:before[k].name,before:{count:before[k].count,marketCap:before[k].marketCap,level:before[k].level},
  after:{count:after[k].count,marketCap:after[k].marketCap,level:after[k].level},
  divisorBefore:base.state.divisors?.[k]??before[k].count/100,divisorAfter:state.divisors?.[k]??after[k].count/100
 }));
 for(const m of impact)if(Math.abs(m.before.level-m.after.level)>1e-7*Math.max(1,m.before.level))throw Error('roster adjustment would alter index level');
 return {seed,roster,state,operation,impact,memberBefore:old?safeMember(old):null,memberAfter:result?safeMember(result):null};
}
const snapshotView=base=>({discovery:discoveryView(base.state.discovery,base.roster),revision:base.revision,stateAt:base.stateAt,asOf:base.state.lastAt,phase:base.state.indexListing?'listed':'pre-open',
 members:base.roster.members.map(safeMember),retired:Object.values(base.roster.retired).map(x=>({...safeMember(x.member),removedAt:x.removedAt})),
 markets:Object.values(readIndices(base.seed,base.state)).map(x=>({symbol:x.symbol,name:x.name,count:x.count,marketCap:x.marketCap,level:x.level,openingBasePoint:base.state.indexListing?(base.state.indexListing.bases?.[x.symbol]??null):x.count*100})),
 countryMarkets:Object.fromEntries(marketByCountry)});
function previewView(next,base){return {revision:base.revision,stateAt:base.stateAt,asOf:base.state.lastAt,operation:next.operation,impact:next.impact,memberBefore:next.memberBefore,memberAfter:next.memberAfter}}
async function bodyJson(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))fail('僅接受 JSON');
 const len=Number(req.headers.get('content-length')||0);if(len>8192)fail('請求過大');
 const reader=req.body?.getReader(),decoder=new TextDecoder();let length=0,b='';
 if(reader){try{for(;;){const q=await reader.read();if(q.done)break;length+=q.value.byteLength;if(length>8192){await reader.cancel();fail('請求過大')}b+=decoder.decode(q.value,{stream:true})}b+=decoder.decode()}finally{reader.releaseLock()}}
 try{return JSON.parse(b)}catch{fail('JSON 格式不符')}
}
// A verified flag is queued for the next complete three-realm observation.
// The batch entry point stages evidence only. Individual review uses approve.
// Admission still requires an exact, unique live match in the same season.
function flagBatch(base,items,now){
 if(!Array.isArray(items)||!items.length||items.length>50)fail('每次請提供 1 到 50 筆旗幟');
 const scan=discoveryView(base.state.discovery,base.roster,now),seen=new Set();
 const protectedNames=[...base.roster.members,...Object.values(base.roster.retired).map(r=>r.member)];
 for(const m of protectedNames){seen.add(norm(m.lookup));seen.add(norm(m.name))}
 const evidence=flags.concat(base.roster.flagEvidence||[]);
 return items.map((item,i)=>{
  const server=item?.server,name=text(item?.name,'官方名稱'),country=text(item?.country,'國別代碼',2).toUpperCase();
  const region=typeof server==='string'&&Object.hasOwn(scan.regions,server)?scan.regions[server]:null;
  const known=evidence.some(f=>f.season===region?.season&&norm(f.name)===norm(name));
  const market=marketByCountry.get(country);
  if(!region?.valid||known||!market||seen.has(norm(name)))fail('第 '+(i+1)+' 列無法加入。請核對伺服器、國旗及名稱是否已登記或封存。');
  seen.add(norm(name));
  return {server,name,country,market,season:region.season};
 });
}
export async function handleStudio(req,env,ctx){
 const url=new URL(req.url),path=url.pathname;
 if(path==='/studio'){
  if(req.method!=='GET')return response({error:'不支援的操作'},405);
  if(!configured(env))return response({error:'工作室尚未設定存取金鑰'},503);
  return new Response(STUDIO_PAGE,{headers:{...privateHeaders,'content-type':'text/html; charset=utf-8'}});
 }
 if(!configured(env))return response({error:'工作室尚未設定存取金鑰'},503);
 if(!await authorized(req,env))return response({error:'需要管理員授權'},401);
 if(req.headers.has('origin')&&req.headers.get('origin')!==url.origin)return response({error:'拒絕跨站請求'},403);
 if(req.method==='POST'&&req.headers.get('origin')!==url.origin)return response({error:'請由工作室頁面操作'},403);
 try{
  if(path==='/api/studio/roster'&&req.method==='GET'){
   return response({...snapshotView(await loadMarketContext(env)),audit:await listRosterAudit(env)});
  }
  if(path==='/api/studio/flags'&&req.method==='POST'){
   const b=await bodyJson(req),base=await loadMarketContext(env),at=Date.now();
   if(!b||b.revision!==base.revision||b.stateAt!==base.stateAt)return response({error:'名冊或天梯已更新，請重新讀取後預覽'},409);
   const items=flagBatch(base,b.items,at),data={revision:base.revision,stateAt:base.stateAt,items};
   const previewToken=await hash(canonical(data));
   if(b.confirm!==true)return response({...data,previewToken});
   if(b.previewToken!==previewToken||b.identityConfirmed!==true)fail('請先核對並預覽本批旗幟');
   const retained=(base.roster.flagEvidence||[]).filter(f=>f.season>=minimumSeason(at)&&!base.roster.members.some(m=>m.lookup===f.name));
   if(retained.length+items.length>600)fail('等待核對的旗幟已達上限');
   const roster={...base.roster,flagEvidence:[...retained,...items.map(i=>({...i,manual:true,at}))]};
   const audit={operation:{op:'flags',id:items.length+' 筆',reason:items.map(i=>i.server+' '+i.name+' '+i.country).join('、')},items,stateAt:base.stateAt};
   if(!await commitRoster(env,base,{state:base.state,roster},audit,at,crypto.randomUUID()))return response({error:'行情已更新，請重試'},409);
   return response({saved:true,count:items.length});
  }
  if((path==='/api/studio/preview'||path==='/api/studio/commit')&&req.method==='POST'){
   const b=await bodyJson(req),base=await loadMarketContext(env),at=Date.now();
   if(!b||b.revision!==base.revision||b.stateAt!==base.stateAt)return response({error:'名冊或最近行情已更新；請重新整理後預覽'},409);
   const next=evaluateOperation(b.operation,base,at),preview=previewView(next,base),token=await hash(canonical(preview));
   if(path==='/api/studio/preview')return response({...preview,previewToken:token});
   if(b.confirm!==true||b.previewToken!==token)fail('請先確認最新異動預覽');
   const audit={operation:next.operation,memberBefore:next.memberBefore,memberAfter:next.memberAfter,impact:next.impact,stateAt:base.stateAt};
   const ok=await commitRoster(env,base,next,audit,at,crypto.randomUUID());
   if(!ok)return response({error:'已有其他異動或行情更新；請重新整理及預覽'},409);
   if(globalThis.caches?.default&&ctx)ctx.waitUntil(globalThis.caches.default.delete(new Request(url.origin+'/api/summary?month='+minimumSeason(at))).catch(()=>{}));
   let auditRows=[];try{auditRows=await listRosterAudit(env)}catch{}
   return response({...snapshotView({...base,...next,revision:base.revision+1,stateAt:next.state.lastAt}),audit:auditRows,saved:true});
  }
  return response({error:'不支援的工作室操作'},405);
 }catch(e){if(e instanceof InputError)return response({error:e.message},400);return response({error:'工作室資料暫不可用，未進行異動。'},503)}
}

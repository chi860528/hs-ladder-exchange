import {SER,reconcileRoster,readIndices} from './engine.mjs';
import {minimumSeason} from './season.mjs';
import {marketByCountry,norm,identityCollisions} from './classification.mjs';
import {flags} from './flag-evidence.mjs';
import {releaseVersion} from './version.mjs';

const LIMIT=200, MAX_AGE=720000;
const validName=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&Array.from(x).length<=80&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(x);
const timely=(t,now)=>Number.isSafeInteger(t)&&t<=now+10000&&now-t<MAX_AGE;
function complete(x,at,seasonFloor,priorAt){
 if(!x||x.error||x.oldSeasonProbe||!Number.isSafeInteger(x.season)||x.season<seasonFloor||
    !timely(x.at,at)||x.at<=priorAt||!Array.isArray(x.rows)||!Number.isSafeInteger(x.totalSize)||x.totalSize<0)return false;
 if(!Number.isSafeInteger(x.totalPages)||x.totalPages!==Math.ceil(x.totalSize/25)&&!(x.totalSize===0&&x.totalPages===1))return false;
 const ranks=new Set();
 for(const r of x.rows){
  if(!Number.isSafeInteger(r.rank)||r.rank<1||r.rank>x.totalSize||ranks.has(r.rank)||!validName(r.name))return false;
  ranks.add(r.rank);
 }
 for(let i=1;i<=Math.min(x.totalSize,250);i++)if(!ranks.has(i))return false;
 return true;
}
function register(map,member){
 for(const name of new Set([member.name,member.lookup].map(norm))){
  const old=map.get(name)||[];old.push(member);map.set(name,old);
 }
}
function matching(roster){
 const current=new Map(),retired=new Map();
 for(const m of roster.members)register(current,m);
 for(const r of Object.values(roster.retired))register(retired,r.member);
 return {current,retired};
}
// Keep one compact top-200 snapshot per realm. Names below the cutoff are
// used only to detect collisions and never become review candidates.
function observe(base,raw,at){
 const saved=base.state.discovery?.boards,boards={},identity=identityCollisions();
 for(const s of SER){
  const x=raw[s],old=saved?.[s],floor=Math.max(minimumSeason(at),base.state.regionSeasons[s]||0,old?.season||0);
  if(!complete(x,at,floor,Math.max(old?.at||0,base.state.regionObservations?.[s]?.at||0))){
   boards[s]=old?{...old,valid:false}:{valid:false,rows:[]};continue;
  }
  const same=old?.season===x.season,prior=new Map(same?old.rows.map(([n,,first])=>[n,first]):[]);
  const rows=[];
  for(const r of x.rows){
   identity.observe(s,r.name);
   if(r.rank<=LIMIT)rows.push([r.name,r.rank,prior.get(r.name)||x.at]);
  }
  rows.sort((a,b)=>a[1]-b[1]);
  boards[s]={valid:true,season:x.season,at:x.at,rows,count:rows.length};
 }
 for(const [s,b] of Object.entries(boards))if(b.valid)for(const row of b.rows){
  if(identity.ambiguous(s,row[0]))row[3]=1;
  if(identity.local(s,row[0]))row[4]=1;
 }
 return {at,boards,added:0};
}

function assess(row,book,sources,full,now){
 const {server,season,name,ambiguous,localConflict}=row,key=norm(name);
 const current=book.current.get(key),retired=book.retired.get(key);
 const result=(status,reason,country=null,market=null,id=null)=>({status,reason,country,market,id});
 if(retired?.length)return result('retired','已封存，僅可由管理員恢復',null,null,retired[0].id);
 if(current){
  const m=current[0];
  if(current.length!==1)return result('conflict','與多個在冊成分同名，無法確認身分');
  if(m.lookup!==name)return result('conflict','與在冊名稱相似，但官方 ID 不完全相符',null,null,m.id);
  if(m.identityPolicy)return result('conflict','在冊成分已有個別身分辨識規則',null,null,m.id);
  if(localConflict)return result('conflict','此服出現複數相同 ID，暫停辨識',null,null,m.id);
  const auto=m.classificationSource==='HSGuru 國旗自動匡列'||m.classificationSource==='工作室旗幟自動匡列';
  return result(auto?'auto':'member',m.classificationSource||'原核定名冊',m.country??m.regionMarker,m.market,m.id);
 }
 if(ambiguous)return result('conflict','榜單有同名或近似 ID，不自動合併');
 const matches=sources.filter(f=>f.season===season&&f.name===name&&Number.isSafeInteger(f.at)&&f.at<=now);
 if(!matches.length)return result('pending','本季此服沒有可核對的國旗紀錄');
 const countries=new Set(matches.map(f=>f.country));
 if(countries.size!==1)return result('conflict','國旗來源不一致（'+[...countries].join('、')+'）');
 const country=matches[0].country,market=marketByCountry.get(country);
 if(!market)return result('outside','旗幟不在六個指數範圍',country);
 if(full)return result('capacity','名冊已達 600 組，保留候選',country,market);
 return result('waiting','等待三服完整資料再核對',country,market);
}

// Manual review can resolve missing, unsupported or contradictory flags.
// It cannot resolve an ambiguous identity by guessing which account to use.
function reviewRow(row,result,book,full){
 let blockedReason=null;
 if(book.current.has(norm(row.name)))blockedReason='請先核對原有成分，無法重複加入';
 else if(row.ambiguous)blockedReason='需先排除同名歧義';
 else if(full)blockedReason='名冊已達 600 組';
 return {...row,...result,canApprove:!blockedReason,blockedReason};
}

export function discoveryView(d,roster,now=Date.now(),evidence=flags){
 const book=matching(roster),regions={},rows=[],skippedRows=[];
 const sources=evidence.concat(roster.flagEvidence||[]);
 const full=roster.members.length>=600;
 let validCount=0,scanned=0,pending=0,unavailableSkipped=0;
 for(const server of SER){
  const b=d?.boards?.[server],fresh=!!(b?.valid&&timely(b.at,now)&&b.season>=minimumSeason(now));
  const count=b?.count??b?.rows.length??0;
  // Legacy boards retained only the count of skipped ranks. Never infer IDs.
  if(fresh){validCount++;scanned+=count;unavailableSkipped+=Math.max(0,count-b.rows.length)}
  regions[server]={valid:fresh,at:b?.at??null,season:b?.season??null,count:fresh?count:null};
  for(const [name,rank,firstAt,dup,localDup] of b?.rows||[]){
   const row={server,season:b.season,rank,name,firstAt,at:b.at,fresh,isNew:fresh&&firstAt===b.at,ambiguous:!!dup,localConflict:!!localDup};
   const result=assess(row,book,sources,full,now);
   if(['pending','conflict','outside'].includes(result.status)){
    if(fresh)skippedRows.push(reviewRow(row,result,book,full));
    continue;
   }
   if(fresh&&['capacity','waiting'].includes(result.status))pending++;
   rows.push({...row,...result});
  }
 }
 return {at:d?.at??null,status:validCount===3?'recent':validCount?'partial':'stale',
  scanned,added:d?.added||0,pending,skipped:skippedRows.length+unavailableSkipped,regions,rows,skippedRows,unavailableSkipped};
}
export function discoveryHealth(state,roster,now){
 // Only the authenticated studio may receive the two lists of names.
 const {at,status,scanned,added,pending,skipped,regions}=discoveryView(state.discovery,roster,now);
 return {at,status,scanned,added,pending,skipped,regions,version:releaseVersion,intervalMinutes:5,limit:LIMIT};
}
export function discover(base,raw,at,evidence=flags){
 const discovery=observe(base,raw,at),view=discoveryView(discovery,base.roster,at,evidence);
 // On failure keep last known roster rows for display only, never an
 // unbounded queue of unresolved IDs or legacy historical observations.
 for(const server of SER){
  const b=discovery.boards[server];
  if(b.valid)continue;
  const keep=new Set(view.rows.filter(row=>row.server===server).map(row=>row.rank));
  b.count??=b.rows.length;
  b.rows=b.rows.filter(([,rank])=>keep.has(rank));
  delete b.past;
 }
 const unchanged={...base,discovery};
 if(view.status!=='recent'||new Set(SER.map(s=>view.regions[s].season)).size!==1)return unchanged;
 const members=[...base.roster.members],added=[],known=new Set(members.flatMap(m=>[norm(m.lookup),norm(m.name)]));
 for(const row of view.rows){
  if(row.status!=='waiting'||members.length>=600||known.has(norm(row.name)))continue;
  const {name,country,market,server,rank,season}=row;
  if(!Object.hasOwn(base.seed.markets,market))continue;
  const f=[...evidence,...(base.roster.flagEvidence||[])].find(x=>x.name===name&&x.season===season&&x.country===country&&x.at<=at);
  if(!f)continue;
  const id='A-'+crypto.randomUUID().replaceAll('-','');
  const classificationSource=f.manual?'工作室旗幟自動匡列':'HSGuru 國旗自動匡列';
  members.push({id,name,lookup:name,country,market,type:'rank',classificationSource,sourceFlags:[country],
    ranks:{},sourceAt:{},identityPolicy:null,detectedAt:at,flagAt:f.at});
  known.add(norm(name));
  added.push({id,name,country,market,server,rank,season,flagAt:f.at,source:classificationSource});
 }
 if(!added.length)return unchanged;
 const roster={...base.roster,members},seed={...base.seed,members};
 const state=reconcileRoster(seed,base.state),before=readIndices(base.seed,base.state),after=readIndices(seed,state);
 for(const k of Object.keys(before))if(!(Math.abs(before[k].level-after[k].level)<1e-7))throw Error('non-neutral roster adjustment');
 discovery.added=added.length;
 const audit={stateAt:base.stateAt,added,operation:{op:'auto',id:added.length+' 組',reason:added.map(m=>m.name+' ('+m.country+' · '+m.server+' #'+m.rank+')').join('、')}};
 return {...base,roster,seed,state,discovery,audit};
}

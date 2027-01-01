import {SER,reconcileRoster,readIndices} from './engine.mjs';
import {minimumSeason} from './season.mjs';
import {marketByCountry,norm} from './classification.mjs';
import {flags} from './flag-evidence.mjs';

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
// Keep unclassified rows in memory only long enough to check cross-realm
// ambiguity. Neither missing ranks nor skipped names can remove a member.
function observe(base,raw,at){
 const saved=base.state.discovery?.boards,boards={},counts=new Map();
 for(const s of SER){
  const x=raw[s],old=saved?.[s],floor=Math.max(minimumSeason(at),base.state.regionSeasons[s]||0,old?.season||0);
  if(!complete(x,at,floor,Math.max(old?.at||0,base.state.regionObservations?.[s]?.at||0))){
   boards[s]=old?{...old,valid:false}:{valid:false,rows:[]};continue;
  }
  const same=old?.season===x.season,prior=new Map(same?old.rows.map(([n,,first])=>[n,first]):[]);
  const rows=[];
  for(const r of x.rows){
   const n=norm(r.name);counts.set(n,(counts.get(n)||0)+1);
   if(r.rank<=LIMIT)rows.push([r.name,r.rank,prior.get(r.name)||x.at]);
  }
  rows.sort((a,b)=>a[1]-b[1]);
  boards[s]={valid:true,season:x.season,at:x.at,rows,count:rows.length};
 }
 for(const b of Object.values(boards))if(b.valid)for(const row of b.rows)if(counts.get(norm(row[0]))>1)row[3]=1;
 return {at,boards,added:0};
}

function assess(row,book,sources,full,now){
 const {server,season,name,ambiguous}=row,key=norm(name);
 const current=book.current.get(key),retired=book.retired.get(key);
 const result=(status,reason,country=null,market=null,id=null)=>({status,reason,country,market,id});
 if(retired?.length)return result('retired','已封存，僅可由管理員恢復',null,null,retired[0].id);
 if(current){
  const m=current[0];
  if(current.length!==1||m.lookup!==name||m.identityPolicy||m.verifiedServers&&!m.verifiedServers.includes(server))
   return result('conflict','同名、不同服或已設個別身分規則，保留原核定',null,null,m.id);
  const auto=m.classificationSource==='HSGuru 國旗自動匡列'||m.classificationSource==='工作室旗幟自動匡列';
  return result(auto?'auto':'member',m.classificationSource||'原核定名冊',m.country??m.regionMarker,m.market,m.id);
 }
 if(ambiguous)return result('conflict','榜單有同名或近似 ID，不自動合併');
 const matches=sources.filter(f=>f.season===season&&f.server===server&&f.name===name&&Number.isSafeInteger(f.at)&&f.at<=now);
 if(!matches.length)return result('pending','缺少可核對的旗幟');
 const countries=new Set(matches.map(f=>f.country));
 if(countries.size!==1)return result('conflict','旗幟來源不一致');
 const country=matches[0].country,market=marketByCountry.get(country);
 if(!market)return result('outside','旗幟不在六個指數範圍',country);
 if(full)return result('capacity','名冊已達 600 組，保留候選',country,market);
 return result('waiting','等待三服完整資料再核對',country,market);
}

export function discoveryView(d,roster,now=Date.now(),evidence=flags){
 const book=matching(roster),regions={},rows=[];
 const sources=evidence.concat(roster.flagEvidence||[]);
 let validCount=0,scanned=0,pending=0,skipped=0;
 for(const server of SER){
  const b=d?.boards?.[server],fresh=!!(b?.valid&&timely(b.at,now)&&b.season>=minimumSeason(now));
  const count=b?.count??b?.rows.length??0;
  if(fresh){validCount++;scanned+=count;skipped+=count-b.rows.length}
  regions[server]={valid:fresh,at:b?.at??null,season:b?.season??null,count:fresh?count:null};
  for(const [name,rank,firstAt,dup] of b?.rows||[]){
   const row={server,season:b.season,rank,name,firstAt,at:b.at,fresh,isNew:fresh&&firstAt===b.at,ambiguous:!!dup};
   const result=assess(row,book,sources,roster.members.length>=600,now);
   // Apply the same allowlist to legacy snapshots before the first new poll.
   if(!['member','auto','retired','capacity','waiting'].includes(result.status)){if(fresh)skipped++;continue}
   if(fresh&&['capacity','waiting'].includes(result.status))pending++;
   rows.push({...row,...result});
  }
 }
 return {at:d?.at??null,status:validCount===3?'recent':validCount?'partial':'stale',scanned,added:d?.added||0,pending,skipped,regions,rows};
}
export function discoveryHealth(state,roster,now){
 const {rows,...publicData}=discoveryView(state.discovery,roster,now);
 return {...publicData,version:'V33.0.1',intervalMinutes:5,limit:LIMIT};
}
export function discover(base,raw,at,evidence=flags){
 const discovery=observe(base,raw,at),view=discoveryView(discovery,base.roster,at,evidence);
 // Compact fresh and stale boards alike, including old V33.0 snapshots.
 for(const server of SER){
  const b=discovery.boards[server],keep=new Set(view.rows.filter(row=>row.server===server).map(row=>row.rank));
  b.count??=b.rows.length;
  b.rows=b.rows.filter(([,rank])=>keep.has(rank));
  delete b.past;
 }
 const unchanged={...base,discovery};
 if(view.status!=='recent'||new Set(SER.map(s=>view.regions[s].season)).size!==1)return unchanged;
 const members=[...base.roster.members],added=[];
 for(const row of view.rows){
  if(row.status!=='waiting'||members.length>=600)continue;
  const {name,country,market,server,rank,season}=row;
  if(!Object.hasOwn(base.seed.markets,market))continue;
  const f=[...evidence,...(base.roster.flagEvidence||[])].find(x=>x.name===name&&x.server===server&&x.season===season&&x.country===country&&x.at<=at);
  if(!f)continue;
  const id='A-'+crypto.randomUUID().replaceAll('-','');
  const classificationSource=f.manual?'工作室旗幟自動匡列':'HSGuru 國旗自動匡列';
  members.push({id,name,lookup:name,country,market,type:'rank',classificationSource,sourceFlags:[country],verifiedServers:[server],
    ranks:{},sourceAt:{},identityPolicy:null,detectedAt:at,flagAt:f.at});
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

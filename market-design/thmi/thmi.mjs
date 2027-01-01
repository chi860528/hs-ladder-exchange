// THMI v0: standalone price-index research module, no live orders or real money.
const COMMUNITIES=new Set(["TW","HK","MO"]);
const finite=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
const ts=x=>Number.isSafeInteger(x)&&x>0;
const approved=m=>m&&typeof m.id==="string"&&m.id.trim()===m.id&&m.id.length>0&&typeof m.label==="string"&&m.label.trim().length>0&&m.kind==="long"&&m.approved===true&&COMMUNITIES.has(m.community);
const cap=(m)=>m.units*m.price;
function validateMembers(members){
 if(!Array.isArray(members)||members.length<3||members.some(m=>!approved(m))||new Set(members.map(m=>m.id)).size!==members.length)throw Error("至少三檔經確認的台港澳正股；不接受反1、重複或未確認成分。");
}
function mark(m,now){
 if(!finite(m.price)||!ts(m.observedAt)||m.observedAt>now||m.status!=="active")throw Error("上市基準需真實有效報價");
 let units=m.units??Math.max(1,Math.round(1000000/m.price));
 if(!Number.isSafeInteger(units)||!finite(units)||!finite(units*m.price))throw Error("無效發行股數");
 return {id:m.id,label:m.label,kind:"long",approved:true,community:m.community,units,price:m.price,observedAt:m.observedAt,status:"active"};
}
const total=members=>members.reduce((s,m)=>s+cap(m),0);
function level(s){return total(s.members)/s.divisor}
export function createTHMI(members,now=Date.now()){
 if(!ts(now))throw Error("invalid time");validateMembers(members);
 const rows=members.map(m=>mark(m,now)),divisor=total(rows)/10000;
 if(!finite(divisor))throw Error("invalid divisor");
 return {version:1,symbol:"THMI",base:10000,divisor,members:rows,lastAt:now,history:[{at:now,kind:"base",level:10000}]};
}
export function updateTHMI(state,quotes,now=Date.now(),maxAge=120000){
 if(!ts(now)||now<state.lastAt||!finite(maxAge))throw Error("invalid clock");
 const seen=new Map();for(let q of quotes??[]){if(!q||typeof q.id!=="string")continue;if(seen.has(q.id))throw Error("duplicate quote");seen.set(q.id,q)}
 const members=state.members.map(m=>{
  const q=seen.get(m.id);
  if(q?.kind==="long"&&q.status==="active"&&finite(q.price)&&ts(q.observedAt)&&q.observedAt<=now&&q.observedAt>m.observedAt&&now-q.observedAt<=maxAge)
   return {...m,price:q.price,observedAt:q.observedAt,status:"active"};
  // Equal-timestamp updates never replace a verified previous price.
  if(q?.kind==="long"&&q.status==="active"&&q.observedAt===m.observedAt&&q.price===m.price&&now-q.observedAt<=maxAge) return {...m,status:"active"};
  return {...m,status:q?.status==="pending-season"?"pending-season":"stale"};
 });
 return {...state,members,lastAt:now};
}
export function readTHMI(state,previousClose=null){
 const totalCap=total(state.members),fresh=state.members.filter(m=>m.status==="active"),coverage=fresh.reduce((sum,m)=>sum+cap(m),0)/totalCap;
 const v=level(state);
 return {index:v,change:finite(previousClose)?v-previousClose:null,pct:finite(previousClose)?100*(v/previousClose-1):null,coverage,activeCount:fresh.length,listedCount:state.members.length,status:fresh.length===0?"closed":fresh.length<state.members.length?"partial":"active",computedAt:state.lastAt,members:state.members.map(m=>({...m,weight:cap(m)/totalCap,marketCap:cap(m)}))};
}
// New/removing components and new target issued units preserve index continuity.
// Existing members are priced at their last verified marks, not an injected boot price.
export function rebalanceTHMI(state,newMembers,now=Date.now()){
 if(!ts(now)||now<state.lastAt)throw Error("invalid clock");validateMembers(newMembers);
 const old=new Map(state.members.map(m=>[m.id,m]));
 const rows=newMembers.map(m=>{
  let prev=old.get(m.id);
  if(!prev)return mark(m,now);
  let units=m.units??prev.units;if(!Number.isSafeInteger(units)||units<1)throw Error("bad issued units");
  return {...prev,label:m.label,community:m.community,units};
 });
 const prior=level(state),divisor=total(rows)/prior;
 if(!finite(divisor))throw Error("bad divisor");
 return {...state,members:rows,divisor,lastAt:now,history:[...state.history,{at:now,kind:"rebalance",level:prior}]};
}

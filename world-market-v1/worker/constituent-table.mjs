// One source for constituent-table column ordering, search and filters.
// Serialized into the standalone market page by the release renderer.
export function createConstituentTable(){
 const regions=['AP','NA','EU'];
 const columns=[
  {key:'id',label:'代碼',direction:'asc'},
  {key:'name',label:'選手',direction:'asc'},
  {key:'country',label:'地區',direction:'asc'},
  ...regions.map(key=>({key,label:key,direction:'asc',rank:true})),
  {key:'pct',label:'基期變動',direction:'desc',numeric:true},
  {key:'status',label:'狀態',direction:'asc'}
 ];
 const labels={active:'有效',partial:'部分留存',paused:'暫停',baseline:'基期',stale:'留存','pending-season':'待新賽季','identity-review':'身份待核對',halted:'暫停',linked:'原股實價'};
 const statusOptions=Object.entries(labels).filter(([,label],i,all)=>all.findIndex(([,x])=>x===label)===i);
 const defaults={key:'pct',direction:'desc',status:'',realm:''};
 const collator=new Intl.Collator('zh-TW',{numeric:true,sensitivity:'base'});
 const normalize=x=>String(x??'').normalize('NFKC').trim().toLocaleLowerCase('zh-TW');
 const rank=(m,s)=>Number.isSafeInteger(m.ranks?.[s]?.rank)&&m.ranks[s].rank>0?m.ranks[s].rank:null;
 const isCurrentRank=(m,s,context={})=>{
  const r=m.ranks?.[s];
  return rank(m,s)!==null&&context.collector!=='stale'&&
   (!Number.isFinite(context.ladderAt)||!Number.isFinite(context.now)||context.now-context.ladderAt<=12*60000)&&
   (m.status==='active'||m.status==='partial')&&
   (!context.regionSeasons||r.season===context.regionSeasons[s])&&(r.status==='active'||r.status==='linked');
 };
 const value=(m,key)=>{
  if(regions.includes(key))return rank(m,key);
  if(key==='pct')return Number.isFinite(m.pct)?m.pct:null;
  if(key==='country')return m.country||m.regionMarker||null;
  if(key==='status')return labels[m.status]??m.status??null;
  return typeof m[key]==='string'&&m[key].trim()?m[key]:null;
 };
 const validColumn=key=>columns.find(c=>c.key===key)??columns.find(c=>c.key===defaults.key);
 const nextSort=(current,key)=>{const c=validColumn(key);return {key:c.key,direction:current.key===c.key?(current.direction==='asc'?'desc':'asc'):c.direction}};
 function compare(a,b,key,direction,context){
  const av=value(a,key),bv=value(b,key);
  // Missing observations always follow real values in BOTH directions.
  if(av===null||bv===null){if(av!==bv)return av===null?1:-1}
  else{
   if(regions.includes(key)){
    const af=isCurrentRank(a,key,context),bf=isCurrentRank(b,key,context);
    if(af!==bf)return af?-1:1;
   }
   const cmp=typeof av==='number'&&typeof bv==='number'?av-bv:collator.compare(String(av),String(bv));
   if(cmp)return direction==='desc'?-cmp:cmp;
  }
  return collator.compare(String(a.id??''),String(b.id??''))||String(a.id??'').localeCompare(String(b.id??''));
 }
 function query(members,{market='THMI',all=false,search='',key=defaults.key,direction=defaults.direction,status='',realm='',context={}}={}){
  const scoped=members.filter(m=>all||m.market===market);
  const needle=normalize(search),actualKey=validColumn(key).key,dir=direction==='asc'?'asc':'desc';
  const rows=scoped.filter(m=>{
   if(needle&&![m.name,m.lookup,m.country,m.regionMarker,m.id].some(v=>normalize(v).includes(needle)))return false;
   if(status&&m.status!==status&&(!labels[status]||labels[status]!==labels[m.status]))return false;
   if(regions.includes(realm)&&rank(m,realm)===null)return false;
   const n=regions.filter(s=>rank(m,s)!==null).length;
   return !(realm==='dual'&&n<2||realm==='triple'&&n!==3);
  }).sort((a,b)=>compare(a,b,actualKey,dir,context));
  const byReturn=rows.filter(m=>Number.isFinite(m.pct)).sort((a,b)=>compare(a,b,'pct','desc'));
  const missing=rows.filter(m=>value(m,actualKey)===null).length;
  return {rows,total:scoped.length,highest:byReturn[0]??null,lowest:byReturn.at(-1)??null,missing};
 }
 return {columns,labels,statusOptions,defaults,rank,isCurrentRank,nextSort,query};
}

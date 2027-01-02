import test from 'node:test';
import assert from 'node:assert/strict';
import {createConstituentTable} from './constituent-table.mjs';
import {PAGE} from './public-views.mjs';
import {runInNewContext} from 'node:vm';

const t=createConstituentTable(),at=1798885800000;
const current={collector:'recent',ladderAt:at,now:at+100,regionSeasons:{AP:159,NA:159,EU:159}};
const rank=(rank,status='active',season=159)=>({rank,status,season,at});
const members=[
 {id:'H10',name:'測試十',lookup:'TestTen',country:'TW',market:'THMI',pct:-2.5,status:'active',ranks:{AP:rank(10),NA:rank(30),EU:rank(5)}},
 {id:'H2',name:'測試二',lookup:'TestTwo',country:'HK',market:'THMI',pct:2.5,status:'active',ranks:{AP:rank(2),NA:rank(40)}},
 {id:'H3',name:'留存',country:'TW',market:'THMI',pct:-12.5,status:'partial',ranks:{AP:rank(1,'stale'),EU:rank(42)}},
 {id:'H4',name:'未上榜',country:'TW',market:'THMI',pct:null,status:'pending-season',ranks:{}},
 {id:'H5',name:'相同報酬',country:'TW',market:'THMI',pct:2.5,status:'active',ranks:{AP:rank(2)}},
 {id:'H20',name:'外區',country:'JP',market:'JPMI',pct:30,status:'active',ranks:{AP:rank(3)}}
];
const ids=res=>res.rows.map(m=>m.id);
test('numeric rank sort is reversible among current ranks; retained and missing stay at bottom',()=>{
 assert.deepEqual(ids(t.query(members,{key:'AP',direction:'asc',context:current})),['H2','H5','H10','H3','H4']);
 assert.deepEqual(ids(t.query(members,{key:'AP',direction:'desc',context:current})),['H10','H2','H5','H3','H4']);
 const old=t.query(members,{key:'AP',direction:'asc',context:{...current,now:at+720001}});
 assert.deepEqual(ids(old),['H3','H2','H5','H10','H4']);
 assert.equal(t.isCurrentRank(members[2],'AP',current),false);
 assert.equal(t.isCurrentRank({...members[0],ranks:{AP:rank(1,'active',158)}},'AP',current),false);
 assert.equal(t.isCurrentRank({...members[0],ranks:{AP:rank(1,'linked',159)}},'AP',current),true);
});
test('base-period return numeric highest/lowest, null last in either direction, deterministic ties',()=>{
 const a=t.query(members),b=t.query(members,{direction:'asc'});
 assert.deepEqual(ids(a),['H2','H5','H10','H3','H4']);
 assert.deepEqual(ids(b),['H3','H10','H2','H5','H4']);
 assert.equal(a.highest.id,'H2');assert.equal(a.lowest.id,'H3');assert.equal(a.missing,1);
 assert.equal(a.total,5);assert.equal(t.query(members,{all:true}).highest.id,'H20');
});
test('search, status, single/dual/triple rank filters compose without mutating the source',()=>{
 const before=JSON.stringify(members);
 assert.deepEqual(ids(t.query(members,{search:'ＴＥＳＴＴＷＯ',realm:'dual'})),['H2']);
 assert.deepEqual(ids(t.query(members,{search:'測試',realm:'triple'})),['H10']);
 assert.deepEqual(ids(t.query(members,{realm:'dual',status:'partial'})),['H3']);
 assert.deepEqual(ids(t.query(members,{status:'pending-season',realm:'NA'})),[]);
 assert.equal(JSON.stringify(members),before);
});
test('column defaults, toggling and exact emitted browser module agree',()=>{
 assert.deepEqual(t.nextSort(t.defaults,'AP'),{key:'AP',direction:'asc'});
 assert.deepEqual(t.nextSort({key:'NA',direction:'asc'},'NA'),{key:'NA',direction:'desc'});
 assert.deepEqual(t.nextSort({key:'NA',direction:'asc'},'pct'),{key:'pct',direction:'desc'});
 const from=PAGE.indexOf('const constituentTable = ('),to=PAGE.indexOf('\nlet memberView=',from);
 assert.ok(from>=0&&to>from);
 const browserTable=runInNewContext(PAGE.slice(from,to)+';constituentTable');
 assert.deepEqual(JSON.parse(JSON.stringify(browserTable.query(members,{key:'AP',context:current,direction:'desc'}).rows)),t.query(members,{key:'AP',context:current,direction:'desc'}).rows);
 for(const id of ['member-header','member-sort','member-direction','member-realm','member-status','member-reset','member-count','member-high','member-low'])assert.ok(PAGE.includes('id="'+id+'"'),id);
 assert.match(PAGE,/aria-sort/);assert.match(PAGE,/compositionstart/);
 assert.match(PAGE,/function initMemberTable\(\)/);
});

test('emitted page UI binds header clicks, mobile selectors, count, refresh and reset to the same sort state',()=>{
 const nodes=new Map(),headers=[],buttons=[];
 function node(id){
  if(!nodes.has(id))nodes.set(id,{id,value:'',textContent:'',className:'',innerHTML:'',scrollTop:9});
  return nodes.get(id);
 }
 for(const c of t.columns){
  const indicator={textContent:''},th={dataset:{memberKey:c.key},setAttribute(k,v){this[k]=v},querySelector:()=>indicator};
  headers.push(th);buttons.push({dataset:{memberSort:c.key}});
 }
 const document={getElementById:node,querySelectorAll:q=>q==='#member-header th'?headers:q==='[data-member-sort]'?buttons:[]};
 const start=PAGE.indexOf('const constituentTable = ('),end=PAGE.indexOf('\nlet memberView=',start);
 const from=PAGE.indexOf('function syncMemberSort(){'),to=PAGE.indexOf('\nfunction draw(){',from);
 const ctx={document,fixture:members,clock:current,Date:{now:()=>at+100}};
 const api=runInNewContext(PAGE.slice(start,end)+
  ";let memberView={...constituentTable.defaults},data={members:fixture,collector:clock.collector,ladderAt:clock.ladderAt,regionSeasons:clock.regionSeasons},active='THMI',allRows=false,search='';const $=id=>document.getElementById(id),safe=v=>String(v??''),cls=v=>v>0?'up':v<0?'down':'flat',pct=v=>String(v)+'%',st=v=>constituentTable.labels[v]??v;"+PAGE.slice(from,to)+";initMemberTable();renderRows();({refresh:()=>renderRows(),search:q=>{search=q;renderRows()},all:()=>{allRows=true;renderRows()}})",ctx);
 const rowIds=()=>[...node('rows').innerHTML.matchAll(/<tr><td>([^<]+)/g)].map(m=>m[1]);
 assert.deepEqual(rowIds(),['H2','H5','H10','H3','H4']);
 buttons.find(b=>b.dataset.memberSort==='AP').onclick();
 assert.deepEqual(rowIds(),['H2','H5','H10','H3','H4']);
 assert.equal(headers.find(x=>x.dataset.memberKey==='AP')['aria-sort'],'ascending');
 buttons.find(b=>b.dataset.memberSort==='AP').onclick();
 assert.deepEqual(rowIds(),['H10','H2','H5','H3','H4']);
 assert.equal(node('member-direction').value,'desc');
 node('member-realm').onchange({target:{value:'dual'}});
 assert.deepEqual(rowIds(),['H10','H2','H3']);
 assert.match(node('member-count').textContent,/3 \/ 5/);
 api.refresh();assert.deepEqual(rowIds(),['H10','H2','H3']); // preserves sort/filter on refresh
 api.search('測試二');assert.deepEqual(rowIds(),['H2']);
 node('member-reset').onclick();assert.deepEqual(rowIds(),['H2','H5','H10','H3','H4']);
 assert.equal(node('member-sort').value,'pct');assert.equal(node('member-realm').value,'');
 api.all();assert.equal(rowIds()[0],'H20');assert.match(node('member-high').textContent,/外區/);
});

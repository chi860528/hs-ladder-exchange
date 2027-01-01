import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {PAGE,STOCK_PAGE,PRODUCT_PAGE} from './public-views.mjs';

const now=Date.parse("2027-01-02T00:01:00+08:00"),listing=now-86400000;
const seriesId="NAGI2-IPO-2027";
function screen(){
 const nodes=new Map();
 const $=id=>{
  if(!nodes.has(id)){const el={dataset:{},innerHTML:''};Object.defineProperty(el,'textContent',{set(v){this.text=v;this.innerHTML=''},get(){return this.text}});nodes.set(id,el)}
  return nodes.get(id)
 };
 const start=PAGE.indexOf('const sessionDay='),end=PAGE.indexOf(' readCards();setInterval',start);
 assert.ok(start>0&&end>start);
 const market={source:'official-ladder-v1',feed:{long:{price:101,change:1},inverse:{price:99,change:-1},season:159,quoteAt:now,observedAt:now-50000,fresh:true,
  intraday:[[now-120000,555,888],[now-50000,100,100],[now,101,99],[now+30000,600,700]]},
  leveragedSummary:{storage:'connected',collector:'recent',ladderAt:now-50000,linked:{symbol:'NAGIL',phase:'listed',price:51,pct:2,at:now,quoteSeason:159,status:'active',underlying:101,listing:{seriesId,shareExposure:2,indexExposure:0,at:listing}}}};
 const history={points:[{at:now-40000,leveraged:{phase:'listed',seriesId,status:'active',v:50}},{at:now-20000,leveraged:{phase:'listed',seriesId:'obsolete',status:'active',v:900}}]};
 const pre={phase:'pre-ipo',status:'pending',listing:null,ladderAt:now,price:null};
 const products={ladderAt:now,asOf:now,products:{JS5:{...pre,symbol:'JS5'},TW10:{...pre,symbol:'TW10',candidatesCurrent:true,candidateSeason:159,candidateCount:4},SHAXY:{symbol:'SHAXY',phase:'listed',status:'active',price:98,at:now,asOf:now,ladderAt:now,quoteSeason:159,prevClose:100,listing:{at:listing,seriesId:'SHAXY:'+listing},history:[{at:now-50000,v:97}]}}};
 const source={'/api/market':market,'/api/history?range=1':history,'/api/products':products};
 const ctx={document:{hidden:false},$,Date:class extends Date{static now(){return now}},AbortSignal,marketSeasonFloor:()=>159,
  fetch:async(url,opts)=>{assert.equal(opts.credentials,'omit');assert.equal(opts.method??'GET','GET');return {ok:!!source[url],json:async()=>source[url]}}};
 const format=PAGE.slice(PAGE.indexOf('fmt=(n,p=2)'),PAGE.indexOf(',cls=n=>'));
 const api=runInNewContext('const '+format+';\n'+PAGE.slice(start,end)+';({main:refreshCommonStocks,more:refreshProducts})',ctx);
 return {api,market,products,source,$}
}
test('six compact quotes use prior close and the correct direction, with Taiwan dates and series boundaries',async()=>{
 const {api,$}=screen();
 await Promise.all([api.main(),api.more()]);
 for(const [id,text] of [['NAGI','▲ +1.00 (+1.00%)'],['NAGIR','▼ -1.00 (-1.00%)'],['NAGIL','▲ +1.00 (+2.00%)'],['SHAXY','▼ -2.00 (-2.00%)']]){
  assert.equal($('move-'+id).textContent,text);
  assert.match($('mini-'+id).innerHTML,/<svg/);assert.doesNotMatch($('mini-'+id).innerHTML,/555\.00|600\.00|700\.00|888\.00|900\.00|NaN/);
 }
 assert.equal($('price-JS5').textContent,'—');assert.equal($('move-JS5').textContent,'待上市');
 assert.equal($('mini-TW10').textContent,'台灣成分 4/10');
});
test('missing history, a torn 2x tick and stale products cannot change the other cards or imply flat returns',async()=>{
 const {api,market,products,source,$}=screen();
 delete source['/api/history?range=1'];await api.main();
 assert.equal($('price-NAGIL').textContent,'51.00');assert.equal($('mini-NAGIL').textContent,'走勢累積中');
 market.leveragedSummary.linked.at--;market.leveragedSummary.linked.price=999;await api.main();
 assert.equal($('move-NAGIL').textContent,'末筆 · 待更新');assert.equal($('price-NAGIL').textContent,'51.00');
 assert.equal($('price-NAGI').textContent,'101.00');
 products.products.SHAXY.status='stale';await api.more();assert.equal($('price-SHAXY').textContent,'—');
 delete source['/api/products'];await api.more();assert.equal($('price-NAGIR').textContent,'99.00');
});
test('individual pages put the price chart before order entry, book or support',()=>{
 for(const [html,chart] of [[STOCK_PAGE,'id="sessionChart"'],[PAGE,'id="chart"'],[PRODUCT_PAGE,'id="chart"']]){
  const pos=html.indexOf(chart);assert.ok(pos>0);
  for(const name of ['id="tradeBuy"','id="publicBook"','id="supportPanel"'])assert.ok(html.indexOf(name)>pos,name+' before '+chart);
 }
});

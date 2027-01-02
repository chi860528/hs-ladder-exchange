import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const market=readFileSync(new URL('./page.html',import.meta.url),'utf8'),holders=readFileSync(new URL('./holders.html',import.meta.url),'utf8');
for(const page of [market,holders]){
 assert(page.includes('viewport-fit=cover'));
 assert(page.includes('aria-label="站內導覽"'));
 assert(page.includes('env(safe-area-inset-bottom,0px)'));
 assert(page.includes('href="/holders"'));
 for(const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);
}
assert(holders.includes('class="exchange-brand" href="https://hs-global-indices.chi860528.workers.dev/"'));
assert(holders.includes('id="mobileStock" href="https://hs-global-indices.chi860528.workers.dev/stocks"'));
assert(holders.includes('id="mobileBook" href="/book?symbol=NAGI"'));
const code=market.slice(market.indexOf('let marketViewMode='),market.indexOf('function renderMarketStats('));
const els={};function $(id){return els[id]??={hidden:false,attrs:{},classList:{toggle(){}},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}}}
let url=new URL('https://test.example/'),stack=[url.href],listener,rendered=0;
const ctx={URL,URLSearchParams,$,side:'long',location:{get href(){return url.href},get search(){return url.search}},history:{pushState(_a,_b,path){url=new URL(path,url);stack.push(url.href)}},window:{addEventListener(name,fn){assert.equal(name,'popstate');listener=fn},scrollTo(){}},render(){rendered++}};
vm.createContext(ctx);vm.runInContext(code+'\ninitMarketView()',ctx);
assert.equal(stack.length,1);assert.equal($('quoteView').hidden,false);
$('klineTab').onclick();assert.equal(url.searchParams.get('view'),'kline');assert.equal($('klineView').hidden,false);assert.equal(stack.length,2);
vm.runInContext('navigateMarket("inverse","kline")',ctx);assert.equal(url.searchParams.get('instrument'),'inverse');
assert.equal($('mobileQuote').href,'/?instrument=inverse');assert.equal($('mobileKline').attrs['aria-current'],'page');
vm.runInContext('navigateMarket("inverse","kline")',ctx);assert.equal(stack.length,3);
stack.pop();url=new URL(stack.at(-1));listener();assert.equal(ctx.side,'long');assert.equal($('klineView').hidden,false);assert.equal(stack.length,2);
stack.pop();url=new URL(stack.at(-1));listener();assert.equal($('quoteView').hidden,false);assert.equal($('mobileQuote').attrs['aria-current'],'page');assert.equal(stack.length,1);
console.log('PASS mobile same-site links, real history for stock and chart switches, duplicate suppression, native popstate restores prior view without trapping Back, holder return button');

// Exercise the authenticated navigation without a browser session or a network call.
{
 const byId={};
 const el=id=>byId[id]??={hidden:true,value:'',textContent:'',setAttribute(k,v){this[k]=v}};
 el('bookSymbol').value='NAGI2';
 let current=new URL('https://fixture.invalid/holders'),onBack;
 const nav=[current.href],history={
  pushState(state,title,path){current=new URL(path,current);nav.push(current.href)},
  replaceState(state,title,path){current=new URL(path,current);nav[nav.length-1]=current.href}
 };
 const context=vm.createContext({URLSearchParams,$:el,paperNames:{NAGI:'正股',NAGI2:'正2',JS5:'賊克股',TW10:'台灣Top10 ETF'},bookSides:{buy:1,sell:1,short:1,cover:1},
  paperSession:{token:'PRIVATE_SESSION'},paperState:{activated:true},bookBusy:false,bookPendingAttempted:false,
  history,location:{get search(){return current.search}},window:{addEventListener(k,f){assert.equal(k,'popstate');onBack=f}},
  bookSide:'buy',bookChoose(side){context.bookSide=side},bookSelectSymbol(sym){el('bookSymbol').value=sym},
  bookSay(){},bookRefresh(){},ownRefresh(){},refreshAccountQuiet(){}});
 vm.runInContext(readFileSync(new URL('./embedded-rules.js',import.meta.url),'utf8'),context);
 vm.runInContext(holders.slice(holders.indexOf('let accountViewMode='),holders.indexOf('async function ensurePaperAccount(')),context);
 el('navPaper').onclick();el('navPaper').onclick();
 assert.equal(nav.length,2);assert.equal(current.search,'?view=trade&symbol=NAGIL&side=buy');
 el('bookSymbol').value='TW10';context.bookSide='cover';context.rememberTrade();
 assert.equal(nav.length,2);assert.equal(current.search,'?view=trade&symbol=TW10&side=cover');
 assert.equal(el('mobileBook').href,'/book?symbol=TW10');assert.match(el('mobileStock').href,/workers\.dev\/stock\/TW10$/);
 el('navReports').onclick();assert.equal(current.search,'?view=reports');assert.equal(nav.length,3);
 el('bookSymbol').value='JS5';context.bookSide='sell';
 const back=()=>{nav.pop();current=new URL(nav.at(-1));onBack()};
 back();assert.equal(el('tradeBody').hidden,false);assert.equal(el('bookSymbol').value,'TW10');assert.equal(context.bookSide,'cover');
 let prevented=false;
 el('mobileHoldings').onclick({preventDefault(){prevented=true}});assert(prevented);assert.equal(el('portfolioBody').hidden,false);
 back();assert.equal(el('tradeBody').hidden,false);back();assert.equal(el('portfolioBody').hidden,false);assert.equal(nav.length,1);
 assert(!nav.join('').includes('PRIVATE_SESSION'));
 console.log('PASS authenticated mobile portfolio, symbol and side restoration, order reports and backward navigation');
}

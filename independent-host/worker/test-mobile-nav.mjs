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
assert(holders.includes('class="holder-back" href="/"'));
assert(holders.includes('href="/?view=kline"'));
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

import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import vm from 'node:vm';
const r=await worker.fetch(new Request('https://test.invalid/book?symbol=NAGIL'),{});assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/connect-src 'self'/);
const html=await r.text(),script=html.match(/<script>([\s\S]+)<\/script>/)[1];assert.match(html,/正式撮合簿/);
class E{constructor(){this.children=[];this.dataset={};this.textContent=''} append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a} get firstChild(){return this.children[0]} setAttribute(k,v){this[k]=v}}
const ids=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()])),links=[...html.matchAll(/data-stock="([^"]+)"/g)].map(m=>Object.assign(new E(),{dataset:{stock:m[1]}}));assert.equal(links.length,6);
const now=Date.now();let url,opts;const ctx={location:{search:'?symbol=NAGIL'},URLSearchParams,document:{getElementById:id=>ids[id],createElement:()=>new E(),querySelectorAll:()=>links},fetch:async(u,o)=>{url=u;opts=o;return {ok:true,json:async()=>({symbol:'NAGI2',asOf:now,bids:[{priceCents:1000,quantity:3}],asks:[],trades:[],lastTrade:null,daily:{day:'2027-01-01',volume:0,count:0},reference:null})}},setInterval:()=>{}};
vm.runInNewContext(script,ctx);await new Promise(r=>setTimeout(r,5));
assert.equal(url,'/api/exchange/book?symbol=NAGIL');assert.equal(opts.credentials,'omit');assert.match(ids.securityName.textContent,/NAGIL/);assert.equal(ids.pbVolume.textContent,'0');assert.equal(ids.pbBid.textContent,'10.00');assert.equal(ids.pbAsk.textContent,'—');assert.equal(ids.pbDepth.children.length,5);assert.match(ids.buyLink.href,/symbol=NAGIL&side=buy/);assert.match(ids.sellLink.href,/side=sell/);
assert.match(ids.pbNote.textContent,/暫停自動造市/);
assert.match(html,/價格優先，同價依下單時間排隊/);
assert(!html.includes('/api/exchange/order'));console.log('PASS anonymous book page, six products, read-only GET and canonical alias, real zero vs no quote');

assert.match(ids.shortLink.href,/symbol=NAGIL&side=short$/);assert.match(ids.coverLink.href,/symbol=NAGIL&side=cover$/);

for(const page of [html,await (await worker.fetch(new Request('https://test.invalid/holders'),{})).text()]){
 const allowed=['issue','stage','time','issued','treasury','outstanding','circulating'];
 assert.deepEqual([...page.matchAll(/data-cap="([A-Za-z]+)"/g)].map(m=>m[1]),allowed);
 assert.doesNotMatch(page,/股本對帳與合成部位|券商掛賣保留|shortDebt|netShares|longHoldings/);
 const cells=Object.fromEntries(allowed.map(k=>[k,new E()]));
 const root={querySelector:q=>cells[q.split('"')[1]]};
 const item={symbol:'NAGI2',issued:100000,treasury:500,outstanding:99500,circulating:5000,asOf:now,listingStatus:'listed'};
 const payload={version:'V33.8',asOf:now,products:[item]};
 const draw=vm.runInNewContext('('+page.match(/function capStrip\(getSymbol\)\{[\s\S]*?\n\}/)[0]+')',{
  document:{getElementById:id=>id==='pbCapital'?root:null},fetch:async()=>({ok:true,json:()=>payload})
 })(()=>'NAGIL');
 await draw(true);assert.equal(cells.outstanding.textContent,'99,500 股');assert.equal(cells.stage.textContent,'天梯正式上市');
 item.listingStatus='trial';await draw(true);assert.equal(cells.stage.textContent,'試撮中');
 item.asOf=now-121000;await draw(true);assert.equal(cells.issued.textContent,'—');
}
console.log('PASS V33.8 book and personal trade view show four public capital counts and freshness only');

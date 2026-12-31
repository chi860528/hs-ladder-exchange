import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {initialize,advance,publicSummary,historyPoint} from './worker/engine.mjs';
const rd=p=>readFileSync(p,'utf8');mkdirSync('dist',{recursive:true});
const seed=JSON.parse(rd('data/seed.json')),raw=JSON.parse(rd('data/first-snapshot.json')),initial=initialize(seed),state=advance(seed,initial,raw.raw,raw.linked,raw.at),hist=[historyPoint(seed,initial),historyPoint(seed,state)],summary=publicSummary(seed,state);
const page=rd('worker/page.html'),studio=rd('worker/studio.html'),stock=rd('worker/stock.html'),product=rd('worker/product.html');writeFileSync('worker/generated.mjs','export const SEED='+JSON.stringify(seed)+';\nexport const INITIAL='+JSON.stringify(state)+';\nexport const INITIAL_HISTORY='+JSON.stringify(hist)+';\nexport const PAGE='+JSON.stringify(page)+';\nexport const STUDIO_PAGE='+JSON.stringify(studio)+';\nexport const STOCK_PAGE='+JSON.stringify(stock)+';\nexport const PRODUCT_PAGE='+JSON.stringify(product)+';\nexport const PRODUCT_INITIAL_RAW='+JSON.stringify(raw.raw)+';\n');
const safe=x=>JSON.stringify(x).replace(/</g,'\\u003c');
writeFileSync('dist/preview.html',page.replace('/*__SNAPSHOT__*/null',safe(summary)).replace('/*__HISTORY__*/null',safe(hist)));
console.log('Built preview/worker data',seed.members.length)

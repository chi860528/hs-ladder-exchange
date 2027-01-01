import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {initialize,advance,publicSummary,historyPoint} from './worker/engine.mjs';
const rd=p=>readFileSync(p,'utf8');mkdirSync('dist',{recursive:true});
const seed=JSON.parse(rd('data/seed.json')),raw=JSON.parse(rd('data/first-snapshot.json')),initial=initialize(seed),state=advance(seed,initial,raw.raw,raw.linked,raw.at),hist=[historyPoint(seed,initial),historyPoint(seed,state)],summary=publicSummary(seed,state);
const inject=s=>s
 .replace('/*__SUPPORT_CSS__*/',()=>rd('worker/support-view.css'))
 .replace('<!--__SUPPORT_VIEW__-->',()=>rd('worker/support-view.html'))
 .replace('/*__SUPPORT_JS__*/',()=>rd('worker/support-view.js'))
 .replace('/*__PUBLIC_BOOK_CSS__*/',rd('worker/public-book-panel.css')).replace('<!--__PUBLIC_BOOK_PANEL__-->',rd('worker/public-book-panel.html')).replace('/*__PUBLIC_BOOK_JS__*/',rd('worker/public-book-panel.js'));
const page=inject(rd('worker/page.html')),studio=rd('worker/studio.html'),stock=inject(rd('worker/stock.html')),product=inject(rd('worker/product.html'));writeFileSync('worker/generated.mjs','export const SEED='+JSON.stringify(seed)+';\nexport const INITIAL='+JSON.stringify(state)+';\nexport const INITIAL_HISTORY='+JSON.stringify(hist)+';\nexport const PAGE='+JSON.stringify(page)+';\nexport const STUDIO_PAGE='+JSON.stringify(studio)+';\nexport const STOCK_PAGE='+JSON.stringify(stock)+';\nexport const PRODUCT_PAGE='+JSON.stringify(product)+';\nexport const PRODUCT_INITIAL_RAW='+JSON.stringify(raw.raw)+';\n');
// Compile only the three public HTML views in a separate asset, without
// the player registry, season snapshot, deployment settings or admin tools.
writeFileSync('worker/public-views.mjs',Object.entries({PAGE:page,STOCK_PAGE:stock,PRODUCT_PAGE:product})
 .map(([name,html])=>'export const '+name+'='+JSON.stringify(html)+';\n').join(''));
const safe=x=>JSON.stringify(x).replace(/</g,'\\u003c');
writeFileSync('dist/preview.html',page.replace('/*__SNAPSHOT__*/null',safe(summary)).replace('/*__HISTORY__*/null',safe(hist)));
console.log('Built preview/worker data',seed.members.length)

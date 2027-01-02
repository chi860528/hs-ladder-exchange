// Inject into the original trading Worker only. Never forward incoming headers,
// responses, order IDs, account identifiers or key material to the market site.
function mirrorBooks(env,ctx,request,response){
 if(!env.PUBLIC_BOOK_SIGNING_JWK||!ctx?.waitUntil||request.method!=='POST'||!response.ok)return response;
 const path=new URL(request.url).pathname;
 if(!['/api/publish','/api/exchange/order','/api/exchange/cancel','/api/exchange/capital','/api/exchange/issuer'].includes(path))return response;
 try{
  const receipt=path==='/api/publish'?null:response.clone();
  ctx.waitUntil(sendPublicBooks(env,receipt).catch(()=>console.warn('public book update unavailable')));
 }catch{/* A failed mirror must not change a committed order response. */}
 return response;
}
async function sendPublicBooks(env,receipt){
 const allowed=['NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10'];
 let symbols=allowed;
 if(receipt){
  const result=await receipt.json();
  const symbol=result.order?.symbol??result.record?.symbol;
  if(result.ok!==true||result.replayed!==false||!allowed.includes(symbol))return;
  symbols=[symbol];
 }
 const key=await crypto.subtle.importKey('jwk',JSON.parse(env.PUBLIC_BOOK_SIGNING_JWK),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const at=Date.now(),requests=new Map();
 // One market, one summary and one product read at most per heartbeat.
 const bindings={...env,MARKET_FETCH:async(url,init)=>{
  if(!requests.has(url))requests.set(url,(async()=>{
   const r=await (env.MARKET_FETCH?env.MARKET_FETCH(url,init):fetch(url,init));
   if(!r.ok)throw Error('quote unavailable');
   return r.json();
  })());
  const value=await requests.get(url);
  return {ok:true,json:async()=>value};
 }};
 const levels=rows=>rows.slice(0,5).map(({priceCents,quantity})=>({priceCents,quantity}));
 const books=await Promise.all(symbols.map(async symbol=>{
  const b=await obBook(bindings,symbol,at);
  const trades=b.trades.slice(0,30).map(({priceCents,quantity,at})=>({priceCents,quantity,at}));
  const daily=b.daily?{day:b.daily.day,volume:b.daily.volume,count:b.daily.count}:null;
  const reference=b.reference?{priceCents:b.reference.priceCents,at:b.reference.at}:null;
  const t=b.trial;
  const trial=t?{source:'ipo',season:t.season,priceCents:t.priceCents,minPriceCents:t.minPriceCents,maxPriceCents:t.maxPriceCents}:null;
  return {symbol,asOf:at,bids:levels(b.bids),asks:levels(b.asks),trades,lastTrade:trades[0]??null,daily,...(trial?{trial}:{}),reference};
 }));
 const snapshot={version:1,at,books};
 // This optional extension is covered by the existing signature. Copy only
 // public counters, never issuer identity, inventory cost or order metadata.
 try{
  snapshot.capital=(await publicCapital(bindings,at)).products;
 }catch{/* Preserve ordinary book delivery if a capital read is unavailable. */}
 const bytes=new TextEncoder().encode('hs-public-book-v1\n'+JSON.stringify(snapshot));
 const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,bytes);
 const proof=btoa(String.fromCharCode(...new Uint8Array(sig)));
 const result=await fetch('https://hs-global-indices.chi860528.workers.dev/api/book-snapshot',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
  headers:{'content-type':'application/json'},body:JSON.stringify({snapshot,proof})
 });
 if(!result.ok&&result.status!==409)throw Error('snapshot delivery failed');
}


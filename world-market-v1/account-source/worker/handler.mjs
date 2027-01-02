const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers});
async function keyMatches(req,env){
 const raw=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9_-]{43}$/.test(raw)||!(/^[a-f0-9]{64}$/.test(env.PUBLISH_KEY_SHA256||"")))return false;
 const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw.slice(7))));const expected=env.PUBLISH_KEY_SHA256;let diff=0;for(let i=0;i<32;i++)diff|=digest[i]^parseInt(expected.slice(i*2,i*2+2),16);return diff===0;
}
// Both runtimes route the same requests. Only the original trading Worker
// mirrors the three publication paths after a successful request.
async function handleTradingRequest(req,env,afterPublish=response=>response){
 const path=new URL(req.url).pathname;
 if(req.method==="GET"&&path==="/book")return new Response(PUBLIC_BOOK_PAGE,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});

 if(req.method==="GET"&&path==="/practice")return new Response(PRACTICE_PAGE,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
 const issuer=await issuerRoutes(req,env,path);if(issuer)return afterPublish(issuer);
 const book=await orderbookRoutes(req,env,path);if(book)return afterPublish(book);
 const migration=await paperMigrationRoutes(req,env,path);if(migration)return migration;
 const credits=await paperCreditRoutes(req,env,path);if(credits)return credits;
 const margin=await paperMarginRoutes(req,env,path);if(margin)return margin;
 const dt=await daytradeRoutes(req,env,path);if(dt)return dt;
 const paper=await paperRoutes(req,env,path);if(paper)return paper;
 const recognition=await recognitionRoutes(req,env,path);if(recognition)return recognition;
 const holder=await holderRoutes(req,env,path);if(holder)return holder;
 if(req.method==="GET"&&(path==="/"||path==="/stock/NAGI"||path==="/stock/NAGIR"))return new Response(PAGE,{headers:{"content-type":"text/html; charset=utf-8","x-content-type-options":"nosniff","cache-control":"no-store","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"}});
 if(req.method==="GET"&&path==="/api/market"){try{if(paperNativeEnabled(env))return json(await readGlobalQuoteData(env,"market"));const row=await env.DB.prepare("SELECT synced_at,payload FROM market_feed WHERE id=1").first();return json(row?{syncedAt:row.synced_at,feed:JSON.parse(row.payload)}:{syncedAt:null,feed:null})}catch{return json({error:"資料暫不可用"},503)}}
 if(req.method==="POST"&&path==="/api/publish"){
  if(!await keyMatches(req,env))return json({error:"unauthorized"},401);
  try{let bytes=0;const reader=req.body?.getReader();if(!reader)return json({error:"invalid body"},400);const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>260000){await reader.cancel();return json({error:"body too large"},413)}chunks.push(value)}const b=new Uint8Array(bytes);let off=0;for(const c of chunks){b.set(c,off);off+=c.length}const feed=cleanPublicFeed(JSON.parse(new TextDecoder().decode(b))),now=Date.now();if(feed.quoteAt>now+120000||feed.observedAt>now+120000)return json({error:"future data"},400);
  await env.DB.prepare("INSERT INTO market_feed (id, quote_at, synced_at, payload) VALUES (1,?,?,?) ON CONFLICT(id) DO UPDATE SET quote_at=excluded.quote_at,synced_at=excluded.synced_at,payload=excluded.payload WHERE excluded.quote_at>=market_feed.quote_at").bind(feed.quoteAt,now,JSON.stringify(feed)).run();return afterPublish(json({ok:true}));
  }catch{return json({error:"invalid feed or unavailable storage"},400)}
 }
 return json({error:"not found"},404);
}

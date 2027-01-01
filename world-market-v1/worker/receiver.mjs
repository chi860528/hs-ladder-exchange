import {sanitizePublicBook} from './public-book.mjs';
import {boundedBody} from './linked-public.mjs';
import {PUBLIC_JWK} from './book-verification.mjs';
import {marketRules} from './market-rules.mjs';

const reply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const CREATE='CREATE TABLE IF NOT EXISTS gx_public_book(symbol TEXT PRIMARY KEY,as_of INTEGER NOT NULL,payload TEXT NOT NULL)';
const publicTicker=marketRules.toPublic;
const symbols=new Set(marketRules.tickers);
const validTime=(at,now)=>Number.isSafeInteger(at)&&at>0&&at<=now+5000&&now-at<=90000;

// Use the trading Worker's six internal symbols. Only the public book ticker
// converts NAGI2 to NAGIL. A capital update always replaces all six totals.
const capitalSymbols=marketRules.symbols;
const createCapital='CREATE TABLE IF NOT EXISTS gx_public_capital(id INTEGER PRIMARY KEY CHECK(id=1),as_of INTEGER NOT NULL,payload TEXT NOT NULL)';
const capRequired=['available','reserved','inventory','longHoldings','sellReserved','shortDebt','coverReserved','pendingShort','tradeVolume','shortSold','covered','financed','marginShort','borrowed','borrowShort','daytradeShort'];
const capOptional=['tradeCount','shortProceedsCents','preIssueVolume','preIssueShortSold'];
const capSigned=['netShares','difference','shortDifference'];
const natural=x=>Number.isSafeInteger(x)&&x>=0;
// Keep old four-counter mirrors usable during the rolling upgrade. Never
// copy rows wholesale. Signed snapshots reject any unrecognized columns.
export function cleanCapital(rows,{strict=true,extended=rows?.[0]?.asOf!==undefined}={}){
 if(!Array.isArray(rows)||rows.length!==capitalSymbols.length)return null;
 const seen=new Map();
 for(const row of rows){
  if(!row||typeof row!=='object'||Array.isArray(row))return null;
  const {symbol,issued,outstanding,circulating,treasury}=row;
  if(!capitalSymbols.includes(symbol)||seen.has(symbol)||
   ![issued,outstanding,circulating,treasury].every(n=>natural(n)&&n<=100000000)||
   outstanding+treasury!==issued||circulating>outstanding)return null;
  const clean={symbol,issued,outstanding,circulating,treasury};
  if(extended){
   const {asOf,listingStatus,reconciled}=row;
   if(!validTime(asOf,Date.now())||asOf!==rows[0].asOf||
      !['listed','trial','unavailable'].includes(listingStatus)||typeof reconciled!=='boolean')return null;
   Object.assign(clean,{asOf,listingStatus,reconciled});
   for(const k of capRequired){if(!natural(row[k]))return null;clean[k]=row[k]}
   for(const k of capOptional)if(Object.hasOwn(row,k)){if(!natural(row[k]))return null;clean[k]=row[k]}
   for(const k of capSigned){
    if(k==='shortDifference'&&!Object.hasOwn(row,k))continue;
    if(!Number.isSafeInteger(row[k]))return null;clean[k]=row[k];
   }
   if(clean.available+clean.reserved!==clean.inventory||
      clean.longHoldings+clean.sellReserved+treasury-clean.shortDebt!==clean.netShares||
      clean.netShares-issued!==clean.difference||
      (clean.shortDifference!==undefined&&clean.shortSold-clean.covered-clean.shortDebt!==clean.shortDifference)||
      (reconciled&&(clean.difference!==0||clean.shortSold-clean.covered!==clean.shortDebt)))return null;
  }
  if(strict&&Object.keys(row).length!==Object.keys(clean).length)return null;
  seen.set(symbol,clean);
 }
 return capitalSymbols.map(symbol=>seen.get(symbol));
}

async function saveCapital(snapshot,env){
 const totals=cleanCapital(snapshot.capital);
 if(!totals)return;
 await env.DB.prepare(createCapital).run();
 await env.DB.prepare(`INSERT INTO gx_public_capital(id,as_of,payload) VALUES(1,?,?)
  ON CONFLICT(id) DO UPDATE SET as_of=excluded.as_of,payload=excluded.payload
  WHERE excluded.as_of>gx_public_capital.as_of`).bind(snapshot.at,JSON.stringify(totals)).run();
}
export async function readMirroredCapital(env,envelope=false){
 try{
  const row=await env.DB.prepare('SELECT as_of,payload FROM gx_public_capital WHERE id=1').first();
  if(!row||!validTime(row.as_of,Date.now()))return null;
  const products=cleanCapital(JSON.parse(row.payload));
  if(!products)return null;
  if(!envelope)return products;
  const asOf=products[0].asOf;
  return {version:asOf?'V33.3':'V33.2',asOf:asOf??row.as_of,products};
 }catch{return null}
}

async function verify(snapshot,proof,verificationKey){
 if(typeof proof!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(proof))return false;
 const key=await crypto.subtle.importKey('jwk',verificationKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 const bytes=new TextEncoder().encode('hs-public-book-v1\n'+JSON.stringify(snapshot));
 return crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,Uint8Array.from(atob(proof),c=>c.charCodeAt(0)),bytes);
}

function cleanSnapshot(snapshot){
 const {at,books}=snapshot;
 if(!Array.isArray(books)||![1,capitalSymbols.length].includes(books.length))throw Error('invalid update');
 const unique=new Set();
 return books.map(b=>{
  const symbol=publicTicker(b.symbol);
  if(b.asOf!==at||unique.has(symbol)||!symbols.has(symbol))throw Error('invalid symbol');
  unique.add(symbol);
  const clean=sanitizePublicBook(b,symbol,at);
  // Enforce an exact allowlist at the trust boundary, including all nested fields.
  if(JSON.stringify({...clean,symbol:b.symbol})!==JSON.stringify(b)||
     clean.trades.some((v,i,a)=>v.at>at||(i>0&&v.at>a[i-1].at))||
     clean.bids.some((v,i,a)=>i>0&&v.priceCents>=a[i-1].priceCents)||
     clean.asks.some((v,i,a)=>i>0&&v.priceCents<=a[i-1].priceCents)||
     clean.reference?.at>at||(['NAGI','NAGIR'].includes(symbol)&&clean.trial))throw Error('invalid public fields');
  return {symbol,payload:JSON.stringify(b)};
 });
}
// The optional key is internal dependency injection for isolated tests only.
// No HTTP request can supply it; the production handler passes two arguments.
export async function acceptBookSnapshot(req,env,{verificationKey=PUBLIC_JWK}={}){
 if(req.method!=='POST')return reply({error:'method'},405);
 if(req.headers.has('origin'))return reply({error:'origin'},403);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return reply({error:'type'},415);
 let snapshot,proof,rows;
 try{
  ({snapshot,proof}=await boundedBody(req));
  if(snapshot?.version!==1||!validTime(snapshot.at,Date.now()))return reply({error:'invalid or expired'},400);
  if(!await verify(snapshot,proof,verificationKey))return reply({error:'invalid signature'},401);
  rows=cleanSnapshot(snapshot);
 }catch{return reply({error:'invalid snapshot'},400)}
 try{
  await env.DB.prepare(CREATE).run();
  // One atomic D1 statement. A delayed heartbeat must never roll a symbol
  // back over a new fill or cancellation. Exact replays cannot update rows.
  const result=await env.DB.prepare(`INSERT INTO gx_public_book(symbol,as_of,payload)
   SELECT json_extract(value,'$.symbol'),?,json_extract(value,'$.payload') FROM json_each(?) WHERE 1
   ON CONFLICT(symbol) DO UPDATE SET as_of=excluded.as_of,payload=excluded.payload
   WHERE excluded.as_of>gx_public_book.as_of`).bind(snapshot.at,JSON.stringify(rows)).run();
  if(!(result?.meta?.changes>0))return reply({error:'replay'},409);
  // Legacy senders have no capital data. Optional storage errors and invalid
  // capital extensions must never discard an otherwise valid book.
  if(snapshot.capital!==undefined)try{await saveCapital(snapshot,env)}catch{}
  return reply({ok:true,at:snapshot.at});
 }catch{return reply({error:'storage unavailable'},503)}
}

export async function readMirroredBook(url,env){
 const symbol=url.searchParams.get('symbol');
 if(!symbols.has(symbol))return null;
 try{
  const row=await env.DB.prepare('SELECT as_of,payload FROM gx_public_book WHERE symbol=?').bind(symbol).first();
  const now=Date.now();
  if(!row||!validTime(row.as_of,now))return null;
  const book=JSON.parse(row.payload);
  if(book?.asOf!==row.as_of)return null;
  return reply(sanitizePublicBook(book,symbol,now));
 }catch{return null}
}

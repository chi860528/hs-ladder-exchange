// The sender is the existing trading service. Only a service signature on a
// fresh, single-purpose message is accepted. Never accept credentials in URLs.
export const target='https://hs-global-indices.chi860528.workers.dev';
export const source='https://nagi-market-live.bloomycocoa1024.chatgpt.site';
export const actionPath='/api/ledger-transfer/v1';
export const utf=new TextEncoder();
export const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export const checkKey=(id,key)=>sha('hs-transfer-v1:'+id+':'+key);
export const digest=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
export const verifyId=id=>typeof id==='string'&&/^hs159-[a-f0-9]{32}$/.test(id);
export const signInput=raw=>utf.encode('hs-authorized-d1-transfer-v1\n'+source+'\n'+target+actionPath+'\n'+raw);
export const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
export async function readSmall(req,max){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')||+req.headers.get('content-length')>max||!req.body)throw Error('body');
 const reader=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let n=0,text='';
 for(;;){
  const r=await reader.read();if(r.done)break;
  n+=r.value.length;if(n>max){await reader.cancel();throw Error('size')}
  text+=decoder.decode(r.value,{stream:true});
 }
 return text+decoder.decode();
}

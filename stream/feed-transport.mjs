// Both endpoints require a successful aggregate before any encrypted holdings.
// Evaluate the supplier after the first response so a revoked pairing, an auth
// revision or a storage fault can stop the second request.
export async function sendFeed({origin,key},payload,encrypted,fetcher,current=()=>true){
 const send=(path,body)=>fetcher(origin+path,{
  method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+key},
  body,redirect:"error",signal:AbortSignal.timeout(10000)
 });
 const r=await send("/api/publish",JSON.stringify(payload));
 const market=r.status??(r.ok?200:0);
 if(!r.ok||!encrypted||!current())return {market,holders:null};
 try{
  const body=JSON.stringify(typeof encrypted==="function"?encrypted():encrypted);
  if(Buffer.byteLength(body)>1500000)return {market,holders:413};
  const h=await send("/api/publish-holders",body);
  return {market,holders:h.status??(h.ok?200:0)};
 }catch{return {market,holders:0}}
}

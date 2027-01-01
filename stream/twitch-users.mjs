// Only public Twitch names are retained in the ephemeral render. No avatar,
// biography, email or token is stored. Reject users outside the requested batch.
export async function fetchTwitchUsers(uids,helix){
 const ids=[...new Set(uids.filter(id=>typeof id==="string"&&/^\d+$/.test(id)))],names=new Map();
 let unavailable=0;
 for(let i=0;i<ids.length;i+=100){
  const batch=ids.slice(i,i+100),allowed=new Set(batch);
  try{
   const response=await helix("/users?"+new URLSearchParams(batch.map(id=>["id",id])));
   for(const u of response.data||[])if(allowed.has(u.id)&&typeof u.login==="string")names.set(u.id,{login:u.login,display:typeof u.display_name==="string"?u.display_name:u.login});
  }catch{unavailable+=batch.length}
 }
 return {names,unavailable};
}
export async function accountNames(ledger,helix){
 return fetchTwitchUsers(Object.values(ledger.events).map(e=>e.uid),helix);
}

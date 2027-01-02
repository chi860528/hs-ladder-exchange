// Explicit nationality/region policy for the six markets, independent of rank server.
// User must select the intended market; invalid combinations are never inferred.
export const marketByCountry=new Map();
for(const [market,countries] of Object.entries({
 THMI:'TW HK MO',KRMI:'KR',JPMI:'JP',CNMI:'CN',
 EUMI:'AD AE AL AO AM AT AZ BA BE BF BG BH BI BJ BW BY CD CF CG CH CI CM CV CY CZ DE DJ DK DZ EE EG EH ER ES ET FI FR GA GB GE GH GI GM GN GQ GR GW HR HU IE IL IQ IR IS IT JO KE KG KM KW KZ LB LI LR LS LT LU LV LY MA MC MD ME MG MK ML MR MT MU MW MZ NA NE NG NL NO OM PL PS PT QA RE RO RS RU RW SA SC SD SE SI SK SL SM SN SO SS ST SY SZ TD TG TN TR TZ UA UG VA XK YE ZA ZM ZW',
 USMI:'AG AI AR AW BB BL BM BO BQ BR BS BZ CA CL CO CR CU CW DM DO EC FK GD GF GL GP GT GY HN HT JM KN KY LC MF MQ MS MX NI PA PE PM PR PY SR SV SX TC TT US UY VC VE VG VI'
}))for(const c of countries.split(' ')){marketByCountry.set(c,market)}
export const norm=x=>String(x).normalize('NFKC').toLowerCase().trim();

// Exact IDs repeat across realms by design. Only conflicting normalized
// spellings or duplicates within a realm require an identity review.
export function identityCollisions(){
 const names=new Map(),counts=new Map();
 return {
  observe(server,name){
   const key=norm(name),local=JSON.stringify([server,name]);
   if(!names.has(key))names.set(key,new Set());
   names.get(key).add(name);counts.set(local,(counts.get(local)||0)+1);
  },
  local(server,name){return (counts.get(JSON.stringify([server,name]))||0)>1},
  ambiguous(server,name){return this.local(server,name)||(names.get(norm(name))?.size??0)>1}
 };
}

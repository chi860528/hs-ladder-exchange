// The Taipei month determines the minimum season to request, never a rank or a
// successful observation. Only a validated response can advance the saved season.
const TAIPEI=8*3600000,DAY=86400000;
export function minimumSeason(at){
 const d=new Date(at+TAIPEI);
 return 159+12*(d.getUTCFullYear()-2027)+d.getUTCMonth();
}
export function supportCutoff(at){
 if(!Number.isSafeInteger(at)||at<=0)return 0;
 const day=Math.floor((at+TAIPEI)/DAY);
 const monday=(day+7-(day+3)%7)*DAY-TAIPEI;
 return Math.min(at+DAY,monday);
}

import {marketRules} from './market-rules.mjs'
// The Taipei month determines the minimum season to request, never a rank or a
// successful observation. Only a validated response can advance the saved season.
const TAIPEI=marketRules.taipeiOffset,DAY=86400000;
export const minimumSeason=marketRules.seasonAt;
export function supportCutoff(at){
 if(!Number.isSafeInteger(at)||at<=0)return 0;
 const day=Math.floor((at+TAIPEI)/DAY);
 const monday=(day+7-(day+3)%7)*DAY-TAIPEI;
 return Math.min(at+DAY,monday);
}

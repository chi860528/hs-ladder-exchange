// Local calendar day for the broadcaster's Asia/Taipei rules (UTC+08:00).
export const TAIPEI_OFFSET_MS=8*60*60*1000;
export const DAY_MS=24*60*60*1000;
export const taipeiDayIndex=t=>Math.floor((t+TAIPEI_OFFSET_MS)/DAY_MS);
export const localDay=taipeiDayIndex;
export function taipeiWeekStart(now=Date.now()){const day=taipeiDayIndex(now),dow=(day+3)%7;return (day-dow)*DAY_MS-TAIPEI_OFFSET_MS}

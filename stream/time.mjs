// Local calendar day for the broadcaster's Asia/Taipei rules (UTC+08:00).
export const TAIPEI_OFFSET_MS=8*60*60*1000;
export const DAY_MS=24*60*60*1000;
export const localDay=t=>Math.floor((t+TAIPEI_OFFSET_MS)/DAY_MS);

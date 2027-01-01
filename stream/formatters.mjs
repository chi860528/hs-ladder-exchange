// Shared presentation helpers. Never treat strings from Twitch as HTML.
export const nfmt=n=>Number(n).toLocaleString("zh-TW");
export const money=n=>Number.isFinite(n)?n.toLocaleString("zh-TW",{minimumFractionDigits:2,maximumFractionDigits:2}):"—";
export const amount=v=>money(v.marketValue)+(v.unvaluedUnits?(v.valuedUnits?"（部分）":"（未能估值）"):"");
export const coverage=v=>nfmt(v.valuedUnits)+"／"+nfmt(v.units)+" 股可估";
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
export const date=t=>Number.isFinite(t)?new Date(t).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false}):"—";
export const pct=n=>Number.isFinite(n)?(n>0?"+":"")+n.toFixed(2)+"%":"—（未有同基期有效行情）";
export const tone=n=>n>0?"up":n<0?"down":"muted";
export const signedMoney=n=>Number.isFinite(n)?(n>0?"+":"")+money(n):"—";

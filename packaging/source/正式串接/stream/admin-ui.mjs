// Shared visual shell for private local broker pages. No network or account actions.
import {HEALTH_URL,REVIEW_URL} from "./site-links.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const links=[["/admin","股東總名冊"],["/admin/credits","符文石發放"],["/admin/margin-policy","信用交易與當沖"],["/admin/issuer","IPO 發行管理"],["/admin/support","個股應援"]];
export const adminCss=`
*{box-sizing:border-box}
:root{color-scheme:dark}
body{background:#172536;color:#e8edf5;font:15px/1.6 system-ui,sans-serif;width:100%;max-width:1280px;margin:0 auto;padding:clamp(12px,2.3vw,28px);overflow-wrap:anywhere}
h1,h2,h3{line-height:1.3;text-wrap:balance}h1{font-size:clamp(23px,3vw,30px);margin:0 0 10px;letter-spacing:.01em}h2{font-size:20px;margin:0 0 10px}h3{font-size:16px}p,li{text-wrap:pretty}
.admin-head{display:grid;gap:8px;margin-bottom:16px}
.admin-nav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
.admin-nav a,.admin-utility a{display:flex;align-items:center;justify-content:center;min-height:42px;text-align:center;text-decoration:none;font-weight:700;background:#202d3e;border:1px solid #40536b;border-radius:8px;color:#e8edf5;padding:8px 12px;line-height:1.35;text-wrap:balance;overflow-wrap:normal}
.admin-nav a[aria-current=page]{background:#9bc4eb;color:#142032;border-color:#9bc4eb}
.admin-nav a:hover,.admin-utility a:hover{border-color:#9bc4eb}
.admin-return{display:flex;justify-content:flex-start;margin:0 0 2px}.admin-return a{display:inline-flex;align-items:center;min-height:34px;padding:6px 11px;border:1px solid #5e8bb7;background:#294c70;color:#e4f2ff;border-radius:8px;text-decoration:none;font-size:13px;font-weight:700}.admin-utility{display:flex;flex-wrap:wrap;gap:7px;justify-content:flex-end}
.admin-utility a{min-height:34px;font-size:13px;font-weight:600;padding:6px 11px;background:transparent;color:#a7bacb}
.admin-note{background:#222a36;border:1px solid #36495f;border-radius:9px;padding:10px 14px;margin:0 0 14px;color:#b7c7da}
.admin-note.private-note{border-color:#80663c;background:#2a2724;color:#f6d6a2}
.admin-note p{margin:4px 0;line-height:1.55;font-size:14px;text-wrap:pretty}
.admin-note strong{color:#f3c775}
.admin-banner{background:#1c3c37;border:1px solid #355e51;padding:10px 14px;border-radius:8px;margin:10px 0;color:#b8f3d2}
.admin-status{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.status-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;border:1px solid #5c6370;font-weight:700;white-space:nowrap;color:#e8edf5;background:#253346}
.status-pill.open{background:#1c4136;color:#b8f3d2;border-color:#39725c}
.status-pill.paused{background:#4a3a26;color:#ffd68b;border-color:#987441}
.admin-form-help{max-width:760px;color:#adc0d2;margin:6px 0 12px}
form label{min-width:0}
form input:not([type=checkbox]):not([type=hidden]),form select{max-width:100%;min-width:0}
@media(max-width:800px){.admin-nav{grid-template-columns:repeat(6,minmax(0,1fr))}.admin-nav a{grid-column:span 2}.admin-nav a:nth-last-child(-n+2){grid-column:span 3}.admin-utility{justify-content:flex-start}}
@media(max-width:460px){.admin-nav{grid-template-columns:repeat(2,minmax(0,1fr))}.admin-nav a,.admin-nav a:nth-last-child(-n+2){grid-column:span 1}.admin-nav a:last-child{grid-column:1/-1}.admin-nav a{padding:8px 6px;font-size:14px}.admin-utility a{padding:5px 8px;font-size:12px;min-height:32px}.admin-note{padding:9px 11px}form input:not([type=checkbox]):not([type=hidden]){width:100%}.admin-head{margin-bottom:12px}}
`;
export function adminHeader(title,active,{refresh=active}={}){
 return `<header class="admin-head"><nav class="admin-return" aria-label="返回"><a href="/">← 返回券商大廳</a></nav><h1>${esc(title)}</h1><nav class="admin-nav" aria-label="券商主要功能">${links.map(([url,label])=>`<a href="${url}"${active===url?' aria-current="page"':""}>${label}</a>`).join("")}</nav><nav class="admin-utility" aria-label="管理工具"><a href="${HEALTH_URL}" target="_blank" rel="noopener noreferrer">系統健康 ↗</a><a href="${REVIEW_URL}" target="_blank" rel="noopener noreferrer">略過審核 ↗</a><a href="/overlay">OBS 畫面</a><a href="${esc(refresh)}">重新整理</a></nav></header>`;
}
export const adminNotice=text=>text?`<p class="admin-banner" role="status">${esc(text)}</p>`:"";

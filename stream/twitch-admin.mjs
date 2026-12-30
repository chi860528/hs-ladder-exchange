import {freshQuote,price} from "./ledger.mjs";
const nfmt=n=>Number(n).toLocaleString("zh-TW");
const money=n=>Number.isFinite(n)?n.toFixed(2):"—";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const units=e=>Number.isSafeInteger(e.units)&&e.units>0?e.units:1;
const date=t=>Number.isFinite(t)?new Date(t).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false}):"—";
const labels={granted:"已認列",pending:"待完成",awaiting_quote:"等待有效行情",canceled:"取消（不計股）"};
export async function accountNames(ledger,helix){
 const ids=[...new Set(Object.values(ledger.events).map(e=>e.uid).filter(id=>typeof id==="string"&&/^\d+$/.test(id)))],names=new Map();
 // Only public Twitch names are retained in the ephemeral render. No avatar, bio, email or token stored.
 let unavailable=0;
 for(let i=0;i<ids.length;i+=100){const batch=ids.slice(i,i+100);const allowed=new Set(batch);try{const response=await helix("/users?"+new URLSearchParams(batch.map(id=>["id",id])));for(const u of response.data||[]){if(allowed.has(u.id)&&typeof u.login==="string")names.set(u.id,{login:u.login,display:typeof u.display_name==="string"?u.display_name:u.login})}}catch{unavailable+=batch.length}}
 return {names,unavailable};
}
export function adminRows(ledger,q){
 const accounts=new Map();for(const e of Object.values(ledger.events)){
  let a=accounts.get(e.uid);if(!a){a={uid:e.uid,alias:e.alias,shares:0,pendingShares:0,completed:0,positions:new Map(),history:[]};accounts.set(e.uid,a)}
  const count=units(e);a.history.push({...e,units:count});
  if(["pending","awaiting_quote"].includes(e.state))a.pendingShares+=count;
  if(e.state!=="granted"||!e.reference)continue;
  a.shares+=count;a.completed++;
  const season=e.reference.season;let p=a.positions.get(season);if(!p){p={season,shares:0,total:0};a.positions.set(season,p)}p.shares+=count;p.total+=e.reference.price*count;
 }
 return [...accounts.values()].map(a=>({...a,positions:[...a.positions.values()].map(p=>({...p,avg:p.total/p.shares,pct:freshQuote(q)&&q.season===p.season?(price(q.rank)/(p.total/p.shares)-1)*100:null})),history:a.history.sort((a,b)=>b.seenAt-a.seenAt)})).sort((a,b)=>b.shares-a.shares||String(a.alias).localeCompare(String(b.alias)));
}
export function renderAdmin(ledger,q,{names=new Map(),unavailable=0}={}){
 const rows=adminRows(ledger,q);const granted=rows.reduce((n,a)=>n+a.shares,0);
 return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>皓賢｜主播股東名冊</title><style>:root{color-scheme:dark}body{background:#101722;color:#e8edf5;font:15px/1.6 system-ui;max-width:1160px;margin:36px auto;padding:20px}a{color:#efc56c}h1{margin-bottom:5px}p{color:#acbfd0}input{width:min(460px,95%);padding:10px;background:#202d3e;border:1px solid #34475b;border-radius:8px;color:white;font:inherit}details{border:1px solid #304356;background:#152334;border-radius:9px;padding:14px;margin:10px 0}summary{cursor:pointer;display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;gap:12px}span.muted{color:#9db0c0}b{color:#efc56c;font-size:20px}table{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:8px;border-top:1px solid #304356;text-align:left}.private{color:#f7b675}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.card{border:1px solid #304356;padding:12px;border-radius:9px}.scroll{overflow:auto}@media(max-width:700px){summary{grid-template-columns:1fr 1fr}.grid{grid-template-columns:1fr}}</style><h1>皓賢｜主播股東名冊</h1><p class="private">僅限西陵珩本機私人管理使用。此頁不可分享或放進 OBS；直播 overlay 仍匿名。僅讀取 Twitch 公開帳號名稱與本機兌換紀錄。</p><p><a href="/">返回授權設定</a> · <a href="/overlay">匿名 OBS 畫面</a> · <a href="/admin">重新整理名冊</a></p><div class="grid"><div class="card">已認列股東<br><b>${nfmt(rows.filter(a=>a.shares>0).length)}</b> 位</div><div class="card">已認列股數<br><b>${nfmt(granted)}</b> 股</div><div class="card">待確認股數<br><b>${nfmt(rows.reduce((n,a)=>n+a.pendingShares,0))}</b> 股</div></div><p>搜尋 Twitch 帳號、顯示名稱，或匿名代號：</p><input id="search" placeholder="搜尋股東…"><p>${unavailable?"部分帳號名稱查詢失敗，保留原匿名代號及紀錄。":"帳號名稱由 Twitch 按已保存的使用者 ID 查詢；即使改名也不影響持股。"} 點開股東列查看逐筆記錄。時間為本機收到事件時間。</p><div id="rows">${rows.map(a=>{const u=names.get(a.uid),name=u?"@"+u.login:"帳號名稱暫未取得";return `<details data-search="${esc([a.alias,u?.login,u?.display].filter(Boolean).join(" ").toLowerCase())}"><summary><span><strong>${esc(name)}</strong><br><span class="muted">${esc(a.alias)}${u&&u.display!==u.login?" · "+esc(u.display):""}</span></span><span>已認列 <b>${nfmt(a.shares)}</b> 股</span><span>待確認 ${nfmt(a.pendingShares)} 股</span><span>${nfmt(a.completed)} 筆已完成</span></summary><h3>賽季持股</h3><div class="scroll"><table><thead><tr><th>賽季</th><th>股數</th><th>平均參考值</th><th>觀測漲跌</th></tr></thead><tbody>${a.positions.map(p=>`<tr><td>${esc(p.season)}</td><td>${nfmt(p.shares)}</td><td>${money(p.avg)}</td><td>${p.pct===null?"—":money(p.pct)+"%"}</td></tr>`).join("")||"<tr><td colspan=4>尚無已認列持股</td></tr>"}</tbody></table></div><h3>逐筆兌換</h3><div class="scroll"><table><thead><tr><th>收到時間（台北）</th><th>股數</th><th>狀態</th><th>參考賽季</th><th>參考值</th></tr></thead><tbody>${a.history.map(e=>`<tr><td>${date(e.seenAt)}</td><td>${nfmt(e.units)}</td><td>${esc(labels[e.state]||"未確認")}</td><td>${esc(e.reference?.season??"—")}</td><td>${money(e.reference?.price)}</td></tr>`).join("")}</tbody></table></div></details>`}).join("")||"<p>目前還沒有兌換紀錄。</p>"}</div><script>document.querySelector("#search").addEventListener("input",e=>{for(const d of document.querySelectorAll("#rows details"))d.hidden=!d.dataset.search.includes(e.target.value.toLowerCase().trim())})</script></html>`;
}

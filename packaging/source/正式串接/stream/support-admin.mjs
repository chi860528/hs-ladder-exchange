import {adminCss,adminHeader,adminNotice} from "./admin-ui.mjs";
import {PRODUCT_SUPPORT_TITLES,supportRewardDiagnostics,productSupportRewards,supportSummary,pendingSupportPreviews,findSupportReward,matchProductSupport} from "./support-ledger.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const when=t=>Number.isFinite(t)?new Date(t).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false}):"未記錄";
const productNames={NAGI:"皓賢股",NAGIL:"皓賢正2",NAGIR:"皓賢反1",JS5:"賊克股",SHAXY:"薛喜股",TW10:"台灣Top10"};
export function renderSupportAdmin({key,rewards,ledger,gapLog,connection,audit=null,syncText="",monitoring=false,monitoringIds=[],unsafe=false,notice="",marketReady=true,legacyClear=true}){
 const summary=supportSummary(ledger),diagnostics=supportRewardDiagnostics(rewards),reviewed=new Map(gapLog.reviews.map(r=>[r.id,r]));
 let options={};try{options=productSupportRewards(rewards)}catch{}
 const matched=Object.keys(options).length,active=!!ledger?.listening&&!unsafe;
 const legacy=ledger?.version===1;
 const allowed=ledger?.version===2?matchProductSupport(ledger,options).matched:legacy?{}:options;
 const linked=legacy?!!findSupportReward(rewards,ledger.rewardId):Object.keys(allowed).length>0;
 const monitoringNow=active&&monitoring;
 const monitored=Object.keys(allowed).filter(k=>monitoringNow&&monitoringIds.includes(allowed[k]));
 const mismatched=Object.keys(ledger?.rewardMap??{}).filter(k=>!allowed[k]);
 const reserved=Object.keys(options).filter(k=>!legacy&&!allowed[k]&&!mismatched.includes(k));
 const warnings=[
  ...(mismatched.length?[mismatched.join("、")+" 原獎勵 ID 已變更或無法取得，保留原票，不綁定替代項目。"]:[]),
  ...(reserved.length?[reserved.join("、")+" 的獎勵 ID 已屬於其他商品，未啟用。"]:[]),
  ...(legacy?["舊版單一文字獎勵僅使用原 ID。六檔專屬獎勵尚未啟用。"]:[]),
  ...(!legacy&&active&&Object.keys(allowed).some(k=>!monitoringIds.includes(allowed[k]))?["部分獎勵未監聽，請核對原 ID 並重新授權。"]:[])
 ];
 const blockers=unsafe?["稽核資料異常，先核對資料"]:active?[]:[
  ...(!linked?[legacy?"未找到原版文字應援獎勵，保留原紀錄。":"沒有符合設定且可安全綁定的 Twitch 獎勵"]:[]),
  ...(!ledger&&!legacyClear?["待審認股尚未核對"]:[])
 ];
 const ready=!blockers.length;
 const state=unsafe?"暫停 · 資料待核對":!active?(ledger?"已暫停":ready?"可啟用":"等待啟用條件"):
   legacy?(monitoringNow&&linked?"舊版監聽中":"舊版未監聽"):"監聽 "+monitored.length+" / 6";
 const control=unsafe?"":`<form class="control" method="post" action="/admin/support/control"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="action" value="${active?"pause":ledger?"resume":"enable"}"><label><input type="checkbox" name="confirmed" value="yes" required ${!ready?"disabled":""}>${active?"確認暫停應援":"確認待審已核對、純人氣應援"}</label><button class="primary" ${!ready?"disabled":""}>${active?"暫停應援":ledger?"恢復監聽":"啟用應援"}</button></form>`;
 const pending=pendingSupportPreviews(ledger);
 const history=Object.fromEntries(Object.keys(productNames).map(k=>[k,{counted:0,repeat:0,outside:0,invalid:0,pending:0,canceled:0,last:null}]));
 for(const e of Object.values(ledger?.events??{})){
  if(!Object.hasOwn(history,e.symbol))continue;
  const h=history[e.symbol];h[e.state]++;
  if(!h.last||e.receivedAt>h.last.receivedAt)h.last=e;
 }
 for(const e of Object.values(ledger?.previews??{})){
  if(!Object.hasOwn(history,e.symbol)||e.status==="fulfilled")continue;
  const h=history[e.symbol];h[e.status]++;
  if(!h.last||e.receivedAt>h.last.receivedAt)h.last=e;
 }
 const checks=Object.entries(history).map(([k,h])=>{
  const flag=key=>audit?.[key]?.includes(k)?"已確認":"待核對";
  const status={counted:"計票",repeat:"冷卻",outside:"時限外",invalid:"無效",pending:"待審",canceled:"取消"};
  return `<tr><th scope="row">${k}</th><td>${flag("paired")}</td><td>${flag("redeemable")}</td><td>${flag("add")}</td><td>${flag("update")}</td><td>${audit?.connectedAt?audit.counted[k]:"—"}</td><td>${h.counted}</td><td>${h.repeat}</td><td>${h.outside+h.invalid}</td><td>${h.pending}</td><td>${h.canceled}</td><td>${h.last?when(h.last.receivedAt)+" · "+status[h.last.state??h.last.status]:"尚無事件"}</td></tr>`;
 }).join("");
 const rewardCards=Object.entries(PRODUCT_SUPPORT_TITLES).map(([symbol,title])=>{
  const running=monitored.includes(symbol);
  const reward=rewards.find(r=>r.id===options[symbol]);
  const queue=reward?.should_redemptions_skip_request_queue===false?"需在 Twitch 標記完成":"";
  const pendingCount=history[symbol].pending;
  const warn=pendingCount>0||!running||/異動|暫停|庫存/.test(diagnostics[symbol]);
  return `<article class="reward-card"><div class="reward-name"><b>${productNames[symbol]}</b><small>${symbol}</small></div><div class="reward-title">${esc(title)}</div><ul class="reward-diagnosis ${warn?"warn":"ok"}">${[...String(diagnostics[symbol]).split("；"),running?"監聽中":"未監聽",queue,pendingCount?"待審 "+pendingCount+" 筆，尚未計票":""].filter(Boolean).map(x=>`<li>${esc(x)}</li>`).join("")}</ul></article>`}).join("");
 return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>個股應援｜券商工作台</title><style>
 ${adminCss}
 .support-panel{border:1px solid #34475b;background:#213345;border-radius:12px;padding:clamp(16px,2.4vw,24px);margin:18px 0}
 .support-panel h2{margin:0}.support-panel p{margin:8px 0}.muted{color:#a7bacb}.ok{color:#83dcb0}.warn{color:#f0c56d}
 .support-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}
 .support-head p{margin:0;font-size:14px}.reward-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}
 .reward-card{min-width:0;background:#293d53;border:1px solid #3a5068;border-radius:10px;padding:14px 16px;display:grid;gap:7px}
 .reward-name{display:flex;align-items:baseline;flex-wrap:wrap;gap:8px}.reward-name b{font-size:17px}.reward-name small,.reward-title{color:#b0bed0;font-size:13px}
 .reward-diagnosis{margin:0;padding:0;list-style:none;font-weight:700}.reward-diagnosis li{line-height:1.45;overflow-wrap:anywhere}
 .control-box{margin-top:18px;padding-top:16px;border-top:1px solid #35475a;display:grid;gap:10px}
 .control-box p{margin:0}.blockers{margin:0;padding-left:1.25em;color:#f3c775}.blockers li{margin:3px 0}
 .control{display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin:0}.control label{display:flex;align-items:center;gap:8px}
 input,button{font:inherit;padding:9px 13px;border-radius:8px}button{cursor:pointer;color:#e8edf5;background:#253d55;border:1px solid #56738d}
 button.primary{background:#9bc4eb;color:#17202c;border:0;font-weight:700;min-height:42px}button:disabled{opacity:.55;cursor:not-allowed}
 .support-table{overflow:auto;margin-top:12px}table{width:100%;min-width:620px;border-collapse:collapse}td,th{padding:9px 10px;text-align:right;border-bottom:1px solid #34475b;white-space:nowrap}th:first-child,td:first-child{text-align:left}
 .support-meta{display:flex;gap:18px;flex-wrap:wrap;color:#a7bacb;font-size:13px;margin-top:12px}.support-meta span{display:block}
 .support-fold{margin:14px 0;border:1px solid #34475b;border-radius:10px;background:#213345;padding:14px 18px}.support-fold summary{font-weight:700;cursor:pointer;color:#d3deeb}
 .rule-list{display:grid;gap:12px;margin:14px 0 0}.rule-list div{display:grid;gap:4px}.rule-list b{color:#a9c9ef}.rule-list p{margin:0;line-height:1.5}
 .review-item,.pending-item{margin:12px 0;padding:12px;border:1px solid #35475a;border-radius:8px}.review-item p,.pending-item p{margin:5px 0}.review-form{display:grid;gap:8px;margin-top:12px}.review-form label{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.review-form button{justify-self:start}
 @media(max-width:680px){.reward-grid{grid-template-columns:1fr;gap:9px}.reward-card{padding:12px;gap:5px}.support-head{align-items:flex-start}.support-panel{margin:12px 0}.control{align-items:stretch;gap:10px}.control label,.control button{width:100%}.reward-name b{font-size:16px}.support-meta{gap:8px}.support-meta span{width:100%}}
 </style>${adminHeader("個股應援｜券商工作台","/admin/support")}${adminNotice(notice)}
 <section class="support-panel" aria-label="應援設定">
  <div class="support-head"><div class="admin-status"><h2>應援監聽</h2><span class="status-pill ${monitoringNow&&!warnings.length?"open":"paused"}">${state}</span></div><p class="muted">已辨識 ${matched} / 6 項獎勵</p></div>
  <p class="muted">${esc(connection)}</p>
  ${warnings.length?`<ul class="blockers">${warnings.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}
  <div class="reward-grid">${rewardCards}</div>
  <div class="control-box">
   ${blockers.length?`<ul class="blockers">${blockers.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}
   ${control}
   <p class="muted">本機監聽與 Twitch 開放兌換分開管理。請先確認點數與每檔監聽狀態，再於 Twitch 解除暫停。</p>
   <p class="muted">待上市時可紀錄應援；不虛構天梯報價或成交。</p>
  </div>
 </section>
 <section class="support-panel" aria-label="應援同步核對">
  <div class="support-head"><h2>六檔應援核對</h2><a href="/admin/support">重新核對</a></div>
  <p>${esc(syncText)}</p>
  <p class="muted">Twitch 獎勵核對 ${when(audit?.checkedAt)} · 本次連線 ${when(audit?.connectedAt)} · 最近訊號 ${when(audit?.signalAt)}</p>
  <div class="support-table"><table><thead><tr><th>商品</th><th>獎勵配對</th><th>可兌換</th><th>EventSub 新增</th><th>EventSub 更新</th><th>本次計票</th><th>歷來計票</th><th>冷卻</th><th>時限外或無效</th><th>待審</th><th>取消</th><th>最近事件（台北）</th></tr></thead><tbody>${checks}</tbody></table></div>
  <p class="muted">配對須符合頻道、商品名稱與原獎勵 ID。可兌換欄另核對 1,500 點、啟用、庫存與暫停設定。每檔都需確認新增及更新兩項訂閱。</p>
  <p class="muted">請等每檔各有一筆真實兌換完成計票，再核對雲端讀回時間。本次計票從目前連線開始，重新連線後重新統計。歷來紀錄保留，當期有效票數另列於下方。每 20 秒同步一次，請按「重新核對」查看最新結果。</p>
 </section>
 <section class="support-panel" aria-label="即時人氣"><div class="support-head"><h2>人氣統計</h2><p class="muted">本週重置：${when(summary.nextReset)}</p></div>
  <div class="support-table"><table><thead><tr><th>商品</th><th>看好</th><th>看淡</th><th>應援帳號</th><th>人氣壓力</th><th>預估應援調整</th></tr></thead><tbody>
  ${Object.entries(summary.symbols).map(([s,x])=>`<tr><td>${s}</td><td>${x.up}</td><td>${x.down}</td><td>${x.accounts}</td><td>${(x.pressure*100).toFixed(2)}%</td><td>${x.adjustment>0?"+":""}${(x.adjustment*100).toFixed(2)}%</td></tr>`).join("")}
  </tbody></table></div><div class="support-meta"><span>履行紀錄：${Object.keys(ledger?.events??{}).length} 筆</span><span>六檔分別計算，實際調整以正式站下一筆有效報價為準。</span></div>
  <p class="muted">正2、反1皆在各自的追蹤價上套用應援比例。兩人各一張滿權重看好票可讓該商品加價 1%，正2不再翻倍，反1同樣上漲。</p>
 </section>
 <section class="support-panel" aria-label="應援待審"><div class="support-head"><h2>待審應援</h2><p class="muted">${pending.length} 筆</p></div>
  ${pending.length?'<p class="warn">待審尚未計票。請保持監聽，到 Twitch 獎勵佇列逐筆核對商品與時間。僅在資格符合時標記完成，再回此頁按「重新核對」。觀眾不需要再次兌換。</p>':""}
  ${pending.map(x=>`<article class="pending-item"><b>${esc(x.symbol??"格式錯誤")} · ${esc(x.status)}</b><p>${esc(x.direction??"—")} · ${when(x.sourceAt)}</p>${x.nextEligibleAt?`<p>下次可應援：${when(x.nextEligibleAt)}</p>`:""}<small>兌換 ID：${esc(x.id.slice(2))}</small></article>`).join("")||'<p class="muted">目前沒有待審應援。</p>'}
 </section>
 <details class="support-fold"><summary>應援與點數規則</summary><div class="rule-list">
  <div><b>獎勵設定</b><p>一檔商品一獎勵。</p><p>關閉文字輸入。保留原佇列設定，只有已完成的兌換才計入；手動待審較適合避免重覆扣點。</p></div>
  <div><b>限票與衰減</b><p>每人每檔每24小時一票；24小時內自然衰減。</p><p>台北週一00:00重置，冷卻獨立計算。</p></div>
  <div><b>價格影響</b><p>各檔應援調整上限為 ±2%，不改變天梯排名。</p><p>調整幅度等於 2% 乘以加權票差，再除以（2 ＋ 加權總票數）。待上市時僅統計人氣。</p></div>
  <div><b>點數</b><p>不發股份、不發交易所符文石。</p><p>重覆或無效待審可由主播於 Twitch 取消；已自動完成者不會自動退點。</p></div>
 </div></details>
 <details class="support-fold"><summary>連線狀態與斷線稽核 · ${gapLog.gaps.length} 筆</summary><p>監聽設定：${monitoring?"已配置":"尚未配置"}</p><p>${esc(connection)}</p><p>最後檢查：${when(gapLog.lastCheckpointAt)}</p>
 <p class="muted">斷線可能漏接；請核對 Twitch 官方清單。本程式不自動完成、取消或補發。</p>
 ${[...gapLog.gaps].reverse().map(g=>`<article class="review-item"><b>${esc(g.reason)}</b><p>最近檢查 ${when(g.since)} · 發現中斷 ${when(g.at)} · 恢復監聽 ${g.resumedAt===null?"尚未恢復":when(g.resumedAt)}</p>${reviewed.has(g.id)?`<p>已人工檢視：${when(reviewed.get(g.id).at)}<br>${esc(reviewed.get(g.id).note)}</p>`:g.resumedAt===null?"<p>恢復完整監聽後再核對此區間。</p>":`<form class="review-form" method="post" action="/admin/support/review"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="id" value="${esc(g.id)}"><label>核對備註<input name="note" maxlength="180" required></label><label><input type="checkbox" name="confirmed" value="yes" required>確認記錄人工檢視</label><button>儲存核對註記</button></form>`}</article>`).join("")||"<p>尚無稽核紀錄。</p>"}</details></html>`;
}

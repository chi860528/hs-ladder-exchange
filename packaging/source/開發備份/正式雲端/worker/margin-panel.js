// Optional modular paper margin panel; uses only the existing authenticated paper session.
let marginState=null,marginPreviewData=null,marginOrderId=null,marginBusy=false,marginEpoch=0,marginLoading=false;
const marginLabels={finance_buy:'融資買進',finance_sell:'融資賣出／還款',margin_short:'融券賣出',margin_cover:'融券回補',borrow:'借券',borrow_sell:'借券賣出',borrow_return:'未賣借券歸還',borrow_cover:'借券買回並歸還',credit_topup:'信用交易補繳',sbl_topup:'借券補繳'};
const marginKinds={financed:'融資持股',marginShort:'融券空單',borrowed:'借券未賣',borrowShort:'借券已賣'};
const marginOpening=['finance_buy','margin_short','borrow','borrow_sell'];
const marginPolicyField={finance_buy:'financing',margin_short:'margin_short',borrow:'borrow',borrow_sell:'borrow'};
const marginQuantityKind={finance_sell:'financed',margin_cover:'marginShort',borrow_sell:'borrowed',borrow_return:'borrowed',borrow_cover:'borrowShort'};
const marginTopup=a=>a==='credit_topup'||a==='sbl_topup';
const marginTell=s=>$('marginStatus').textContent=s;
const marginMoney=n=>paperNum(n);
const marginReset=()=>{marginPreviewData=null;marginOrderId=null;$('marginPreviewBox').hidden=true;$('marginPreviewLines').replaceChildren()};
function marginClear(){marginEpoch++;marginState=null;marginBusy=false;marginLoading=false;marginReset();$('marginPanel').hidden=true;$('marginRiskCards').replaceChildren();$('marginLots').replaceChildren();$('marginOrders').replaceChildren();$('marginIndicator').textContent='—'}
function marginControls(){
 const symbol=$('marginProduct').value,action=$('marginAction').value,p=marginState?.policy?.[symbol],risk=marginState?.risk,opening=marginOpening.includes(action),topup=marginTopup(action),type=marginQuantityKind[action],quantity=Number($('marginQty').value);
 $('marginQtyLabel').textContent=topup?'補繳數量（整數交易所符文石）':'整數股數';
 const a=marginState?.approval,f=action==='finance_buy'?'financing_cents':action==='margin_short'?'short_cents':'borrow_cents',personal=a?.status==='approved'&&a[f]>0,allowed=opening?!!p?.[marginPolicyField[action]]&&personal:true,held=type?(marginState?.lots||[]).filter(l=>l.kind===type&&l.symbol===symbol).reduce((n,l)=>n+l.quantity,0):null;
 const group=action==='credit_topup'?'credit':'sbl';
 $('marginEligibility').textContent=opening?(allowed?'商品及個人信用戶均已核准；額度仍以伺服器查核為準。':!personal?'個人尚未核准對應額度，請先免費申請或聯絡券商。':'券商尚未開啟本商品此類信用交易。'):held!==null?'可用部位 '+integer(held)+' 股（不含現股帳戶）。':topup?'從可用交易所符文石鎖入對應擔保；全部對應部位結清後釋回。':'減少既有部位可在有效行情下預覽。';
 const disabled=marginBusy||marginLoading||!marginState?.activated||!paperState?.open;
 $('marginPreviewBtn').disabled=disabled||!Number.isSafeInteger(quantity)||quantity<1||quantity>100000||!allowed||(opening&&risk?.blocked===true)||(type&&held<quantity)||(topup&&!risk?.[group]?.has);
 $('marginConfirm').disabled=disabled||!marginPreviewData;$('marginCancel').disabled=marginBusy;$('marginRefresh').disabled=marginBusy||marginLoading;
 for(const id of ['marginProduct','marginAction','marginQty'])$(id).disabled=marginBusy;
}
function marginRender(s){
 marginState=s;$('marginPanel').hidden=!s?.activated;if(!s?.activated)return;
 const approval=s.approval||{status:'none',revision:0},usage=s.approvalUsage||{},names={none:'尚未申請',pending:'申請待券商核准',approved:'已核准',denied:'未核准',suspended:'已停用'};
 $('personalCreditStatus').textContent=(names[approval.status]||'待核對')+' ｜ 信用戶核對碼 '+(s.accountCode||'—')+(approval.reason?' ｜ '+approval.reason:'');
 const limits=$('personalCreditLimits');limits.replaceChildren();for(const [k,label] of [['financing_cents','融資本金額度'],['short_cents','融券額度'],['borrow_cents','借券額度']]){const d=node('div','','card');d.append(node('div',label,'muted'),node('div',marginMoney(approval[k]||0),'number'),node('div','已用 '+marginMoney(usage[k]||0),'muted'));limits.append(d)}
 $('personalCreditRequest').disabled=['pending','approved'].includes(approval.status);
 const risk=s.risk||{},blocked=risk.blocked===true,flag=$('marginIndicator');
 const unknown=risk.credit?.unknown||risk.sbl?.unknown;
 const anyOpen=Object.values(s.policy||{}).some(p=>p.financing||p.margin_short||p.borrow);
 flag.textContent=risk.expired?'參考到期・待處理':unknown?'行情待估・暫停開倉':risk.credit?.below||risk.sbl?.below?'追繳・暫停開倉':anyOpen?'資格依商品審核':'信用交易預設關閉';flag.classList.toggle('margin-warn',blocked);
 if(blocked)$('marginPanel').open=true;
 const cards=$('marginRiskCards');cards.replaceChildren();
 for(const [name,group] of [['整戶信用（130%）','credit'],['借券（120%）','sbl']]){
  const r=risk[group]||{},card=node('div','','card');
  const val=!r.has?'無部位':r.unknown?'待估':r.ratioPct===null?'無負債':num(r.ratioPct)+'%';
  const detail=!r.has?'尚無模擬部位':r.unknown?'無有效市價；不得假設維持率':r.below?'低於門檻；暫停開倉':'維持率合格';
  card.append(node('div',name,'muted'),node('div',val,'number '+(r.below?'margin-warn':'')),node('div',detail,'muted'));
  if(r.noticeAt)card.append(node('div',(r.recorded?'已記錄':'待記錄')+'追繳 '+fmtTime(r.noticeAt)+' ｜ 參考期限 '+fmtTime(r.dueAt)+(r.overdue?'（逾期）':''),'muted'));
  cards.append(card)
 }
 const c=node('div','','card');c.append(node('div','信用淨資產（已扣負債）','muted'),node('div',s.marginEquityCents===null?'待估':marginMoney(s.marginEquityCents),'number'),node('div','未償利息 '+marginMoney(risk.interestCents)+' ／額外信用擔保 '+marginMoney(s.creditExtraCents)+' ／借券擔保 '+marginMoney(s.sblExtraCents),'muted'));cards.append(c);
 const lots=$('marginLots');lots.replaceChildren();
 for(const l of s.lots||[]){const row=node('tr','');for(const v of [paperNames[l.symbol],marginKinds[l.kind],integer(l.quantity),l.quantity?marginMoney(l.basis/l.quantity):'—',marginMoney(l.loan),marginMoney(l.collateral),['marginShort','borrowShort'].includes(l.kind)?marginMoney(l.basis):'—',marginMoney(l.interest),l.pnlCents===null?'待估':paperSigned(l.pnlCents),fmtTime(l.maturityAt)+(l.matured?'・逾期':'')])row.append(node('td',v));lots.append(row)}
 const orders=$('marginOrders');orders.replaceChildren();for(const o of s.orders||[]){const row=node('tr',''),d=o.detail||{};for(const v of [fmtTime(o.executed_at),paperNames[o.symbol],marginLabels[o.action],integer(o.quantity)+(marginTopup(o.action)?' 符文石':' 股'),o.price_cents===null?'—':marginMoney(o.price_cents),paperSigned(d.cashChangeCents),marginMoney(d.interestCents),paperSigned(d.realizedDeltaCents)])row.append(node('td',v));orders.append(row)}
 marginTell(blocked?'信用風險待處理：可補繳或以有效行情減倉，禁止增加風險。不會自動強制成交。':'可用交易所符文石 '+marginMoney(s.balanceCents)+'；操作前必須重新確認有效模擬參考價。');marginControls();
}
async function marginLoad(){
 if(!paperSession||!paperState?.activated){marginClear();return}
 const ep=++marginEpoch;marginLoading=true;marginReset();marginControls();
 try{
  let s=await paperFetch('/api/paper/margin/account');if(ep!==marginEpoch)return;
  const groups=[s.risk?.credit,s.risk?.sbl],need=groups.some(r=>r&&!r.unknown&&((r.below&&!r.recorded)||(!r.below&&r.recorded)));
  if(need){s=await paperFetch('/api/paper/margin/risk-check',{});if(ep!==marginEpoch)return;paperClearPreview();const a=await paperFetch('/api/paper/account');if(ep!==marginEpoch)return;marginOriginalPaperRender(a)}
  if(ep===marginEpoch)marginRender(s)
 }catch(e){if(ep===marginEpoch){$('marginPanel').hidden=false;marginTell(e.message);if(e.status===401)clearPaperSession()}}finally{if(ep===marginEpoch){marginLoading=false;marginControls()}}
}
async function marginWork(fn){if(marginBusy||marginLoading||paperBusy)return;const ep=marginEpoch;marginBusy=true;marginControls();try{await fn(ep)}catch(e){if(ep===marginEpoch){marginTell(e.message);if(e.status===401)clearPaperSession();else if(e.status===409)marginReset()}}finally{if(ep===marginEpoch){marginBusy=false;marginControls()}}}
$('marginRefresh').onclick=()=>marginLoad();
$('personalCreditRequest').onclick=()=>marginWork(async ep=>{const a=marginState?.approval;if(!a||!confirm('免費申請模擬信用戶，等待券商審核？'))return;await paperFetch('/api/paper/margin/approval',{revision:a.revision,confirmed:true});if(ep===marginEpoch){marginRender(await paperFetch('/api/paper/margin/account'));marginTell('已提出免費信用戶申請，等待券商核准。')}});
for(const id of ['marginProduct','marginAction','marginQty'])$(id).addEventListener('input',()=>{marginReset();marginControls()});
$('marginCancel').onclick=()=>{marginReset();marginTell('已取消信用試算（不成交）');marginControls()};
$('marginPreviewBtn').onclick=()=>marginWork(async ep=>{
 marginReset();const action=$('marginAction').value,symbol=$('marginProduct').value,quantity=Number($('marginQty').value);
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>100000)throw Error('請輸入有效整數量');
 const x=await paperFetch('/api/paper/margin/preview',{action,symbol,quantity});if(ep!==marginEpoch)return;
 marginPreviewData=x;marginOrderId=crypto.randomUUID();const lines=$('marginPreviewLines');lines.replaceChildren();
 for(const t of [paperNames[symbol]+' ｜ '+marginLabels[action]+' ｜ '+integer(quantity)+(marginTopup(action)?' 交易所符文石':' 股'),x.quoteAt===null?'此為補繳／歸還，不採價格成交':'模擬參考價 '+marginMoney(x.priceCents)+' ・觀測 '+fmtTime(x.quoteAt),'參考金額 '+marginMoney(x.amountCents)+' ｜ 款項變動 '+paperSigned(x.cashChangeCents),'本金 '+marginMoney(x.principalCents)+' ｜ 擔保金 '+marginMoney(x.collateralCents),'虛擬費用 '+marginMoney(x.feeCents)+' ｜ 結清利息 '+marginMoney(x.interestCents),'本次已實現 '+paperSigned(x.realizedDeltaCents)+' ｜ 剩餘可用 '+marginMoney(x.balanceCents),'有效期限 '+fmtTime(x.expiresAt)+'；非實際交易'])lines.append(node('p',t));
 $('marginPreviewBox').hidden=false;marginTell('請核對模擬委託。')
});
$('marginConfirm').onclick=()=>marginWork(async ep=>{
 const x=marginPreviewData;if(!x)return;
 const r=await paperFetch('/api/paper/margin/order',{action:x.action,symbol:x.symbol,quantity:x.quantity,priceCents:x.priceCents,quoteAt:x.quoteAt,revision:x.revision,policyRevision:x.policyRevision,approvalRevision:x.approvalRevision,planHash:x.planHash,expiresAt:x.expiresAt,confirmToken:x.confirmToken,orderId:marginOrderId});
 if(ep!==marginEpoch)return;marginReset();marginRender(r.account);paperClearPreview();
 // Update ordinary paper cash/equity after the shared revision transaction.
 const a=await paperFetch('/api/paper/account');if(ep===marginEpoch){marginOriginalPaperRender(a);marginTell(r.replayed?'該信用模擬委託已處理，沒有重複扣款。':'信用模擬操作已完成。')}
});
const marginOriginalPaperRender=paperRender,marginOriginalClearPaper=clearPaperSession;
paperRender=function(s){marginOriginalPaperRender(s);if(s?.activated){$('marginPanel').hidden=false;marginLoad()}else marginClear()};
clearPaperSession=function(){marginClear();marginOriginalClearPaper()};

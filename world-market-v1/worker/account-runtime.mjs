// Generated from the 15-migration trading Worker. No accounts, balances, credentials or environment are embedded.
const PAGE="<!doctype html><html lang=\"zh-Hant\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\"><meta name=\"description\" content=\"皓賢股與反1公開直播行情\"><title>皓賢股｜公開行情</title><style>\n:root{color-scheme:dark;--bg:#10151d;--panel:#19212d;--line:#334255;--gold:#efc56c;--up:#ff6d85;--down:#40d5a9;--muted:#a8b9ce;font:16px/1.5 system-ui,\"Noto Sans TC\",sans-serif}*{box-sizing:border-box}body{background:var(--bg);color:#edf4fd;margin:0}main{max-width:1450px;margin:auto;padding:24px}header{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-bottom:16px;border-bottom:1px solid var(--line)}h1{margin:0;font-size:clamp(24px,4vw,34px)}h2{margin:0;font-size:18px}.muted,small{color:var(--muted)}.badge{border:1px solid #755e31;border-radius:50px;padding:7px 12px;color:var(--gold);font-size:13px}.status{padding:12px 16px;margin:16px 0;border:1px solid var(--line);border-radius:9px;background:#141d28;display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;color:var(--gold)}.cards{display:grid;grid-template-columns:1fr 1fr;gap:14px}.card,.panel{background:var(--panel);border:1px solid var(--line);padding:20px;border-radius:10px}.card.active{border-color:var(--gold)}.row{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.price{font-size:clamp(36px,6vw,51px);font-weight:750;font-variant-numeric:tabular-nums;letter-spacing:-.03em}.up{color:var(--up)}.down{color:var(--down)}button{font:inherit;background:#243446;color:#dcecff;padding:8px 12px;border:1px solid #4c637e;border-radius:6px;cursor:pointer}button.active{background:#4d4127;color:#ffe5a0;border-color:#d1ab60}.panel{margin-top:16px}.tabs{display:flex;gap:6px;flex-wrap:wrap}.chart{width:100%;height:auto;min-height:230px;background:#111923;border-radius:8px;margin:12px 0}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin:12px 0}.metric{background:#121b27;border-radius:7px;padding:12px}.metric strong{display:block;font-size:20px}.regions{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.region{background:#121b27;padding:12px;border-radius:7px}.region strong{display:block;font-size:21px;color:#f1e1b9;margin:5px 0}footer{color:var(--muted);font-size:14px;margin-top:20px}@media(max-width:650px){main{padding:12px}.cards{grid-template-columns:1fr 1fr;gap:8px}.card,.panel{padding:12px}.regions{grid-template-columns:1fr}.row{align-items:flex-start}.card h2{font-size:15px}.tabs button{padding:6px 9px;font-size:13px}}\n/* Wide-screen brokerage terminal: chart left, data right, mobile stacks naturally. */\n[hidden]{display:none!important}.market-tabs{display:flex;gap:4px;padding:0 14px;border-bottom:1px solid #334255;background:#151c25}.market-tabs button{border:0;border-bottom:3px solid transparent;border-radius:0;padding:13px 25px;background:transparent;color:#9eafc3;font-weight:700;font-size:16px}.market-tabs button.active{border-color:#58b6e9;color:#ebf6ff;background:#1c2b39}.market-tabs button:hover{background:#203043}.quote-view{padding:12px 14px 16px}.quote-view .session-panel{margin:0!important;padding:0!important;border:0!important;background:transparent!important}.quote-view #sessionChart{width:100%;height:auto;min-height:280px;max-height:510px;display:block;margin:10px 0;background:#10151c;border:1px solid #293546;border-radius:6px}.quote-view #sessionDesc,.quote-view #sessionHover{font-size:13px;margin:6px 0;line-height:1.45}.market-stat-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px;background:#111923;border:1px solid #2a3b4e;border-radius:6px;padding:12px;margin-top:12px}.market-stat-grid small{display:block;color:#a6b6c9;font-size:12px;white-space:nowrap}.market-stat-grid strong{display:block;font-size:17px;font-variant-numeric:tabular-nums;margin-top:4px}.market-flow{margin-top:12px;border:1px solid #314155;border-radius:6px;padding:11px 14px;background:#151d27}.market-flow h3{font-size:15px;margin:0}.market-flow-label{display:flex;justify-content:space-between;gap:10px;margin:7px 0;font-size:14px}.market-flow-strip{display:flex;height:14px;overflow:hidden;border-radius:4px;background:#394657}.market-flow-strip.empty-flow{background:#303c49}.market-buy{background:#ef6478}.market-sell{background:#24bca7}.market-flow-strip>div{text-align:center;color:#10151c;font-size:10px;line-height:14px;font-weight:700;overflow:hidden;white-space:nowrap}.market-flow-strip.empty-flow>div{display:none}.market-tabs .active:focus-visible,button:focus-visible{outline:2px solid #8cccf2;outline-offset:2px}.layout{grid-template-columns:minmax(0,1fr) minmax(280px,320px)}@media(max-width:900px){.layout{grid-template-columns:1fr}.market-stat-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.quote-view #sessionChart{min-height:195px}.market-tabs button{padding:11px 20px}}@media(max-width:480px){.market-stat-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.quote-view{padding:9px}.market-flow-label{font-size:12px}.quote-view #sessionChart{min-height:165px}}\n.public-market-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(270px,310px);gap:12px}.public-market-layout .regions{grid-template-columns:1fr;margin-top:12px}.public-market-layout>.panel{min-width:0}.public-market-layout .quote-view .session-panel{margin:0!important}.public-market-layout .metrics{grid-template-columns:repeat(auto-fit,minmax(135px,1fr))}@media(max-width:900px){.public-market-layout{grid-template-columns:1fr}}.quote-view .tabs button.active{background:#152b39;border-color:#4dacc7;color:#8edff0}.quote-view .tabs{gap:6px}\n.history-range,.history-ma{display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap}.history-ma{font-size:13px}.history-ma label{white-space:nowrap}.history-ma b{font-weight:500}.history-note{font-size:13px;color:#a8b8cd;margin:6px 0 12px;line-height:1.55}.history-range button{min-width:52px} #chart{background:#14191f;border-radius:4px;width:100%;height:auto;display:block} @media(max-width:720px){.history-ma{gap:8px;font-size:12px}.history-range{gap:5px}}\n/* Large, same-site mobile navigation. Does not intercept system Back. */\n.mobile-site-nav{display:none}\n@media(max-width:720px){\n body{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}\n .mobile-site-nav{position:fixed;z-index:30;bottom:0;left:0;right:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));background:#111b26;border-top:1px solid #34465b;box-shadow:0 -5px 22px #05091288}\n .mobile-site-nav a{min-height:48px;display:flex;align-items:center;justify-content:center;border-radius:8px;color:#b9cbe0;text-decoration:none;font-size:15px;font-weight:700;text-align:center;border:1px solid #34465b;background:#1b2735}\n .mobile-site-nav a[aria-current=\"page\"]{color:#fff;background:#345474;border-color:#6e9fc7}\n .mobile-site-nav a:focus-visible{outline:2px solid #efc56c;outline-offset:2px}\n}\n.stock-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0}.stock-nav a{display:flex;justify-content:center;align-items:center;min-height:46px;padding:11px;text-decoration:none;color:#e3ecf7;background:#1a2837;border:1px solid #405368;border-radius:8px;font-weight:700;gap:8px}.stock-nav a[aria-current=page]{border-color:#73bff0;background:#294863}.stock-nav small{font-weight:500;color:#acbfd0}.single-stock .cards{display:none!important}@media(max-width:540px){.stock-nav{gap:6px}.stock-nav a{font-size:13px;flex-wrap:wrap;padding:6px;gap:2px}.stock-nav small{font-size:11px}}\n.support-panel{margin-top:14px;padding:14px;background:#14222f;border:1px solid #3a6272;border-radius:8px}.support-panel[hidden]{display:none!important}.support-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.support-head h3{margin:0;font-size:15px}.support-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0}.support-summary div{padding:9px 8px;background:#1a3040;border:1px solid #2e4c60;border-radius:6px}.support-summary span{display:block;font-size:12px;color:#bac8d9}.support-summary b{display:block;font-size:23px;margin-top:4px;font-variant-numeric:tabular-nums}.support-note{font-size:12px;color:#b2c4d0;margin:6px 0 0}@media(max-width:480px){.support-summary{gap:6px}.support-summary div{padding:7px 5px}.support-summary b{font-size:18px}}\n\n/* On phones keep the SVG coordinate scale readable instead of shrinking every\n   label to 3–4px. Only the chart viewport scrolls; the document remains fixed. */\n.chart-scroll{width:100%;max-width:100%;min-width:0}\n.chart-swipe-hint{display:none}\n.chart-scroll:focus-visible,#sessionChart:focus-visible{outline:2px solid #8cccf2;outline-offset:-2px}\n.chart-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}\n@media(max-width:720px){\n .public-market-layout,.public-market-layout>.panel,.quote-view,.session-panel,#klineView{min-width:0;max-width:100%}\n .chart-scroll{overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:auto}\n .chart-scroll #sessionChart{width:900px!important;min-width:900px;max-width:none;height:auto;min-height:0!important;max-height:none;margin:8px 0}\n .chart-scroll #chart{width:1100px!important;min-width:1100px;max-width:none;height:auto;min-height:0;margin:8px 0}\n .chart-swipe-hint{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--muted);margin:7px 0}\n .chart-swipe-hint button{font-size:13px;padding:7px 11px;min-height:44px}\n}\n\n#klineView{padding-top:16px}\n@media(max-width:640px){#klineView{padding-top:12px}}\n</style><main><header><div><h1 id=\"marketTitle\">皓賢正股｜NAGI</h1><div class=\"muted\">西陵珩直播觀察行情 · Nagitololz</div></div><div class=\"row\"><a href=\"https://hs-global-indices.chi860528.workers.dev/\" style=\"padding:9px 13px;border:1px solid #405368;border-radius:8px;color:#8ecbff;text-decoration:none\">全球交易所</a><a href=\"/holders\" style=\"padding:10px 18px;background:#9146ff;border-radius:8px;color:white;font-weight:700;text-decoration:none\">我的持股／Twitch 登入</a><span class=\"badge\">公開唯讀 · 無真實金錢</span></div></header><nav class=\"stock-nav\" aria-label=\"獨立個股\"><a id=\"navNagi\" href=\"/stock/NAGI\">皓賢正股 <small>NAGI</small></a><a id=\"navNagil\" href=\"https://hs-global-indices.chi860528.workers.dev/stock/NAGIL\">皓賢正2 <small>NAGIL</small></a><a id=\"navNagir\" href=\"/stock/NAGIR\">皓賢反1 <small>NAGIR</small></a></nav><div class=\"status\"><strong id=\"status\">等待主播首次同步</strong><small id=\"time\">尚未收到行情</small></div><div class=\"cards\"><div class=\"card active\" id=\"longCard\"><div class=\"row\"><h2>皓賢 NAGI</h2><button id=\"longBtn\">查看</button></div><div id=\"longPrice\" class=\"price\">—</div><div id=\"longChange\">—</div></div><div class=\"card\" id=\"inverseCard\"><div class=\"row\"><h2>皓賢反1 NAGIR</h2><button id=\"inverseBtn\">查看</button></div><div id=\"inversePrice\" class=\"price\">—</div><div id=\"inverseChange\">—</div></div></div><div class=\"layout public-market-layout\"><section class=\"panel\"><nav class=\"market-tabs\" role=\"tablist\" aria-label=\"行情檢視\"><button id=\"quoteTab\" class=\"active\" role=\"tab\" aria-selected=\"true\" aria-controls=\"quoteView\">即時行情</button><button id=\"klineTab\" role=\"tab\" aria-selected=\"false\" aria-controls=\"klineView\">K線分析</button></nav><div id=\"quoteView\" class=\"quote-view\" role=\"tabpanel\"><section class=\"panel session-panel\" style=\"margin-top:16px;padding:14px\"><div class=\"row\" style=\"justify-content:space-between\"><h2>即時分時走勢</h2><div class=\"tabs\"><button data-session-days=\"1\" class=\"active\">當日</button><button data-session-days=\"2\">二日</button><button data-session-days=\"3\">三日</button><button data-session-days=\"4\">四日</button><button data-session-days=\"5\">五日</button></div></div><p id=\"sessionDesc\" class=\"muted\">等待行情；紅／青線為實際觀測價，灰線為觀測均價，虛線為基準價格。</p><p class=\"chart-swipe-hint\" id=\"sessionSwipeHint\"><span>左右滑動看完整分時圖，點選圖內觀測查詢數值。</span><button type=\"button\" data-chart-jump=\"sessionScroll\">看最新</button></p><div id=\"sessionScroll\" class=\"chart-scroll\" tabindex=\"0\" role=\"region\" aria-label=\"分時圖可左右捲動\"><svg id=\"sessionChart\" viewBox=\"0 0 900 360\" class=\"chart\" style=\"min-height:180px\" role=\"img\" tabindex=\"0\" aria-label=\"分時價格與成交量，使用左右鍵查看觀測，Home／End 至首末筆\" aria-describedby=\"sessionHover\"><text x=\"450\" y=\"165\" text-anchor=\"middle\" fill=\"#9eb1c6\">等待行情</text></svg></div><p id=\"sessionHover\" class=\"muted\">—</p><span id=\"sessionKeyboardStatus\" class=\"chart-sr-only\" aria-live=\"polite\"></span><div class=\"market-stat-grid\"><div><small>擷取時間</small><strong id=\"marketTime\">—</strong></div><div><small>今日開盤</small><strong id=\"marketOpen\">—</strong></div><div><small>今日最高</small><strong id=\"marketHigh\">—</strong></div><div><small>今日最低</small><strong id=\"marketLow\">—</strong></div><div><small>振幅／開盤</small><strong id=\"marketAmplitude\">—</strong></div><div><small>觀測成交量</small><strong id=\"marketVolume\">—</strong></div></div>\n<div class=\"support-panel\" id=\"supportPanel\" hidden><div class=\"support-head\"><h3>直播觀眾應援</h3><span id=\"supportStatus\" class=\"muted\"></span></div><div class=\"support-summary\"><div><span>看好人數</span><b id=\"supportUp\" class=\"up\">—</b></div><div><span>看淡人數</span><b id=\"supportDown\" class=\"down\">—</b></div><div><span id=\"supportEffectLabel\">應援調整</span><b id=\"supportEffect\">—</b></div></div><p class=\"support-note\" id=\"supportNote\"></p></div><div class=\"market-flow\"><div class=\"row\" style=\"justify-content:space-between\"><h3>今日認股／換倉流量</h3><small id=\"marketFlowNote\">等待成交資料</small></div><div class=\"market-flow-label\"><span class=\"up\">認股及轉入　<strong id=\"marketBuy\">—</strong></span><span class=\"down\">換倉轉出　<strong id=\"marketSell\">—</strong></span></div><div id=\"marketFlowStrip\" class=\"market-flow-strip empty-flow\"><div id=\"marketBuyBar\" class=\"market-buy\"></div><div id=\"marketSellBar\" class=\"market-sell\"></div></div></div></section></div><div id=\"klineView\" role=\"tabpanel\" hidden><div class=\"row\"><h2 id=\"chartTitle\">皓賢｜日線走勢</h2><div class=\"tabs\"><button data-min=\"5\">5分</button><button data-min=\"15\">15分</button><button data-min=\"60\">60分</button><button data-min=\"1440\" class=\"active\">日K</button><button data-min=\"10080\">週K</button><button id=\"candleBtn\" class=\"active\">K線</button><button id=\"lineBtn\">折線</button><span class=\"history-range\"><button data-history-days=\"15\">15日</button><button data-history-days=\"30\" class=\"active\">30日</button></span> <label class=\"muted\"><input type=\"checkbox\" id=\"legacyRef\" checked> 歷史參考</label><span class=\"history-ma\"><label style=\"color:#e9be65\"><input type=\"checkbox\" id=\"ma5\" checked> MA5 <b id=\"maValue5\">—</b></label><label style=\"color:#78aaf5\"><input type=\"checkbox\" id=\"ma10\" checked> MA10 <b id=\"maValue10\">—</b></label><label style=\"color:#d798ef\"><input type=\"checkbox\" id=\"ma20\" checked> MA20 <b id=\"maValue20\">—</b></label></span></div></div><p class=\"chart-swipe-hint\"><span>左右滑動看完整K線與均線。</span><button type=\"button\" data-chart-jump=\"historyScroll\">看最新</button></p><div id=\"historyScroll\" class=\"chart-scroll\" tabindex=\"0\" role=\"region\" aria-label=\"K線圖可左右捲動\"><svg id=\"chart\" class=\"chart\" viewBox=\"0 0 1100 435\" role=\"img\" aria-label=\"行情走勢\" aria-describedby=\"ohlc chartNote\"><text x=\"450\" y=\"170\" fill=\"#a8b9ce\" text-anchor=\"middle\">等待主播首次同步</text></svg></div><div id=\"ohlc\" class=\"muted\"></div><div id=\"chartNote\" class=\"history-note\"></div></div><div class=\"metrics\"><div class=\"metric\"><small>天梯日漲跌貢獻</small><strong id=\"rankContribution\">—</strong></div><div class=\"metric\"><small>人氣日漲跌貢獻</small><strong id=\"crowdContribution\">—</strong></div><div class=\"metric\"><small>今日觀測量（股）</small><strong id=\"volume\">—</strong></div><div class=\"metric\"><small>買方流入／賣方流出</small><strong id=\"flow\">—</strong></div></div></section><section class=\"panel\"><h2>三服排名｜各服相同係數</h2><div class=\"regions\" id=\"regions\"></div><p class=\"muted\">亞太、美洲、歐洲分別追蹤，經核實的有效名次等權計入；未取得名次不填造、不計入。新增伺服器從當下重新設基，不造成虛假跳價。</p></section></div><footer>資料來自官方排行榜及主播本機的匿名合計觀察紀錄。非證券、非真實交易；成交量是已完成認股及換倉觀測，並非實際爐石對戰場次。主播離線時保留末筆，不冒充即時行情。</footer></main><nav class=\"mobile-site-nav\" aria-label=\"站內導覽\"><a id=\"mobileQuote\" href=\"/\" aria-current=\"page\">即時行情</a><a id=\"mobileKline\" href=\"/?view=kline\">K線走勢</a><a href=\"/holders\">我的持股</a></nav><script>\nconst $=id=>document.getElementById(id),fmt=n=>Number.isFinite(n)?n.toLocaleString(\"zh-TW\",{minimumFractionDigits:2,maximumFractionDigits:2}):\"—\",sg=n=>Number.isFinite(n)?(n>0?\"+\":\"\")+fmt(n)+\"%\":\"—\",cls=n=>n>0?\"up\":n<0?\"down\":\"muted\",tw=t=>Number.isFinite(t)?new Intl.DateTimeFormat(\"zh-TW\",{timeZone:\"Asia/Taipei\",month:\"2-digit\",day:\"2-digit\",hour:\"2-digit\",minute:\"2-digit\",second:\"2-digit\",hourCycle:\"h23\"}).format(new Date(t)):\"—\",count=n=>Number.isFinite(n)?n.toLocaleString(\"zh-TW\"):\"—\";\nconst standaloneStock=/^\\/stock\\/(NAGI|NAGIR)$/i.test(location.pathname);if(standaloneStock)document.body.classList.add(\"single-stock\");let raw=null,side=location.pathname.toUpperCase()===\"/STOCK/NAGIR\"?\"inverse\":location.pathname.toUpperCase()===\"/STOCK/NAGI\"?\"long\":new URLSearchParams(location.search).get(\"instrument\")===\"inverse\"?\"inverse\":\"long\",minutes=1440,mode=\"candle\",rangeDays=30;function el(tag,a,txt){let n=document.createElementNS(\"http://www.w3.org/2000/svg\",tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);if(txt!==undefined)n.textContent=txt;return n}function set(id,v,c){$(id).textContent=v;if(c!==undefined)$(id).className=c}\nfunction render(){const d=raw?.feed;if(!d)return;const now=Date.now(),fresh=d.fresh&&(raw.source==='official-ladder-v1'\n ?[raw.syncedAt,d.quoteAt,d.observedAt,...(d.regions||[]).filter(r=>r.status==='found').map(r=>r.observedAt)].every(t=>Number.isSafeInteger(t)&&t<=now&&now-t<=720000)\n :now-raw.syncedAt<90000&&now-d.observedAt<=120000);set(\"status\",fresh?(d.settlement?.openedAt?\"行情同步中 · 月結續倉\":\"行情同步中\"):(d.settlement?.openedAt===null?\"月結完成／等待新賽季有效名次\":\"末筆行情／暫停更新\"),fresh?\"up\":\"muted\");set(\"time\",\"排行擷取 \"+tw(d.observedAt)+\" ｜ 雲端同步 \"+tw(raw.syncedAt)+\" ｜ S\"+d.season);for(const id of [\"long\",\"inverse\"]){const a=d[id];set(id+\"Price\",fmt(a.price),\"price \"+cls(a.change));set(id+\"Change\",marketChangeText(a.price,a.change),cls(a.change));$(id+\"Card\").classList.toggle(\"active\",id===side)}const v=d[side];set(\"rankContribution\",sg(v.rankContribution),cls(v.rankContribution));set(\"crowdContribution\",sg(v.crowdContribution),cls(v.crowdContribution));set(\"volume\",count(v.volume));set(\"flow\",count(v.buy)+\" / \"+count(v.sell));set(\"chartTitle\",(side===\"long\"?\"皓賢\":\"皓賢反1\")+\"｜\"+(minutes===1440?\"日線\":minutes===10080?\"週線\":minutes===MONTH_K?\"月線\":minutes+\"分\")+\"走勢\");$(\"regions\").replaceChildren();for(const r of d.regions){const card=document.createElement(\"div\");card.className=\"region\";const h=document.createElement(\"small\");h.textContent={AP:\"亞太 AP\",US:\"美洲 NA\",EU:\"歐洲 EU\"}[r.region];const p=document.createElement(\"strong\");p.textContent=r.rank?\"#\"+r.rank:\"尚無有效排名\";const info=document.createElement(\"div\");info.className=\"muted\";info.textContent=r.rank?fmt(r.price)+\" 點 · \"+(r.weight>0?Math.round(r.weight*100)+\"%權重\":\"未納入\")+\" · \"+(r.status===\"found\"?tw(r.observedAt):\"資料待核實\"):\"未納入計價｜\"+(r.status===\"unavailable\"?\"來源暫停\":\"持續查找\");const ch=document.createElement(\"small\");ch.textContent=r.change===null?\"\": \"相對基期 \"+sg(r.change);card.append(h,p,info,ch);$(\"regions\").append(card)}draw(d);renderSessionChart(d,side);renderMarketStats(d,side);renderSupport(d.support,side);syncChartScroll()}\n// Calendar aggregates are from recorded daily observations, not retroactively filled prices.\nconst chartDay=86400000,chartTW=28800000,MONTH_K=43200;\nfunction monthOrdinal(t){const d=new Date(t+chartTW);return d.getUTCFullYear()*12+d.getUTCMonth()}\nfunction monthStamp(n){return Date.UTC(Math.floor(n/12),n%12,1)-chartTW}\nfunction calendarBucket(t,m){if(m===MONTH_K)return monthStamp(monthOrdinal(t));if(m===10080){const d=Math.floor((t+chartTW)/chartDay);return (d-((d+3)%7+7)%7)*chartDay-chartTW}return Math.floor((t+chartTW)/(m*60000))*m*60000-chartTW}\nfunction chartSlot(t,m){return m===MONTH_K?monthOrdinal(t):t/(m*60000)}\nfunction chartTime(slot,m){return m===MONTH_K?monthStamp(slot):slot*m*60000}\nfunction selectDaily(daily,side,currentSeason){\n const map=new Map;for(const p of (daily||[]).filter(p=>p.side===side&&Number.isFinite(p.t)&&[p.o,p.h,p.l,p.c].every(Number.isFinite)).sort((a,b)=>a.t-b.t||(a.season||0)-(b.season||0))){\n  const season=Number.isSafeInteger(p.season)?p.season:currentSeason,segment=String(season??\"unknown\")+\"/\"+(p.seriesId||side);\n  map.set(p.t,{...p,season,segment});\n }return [...map.values()].sort((a,b)=>a.t-b.t)\n}\nfunction observedCalendarBars(daily,side,m,currentSeason){\n const all=selectDaily(daily,side,currentSeason);if(m===1440)return all;\n const map=new Map;for(const p of all){const t=calendarBucket(p.t,m),b=map.get(t);if(!b||b.segment!==p.segment)map.set(t,{...p,t,days:1,partial:!!b});else{b.h=Math.max(b.h,p.h);b.l=Math.min(b.l,p.l);b.c=p.c;b.days++}}\n return [...map.values()].sort((a,b)=>a.t-b.t);\n}\n\n/* V20: common desktop candle renderer. History is display-only, segmented by calculation basis. */\nconst historyMAColors={5:\"#e9be65\",10:\"#78aaf5\",20:\"#d798ef\"};\nfunction drawHistoryChart({box,all,reference=[],minutes,rangeDays=30,mode,side,svg,fmt,clock,maPeriods=[5,10,20],volumeMap=null}){\n box.replaceChildren();\n const valid=b=>Number.isFinite(b.t)&&[b.o,b.h,b.l,b.c].every(Number.isFinite);\n all=all.filter(valid).sort((a,b)=>a.t-b.t);reference=reference.filter(valid).sort((a,b)=>a.t-b.t);\n if(!all.length&&!reference.length){box.append(svg(\"text\",{x:550,y:200,fill:\"#9aa7b8\",\"text-anchor\":\"middle\",\"font-size\":16},\"等待有效行情\"));return {note:\"尚無有效觀測\",ohlc:\"等待資料\",current:0,reference:0}}\n const series=[{list:reference,opacity:.82},{list:all,opacity:1}],tail=all.at(-1)||reference.at(-1),last=tail.t,slotLast=chartSlot(last,minutes),\n earliest=Math.min(...series.flatMap(x=>x.list.map(b=>chartSlot(b.t,minutes)))),slotFirst=minutes===1440?Math.max(earliest,slotLast-rangeDays+1):minutes===MONTH_K?Math.max(earliest,slotLast-11):Math.max(earliest,slotLast-79),\n first=chartTime(slotFirst,minutes),visible=all.filter(b=>b.t>=first),refVisible=reference.filter(b=>b.t>=first),shown=[...refVisible,...visible],slots=Math.max(1,Math.round(slotLast-slotFirst)+1);\n // The entire moving-average window must be contiguous and of the same calculation basis.\n const mean=(list,i,n)=>{if(i<n-1)return null;const win=list.slice(i-n+1,i+1);for(let j=1;j<win.length;j++)if(win[j].segment!==win[j-1].segment||chartSlot(win[j].t,minutes)-chartSlot(win[j-1].t,minutes)!==1)return null;return win.reduce((s,x)=>s+x.c,0)/n};\n const ma=series.map(({list,opacity})=>({opacity,lines:maPeriods.map(n=>({n,points:list.map((b,i)=>({t:b.t,v:mean(list,i,n),segment:b.segment})).filter(b=>b.t>=first)}))}));\n const vals=shown.flatMap(b=>mode===\"candle\"?[b.h,b.l]:[b.c]);for(const s of ma)for(const l of s.lines)for(const p of l.points)if(Number.isFinite(p.v))vals.push(p.v);\n const lo=Math.min(...vals),hi=Math.max(...vals),pad=Math.max((hi-lo)*.11,Math.abs(tail.c)*.002,.1),top=35,bottom=volumeMap?330:385,left=35,right=996,width=right-left,\n X=t=>left+(chartSlot(t,minutes)-slotFirst+.5)*width/slots,Y=v=>bottom-(v-lo+pad)/(hi-lo+2*pad)*(bottom-top),w=Math.min(24,Math.max(3,width/Math.max(slots,12)*.62));\n const label=refVisible.length?(side===\"inverse\"?\"歷史反1模擬回算（AP，末日=100）\":\"舊亞服排名歷史參考\"):\"現行共同計價\";\n const line=(points,color,opacity=1,kind=\"price\")=>{let seg=[];const paint=()=>{if(seg.length>1)box.append(svg(\"polyline\",{\"data-series\":kind,points:seg.map(p=>X(p.t)+\",\"+Y(p.v)).join(\" \"),fill:\"none\",stroke:color,\"stroke-width\":2.05,\"stroke-linejoin\":\"round\",opacity}));if(seg.length===1)box.append(svg(\"circle\",{\"data-series\":kind,cx:X(seg[0].t),cy:Y(seg[0].v),r:2.7,fill:color,opacity}));seg=[]};for(const p of points){if(!Number.isFinite(p.v)){paint();continue}if(seg.length&&(chartSlot(p.t,minutes)-chartSlot(seg.at(-1).t,minutes)!==1||p.segment!==seg.at(-1).segment))paint();seg.push(p)}paint()};\n box.append(svg(\"text\",{x:left+5,y:19,fill:\"#a8b8cd\",\"font-size\":13},refVisible.length?label+\" · 淡色歷史 / 實色現行\":\"實際觀測 · \"+visible.length+\" 根\"));\n for(let i=0;i<6;i++){const v=lo-pad+(hi-lo+2*pad)*i/5,y=Y(v);box.append(svg(\"line\",{x1:left,x2:right,y1:y,y2:y,stroke:\"#303846\"}),svg(\"text\",{x:right+11,y:y+4,fill:\"#a2b0c1\",\"font-size\":13},fmt(v)))}\n const n=Math.min(7,slots);for(let i=0;i<n;i++){const t=chartTime(slotFirst+Math.round(i*(slots-1)/Math.max(1,n-1)),minutes),x=X(t);box.append(svg(\"line\",{x1:x,x2:x,y1:top,y2:bottom,stroke:\"#303846\",opacity:.55}),svg(\"text\",{x,y:420,fill:\"#a2b0c1\",\"font-size\":13,\"text-anchor\":\"middle\"},minutes===MONTH_K?new Intl.DateTimeFormat(\"zh-TW\",{timeZone:\"Asia/Taipei\",year:\"2-digit\",month:\"2-digit\"}).format(new Date(t)):clock(t).slice(0,minutes>=1440?5:11)))}\n function candles(list,opacity,source){for(const b of list){const x=X(b.t),c=b.c>b.o?\"#f26376\":b.c<b.o?\"#32c99b\":\"#aeb9c6\",attr={\"data-source\":source};const wick=svg(\"line\",{...attr,x1:x,x2:x,y1:Y(b.h),y2:Y(b.l),stroke:c,\"stroke-width\":1.3,opacity}),body=svg(\"rect\",{...attr,x:x-w/2,y:Math.min(Y(b.o),Y(b.c)),width:w,height:Math.max(2,Math.abs(Y(b.o)-Y(b.c))),fill:c,opacity});body.append(svg(\"title\",{},clock(b.t)+\"｜O \"+fmt(b.o)+\" H \"+fmt(b.h)+\" L \"+fmt(b.l)+\" C \"+fmt(b.c)+(source===\"reference\"?\"｜歷史參考\":\"｜現行觀測\")));box.append(wick,body)}}\n if(mode===\"candle\"){candles(refVisible,.82,\"reference\");candles(visible,1,\"actual\")}else{line(refVisible.map(b=>({t:b.t,v:b.c,segment:b.segment})),\"#aeb9c6\",.82);if(visible.length)line(visible.map(b=>({t:b.t,v:b.c,segment:b.segment})),visible.at(-1).c>=visible[0].c?\"#f26376\":\"#32c99b\")}\n for(const s of ma)for(const l of s.lines)line(l.points,historyMAColors[l.n],s.opacity,\"ma\"+l.n);\n if(mode===\"candle\"){\n  const hiBar=shown.reduce((a,b)=>b.h>a.h?b:a),loBar=shown.reduce((a,b)=>b.l<a.l?b:a);\n  for(const [b,val,color,offset] of [[hiBar,hiBar.h,\"#f26376\",-8],[loBar,loBar.l,\"#32c99b\",15]]){const x=X(b.t),y=Y(val)+offset;box.append(svg(\"text\",{x:Math.max(left+28,Math.min(right-30,x)),y,fill:color,\"font-size\":12,\"text-anchor\":\"middle\"},fmt(val)))}\n }\n const y=Y(tail.c);box.append(svg(\"line\",{x1:left,x2:right,y1:y,y2:y,stroke:\"#e9be65\",\"stroke-dasharray\":\"4 4\"}),svg(\"rect\",{x:right+3,y:y-11,width:93,height:22,rx:3,fill:\"#e9be65\"}),svg(\"text\",{x:right+49,y:y+4,fill:\"#19150e\",\"font-size\":13,\"font-weight\":600,\"text-anchor\":\"middle\"},fmt(tail.c)));\n if(volumeMap){const rows=[...volumeMap].filter(([t,v])=>t>=first&&t<=last&&Number.isFinite(v.volume)),max=Math.max(1,...rows.map(([,v])=>v.volume));box.append(svg(\"text\",{x:left,y:350,fill:\"#a8b8cd\",\"font-size\":12},rows.length?\"認股／換倉觀測量（股）\":\"觀測量尚無歷史紀錄\"));box.append(svg(\"line\",{x1:left,x2:right,y1:396,y2:396,stroke:\"#303846\"}));for(const [t,v] of rows){if(v.volume<=0)continue;const h=v.volume/max*34,bu=Number.isFinite(v.buy)?Math.min(v.buy,v.volume)/v.volume*h:null,x=X(t)-w/2;if(bu===null)box.append(svg(\"rect\",{x,y:396-h,width:w,height:h,fill:\"#aeb9c6\",opacity:.8}));else{box.append(svg(\"rect\",{x,y:396-bu,width:w,height:bu,fill:\"#f26376\",opacity:.8}),svg(\"rect\",{x,y:396-h,width:w,height:h-bu,fill:\"#32c99b\",opacity:.8}))}}}\n const b=tail,refNote=refVisible.length?(side===\"inverse\"?\"淡色K棒以舊亞服實際日報酬回算每日反向指數、歷史末日歸一100，非反1實際成交。\":\"淡色K棒為舊亞服實際排名參考。\")+\"歷史與現行均線各自計算，不跨基準連接。\":\"資料缺漏留白；均線需要連續且同基準的完整樣本。\";\n const note=(minutes===1440?\"近\"+rangeDays+\"日｜\":minutes===MONTH_K?\"月K｜\":\"\")+refNote;\n const maValues=maPeriods.map(n=>{const v=mean(all,all.length-1,n),r=mean(reference,reference.length-1,n);return {n,v:Number.isFinite(v)?v:null,ref:Number.isFinite(r)?r:null}});\n return {current:visible.length,reference:refVisible.length,ohlc:(all.length?\"現行 \":\"歷史參考 \")+\"O \"+fmt(b.o)+\"　H \"+fmt(b.h)+\"　L \"+fmt(b.l)+\"　C \"+fmt(b.c)+\"　\"+visible.length+\" 根共同計價K\"+(refVisible.length?\" ｜ \"+(side===\"inverse\"?\"歷史回算 \":\"舊亞服參考 \")+refVisible.length+\" 根\":\"\"),note,maValues}\n}\nfunction updateHistoryLegend(result,fmt){for(const v of result.maValues||[]){const el=document.getElementById(\"maValue\"+v.n);if(el)el.textContent=Number.isFinite(v.v)?fmt(v.v):Number.isFinite(v.ref)?\"參考 \"+fmt(v.ref):\"資料不足\"}}\n\nfunction publicHistoryVolume(d,side,minutes){const map=new Map,idx=side===\"long\"?3:4;\n for(const r of d?.intraday||[]){if(!Number.isFinite(r[0])||!Number.isFinite(r[idx]))continue;const t=calendarBucket(r[0],minutes),b=map.get(t)||{volume:0};b.volume+=r[idx];map.set(t,b)}\n // Today's authoritative aggregate replaces the partial intraday sum on the daily chart.\n if(minutes===1440&&Number.isFinite(d?.quoteAt)&&Number.isFinite(d?.[side]?.volume)){map.set(calendarBucket(d.quoteAt,minutes),{volume:d[side].volume,buy:d[side].buy})}\n return map}\nconst PUBLIC_AP_HISTORY=[{\"t\":1796659200000,\"o\":98.55383616872882,\"h\":98.78765474230741,\"l\":91.28709291752769,\"c\":95.34625892455924},{\"t\":1796745600000,\"o\":95.15027380019383,\"h\":96.99076597200362,\"l\":92.77192279045802,\"c\":92.9445224626691},{\"t\":1796832000000,\"o\":91.12929268557941,\"h\":97.64540896763106,\"l\":91.12929268557941,\"c\":96.77736365399163},{\"t\":1796918400000,\"o\":94.95628650423478,\"h\":94.95628650423478,\"l\":90.21022440783302,\"c\":91.4462689237287},{\"t\":1797004800000,\"o\":90.5114313509095,\"h\":95.15027380019383,\"l\":88.23258718645414,\"c\":92.77192279045802},{\"t\":1797091200000,\"o\":91.60684244622172,\"h\":96.77736365399163,\"l\":89.62250436706725,\"c\":96.56628854006524},{\"t\":1797177600000,\"o\":96.35749534339607,\"h\":98.09436521275707,\"l\":94.1996024097827,\"c\":94.1996024097827},{\"t\":1797264000000,\"o\":89.91396351259593,\"h\":91.60684244622172,\"l\":85.1748936078004,\"c\":87.8360261971396},{\"t\":1797350400000,\"o\":88.50200280151616,\"h\":92.9445224626691,\"l\":76.04702045223338,\"c\":76.04702045223338},{\"t\":1797436800000,\"o\":75.98356856515926,\"h\":80.09371380449181,\"l\":73.11104457090248,\"c\":80.09371380449181},{\"t\":1797523200000,\"o\":81.02667241708824,\"h\":89.91396351259593,\"l\":79.21210798471144,\"c\":81.46921575662626},{\"t\":1797609600000,\"o\":87.19437603823458,\"h\":87.19437603823458,\"l\":72.85224035225515,\"c\":78.97992539574885},{\"t\":1797696000000,\"o\":77.65453555044466,\"h\":86.2145084221424,\"l\":77.65453555044466,\"c\":85.97797804988048},{\"t\":1797782400000,\"o\":84.1950832892477,\"h\":88.09940554318926,\"l\":73.05891545072537,\"c\":80.01152414899244},{\"t\":1797868800000,\"o\":81.37973817434668,\"h\":87.8360261971396,\"l\":78.60038569976712,\"c\":87.8360261971396},{\"t\":1797955200000,\"o\":91.76883572686965,\"h\":98.55383616872882,\"l\":89.19401797069858,\"c\":95.15027380019383},{\"t\":1798041600000,\"o\":95.54427922043668,\"h\":119.52286093343936,\"l\":90.97284697108077,\"c\":116.6545170526861},{\"t\":1798128000000,\"o\":114.58901904620815,\"h\":120.77457989903941,\"l\":114.58901904620815,\"c\":120.14057070673772},{\"t\":1798214400000,\"o\":119.52286093343936,\"h\":121.42567939068618,\"l\":114.1003553810521,\"c\":115.59871147906978},{\"t\":1798300800000,\"o\":123.49031149551963,\"h\":142.87202148493998,\"l\":106.75231915965009,\"c\":142.87202148493998},{\"t\":1798387200000,\"o\":146.01394329159473,\"h\":155.73555311371035,\"l\":144.40028187544328,\"c\":155.73555311371035},{\"t\":1798473600000,\"o\":146.01394329159473,\"h\":158.11388300841898,\"l\":135.12001548070344,\"c\":147.72199911861213},{\"t\":1798560000000,\"o\":141.4213562373095,\"h\":147.72199911861213,\"l\":136.27007675093304,\"c\":140.04147069285727}];\n// Display-only backtest from actual legacy AP daily OHLC. Never sent to the price engine or ledger.\n// Each contiguous segment starts at 100; normalized to 100 at its last close for historical context.\nfunction inverseReferenceDaily(input,dayMs=86400000){\n const sorted=[...input].sort((a,b)=>a.t-b.t),out=[];let seg=[],prior=null,base=100;\n function finish(){if(!seg.length)return;const end=seg.at(-1).c;if(end>0)for(const b of seg){const scale=100/end;out.push({...b,o:b.o*scale,h:b.h*scale,l:b.l*scale,c:b.c*scale})}seg=[]}\n for(const b of sorted){\n  if(!Number.isFinite(b.t)||![b.o,b.h,b.l,b.c].every(v=>Number.isFinite(v)&&v>0)){finish();prior=null;base=100;continue}\n  if(!prior||b.t-prior.t!==dayMs){finish();prior=null;base=100}\n  const prev=prior?.c??b.o,p=x=>base*(2-x/prev),o=p(b.o),h=p(b.l),l=p(b.h),c=p(b.c);\n  if(![o,h,l,c].every(v=>Number.isFinite(v)&&v>0)){finish();prior=null;base=100;continue}\n  seg.push({t:b.t,o,h,l,c,reference:true});base=c;prior=b\n }\n finish();return out\n}\n\nfunction draw(d){\n const map=new Map;\n if(minutes>=1440){for(const p of observedCalendarBars(d.daily,side,minutes,d.season))map.set(p.t,p)}else for(const p of d.points||[]){const v=p[side];if(!Number.isFinite(v))continue;const t=calendarBucket(p.t,minutes),b=map.get(t);if(!b)map.set(t,{t,o:v,h:v,l:v,c:v,segment:String(d.season)});else{b.h=Math.max(b.h,v);b.l=Math.min(b.l,v);b.c=v}}\n const all=[...map.values()].sort((a,b)=>a.t-b.t),oldAP=minutes===1440&&$(\"legacyRef\").checked?PUBLIC_AP_HISTORY.filter(b=>!all.length||b.t<all[0].t):[],reference=side===\"inverse\"?inverseReferenceDaily(oldAP):oldAP;\n const result=drawHistoryChart({box:$(\"chart\"),all,reference,minutes,rangeDays,mode,side,svg:el,fmt,clock:tw,maPeriods:[5,10,20].filter(n=>$(\"ma\"+n).checked),volumeMap:publicHistoryVolume(d,side,minutes)});\n set(\"ohlc\",result.ohlc);set(\"chartNote\",result.note);updateHistoryLegend(result,fmt);\n}\nlet marketLoading=false;\nasync function load(){\n // Only one request at a time: prevent slow interval requests from replacing\n // newer observations, while allowing the next scheduled cycle after a timeout.\n if(marketLoading)return;\n marketLoading=true;\n try{\n  const options={cache:\"no-store\"};if(typeof AbortSignal!==\"undefined\"&&typeof AbortSignal.timeout===\"function\")options.signal=AbortSignal.timeout(12000);\n  const r=await fetch(\"/api/market?t=\"+Date.now(),options);if(!r.ok)throw Error();\n  const incoming=await r.json();\n  if(!incoming?.feed||!Number.isFinite(incoming.syncedAt))throw Error();\n  if(raw&&Number.isFinite(raw.syncedAt)&&incoming.syncedAt<raw.syncedAt){render();return}\n  raw=incoming;render();\n }catch{set(\"status\",\"暫時無法連線，保留末筆\",\"muted\")}\n finally{marketLoading=false}\n}document.querySelectorAll(\"[data-main-days]\").forEach(b=>b.onclick=()=>{rangeDays=+b.dataset.mainDays;minutes=1440;document.querySelectorAll(\"[data-main-days]\").forEach(x=>x.classList.toggle(\"active\",x===b));document.querySelectorAll(\"[data-min]\").forEach(x=>x.classList.toggle(\"active\",+x.dataset.min===1440));render()});for(const s of [\"long\",\"inverse\"])$(s+\"Btn\").onclick=()=>navigateMarket(s,marketViewMode);document.querySelectorAll(\"[data-min]\").forEach(b=>b.onclick=()=>{minutes=+b.dataset.min;document.querySelectorAll(\"[data-min]\").forEach(x=>x.classList.toggle(\"active\",x===b));render()});for(const m of [\"line\",\"candle\"])$(m+\"Btn\").onclick=()=>{mode=m;for(const x of [\"line\",\"candle\"])$(x+\"Btn\").classList.toggle(\"active\",x===m);render()};$(\"legacyRef\").onchange=$(\"ma5\").onchange=$(\"ma10\").onchange=$(\"ma20\").onchange=render;/* Reusable, read-only intraday observations. Actual coverage, not fabricated sessions. */\nlet sessionFeed=null,sessionSide=\"long\",sessionDays=1,sessionHover=null;\nconst sessionDay=86400000,sessionTW=28800000,sessionStep=300000,sessionHour=3600000;\nconst sessionDayStart=t=>Math.floor((t+sessionTW)/sessionDay)*sessionDay-sessionTW;\nconst sessionFmt=n=>Number.isFinite(n)?n.toFixed(2):\"—\";\nconst sessionDate=t=>new Intl.DateTimeFormat(\"zh-TW\",{timeZone:\"Asia/Taipei\",month:\"2-digit\",day:\"2-digit\",hour:\"2-digit\",minute:\"2-digit\",hourCycle:\"h23\"}).format(new Date(t));\nfunction sessionSVG(tag,a,text){const n=document.createElementNS(\"http://www.w3.org/2000/svg\",tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n}\nfunction sessionRows(d){\n if(Array.isArray(d.intraday)&&d.intraday.length)return d.intraday;\n const map=new Map;for(const p of d.points||[]){if(!Number.isFinite(p.t))continue;const t=Math.floor(p.t/sessionStep)*sessionStep;map.set(t,[t,Number.isFinite(p.long)?p.long:null,Number.isFinite(p.inverse)?p.inverse:null,null,null])}\n return [...map.values()].sort((a,b)=>a[0]-b[0])\n}\nfunction sessionExtent(arr,idx,vi){\n // A positive recorded volume is an actual observation as well, but zero/empty placeholders do not extend the chart.\n const observed=arr.filter(r=>Number.isFinite(r[idx])||Number.isFinite(r[vi])&&r[vi]>0);\n if(!observed.length)return null;\n const first=observed[0][0],last=observed.at(-1)[0];let start=Math.floor(first/sessionHour)*sessionHour,end=Math.ceil(last/sessionHour)*sessionHour;\n if(end-start<sessionHour)end=start+sessionHour;\n return {start,end,first,last};\n}\nfunction sessionTicks(start,end){\n const span=end-start,steps=[sessionStep*3,sessionStep*6,sessionHour,2*sessionHour,3*sessionHour,4*sessionHour,6*sessionHour,12*sessionHour,sessionDay],step=steps.find(s=>s>=span/6)??sessionDay;\n const ticks=[start];for(let t=start+step;t<end;t+=step)ticks.push(t);\n if(end-ticks.at(-1)>=step*.65)ticks.push(end);return ticks;\n}\n// Compress only long, genuinely unobserved gaps. A visible break and the\n// inverse mapping preserve real timestamps, hover semantics and the scale of\n// recorded intervals; no price/volume sample is invented or connected.\nfunction sessionAxis(arr,idx,vi,start,end){\n const obs=[...new Set(arr.filter(r=>Number.isFinite(r[idx])||Number.isFinite(r[vi])&&r[vi]>0).map(r=>r[0]))];\n const gaps=[];let removed=0;\n for(let i=1;i<obs.length;i++){\n  const from=obs[i-1],to=obs[i],duration=to-from;\n  if(duration<=2*sessionHour)continue;\n  const keep=Math.min(sessionHour/3,duration),a=from-start-removed,b=a+keep;\n  gaps.push({from,to,duration,keep,a,b,removedBefore:removed});\n  removed+=duration-keep;\n }\n const span=end-start-removed;\n const offset=t=>{\n  let n=t-start;\n  for(const g of gaps){if(t<=g.from)break;if(t<g.to)return g.a+(t-g.from)/g.duration*g.keep;n-=g.duration-g.keep}\n  return n;\n };\n const X=t=>58+offset(t)/span*790;\n const unproject=x=>{\n  const n=(x-58)/790*span;\n  let add=0;\n  for(const g of gaps){if(n<g.a)break;if(n<=g.b)return g.from+(n-g.a)/g.keep*g.duration;add+=g.duration-g.keep}\n  return start+n+add;\n };\n // Tick labels remain actual local times. Do not place labels in breaks.\n const ticks=(()=>{\n  if(!gaps.length)return sessionTicks(start,end);\n  const step=[sessionStep*3,sessionStep*6,sessionHour,2*sessionHour,3*sessionHour,4*sessionHour,6*sessionHour,12*sessionHour,sessionDay].find(s=>s>=span/6)??sessionDay;\n  const intervals=[];let a=start;\n  for(const g of gaps){intervals.push([a,g.from]);a=g.to}\n  intervals.push([a,end]);\n  const candidates=[];\n  for(const [lo,hi] of intervals){\n   candidates.push(lo);\n   for(let t=Math.ceil(lo/step)*step;t<=hi;t+=step)candidates.push(t);\n   candidates.push(hi);\n  }\n  const sorted=[...new Set(candidates)].sort((a,b)=>a-b),out=[];\n  for(const t of sorted)if(!out.length||X(t)-X(out.at(-1))>=98)out.push(t);\n  if(!out.length)out.push(start);\n  return out;\n })();\n return {span,gaps,X,unproject,ticks,gapAt:x=>gaps.find(g=>x>X(g.from)&&x<X(g.to))};\n}\nconst sessionUp=\"#ff637d\",sessionDown=\"#37cfb0\",sessionNeutral=\"#aebdce\",sessionMeanColor=\"#a2a9b3\";\nfunction sessionSegments(rows,idx){\n const out=[];let seg=[];\n for(const r of rows){if(seg.length&&r[0]-seg.at(-1)[0]>2*sessionStep){out.push(seg);seg=[]}seg.push([r[0],r[idx]])}\n if(seg.length)out.push(seg);return out;\n}\n// A baseline crossing only splits connected drawing geometry; it never adds a synthetic observation.\nfunction sessionColoredRuns(seg,base){\n const pieces=[];\n for(let i=1;i<seg.length;i++){\n  const a=seg[i-1],b=seg[i],da=a[1]-base,db=b[1]-base;\n  if(da*db<0){const cut=[a[0]+(b[0]-a[0])*(-da)/(db-da),base];pieces.push({side:Math.sign(da),points:[a,cut]},{side:Math.sign(db),points:[cut,b]})}\n  else pieces.push({side:Math.sign(da||db),points:[a,b]});\n }\n const merged=[];for(const p of pieces){const m=merged.at(-1);if(m?.side===p.side)m.points.push(p.points[1]);else merged.push({side:p.side,points:[...p.points]})}\n return merged;\n}\nfunction sessionMeanRows(rows,idx){\n let sum=0,n=0;return rows.map(r=>{sum+=r[idx];return [r[0],sum/++n]});\n}\nfunction sessionPriceColor(v,base){return v>base?sessionUp:v<base?sessionDown:sessionNeutral}\nfunction renderSessionChart(feed,side){\n sessionFeed=feed;sessionSide=side;const box=document.getElementById(\"sessionChart\"),desc=document.getElementById(\"sessionDesc\"),hover=document.getElementById(\"sessionHover\");if(!box)return;box.replaceChildren();box.onpointermove=null;box.onpointerleave=null;box.onclick=null;box.onkeydown=null;sessionHover=null;if(hover)hover.textContent=\"\";if(!feed||!Number.isFinite(feed.quoteAt)){if(desc)desc.textContent=\"尚無有效觀測\";box.append(sessionSVG(\"text\",{x:450,y:150,fill:\"#9eb1c6\",\"text-anchor\":\"middle\"},\"等待本機行情\"));return}\n const lastDay=sessionDayStart(feed.quoteAt),requestedStart=lastDay-(sessionDays-1)*sessionDay,idx=side===\"inverse\"?2:1,vi=side===\"inverse\"?4:3,arr=sessionRows(feed).filter(r=>Array.isArray(r)&&Number.isFinite(r[0])&&r[0]>=requestedStart&&r[0]<=feed.quoteAt).sort((a,b)=>a[0]-b[0]),rows=arr.filter(r=>Number.isFinite(r[idx]));\n const selectedLabel=\"所選 \"+sessionDate(requestedStart).slice(0,5)+\" – \"+sessionDate(feed.quoteAt);\n if(!rows.length){if(desc)desc.textContent=selectedLabel+\" ｜ 尚無有效價格觀測，缺 \"+sessionDays+\" 日\";box.append(sessionSVG(\"text\",{x:450,y:150,fill:\"#9eb1c6\",\"text-anchor\":\"middle\"},\"資料不足，留白\"));return}\n const {start,end,first,last:actualEnd}=sessionExtent(arr,idx,vi),observedFirst=rows[0][0],observedLast=rows.at(-1)[0],observedDays=new Set(rows.map(r=>sessionDayStart(r[0]))).size,missingDays=Math.max(0,sessionDays-observedDays),gapCount=rows.slice(1).filter((r,i)=>r[0]-rows[i][0]>2*sessionStep).length;\n // Reference the last verified daily close before the first actually observed price day, not a fabricated close on an empty requested day.\n const daily=(feed.daily||[]).filter(b=>b.side===side&&Number.isFinite(b.c)&&Number.isFinite(b.t)&&b.t<sessionDayStart(observedFirst)&&(b.season==null||feed.season==null||b.season===feed.season)&&(side!==\"inverse\"||!b.seriesId||!feed.inverseSeriesId||b.seriesId===feed.inverseSeriesId)).sort((a,b)=>a.t-b.t),prior=daily.at(-1),base=prior?.c??rows[0][idx],vals=[base,...rows.map(r=>r[idx])],lo=Math.min(...vals),hi=Math.max(...vals),mid=(lo+hi)/2;\n // A small but economically meaningful minimum vertical scale prevents tiny feed fluctuations looking like dramatic swings.\n const pad=Math.max(.10,Math.abs(mid)*.0015,(hi-lo)*.13,(Math.abs(mid)*.005-(hi-lo))/2),max=Math.max(1,...arr.map(r=>Number.isFinite(r[vi])?r[vi]:0)),axis=sessionAxis(arr,idx,vi,start,end),{X}=axis,Y=v=>232-(v-lo+pad)/(hi-lo+2*pad)*194,V=n=>329-n/max*64;\n const baseLabel=prior?\"前觀測日末價 \"+sessionDate(prior.t).slice(0,5)+\" \"+sessionFmt(base):\"首筆觀測基準 \"+sessionDate(observedFirst)+\" \"+sessionFmt(base);\n if(desc)desc.textContent=selectedLabel+\" ｜ 價格實際觀測 \"+sessionDate(observedFirst)+\" – \"+sessionDate(observedLast)+\" ｜ \"+observedDays+\"/\"+sessionDays+\" 日有價格\"+(missingDays?\"，缺 \"+missingDays+\" 日\":\"\")+\" ｜ \"+baseLabel+\" ｜ 5分鐘快照\"+(gapCount?\"；中間缺觀測時段留白\":\"；缺資料留白\")+(axis.gaps.length?\"，超過2小時缺口以 // 壓縮（\"+axis.gaps.length+\" 處，非等距時間軸）\":\"\");\n box.append(sessionSVG(\"line\",{x1:58,x2:75,y1:15,y2:15,stroke:sessionUp,\"stroke-width\":2}),sessionSVG(\"line\",{x1:75,x2:92,y1:15,y2:15,stroke:sessionDown,\"stroke-width\":2}),sessionSVG(\"text\",{x:98,y:19,fill:\"#d3dce8\",\"font-size\":12},\"觀測價\"),sessionSVG(\"line\",{x1:174,x2:197,y1:15,y2:15,stroke:sessionMeanColor,\"stroke-width\":1.6}),sessionSVG(\"text\",{x:203,y:19,fill:sessionMeanColor,\"font-size\":12},\"觀測均價（等權，非 VWAP）\"),sessionSVG(\"line\",{x1:409,x2:432,y1:15,y2:15,stroke:\"#adbac9\",\"stroke-dasharray\":\"4 3\"}),sessionSVG(\"text\",{x:438,y:19,fill:\"#a8b9ce\",\"font-size\":12},\"基準 \"+sessionFmt(base)));\n for(let i=0;i<5;i++){const v=lo-pad+(hi-lo+2*pad)*i/4,y=Y(v);box.append(sessionSVG(\"line\",{x1:58,x2:848,y1:y,y2:y,stroke:\"#2d3a4b\"}),sessionSVG(\"text\",{x:48,y:y+4,fill:sessionPriceColor(v,base),\"text-anchor\":\"end\",\"font-size\":12},sessionFmt(v)))}\n const showDate=sessionDayStart(start)!==sessionDayStart(end);for(const t of axis.ticks){const x=X(t);box.append(sessionSVG(\"line\",{x1:x,x2:x,y1:32,y2:329,stroke:\"#253344\"}),sessionSVG(\"text\",{x,y:250,fill:\"#a8b9ce\",\"font-size\":12,\"text-anchor\":\"middle\"},showDate?sessionDate(t):sessionDate(t).slice(-5)))}\n // Mark the omitted wall-clock duration across both price and volume panels.\n for(const g of axis.gaps){\n  const l=X(g.from),r=X(g.to),x=(l+r)/2,diff=g.duration/sessionHour,label=diff>=24?(diff/24).toFixed(1)+\"日\":diff.toFixed(1)+\"時\";\n  box.append(sessionSVG(\"line\",{x1:x,x2:x,y1:32,y2:329,stroke:\"#637589\",\"stroke-dasharray\":\"2 5\",\"stroke-opacity\":.65,\"data-role\":\"session-gap\"}),sessionSVG(\"path\",{d:\"M\"+(x-7)+\",239 l5,-10 m3,10 l5,-10 M\"+(x-7)+\",334 l5,-10 m3,10 l5,-10\",stroke:\"#c2cedb\",\"stroke-width\":1.6,fill:\"none\",\"data-role\":\"session-break\"}),sessionSVG(\"text\",{x,y:37,fill:\"#a8b9ce\",\"font-size\":10,\"text-anchor\":\"middle\",\"paint-order\":\"stroke\",stroke:\"#17222f\",\"stroke-width\":3,\"data-role\":\"session-gap-label\"},\"缺 \"+label))\n }\n const segments=sessionSegments(rows,idx),runs=segments.flatMap(s=>sessionColoredRuns(s,base)),coord=p=>X(p[0])+\",\"+Y(p[1]);\n for(const run of runs){if(run.side===0)continue;const ps=run.points,c=run.side>0?sessionUp:sessionDown;box.append(sessionSVG(\"polygon\",{points:[X(ps[0][0])+\",\"+Y(base),...ps.map(coord),X(ps.at(-1)[0])+\",\"+Y(base)].join(\" \"),fill:c,\"fill-opacity\":.16,stroke:\"none\",\"data-role\":\"price-area\"}))}\n box.append(sessionSVG(\"line\",{x1:58,x2:848,y1:Y(base),y2:Y(base),stroke:\"#adbac9\",\"stroke-dasharray\":\"5 4\",\"data-role\":\"baseline\"}));\n for(const run of runs){const color=run.side>0?sessionUp:run.side<0?sessionDown:sessionNeutral;box.append(sessionSVG(\"polyline\",{points:run.points.map(coord).join(\" \"),fill:\"none\",stroke:color,\"stroke-width\":2.2,\"stroke-linejoin\":\"round\",\"stroke-linecap\":\"round\",\"data-role\":\"price-line\"}))}\n for(const seg of segments)if(seg.length===1)box.append(sessionSVG(\"circle\",{cx:X(seg[0][0]),cy:Y(seg[0][1]),r:2.8,fill:sessionPriceColor(seg[0][1],base),\"data-role\":\"price-point\"}));\n // Equal-weight mean of valid five-minute price snapshots inside the selected interval.\n // The gray path, like the price path, is discontinuous through missing intervals.\n const mean=sessionMeanRows(rows,idx);let meanPath=\"\",prev=null;\n for(const p of mean){meanPath+=(prev&&p[0]-prev[0]<=2*sessionStep?\" L\":\" M\")+coord(p);prev=p}\n box.append(sessionSVG(\"path\",{d:meanPath.trim(),fill:\"none\",stroke:sessionMeanColor,\"stroke-width\":1.45,\"stroke-linecap\":\"round\",\"stroke-linejoin\":\"round\",\"data-role\":\"observation-mean\"}));\n const hiRow=rows.reduce((a,b)=>b[idx]>a[idx]?b:a),loRow=rows.reduce((a,b)=>b[idx]<a[idx]?b:a);\n function mark(r,label,dy){const x=X(r[0]),y=Y(r[idx]),align=x>770?\"end\":\"start\",tx=align===\"end\"?x-7:x+7;\n  box.append(sessionSVG(\"circle\",{cx:x,cy:y,r:3.1,fill:sessionPriceColor(r[idx],base),stroke:\"#17222f\",\"stroke-width\":1.2,\"data-role\":\"extreme\"}),sessionSVG(\"text\",{x:tx,y:y+dy,fill:\"#e2edf6\",\"font-size\":12,\"text-anchor\":align,\"paint-order\":\"stroke\",stroke:\"#101821\",\"stroke-width\":3,\"stroke-linejoin\":\"round\"},label+\" \"+sessionFmt(r[idx])))\n }\n if(hiRow[idx]===loRow[idx])mark(hiRow,\"高低\", -9);else{mark(hiRow,\"高\", -9);mark(loRow,\"低\",14)}\n box.append(sessionSVG(\"line\",{x1:58,x2:848,y1:329,y2:329,stroke:\"#52657a\"}),sessionSVG(\"text\",{x:58,y:270,fill:\"#efc56c\",\"font-size\":12},\"觀測成交量（股）\"));\n const width=Math.max(1,Math.min(6,790*sessionStep/axis.span*.75));for(const r of arr)if(Number.isFinite(r[vi])&&r[vi]>0)box.append(sessionSVG(\"rect\",{x:X(r[0])-width/2,y:V(r[vi]),width,height:329-V(r[vi]),fill:\"#f0b94f\"}));\n const haveVolume=arr.some(r=>Number.isFinite(r[vi]));box.append(sessionSVG(\"text\",{x:48,y:333,fill:\"#a8b9ce\",\"font-size\":11,\"text-anchor\":\"end\"},\"0\"),sessionSVG(\"text\",{x:48,y:268,fill:\"#a8b9ce\",\"font-size\":11,\"text-anchor\":\"end\"},haveVolume?max:\"—\"),sessionSVG(\"text\",{x:848,y:350,fill:\"#a8b9ce\",\"font-size\":11,\"text-anchor\":\"end\"},haveVolume?\"認股＋同檔換倉，非對戰場次\":\"等待新版同步成交量\"));\n const last=rows.at(-1),meanByTime=new Map(mean),volumeSum=arr.reduce((s,r)=>s+(Number.isFinite(r[vi])?r[vi]:0),0),partialVolume=haveVolume&&arr.some(r=>!Number.isFinite(r[vi])),summary=\"末筆 \"+sessionDate(last[0])+\" ｜ \"+sessionFmt(last[idx])+\" 點 ｜ 高 \"+sessionFmt(hiRow[idx])+\" · 低 \"+sessionFmt(loRow[idx])+\" ｜ 觀測均價 \"+sessionFmt(mean.at(-1)[1])+\" ｜ 已記錄觀測量 \"+(haveVolume?volumeSum.toLocaleString(\"zh-TW\")+\" 股\"+(partialVolume?\"（部分）\":\"\"):\"—\");\n box.append(sessionSVG(\"circle\",{cx:X(last[0]),cy:Y(last[idx]),r:3.5,fill:sessionPriceColor(last[idx],base),stroke:\"#e2edf6\",\"stroke-width\":.75,\"data-role\":\"last-price\"}));if(hover)hover.textContent=summary;\n sessionHover={rows,arr,idx,vi,start,end,requestedStart,first,actualEnd,observedFirst,observedLast,missingDays,gapCount,X,axis,feed,mean};\n const observations=arr.filter(r=>Number.isFinite(r[idx])||Number.isFinite(r[vi])&&r[vi]>0);\n let selection=observations.length-1;\n const pointText=p=>sessionDate(p[0])+\" ｜ \"+sessionFmt(p[idx])+\" 點 ｜ 觀測均價 \"+sessionFmt(meanByTime.get(p[0]))+\" ｜ 觀測量 \"+(Number.isFinite(p[vi])?p[vi]+\" 股\":\"—\");\n const inspect=e=>{\n  const r=box.getBoundingClientRect();if(!(r.width>0))return;\n  let px=(e.clientX-r.left)*900/r.width;\n  // An SVG with a constrained height can have letterboxing. Use its own\n  // transform when available, rather than treating the outer CSS box as plot.\n  try{if(typeof box.createSVGPoint===\"function\"){const pt=box.createSVGPoint(),m=box.getScreenCTM();if(m){pt.x=e.clientX;pt.y=e.clientY;px=pt.matrixTransform(m.inverse()).x}}}catch{}\n  if(!Number.isFinite(px)||px<58||px>848)return;\n  const gap=axis.gapAt(px);if(gap){if(hover)hover.textContent=sessionDate(gap.from)+\" – \"+sessionDate(gap.to)+\" ｜ 缺觀測／壓縮時間缺口\";return}\n  const t=axis.unproject(px),p=observations.reduce((a,b)=>Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a),before=observations.findLast(r=>r[0]<=t),after=observations.find(r=>r[0]>=t),missing=before&&after&&after[0]-before[0]>2*sessionStep&&Math.abs(p[0]-t)>sessionStep/2;\n  if(hover)hover.textContent=missing||Math.abs(p[0]-t)>2*sessionStep?sessionDate(t)+\" ｜ 缺觀測\":pointText(p);selection=observations.indexOf(p)\n };\n box.onpointermove=e=>{if(e.pointerType!==\"touch\")inspect(e)};\n // Click/tap is intentional selection; touch scrolling remains native.\n box.onclick=inspect;\n box.onpointerleave=e=>{if(e?.pointerType!==\"touch\"&&hover)hover.textContent=summary};\n box.onkeydown=e=>{\n  const kind=e.key;if(![\"ArrowLeft\",\"ArrowRight\",\"Home\",\"End\"].includes(kind))return;\n  e.preventDefault();selection=kind===\"Home\"?0:kind===\"End\"?observations.length-1:Math.max(0,Math.min(observations.length-1,selection+(kind===\"ArrowLeft\"?-1:1)));\n  const p=observations[selection],message=pointText(p),sr=document.getElementById(\"sessionKeyboardStatus\");\n  if(hover)hover.textContent=message;if(sr)sr.textContent=message;\n  const wrap=document.getElementById(\"sessionScroll\");\n  if(wrap&&wrap.clientWidth>0&&wrap.scrollWidth>wrap.clientWidth){const offset=X(p[0])*box.getBoundingClientRect().width/900;if(offset<wrap.scrollLeft+30||offset>wrap.scrollLeft+wrap.clientWidth-30)wrap.scrollLeft=Math.max(0,offset-wrap.clientWidth/2)}\n };\n\n}\nfunction initSessionChart(){document.querySelectorAll(\"[data-session-days]\").forEach(b=>b.onclick=()=>{sessionDays=+b.dataset.sessionDays;document.querySelectorAll(\"[data-session-days]\").forEach(x=>x.classList.toggle(\"active\",x===b));renderSessionChart(sessionFeed,sessionSide);syncChartScroll()});document.querySelectorAll(\"[data-chart-jump]\").forEach(b=>b.onclick=()=>jumpChart(b.dataset.chartJump))}\n\n/* V19: desktop quote/K-line tabs and observed order-flow summary. No order book is fabricated. */\nlet marketViewMode=\"quote\";\nconst chartScrollKeys=new Map();\nfunction jumpChart(id){const box=$(id);if(box&&box.clientWidth>0&&box.scrollWidth>box.clientWidth)box.scrollLeft=box.scrollWidth-box.clientWidth}\nfunction syncChartScroll(){\n const id=marketViewMode===\"quote\"?\"sessionScroll\":\"historyScroll\",key=marketViewMode===\"quote\"?side+\":\"+sessionDays:side+\":\"+minutes+\":\"+rangeDays+\":\"+mode;\n const box=$(id);if(!box||!(box.clientWidth>0)||!(box.scrollWidth>box.clientWidth))return;\n // Start at latest on a new mobile chart. Periodic data refresh must not\n // steal the viewer's current swipe/scroll position.\n if(chartScrollKeys.get(id)!==key){chartScrollKeys.set(id,key);jumpChart(id)}\n}\nfunction marketURL(s,m){\n const u=new URL(location.href);\n if(/^\\/stock\\/(NAGI|NAGIR)$/i.test(u.pathname)){u.pathname=s===\"inverse\"?\"/stock/NAGIR\":\"/stock/NAGI\";u.searchParams.delete(\"instrument\")}else if(s===\"inverse\")u.searchParams.set(\"instrument\",\"inverse\");else u.searchParams.delete(\"instrument\");\n if(m===\"kline\")u.searchParams.set(\"view\",\"kline\");else u.searchParams.delete(\"view\");\n return u.pathname+u.search+u.hash;\n}\nfunction showMarket(s,m){\n side=s;marketViewMode=m;const title=$(\"marketTitle\");if(title)title.textContent=s===\"inverse\"?\"皓賢反1｜NAGIR\":\"皓賢正股｜NAGI\";for(const [id,which] of [[\"navNagi\",\"long\"],[\"navNagir\",\"inverse\"]]){const a=$(id);if(a){if(s===which)a.setAttribute(\"aria-current\",\"page\");else a.removeAttribute(\"aria-current\")}}\n const q=$(\"quoteView\"),k=$(\"klineView\"),qb=$(\"quoteTab\"),kb=$(\"klineTab\");if(!q||!k||!qb||!kb)return;\n q.hidden=m!==\"quote\";k.hidden=m!==\"kline\";qb.classList.toggle(\"active\",m===\"quote\");kb.classList.toggle(\"active\",m===\"kline\");qb.setAttribute(\"aria-selected\",String(m===\"quote\"));kb.setAttribute(\"aria-selected\",String(m===\"kline\"));\n for(const [id,v] of [[\"mobileQuote\",\"quote\"],[\"mobileKline\",\"kline\"]]){const a=$(id);if(!a)continue;a.href=marketURL(s,v);if(m===v)a.setAttribute(\"aria-current\",\"page\");else a.removeAttribute(\"aria-current\")}\n}\nfunction navigateMarket(s,m){\n if(s===side&&m===marketViewMode)return;\n history.pushState(null,\"\",marketURL(s,m));showMarket(s,m);render();\n}\nfunction readMarketLocation(){\n const p=new URLSearchParams(location.search);showMarket(new URL(location.href).pathname.toUpperCase()===\"/STOCK/NAGIR\"?\"inverse\":new URL(location.href).pathname.toUpperCase()===\"/STOCK/NAGI\"?\"long\":p.get(\"instrument\")===\"inverse\"?\"inverse\":\"long\",p.get(\"view\")===\"kline\"?\"kline\":\"quote\");render();\n}\nfunction initMarketView(){\n $(\"quoteTab\").onclick=()=>navigateMarket(side,\"quote\");$(\"klineTab\").onclick=()=>navigateMarket(side,\"kline\");\n for(const [id,v] of [[\"mobileQuote\",\"quote\"],[\"mobileKline\",\"kline\"]]){const a=$(id);if(a)a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();navigateMarket(side,v);window.scrollTo({top:0,behavior:\"smooth\"})}}\n window.addEventListener(\"popstate\",readMarketLocation);readMarketLocation();\n}\nfunction renderSupport(s,side){\n const panel=$(\"supportPanel\"),k=side===\"inverse\"?\"NAGIR\":\"NAGI\",data=s?.symbols?.[k];if(!data||s.enabled!==true){panel.hidden=true;return}panel.hidden=false;\n const fresh=Date.now()-s.at<=120000&&Date.now()>=s.at-10000;\n set(\"supportStatus\",fresh?(s.listening?\"應援監聽中\":\"暫停接收應援\"):\"末次應援觀測／未更新\");\n set(\"supportUp\",count(data.up));set(\"supportDown\",count(data.down));\n set(\"supportEffectLabel\",k===\"NAGI\"?\"應援調整估計\":\"觀眾淨人氣\");\n const effect=k===\"NAGI\"?data.adjustment*100:data.pressure*100;\n set(\"supportEffect\",fresh?sg(effect):\"—\",cls(effect));\n set(\"supportNote\",(k===\"NAGI\"?\"應援影響正股人氣，價格實際反映受合計人氣限幅約束；非成交、不可換回點數。\":\"反1的應援僅顯示人氣，不改變其反向追蹤計價。\")+\" 每帳號每檔24小時冷卻，24小時衰減、每週重置；下一次重置 \"+tw(s.nextReset)+\"。\");\n}\nfunction renderMarketStats(d,side){\n if(!d)return;\n const get=id=>document.getElementById(id),put=(id,val)=>{const n=get(id);if(n)n.textContent=val},fmt=n=>Number.isFinite(n)?n.toFixed(2):\"—\",num=n=>Number.isFinite(n)?n.toLocaleString(\"zh-TW\"):\"—\";\n const t=Number.isFinite(d.quoteAt)?d.quoteAt:d.observedAt,day=Number.isFinite(t)?Math.floor((t+28800000)/86400000)*86400000-28800000:null,bar=(d.daily||[]).filter(b=>b.side===side&&b.t===day).at(-1);\n put(\"marketTime\",Number.isFinite(d.observedAt)?new Intl.DateTimeFormat(\"zh-TW\",{timeZone:\"Asia/Taipei\",hour:\"2-digit\",minute:\"2-digit\",second:\"2-digit\",hourCycle:\"h23\"}).format(new Date(d.observedAt)):\"—\");put(\"marketOpen\",fmt(bar?.o));put(\"marketHigh\",fmt(bar?.h));put(\"marketLow\",fmt(bar?.l));put(\"marketAmplitude\",bar?.o>0?fmt((bar.h-bar.l)/bar.o*100)+\"%\":\"—\");\n const v=d[side]||{},buy=Number.isFinite(v.buy)?v.buy:null,sell=Number.isFinite(v.sell)?v.sell:null,total=buy!==null&&sell!==null?buy+sell:null;put(\"marketVolume\",num(v.volume));put(\"marketBuy\",num(buy)+\" 股\");put(\"marketSell\",num(sell)+\" 股\");\n const strip=get(\"marketFlowStrip\"),b=get(\"marketBuyBar\"),s=get(\"marketSellBar\");if(strip&&b&&s){strip.classList.toggle(\"empty-flow\",!(total>0));b.setAttribute(\"style\",\"width:\"+(total>0?(buy/total*100)+\"%\":\"0%\"));s.setAttribute(\"style\",\"width:\"+(total>0?(sell/total*100)+\"%\":\"0%\"));b.textContent=total>0?(buy/total*100).toFixed(1)+\"%\":\"\";s.textContent=total>0?(sell/total*100).toFixed(1)+\"%\":\"\"}\n put(\"marketFlowNote\",total===0?\"本日尚無認股／轉倉成交\":total===null?\"等待成交資料\":\"實際觀測流入／流出占比（非委託簿）\");\n}\nfunction marketChangeText(price,pct){\n if(!Number.isFinite(price)||!Number.isFinite(pct)||1+pct/100<=0)return \"—\";\n const base=price/(1+pct/100),diff=price-base,sign=n=>Math.abs(n)<.005?\"0.00\":(n>0?\"+\":\"\")+n.toFixed(2);\n return (pct>0?\"▲ \":pct<0?\"▼ \":\"\")+sign(diff)+\" (\"+sign(pct)+\"%)\";\n}\n\ndocument.querySelectorAll(\"[data-history-days]\").forEach(b=>b.onclick=()=>{rangeDays=+b.dataset.historyDays;minutes=1440;document.querySelectorAll(\"[data-history-days]\").forEach(x=>x.classList.toggle(\"active\",x===b));document.querySelectorAll(\"[data-min]\").forEach(x=>x.classList.toggle(\"active\",+x.dataset.min===1440));render()});initMarketView();initSessionChart();load();setInterval(load,15000)\n</script></html>\n";
const HOLDERS_PAGE="<!doctype html><html lang=\"zh-Hant\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\"><title>爐石交易所｜我的帳戶 V33.8</title>\n<style>:root{color-scheme:dark;font:16px/1.6 system-ui,\"Noto Sans TC\",sans-serif;background:#172536;color:#edf4ff}*{box-sizing:border-box}body{max-width:1100px;margin:30px auto;padding:20px}a{color:#8ecbff;text-decoration:none}header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}h1{font-size:28px;margin:0}.muted{color:#a8b8cd}.panel{background:#213345;border:1px solid #304157;border-radius:12px;padding:22px;margin-top:18px}button,input{font:inherit;padding:12px 16px;border:1px solid #496680;border-radius:8px}button{cursor:pointer;background:#9146ff;color:white;font-weight:700}button:disabled{opacity:.55;cursor:default}input{background:#172536;color:#edf4ff;max-width:100%}.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.card{background:#111b26;border:1px solid #304157;border-radius:10px;padding:15px}.number{font-size:26px;font-weight:800;font-variant-numeric:tabular-nums}.up{color:#ff627b}.down{color:#36cda4}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;white-space:nowrap}td,th{text-align:right;padding:10px;border-bottom:1px solid #304157}td:first-child,th:first-child{text-align:left}details{margin-top:15px}summary{cursor:pointer;color:#a9c9ef}#status{min-height:26px} @media(max-width:650px){body{padding:12px}.grid{grid-template-columns:1fr}.panel{padding:15px}}/* Large, same-site mobile navigation. Does not intercept system Back. */\n.mobile-site-nav{display:none}\n@media(max-width:720px){\n body{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}\n .mobile-site-nav{position:fixed;z-index:30;bottom:0;left:0;right:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));background:#111b26;border-top:1px solid #34465b;box-shadow:0 -5px 22px #05091288}\n .mobile-site-nav a{min-height:48px;display:flex;align-items:center;justify-content:center;border-radius:8px;color:#b9cbe0;text-decoration:none;font-size:15px;font-weight:700;text-align:center;border:1px solid #34465b;background:#1b2735}\n .mobile-site-nav a[aria-current=\"page\"]{color:#fff;background:#345474;border-color:#6e9fc7}\n .mobile-site-nav a:focus-visible{outline:2px solid #a9c9ef;outline-offset:2px}\n}\n\n.holder-back{display:inline-flex;align-items:center;min-height:44px;padding:8px 15px;border-radius:8px;border:1px solid #496680;background:#203247;font-weight:700}\n.performance-grid{grid-template-columns:repeat(2,minmax(0,1fr));margin:12px 0}.performance-card{border-color:#496680;background:linear-gradient(135deg,#1d2d3c,#111b26);padding:18px}.performance-card .number{font-size:clamp(24px,4vw,36px)}.performance-card .return{font-weight:800;font-size:20px;margin:0 0 6px}.performance-card .performance-detail{font-variant-numeric:tabular-nums}.performance-note{font-size:14px;line-height:1.6}#performanceMonth td{font-variant-numeric:tabular-nums}#performanceMonth td:nth-child(2),#performanceMonth td:last-child{white-space:normal;min-width:130px}#performance .performance-title{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}#performance .performance-title h3{margin-bottom:0}\n@media(max-width:650px){.performance-grid{grid-template-columns:1fr}.performance-card{padding:16px}.performance-note{font-size:14px}}\n\n[hidden]{display:none!important}.account-header-actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.account-header-actions [hidden]{display:none!important}.account-switch{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:18px 0}.account-switch[hidden]{display:none!important}.account-switch button{font-size:16px;min-height:46px;background:#182534;border:1px solid #425b76;color:#d7e8f8;border-radius:9px;font-weight:700}.account-switch button[aria-pressed=true]{background:#2e4b65;border-color:#69b9ed;color:#fff}.paper-panel{border-color:#5c697e;background:linear-gradient(140deg,#1b2738,#131c29)}.paper-header{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}.paper-header h2{margin:4px 0}.paper-badge{font-size:12px;letter-spacing:.08em;font-weight:700;color:#f9ca76}.paper-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:18px 0}.paper-cards .number{font-size:clamp(19px,2.3vw,27px)}.paper-ticket{padding:18px;border:1px solid #415670;border-radius:12px;background:#111b26}.paper-ticket h3{margin:0 0 8px}.paper-fields{display:grid;grid-template-columns:2fr 1fr;gap:12px;margin:16px 0}.paper-fields label{display:grid;gap:6px;color:#b8c9dc;font-size:14px}.paper-fields select,.paper-fields input{min-width:0;width:100%;padding:12px;background:#172537;color:#edf4ff;border:1px solid #4d6986;border-radius:8px;font:inherit}.paper-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.paper-buy{background:#a52949;border-color:#e36c83}.paper-sell{background:#08765d;border-color:#40bda0}.paper-muted{background:#22364c;border-color:#536f8d}.paper-preview{margin-top:16px;padding:16px;border:1px solid #d7b563;border-radius:10px;background:#233143}.paper-preview p{margin:5px 0}.paper-preview .paper-actions{grid-template-columns:1fr 1fr;margin-top:14px}.paper-panel table td{font-variant-numeric:tabular-nums}.paper-panel button:focus-visible{outline:2px solid #a9c9ef;outline-offset:2px}@media(max-width:650px){body{margin:6px auto;padding:10px;padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}header{gap:8px;align-items:center;margin-bottom:6px}header h1{font-size:20px;margin:0}header .muted{font-size:12px}.account-header-actions{gap:6px}.holder-back{padding:5px 9px;min-height:32px;font-size:12px}.account-header-actions button{font-size:12px;min-height:32px;padding:5px 9px}.account-switch{margin:10px 0;gap:7px}.account-switch button{min-height:41px;font-size:13px}.paper-header{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center}.paper-badge{font-size:10px;letter-spacing:0}.paper-header h2{margin:2px 0}.paper-header h2{font-size:21px}.paper-header #paperRefresh{font-size:12px;padding:8px}.paper-panel{padding:12px}.paper-panel>p{font-size:12px;line-height:1.45;margin:6px 0}#paperBody:not([hidden]){display:flex;flex-direction:column}#paperBody .paper-ticket{order:-1}.paper-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.paper-actions{grid-template-columns:1fr 1fr}.paper-fields{grid-template-columns:1fr}.paper-ticket{padding:12px}.paper-cards .card{padding:10px}.paper-cards .number{font-size:18px}}\n.recognition-panel{margin-top:22px;border-color:#9b8254}.recognition-panel .paper-header h3{margin:3px 0}.rec-actions{grid-template-columns:repeat(3,minmax(0,1fr));margin-top:12px}@media(max-width:650px){.rec-actions{grid-template-columns:1fr}.recognition-panel .holder-back{width:100%;justify-content:center}}\n.margin-panel{margin:18px 0;border-color:#687b91;padding:16px}.margin-panel summary{cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.margin-panel summary strong{font-size:17px}.margin-state{font-size:12px;border:1px solid #496781;background:#1b2f43;border-radius:999px;padding:5px 9px}.margin-panel .margin-rules{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:18px 0}.margin-rules span{font-size:12px;padding:7px;background:#1c2d3d;border-radius:7px;line-height:1.4;color:#dce9f7}.margin-risk-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:18px 0}.margin-risk-grid .card{min-width:0;padding:16px}.margin-risk-grid .number{font-size:20px}.margin-risk-grid .muted{font-size:12px;overflow-wrap:anywhere}.margin-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:end;padding:13px 0}.margin-form label{display:grid;gap:6px;color:#b8c9dc;font-size:13px}.margin-form input,.margin-form select{min-width:0;width:100%;padding:10px;background:#172537;color:#edf4ff;border:1px solid #4d6986;border-radius:8px;font:inherit;min-height:42px}.margin-panel h3{margin-top:15px}.margin-warn{color:#ffc2a9!important;border-color:#e98768!important}.margin-panel .paper-preview .paper-actions{margin-top:12px}.margin-panel .scroll{margin-bottom:15px}@media(max-width:650px){.margin-panel{padding:12px}.margin-panel summary strong{font-size:15px}.margin-risk-grid{grid-template-columns:1fr;gap:14px}.margin-form{grid-template-columns:1fr;gap:10px}.margin-risk-grid .number{font-size:18px}.margin-panel>p{font-size:12px}.margin-form button{width:100%}}\n\n.balance-hero{border:1px solid #d5af5c;border-radius:12px;background:linear-gradient(135deg,#29364a,#1a2230);padding:16px 18px;margin:12px 0}.balance-hero strong{font-size:clamp(26px,5vw,42px);display:block;color:#f2d597;line-height:1.3;font-variant-numeric:tabular-nums}.balance-hero .muted{font-size:14px}@media(max-width:650px){.balance-hero{padding:14px}.balance-hero strong{font-size:30px}}\n\n.practice-link{margin:5px 0 18px}.practice-link a{border-color:#5e6b7f;background:transparent;color:#b7c8dc}.trade-holding{padding:12px;border-radius:8px;background:#203348;margin:12px 0}.paper-ticket .paper-buy:disabled,.paper-ticket .paper-sell:disabled{cursor:not-allowed;opacity:.55}\n.account-switch{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.account-switch button{min-height:46px;text-wrap:balance}.exchange-head{display:flex;gap:20px;align-items:stretch;justify-content:space-between;margin:20px 0}#bookEstimate{color:#ffe0a2;font-size:14px;line-height:1.6;margin:10px 0}#bookMode{font-size:14px}\n#tradeBody .book-side button{padding:9px 4px;min-width:0;font-size:16px;font-weight:650}\n.ticket-best{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;font-variant-numeric:tabular-nums}\n.ticket-best>div{display:flex;align-items:baseline;justify-content:space-between;gap:2px 5px;flex-wrap:wrap;min-width:0;border-bottom:1px solid #40536b;padding:0 0 7px;color:#b4c6d9;font-size:13px}\n.ticket-best b,.ticket-best small{overflow-wrap:anywhere}\n.ticket-best b{font-size:17px}\n.ticket-best small{flex-basis:100%;text-align:right;font-size:13px}\n#bookWait{margin:0;font-size:14px;color:#ffda93;line-height:1.5}\n#bookHint,#bookDepthGuide{font-size:14px;line-height:1.6;margin:5px 0 0}\n#bookRisk,#bookConstraint{font-size:14px;margin:0;line-height:1.65}\n#bookRisk{border-left:3px solid #e7b75d;padding:8px 12px;color:#ffdea0;background:#242c38}\n#bookConstraint{margin-bottom:12px;color:#ffcf84}\n.ticket-summary div[hidden]{display:none}\n.ticket-summary b{overflow-wrap:anywhere;text-align:right;min-width:0}\n.ticket-summary span{flex:none}\n#bookConfirmBox,#bookConfirmBox p,#availableRunes,#reportOpenCount,#shortTotals{min-width:0;overflow-wrap:anywhere}\n#shortSection h3{margin:0}\n#shortSection p{margin:5px 0}\n#shortSection .hold-card{border-left:3px solid #80bde5}\n#shortSection .hold-card button{min-height:44px;font-size:15px}\n#shortSection .hold-card small{font-size:14px}\n#shortSection .hold-card b{font-variant-numeric:tabular-nums}\n#shortSection .hold-card button:disabled{opacity:.55}\n@media(max-width:420px){#tradeBody .book-side button{font-size:15px}.ticket-summary div{gap:8px}}\n#bookRef{margin:5px 0 0;line-height:1.6}#bookRangeWarning{color:#ffcf84;font-size:14px;line-height:1.5}#bookPrice[aria-invalid=true]{border-color:#ffcf84}\n.exchange-head h2{font-size:clamp(22px,3vw,30px)}.quote-last{text-align:right;display:grid;align-content:center;min-width:155px}.quote-last span,.quote-last small{color:#a4b9cb;font-size:12px}.quote-last b{font-size:30px;color:#f2d597;line-height:1.2;font-variant-numeric:tabular-nums}.exchange-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);gap:22px}.exchange-card{background:#131e2a;border:1px solid #40536b;border-radius:12px;padding:20px;min-width:0;overflow:hidden}.exchange-card h3{margin:0;font-size:20px}.book-fields{display:grid;gap:16px;margin:18px 0}.book-fields label{display:grid;gap:7px;font-size:14px;color:#bacbdf}.book-fields select,.report-filter select,.stepper input{font:inherit;background:#202d3e;color:white;border:1px solid #53708d;border-radius:8px;padding:12px;min-width:0;width:100%;min-height:45px}.book-side,.subtabs,.actions-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.book-side button,.subtabs button{min-height:46px;background:#223248;border:1px solid #40536b;color:#d6e5f5;border-radius:8px}.book-side #bookCover[aria-pressed=true],.book-side #bookBuy[aria-pressed=true]{background:#a32b46;border-color:#ed7990;color:white}.book-side #bookShort[aria-pressed=true],.book-side #bookSell[aria-pressed=true]{background:#0b755e;border-color:#4bc79e;color:white}.subtabs button[aria-pressed=true]{background:#2b526c;border-color:#71b7e3;color:white}.book-static{display:grid;grid-template-columns:1fr 1fr;gap:12px}.book-static span{text-align:center;padding:9px;border-radius:7px;background:#223248;color:#c5d4e4}.stepper{display:grid;grid-template-columns:46px minmax(0,1fr) 46px;gap:6px}.stepper input{text-align:center;font-size:19px;font-weight:700}.stepper button,.book-depth button{min-height:44px;background:#223248;color:#e4efff;border-color:#4d6480}.ticket-summary{display:grid;gap:9px;border-top:1px solid #40536b;padding:15px 0 18px}.ticket-summary div{display:flex;gap:15px;justify-content:space-between;align-items:center}.ticket-summary span{font-size:13px;color:#afc1d3}.ticket-summary b{font-variant-numeric:tabular-nums}.primary-order{width:100%;min-height:50px;background:#a32b46;color:white;border-color:#f07990;font-weight:750}.primary-order.sell{background:#08745c;border-color:#47d3a1}.primary-order:disabled{opacity:.5;cursor:not-allowed}.depth-head,.depth-row{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:7px;text-align:center;align-items:center;padding:10px 0;border-bottom:1px solid #35465a;font-variant-numeric:tabular-nums}.depth-head{font-size:12px;color:#a7bacb}.depth-row span,.depth-row button{min-width:0;overflow-wrap:anywhere;font-size:15px}.depth-row button{border:0;background:transparent;padding:5px 2px;font-weight:750}.depth-row button[disabled]{opacity:.5}.depth-buy{color:#ff687e!important}.depth-sell{color:#4bdca7!important}.depth-meter{position:relative;display:block;isolation:isolate}.depth-meter b{position:absolute;z-index:-1;inset:3px 0;background:#853951;border-radius:5px;opacity:.6}.depth-meter.ask b{background:#167d65}.depth-meter span{position:relative}.exchange-section-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px}.exchange-section-head button{flex:0 0 auto}.spaced-heading{margin-top:22px!important;margin-bottom:10px!important}.compact-table{min-width:0!important;width:100%}.report-filter{display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:18px 0}.report-filter label{display:flex;align-items:center;gap:9px}.report-filter select{width:auto;min-width:150px}.report-table{display:grid;gap:10px;margin:16px 0}.report-row{display:grid;grid-template-columns:1.1fr 1fr 1fr 1fr auto;gap:12px;align-items:center;border:1px solid #40536b;border-radius:9px;padding:13px;background:#1d2b3d;min-width:0}.report-row>div{min-width:0;display:grid;gap:3px}.report-row b{font-size:15px;overflow-wrap:anywhere}.report-row small{font-size:12px;color:#a9bdce}.report-row button{padding:8px;min-width:65px;background:#283a51;color:#e7f2ff}.empty-report{text-align:center;padding:32px;color:#9db1c4;border:1px dashed #3a5068;border-radius:9px}.portfolio-balance{border:1px solid #40536b;border-radius:11px;background:#1b2a3a;padding:16px;margin:16px 0}.portfolio-balance div{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #3c4e64}.portfolio-balance div:last-child{border-bottom:0}.portfolio-balance span{color:#aabcce}.portfolio-balance strong{font-variant-numeric:tabular-nums}.holdings-list{display:grid;gap:10px;margin:14px 0}.hold-card{display:grid;grid-template-columns:1.1fr 1fr 1fr 1fr;gap:14px;align-items:center;padding:16px;border:1px solid #40536b;background:#1b2a3a;border-radius:9px}.hold-card div{min-width:0;display:grid;gap:4px}.hold-card small{color:#9db1c4;font-size:12px}.hold-card b{overflow-wrap:anywhere}.hold-card button{padding:6px 8px;min-height:36px;margin-top:6px;background:#273b52}.practice-link{margin-bottom:12px}.archived-form{display:none!important}@media(max-width:850px){.exchange-grid{grid-template-columns:1fr;gap:18px}.exchange-card{padding:16px}.account-switch{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.report-row{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.report-row button{grid-column:1/-1;min-height:40px}.hold-card{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.exchange-head{gap:12px}.quote-last{min-width:120px}.quote-last b{font-size:24px}}@media(max-width:480px){.exchange-card{padding:12px}.depth-row span,.depth-row button{font-size:13px}.stepper{grid-template-columns:44px minmax(0,1fr) 44px}.report-filter label{width:100%;justify-content:space-between}.book-fields{gap:13px}.book-side,.subtabs,.actions-two{gap:8px}.account-switch button{font-size:13px}.hold-card b{font-size:15px}.quote-last b{font-size:22px}}\n\n.account-sheet{border:1px solid #40536b;padding:20px;background:#142131;border-radius:12px;margin:18px 0 22px}.sheet-totals{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:14px 0}.sheet-totals>div{padding:14px;border:1px solid #3b5269;border-radius:10px;background:#203044;min-width:0;display:grid;gap:8px;align-content:start}.sheet-totals span{font-size:13px;color:#b5c9db;line-height:1.35;text-wrap:balance}.sheet-totals b{font-size:clamp(19px,2.5vw,29px);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;line-height:1.2}.sheet-totals .sheet-net{border-color:#d0a756}.sheet-status{padding:10px 13px;border:1px solid #40536b;border-radius:8px}.sheet-status.sheet-risk{background:#31292b;border-color:#d79b71;color:#ffd7b8}.sheet-details{margin-top:14px}.sheet-details summary{cursor:pointer;color:#d8e7f3;font-weight:700;padding:8px 0}.sheet-columns{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;padding:10px 0}.sheet-columns>div{border:1px solid #3d536a;padding:12px;border-radius:10px;background:#1a2838;min-width:0}.sheet-columns h3{font-size:16px;margin:0 0 8px}.sheet-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid #364b60;font-size:13px;line-height:1.4}.sheet-row:last-child{border:0}.sheet-row span{color:#aebfd0;overflow-wrap:anywhere}.sheet-row b{font-size:14px;font-variant-numeric:tabular-nums;text-align:right}.sheet-row .pending{color:#e8c389}\n@media(max-width:650px){.account-sheet{padding:14px}.sheet-totals{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.sheet-totals b{font-size:clamp(16px,4.5vw,23px)}.sheet-columns{grid-template-columns:1fr;gap:13px}.sheet-totals>div{padding:11px}.sheet-row{font-size:13px}}\n\n/* Keep each mark and its product together, including at narrow phone widths. */\n.account-sheet .exchange-section-head{flex-wrap:wrap}\n.account-sheet h2,#sheetTime{margin:0}\n#sheetTime{font-size:13px;font-variant-numeric:tabular-nums}\n#brokerStatus{color:#afdbf7;line-height:1.55;margin:.65rem 0;font-size:14px}\n#brokerStatus.pending{color:#f9d197;border-inline-start:3px solid #e3b36b;padding-inline-start:12px}\n.sheet-totals>div{container-type:inline-size}\n.sheet-totals span{font-weight:600;word-break:keep-all}\n.sheet-totals b{font-size:clamp(16px,15.5cqi,29px);letter-spacing:-.025em}\n.sheet-totals:has(.sheet-long) b,.sheet-totals b.sheet-long{font-size:clamp(14px,12.5cqi,24px)}\n.sheet-totals b.sheet-pending-value{font-size:17px;color:#d5bf91}\n.sheet-status{line-height:1.55;font-size:14px;text-wrap:pretty}\n.sheet-status.sheet-pending{padding:15px 16px;border-color:#927344;background:#302c24;color:#ffe1a1}\n.sheet-pending .sheet-notice-head{display:flex;align-items:baseline;justify-content:space-between;gap:4px 16px;flex-wrap:wrap}\n.sheet-pending #sheetStatus{font-size:16px;font-weight:700}\n#sheetScope{font-size:14px;color:#eddbbc}\n.sheet-pending #sheetStatus,#sheetScope,.sheet-source-caption{word-break:keep-all;text-wrap:balance}\n.sheet-source-caption{display:block;font-size:13px;margin-top:12px;color:#eddbbc;font-weight:600}\n.sheet-symbols{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;padding:0;margin:10px 0 0}\n.sheet-symbols li{display:grid;justify-items:center;align-content:center;gap:2px;white-space:nowrap;border-radius:7px;padding:7px 4px;background:#463d2e;border:1px solid #635339;color:#ffebb9;font-size:14px;line-height:1.5}\n.sheet-symbols b{font-variant-numeric:tabular-nums;color:#fff6e1;font-size:16px}\n.sheet-symbols.sheet-missing li{border-style:dashed;background:transparent}\n.sheet-status .sheet-warning{color:#ffc6af;font-weight:700;margin-top:10px}\n@media(min-width:561px) and (max-width:1000px){.sheet-symbols{grid-template-columns:repeat(auto-fit,minmax(126px,1fr))}}\n@media(max-width:850px){.sheet-totals{grid-template-columns:repeat(2,minmax(0,1fr))}}\n@media(max-width:560px){\n .account-sheet{padding:12px}\n .account-sheet .exchange-section-head{gap:8px}\n .account-sheet h2{font-size:21px}\n #sheetRefresh{font-size:14px;min-height:44px;padding:8px 10px}\n .sheet-totals{gap:8px;margin:12px 0}\n .sheet-totals>div{padding:10px;gap:6px}\n .sheet-status.sheet-pending{padding:12px}\n .sheet-symbols{grid-template-columns:minmax(0,1fr);gap:0}\n .sheet-symbols li{font-size:14px;display:flex;justify-content:space-between;align-items:center;text-align:left;padding:5px 0;border:0;border-top:1px solid #625338;border-radius:0;background:transparent}\n .sheet-symbols.sheet-missing{grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:4px}\n .sheet-symbols.sheet-missing li{justify-content:center}\n .sheet-pending #sheetStatus{font-size:15px}\n #sheetScope{font-size:13px}\n}\n@media(max-width:350px){.sheet-totals,.sheet-symbols{grid-template-columns:minmax(0,1fr)}}\n.sheet-columns{align-items:start;gap:16px}.sheet-detail-toolbar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:4px 0 8px}.sheet-detail-toggle{display:flex;align-items:center;gap:6px;font-size:13px;color:#c3d2df;cursor:pointer}.sheet-detail-toggle input{width:auto;min-height:0;accent-color:#ddb86e}.sheet-row{padding:8px 0}.sheet-row small{display:block;font-size:12px;color:#b6c1cd}.sheet-none{padding:8px 0;color:#adc0d2;font-size:13px}@media(max-width:650px){.sheet-detail-toolbar{gap:6px;align-items:flex-start}.sheet-columns{gap:12px}.sheet-detail-toggle{font-size:13px}}\nheader .exchange-brand{display:inline-flex;align-items:center;gap:8px;color:#eef5ff;font-size:16px;font-weight:700;text-decoration:none;margin-bottom:5px}header .exchange-brand,.exchange-brand:hover,.exchange-brand:active,.exchange-brand:focus-visible,.exchange-brand span{text-decoration:none!important}.exchange-brand:hover .exchange-emblem{filter:brightness(1.22) drop-shadow(0 0 5px #80c8ff70)}.exchange-brand:hover .exchange-words,.exchange-brand:hover>span{color:#d5eaff}.exchange-brand{cursor:pointer}header .exchange-brand:focus-visible{outline:2px solid #a9c9ef;outline-offset:4px}\n#pbCapital.cap-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.7rem 1rem;background:#101f31;border:1px solid #314358;border-radius:12px;padding:14px 16px;margin:14px 0;text-align:left;color:#edf5ff;line-height:1.5}\n#pbCapital.cap-strip span,#pbCapital.cap-strip small{display:block;color:#b2c6dc;font-size:13px;font-weight:400}\n#pbCapital.cap-strip b{display:block;font-size:clamp(14px,1.6vw,18px);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}\n#pbCapital .cap-stage{display:flex;justify-content:flex-start;align-items:center;flex-wrap:wrap;gap:7px 10px;grid-column:1/-1;padding:0 0 10px;margin:0;border-bottom:1px solid #314358;background:none}\n#pbCapital .cap-stage strong{font-size:1rem}\n#pbCapital .cap-stage span{border:1px solid #496682;border-radius:6px;background:#20344a;padding:2px 8px;color:#bde2ff;font-size:.875rem}\n#pbCapital time{font-size:.875rem;color:#bdd1e6;margin-left:auto;font-variant-numeric:tabular-nums}\n#pbCapital.cap-strip div>span,#pbCapital.cap-strip p,#pbCapital.cap-strip small{font-size:.875rem;color:#b9ccdf;line-height:1.5}\n#pbCapital.cap-strip p{margin:10px 0}\n@media(max-width:740px){#pbCapital time{width:100%;margin-left:0}}\n\n#pbCapital.cap-strip small{grid-column:1/-1;font-size:12px;border-top:1px solid #273b52;padding-top:8px}\n@media(max-width:740px){#pbCapital.cap-strip{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:12px}}\n</style>\n<body><header><div><a class=\"exchange-brand\" href=\"https://hs-global-indices.chi860528.workers.dev/\" title=\"返回交易所大廳\"><svg class=\"exchange-emblem\" width=\"34\" height=\"34\" viewBox=\"0 0 36 36\" fill=\"none\" aria-hidden=\"true\"><path d=\"M18 2 31 9l3 14-10 11H12L2 23 5 9Z\" fill=\"#263445\" stroke=\"#e7b75d\" stroke-width=\"2.2\"/><path d=\"M18 6 27 11l3 10-8 9h-8l-8-9 3-10Z\" fill=\"#123b63\" stroke=\"#b9863a\" stroke-width=\"1.5\"/><path d=\"M25 13c-3.8-5.3-12.7-3.4-13.5 3.2-.8 6.6 6.1 10 10.7 6.8 3.3-2.3 2.4-7.3-.6-8.3-3-1-5.4 1.9-3.9 4.2\" stroke=\"#8bd9ff\" stroke-width=\"2.8\" stroke-linecap=\"round\"/><path d=\"m18 2 3 5-3 3-3-3Z\" fill=\"#fbe2a0\"/></svg><span>爐石全球交易所</span></a><h1>我的帳戶</h1><div class=\"muted\">西陵珩 · 正式帳戶</div></div><div class=\"account-header-actions\"><button id=\"accountLogout\" type=\"button\" hidden>登出</button></div></header>\n<section id=\"sessionPanel\" class=\"panel\"><p id=\"sessionMessage\" role=\"status\" class=\"muted\">正在確認登入狀態…</p><button id=\"sessionRetry\" type=\"button\" hidden>重試</button></section>\n<section id=\"loginPanel\" class=\"panel\" hidden><h2>登入交易所帳戶</h2><p>使用 Twitch 登入正式交易所帳戶。登入後 24 小時內，在同一個瀏覽器切換頁面或重新整理都能直接查看持股。使用共用裝置時，離開前請登出。</p><div class=\"row\"><button id=\"login\" disabled>使用 Twitch 登入</button><button id=\"clear\" hidden>清除本次查詢</button></div><details hidden><summary>無法登入？使用個人查詢碼</summary><p class=\"muted\">向主播私下取得自己的查詢碼（不是主播行情配對碼）。</p><form id=\"form\" class=\"row\"><input id=\"code\" type=\"password\" autocomplete=\"off\" placeholder=\"NAGI- 個人查詢碼\" required><button>查詢持股</button></form></details><p id=\"status\" role=\"status\" class=\"muted\">正在讀取同步狀態…</p><a class=\"holder-back\" href=\"/practice\" target=\"_blank\" rel=\"noopener\">先試用獨立模擬單練習場 ↗</a></section>\n<section id=\"result\" class=\"panel\" hidden><h2>歷史認股紀錄（非現行交易部位）</h2><p id=\"time\" class=\"muted\"></p><div id=\"performance\" hidden><div class=\"performance-title\"><h3>個人績效</h3><span id=\"performanceStatus\" class=\"muted\"></span></div><div class=\"grid performance-grid\" id=\"performanceCards\"></div><p class=\"muted performance-note\">累計＝已實現換邊觀測＋現有持倉觀測。報酬率分母是可比較累計成本，含換邊轉入的新成本，並非基金報酬。未可估部位保留原股數及成本，不當作 0。</p><h3>賽季月報</h3><p class=\"muted performance-note\">各期依賽季切換的最後實際有效行情關帳，不重置持股數量或原始成本。下期以已記錄的同基期關帳價格標記期初持倉；加上當期新認股及換邊成本計算績效。無關帳或不同基期資料時，顯示部分可估。</p><div class=\"scroll\"><table><thead><tr><th>賽季</th><th>最後有效關帳（台北）</th><th>合計損益</th><th>換邊已實現</th><th>期末持倉觀測</th><th>可比較成本</th><th>報酬率</th><th>估值狀態</th></tr></thead><tbody id=\"performanceMonth\"></tbody></table></div><div class=\"muted performance-note\" id=\"performanceOmitted\"></div></div><div class=\"grid\" id=\"cards\"></div><h3>個別持股</h3><div class=\"scroll\"><table><thead><tr><th>商品</th><th>賽季</th><th>股數</th><th>均價</th><th>成本</th><th>同基期市價</th><th>市值</th><th>損益</th><th>報酬率</th></tr></thead><tbody id=\"rows\"></tbody></table></div><div id=\"transactions\" hidden><h3>我的認購紀錄</h3><div class=\"scroll\"><table><thead><tr><th>商品</th><th>Twitch兌換時間</th><th>系統接收時間</th><th>正式認列時間</th><th>行情來源時間</th><th>股數</th><th>買點</th><th>狀態</th></tr></thead><tbody id=\"transactionRows\"></tbody></table></div><p class=\"muted\" id=\"transactionNote\"></p></div><p class=\"muted\">僅顯示可比較的持倉市值；行情暫停或舊基期保留股數、成本，不硬算損益。本系統是純直播觀察，模擬點不可兌換現金、忠誠點數或獎品。</p><div id=\"recPanel\" class=\"paper-ticket recognition-panel\" hidden>\n <div class=\"paper-header\"><div><div class=\"paper-badge\">認購股東 · 券商審核</div><h3>我的認購持股管理</h3></div><button id=\"recRefresh\" class=\"paper-muted\">更新持股與申請</button></div>\n <p class=\"muted\">下面的申請僅適用於認購持股；不是模擬工作台。送出不等於成交，須券商審核並核對實際股數；不退款、不返還忠誠點、不兌換獎品。</p>\n <a class=\"holder-back\" href=\"https://www.twitch.tv/linheng0310\">前往西陵珩 Twitch 認購（原固定兌換點數）↗</a>\n <p id=\"recStatus\" role=\"status\" aria-live=\"polite\" class=\"muted\"></p>\n <div class=\"paper-fields\"><label>商品<select id=\"recSymbol\"><option value=\"NAGI\">皓賢正股 · NAGI</option><option value=\"NAGIR\">皓賢反1 · NAGIR</option><option value=\"NAGIL\">皓賢正2 · NAGIL</option></select></label><label>減倉股數<input id=\"recQty\" type=\"number\" min=\"1\" max=\"100000000\" inputmode=\"numeric\" step=\"1\" value=\"1\"></label></div>\n <div id=\"recHeld\" class=\"muted\"></div>\n <div class=\"paper-actions rec-actions\"><button id=\"recReduce\" class=\"paper-sell\">申請減倉</button><button id=\"recClose\" class=\"paper-muted\">申請全部平倉</button><button id=\"recSwap\" class=\"paper-muted\">申請正反換向</button></div>\n <div id=\"recPreview\" class=\"paper-preview\" hidden><h3>申請確認</h3><p id=\"recPreviewText\"></p><p>此申請待審期間不會直接扣除持股；可在券商處理前取消。</p><div class=\"paper-actions\"><button id=\"recConfirm\">送交券商審核</button><button id=\"recBack\" class=\"paper-muted\">返回</button></div></div>\n <h3>我的認購持股申請</h3><div class=\"scroll\"><table><thead><tr><th>申請時間</th><th>商品</th><th>項目</th><th>數量</th><th>狀態</th><th>說明</th><th>操作</th></tr></thead><tbody id=\"recRows\"></tbody></table></div>\n</div>\n</section>\n<section id=\"paper\" class=\"panel paper-panel\" hidden>\n <div class=\"paper-header\"><div><div class=\"paper-badge\">正式交易所帳戶 · VIRTUAL EXCHANGE</div><h2 id=\"accountViewTitle\">存股／我的資產</h2></div><button id=\"paperRefresh\" class=\"paper-muted\">更新行情與持倉</button></div>\n <p class=\"muted\">只在首次開戶免費發放 100,000 交易所符文石。以下是伺服器確認的可用餘額，不可兌換、退款、領獎或轉移，不影響市場價格。</p>\n <div class=\"balance-hero\" aria-live=\"polite\"><div class=\"muted\">實際可用交易所符文石</div><strong id=\"availableRunes\">—</strong><div id=\"legacyBonusStatus\" class=\"muted\"></div></div><p id=\"paperStatus\" role=\"status\" aria-live=\"polite\" class=\"muted\"></p>\n <p id=\"brokerStatus\" role=\"status\" aria-live=\"polite\" hidden></p>\n <button id=\"paperStart\" hidden>重試確認帳戶</button><nav id=\"accountNav\" class=\"account-switch\" aria-label=\"交易所帳戶功能\" hidden><button id=\"navHoldings\" type=\"button\" aria-pressed=\"true\">存股／損益</button><button id=\"navPaper\" type=\"button\" aria-pressed=\"false\">正式交易／下單</button><button id=\"navReports\" type=\"button\" aria-pressed=\"false\">委託／成交回報</button><button id=\"navCredit\" type=\"button\" aria-pressed=\"false\">信用／當沖</button></nav><div class=\"practice-link\"><a class=\"holder-back\" href=\"/practice\" target=\"_blank\" rel=\"noopener\">模擬單練習場 ↗　獨立練習帳戶，不扣正式符文石</a></div>\n <div id=\"paperBody\" hidden>\n<section id=\"portfolioBody\"><section id=\"balanceSheet\" class=\"account-sheet\" aria-label=\"整戶資產負債表\"><div class=\"exchange-section-head\"><div><div class=\"paper-badge\">WHOLE ACCOUNT</div><h2>整戶資產負債</h2><p id=\"sheetTime\" class=\"muted\">等待帳務資料</p></div><button id=\"sheetRefresh\" type=\"button\" class=\"paper-muted\">更新帳務</button></div>\n<div class=\"sheet-totals\">\n <div><span id=\"sheetAssetsLabel\">資產總額</span><b id=\"sheetAssets\">—</b></div>\n <div><span id=\"sheetLiabilitiesLabel\">負債總額</span><b id=\"sheetLiabilities\">—</b></div>\n <div class=\"sheet-net\"><span id=\"sheetNetLabel\">淨資產</span><b id=\"sheetNet\">—</b></div>\n <div><span id=\"sheetUnrealizedLabel\">整戶未實現損益</span><b id=\"sheetUnrealized\">—</b></div>\n</div>\n<div class=\"sheet-status muted\" id=\"sheetNotice\" role=\"status\" aria-live=\"polite\" aria-atomic=\"true\">\n <div class=\"sheet-notice-head\"><span id=\"sheetStatus\">尚未取得完整整戶帳務。</span><span id=\"sheetScope\" hidden></span></div>\n <div id=\"sheetSources\"></div>\n</div>\n<details id=\"sheetDetails\" class=\"sheet-details\"><summary>資產與負債明細</summary><div class=\"sheet-detail-toolbar\"><span id=\"sheetDetailHint\" class=\"muted\">僅顯示有金額或待估項目</span><label class=\"sheet-detail-toggle\"><input type=\"checkbox\" id=\"sheetShowAll\"> 展開全部會計科目</label></div><div class=\"sheet-columns\"><div><h3>資產明細</h3><div id=\"sheetAssetRows\"></div></div><div><h3>負債明細</h3><div id=\"sheetDebtRows\"></div></div></div><p class=\"muted\">預留資金與擔保品仍屬資產，但不可自由使用；缺報價顯示待估。</p></details></section><div class=\"subtabs\"><button id=\"unrealizedTab\" type=\"button\" aria-pressed=\"true\">未實現損益</button><button id=\"realizedTab\" type=\"button\" aria-pressed=\"false\">已實現損益</button></div><div id=\"unrealizedBody\"><div class=\"portfolio-balance\"><div><span id=\"portfolioMarketLabel\">現股總市值</span><strong id=\"portfolioMarket\">—</strong></div><div><span>現股總成本</span><strong id=\"portfolioCost\">—</strong></div><div><span id=\"portfolioPnlLabel\">現股損益／報酬率</span><strong id=\"portfolioPnl\">—</strong></div><div><span>買進與回補預留</span><strong id=\"portfolioReserved\">—</strong></div></div><div class=\"holdings-list\" id=\"portfolioHoldings\"></div>\n<section id=\"shortSection\" aria-label=\"虛擬空單部位\">\n <h3>虛擬空單</h3>\n <p class=\"muted\">現股賣出須有持股。完成發行且天梯正式上市後才可開空。試撮中仍可回補或撤單。開空須繳交成交金額 100% 的自有保證金，賣款另行鎖定。回補成交時才釋放相應保證金並結算損益。</p>\n <p class=\"muted\" id=\"shortTotals\"></p>\n <div class=\"holdings-list\" id=\"portfolioShorts\"></div>\n</section></div><div id=\"realizedBody\" hidden><div class=\"portfolio-balance\"><div><span>整戶累計已實現損益</span><strong id=\"portfolioRealized\">—</strong></div></div><p class=\"muted\">含現股賣出、空單回補、信用交易、當沖及已入帳費用。信用／當沖明細請至該專區。</p><div class=\"row\"><button id=\"realizedCredit\" class=\"paper-muted\" type=\"button\">信用／當沖成交與費用 ›</button></div><h3>近期現股賣出損益與空單回補</h3><p id=\"portfolioFillStatus\" class=\"muted\" role=\"status\" aria-live=\"polite\"></p><div class=\"report-table\" id=\"portfolioFills\"></div></div><div id=\"paperCards\" class=\"paper-cards\" hidden></div>\n<div class=\"row\"><button id=\"goTrade\" class=\"paper-muted\">前往正式交易 ›</button></div>  <div class=\"archived-form\" hidden><h3>正式持股</h3><div class=\"scroll\"><table><thead><tr><th>商品</th><th>股數</th><th>均價</th><th>成本</th><th>市值</th><th>未實現損益</th><th>報酬率</th></tr></thead><tbody id=\"paperPositions\"></tbody></table></div></div>\n<details id=\"grantDetails\" class=\"sheet-details\"><summary>券商符文石發放紀錄</summary><p id=\"legacyReceiptAudit\" class=\"muted\"></p><p class=\"muted\">免費模擬額度補助紀錄。非暴雪 Runestones、Twitch 忠誠點數或任何現金／獎品。</p><button id=\"creditRefresh\" class=\"paper-muted\">查詢我的發放紀錄</button><p id=\"creditStatus\" role=\"status\" class=\"muted\"></p><div class=\"scroll\"><table><thead><tr><th>發放時間（台北）</th><th>交易所符文石</th><th>發放原因</th><th>發放後餘額</th></tr></thead><tbody id=\"creditRows\"></tbody></table></div></details><details id=\"legacyOrderAudit\" hidden class=\"sheet-details\"><summary>歷史直接交易紀錄（最多50筆）</summary><div class=\"scroll\"><table><thead><tr><th>交易時間（台北）</th><th>商品</th><th>方向</th><th>股數</th><th>成交價</th><th>行情時間</th><th>已實現</th><th>當日沖銷</th></tr></thead><tbody id=\"paperOrders\"></tbody></table></div><p class=\"muted\">同日沖銷採先進先出日批次，當日新增股的加權成本；只計同一台北日買入又賣出的已實現部位。</p></details>\n</section><section id=\"tradeBody\" hidden><div class=\"exchange-head\"><div><div class=\"paper-badge\" id=\"bookMode\">現股・限價委託</div><h2 id=\"bookName\">皓賢正股 · NAGI</h2><p class=\"muted\" id=\"bookRef\">天梯參考行情載入中</p></div><div class=\"quote-last\"><span>最近撮合成交</span><b id=\"bookLast\">—</b><small id=\"bookTime\">尚無成交</small></div></div>\n<section class=\"cap-strip\" id=\"pbCapital\" aria-label=\"股本概況\">\n<header class=\"cap-stage\"><strong>實際股本</strong><span data-cap=\"issue\">發行待確認</span><span data-cap=\"stage\">天梯狀態待確認</span><time data-cap=\"time\">等待股本更新</time></header>\n<div><span>發行總股數</span><b data-cap=\"issued\">—</b></div><div><span>庫藏股</span><b data-cap=\"treasury\">—</b></div><div><span>發行在外股數</span><b data-cap=\"outstanding\">—</b></div><div><span>淨流通股數</span><b data-cap=\"circulating\">—</b></div>\n<small>發行在外股數為發行總股數扣除庫藏股。淨流通股數為目前已進入市場流通的股數。</small>\n</section><div class=\"exchange-grid\">\n <section class=\"exchange-card book-ticket\"><h3>下單</h3><p class=\"muted\" id=\"bookHint\">價格優先，同價依下單時間排隊。未成交部分可撤單。</p>\n <div class=\"book-fields\"><label>商品<select id=\"bookSymbol\"><option value=\"NAGI\">皓賢正股 · NAGI</option><option value=\"NAGIR\">皓賢反1 · NAGIR</option><option value=\"NAGI2\">皓賢正2 · NAGIL</option><option value=\"JS5\">賊克股 · JS5</option><option value=\"SHAXY\">薛喜股 · SHAXY</option><option value=\"TW10\">台灣Top10 ETF · TW10</option></select></label>\n <div class=\"book-side\" role=\"group\" aria-label=\"買賣方向\"><button id=\"bookBuy\" type=\"button\" aria-pressed=\"true\">現股買進</button><button id=\"bookSell\" type=\"button\" aria-pressed=\"false\">現股賣出</button>\n  <button id=\"bookCover\" type=\"button\" aria-pressed=\"false\">買進回補</button><button id=\"bookShort\" type=\"button\" aria-pressed=\"false\">賣出開空</button>\n </div>\n <div class=\"book-static\"><span id=\"bookType\">現股</span><span>限價・有效至撤單</span></div>\n <div class=\"ticket-best\" role=\"group\" aria-label=\"目前最佳買賣價與股數\">\n  <div>最佳買價<b id=\"ticketBid\" class=\"depth-buy\">—</b><small id=\"ticketBidQty\">—</small></div>\n  <div>最佳賣價<b id=\"ticketAsk\" class=\"depth-sell\">—</b><small id=\"ticketAskQty\">—</small></div>\n </div>\n <p id=\"bookRisk\" hidden></p>\n <label>委託價格<div class=\"stepper\"><button id=\"bookPMinus\" type=\"button\" aria-label=\"減少價格\">−</button><input id=\"bookPrice\" aria-describedby=\"bookRef bookRangeWarning bookWait\" type=\"number\" min=\".01\" max=\"1000000\" step=\".01\" inputmode=\"decimal\" placeholder=\"輸入限價\"><button id=\"bookPPlus\" type=\"button\" aria-label=\"增加價格\">＋</button></div></label>\n <span id=\"bookRangeWarning\" role=\"status\" hidden></span>\n <p id=\"bookWait\" hidden></p>\n <label>委託股數<div class=\"stepper\"><button id=\"bookQMinus\" type=\"button\" aria-label=\"減少股數\">−</button><input id=\"bookQty\" type=\"number\" min=\"1\" max=\"100000\" step=\"1\" value=\"1\" inputmode=\"numeric\"><button id=\"bookQPlus\" type=\"button\" aria-label=\"增加股數\">＋</button></div></label>\n </div><div class=\"ticket-summary\"><div><span>可用符文石</span><b id=\"bookCash\">—</b></div><div><span id=\"bookHeldLabel\">可賣股數</span><b id=\"bookHeld\">—</b></div>\n <div id=\"shortQuantityRow\" hidden><span>空單／可回補（股）</span><b id=\"bookShortQty\">—</b></div>\n <div id=\"shortPendingRow\" hidden><span>開空／回補掛單（股）</span><b id=\"bookShortPending\">—</b></div>\n <div id=\"shortEscrowRow\" hidden><span>開空掛單預留</span><b id=\"bookShortEscrow\">—</b></div>\n <div id=\"shortCollateralRow\" hidden><span>已成交自有保證金</span><b id=\"bookShortCollateral\">—</b></div>\n <div id=\"shortProceedsRow\" hidden><span>鎖定賣款</span><b id=\"bookShortProceeds\">—</b></div>\n <div><span>預估委託金額</span><b id=\"bookAmount\">—</b></div>\n <div id=\"shortReserveRow\" hidden><span id=\"bookShortReserveLabel\">本單預留保證金</span><b id=\"bookShortReserve\">—</b></div>\n <div id=\"shortAfterRow\" hidden><span>按限價預留後可用</span><b id=\"bookShortAfter\">—</b></div>\n </div><p id=\"bookConstraint\" role=\"status\" hidden></p>\n <button id=\"bookSubmit\" class=\"primary-order\" type=\"button\" disabled>預覽買進委託</button><p id=\"bookStatus\" class=\"muted\" role=\"status\" aria-live=\"polite\">正在取得正式行情。</p><div id=\"bookConfirmBox\" class=\"paper-preview\" hidden><h3 id=\"bookConfirmTitle\">確認正式委託</h3><p id=\"bookConfirmText\"></p><p id=\"bookEstimate\" hidden></p><p class=\"muted\" id=\"bookConfirmNote\">買單預留符文石，賣單預留持股。成交後會更新正式帳戶的餘額與持股。</p><div class=\"actions-two\"><button id=\"bookConfirm\" type=\"button\">確認送出</button><button id=\"bookOpenOrders\" type=\"button\" hidden>查看未成交委託</button><button id=\"bookBack\" type=\"button\">返回</button></div></div></section>\n <section class=\"exchange-card book-depth\"><div class=\"exchange-section-head\"><div><h3>五檔買賣</h3><p class=\"muted\" id=\"bookDepthGuide\">等待委託資料。</p></div><button id=\"bookRefresh\" class=\"paper-muted\" type=\"button\">更新</button></div>\n <div class=\"depth-head\"><span>買量</span><span>買價</span><span>賣價</span><span>賣量</span></div><div id=\"bookLevels\"></div>\n <h3 class=\"spaced-heading\">最近成交</h3><div class=\"scroll\"><table class=\"compact-table\"><thead><tr><th>時間</th><th>成交價</th><th>股數</th></tr></thead><tbody id=\"bookTrades\"></tbody></table></div><p class=\"muted\">皓賢正股的人氣總偏離上限為 ±5%。賊克、薛喜、台灣 Top10 各自的應援上限為 ±2%。正2 和反1 的應援只顯示票數，不直接改價。天梯參考價與股東成交價分開顯示。</p></section>\n</div>\n<div class=\"paper-ticket archived-form\" hidden>\n   <div><h3>正式交易委託｜現股</h3><div id=\"paperQuote\" class=\"muted\"></div><p id=\"tradeHolding\" class=\"muted trade-holding\">現有持股 — ｜ 可用符文石 —</p></div>\n   <div class=\"paper-fields\"><label>商品<select id=\"paperProduct\"><option value=\"NAGI\">皓賢正股 · NAGI</option><option value=\"NAGIR\">皓賢反1 · NAGIR</option><option value=\"NAGI2\">皓賢正2 · NAGIL</option><option value=\"JS5\">賊克股 · JS5</option><option value=\"SHAXY\">薛喜股 · SHAXY</option><option value=\"TW10\">台灣Top10 ETF · TW10</option></select></label><label>整數股數<input id=\"paperQty\" type=\"number\" min=\"1\" max=\"100000000\" step=\"1\" value=\"1\" inputmode=\"numeric\"></label></div>\n   <div class=\"paper-actions\"><button id=\"paperBuy\" class=\"paper-buy\">買進</button><button id=\"paperSell\" class=\"paper-sell\">賣出／沖銷</button><button id=\"paperClose\" class=\"paper-muted\">全部平倉</button><button id=\"paperReverse\" class=\"paper-muted\">反沖／換向</button></div>\n   <p class=\"muted\">此處是正式符文石交易。成交會實際更新你的交易所餘額、股數及成本；先預覽再確認。反沖只用平倉所得買入反方向整股。信用交易請使用下方功能。無現金或 Twitch 點數扣款。</p>\n   <div id=\"paperPreview\" class=\"paper-preview\" hidden><h3>交易確認</h3><div id=\"paperPreviewLines\"></div><div class=\"paper-actions\"><button id=\"paperConfirm\">確認正式委託</button><button id=\"paperCancel\" class=\"paper-muted\">取消</button></div></div>\n  </div>\n</section><section id=\"reportBody\" class=\"exchange-card\" hidden><div class=\"exchange-section-head\"><div><h2>委託／成交回報</h2><p id=\"reportTime\" class=\"muted\">尚未取得回報</p></div><button id=\"reportRefresh\" type=\"button\" class=\"paper-muted\">重新整理</button></div>\n<div class=\"subtabs\"><button id=\"reportOrders\" type=\"button\" aria-pressed=\"true\">委託回報</button><button id=\"reportFills\" type=\"button\" aria-pressed=\"false\">成交回報</button></div>\n<div id=\"reportOrdersBody\"><div class=\"report-filter\"><label>狀態 <select id=\"reportFilter\"><option value=\"all\">全部委託</option><option value=\"open\">未成交／部分成交</option><option value=\"filled\">已成交</option><option value=\"canceled\">已撤單</option></select></label><span id=\"reportOpenCount\" class=\"muted\">—</span></div><div class=\"report-table\" id=\"ownOrders\"></div></div>\n<div id=\"reportFillsBody\" hidden><div class=\"report-table\" id=\"ownFills\"></div></div><p id=\"reportStatus\" class=\"muted\" role=\"status\"></p></section>\n<section id=\"creditBody\" hidden><p class=\"muted\">一般虛擬空單請至「正式交易／下單」選擇「賣出開空」或「買進回補」。下方信用與當沖部位分開計算，沿用原有資格限制。</p><details id=\"marginPanel\" class=\"paper-ticket margin-panel\" hidden>\n <summary><strong>信用交易｜融資・融券・借券</strong><span id=\"marginIndicator\" class=\"margin-state\">載入中</span></summary>\n <p class=\"muted\">僅使用正式交易所符文石，非 Blizzard 符文石、Twitch 忠誠點數、現金、獎品或真實證券。報價係官方天梯衍生的模擬參考價，非證交所成交。信用資格採雙層審核：每商品須開放，個人信用戶須由券商核准。</p>\n <div class=\"margin-rules\"><span>融資最高 60%／自備至少40%</span><span>融券保證金90%＋鎖定賣款</span><span>整戶信用維持130%</span><span>借券初始擔保140%／維持120%</span></div>\n <p class=\"muted\">虛擬手續費0.1425%（整分進位）、融資年率6%、融券／借券年率3%，按每批實際已完成24小時單利。六個月台北日曆參考到期，未展延、追繳不足或行情不明均暫停增加風險，須人工處理；不自動平倉。借券為模擬池，非其他觀眾資產。融券及借券賣出不是現股當沖。</p>\n <div class=\"paper-header\"><div><h3>信用維持率</h3><p id=\"marginStatus\" class=\"muted\" role=\"status\" aria-live=\"polite\"></p></div><button id=\"marginRefresh\" type=\"button\" class=\"paper-muted\">更新信用帳戶</button></div>\n <div id=\"marginRiskCards\" class=\"margin-risk-grid\"></div>\n <section class=\"credit-approval-panel\" style=\"margin:24px 0;padding:18px;border:1px solid #40536b;border-radius:12px\">\n  <h3>個人信用戶｜免費申請</h3><p id=\"personalCreditStatus\" class=\"muted\" aria-live=\"polite\"></p><div id=\"personalCreditLimits\" class=\"margin-risk-grid\"></div>\n  <button id=\"personalCreditRequest\" type=\"button\" class=\"paper-muted\" style=\"margin-top:16px\">免費提出信用戶申請</button>\n  <p class=\"muted\">無須使用忠誠點數，申請不代表核准。融資本金、融券初始賣出金額及借券原始本金分別計入額度；既有部位可依規則減倉。</p>\n </section>\n <div class=\"margin-form\">\n  <label>商品<select id=\"marginProduct\"><option value=\"NAGI\">皓賢正股 · NAGI</option><option value=\"NAGIR\">皓賢反1 · NAGIR</option><option value=\"NAGI2\">皓賢正2 · NAGIL</option></select></label>\n  <label>操作<select id=\"marginAction\"><option value=\"finance_buy\">融資買進</option><option value=\"finance_sell\">融資賣出／還款</option><option value=\"margin_short\">融券賣出</option><option value=\"margin_cover\">融券回補</option><option value=\"borrow\">借券（僅借入）</option><option value=\"borrow_sell\">借券賣出</option><option value=\"borrow_return\">未賣借券歸還</option><option value=\"borrow_cover\">借券買回並歸還</option><option value=\"credit_topup\">信用交易補繳</option><option value=\"sbl_topup\">借券補繳</option></select></label>\n  <label><span id=\"marginQtyLabel\">整數股數</span><input id=\"marginQty\" type=\"number\" min=\"1\" max=\"100000\" step=\"1\" value=\"1\" inputmode=\"numeric\"></label>\n  <button id=\"marginPreviewBtn\" type=\"button\" class=\"paper-muted\">試算正式委託</button>\n </div>\n <p id=\"marginEligibility\" class=\"muted\" aria-live=\"polite\"></p>\n <div id=\"marginPreviewBox\" class=\"paper-preview\" hidden><h3>正式信用委託確認</h3><div id=\"marginPreviewLines\"></div><div class=\"paper-actions\"><button id=\"marginConfirm\" type=\"button\">確認模擬操作</button><button id=\"marginCancel\" type=\"button\" class=\"paper-muted\">取消</button></div></div>\n <h3>信用及借券部位</h3>\n <div class=\"scroll\"><table><thead><tr><th>商品</th><th>類別</th><th>股數</th><th>參考基準</th><th>借款本金</th><th>擔保金</th><th>鎖定賣款</th><th>已估利息</th><th>未實現</th><th>參考到期</th></tr></thead><tbody id=\"marginLots\"></tbody></table></div>\n <h3>最近信用交易紀錄（50 筆）</h3><div class=\"scroll\"><table><thead><tr><th>時間（台北）</th><th>商品</th><th>操作</th><th>數量</th><th>模擬參考價</th><th>可用餘額變動</th><th>利息</th><th>已實現</th></tr></thead><tbody id=\"marginOrders\"></tbody></table></div>\n</details>\n\n  <div class=\"paper-ticket\" id=\"dtPanel\">\n <div class=\"paper-header\"><div><div class=\"paper-badge\">現股當沖 · CASH DAY TRADE</div><h3>現股先賣後買（獨立當沖部位）</h3></div><button id=\"dtRefresh\" class=\"paper-muted\">更新當沖部位</button></div>\n <p class=\"muted\">現股先買後賣請使用正式交易頁的現股買進、賣出。同日等量配對自動列入本日沖銷。本區的獨立當沖先賣後買須由券商開放商品、核准個人信用戶，並繳足 100% 模擬擔保額。停用後仍可回補，賣出所得鎖定至回補；未於台北午夜回補的部位列為逾期責任，不自動沖銷、不免除損失。</p>\n <p class=\"muted\">純免費交易所符文石，非暴雪 Runestones、Twitch 點數或真實交易。無借券、融券、實際金融利益。本擔保規則為模擬風控，非台股法定比例。</p>\n <p id=\"dtStatus\" role=\"status\" class=\"muted\"></p>\n <div class=\"paper-fields\"><label>商品<select id=\"dtSymbol\"><option value=\"NAGI\">皓賢正股 · NAGI</option><option value=\"NAGIR\">皓賢反1 · NAGIR</option><option value=\"NAGI2\">皓賢正2 · NAGIL</option></select></label><label>股數<input id=\"dtQty\" type=\"number\" min=\"1\" max=\"100000\" step=\"1\" inputmode=\"numeric\" value=\"1\"></label></div>\n <p id=\"dtMark\" class=\"muted\"></p>\n <div class=\"paper-actions\"><button id=\"dtSell\" class=\"paper-sell\">先賣出</button><button id=\"dtCover\" class=\"paper-buy\">買回沖銷</button><button id=\"dtClose\" class=\"paper-muted\">全部回補</button></div>\n <div id=\"dtPreview\" class=\"paper-preview\" hidden><h3>當沖委託確認</h3><p id=\"dtPreviewText\"></p><div class=\"paper-actions\"><button id=\"dtConfirm\">確認正式委託</button><button id=\"dtCancel\" class=\"paper-muted\">取消</button></div></div>\n <h3>未沖銷責任</h3><div class=\"scroll\"><table><thead><tr><th>商品</th><th>開倉日</th><th>未回補股數</th><th>鎖定擔保額</th><th>鎖定賣出額</th><th>買回負債</th><th>浮動損益</th><th>狀態</th></tr></thead><tbody id=\"dtPositions\"></tbody></table></div>\n <h3>先賣後買紀錄</h3><div class=\"scroll\"><table><thead><tr><th>成交時間</th><th>商品</th><th>操作</th><th>股數</th><th>模擬成交價</th><th>已實現</th><th>同日沖銷股數</th></tr></thead><tbody id=\"dtOrders\"></tbody></table></div>\n</div>\n\n</section>\n </div>\n</section>\n\n<nav class=\"mobile-site-nav\" aria-label=\"站內導覽\"><a id=\"mobileStock\" href=\"https://hs-global-indices.chi860528.workers.dev/stocks\">個股行情</a><a id=\"mobileBook\" href=\"/book?symbol=NAGI\">撮合簿</a><a id=\"mobileHoldings\" href=\"/holders\" aria-current=\"page\">我的持股</a></nav><script>\nconst $=id=>document.getElementById(id),E=new TextEncoder(),D=new TextDecoder(),num=n=>Number.isFinite(n)?n.toLocaleString(\"zh-TW\",{maximumFractionDigits:2,minimumFractionDigits:2}):\"—\",integer=n=>Number.isSafeInteger(n)?n.toLocaleString(\"zh-TW\"):\"—\",signed=n=>Number.isFinite(n)?(n>0?\"+\":\"\")+num(n):\"—\",tone=n=>n>0?\"up\":n<0?\"down\":\"muted\",fmtTime=t=>Number.isFinite(t)?new Date(t).toLocaleString(\"zh-TW\",{timeZone:\"Asia/Taipei\",hour12:false}):\"—\",b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\\+/g,\"-\").replace(/\\//g,\"_\").replace(/=+$/,\"\"),unb64=s=>Uint8Array.from(atob(s.replace(/-/g,\"+\").replace(/_/g,\"/\").padEnd(Math.ceil(s.length/4)*4,\"=\")),c=>c.charCodeAt(0)),sha=s=>crypto.subtle.digest(\"SHA-256\",E.encode(s)),hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,\"0\")).join(\"\");\nlet config=null;\nfunction node(tag,text,cls){const x=document.createElement(tag);x.textContent=text;if(cls)x.className=cls;return x}\nfunction status(s){$(\"status\").textContent=s}\nfunction clear(){if(typeof clearRecognition===\"function\")clearRecognition();if(typeof clearPaperSession===\"function\")clearPaperSession();$(\"result\").hidden=true;$(\"cards\").replaceChildren();$(\"rows\").replaceChildren();$(\"performance\").hidden=true;if($(\"transactions\"))$(\"transactions\").hidden=true;$(\"transactionRows\")?.replaceChildren();$(\"performanceCards\").replaceChildren();$(\"performanceMonth\").replaceChildren();$(\"clear\").hidden=true}\nconst perfPct=v=>Number.isFinite(v)?signed(v)+\"%\":\"—\",perfCoverage=v=>v.partial?(v.comparableUnits?\"部分可估\":\"未能估值\")+\" ・ \"+integer(v.unvaluedUnits)+\" 股次待估\":v.comparableUnits?\"可估\":\"無部位計算\";\nfunction renderPerformance(p,stale){\n if(!p||p.version!==1)return;\n $(\"performance\").hidden=false;$(\"performanceStatus\").textContent=stale?\"末筆同步績效・未更新\":\"模擬點・不可兌換\";\n for(const [label,v] of [[\"累計損益／報酬率\",p.lifetime],[\"本期績效\"+(p.current?\"・賽季 \"+integer(p.current.season):\"\"),p.current]]){\n  const card=node(\"div\",\"\",\"card performance-card\");\n  card.append(node(\"strong\",label),node(\"div\",signed(v?.gain)+(Number.isFinite(v?.gain)?\" 點\":\"\"),\"number \"+tone(v?.gain)),node(\"div\",perfPct(v?.pct),\"return \"+tone(v?.pct)),node(\"div\",\"已實現（換邊） \"+signed(v?.realized),\"performance-detail \"+tone(v?.realized)),node(\"div\",\"持倉觀測 \"+signed(v?.unrealized),\"performance-detail \"+tone(v?.unrealized)),node(\"div\",\"可比較成本 \"+num(v?.basis)+\" 點\",\"muted\"),node(\"div\",v?perfCoverage(v):\"尚未取得本期資料\",\"muted performance-note\"));\n  $(\"performanceCards\").append(card);\n }\n const statements=Array.isArray(p.statements)?p.statements:[];\n for(const m of [...statements].reverse()){\n  const row=node(\"tr\",\"\"),time=fmtTime(m.closeAt)+\" （來源 \"+fmtTime(m.observedAt)+\"）\";\n  for(const [i,v] of [integer(m.season),time,signed(m.gain),signed(m.realized),signed(m.unrealized),num(m.basis),perfPct(m.pct),perfCoverage(m)].entries())row.append(node(\"td\",v,i===2?tone(m.gain):i===3?tone(m.realized):i===4?tone(m.unrealized):i===6?tone(m.pct):\"\"));\n  $(\"performanceMonth\").append(row);\n }\n if(!statements.length){const tr=node(\"tr\",\"\"),td=node(\"td\",\"尚無已關帳賽季。\",\"muted\");td.colSpan=8;tr.append(td);$(\"performanceMonth\").append(tr)}\n $(\"performanceOmitted\").textContent=p.omittedStatements?\"另有 \"+integer(p.omittedStatements)+\" 期歷史；本頁顯示最近 36 期，累計仍含全部可比較紀錄。\":\"\";\n}\nfunction render(holder,syncedAt){clear();const stale=!holder.fresh||Date.now()-syncedAt>90000||Date.now()-holder.observedAt>120000;\n $(\"time\").textContent=(stale?\"末筆資料・行情未更新\":\"行情有效\")+\" ｜ 同步 \"+fmtTime(syncedAt)+\" ｜ 行情 \"+fmtTime(holder.observedAt);\n renderPerformance(holder.performance,stale);if(holder.leveraged){$(\"time\").textContent+=\" ｜ 正2 \"+(holder.leveragedFresh&&Date.now()-holder.leveragedObservedAt<=8*60000?\"有效\":\"待更新\");$(\"performanceStatus\").textContent+=\"（原股／反1歷史績效，正2現有損益另列）\";}\n for(const [name,v] of [[\"合計\",holder.combined??holder.total],[\"皓賢\",holder.long],[\"皓賢反1\",holder.inverse],[\"皓賢正2\",holder.leveraged]]){if(!v)continue;const c=node(\"div\",\"\",\"card\");c.append(node(\"div\",name+\"持倉市值\"),node(\"div\",num(v.marketValue)+(v.unvaluedUnits?\"（部分）\":\"\"),\"number\"),node(\"div\",integer(v.valuedUnits)+\"/\"+integer(v.units)+\" 股可估・成本 \"+num(v.cost),\"muted\"),node(\"div\",\"未實現損益 \"+signed(v.unrealized)+\" ｜ \"+signed(v.pct)+(Number.isFinite(v.pct)?\"%\":\"\"),tone(v.unrealized)));$(\"cards\").append(c)}\n for(const p of holder.positions||[]){const row=node(\"tr\",\"\");for(const [i,v] of [p.instrument===\"leveraged\"?\"皓賢正2\":p.instrument===\"inverse\"?\"皓賢反1\":\"皓賢\",integer(p.season),integer(p.shares),num(p.avg),num(p.cost),num(p.current),num(p.marketValue),signed(p.change),signed(p.pct)+(Number.isFinite(p.pct)?\"%\":\"\")].entries())row.append(node(\"td\",v,i>=7?tone(p.change):\"\"));$(\"rows\").append(row)}\n if(Array.isArray(holder.transactions)){\n  $(\"transactions\").hidden=false;const st={granted:\"已認列\",pending:\"待完成\",awaiting_quote:\"待有效行情\",canceled:\"已取消\"};for(const tx of holder.transactions){const tr=node(\"tr\",\"\");for(const v of [tx.instrument===\"leveraged\"?\"皓賢正2\":tx.instrument===\"inverse\"?\"皓賢反1\":\"皓賢正股\",fmtTime(tx.redeemedAt),fmtTime(tx.receivedAt),fmtTime(tx.recognizedAt),fmtTime(tx.sourceAt),integer(tx.units),num(tx.price),st[tx.state]||\"—\"])tr.append(node(\"td\",v));$(\"transactionRows\").append(tr)}$(\"transactionNote\").textContent=\"顯示 \"+holder.transactions.length+\"／\"+(holder.transactionCount??holder.transactions.length)+\" 筆。舊紀錄沒有官方兌換時間者顯示 —，不得以接收時間冒充。\";\n }\n $(\"result\").hidden=false;$(\"clear\").hidden=false;status(holder.noLegacy?\"已登入；無舊認股紀錄，可直接開立免費模擬帳戶。\":\"已找到你的歷史認股紀錄。若需刷新，請重新登入或再次查詢。\")}\nasync function post(path,body){const r=await fetch(path,{method:\"POST\",headers:{\"content-type\":\"application/json\"},body:JSON.stringify(body),cache:\"no-store\"}),j=await r.json();if(!r.ok)throw Error(j.error||\"查詢失敗\");return j}\nlet paperSession=null,paperState=null,paperPreview=null,paperOrderId=null,paperBusy=false,paperEpoch=0,legacyBonusExpected=false;\nconst paperNames={NAGI:\"皓賢正股\",NAGIR:\"皓賢反1\",NAGI2:\"皓賢正2\",JS5:\"賊克股\",SHAXY:\"薛喜股\",TW10:\"台灣Top10 ETF\"};\nconst paperUnits=c=>Number.isFinite(c)?c/100:null;\nconst paperNum=c=>num(paperUnits(c));\nconst paperSigned=c=>signed(paperUnits(c));\nconst paperSet=s=>$(\"paperStatus\").textContent=s;\nfunction paperClearPreview(){paperPreview=null;paperOrderId=null;$(\"paperConfirm\").textContent=\"確認正式委託\";$(\"paperPreview\").hidden=true;$(\"paperPreviewLines\").replaceChildren()}\nconst splitMessage=\"券商與個人帳戶正在核對分帳。暫時隱藏餘額與持股，並暫停交易。請稍後按「重新核對帳戶」。\";\nfunction hasBrokerLots(a){\n const issued=p=>p?.issuanceQuantity>0||Array.isArray(p?.lots)&&p.lots.some(l=>l?.source===\"issuance\");\n return a?.brokerSeparated===false||[a?.positions,a?.orderbook?.reservedShares,a?.reservedShares].some(rows=>Array.isArray(rows)&&rows.some(issued));\n}\nfunction brokerDisplay(s){\n const message=$(\"brokerStatus\");\n message.hidden=!brokerPaused&&s?.brokerSeparated!==true;\n message.className=brokerPaused?\"pending\":\"\";\n message.textContent=brokerPaused?splitMessage:message.hidden?\"\":\"這是你的個人帳戶。券商庫存、賣款和損益獨立記帳，請在券商後台管理。\";\n $(\"paperRefresh\").textContent=brokerPaused?\"重新核對帳戶\":\"更新行情與持倉\";\n}\nfunction pauseBrokerAccount(mixed=false){\n // The cutover notice can reach everyone. Only a confirmed operator or a previously\n // mixed response must wait for the explicit broker-only separation flag.\n brokerIdentityKnown=brokerIdentityKnown||mixed||paperState?.brokerSeparated===true;\n // Drop all pending previews and earlier requests while retaining the original login deadline.\n clearPaperSession(true);\n $(\"accountViewTitle\").textContent=\"個人帳戶待核對\";\n $(\"paper\").hidden=false;$(\"loginPanel\").hidden=true;$(\"accountLogout\").hidden=false;\n paperSet(\"\");paperControls();marginControls();bookInputs();\n}\nfunction clearPaperSession(holdForSplit=false){\n brokerPaused=holdForSplit===true;\n if(!brokerPaused)brokerIdentityKnown=false;\n brokerDisplay(null);\n if(!brokerPaused&&expiryTimer!==null){clearTimeout(expiryTimer);expiryTimer=null}\n if(!config?.clientId)loadLoginConfig();\n legacyBonusExpected=false;$(\"availableRunes\").textContent=\"—\";$(\"legacyBonusStatus\").textContent=\"\";$(\"legacyReceiptAudit\").textContent=\"\";$(\"grantDetails\").open=false;$(\"legacyOrderAudit\").open=false;$(\"legacyOrderAudit\").hidden=true;$(\"portfolioFillStatus\").textContent=\"\";if(typeof dtClear===\"function\")dtClear();if($(\"creditRows\"))$(\"creditRows\").replaceChildren();if($(\"creditStatus\"))$(\"creditStatus\").textContent=\"\";if(typeof clearRecognition===\"function\")clearRecognition();if($(\"accountNav\"))$(\"accountNav\").hidden=true;if($(\"loginPanel\"))$(\"loginPanel\").hidden=false;if($(\"accountLogout\"))$(\"accountLogout\").hidden=true;paperEpoch++;if(!brokerPaused)paperSession=null;paperState=null;paperBusy=false;paperClearPreview();$(\"paper\").hidden=true;$(\"paperBody\").hidden=true;$(\"paperStart\").hidden=true;$(\"paperCards\").replaceChildren();$(\"paperPositions\").replaceChildren();$(\"paperOrders\").replaceChildren()}\nasync function paperFetch(path,body){\n const epoch=paperEpoch;\n if(brokerPaused&&(path!==\"/api/paper/account\"||body!==undefined))throw Error(splitMessage);\n if(!paperSession||Date.now()>=paperSession.expiresAt)throw Object.assign(Error(\"登入逾時，請重新以 Twitch 登入\"),{status:401});const auth=paperSession.nonce?{\"x-holder-session\":paperSession.nonce}:{authorization:\"Bearer \"+paperSession.token};\n const o={method:body===undefined?\"GET\":\"POST\",headers:auth,cache:\"no-store\",credentials:\"same-origin\",mode:\"same-origin\",referrerPolicy:\"strict-origin\",redirect:\"error\"};if(body!==undefined){o.headers[\"content-type\"]=\"application/json\";o.body=JSON.stringify(body)}const r=await fetch(path,o),j=await r.json();\n if(epoch!==paperEpoch)throw Error(\"已切換帳戶，請重新整理。\");\n const account=path===\"/api/paper/start\"||path===\"/api/paper/account\";\n const mixed=r.ok&&(hasBrokerLots(j)||hasBrokerLots(j?.account)||\n  (account&&(brokerIdentityKnown||paperState?.brokerSeparated===true)&&j?.brokerSeparated!==true));\n if((r.status===503&&(j?.code===\"BROKER_SPLIT_PENDING\"||/分帳/.test(j?.error)))||mixed){\n  pauseBrokerAccount(!!mixed);\n  throw Object.assign(Error(splitMessage),{status:503});\n }\n if(!r.ok)throw Object.assign(Error(j.error||\"暫時無法操作\"),{status:r.status,code:j.code});return j\n}\nfunction paperSelected(){return paperState?.positions?.find(v=>v.symbol===$(\"paperProduct\").value)}\nfunction paperControls(){if(typeof dtControls===\"function\")dtControls();const q=paperState?.products?.find(v=>v.symbol===$(\"paperProduct\").value),p=paperSelected();$(\"paperQuote\").textContent=q?.cents!=null?\"有效報價 \"+paperNum(q.cents)+\" 點 ｜ \"+fmtTime(q.quoteAt):\"天梯報價待更新，現股試撮狀態請查閱正式交易頁。\";$(\"tradeHolding\").textContent=\"現有持股 \"+integer(p?.quantity??0)+\" 股 ｜ 可用符文石 \"+(paperState?.activated?paperNum(paperState.balanceCents):\"—\")+(q?.cents!=null?\" ｜ 可買 \"+integer(Math.floor(paperState.balanceCents/q.cents))+\" 股\":\"\");const disabled=paperBusy||!paperState?.open||q?.cents==null;for(const id of [\"paperBuy\",\"paperSell\",\"paperClose\",\"paperReverse\"])$(id).disabled=disabled||(id!==\"paperBuy\"&&!p?.quantity)||(id===\"paperReverse\"&&![\"NAGI\",\"NAGIR\"].includes(q?.symbol));$(\"paperConfirm\").disabled=paperBusy||!paperPreview;$(\"paperStart\").disabled=paperBusy;$(\"paperRefresh\").disabled=paperBusy;$(\"paperCancel\").disabled=paperBusy;$(\"paperQty\").disabled=paperBusy;$(\"paperProduct\").disabled=paperBusy}\nfunction paperRender(s){paperState=s;$(\"accountNav\").hidden=!s.activated;$(\"availableRunes\").textContent=s.activated&&Number.isSafeInteger(s.balanceCents)&&s.balanceCents>=0?paperNum(s.balanceCents):\"—\";const migrationDone=s.activated&&Number.isSafeInteger(s.legacyMigration?.amount_cents)&&s.legacyMigration.amount_cents>=0;$(\"legacyReceiptAudit\").textContent=migrationDone?\"歷史帳務結轉已入帳：+\"+paperNum(s.legacyMigration.amount_cents)+\"（已包含於實際帳戶餘額）\":\"\";$(\"legacyBonusStatus\").textContent=!migrationDone&&legacyBonusExpected?\"歷史認股補助尚未確認入帳。此處不預估或加算補助。\":\"\";$(\"paperStart\").hidden=s.activated;$(\"paperBody\").hidden=!s.activated;if(!s.activated){paperSet(s.open?\"尚未完成開戶，請按重試。\":\"尚未完成開戶，請按重試。\");paperControls();return}\n const sheet=sheetView(s);\n const held=s.positions.filter(p=>p.quantity),valued=held.every(p=>p.marketCents!==null),market=valued?held.reduce((a,p)=>a+p.marketCents,0):null,unrealized=valued?held.reduce((a,p)=>a+p.unrealizedCents,0):null;\n const accountNet=sheet.b?sheet.net:market===null||s.daytrade?.netCents===null||s.marginEquityCents===null||s.orderbook?.netCents===null?null:s.balanceCents+market+(s.daytrade?.netCents||0)+(s.marginEquityCents||0)+(s.orderbook?.netCents||0);\n const accountPnl=sheet.b?sheet.pnl:unrealized===null||s.daytrade?.unrealizedCents===null||s.marginUnrealizedCents===null||s.orderbook?.unrealizedCents===null?null:unrealized+(s.daytrade?.unrealizedCents||0)+(s.marginUnrealizedCents||0)+(s.orderbook?.unrealizedCents||0);\n const partial=sheet.b&&!sheet.complete,source=sheet.marks.size?\"含試撮發行價暫估\":\"\";\n const note=partial?[source,\"僅計可估項目\"].filter(Boolean).join(\" · \"):source;\n $(\"paperCards\").replaceChildren();\n for(const [label,value,style,caption] of [[\"可用交易所符文石\",paperNum(s.balanceCents),\"\",\"非暴雪符文石／Twitch 忠誠點數\"],[partial?\"已估淨額\":source?\"估計淨資產\":\"總交易所資產\",Number.isSafeInteger(accountNet)?paperNum(accountNet):\"待估\",\"\",note||\"現股、空單、預留款、可用符文石及其他部位淨額\"],[sheet.b?sheet.labels[3]:\"未實現損益\",Number.isSafeInteger(accountPnl)?paperSigned(accountPnl):\"待估\",tone(accountPnl),note||\"持股、空單、當沖及信用部位浮動\"],[\"累計已實現\",paperSigned(s.realizedCents),tone(s.realizedCents),\"FIFO 日批次\"],[\"現股先買後賣・本日沖銷\",paperSigned(s.intraday.realized_cents),tone(s.intraday.realized_cents),integer(s.intraday.quantity)+\" 股當日配對\"]]){const card=node(\"div\",\"\",\"card\");card.append(node(\"div\",label,\"muted\"),node(\"div\",value,\"number \"+style),node(\"div\",caption,\"muted\"));$(\"paperCards\").append(card)}\n if(s.legacyMigration){const card=node(\"div\",\"\",\"card\");card.append(node(\"div\",\"歷史帳務一次性結轉\",\"muted\"),node(\"div\",\"+\"+paperNum(s.legacyMigration.amount_cents),\"number\"),node(\"div\",\"依伺服器結轉憑證，已併入帳戶餘額，非額外重複金額\",\"muted\"));$(\"paperCards\").append(card)}\n $(\"paperPositions\").replaceChildren();for(const p of s.positions.filter(v=>v.quantity>0)){const tr=node(\"tr\",\"\");const pct=p.costCents&&p.unrealizedCents!==null?p.unrealizedCents/p.costCents*100:null;for(const [i,v] of [p.label,integer(p.quantity),p.quantity?paperNum(p.costCents/p.quantity):\"—\",paperNum(p.costCents),paperNum(p.marketCents),paperSigned(p.unrealizedCents),pct===null?\"—\":signed(pct)+\"%\"].entries())tr.append(node(\"td\",v,i>=5?tone(p.unrealizedCents):\"\"));$(\"paperPositions\").append(tr)}if(!s.positions.some(v=>v.quantity>0)){const tr=node(\"tr\",\"\"),td=node(\"td\",\"尚無現股持倉，可前往交易委託建立部位。\",\"muted\");td.colSpan=7;tr.append(td);$(\"paperPositions\").append(tr)}\n $(\"legacyOrderAudit\").hidden=!s.orders.length;$(\"paperOrders\").replaceChildren();for(const o of s.orders){const tr=node(\"tr\",\"\");for(const [i,v] of [fmtTime(o.executed_at),paperNames[o.symbol],o.side===\"buy\"?\"買進\":o.reverse_symbol?\"反沖賣出\":\"賣出\",integer(o.quantity),paperNum(o.price_cents),fmtTime(o.quote_at),paperSigned(o.realized_cents),integer(o.intraday_qty)+\" 股 / \"+paperSigned(o.intraday_realized_cents)].entries())tr.append(node(\"td\",v,i===6?tone(o.realized_cents):i===7?tone(o.intraday_realized_cents):\"\"));$(\"paperOrders\").append(tr);if(o.reverse_symbol){const r=node(\"tr\",\"\");for(const v of [fmtTime(o.executed_at),paperNames[o.reverse_symbol],\"反沖買進\",integer(o.reverse_quantity),paperNum(o.reverse_price_cents),fmtTime(o.reverse_quote_at),\"—\",\"—\"])r.append(node(\"td\",v));$(\"paperOrders\").append(r)}}\n paperSet(s.open?\"報價已更新。\":\"開市時間：台北 2027/1/1 00:00。\");paperControls()\n}\nasync function paperWork(fn){if(paperBusy)return;const epoch=paperEpoch;paperBusy=true;paperControls();try{const result=await fn();if(epoch===paperEpoch)return result}catch(e){if(epoch===paperEpoch){paperSet(e.message);if(e.status===401){\n const freshLogin=!!paperSession?.nonce&&!paperState&&paperSession.initialLogin;\n clearPaperSession();\n status(freshLogin?\"瀏覽器未保留登入狀態。請允許本站使用 Cookie，再以 Twitch 登入。\":\"登入已失效，請重新以 Twitch 登入。\")\n}else if(e.status===409)paperClearPreview()}}finally{if(epoch===paperEpoch){paperBusy=false;paperControls()}}}\nlet accountViewMode=\"portfolio\",brokerPaused=false,brokerIdentityKnown=false;\n// Keep only the public route in history. Session tokens, order IDs, price\n// and quantity never enter URLs or history state.\nfunction publicSymbol(value){return value===\"NAGI2\"?\"NAGIL\":Object.hasOwn(paperNames,value)?value:\"NAGI\"}\nfunction accountPathFor(which){\n if(which===\"portfolio\")return \"/holders\";\n return \"/holders?view=\"+which+(which===\"trade\"?\"&symbol=\"+publicSymbol($(\"bookSymbol\").value)+\"&side=\"+bookSide:\"\");\n}\nfunction mobileTargets(){\n const sym=publicSymbol($(\"bookSymbol\").value);\n $(\"mobileStock\").href=\"https://hs-global-indices.chi860528.workers.dev/stock/\"+sym;\n $(\"mobileBook\").href=\"/book?symbol=\"+sym;\n}\nfunction rememberTrade(){\n mobileTargets();\n if(accountViewMode===\"trade\"&&paperSession&&typeof history.replaceState===\"function\")history.replaceState({exchangeView:\"trade\"},\"\",accountPathFor(\"trade\"));\n}\n$(\"mobileHoldings\").onclick=event=>{\n if(!paperSession||event.ctrlKey||event.shiftKey||event.metaKey||event.altKey)return;\n event.preventDefault();switchAccountView(\"portfolio\",true);\n if(typeof window!==\"undefined\")window.scrollTo?.({top:0,behavior:\"smooth\"});\n};\nfunction switchAccountView(which,record=false){if(brokerPaused||!paperSession||![\"portfolio\",\"trade\",\"reports\",\"credit\"].includes(which))return;const oldView=accountViewMode;accountViewMode=which;if(record&&oldView!==which&&typeof history.pushState===\"function\")history.pushState({exchangeView:which},\"\",accountPathFor(which));mobileTargets();$(\"result\").hidden=true;$(\"accountNav\").hidden=!paperState?.activated;$(\"paper\").hidden=false;for(const [k,id,body] of [[\"portfolio\",\"navHoldings\",\"portfolioBody\"],[\"trade\",\"navPaper\",\"tradeBody\"],[\"reports\",\"navReports\",\"reportBody\"],[\"credit\",\"navCredit\",\"creditBody\"]]){$(body).hidden=k!==which;$(id).setAttribute(\"aria-pressed\",String(k===which))}$(\"accountViewTitle\").textContent={portfolio:\"存股／我的資產\",trade:\"正式交易／下單\",reports:\"委託／成交回報\",credit:\"信用／當沖\"}[which];if(which===\"trade\"){if(oldView!==\"trade\")bookSay(\"正在取得此商品行情\");bookRefresh(oldView!==\"trade\")}if(which===\"reports\")ownRefresh();if(which===\"portfolio\"&&!$(\"realizedBody\").hidden)ownRefresh();if(which===\"credit\"&&paperState?.activated){marginLoad();dtRefresh().catch(()=>{})}if(paperState?.activated)refreshAccountQuiet()}\n$(\"navHoldings\").onclick=()=>switchAccountView(\"portfolio\",true);$(\"navPaper\").onclick=()=>switchAccountView(\"trade\",true);$(\"goTrade\").onclick=()=>switchAccountView(\"trade\",true);$(\"navReports\").onclick=()=>switchAccountView(\"reports\",true);$(\"navCredit\").onclick=()=>switchAccountView(\"credit\",true);$(\"realizedCredit\").onclick=()=>switchAccountView(\"credit\",true);if(typeof window!==\"undefined\"&&window.addEventListener)window.addEventListener(\"popstate\",()=>{if(!paperSession)return;const q=new URLSearchParams(location.search),v=q.get(\"view\");\n if(v===\"trade\"&&!bookBusy&&!bookPendingAttempted){\n  const ticker=q.get(\"symbol\"),sym=ticker===\"NAGIL\"?\"NAGI2\":ticker,side=q.get(\"side\");\n  if(Object.hasOwn(paperNames,sym)&&sym!==$(\"bookSymbol\").value)bookSelectSymbol(sym);\n  if(Object.hasOwn(bookSides,side)&&side!==bookSide)bookChoose(side);\n }\n switchAccountView([\"trade\",\"reports\",\"credit\"].includes(v)?v:\"portfolio\")});\nasync function ensurePaperAccount(resume=false){\n const epoch=paperEpoch;\n await paperWork(async()=>{\n  let a;\n  try{\n   a=resume?await paperFetch(\"/api/paper/account\"):await paperFetch(\"/api/paper/start\",{});\n  }catch(e){\n   if(epoch===paperEpoch){\n    $(\"paperStart\").hidden=brokerPaused;\n    if(!paperState)$(\"availableRunes\").textContent=\"—\";\n   }\n   throw e;\n  }\n  if(epoch!==paperEpoch)return;\n  // A brand-new viewer may have reached the cutover before the first /start.\n  // Offer an explicit retry only after a clean account read confirms no account.\n  if(brokerPaused&&!brokerIdentityKnown&&a?.activated===false){\n   brokerPaused=false;brokerDisplay(null);switchAccountView(\"portfolio\");\n  }\n  if(!a?.activated||!Number.isSafeInteger(a.balanceCents)||a.balanceCents<0){\n   $(\"paperStart\").hidden=brokerPaused;throw Error(\"開戶或餘額尚未確認，請重試\");\n  }\n  paperRender(a);\n  if(!brokerPaused)await dtRefresh();\n });\n}\nasync function openPaperSession(s,expectLegacy=false,resume=false){\n if((!s?.nonce&&!s?.token)||!Number.isSafeInteger(s.expiresAt)||s.expiresAt<=Date.now())throw Error(\"登入已過期，請重新登入\");\n paperSession={...s,initialLogin:!resume};\n const currentSession=paperSession;\n if(typeof window!==\"undefined\")expiryTimer=setTimeout(()=>{\n  if(paperSession===currentSession){clearPaperSession();status(\"登入已過期，請重新登入。\")}\n },s.expiresAt-Date.now());\n $(\"sessionPanel\").hidden=true;\n legacyBonusExpected=!!expectLegacy;$(\"accountNav\").hidden=true;$(\"loginPanel\").hidden=true;$(\"accountLogout\").hidden=false;switchAccountView(\"portfolio\");$(\"availableRunes\").textContent=\"—\";$(\"paperBody\").hidden=true;$(\"paperStart\").hidden=true;paperSet(resume?\"正在更新持股和餘額…\":\"正在向伺服器確認開戶及實際餘額…\");await ensurePaperAccount(resume)}\nlet dtState=null,dtPreview=null,dtId=null;\nconst dtSet=s=>$(\"dtStatus\").textContent=s;\nfunction dtClearPreview(){dtPreview=null;dtId=null;$(\"dtPreview\").hidden=true;$(\"dtPreviewText\").textContent=\"\"}\nfunction dtClear(){dtState=null;dtClearPreview();$(\"dtPositions\").replaceChildren();$(\"dtOrders\").replaceChildren();dtSet(\"\")}\nfunction dtControls(){const symbol=$(\"dtSymbol\").value,q=dtState?.quotes?.find(v=>v.symbol===symbol),pol=dtState?.policies?.find(v=>v.symbol===symbol),p=dtState?.positions?.find(v=>v.symbol===symbol);$(\"dtMark\").textContent=(pol?.enabled?(dtState?.approved?\"商品及個人資格已核准\":\"須先核准個人信用戶\"):\"券商未開放先賣後買\")+\" ｜ \"+(q?.cents!=null?paperNum(q.cents)+\" ｜ \"+fmtTime(q.quoteAt):\"無有效行情\");$(\"dtSell\").disabled=paperBusy||!pol?.enabled||!dtState?.approved||q?.cents==null||dtState?.overdue;$(\"dtCover\").disabled=$(\"dtClose\").disabled=paperBusy||!p?.quantity||q?.cents==null;$(\"dtConfirm\").disabled=paperBusy||!dtPreview;$(\"dtCancel\").disabled=paperBusy;$(\"dtRefresh\").disabled=paperBusy;$(\"dtSymbol\").disabled=paperBusy;$(\"dtQty\").disabled=paperBusy}\nfunction dtRender(s){dtState=s;$(\"dtPositions\").replaceChildren();$(\"dtOrders\").replaceChildren();for(const p of s.positions){const tr=node(\"tr\",\"\");for(const v of [paperNames[p.symbol],p.day,integer(p.quantity),paperNum(p.collateral_cents),paperNum(p.proceeds_cents),paperNum(p.liabilityCents),paperSigned(p.unrealizedCents),p.overdue?\"逾期未回補\":\"本日未沖銷\"])tr.append(node(\"td\",v));$(\"dtPositions\").append(tr)}for(const o of s.orders){const tr=node(\"tr\",\"\");for(const v of [fmtTime(o.executed_at),paperNames[o.symbol],o.side===\"sell_first\"?\"先賣\":\"買回\",integer(o.quantity),paperNum(o.price_cents),paperSigned(o.realized_cents),integer(o.intraday_qty)])tr.append(node(\"td\",v));$(\"dtOrders\").append(tr)}\n dtSet((s.overdue?\"有逾期責任：不得新增風險，須回補。\":\"本日先賣後買已沖銷 \"+integer(s.intraday.quantity)+\" 股\")+\" ｜ 當日已實現 \"+paperSigned(s.intraday.realized_cents));dtControls()}\nasync function dtRefresh(){const ep=paperEpoch;const s=await paperFetch(\"/api/paper/daytrade/account\");if(ep===paperEpoch){dtClearPreview();dtRender(s)}}\n$(\"dtRefresh\").onclick=()=>paperWork(dtRefresh);\nfor(const id of [\"dtSymbol\",\"dtQty\"])$(id).oninput=()=>{dtClearPreview();dtControls()};\n$(\"dtCancel\").onclick=()=>{dtClearPreview();dtControls()};\nfor(const [id,side,all] of [[\"dtSell\",\"sell_first\",false],[\"dtCover\",\"cover\",false],[\"dtClose\",\"cover\",true]])$(id).onclick=()=>paperWork(async()=>{const ep=paperEpoch,symbol=$(\"dtSymbol\").value,quantity=all?dtState?.positions?.find(p=>p.symbol===symbol)?.quantity:Number($(\"dtQty\").value);if(!Number.isSafeInteger(quantity)||quantity<1)throw Error(\"請輸入整數股數\");dtClearPreview();const p=await paperFetch(\"/api/paper/daytrade/preview\",{symbol,side,quantity});if(ep!==paperEpoch)return;dtPreview=p;dtId=crypto.randomUUID();$(\"dtPreviewText\").textContent=paperNames[symbol]+\" ｜ \"+(side===\"cover\"?\"回補\":\"先賣\")+\" \"+integer(quantity)+\" 股 × \"+paperNum(p.priceCents)+\" ｜ 成交後可用符文石 \"+paperNum(p.balanceCents)+\" ｜ 預計已實現 \"+paperSigned(p.realizedCents)+\" ｜ 確認期限 \"+fmtTime(p.expiresAt);$(\"dtPreview\").hidden=false;dtControls()});\n$(\"dtConfirm\").onclick=()=>paperWork(async()=>{const ep=paperEpoch,p=dtPreview;if(!p)return;const x=await paperFetch(\"/api/paper/daytrade/order\",{symbol:p.symbol,side:p.side,quantity:p.quantity,priceCents:p.priceCents,quoteAt:p.quoteAt,revision:p.revision,policyRevision:p.policyRevision,approvalRevision:p.approvalRevision,openedDay:p.openedDay,expiresAt:p.expiresAt,confirmToken:p.confirmToken,orderId:dtId});if(ep!==paperEpoch)return;dtClearPreview();dtRender(x.account);const a=await paperFetch(\"/api/paper/account\");if(ep===paperEpoch)paperRender(a)});\n\n$(\"creditRefresh\").onclick=()=>paperWork(async()=>{const ep=paperEpoch;const r=await paperFetch(\"/api/paper/credits/history\");if(ep!==paperEpoch)return;$(\"creditRows\").replaceChildren();for(const g of r.grants){const tr=node(\"tr\",\"\");for(const v of [fmtTime(g.granted_at),paperNum(g.amount_cents),g.reason,paperNum(g.resulting_balance_cents)])tr.append(node(\"td\",v));$(\"creditRows\").append(tr)}$(\"creditStatus\").textContent=r.grants.length?\"顯示最近 \"+integer(r.grants.length)+\" 筆券商發放。\":\"尚無券商發放紀錄。\"});\n$(\"paperRefresh\").onclick=()=>!paperState?.activated?ensurePaperAccount(brokerPaused):paperWork(async()=>{const epoch=paperEpoch;const a=await paperFetch(\"/api/paper/account\");if(epoch===paperEpoch){paperClearPreview();paperRender(a);if(a.activated)await dtRefresh()}});\n$(\"paperStart\").onclick=()=>ensurePaperAccount(brokerPaused);\nfor(const id of [\"paperProduct\",\"paperQty\"])$(id).oninput=()=>{if(!paperBusy){paperClearPreview();paperControls()}};\n$(\"paperCancel\").onclick=()=>{paperClearPreview();paperSet(\"已取消預覽。\");paperControls()};\nasync function paperMakePreview(side){paperClearPreview();await paperWork(async()=>{const epoch=paperEpoch,quantity=[\"close\",\"reverse\"].includes(side)?paperSelected()?.quantity:Number($(\"paperQty\").value),symbol=$(\"paperProduct\").value;if(!Number.isSafeInteger(quantity)||quantity<1)throw Error(\"請輸入有效整數股數\");const x=await paperFetch(\"/api/paper/preview\",{symbol,side,quantity});if(epoch!==paperEpoch)return;paperPreview=x;paperOrderId=crypto.randomUUID();const lines=$(\"paperPreviewLines\");lines.replaceChildren();for(const s of [paperNames[x.symbol]+\" ｜ \"+({buy:\"買進\",sell:\"賣出\",close:\"全部平倉\",reverse:\"反沖平倉\"}[x.side])+\" \"+integer(x.quantity)+\" 股\",\"成交報價 \"+paperNum(x.priceCents)+\" 點 ｜ 行情 \"+fmtTime(x.quoteAt),\"金額 \"+paperNum(x.amountCents)+\" 點\",...(x.reverse?[paperNames[x.reverse.symbol]+\" ｜ 同時買進 \"+integer(x.reverse.quantity)+\" 股 × \"+paperNum(x.reverse.priceCents)+\" 點，行情 \"+fmtTime(x.reverse.quoteAt)]:[]),\"成交後可用點數 \"+paperNum(x.balanceCents),\"本次已實現 \"+paperSigned(x.realizedCents)+\" 點\",\"確認期限 \"+fmtTime(x.expiresAt)])lines.append(node(\"p\",s));$(\"paperPreview\").hidden=false;paperSet(\"請確認預覽價格與數量。\")})}\nfor(const [id,side] of [[\"paperBuy\",\"buy\"],[\"paperSell\",\"sell\"],[\"paperClose\",\"close\"],[\"paperReverse\",\"reverse\"]])$(id).onclick=()=>paperMakePreview(side);\n$(\"paperConfirm\").onclick=()=>{return paperWork(async()=>{const epoch=paperEpoch,x=paperPreview;if(!x)return;const r=await paperFetch(\"/api/paper/order\",{symbol:x.symbol,side:x.side,quantity:x.quantity,priceCents:x.priceCents,quoteAt:x.quoteAt,revision:x.revision,reverse:x.reverse,expiresAt:x.expiresAt,confirmToken:x.confirmToken,orderId:paperOrderId});if(epoch!==paperEpoch)return;paperClearPreview();paperRender(r.account);paperSet(r.replayed?\"此筆訂單已成交（未重複扣款）。\":\"正式交易所成交完成（已更新你的符文石與持股）。\")})};\n\nlet recSession=null,recState=null,recPreview=null,recBusy=false,recEpoch=0;\nconst recNames={NAGI:\"皓賢正股\",NAGIR:\"皓賢反1\",NAGIL:\"皓賢正2\"},recActions={reduce:\"減倉\",close:\"全部平倉\",swap:\"正反換向\"},recStatuses={pending:\"待審核\",processing:\"券商處理中\",executed:\"已執行\",rejected:\"審核未通過\",failed:\"處理失敗\",canceled:\"已取消\"};\nfunction recClearPreview(){recPreview=null;$(\"recPreview\").hidden=true;$(\"recPreviewText\").textContent=\"\"}\nfunction clearRecognition(){recEpoch++;recSession=null;recState=null;recBusy=false;recClearPreview();$(\"recPanel\").hidden=true;$(\"recRows\").replaceChildren()}\nconst recSet=s=>$(\"recStatus\").textContent=s;\nasync function recFetch(path,body){if(!recSession||Date.now()>=recSession.expiresAt)throw Error(\"登入逾時，請重新登入 Twitch\");const h={authorization:\"Bearer \"+recSession.token},o={method:body===undefined?\"GET\":\"POST\",headers:h,cache:\"no-store\"};if(body!==undefined){h[\"content-type\"]=\"application/json\";o.body=JSON.stringify(body)}const r=await fetch(path,o),j=await r.json();if(!r.ok)throw Object.assign(Error(j.error||\"申請暫不可用\"),{status:r.status});return j}\nfunction recControls(){const sym=$(\"recSymbol\").value,held=recState?.holdings?.[sym],open=recState?.requests?.some(v=>v.symbol===sym&&[\"pending\",\"processing\"].includes(v.status));$(\"recHeld\").textContent=Number.isSafeInteger(held)?\"已同步認購股數：\"+integer(held)+\" 股\"+(open?\" ｜ 已有申請待處理\":\"\"):\"尚未取得有效同步持股\";\n const off=recBusy||recState?.settings?.paused!==false||!held||open;\n $(\"recReduce\").disabled=off||held<2;$(\"recClose\").disabled=off;$(\"recSwap\").disabled=off||sym===\"NAGIL\";$(\"recConfirm\").disabled=recBusy||!recPreview;$(\"recBack\").disabled=recBusy;$(\"recRefresh\").disabled=recBusy;$(\"recSymbol\").disabled=recBusy;$(\"recQty\").disabled=recBusy}\nfunction recRender(s){recState=s;recSet(s.settings.paused?\"券商暫停新申請：\"+(s.settings.reason||\"尚未開放\"):\"券商目前接受申請，成交須另行核對。\");$(\"recRows\").replaceChildren();\n for(const r of s.requests){const tr=node(\"tr\",\"\");for(const v of [fmtTime(r.created_at),recNames[r.symbol],recActions[r.action],integer(r.quantity),recStatuses[r.status],r.reason||\"—\"])tr.append(node(\"td\",v));const td=node(\"td\",\"\");if(r.status===\"pending\"){const b=node(\"button\",\"取消申請\",\"paper-muted\");b.type=\"button\";b.onclick=()=>recWork(async()=>{const ep=recEpoch;await recFetch(\"/api/recognition/cancel\",{id:r.id});const data=await recFetch(\"/api/recognition/account\");if(ep===recEpoch){recRender(data);recSet(\"申請已取消。\")}});td.append(b)}else td.textContent=\"—\";tr.append(td);$(\"recRows\").append(tr)}recControls()}\nasync function recWork(fn){if(recBusy)return;const ep=recEpoch;recBusy=true;recControls();try{await fn()}catch(e){if(ep===recEpoch){recSet(e.message);if(e.status===409)recClearPreview()}}finally{if(ep===recEpoch){recBusy=false;recControls()}}}\nasync function openRecognition(s){if(!s?.token)return;recSession=s;$(\"recPanel\").hidden=false;const ep=recEpoch;await recWork(async()=>{const data=await recFetch(\"/api/recognition/account\");if(ep===recEpoch)recRender(data)})}\n$(\"recRefresh\").onclick=()=>recWork(async()=>{const ep=recEpoch;const data=await recFetch(\"/api/recognition/account\");if(ep===recEpoch){recClearPreview();recRender(data)}});\nfor(const id of [\"recSymbol\",\"recQty\"])$(id).oninput=()=>{recClearPreview();recControls()};\nfor(const [id,action] of [[\"recReduce\",\"reduce\"],[\"recClose\",\"close\"],[\"recSwap\",\"swap\"]])$(id).onclick=()=>{if(recBusy)return;recClearPreview();const symbol=$(\"recSymbol\").value,held=recState?.holdings?.[symbol],quantity=action===\"reduce\"?Number($(\"recQty\").value):held;if(!Number.isSafeInteger(quantity)||quantity<=0||quantity>held||(action===\"reduce\"&&quantity===held)){recSet(\"減倉股數須為小於持股的正整數。\");return}recPreview={id:crypto.randomUUID(),symbol,action,quantity};$(\"recPreviewText\").textContent=recNames[symbol]+\" ｜ \"+recActions[action]+\" \"+integer(quantity)+\" 股\"+(action===\"swap\"?\"，換向至 \"+recNames[symbol===\"NAGI\"?\"NAGIR\":\"NAGI\"]:\"\");$(\"recPreview\").hidden=false;recControls()};\n$(\"recBack\").onclick=()=>{recClearPreview();recControls()};\n$(\"recConfirm\").onclick=()=>recWork(async()=>{const ep=recEpoch;if(!recPreview)return;await recFetch(\"/api/recognition/request\",recPreview);const data=await recFetch(\"/api/recognition/account\");if(ep===recEpoch){recClearPreview();recRender(data);recSet(\"申請已送交券商，尚未執行。\")}});\n\n$(\"clear\").onclick=()=>{clear();status(\"已清除本次查詢。\")};$(\"accountLogout\").onclick=()=>logoutHolder(paperSession);\n$(\"login\").onclick=async()=>{try{if(!config?.clientId)throw Error(\"主播尚未同步 Twitch Client ID\");const verifier=b64(crypto.getRandomValues(new Uint8Array(32))),state=b64(crypto.getRandomValues(new Uint8Array(24))),challenge=b64(await sha(verifier));sessionStorage.setItem(\"nagi-pkce-v1\",JSON.stringify({verifier,state,at:Date.now(),view:[\"trade\",\"reports\",\"credit\"].includes(new URLSearchParams(location.search).get(\"view\"))?new URLSearchParams(location.search).get(\"view\"):\"portfolio\",symbol:new URLSearchParams(location.search).get(\"symbol\"),side:new URLSearchParams(location.search).get(\"side\")}));location.assign(\"https://id.twitch.tv/oauth2/authorize?\"+new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:\"code\",scope:\"\",state,code_challenge:challenge,code_challenge_method:\"S256\"}))}catch(e){status(e.message)}};\n$(\"form\").onsubmit=async e=>{e.preventDefault();clear();const code=$(\"code\").value.trim();$(\"code\").value=\"\";if(!/^NAGI-[A-Za-z0-9_-]{22}$/.test(code)){status(\"請輸入正確的個人查詢碼。\");return}try{status(\"正在查詢…\");const hash=hex(await sha(\"lookup:\"+code)),r=await post(\"/api/holder-code\",{hash}),key=await crypto.subtle.importKey(\"raw\",await sha(\"encryption:\"+code),{name:\"AES-GCM\"},false,[\"decrypt\"]),plain=await crypto.subtle.decrypt({name:\"AES-GCM\",iv:unb64(r.iv)},key,unb64(r.data));render(JSON.parse(D.decode(plain)),r.syncedAt)}catch(e){status(e.message)}};\nlet expiryTimer=null,loginConfigTask=null;\nfunction loadLoginConfig(){\n if(config?.clientId)return Promise.resolve(config);\n if(!loginConfigTask)loginConfigTask=fetch(\"/api/holder-config\",{cache:\"no-store\"})\n  .then(r=>r.json()).then(data=>{config=data;$(\"login\").disabled=!data.clientId;return data})\n  .catch(()=>null).finally(()=>{loginConfigTask=null});\n return loginConfigTask;\n}\nfunction sessionMessage(message,retry=null){\n $(\"loginPanel\").hidden=true;$(\"sessionPanel\").hidden=false;\n $(\"sessionMessage\").textContent=message;\n $(\"sessionRetry\").hidden=!retry;$(\"sessionRetry\").onclick=retry;\n}\nasync function showHolderLogin(message){\n const data=await loadLoginConfig();\n if(paperSession)return;\n $(\"sessionPanel\").hidden=true;$(\"loginPanel\").hidden=false;\n status(message||(data?.syncedAt?\"最近同步：\"+fmtTime(data.syncedAt):\"暫時讀不到登入設定，請重新整理。\"));\n}\nasync function holderRequest(path,body={},nonce=null){\n const headers={\"content-type\":\"application/json\",\"x-holder-client\":\"1\"};\n if(nonce)headers[\"x-holder-session\"]=nonce;\n const r=await fetch(path,{method:\"POST\",headers,body:JSON.stringify(body),\n  mode:\"same-origin\",credentials:\"same-origin\",cache:\"no-store\",redirect:\"error\",\n  referrerPolicy:\"strict-origin\",keepalive:path===\"/api/holder-logout\"});\n const data=await r.json();\n if(!r.ok)throw Object.assign(Error(data.error||\"暫時無法確認登入狀態\"),{status:r.status});\n return data;\n}\nlet holderChannel;\ntry{\n if(typeof window!==\"undefined\"&&typeof BroadcastChannel===\"function\"){\n  holderChannel=new BroadcastChannel(\"hs-viewer-session-v1\");\n  holderChannel.onmessage=({data})=>{\n   if(data===\"changed\"&&paperSession){clear();status(\"其他分頁已登出或切換帳戶，請重新整理。\")}\n  };\n }\n}catch{}\nasync function logoutHolder(previous){\n if(!previous)return;\n if(paperSession)clear();\n sessionMessage(\"正在登出…\");\n try{\n  if(previous.nonce)await holderRequest(\"/api/holder-logout\",{},previous.nonce);\n  holderChannel?.postMessage(\"changed\");\n  await showHolderLogin(\"已登出此交易工作台。\");\n }catch(e){\n  if(e.status===409)return showHolderLogin(\"帳戶已切換，請重新整理。\");\n  sessionMessage(\"連線中斷，尚未確認登出。請重試。\",()=>logoutHolder(previous));\n }\n}\nfunction enterAccountView(target){\n if(!paperSession||!paperState?.activated)return;\n const view=[\"trade\",\"reports\",\"credit\"].includes(target.view)?target.view:\"portfolio\";\n if(view===\"trade\"){\n  const symbol=target.symbol===\"NAGIL\"?\"NAGI2\":target.symbol;\n  if(Object.hasOwn(paperNames,symbol))bookSelectSymbol(symbol);\n  if(Object.hasOwn(bookSides,target.side))bookChoose(target.side);\n }\n if(view!==\"portfolio\")switchAccountView(view);\n if(typeof history.replaceState===\"function\")history.replaceState({exchangeView:view},\"\",accountPathFor(view));\n}\nasync function initializeHolder(){\n const qs=new URLSearchParams(location.search),code=qs.get(\"code\"),state=qs.get(\"state\"),error=qs.get(\"error\");\n if(code||error){\n  history.replaceState(null,\"\",\"/holders\");\n  try{\n   const raw=sessionStorage.getItem(\"nagi-pkce-v1\");\n   sessionStorage.removeItem(\"nagi-pkce-v1\");\n   if(error)throw Error(\"Twitch 未完成授權，請重新登入。\");\n   const pending=raw?JSON.parse(raw):null;\n   if(!pending||!state||pending.state!==state||!Number.isFinite(pending.at)||Date.now()-pending.at>600000)throw Error(\"登入流程已過期，請重新登入\");\n   sessionMessage(\"正在驗證 Twitch 帳戶…\");\n   const r=await holderRequest(\"/api/holder-login\",{code,verifier:pending.verifier});\n   holderChannel?.postMessage(\"changed\");\n   await openPaperSession(r.paperSession,r.expectLegacy??(!!r.holder&&!r.holder.noLegacy||!!r.legacyUnknown));\n   enterAccountView(pending);\n  }catch(e){await showHolderLogin(e.message)}\n  return;\n }\n sessionMessage(\"正在確認登入狀態…\");\n try{\n  const r=await holderRequest(\"/api/holder-session\");\n  if(r.paperSession===null)return showHolderLogin();\n  await openPaperSession(r.paperSession,r.expectLegacy,true);\n  enterAccountView({view:qs.get(\"view\"),symbol:qs.get(\"symbol\"),side:qs.get(\"side\")});\n }catch(e){\n  if(!paperSession)sessionMessage(\"暫時無法確認登入狀態，請檢查連線後重試。\",initializeHolder);\n }\n}\nif(typeof window!==\"undefined\"&&window.addEventListener){\n // Never show an earlier account snapshot from the browser's back/forward cache.\n window.addEventListener(\"pagehide\",event=>{if(event.persisted)document.body.hidden=true});\n window.addEventListener(\"pageshow\",event=>{if(event.persisted)location.reload()});\n document.addEventListener(\"visibilitychange\",()=>{\n  if(document.visibilityState===\"visible\"&&paperSession){\n   if(Date.now()>=paperSession.expiresAt){clearPaperSession();status(\"登入已過期，請重新登入。\")}\n   else refreshAccountQuiet();\n  }\n });\n}\ninitializeHolder();\n// Optional modular paper margin panel; uses only the existing authenticated paper session.\nlet marginState=null,marginPreviewData=null,marginOrderId=null,marginBusy=false,marginEpoch=0,marginLoading=false;\nconst marginLabels={finance_buy:'融資買進',finance_sell:'融資賣出／還款',margin_short:'融券賣出',margin_cover:'融券回補',borrow:'借券',borrow_sell:'借券賣出',borrow_return:'未賣借券歸還',borrow_cover:'借券買回並歸還',credit_topup:'信用交易補繳',sbl_topup:'借券補繳'};\nconst marginKinds={financed:'融資持股',marginShort:'融券空單',borrowed:'借券未賣',borrowShort:'借券已賣'};\nconst marginOpening=['finance_buy','margin_short','borrow','borrow_sell'];\nconst marginPolicyField={finance_buy:'financing',margin_short:'margin_short',borrow:'borrow',borrow_sell:'borrow'};\nconst marginQuantityKind={finance_sell:'financed',margin_cover:'marginShort',borrow_sell:'borrowed',borrow_return:'borrowed',borrow_cover:'borrowShort'};\nconst marginTopup=a=>a==='credit_topup'||a==='sbl_topup';\nconst marginTell=s=>$('marginStatus').textContent=s;\nconst marginMoney=n=>paperNum(n);\nconst marginReset=()=>{marginPreviewData=null;marginOrderId=null;$('marginPreviewBox').hidden=true;$('marginPreviewLines').replaceChildren()};\nfunction marginClear(){marginEpoch++;marginState=null;marginBusy=false;marginLoading=false;marginReset();$('marginPanel').hidden=true;$('marginRiskCards').replaceChildren();$('marginLots').replaceChildren();$('marginOrders').replaceChildren();$('marginIndicator').textContent='—'}\nfunction marginControls(){\n const symbol=$('marginProduct').value,action=$('marginAction').value,p=marginState?.policy?.[symbol],risk=marginState?.risk,opening=marginOpening.includes(action),topup=marginTopup(action),type=marginQuantityKind[action],quantity=Number($('marginQty').value);\n $('marginQtyLabel').textContent=topup?'補繳數量（整數交易所符文石）':'整數股數';\n const a=marginState?.approval,f=action==='finance_buy'?'financing_cents':action==='margin_short'?'short_cents':'borrow_cents',personal=a?.status==='approved'&&a[f]>0,allowed=opening?!!p?.[marginPolicyField[action]]&&personal:true,held=type?(marginState?.lots||[]).filter(l=>l.kind===type&&l.symbol===symbol).reduce((n,l)=>n+l.quantity,0):null;\n const group=action==='credit_topup'?'credit':'sbl';\n $('marginEligibility').textContent=opening?(allowed?'商品及個人信用戶均已核准；額度仍以伺服器查核為準。':!personal?'個人尚未核准對應額度，請先免費申請或聯絡券商。':'券商尚未開啟本商品此類信用交易。'):held!==null?'可用部位 '+integer(held)+' 股（不含現股帳戶）。':topup?'從可用交易所符文石鎖入對應擔保；全部對應部位結清後釋回。':'減少既有部位可在有效行情下預覽。';\n const disabled=marginBusy||marginLoading||!marginState?.activated||!paperState?.open;\n $('marginPreviewBtn').disabled=disabled||!Number.isSafeInteger(quantity)||quantity<1||quantity>100000||!allowed||(opening&&risk?.blocked===true)||(type&&held<quantity)||(topup&&!risk?.[group]?.has);\n $('marginConfirm').disabled=disabled||!marginPreviewData;$('marginCancel').disabled=marginBusy;$('marginRefresh').disabled=marginBusy||marginLoading;\n for(const id of ['marginProduct','marginAction','marginQty'])$(id).disabled=marginBusy;\n}\nfunction marginRender(s){\n marginState=s;$('marginPanel').hidden=!s?.activated;if(!s?.activated)return;\n const approval=s.approval||{status:'none',revision:0},usage=s.approvalUsage||{},names={none:'尚未申請',pending:'申請待券商核准',approved:'已核准',denied:'未核准',suspended:'已停用'};\n $('personalCreditStatus').textContent=(names[approval.status]||'待核對')+' ｜ 信用戶核對碼 '+(s.accountCode||'—')+(approval.reason?' ｜ '+approval.reason:'');\n const limits=$('personalCreditLimits');limits.replaceChildren();for(const [k,label] of [['financing_cents','融資本金額度'],['short_cents','融券額度'],['borrow_cents','借券額度']]){const d=node('div','','card');d.append(node('div',label,'muted'),node('div',marginMoney(approval[k]||0),'number'),node('div','已用 '+marginMoney(usage[k]||0),'muted'));limits.append(d)}\n $('personalCreditRequest').disabled=['pending','approved'].includes(approval.status);\n const risk=s.risk||{},blocked=risk.blocked===true,flag=$('marginIndicator');\n const unknown=risk.credit?.unknown||risk.sbl?.unknown;\n const anyOpen=Object.values(s.policy||{}).some(p=>p.financing||p.margin_short||p.borrow);\n flag.textContent=risk.expired?'參考到期・待處理':unknown?'行情待估・暫停開倉':risk.credit?.below||risk.sbl?.below?'追繳・暫停開倉':anyOpen?'資格依商品審核':'信用交易預設關閉';flag.classList.toggle('margin-warn',blocked);\n if(blocked)$('marginPanel').open=true;\n const cards=$('marginRiskCards');cards.replaceChildren();\n for(const [name,group] of [['整戶信用（130%）','credit'],['借券（120%）','sbl']]){\n  const r=risk[group]||{},card=node('div','','card');\n  const val=!r.has?'無部位':r.unknown?'待估':r.ratioPct===null?'無負債':num(r.ratioPct)+'%';\n  const detail=!r.has?'尚無模擬部位':r.unknown?'無有效市價；不得假設維持率':r.below?'低於門檻；暫停開倉':'維持率合格';\n  card.append(node('div',name,'muted'),node('div',val,'number '+(r.below?'margin-warn':'')),node('div',detail,'muted'));\n  if(r.noticeAt)card.append(node('div',(r.recorded?'已記錄':'待記錄')+'追繳 '+fmtTime(r.noticeAt)+' ｜ 參考期限 '+fmtTime(r.dueAt)+(r.overdue?'（逾期）':''),'muted'));\n  cards.append(card)\n }\n const c=node('div','','card');c.append(node('div','信用淨資產（已扣負債）','muted'),node('div',s.marginEquityCents===null?'待估':marginMoney(s.marginEquityCents),'number'),node('div','未償利息 '+marginMoney(risk.interestCents)+' ／額外信用擔保 '+marginMoney(s.creditExtraCents)+' ／借券擔保 '+marginMoney(s.sblExtraCents),'muted'));cards.append(c);\n const lots=$('marginLots');lots.replaceChildren();\n for(const l of s.lots||[]){const row=node('tr','');for(const v of [paperNames[l.symbol],marginKinds[l.kind],integer(l.quantity),l.quantity?marginMoney(l.basis/l.quantity):'—',marginMoney(l.loan),marginMoney(l.collateral),['marginShort','borrowShort'].includes(l.kind)?marginMoney(l.basis):'—',marginMoney(l.interest),l.pnlCents===null?'待估':paperSigned(l.pnlCents),fmtTime(l.maturityAt)+(l.matured?'・逾期':'')])row.append(node('td',v));lots.append(row)}\n const orders=$('marginOrders');orders.replaceChildren();for(const o of s.orders||[]){const row=node('tr',''),d=o.detail||{};for(const v of [fmtTime(o.executed_at),paperNames[o.symbol],marginLabels[o.action],integer(o.quantity)+(marginTopup(o.action)?' 符文石':' 股'),o.price_cents===null?'—':marginMoney(o.price_cents),paperSigned(d.cashChangeCents),marginMoney(d.interestCents),paperSigned(d.realizedDeltaCents)])row.append(node('td',v));orders.append(row)}\n marginTell(blocked?'信用風險待處理：可補繳或以有效行情減倉，禁止增加風險。不會自動強制成交。':'可用交易所符文石 '+marginMoney(s.balanceCents)+'；操作前必須重新確認有效模擬參考價。');marginControls();\n}\nasync function marginLoad(){\n if(!paperSession||!paperState?.activated){marginClear();return}\n const ep=++marginEpoch;marginLoading=true;marginReset();marginControls();\n try{\n  let s=await paperFetch('/api/paper/margin/account');if(ep!==marginEpoch)return;\n  const groups=[s.risk?.credit,s.risk?.sbl],need=groups.some(r=>r&&!r.unknown&&((r.below&&!r.recorded)||(!r.below&&r.recorded)));\n  if(need){s=await paperFetch('/api/paper/margin/risk-check',{});if(ep!==marginEpoch)return;paperClearPreview();const a=await paperFetch('/api/paper/account');if(ep!==marginEpoch)return;marginOriginalPaperRender(a)}\n  if(ep===marginEpoch)marginRender(s)\n }catch(e){if(ep===marginEpoch){$('marginPanel').hidden=false;marginTell(e.message);if(e.status===401)clearPaperSession()}}finally{if(ep===marginEpoch){marginLoading=false;marginControls()}}\n}\nasync function marginWork(fn){if(marginBusy||marginLoading||paperBusy)return;const ep=marginEpoch;marginBusy=true;marginControls();try{await fn(ep)}catch(e){if(ep===marginEpoch){marginTell(e.message);if(e.status===401)clearPaperSession();else if(e.status===409)marginReset()}}finally{if(ep===marginEpoch){marginBusy=false;marginControls()}}}\n$('marginRefresh').onclick=()=>marginLoad();\n$('personalCreditRequest').onclick=()=>marginWork(async ep=>{const a=marginState?.approval;if(!a||!confirm('免費申請模擬信用戶，等待券商審核？'))return;await paperFetch('/api/paper/margin/approval',{revision:a.revision,confirmed:true});if(ep===marginEpoch){marginRender(await paperFetch('/api/paper/margin/account'));marginTell('已提出免費信用戶申請，等待券商核准。')}});\nfor(const id of ['marginProduct','marginAction','marginQty'])$(id).addEventListener('input',()=>{marginReset();marginControls()});\n$('marginCancel').onclick=()=>{marginReset();marginTell('已取消信用試算（不成交）');marginControls()};\n$('marginPreviewBtn').onclick=()=>marginWork(async ep=>{\n marginReset();const action=$('marginAction').value,symbol=$('marginProduct').value,quantity=Number($('marginQty').value);\n if(!Number.isSafeInteger(quantity)||quantity<1||quantity>100000)throw Error('請輸入有效整數量');\n const x=await paperFetch('/api/paper/margin/preview',{action,symbol,quantity});if(ep!==marginEpoch)return;\n marginPreviewData=x;marginOrderId=crypto.randomUUID();const lines=$('marginPreviewLines');lines.replaceChildren();\n for(const t of [paperNames[symbol]+' ｜ '+marginLabels[action]+' ｜ '+integer(quantity)+(marginTopup(action)?' 交易所符文石':' 股'),x.quoteAt===null?'此為補繳／歸還，不採價格成交':'模擬參考價 '+marginMoney(x.priceCents)+' ・觀測 '+fmtTime(x.quoteAt),'參考金額 '+marginMoney(x.amountCents)+' ｜ 款項變動 '+paperSigned(x.cashChangeCents),'本金 '+marginMoney(x.principalCents)+' ｜ 擔保金 '+marginMoney(x.collateralCents),'虛擬費用 '+marginMoney(x.feeCents)+' ｜ 結清利息 '+marginMoney(x.interestCents),'本次已實現 '+paperSigned(x.realizedDeltaCents)+' ｜ 剩餘可用 '+marginMoney(x.balanceCents),'有效期限 '+fmtTime(x.expiresAt)+'；非實際交易'])lines.append(node('p',t));\n $('marginPreviewBox').hidden=false;marginTell('請核對模擬委託。')\n});\n$('marginConfirm').onclick=()=>marginWork(async ep=>{\n const x=marginPreviewData;if(!x)return;\n const r=await paperFetch('/api/paper/margin/order',{action:x.action,symbol:x.symbol,quantity:x.quantity,priceCents:x.priceCents,quoteAt:x.quoteAt,revision:x.revision,policyRevision:x.policyRevision,approvalRevision:x.approvalRevision,planHash:x.planHash,expiresAt:x.expiresAt,confirmToken:x.confirmToken,orderId:marginOrderId});\n if(ep!==marginEpoch)return;marginReset();marginRender(r.account);paperClearPreview();\n // Update ordinary paper cash/equity after the shared revision transaction.\n const a=await paperFetch('/api/paper/account');if(ep===marginEpoch){marginOriginalPaperRender(a);marginTell(r.replayed?'該信用模擬委託已處理，沒有重複扣款。':'信用模擬操作已完成。')}\n});\nconst marginOriginalPaperRender=paperRender,marginOriginalClearPaper=clearPaperSession;\npaperRender=function(s){\n if(hasBrokerLots(s))return pauseBrokerAccount(true);\n if(brokerPaused){\n  if(!s?.activated||(brokerIdentityKnown&&s.brokerSeparated!==true))return;\n  brokerPaused=false;switchAccountView(\"portfolio\");\n }\n brokerDisplay(s);marginOriginalPaperRender(s);renderPortfolioV32(s);if(s?.activated){$('marginPanel').hidden=false;if(accountViewMode===\"credit\")marginLoad()}else marginClear()};\nclearPaperSession=function(holdForSplit){marginClear();marginOriginalClearPaper(holdForSplit)};\n\n// Show only executable book levels returned by the exchange, never inferred quotes.\nlet bookSide=\"buy\",bookData=null,bookOwn=null,bookPending=null,bookPendingAttempted=false,bookPendingReserve=null,bookPendingBasis=null,bookBusy=false,bookSeq=0,reportMode=\"orders\",quietAccountBusy=false;\nconst bookName=s=>paperNames[s]||s;\nconst bookSay=m=>$(\"bookStatus\").textContent=m;\nconst bookMoney=c=>c==null?\"—\":paperNum(c);\nconst bookFormat=c=>c==null?\"\":(c/100).toFixed(2);\nfunction bookResetPreview(){\n bookPending=null;bookPendingAttempted=false;bookPendingReserve=null;bookPendingBasis=null;\n $(\"bookConfirmBox\").hidden=true;\n $(\"bookConfirmTitle\").textContent=\"確認正式委託\";\n $(\"bookConfirm\").hidden=false;$(\"bookConfirm\").textContent=\"確認送出\";\n $(\"bookOpenOrders\").hidden=true;\n}\nfunction bookTrial(b){\n const t=b?.trial;\n if(b?.reference!==null||t?.source!==\"ipo\"||![t.season,t.priceCents,t.minPriceCents,t.maxPriceCents].every(n=>Number.isSafeInteger(n)&&n>0))return null;\n return t.minPriceCents<=t.priceCents&&t.priceCents<=t.maxPriceCents&&t.maxPriceCents<=100000000?t:null;\n}\nfunction bookModeKey(b){\n const t=bookTrial(b);\n if(t)return [b.symbol,t.season,t.priceCents,t.minPriceCents,t.maxPriceCents].join(\"/\");\n return Number.isSafeInteger(b?.reference?.priceCents)&&b.reference.priceCents>0?b.symbol+\"/live\":null;\n}\nfunction bookDescribeMode(b){\n const t=bookTrial(b);\n\n $(\"bookHint\").textContent=t?\"試撮採 IPO 基準，價格優先，同價依下單時間排隊。轉回天梯報價後，未成交委託仍有效。\":\"價格優先，同價依下單時間排隊。未成交部分可撤單。\";\n $(\"bookDepthGuide\").textContent=!b?\"等待委託資料。\":t?\n  (b.asks.length?\"\":\"目前沒有賣單，可先掛買單。\")+\"已發行商品在試撮基準有效時，由券商按 IPO 基準自動造市，僅限現股。試撮期間禁止新增開空，可回補或撤單。\":\n  b.reference?\"五檔按實際委託彙總。券商自動造市會隨參考價調整，資金不足時減少或暫停委買，庫存不足時減少或暫停委賣。\":\"缺少有效參考價，券商暫停自動造市。\";\n for(const [id,side,empty] of [[\"ticketBid\",\"bids\",\"無買單\"],[\"ticketAsk\",\"asks\",\"無賣單\"]]){\n  const first=b?.[side]?.[0];\n  $(id).textContent=bookMoney(first?.priceCents);\n  $(id+\"Qty\").textContent=first?integer(first.quantity)+\" 股\":b?empty:\"—\";\n }\n $(\"bookPrice\").min=t?bookFormat(t.minPriceCents):\"0.01\";\n $(\"bookPrice\").max=t?bookFormat(t.maxPriceCents):\"1000000\";\n}\nfunction bookClearVisuals(message){bookData=null;bookDescribeMode(null);$(\"bookRef\").textContent=message;$(\"bookLast\").textContent=\"—\";$(\"bookTime\").textContent=\"等待新商品成交資料\";$(\"bookLevels\").replaceChildren();$(\"bookTrades\").replaceChildren()}\nfunction bookSelectSymbol(symbol){bookSeq++;bookClearVisuals(\"正在取得此商品行情\");$(\"bookSymbol\").value=symbol;$(\"bookPrice\").value=\"\";bookResetPreview();bookSay(\"等待此商品的行情及五檔。\");bookInputs()}\nfunction bookCanOrder(symbol){return bookData?.symbol===symbol&&bookModeKey(bookData)!==null}\nconst bookSides={buy:\"現股買進\",sell:\"現股賣出\",short:\"賣出開空\",cover:\"買進回補\"};\nconst bookSideIds={buy:\"bookBuy\",sell:\"bookSell\",short:\"bookShort\",cover:\"bookCover\"};\nconst bookIsBuy=side=>side===\"buy\"||side===\"cover\";\nconst bookIsShort=side=>side===\"short\"||side===\"cover\";\nfunction bookChoose(side){\n if(!Object.hasOwn(bookSides,side))return;\n bookSide=side;bookResetPreview();\n for(const [s,id] of Object.entries(bookSideIds))$(id).setAttribute(\"aria-pressed\",String(side===s));\n $(\"bookSubmit\").textContent=\"預覽\"+bookSides[side]+\"委託\";\n $(\"bookSubmit\").className=\"primary-order\"+(bookIsBuy(side)?\"\":\" sell\");\n bookInputs()\n}\n// Orders may have refreshed before the account snapshot. Never reuse older figures.\nconst bookLatest=()=>bookOwn?.revision>paperState?.revision?bookOwn:paperState?.orderbook;\nfunction bookShortState(symbol){\n const latest=bookLatest();\n // A stale response without the margin fields cannot price a short or a cover.\n if(latest?.shortMarginPct!==100||!Array.isArray(latest?.shorts)||![latest.shortCollateralCents,latest.pendingShortCollateralCents].every(n=>Number.isSafeInteger(n)&&n>=0))return null;\n const row=latest.shorts.find(p=>p.symbol===symbol)??{symbol,quantity:0,availableQuantity:0,availableProceedsCents:0,reservedQuantity:0,pendingShortQuantity:0,proceedsCents:0,collateralCents:0,pendingCollateralCents:0};\n const {quantity,availableQuantity,availableProceedsCents,reservedQuantity,pendingShortQuantity,proceedsCents,collateralCents,pendingCollateralCents}=row;\n if(![quantity,availableQuantity,availableProceedsCents,reservedQuantity,pendingShortQuantity,proceedsCents,collateralCents,pendingCollateralCents].every(n=>Number.isSafeInteger(n)&&n>=0)||\n    availableQuantity+reservedQuantity!==quantity||availableProceedsCents>proceedsCents||collateralCents!==proceedsCents)return null;\n return {...row,room:Math.max(0,100000-quantity-pendingShortQuantity)};\n}\nfunction bookCoverBasis(x,row){\n if(bookSide!==\"cover\"||!row||!x.valid||x.quantity>row.availableQuantity)return null;\n // Allocate proceeds in cents first. Collateral matches that allocation exactly.\n return Number(BigInt(row.availableProceedsCents)*BigInt(x.quantity)/BigInt(row.availableQuantity))\n}\nfunction bookReserve(x,row,basis){\n if(!row||!x.valid)return null;\n if(bookSide===\"short\")return x.quantity*x.priceCents;\n return basis==null?null:Math.max(0,x.quantity*x.priceCents-2*basis)\n}\nfunction bookShortAllowed(symbol){\n return bookData?.symbol===symbol&&bookData.shortAllowed===true&&!bookTrial(bookData)&&!!bookData.reference;\n}\nfunction bookBlockReason(x,cash,held,row,reserve){\n if(bookSide===\"short\"&&!bookShortAllowed(x.symbol))return x.trial?\"試撮中禁止新增開空。既有空單仍可買進回補。\":\"完成發行且天梯正式上市後，須有有效報價才能新增開空。\";\n if(!x.inBand&&$(\"bookPrice\").value)return \"\";\n if(!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>100000)return \"委託股數請填 1 至 100,000 的整數。\";\n if(!x.valid)return $(\"bookPrice\").value?\"請確認限價最多兩位小數，且單筆委託金額不超過 10,000,000 符文石。\":\"\";\n if(bookIsShort(bookSide)&&bookLatest()?.shortMarginPct===null)return \"開空保證金核對中，暫停新增開空及回補委託。\";\n if(bookIsShort(bookSide)&&!row)return \"空單資料尚未載入，請更新行情與持倉。\";\n if(bookSide===\"short\"&&x.quantity>row.room)return \"每檔空單與未成交開空委託合計上限 100,000 股，可再開空 \"+integer(row.room)+\" 股。\";\n if(bookSide===\"cover\"&&x.quantity>row.availableQuantity)return row.availableQuantity?\"可回補 \"+integer(row.availableQuantity)+\" 股，請調整股數。\":\"目前沒有可回補的空單。已掛回補單可到委託回報撤銷。\";\n if(bookSide===\"sell\"&&x.quantity>held)return \"可賣現股不足。\";\n const needed=bookIsShort(bookSide)?reserve:bookSide===\"buy\"?x.quantity*x.priceCents:0;\n if(needed>0&&(!Number.isSafeInteger(cash)||needed>cash))return \"可用符文石不足，這筆委託需預留 \"+paperNum(needed)+(bookSide===\"short\"?\" 作為 100% 自有保證金。\":\"。\");\n return \"\";\n}\nfunction bookInputValues(){const raw=$(\"bookPrice\").value,qty=$(\"bookQty\").value,quantity=/^\\d+$/.test(qty)?Number(qty):NaN,priceCents=Math.round(Number(raw)*100),symbol=$(\"bookSymbol\").value;const valid=/^\\d+(?:\\.\\d{1,2})?$/.test(raw)&&Number.isSafeInteger(priceCents)&&priceCents>0&&priceCents<=100000000&&Number.isSafeInteger(quantity)&&quantity>=1&&quantity<=100000&&Number.isSafeInteger(priceCents*quantity)&&priceCents*quantity<=1000000000;const t=bookTrial(bookData),inBand=!t||(priceCents>=t.minPriceCents&&priceCents<=t.maxPriceCents);\n return {symbol,quantity,priceCents,valid:valid&&inBand,inBand,trial:t}\n}\nfunction bookInputs(){\n const x=bookInputValues(),held=paperState?.positions?.find(p=>p.symbol===x.symbol)?.quantity??0;\n const short=bookIsShort(bookSide),cover=bookSide===\"cover\",row=short?bookShortState(x.symbol):null;\n const cash=bookOwn?.revision>paperState?.revision?bookOwn.balanceCents:paperState?.balanceCents;\n const basis=bookCoverBasis(x,row),reserve=bookReserve(x,row,basis);\n if(paperState?.activated)$(\"availableRunes\").textContent=Number.isSafeInteger(cash)&&cash>=0?bookMoney(cash):\"—\";\n const blocked=bookBlockReason(x,cash,held,row,reserve);\n $(\"bookShort\").disabled=bookBusy||!bookShortAllowed(x.symbol);\n if(bookPending?.side===\"short\"&&!bookPendingAttempted&&!bookShortAllowed(x.symbol))bookResetPreview();\n $(\"bookShort\").title=bookShortAllowed(x.symbol)?\"賣出開空\":\"試撮、未發行或無有效報價時暫停開空\";\n $(\"bookName\").textContent=bookName(x.symbol)+\" · \"+(x.symbol===\"NAGI2\"?\"NAGIL\":x.symbol);\n $(\"bookType\").textContent=short?\"虛擬空單\":\"現股\";\n $(\"bookMode\").textContent=(x.trial?\"上榜前試撮・\":\"\")+$(\"bookType\").textContent+\"限價委託\";\n $(\"bookCash\").textContent=bookMoney(cash);\n $(\"bookHeldLabel\").textContent=short?(cover?\"可回補股數\":\"剩餘開空上限（股）\"):\"可賣股數\";\n $(\"bookHeld\").textContent=integer(short?(cover?row?.availableQuantity:bookShortAllowed(x.symbol)?row?.room:0):held);\n $(\"bookAmount\").textContent=x.valid?paperNum(x.quantity*x.priceCents):\"—\";\n $(\"bookRisk\").hidden=!short||(!cover&&!bookShortAllowed(x.symbol));\n $(\"bookRisk\").textContent=!short?\"\":cover?\"回補限價總額超過按股分攤的鎖定賣款與自有保證金時，預留差額。回補成交才釋放保證金並結算損益。\":\"按限價 × 股數預扣 100% 自有保證金，成交價較高須補足差額，資金不足整筆拒絕。成交後另鎖定賣款，股價上漲會產生虧損。每檔含開空掛單最多 100,000 股。\";\n for(const id of [\"shortQuantityRow\",\"shortPendingRow\",\"shortEscrowRow\",\"shortCollateralRow\",\"shortProceedsRow\",\"shortReserveRow\",\"shortAfterRow\"])$(id).hidden=!short;\n $(\"bookShortQty\").textContent=row?integer(row.quantity)+\"／\"+integer(row.availableQuantity):\"—\";\n $(\"bookShortPending\").textContent=row?integer(row.pendingShortQuantity)+\"／\"+integer(row.reservedQuantity):\"—\";\n $(\"bookShortProceeds\").textContent=bookMoney(row?.proceedsCents);\n $(\"bookShortEscrow\").textContent=bookMoney(row?.pendingCollateralCents);\n $(\"bookShortCollateral\").textContent=bookMoney(row?.collateralCents);\n $(\"bookShortReserveLabel\").textContent=cover?\"本單另預留差額\":\"本單預留保證金\";\n $(\"bookShortReserve\").textContent=bookMoney(reserve);\n $(\"bookShortAfter\").textContent=reserve==null||!Number.isSafeInteger(cash)?\"—\":cash<reserve?\"不足 \"+bookMoney(reserve-cash):bookMoney(cash-reserve);\n $(\"bookConstraint\").hidden=!blocked;\n $(\"bookConstraint\").textContent=blocked;\n const outOfBand=!x.inBand&&!!$(\"bookPrice\").value;\n $(\"bookPrice\").setAttribute(\"aria-invalid\",String(outOfBand));\n $(\"bookRangeWarning\").hidden=!outOfBand;\n $(\"bookRangeWarning\").textContent=outOfBand?\"試撮限價請填 \"+paperNum(x.trial.minPriceCents)+\" 至 \"+paperNum(x.trial.maxPriceCents)+\"。\":\"\";\n const canOrder=bookCanOrder(x.symbol);\n const buy=bookIsBuy(bookSide),opposite=buy?bookData?.asks?.[0]:bookData?.bids?.[0];\n let wait=\"\";\n if(canOrder&&x.valid&&!blocked){\n  if(!opposite)wait=buy?\"目前沒有賣單，送出後將排隊等候。\":\"目前沒有買單，送出後將排隊等候。\";\n  else if(buy?x.priceCents<opposite.priceCents:x.priceCents>opposite.priceCents)\n   wait=(buy?\"買進限價低於最佳賣價\":\"賣出限價高於最佳買價\")+\"，依目前五檔需排隊等候。\";\n }\n $(\"bookWait\").hidden=!wait;$(\"bookWait\").textContent=wait;\n const disabled=bookBusy||!paperState?.activated||!canOrder||!x.valid||!!blocked;\n $(\"bookSubmit\").disabled=disabled;\n if(bookPending&&!bookPendingAttempted&&cover&&(bookPendingReserve!==reserve||bookPendingBasis!==basis)){\n  bookResetPreview();bookSay(\"可抵用賣款已更新，請重新預覽回補委託。\")\n }\n $(\"bookConfirm\").disabled=bookBusy||!bookPending||(!bookPendingAttempted&&(disabled||bookPending.symbol!==x.symbol||bookPending.side!==bookSide||bookPending.trialSeason!==x.trial?.season||bookPending.priceCents!==x.priceCents||bookPending.quantity!==x.quantity))\n}\nfunction bookEstimate(order,b){\n const estimate=$(\"bookEstimate\");\n estimate.hidden=!order?.trialSeason&&bookIsShort(order?.side);\n if(estimate.hidden){estimate.textContent=\"\";return}\n const buy=bookIsBuy(order.side),levels=(buy?b.asks:b.bids).slice(0,5);\n let left=order.quantity;\n for(const row of levels){\n  if(!Number.isSafeInteger(row?.quantity)||row.quantity<1||!Number.isSafeInteger(row.priceCents)||row.priceCents<1)continue;\n  if(order.trialSeason&&(row.priceCents<b.trial.minPriceCents||row.priceCents>b.trial.maxPriceCents))continue;\n  if(buy?row.priceCents<=order.priceCents:row.priceCents>=order.priceCents)left-=Math.min(left,row.quantity);\n  if(!left)break;\n }\n estimate.textContent=\"五檔總量含本人掛單，預估可撮合 \"+integer(order.quantity-left)+\" 股\"+(left?\"，另 \"+integer(left)+\" 股可能掛單等待。\":\"。\")+\"實際成交以送單時為準，不保證成交。若會與自己的掛單成交，整筆委託將被拒絕。\";\n}\nfunction bookLevelCell(v,side,max){const q=node(\"span\",\"\",\"depth-meter\"+(side===\"sell\"?\" ask\":\"\"));if(v){const bar=node(\"b\",\"\");bar.style.width=(100*v.quantity/max)+\"%\";q.append(bar,node(\"span\",integer(v.quantity)))}else q.append(node(\"span\",\"—\"));return q}\nfunction bookRender(x){\n const t=bookTrial(x);\n if(bookPending&&!bookPendingAttempted&&bookModeKey(x)!==bookModeKey(bookData))bookResetPreview();\n bookData=x;bookDescribeMode(x);\n if(bookPending&&!bookPendingAttempted)bookEstimate(bookPending,x);\n $(\"bookRef\").textContent=t?\"IPO 試撮基準 \"+paperNum(t.priceCents)+\" ｜ 限價 \"+paperNum(t.minPriceCents)+\"–\"+paperNum(t.maxPriceCents):x.reference?\"天梯參考價 \"+paperNum(x.reference.priceCents)+\" ｜ \"+fmtTime(x.reference.at)+(Number.isFinite(x.reference.rankContribution)?\" ｜ 天梯 \"+signed(x.reference.rankContribution)+\"%\":\"\")+(Number.isFinite(x.reference.crowdContribution)?\" ｜ 人氣 \"+signed(x.reference.crowdContribution)+\"%\":\"\"):\"暫停新增委託，舊單仍可撤銷。\";$(\"bookLast\").textContent=x.lastTrade?paperNum(x.lastTrade.priceCents):\"—\";$(\"bookTime\").textContent=x.lastTrade?fmtTime(x.lastTrade.at):\"尚無撮合成交\";const rows=$(\"bookLevels\"),max=Math.max(1,...x.bids.map(v=>v.quantity),...x.asks.map(v=>v.quantity));rows.replaceChildren();for(let i=0;i<5;i++){const b=x.bids[i],a=x.asks[i],line=node(\"div\",\"\",\"depth-row\"),bb=node(\"button\",b?paperNum(b.priceCents):\"—\",\"depth-buy\"),aa=node(\"button\",a?paperNum(a.priceCents):\"—\",\"depth-sell\");bb.disabled=!b;aa.disabled=!a;if(b)bb.onclick=()=>{$(\"bookPrice\").value=bookFormat(b.priceCents);bookChoose(bookIsShort(bookSide)?bookSide:\"sell\")};if(a)aa.onclick=()=>{$(\"bookPrice\").value=bookFormat(a.priceCents);bookChoose(bookIsShort(bookSide)?bookSide:\"buy\")};line.append(bookLevelCell(b,\"buy\",max),bb,aa,bookLevelCell(a,\"sell\",max));rows.append(line)}$(\"bookTrades\").replaceChildren();for(const t of x.trades.slice(0,8)){const tr=node(\"tr\",\"\");for(const v of [fmtTime(t.at),paperNum(t.priceCents),integer(t.quantity)])tr.append(node(\"td\",v));$(\"bookTrades\").append(tr)}if(!x.trades.length){const tr=node(\"tr\",\"\"),td=node(\"td\",\"尚無成交\",\"muted\");td.colSpan=3;tr.append(td);$(\"bookTrades\").append(tr)}if(!$(\"bookPrice\").value&&bookCanOrder(x.symbol))$(\"bookPrice\").value=bookFormat((t||x.reference).priceCents);bookInputs()}\n\nfunction capStrip(getSymbol){\n const root=document.getElementById('pbCapital');\n if(!root?.querySelector)return ()=>{};\n const base=['issued','treasury','outstanding','circulating'];\n const put=(name,value)=>root.querySelector('[data-cap=\"'+name+'\"]').textContent=value;\n let rows=[],asOf=0,last=0,busy=false;\n function draw(){\n  const sym=getSymbol(),e=rows.find(x=>x.symbol===(sym==='NAGIL'?'NAGI2':sym));\n  const stamp=e?.asOf??asOf;\n  const validTime=Number.isSafeInteger(stamp)&&stamp>0&&stamp<=Date.now()+10000&&Date.now()-stamp<=120000;\n  const ok=e&&validTime&&base.every(k=>Number.isSafeInteger(e[k])&&e[k]>=0&&e[k]<=100000000)\n   &&e.issued===e.outstanding+e.treasury&&e.circulating<=e.outstanding;\n  for(const k of base)put(k,ok?e[k].toLocaleString('zh-TW')+' 股':'—');\n  put('time',ok?'股本更新 '+new Date(stamp).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})+'（台北）':'股本資料暫時無法取得');\n  put('issue',ok?(e.issued?'發行完成':'尚未發行'):'發行待確認');\n  put('stage',ok&&e.listingStatus==='listed'?'天梯正式上市':ok&&e.listingStatus==='trial'?'試撮中':'天梯狀態待確認');\n }\n return async function update(force=false){\n  draw();\n  if(busy||(!force&&Date.now()-last<25000)||document.hidden)return;\n  busy=true;\n  try{\n   const options={credentials:'omit',cache:'no-store',redirect:'error'};\n   if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)options.signal=AbortSignal.timeout(10000);\n   const r=await fetch('/api/exchange/capital',options);\n   if(!r.ok)throw Error();\n   const data=await r.json();\n   if(data.version!=='V33.8'||!Array.isArray(data.products))throw Error();\n   rows=data.products.filter(p=>p&&typeof p.symbol==='string').map(({symbol,issued,treasury,outstanding,circulating,asOf,listingStatus})=>({symbol,issued,treasury,outstanding,circulating,asOf,listingStatus}));\n   asOf=data.asOf??0;\n  }catch{rows=[];asOf=0}finally{last=Date.now();busy=false;draw()}\n };\n}\n\nconst updateTradeCap=capStrip(()=>$(\"bookSymbol\").value);\nasync function bookRefresh(announce=true){if(!paperSession||accountViewMode!==\"trade\")return;updateTradeCap(announce);const seq=++bookSeq,symbol=$(\"bookSymbol\").value;try{const r=await fetch(\"/api/exchange/book?symbol=\"+encodeURIComponent(symbol),{cache:\"no-store\"}),x=await r.json();if(!r.ok)throw Error(x.error||\"五檔暫不可用\");if(seq!==bookSeq||symbol!==$(\"bookSymbol\").value||!paperSession)return;if(x.symbol!==symbol)throw Error(\"商品行情回覆不一致\");const changed=bookModeKey(bookData)!==bookModeKey(x),preview=bookPending;\n bookRender(x);\n if(preview&&!bookPending)bookSay(\"交易狀態已變更，請重新核對限價並預覽。\");\n else if(announce||changed||!bookCanOrder(symbol)||!$(\"bookStatus\").textContent)bookSay(bookTrial(x)?\"已開放試撮，可於委託回報撤銷未成交股數。\":bookCanOrder(symbol)?\"行情及五檔已更新。\":\"尚無有效報價，暫停新增掛單。\")\n }catch(e){if(seq===bookSeq){\n  if(!bookPendingAttempted)bookResetPreview();\n  bookClearVisuals(\"行情暫不可用，舊五檔已清除\");bookInputs();bookSay(\"行情讀取失敗：\"+e.message)\n }}\n}\nfunction reportRow(blocks,action){const r=node(\"div\",\"\",\"report-row\");for(const [main,sub,style] of blocks){const d=node(\"div\",\"\");d.append(node(\"b\",main,style||\"\"),node(\"small\",sub||\"\"));r.append(d)}if(action)r.append(action);else r.append(node(\"div\",\"\"));return r}\nfunction ownStatus(o){return o.status===\"filled\"?\"已全部成交\":o.status===\"canceled\"?\"已撤單\":o.filled?\"部分成交\":\"未成交\"}\nconst reportTradeText=t=>[bookName(t.symbol),bookSides[t.side]||\"—\",bookIsBuy(t.side)?\"up\":\"down\"];\nfunction bookShortTotals(summary){\n const proceeds=Array.isArray(summary?.shorts)?summary.shorts.reduce((n,p)=>n+p.proceedsCents,0):null;\n return \"開空掛單預留 \"+bookMoney(summary?.pendingShortCollateralCents)+\" ｜ 已成交自有保證金 \"+bookMoney(summary?.shortCollateralCents)+\" ｜ 鎖定賣款 \"+bookMoney(Number.isSafeInteger(proceeds)?proceeds:null)\n}\nfunction reportReserve(o){\n if(o.status!==\"open\"||!bookIsShort(o.side))return \"\";\n return (o.side===\"short\"?\" ｜ 預留保證金 \":\" ｜ 回補預留差額 \")+bookMoney(o.reservedCashCents)\n}\nfunction drawOwn(){if(!bookOwn)return;const orders=$(\"ownOrders\"),fills=$(\"ownFills\"),filter=$(\"reportFilter\").value;orders.replaceChildren();fills.replaceChildren();$(\"portfolioFills\").replaceChildren();const values=bookOwn.orders.filter(o=>filter===\"all\"||o.status===filter);for(const o of values){let action=null;if(o.status===\"open\"){action=node(\"button\",\"撤單\");action.onclick=()=>cancelOrder(o);action.disabled=bookBusy}const matches=bookOwn.fills.filter(t=>t.orderId===o.orderId),observed=matches.reduce((q,t)=>q+t.quantity,0),avg=observed&&observed===o.filled?matches.reduce((n,t)=>n+t.priceCents*t.quantity,0)/observed:null;orders.append(reportRow([reportTradeText(o),[integer(o.quantity)+\"／\"+integer(o.filled)+\" 股\",\"委量／已成\"],[paperNum(o.priceCents)+\"／\"+(avg==null?\"—\":paperNum(avg)),\"委價／成交均價\"],[ownStatus(o),fmtTime(o.createdAt)+reportReserve(o)]],action))}\nfor(const t of bookOwn.fills){\n const closed=t.side===\"sell\"||t.side===\"cover\";\n const realized=t.realizedCents==null?\"待確認\":paperSigned(t.realizedCents);\n const amount=t.priceCents*t.quantity;\n const note=closed?(t.side===\"cover\"?\"已釋放對應保證金 ｜ \":\"\")+\"已實現 \"+realized:t.side===\"short\"?\"按 100% 計保證金 \"+bookMoney(amount)+\" ｜ 賣款已鎖定 \"+bookMoney(amount):\"買入持股\";\n fills.append(reportRow([reportTradeText(t),[integer(t.quantity)+\" 股\",\"成交數量\"],[paperNum(t.priceCents),\"成交價\"],[fmtTime(t.at),note]]));\n if(closed)$(\"portfolioFills\").append(reportRow([reportTradeText(t),[integer(t.quantity)+\" 股\",\"成交股數\"],[paperNum(t.priceCents),\"成交價\"],[realized,fmtTime(t.at),tone(t.realizedCents)]]))\n}\nif(!values.length)orders.append(node(\"div\",\"目前沒有符合條件的委託單\",\"empty-report\"));if(!bookOwn.fills.length)fills.append(node(\"div\",\"目前沒有成交回報\",\"empty-report\"));if(!$(\"portfolioFills\").children.length)$(\"portfolioFills\").append(node(\"div\",\"近期沒有現股賣出或空單回補成交\",\"empty-report\"));$(\"reportOpenCount\").textContent=\"未完成 \"+integer(bookOwn.openCount)+\" 筆 ｜ 買進與回補預留 \"+bookMoney(bookOwn.reservedCashCents)+\" ｜ \"+bookShortTotals(bookOwn);$(\"reportTime\").textContent=(bookOwn.asOf?\"帳務時間 \":\"查詢時間 \")+fmtTime(bookOwn.asOf??Date.now());}\nasync function ownRefresh(){if(!paperSession||!paperState?.activated)return;const ep=paperEpoch;try{const o=await paperFetch(\"/api/exchange/orders\");if(ep!==paperEpoch||bookOwn?.revision>o.revision)return;bookOwn=o;drawOwn();bookInputs();$(\"reportStatus\").textContent=\"已確認本人委託與成交。\";$(\"portfolioFillStatus\").textContent=\"近期成交更新於 \"+fmtTime(o.asOf??Date.now())}catch(e){if(ep===paperEpoch){if(e.status===401){clearPaperSession();status(\"交易帳戶登入逾時，請重新登入。\")}else {$(\"reportStatus\").textContent=e.message;$(\"portfolioFillStatus\").textContent=\"近期成交未能更新：\"+e.message}}}}\nasync function refreshAccountQuiet(){if(!paperSession||!paperState?.activated||paperBusy||bookBusy||quietAccountBusy)return;const ep=paperEpoch;quietAccountBusy=true;try{const a=await paperFetch(\"/api/paper/account\");if(ep===paperEpoch&&a?.activated&&(!paperState||a.revision>=paperState.revision))paperRender(a)}catch(e){if(ep===paperEpoch&&e.status===401){clearPaperSession();status(\"交易帳戶登入逾時，請重新登入。\")}else if(ep===paperEpoch&&e.status===409)$(\"paperStatus\").textContent=\"帳務正在更新，請稍候重新整理。\"}finally{quietAccountBusy=false}}\nfunction reportChoose(which){reportMode=which;$(\"reportOrders\").setAttribute(\"aria-pressed\",String(which===\"orders\"));$(\"reportFills\").setAttribute(\"aria-pressed\",String(which===\"fills\"));$(\"reportOrdersBody\").hidden=which!==\"orders\";$(\"reportFillsBody\").hidden=which!==\"fills\"}\nasync function cancelOrder(o){if(bookBusy||!paperSession)return;if(typeof confirm===\"function\"&&!confirm(\"撤銷 \"+bookName(o.symbol)+\" \"+bookSides[o.side]+\" 剩餘 \"+o.remaining+\" 股委託？已成交部分不會取消。\"+(o.side===\"short\"?\"只退還未成交部分的預留保證金。\":o.side===\"cover\"?\"只退還未成交部分的預留差額，原空單仍保留。\":\"\")))return;const ep=paperEpoch;bookBusy=true;drawOwn();try{await paperFetch(\"/api/exchange/cancel\",{orderId:o.orderId});if(ep!==paperEpoch)return;bookSay(\"已撤銷 \"+bookName(o.symbol)+\" 的剩餘委託。\");const a=await paperFetch(\"/api/paper/account\");if(ep===paperEpoch){paperRender(a);await ownRefresh();if(ep===paperEpoch)$(\"reportStatus\").textContent=\"已撤銷剩餘委託。\"+(o.side===\"short\"?\"未成交部分的保證金已退回。\":o.side===\"cover\"?\"未成交部分的預留差額已退回。\":\"\")}}catch(e){if(ep===paperEpoch){if(e.status===401){clearPaperSession();status(\"交易帳戶登入逾時，請重新登入。\")}else $(\"reportStatus\").textContent=e.message}}finally{bookBusy=false;if(paperSession){drawOwn();bookInputs()}}}\nconst sheetAssetNames={availableCashCents:\"可用符文石\",orderBuyEscrowCents:\"買進與回補預留符文石\",orderShortEscrowCents:\"開空掛單預留保證金\",bookShortCollateralCents:\"虛擬空單自有保證金\",bookShortProceedsCents:\"虛擬空單鎖定賣款\",spotMarketCents:\"可用現股市值\",orderSellMarketCents:\"賣單預留庫存市值\",financedMarketCents:\"融資持股市值\",marginShortCollateralCents:\"融券擔保金\",marginShortProceedsCents:\"融券鎖定賣款\",sblBorrowedMarketCents:\"借券未賣市值\",sblCollateralCents:\"借券擔保品\",sblShortProceedsCents:\"借券賣出鎖定賣款\",creditExtraCents:\"信用追加擔保\",sblExtraCents:\"借券追加擔保\",daytradeCollateralCents:\"當沖鎖定擔保\",daytradeProceedsCents:\"當沖鎖定賣款\"};\nconst sheetDebtNames={bookShortCoverCents:\"虛擬空單回補義務\",financePrincipalCents:\"融資本金\",marginShortCoverCents:\"融券回補義務\",sblBorrowedReturnCents:\"借券未賣返還義務\",sblShortCoverCents:\"借券已賣回補義務\",accruedInterestCents:\"應付累計利息\",daytradeCoverCents:\"當沖回補義務\"};\n// Condensed audit view: group related assets/obligations, never conceal nonzero or unknown values.\nconst sheetAssetGroups=[\n [\"可用符文石\",[\"availableCashCents\"]],\n [\"買進與回補預留符文石\",[\"orderBuyEscrowCents\"]],\n [\"開空掛單預留保證金\",[\"orderShortEscrowCents\"]],\n [\"虛擬空單自有保證金\",[\"bookShortCollateralCents\"]],\n [\"虛擬空單鎖定賣款\",[\"bookShortProceedsCents\"]],\n [\"現股總市值\",[\"spotMarketCents\",\"orderSellMarketCents\"]],\n [\"融資持股市值\",[\"financedMarketCents\"]],\n [\"融券鎖定資產\",[\"marginShortCollateralCents\",\"marginShortProceedsCents\"]],\n [\"借券相關資產\",[\"sblBorrowedMarketCents\",\"sblCollateralCents\",\"sblShortProceedsCents\"]],\n [\"追加擔保\",[\"creditExtraCents\",\"sblExtraCents\"]],\n [\"當沖鎖定資金\",[\"daytradeCollateralCents\",\"daytradeProceedsCents\"]]\n];\nconst sheetDebtGroups=[\n [\"虛擬空單回補義務\",[\"bookShortCoverCents\"]],\n [\"融資本金\",[\"financePrincipalCents\"]],\n [\"融券回補義務\",[\"marginShortCoverCents\"]],\n [\"借券返還／回補\",[\"sblBorrowedReturnCents\",\"sblShortCoverCents\"]],\n [\"應付利息\",[\"accruedInterestCents\"]],\n [\"當沖回補義務\",[\"daytradeCoverCents\"]]\n];\nfunction sheetGroups(target,values,names,groups,full){target.replaceChildren();const entries=full?Object.entries(names).map(([k,label])=>[label,[k]]):groups;\n for(const [label,keys] of entries){const amounts=keys.map(k=>values?.[k]),known=amounts.filter(Number.isSafeInteger).reduce((n,v)=>n+v,0),missing=amounts.some(v=>!Number.isSafeInteger(v));if(!full&&!missing&&known===0)continue;\n  const row=node(\"div\",\"\",\"sheet-row\"),caption=node(\"span\",label);if(!full&&missing&&known!==0)caption.append(node(\"small\",\"已確認部分 \"+paperNum(known)));\n  row.append(caption,node(\"b\",missing?\"待估\":paperNum(known),missing?\"pending\":\"\"));target.append(row)}\n if(!target.children.length)target.append(node(\"div\",\"目前無此類項目\",\"sheet-none\"));\n}\n// Display-only view. Never update quotes, trade eligibility or risk inputs from trial prices.\nfunction sheetView(s){\n const strict=s?.activated&&s.balanceSheet?.version===1?s.balanceSheet:null;\n const b=strict?.estimate||strict,marks=new Map();\n for(const m of b?.trialMarks||[]){\n  if(Object.hasOwn(paperNames,m?.symbol)&&Number.isSafeInteger(m.priceCents)&&m.priceCents>0)marks.set(m.symbol,m.priceCents)\n }\n const complete=b?.complete===true&&[b.totalAssetsCents,b.totalLiabilitiesCents,b.netEquityCents].every(Number.isSafeInteger);\n const assets=complete?b.totalAssetsCents:b?.knownAssetsCents,debts=complete?b.totalLiabilitiesCents:b?.knownLiabilitiesCents;\n // Older partial snapshots have independent known totals but no explicit subtotal.\n const knownNet=b&&!Object.hasOwn(b,\"knownNetEquityCents\")&&[assets,debts].every(Number.isSafeInteger)?assets-debts:b?.knownNetEquityCents;\n const net=complete?b.netEquityCents:knownNet,pnl=complete?b.unrealizedCents:b?.knownUnrealizedCents;\n const missing=[...new Set(b?.missingSymbols||[])].filter(x=>Object.hasOwn(paperNames,x));\n const labels=!b||complete&&!marks.size?[\"資產總額\",\"負債總額\",\"淨資產\",\"整戶未實現損益\"]:\n  complete?[\"估計資產總額\",\"估計負債總額\",\"估計淨資產\",\"估計未實現損益\"]:\n  [\"已估資產\",\"已估負債\",\"已估淨額\",Number.isSafeInteger(pnl)?\"已估未實現損益\":\"未實現損益\"];\n return {b,marks,missing,complete,labels,assets,debts,net,pnl,asOf:b?.asOf??strict?.asOf}\n}\nfunction sheetSources(symbols,marks,caption){\n if(!symbols.length)return;\n const target=$(\"sheetSources\"),list=node(\"ul\",\"\",\"sheet-symbols\"+(marks?\"\":\" sheet-missing\"));\n if(caption)target.append(node(\"strong\",caption,\"sheet-source-caption\"));\n for(const symbol of symbols){\n  const item=node(\"li\",\"\");\n  item.append(node(\"span\",paperNames[symbol]));\n  if(marks)item.append(node(\"b\",paperNum(marks.get(symbol))));\n  list.append(item)\n }\n target.append(list)\n}\nfunction renderBalanceSheet(s,view=sheetView(s)){\n const {b,marks,missing,complete,labels,assets,debts,net,pnl,asOf}=view;\n const asset=$(\"sheetAssetRows\"),debt=$(\"sheetDebtRows\"),notice=$(\"sheetNotice\"),status=$(\"sheetStatus\"),scope=$(\"sheetScope\"),sources=$(\"sheetSources\");\n asset.replaceChildren();debt.replaceChildren();sources.replaceChildren();\n notice.className=\"sheet-status muted\";scope.hidden=true;scope.textContent=\"\";\n for(const [i,id] of [\"sheetAssets\",\"sheetLiabilities\",\"sheetNet\",\"sheetUnrealized\"].entries()){\n  const value=[assets,debts,net,pnl][i],el=$(id),known=Number.isSafeInteger(value);\n  $(id+\"Label\").textContent=labels[i];\n  el.textContent=!b?\"—\":known?(i===3?paperSigned(value):paperNum(value)):\"待估\";\n  const colour=i===3||i===2&&complete?tone(value):\"\";\n  el.className=b&&!known?\"sheet-pending-value\":(colour+(el.textContent.length>10?\" sheet-long\":\"\")).trim();\n }\n if(!b){$(\"sheetTime\").textContent=\"等待整戶帳務資料\";status.textContent=\"尚未取得整戶帳務，請重新整理。\";return}\n $(\"sheetTime\").textContent=\"帳務時間 \"+fmtTime(asOf);\n const full=!!$(\"sheetShowAll\").checked;\n $(\"sheetDetailHint\").textContent=(marks.size?\"含試撮發行價暫估 · \":\"\")+(full?\"完整會計科目，包含零值\":\"合併同類並隱藏零值，待估項目仍列出\");\n sheetGroups(asset,b.assets,sheetAssetNames,sheetAssetGroups,full);\n sheetGroups(debt,b.liabilities,sheetDebtNames,sheetDebtGroups,full);\n if(!complete||marks.size){\n  notice.className=\"sheet-status sheet-pending\";scope.hidden=false;\n  status.textContent=complete?\"以試撮發行價暫估\":\"整戶淨值待確認\";\n  scope.textContent=complete?\"上市後依天梯價重算\":\"已估淨額僅計可估項目\";\n  sheetSources([...marks.keys()],marks,complete?\"\":\"以試撮發行價暫估\");\n  sheetSources(missing,null,\"尚缺報價 · \"+integer(missing.length)+\" 檔\");\n  if(complete&&net<0){sources.append(node(\"div\",\"估計淨資產為負，請查看負債明細。\",\"sheet-warning\"));$(\"sheetDetails\").open=true}\n  return\n }\n status.textContent=net<0?\"整戶淨資產為負，請先處理既有負債。\":debts>0?\"已計入回補義務與其他負債。可用符文石請見帳戶餘額。\":\"目前無未結清負債。\";\n if(net<0){notice.className=\"sheet-status sheet-risk\";$(\"sheetDetails\").open=true}\n}\n$(\"sheetRefresh\").onclick=()=> $(\"paperRefresh\").onclick();$(\"sheetShowAll\").onchange=()=>renderBalanceSheet(paperState);\nfunction renderShortPositions(s,marks=sheetView(s).marks){\n const list=$(\"portfolioShorts\");list.replaceChildren();\n $(\"shortTotals\").textContent=s?.activated?bookShortTotals(s.orderbook):\"\";\n if(!s?.activated)return;\n const rows=s.orderbook?.shorts||[];\n for(const p of rows){\n  if(!p.quantity&&!p.pendingShortQuantity)continue;\n  const card=node(\"div\",\"\",\"hold-card\"),stock=node(\"div\",\"\"),exposure=node(\"div\",\"\"),cash=node(\"div\",\"\"),mark=node(\"div\",\"\");\n  const close=node(\"button\",\"買進回補\");close.type=\"button\";close.disabled=!(p.availableQuantity>0);\n  close.onclick=()=>{bookSelectSymbol(p.symbol);$(\"bookQty\").value=\"1\";bookChoose(\"cover\");switchAccountView(\"trade\",true)};\n  stock.append(node(\"b\",bookName(p.symbol)),node(\"small\",p.quantity?\"虛擬空單\":\"開空待成交\"),close);\n  exposure.append(node(\"b\",integer(p.quantity)+\"／\"+integer(p.availableQuantity)),node(\"small\",\"未平倉／可回補（股）\"),node(\"b\",integer(p.pendingShortQuantity)+\"／\"+integer(p.reservedQuantity)),node(\"small\",\"開空／回補掛單（股）\"));\n  cash.append(node(\"b\",bookMoney(p.pendingCollateralCents)),node(\"small\",\"開空掛單預留\"),node(\"b\",bookMoney(p.collateralCents)),node(\"small\",\"已成交自有保證金\"),node(\"b\",bookMoney(p.proceedsCents)),node(\"small\",\"鎖定賣款\"),node(\"b\",p.quantity?paperNum(p.proceedsCents/p.quantity):\"—\"),node(\"small\",\"開空均價\"));\n  const price=p.quantity&&p.liabilityCents==null?marks.get(p.symbol):null;\n  const liability=price?price*p.quantity:p.liabilityCents,pnl=price?p.proceedsCents-liability:p.unrealizedCents;\n  if(price)stock.append(node(\"small\",\"試撮發行價 \"+paperNum(price)));\n  mark.append(node(\"b\",p.quantity?(liability==null?\"待估\":paperNum(liability)):\"—\"),node(\"small\",price?\"估計回補義務\":\"回補義務\"),node(\"b\",p.quantity?(pnl==null?\"待估\":paperSigned(pnl)):\"—\",tone(pnl)),node(\"small\",price?\"估計空單未實現損益\":\"空單未實現損益\"));\n  card.append(stock,exposure,cash,mark);list.append(card)\n }\n if(!list.children.length)list.append(node(\"div\",\"尚無虛擬空單或開空掛單。\",\"empty-report\"))\n}\nfunction renderPortfolioV32(s){\n const view=sheetView(s);\n renderBalanceSheet(s,view);renderShortPositions(s,view.marks);\n if(!s?.activated)return;\n const locked=new Map((s.orderbook?.reservedShares||[]).map(p=>[p.symbol,p]));\n let cost=0,market=0,valuedCost=0,estimated=false,missing=false,valued=false;\n const list=$(\"portfolioHoldings\");list.replaceChildren();\n for(const p of s.positions){\n  const l=locked.get(p.symbol),qty=p.quantity+(l?.quantity||0);if(!qty)continue;\n  const c=p.costCents+(l?.costCents||0),needsPrice=p.quantity>0&&p.marketCents==null||l?.quantity>0&&l.marketCents==null;\n  const price=needsPrice?view.marks.get(p.symbol):null;\n  const m=needsPrice?(price?price*qty:null):(p.marketCents||0)+(l?.marketCents||0);\n  const gain=m==null?null:m-c,pct=gain==null||!c?\"—\":signed(gain/c*100)+\"%\";\n  cost+=c;\n  if(m==null)missing=true;\n  else{market+=m;valuedCost+=c;valued=true;if(price)estimated=true}\n  const r=node(\"div\",\"\",\"hold-card\"),stock=node(\"div\",\"\"),qtyBox=node(\"div\",\"\"),priceBox=node(\"div\",\"\"),pnlBox=node(\"div\",\"\");\n  stock.append(node(\"b\",p.label||bookName(p.symbol)),node(\"small\",\"一般現股\"));\n  if(l?.quantity)stock.append(node(\"small\",\"其中掛賣保留 \"+integer(l.quantity)+\" 股\"));\n  if(p.quantity>0){\n   const go=node(\"button\",\"賣出\");\n   go.onclick=()=>{bookSelectSymbol(p.symbol);bookChoose(\"sell\");switchAccountView(\"trade\",true)};\n   stock.append(go);\n  }\n  qtyBox.append(node(\"b\",integer(qty)),node(\"small\",\"股數・可賣 \"+integer(p.quantity)),node(\"b\",m==null?\"待估\":bookMoney(m)),node(\"small\",price?\"估計市值\":\"市值\"));\n  priceBox.append(node(\"b\",bookMoney(price??p.cents)),node(\"small\",price?\"試撮發行價\":\"參考現價\"),node(\"b\",paperNum(c/qty)),node(\"small\",\"成本均價\"));\n  pnlBox.append(node(\"b\",gain==null?\"待估\":paperSigned(gain),tone(gain)),node(\"small\",price?\"估計未實現損益\":\"未實現損益\"),node(\"b\",pct),node(\"small\",price?\"估計報酬率\":\"報酬率\"));\n  r.append(stock,qtyBox,priceBox,pnlBox);list.append(r)\n }\n if(!list.children.length)list.append(node(\"div\",\"尚無現股持倉。\",\"empty-report\"));\n const known=valued||!missing,unrealized=market-valuedCost;\n $(\"portfolioMarketLabel\").textContent=missing?\"已估現股市值\":estimated?\"估計現股總市值\":\"現股總市值\";\n $(\"portfolioPnlLabel\").textContent=(missing?\"已估\":estimated?\"估計\":\"\")+\"現股損益／報酬率\";\n $(\"portfolioCost\").textContent=paperNum(cost);$(\"portfolioMarket\").textContent=known?paperNum(market):\"待估\";\n $(\"portfolioPnl\").textContent=known?paperSigned(unrealized)+(valuedCost?\"（\"+signed(unrealized/valuedCost*100)+\"%）\":\"\"):\"待估\";\n $(\"portfolioPnl\").className=tone(known?unrealized:null);$(\"portfolioReserved\").textContent=bookMoney(s.orderbook?.reservedCashCents??0);\n $(\"portfolioRealized\").textContent=paperSigned(s.realizedCents);$(\"portfolioRealized\").className=tone(s.realizedCents);bookInputs()\n}\nfor(const [side,id] of Object.entries(bookSideIds))$(id).onclick=()=>{bookChoose(side);rememberTrade()};\n$(\"bookSymbol\").oninput=()=>{bookSelectSymbol($(\"bookSymbol\").value);rememberTrade();bookRefresh()};for(const id of [\"bookPrice\",\"bookQty\"])$(id).oninput=()=>{bookResetPreview();bookInputs()};for(const [id,field,step,min] of [[\"bookPMinus\",\"bookPrice\",-.01,.01],[\"bookPPlus\",\"bookPrice\",.01,.01],[\"bookQMinus\",\"bookQty\",-1,1],[\"bookQPlus\",\"bookQty\",1,1]])$(id).onclick=()=>{const v=Math.max(min,(Number($(field).value)||0)+step);$(field).value=field===\"bookPrice\"?v.toFixed(2):String(Math.round(v));bookResetPreview();bookInputs()};\n$(\"bookSubmit\").onclick=()=>{\n bookInputs();if($(\"bookSubmit\").disabled)return;\n const x=bookInputValues();if(!x.valid)return;\n bookResetPreview();\n const row=bookIsShort(bookSide)?bookShortState(x.symbol):null;\n bookPendingBasis=bookCoverBasis(x,row);bookPendingReserve=bookReserve(x,row,bookPendingBasis);\n bookPending={symbol:x.symbol,side:bookSide,quantity:x.quantity,priceCents:x.priceCents,orderId:crypto.randomUUID(),...(bookIsShort(bookSide)?{shortMarginPct:100}:{}),...(x.trial?{trialSeason:x.trial.season}:{})};\n bookEstimate(bookPending,bookData);\n $(\"bookConfirmText\").textContent=(x.trial?\"上榜前試撮｜\":\"\")+bookName(x.symbol)+\"｜\"+bookSides[bookSide]+\" \"+integer(x.quantity)+\" 股，限價 \"+paperNum(x.priceCents)+\"，委託金額 \"+paperNum(x.quantity*x.priceCents);\n $(\"bookConfirmNote\").textContent=bookSide===\"short\"?\"按限價預扣 100% 自有保證金 \"+bookMoney(bookPendingReserve)+\" 符文石。成交價高於限價須補足差額，資金不足整筆拒絕。賣款另行鎖定，撤單只退未成交部分的保證金。\":bookSide===\"cover\"?\"本次分攤鎖定賣款 \"+bookMoney(bookPendingBasis)+\"、自有保證金 \"+bookMoney(bookPendingBasis)+\"，另需預留 \"+bookMoney(bookPendingReserve)+\" 符文石。回補成交才釋放對應保證金並結算價差，撤單只退未成交部分的預留差額。\":\"買單預留符文石，賣單預留持股。成交後會更新正式帳戶的餘額與持股。\";\n bookSay(\"請核對委託內容，確認後才會送出。\");\n $(\"bookConfirmBox\").hidden=false;bookInputs()\n};\n$(\"bookBack\").onclick=()=>{\n const uncertain=bookPendingAttempted;\n bookResetPreview();bookInputs();\n bookSay(uncertain?\"請先到委託回報確認原單狀態，再決定是否重新下單。\":\"已返回，可調整限價或股數。\");\n};\n$(\"bookOpenOrders\").onclick=()=>{\n if($(\"bookOpenOrders\").hidden||!paperSession||bookBusy)return;\n bookResetPreview();bookInputs();\n $(\"reportFilter\").value=\"open\";reportChoose(\"orders\");drawOwn();\n switchAccountView(\"reports\",true);\n $(\"reportOrders\").focus?.();\n};\nfunction bookRejectSelf(p){\n const same=bookPending===p;\n bookSay(bookName(p.symbol)+\" \"+bookSides[p.side]+\" \"+integer(p.quantity)+\" 股未成立，原掛單未撤銷。\");\n if(!same)return; // The viewer may have edited the ticket while waiting.\n bookResetPreview();\n $(\"bookConfirmTitle\").textContent=\"委託未成立\";\n $(\"bookEstimate\").hidden=false;\n $(\"bookEstimate\").textContent=\"這筆委託會與您自己的\"+(bookIsBuy(p.side)?\"賣單或開空單\":\"買單或回補單\")+\"成交，因此整筆退回，成交 0 股。\";\n $(\"bookConfirmNote\").textContent=\"您可以返回調整限價或股數，也可以先查看原掛單，再決定是否撤單。\";\n $(\"bookConfirm\").hidden=true;$(\"bookOpenOrders\").hidden=false;\n $(\"bookConfirmBox\").hidden=false;\n}\n$(\"bookConfirm\").onclick=async()=>{\n bookInputs();if(bookBusy||!bookPending||$(\"bookConfirm\").disabled)return;\n const ep=paperEpoch,p=bookPending;\n bookPendingAttempted=true;bookBusy=true;bookInputs();\n $(\"bookConfirm\").textContent=\"送出中…\";bookSay(\"正在確認委託，請稍候。\");\n let accepted=false;\n try{\n  const r=await paperFetch(\"/api/exchange/order\",p);\n  if(ep!==paperEpoch)return;\n  accepted=true;bookResetPreview();\n  const a=await paperFetch(\"/api/paper/account\");\n  if(ep!==paperEpoch)return;\n  paperRender(a);await bookRefresh(false);\n  if(ep!==paperEpoch)return;\n  await ownRefresh();\n  if(ep===paperEpoch){\n   const latest=bookOwn?.orders?.find(o=>o.orderId===p.orderId);\n   const result=latest&&latest.filled>=r.order.filled?latest:r.order;\n   bookSay(r.refreshRequired&&!latest?\"已收到委託，請到委託回報確認最新狀態，勿重複送單。\":\n    \"委託已送出，\"+ownStatus(result)+\"。已成 \"+integer(result.filled)+\" 股，剩餘 \"+integer(result.remaining)+\" 股。\")\n  }\n }catch(e){\n  if(ep!==paperEpoch)return;\n  if(e.status===401){clearPaperSession();status(\"交易帳戶登入逾時，請重新登入。\")}\n  else if(accepted)bookSay(\"委託已受理，帳務更新失敗。請至委託回報查詢，勿重複下單。\");\n  else if(e.status===409&&e.code===\"SELF_TRADE\")bookRejectSelf(p);\n  else if([\"SHORT_MARGIN_LOW\",\"SHORT_MARGIN_REFRESH\",\"SHORT_MARGIN_PENDING\"].includes(e.code)){\n   if(bookPending===p)bookResetPreview();\n   bookSay(e.code===\"SHORT_MARGIN_PENDING\"?\"開空保證金核對中，委託未成立。請稍後更新持倉。\":e.code===\"SHORT_MARGIN_REFRESH\"?\"開空保證金規則已更新，委託未成立。請重新載入頁面。\":\"自有保證金不足，整筆委託未成立。成交價高於限價也須補足差額，請調整股數後重新預覽。\");\n   await ownRefresh()\n  }\n  else if(bookPending===p){\n   $(\"bookConfirm\").textContent=\"重試原委託\";\n   bookSay(e.message+\"（若連線未確認，請用原委託編號重試，避免重複下單。）\");\n  }else bookSay(e.message+\"（請先到委託回報確認原單狀態。）\");\n }finally{\n  bookBusy=false;\n  if(paperSession){bookInputs();if(accountViewMode===\"reports\")drawOwn()}\n }\n};\n$(\"bookRefresh\").onclick=()=>bookRefresh();$(\"reportRefresh\").onclick=ownRefresh;$(\"reportOrders\").onclick=()=>reportChoose(\"orders\");$(\"reportFills\").onclick=()=>reportChoose(\"fills\");$(\"reportFilter\").oninput=drawOwn;\n$(\"unrealizedTab\").onclick=()=>{$(\"unrealizedBody\").hidden=false;$(\"realizedBody\").hidden=true;$(\"unrealizedTab\").setAttribute(\"aria-pressed\",\"true\");$(\"realizedTab\").setAttribute(\"aria-pressed\",\"false\")};$(\"realizedTab\").onclick=()=>{$(\"unrealizedBody\").hidden=true;$(\"realizedBody\").hidden=false;$(\"unrealizedTab\").setAttribute(\"aria-pressed\",\"false\");$(\"realizedTab\").setAttribute(\"aria-pressed\",\"true\");ownRefresh()};\nconst priorExchangeClear=clearPaperSession;clearPaperSession=function(holdForSplit){$(\"sheetShowAll\").checked=false;renderBalanceSheet(null);bookSeq++;bookBusy=false;bookClearVisuals(\"等待行情。\");bookOwn=null;bookResetPreview();renderShortPositions(null);$(\"ownOrders\").replaceChildren();$(\"ownFills\").replaceChildren();$(\"portfolioHoldings\").replaceChildren();$(\"portfolioFills\").replaceChildren();for(const id of [\"bookCash\",\"bookHeld\",\"portfolioMarket\",\"portfolioCost\",\"portfolioPnl\",\"portfolioReserved\",\"portfolioRealized\",\"bookLast\",\"bookShortQty\",\"bookShortPending\",\"bookShortProceeds\",\"bookShortEscrow\",\"bookShortCollateral\",\"bookShortReserve\",\"bookShortAfter\",\"reportOpenCount\",\"reportTime\",\"reportStatus\"])$(id).textContent=\"—\";priorExchangeClear(holdForSplit);bookChoose(\"buy\");$(\"bookConfirmText\").textContent=\"\";$(\"bookConfirmNote\").textContent=\"\";$(\"bookEstimate\").textContent=\"\"};\nif(typeof setInterval===\"function\"){setInterval(()=>{if(paperSession&&accountViewMode===\"trade\"&&!bookBusy)bookRefresh(false)},8000);setInterval(()=>{if(paperSession&&!bookBusy){refreshAccountQuiet();if(accountViewMode===\"reports\"||accountViewMode===\"portfolio\"&&!$(\"realizedBody\").hidden)ownRefresh()}},30000)}\n\n</script></body></html>\n";
const PUBLIC_BOOK_PAGE="<!doctype html><html lang=\"zh-Hant\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>正式撮合簿｜爐石全球交易所 V33.8</title><style>\n:root{color-scheme:dark;background:#172536;color:#eaf2fa;font-family:system-ui,\"Noto Sans TC\",\"Microsoft JhengHei\",sans-serif}*{box-sizing:border-box}body{margin:0}main{max-width:1180px;margin:auto;padding:22px 24px 40px}a{text-decoration:none;color:inherit}header{display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap}.exchange-brand{display:flex;gap:10px;align-items:center;color:#e8f3ff;font-weight:700}.exchange-emblem{width:36px;height:36px;flex:none}.exchange-words{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px}.exchange-words span:last-child{font-size:12px;color:#a5c6e8}.exchange-brand:hover .exchange-emblem{filter:brightness(1.22)}.account{border:1px solid #4d6682;border-radius:8px;background:#203449;padding:10px 16px;font-weight:700}h1{font-size:27px;margin:24px 0 6px;letter-spacing:.02em}.intro{font-size:14px;color:#afc4d8;line-height:1.6;margin:0 0 20px}.catalog{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0 20px}.catalog a{border:1px solid #41596f;background:#203146;border-radius:8px;padding:12px 15px;min-width:0;display:grid;gap:5px;line-height:1.35;font-weight:700}.catalog b{font-size:12px;color:#b8cee2;letter-spacing:.05em}.catalog [aria-current=page]{border-color:#7ab5e8;background:#244965;color:#f6fbff}.catalog a:hover{border-color:#7ab5e8}.sectiontop{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:15px 0 8px}.sectiontop h2{font-size:22px;margin:0}.quote-link{color:#9dd3ff;padding:8px 0;font-size:14px;font-weight:700}.actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:14px 0}.actions a{border:1px solid #8a5364;color:#ff9bae;background:#392631;border-radius:8px;text-align:center;padding:12px;font-weight:700}.actions #sellLink,.actions #shortLink{border-color:#41776c;color:#78e4ce;background:#223c3c}.footer{color:#9db0c4;font-size:12px;line-height:1.6;margin-top:18px}.public-book .pb-head h3{font-size:18px}.pb-tables table td{padding:10px 6px}@media(max-width:680px){main{padding:12px 14px 30px}header{gap:12px}.exchange-brand{font-size:14px}.exchange-words{display:grid;gap:3px}.account{font-size:12px;padding:8px 10px}h1{font-size:22px;margin:18px 0 6px}.catalog{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.catalog a{padding:10px 11px;font-size:13px}.sectiontop h2{font-size:18px}.quote-link{font-size:12px}.actions{gap:9px}.actions a{padding:11px;font-size:14px}}\n.public-book{margin:12px 0 16px;padding:14px;border:1px solid #40556b;border-radius:10px;background:#1b2b3e;color:#eaf2fa}.public-book[hidden]{display:none!important}.pb-head{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}.pb-head h3{font-size:16px;margin:0;font-weight:700}.pb-head small,.pb-note{color:#acbfd1;font-size:12px}.pb-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:12px}.pb-metrics>div{padding:9px 10px;border:1px solid #3a5065;border-radius:7px;min-width:0;background:#203247}.pb-metrics span,.pb-metrics small{display:block;color:#b3c5d7;font-size:12px;line-height:1.35}.pb-metrics b{display:block;font-size:20px;line-height:1.3;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;margin:6px 0}.pb-note{margin:10px 0;line-height:1.6;font-size:14px}.pb-note.trial{white-space:pre-line;text-wrap:balance;border-left:3px solid #f2d597;padding:5px 12px;color:#f6db9d;background:#213042}.pb-body summary{cursor:pointer;color:#8bd2ff;padding:6px 0;font-weight:600}.pb-tables{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:8px}.pb-tables h4{font-size:13px;margin:5px 0 8px}.pb-tables table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:12px}.pb-tables th,.pb-tables td{padding:7px 4px;border-bottom:1px solid #344a5e;text-align:right;white-space:normal}.pb-tables th:first-child,.pb-tables td:first-child{text-align:left}.pb-tables .pb-buy{color:#ff8798}.pb-tables .pb-sell{color:#5ddbc4}@media(max-width:680px){.public-book{padding:11px;margin:10px 0 13px}.pb-metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.pb-metrics b{font-size:18px}.pb-tables{grid-template-columns:1fr;gap:12px}}\n\n#pbCapital.cap-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.7rem 1rem;background:#101f31;border:1px solid #314358;border-radius:12px;padding:14px 16px;margin:14px 0;text-align:left;color:#edf5ff;line-height:1.5}\n#pbCapital.cap-strip span,#pbCapital.cap-strip small{display:block;color:#b2c6dc;font-size:13px;font-weight:400}\n#pbCapital.cap-strip b{display:block;font-size:clamp(14px,1.6vw,18px);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}\n#pbCapital .cap-stage{display:flex;justify-content:flex-start;align-items:center;flex-wrap:wrap;gap:7px 10px;grid-column:1/-1;padding:0 0 10px;margin:0;border-bottom:1px solid #314358;background:none}\n#pbCapital .cap-stage strong{font-size:1rem}\n#pbCapital .cap-stage span{border:1px solid #496682;border-radius:6px;background:#20344a;padding:2px 8px;color:#bde2ff;font-size:.875rem}\n#pbCapital time{font-size:.875rem;color:#bdd1e6;margin-left:auto;font-variant-numeric:tabular-nums}\n#pbCapital.cap-strip div>span,#pbCapital.cap-strip p,#pbCapital.cap-strip small{font-size:.875rem;color:#b9ccdf;line-height:1.5}\n#pbCapital.cap-strip p{margin:10px 0}\n@media(max-width:740px){#pbCapital time{width:100%;margin-left:0}}\n\n#pbCapital.cap-strip small{grid-column:1/-1;font-size:12px;border-top:1px solid #273b52;padding-top:8px}\n@media(max-width:740px){#pbCapital.cap-strip{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:12px}}\n</style></head><body><main><header><a class=\"exchange-brand\" href=\"https://hs-global-indices.chi860528.workers.dev/\" aria-label=\"爐石全球交易所首頁\" title=\"返回交易所大廳\"><svg class=\"exchange-emblem\" width=\"34\" height=\"34\" viewBox=\"0 0 36 36\" fill=\"none\" aria-hidden=\"true\"><path d=\"M18 2 31 9l3 14-10 11H12L2 23 5 9Z\" fill=\"#263445\" stroke=\"#e7b75d\" stroke-width=\"2.2\"/><path d=\"M18 6 27 11l3 10-8 9h-8l-8-9 3-10Z\" fill=\"#123b63\" stroke=\"#b9863a\" stroke-width=\"1.5\"/><path d=\"M25 13c-3.8-5.3-12.7-3.4-13.5 3.2-.8 6.6 6.1 10 10.7 6.8 3.3-2.3 2.4-7.3-.6-8.3-3-1-5.4 1.9-3.9 4.2\" stroke=\"#8bd9ff\" stroke-width=\"2.8\" stroke-linecap=\"round\"/><path d=\"m18 2 3 5-3 3-3-3Z\" fill=\"#fbe2a0\"/></svg><span class=\"exchange-words\"><span>Hearthstone Global Exchange</span><span>爐石全球交易所</span></span></a><a class=\"account\" href=\"/holders\">我的交易帳戶</a></header><h1>正式撮合簿</h1><p class=\"intro\">五檔彙總觀眾與券商的實際委託。價格優先，同價依下單時間排隊。</p><nav class=\"catalog\" aria-label=\"切換商品\"><a data-stock=\"NAGI\" href=\"?symbol=NAGI\">皓賢正股<b>NAGI</b></a><a data-stock=\"NAGIL\" href=\"?symbol=NAGIL\">皓賢正2<b>NAGIL</b></a><a data-stock=\"NAGIR\" href=\"?symbol=NAGIR\">皓賢反1<b>NAGIR</b></a><a data-stock=\"JS5\" href=\"?symbol=JS5\">賊克股<b>JS5</b></a><a data-stock=\"SHAXY\" href=\"?symbol=SHAXY\">薛喜股<b>SHAXY</b></a><a data-stock=\"TW10\" href=\"?symbol=TW10\">台灣Top10 ETF<b>TW10</b></a></nav><div class=\"sectiontop\"><h2 id=\"securityName\">—</h2><a class=\"quote-link\" id=\"quoteLink\">個股天梯走勢 ↗</a></div><section id=\"publicBook\" class=\"public-book\" aria-label=\"匿名正式撮合行情\"><div class=\"pb-head\"><h3>正式撮合行情</h3><small id=\"pbTime\">等待公開撮合簿</small></div><div class=\"pb-metrics\"><div><span>最近實際成交價</span><b id=\"pbLast\">—</b><small id=\"pbLastTime\">尚未確認</small></div><div><span>今日成交量（股）</span><b id=\"pbVolume\">—</b><small id=\"pbCount\">尚未確認</small></div><div><span>最佳買價</span><b id=\"pbBid\">—</b><small id=\"pbBidQty\">—</small></div><div><span>最佳賣價</span><b id=\"pbAsk\">—</b><small id=\"pbAskQty\">—</small></div></div><section class=\"cap-strip\" id=\"pbCapital\" aria-label=\"股本概況\">\n<header class=\"cap-stage\"><strong>實際股本</strong><span data-cap=\"issue\">發行待確認</span><span data-cap=\"stage\">天梯狀態待確認</span><time data-cap=\"time\">等待股本更新</time></header>\n<div><span>發行總股數</span><b data-cap=\"issued\">—</b></div><div><span>庫藏股</span><b data-cap=\"treasury\">—</b></div><div><span>發行在外股數</span><b data-cap=\"outstanding\">—</b></div><div><span>淨流通股數</span><b data-cap=\"circulating\">—</b></div>\n<small>發行在外股數為發行總股數扣除庫藏股。淨流通股數為目前已進入市場流通的股數。</small>\n</section><p id=\"pbNote\" class=\"pb-note\">等待委託與成交資料。</p><details class=\"pb-body\" open><summary>五檔與近期成交</summary><div class=\"pb-tables\"><div><h4>五檔未成交委託</h4><table><thead><tr><th>買量</th><th>買價</th><th>賣價</th><th>賣量</th></tr></thead><tbody id=\"pbDepth\"></tbody></table></div><div><h4>最近8筆撮合</h4><table><thead><tr><th>成交時間</th><th>成交價</th><th>成交量</th></tr></thead><tbody id=\"pbTape\"></tbody></table></div></div></details></section>\n<div class=\"actions\"><a id=\"buyLink\">買進委託</a><a id=\"sellLink\">賣出委託</a><a id=\"coverLink\">買進回補</a><a id=\"shortLink\" hidden>賣出開空</a></div><p class=\"footer\">現股賣出須有持股。完成發行且天梯正式上市後才可開空。試撮中仍可回補或撤單。成交後鎖定賣款，回補時結算差額。股價上漲會產生虧損。</p><p class=\"footer\">以上僅公開股本統計、聚合五檔、成交時間、價格與股數，不包含股東身份。正式交易所符文石僅作免費娛樂模擬，無現金、忠誠點數或獎品兌換；以上按鈕只會開啟下單頁，不自動送出委託。</p></main><script>(function(){\n const allowed=['NAGI','NAGIL','NAGIR','JS5','SHAXY','TW10'],ticker=new URLSearchParams(location.search).get('symbol')||'NAGI',sym=ticker==='NAGI2'?'NAGIL':allowed.includes(ticker)?ticker:'NAGI';\n const names={NAGI:'皓賢正股',NAGIL:'皓賢正2',NAGIR:'皓賢反1',JS5:'賊克股',SHAXY:'薛喜股',TW10:'台灣Top10 ETF'};\n document.querySelectorAll('[data-stock]').forEach(a=>{if(a.dataset.stock===sym)a.setAttribute('aria-current','page')});\n document.title=names[sym]+'｜'+sym+' 撮合簿 - 爐石全球交易所 V33.8';\n document.getElementById('securityName').textContent=names[sym]+' · '+sym;\n document.getElementById('quoteLink').href='https://hs-global-indices.chi860528.workers.dev/stock/'+sym;\n for(const side of ['buy','sell','short','cover'])document.getElementById(side+'Link').href='/holders?view=trade&symbol='+sym+'&side='+side;\n const find=id=>document.getElementById(id),write=(id,v)=>find(id).textContent=v;\n const cash=v=>Number.isSafeInteger(v)?(v/100).toLocaleString('zh-TW',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';\n const qty=v=>Number.isSafeInteger(v)?v.toLocaleString('zh-TW'):'—';\n const clock=v=>Number.isSafeInteger(v)?new Date(v).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}):'—';\n function row(values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}return tr}\n function empty(id,msg,columns){const tr=row([msg]);tr.firstChild.colSpan=columns;find(id).replaceChildren(tr)}\n let inFlight=false;\n function unavailable(){find(\"shortLink\").hidden=true;find('pbNote').className='pb-note';for(const id of ['pbLast','pbVolume','pbBid','pbAsk','pbBidQty','pbAskQty'])write(id,'—');write('pbLastTime','未取得');write('pbCount','未取得');write('pbTime','暫時無法讀取撮合簿');write('pbNote','公開撮合暫不可用，不將缺值當成零成交。天梯與應援參考行情仍獨立顯示。');empty('pbDepth','未取得委託資料',4);empty('pbTape','未取得成交資料',3)}\nfunction bookTrial(b){\n const t=b?.trial;\n if(b?.reference!==null||t?.source!==\"ipo\"||![t.season,t.priceCents,t.minPriceCents,t.maxPriceCents].every(n=>Number.isSafeInteger(n)&&n>0))return null;\n return t.minPriceCents<=t.priceCents&&t.priceCents<=t.maxPriceCents&&t.maxPriceCents<=100000000?t:null;\n}\n async function refreshBook(){\n  if(inFlight)return;inFlight=true;\n  try{\n   const r=await fetch('/api/exchange/book?symbol='+sym,{cache:'no-store',credentials:'omit'});if(!r.ok)throw Error();const b=await r.json();\n   if(b.symbol!==(sym==='NAGIL'?'NAGI2':sym)||!Number.isSafeInteger(b.asOf)||Date.now()-b.asOf>90000||b.asOf>Date.now()+10000)throw Error();\n   const bid=b.bids[0],ask=b.asks[0],last=b.lastTrade;write('pbTime','撮合簿 '+clock(b.asOf));\n   write('pbLast',cash(last?.priceCents));write('pbLastTime',last?clock(last.at):'尚無成交');\n   write('pbVolume',qty(b.daily?.volume));write('pbCount',b.daily?qty(b.daily.count)+' 筆・台北日界':'今日統計待取得');\n   write('pbBid',cash(bid?.priceCents));write('pbBidQty',bid?qty(bid.quantity)+' 股':'無買單');\n   write('pbAsk',cash(ask?.priceCents));write('pbAskQty',ask?qty(ask.quantity)+' 股':'無賣單');\n   const trial=bookTrial(b);\n   find(\"shortLink\").hidden=!!trial||!b.reference||b.shortAllowed!==true;\n   find(\"pbNote\").className=trial?\"pb-note trial\":\"pb-note\";\n   if(trial){\n    const band=cash(trial.minPriceCents)+\"–\"+cash(trial.maxPriceCents);\n    const status=\"上榜前試撮 ｜ IPO 試撮基準 \"+cash(trial.priceCents)+\" ｜ 限價 \"+band+\"。\"+(!ask?\"目前沒有賣單，可先掛買單。\":\"\");\n    const rules=\"已發行商品在試撮基準有效時，由券商按 IPO 基準自動造市，僅限現股。試撮期間禁止新增開空，可回補或撤單。\";\n    write(\"pbNote\",status+\"\\n\"+rules);\n   }else write(\"pbNote\",b.reference?\"正式委託參考價 \"+cash(b.reference.priceCents)+\"（\"+clock(b.reference.at)+\"）。券商自動造市隨參考價調整。資金不足時減少或暫停委買，庫存不足時減少或暫停委賣。\":\"缺少有效參考價，券商暫停自動造市。暫停新增委託，舊單仍可撤銷。\");\n   const d=find('pbDepth'),t=find('pbTape');d.replaceChildren();t.replaceChildren();\n   for(let i=0;i<5;i++){const x=b.bids[i],y=b.asks[i];d.append(row([qty(x?.quantity),cash(x?.priceCents),cash(y?.priceCents),qty(y?.quantity)]))}\n   for(const x of b.trades.slice(0,8))t.append(row([clock(x.at),cash(x.priceCents),qty(x.quantity)]));if(!b.trades.length)empty('pbTape','尚無成交',3);\n  }catch{unavailable()}finally{inFlight=false}\n }\n\nfunction capStrip(getSymbol){\n const root=document.getElementById('pbCapital');\n if(!root?.querySelector)return ()=>{};\n const base=['issued','treasury','outstanding','circulating'];\n const put=(name,value)=>root.querySelector('[data-cap=\"'+name+'\"]').textContent=value;\n let rows=[],asOf=0,last=0,busy=false;\n function draw(){\n  const sym=getSymbol(),e=rows.find(x=>x.symbol===(sym==='NAGIL'?'NAGI2':sym));\n  const stamp=e?.asOf??asOf;\n  const validTime=Number.isSafeInteger(stamp)&&stamp>0&&stamp<=Date.now()+10000&&Date.now()-stamp<=120000;\n  const ok=e&&validTime&&base.every(k=>Number.isSafeInteger(e[k])&&e[k]>=0&&e[k]<=100000000)\n   &&e.issued===e.outstanding+e.treasury&&e.circulating<=e.outstanding;\n  for(const k of base)put(k,ok?e[k].toLocaleString('zh-TW')+' 股':'—');\n  put('time',ok?'股本更新 '+new Date(stamp).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})+'（台北）':'股本資料暫時無法取得');\n  put('issue',ok?(e.issued?'發行完成':'尚未發行'):'發行待確認');\n  put('stage',ok&&e.listingStatus==='listed'?'天梯正式上市':ok&&e.listingStatus==='trial'?'試撮中':'天梯狀態待確認');\n }\n return async function update(force=false){\n  draw();\n  if(busy||(!force&&Date.now()-last<25000)||document.hidden)return;\n  busy=true;\n  try{\n   const options={credentials:'omit',cache:'no-store',redirect:'error'};\n   if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)options.signal=AbortSignal.timeout(10000);\n   const r=await fetch('/api/exchange/capital',options);\n   if(!r.ok)throw Error();\n   const data=await r.json();\n   if(data.version!=='V33.8'||!Array.isArray(data.products))throw Error();\n   rows=data.products.filter(p=>p&&typeof p.symbol==='string').map(({symbol,issued,treasury,outstanding,circulating,asOf,listingStatus})=>({symbol,issued,treasury,outstanding,circulating,asOf,listingStatus}));\n   asOf=data.asOf??0;\n  }catch{rows=[];asOf=0}finally{last=Date.now();busy=false;draw()}\n };\n}\n\n const updateCap=capStrip(()=>sym);updateCap();setInterval(()=>updateCap(),30000);\n find('publicBook').hidden=false;refreshBook();setInterval(refreshBook,15000);\n})();\n</script></body></html>";
const PRACTICE_PAGE="<!doctype html><html lang=\"zh-Hant\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>模擬單練習場｜爐石交易所</title><style>\n*{box-sizing:border-box}:root{color-scheme:dark;font:16px/1.6 system-ui,sans-serif;background:#172536;color:#e8edf5}body{max-width:1040px;margin:auto;padding:24px}a{color:#85c4ff}header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:16px;margin-bottom:22px}h1,h2{line-height:1.3;margin:0}h1{font-size:clamp(22px,4vw,32px)}h2{font-size:19px}.muted{color:#b7c8dc;font-size:14px}section{padding:22px;border:1px solid #40536b;border-radius:12px;background:#192332;margin:20px 0}.notice{border-color:#e3bb6b;background:#2c241b}.balance{font-size:clamp(26px,6vw,38px);font-weight:800;color:#f3ca78;font-variant-numeric:tabular-nums}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:16px 0}label{display:grid;gap:7px;color:#c7d8e8}input,select,button{font:inherit;padding:12px 14px;border:1px solid #4e6782;background:#202d3e;color:#eaf3ff;border-radius:8px;min-width:0;width:100%}button{cursor:pointer;font-weight:700}.actions{display:grid;grid-template-columns:1fr 1fr;gap:14px}.buy{background:#9a3048}.sell{background:#08755a}.small{width:auto}.scroll{overflow:auto}table{border-collapse:collapse;min-width:560px;width:100%;text-align:right}td,th{padding:10px;border-bottom:1px solid #38485b}td:first-child,th:first-child{text-align:left}[hidden]{display:none!important}@media(max-width:650px){body{padding:12px}section{padding:16px}.grid{grid-template-columns:1fr}.actions{gap:10px}header{margin-bottom:14px}}\nheader .exchange-brand{display:inline-flex;align-items:center;gap:8px;color:#eef5ff;font-weight:700;text-decoration:none}header .exchange-brand,.exchange-brand:hover,.exchange-brand:active,.exchange-brand:focus-visible,.exchange-brand span{text-decoration:none!important}.exchange-brand:hover .exchange-emblem{filter:brightness(1.22) drop-shadow(0 0 5px #80c8ff70)}.exchange-brand:hover .exchange-words,.exchange-brand:hover>span{color:#d5eaff}.exchange-brand{cursor:pointer}</style></head><body><header><div><div><a class=\"exchange-brand\" href=\"https://hs-global-indices.chi860528.workers.dev/\" title=\"返回交易所大廳\"><svg class=\"exchange-emblem\" width=\"34\" height=\"34\" viewBox=\"0 0 36 36\" fill=\"none\" aria-hidden=\"true\"><path d=\"M18 2 31 9l3 14-10 11H12L2 23 5 9Z\" fill=\"#263445\" stroke=\"#e7b75d\" stroke-width=\"2.2\"/><path d=\"M18 6 27 11l3 10-8 9h-8l-8-9 3-10Z\" fill=\"#123b63\" stroke=\"#b9863a\" stroke-width=\"1.5\"/><path d=\"M25 13c-3.8-5.3-12.7-3.4-13.5 3.2-.8 6.6 6.1 10 10.7 6.8 3.3-2.3 2.4-7.3-.6-8.3-3-1-5.4 1.9-3.9 4.2\" stroke=\"#8bd9ff\" stroke-width=\"2.8\" stroke-linecap=\"round\"/><path d=\"m18 2 3 5-3 3-3-3Z\" fill=\"#fbe2a0\"/></svg><span>爐石全球交易所</span></a> <small class=\"muted\">PRACTICE ONLY</small></div><h1>模擬單練習場</h1></div><a href=\"/holders?view=trade\">返回正式交易 ↗</a></header>\n<section class=\"notice\"><h2>獨立演練，不會動到正式帳戶</h2><p>使用自訂練習報價及虛構額度，無需登入。不會寫入正式交易所、不會改變你的正式符文石、持股或人氣。重新整理頁面即重置練習。</p></section>\n<section><h2>可用練習點數</h2><div class=\"balance\" id=\"balance\">100,000.00</div><div class=\"grid\"><label>練習商品<select id=\"symbol\"><option value=\"NAGI\">皓賢正股</option><option value=\"NAGIR\">皓賢反1</option><option value=\"NAGIL\">皓賢正2</option><option value=\"JS5\">賊克股</option><option value=\"SHAXY\">薛喜股</option><option value=\"TW10\">台灣Top10 ETF</option></select></label><label>自訂練習價（非行情）<input id=\"price\" inputmode=\"decimal\" type=\"number\" min=\".01\" step=\".01\" value=\"100\"></label><label>整數股數<input id=\"qty\" type=\"number\" min=\"1\" step=\"1\" value=\"10\"></label></div><div class=\"actions\"><button id=\"buy\" class=\"buy\">預覽買進</button><button id=\"sell\" class=\"sell\">預覽賣出</button></div><p id=\"message\" role=\"status\" class=\"muted\"></p><div id=\"preview\" hidden><p id=\"previewText\"></p><div class=\"actions\"><button id=\"confirm\">確認練習成交</button><button id=\"cancel\">取消</button></div></div></section>\n<section><h2>練習持倉</h2><div class=\"scroll\"><table><thead><tr><th>商品</th><th>股數</th><th>平均成本</th><th>成本</th></tr></thead><tbody id=\"held\"></tbody></table></div><h2 style=\"margin-top:25px\">練習成交紀錄</h2><div class=\"scroll\"><table><thead><tr><th>商品</th><th>方向</th><th>股數</th><th>成交價</th><th>成交後練習餘額</th></tr></thead><tbody id=\"orders\"></tbody></table></div><button class=\"small\" id=\"reset\" style=\"margin-top:20px\">重置練習帳戶</button></section>\n<script>\nconst $=id=>document.getElementById(id),money=c=>(c/100).toLocaleString(\"zh-TW\",{minimumFractionDigits:2,maximumFractionDigits:2}),names={NAGI:\"皓賢正股\",NAGIR:\"皓賢反1\",NAGIL:\"皓賢正2\",JS5:\"賊克股\",SHAXY:\"薛喜股\",TW10:\"台灣Top10 ETF\"};let cash=10000000,positions={},orders=[],pending=null;\nfunction row(parent,values){const tr=document.createElement(\"tr\");for(const v of values){const td=document.createElement(\"td\");td.textContent=v;tr.append(td)}parent.append(tr)}\nfunction draw(){$(\"balance\").textContent=money(cash);$(\"held\").replaceChildren();for(const [k,p] of Object.entries(positions))if(p.q)row($(\"held\"),[names[k],p.q,money(p.cost/p.q),money(p.cost)]);$(\"orders\").replaceChildren();for(const o of orders)row($(\"orders\"),[names[o.symbol],o.side===\"buy\"?\"買進\":\"賣出\",o.qty,money(o.price),money(o.cash)])}\nfunction cancel() {pending=null;$(\"preview\").hidden=true}\nfunction preview(side){cancel();const symbol=$(\"symbol\").value,raw=$(\"price\").value,qty=Number($(\"qty\").value),price=Math.round(Number(raw)*100),p=positions[symbol]??{q:0,cost:0};if(!names[symbol]||!/^\\d+(?:\\.\\d{1,2})?$/.test(raw)||!Number.isSafeInteger(price)||price<=0||price>100000000||!Number.isSafeInteger(qty)||qty<1||qty>1000000||!Number.isSafeInteger(qty*price)){$(\"message\").textContent=\"請輸入有效練習價格及整數股數。\";return}const amount=qty*price;if(side===\"buy\"&&amount>cash||side===\"sell\"&&qty>p.q){$(\"message\").textContent=side===\"buy\"?\"練習點數不足\":\"練習持股不足\";return}const next=side===\"buy\"?cash-amount:cash+amount;if(!Number.isSafeInteger(next))return;pending={symbol,side,qty,price,next};$(\"previewText\").textContent=names[symbol]+\"・\"+(side===\"buy\"?\"買進\":\"賣出\")+\" \"+qty+\" 股 × \"+money(price)+\"；練習成交後可用 \"+money(next);$(\"preview\").hidden=false;$(\"message\").textContent=\"請確認獨立練習單，非正式成交。\"}\n$(\"buy\").onclick=()=>preview(\"buy\");$(\"sell\").onclick=()=>preview(\"sell\");$(\"cancel\").onclick=cancel;for(const id of [\"symbol\",\"price\",\"qty\"])$(id).oninput=cancel;\n$(\"confirm\").onclick=()=>{if(!pending)return;const {symbol,side,qty,price,next}=pending,p=positions[symbol]??{q:0,cost:0};if(side===\"buy\")positions[symbol]={q:p.q+qty,cost:p.cost+qty*price};else{const removed=qty===p.q?p.cost:Math.round(p.cost*qty/p.q);positions[symbol]={q:p.q-qty,cost:p.cost-removed}}cash=next;orders.unshift({symbol,side,qty,price,cash});orders=orders.slice(0,100);cancel();draw();$(\"message\").textContent=\"練習成交完成，正式帳戶完全不變。\"};\n$(\"reset\").onclick=()=>{if(!confirm(\"重置本頁練習點數及練習紀錄？\"))return;cash=10000000;positions={};orders=[];cancel();draw();$(\"message\").textContent=\"練習帳戶已重置。\"};draw();\n</script></body></html>\n";
const HOLDER_REDIRECT="https://hs-global-indices.chi860528.workers.dev/holders";
const encoder=new TextEncoder(),decoder=new TextDecoder();
const hex=arr=>Array.from(new Uint8Array(arr),x=>x.toString(16).padStart(2,"0")).join("");
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const idOk=id=>typeof id==="string"&&/^[A-Za-z0-9]{16,100}$/.test(id);
const hashOk=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const b64=(s,min,max)=>typeof s==="string"&&s.length>=min&&s.length<=max&&/^[A-Za-z0-9_-]+$/.test(s);
async function readLimited(req,max){const reader=req.body?.getReader();if(!reader)throw Error("missing");const chunks=[];let n=0;for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw Error("large")}chunks.push(value)}const bytes=new Uint8Array(n);let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.length}return JSON.parse(decoder.decode(bytes))}
function cleanHolders(x){
 if(x?.version!==1||!Array.isArray(x.records)||x.records.length>1500||x.clientId!==null&&!idOk(x.clientId))throw Error("invalid holder feed");
 const hashes=new Set(),twitch=new Set();
 const records=x.records.map(r=>{
  if(!hashOk(r?.hash)||hashes.has(r.hash)||!b64(r.iv,16,16)||!b64(r.data,24,100000))throw Error("invalid record");
  hashes.add(r.hash);const out={hash:r.hash,iv:r.iv,data:r.data};
  if(x.clientId){if(!hashOk(r.twitchHash)||twitch.has(r.twitchHash)||!b64(r.twitchIv,16,16)||!b64(r.twitchData,24,100000))throw Error("invalid twitch record");twitch.add(r.twitchHash);Object.assign(out,{twitchHash:r.twitchHash,twitchIv:r.twitchIv,twitchData:r.twitchData})}return out;
 });return {version:1,clientId:x.clientId,records}
}
async function holderRow(env){const row=await env.DB.prepare("SELECT synced_at,payload FROM holder_feed WHERE id=1").first();return row?{syncedAt:row.synced_at,feed:JSON.parse(row.payload)}:null}
async function hmacFor(secret,label,uid){const k=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return crypto.subtle.sign("HMAC",k,encoder.encode(label+uid))}
async function selfHolder(env,row,uid){
 const h=hex(await hmacFor(env.PUBLISH_KEY_SHA256,"twitch-lookup:",uid)),r=row.feed.records.find(x=>x.twitchHash===h);if(!r)return null;
 const raw=await hmacFor(env.PUBLISH_KEY_SHA256,"twitch-encryption:",uid),k=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(r.twitchIv)},k,unb64(r.twitchData));
 return JSON.parse(decoder.decode(plain))
}
// The browser only receives a per-login nonce. The signed credential is
// host-only, never readable by script, and expires at the original deadline.
function holderSessionReply(q,token){
 const r=paperReply(q?{paperSession:{nonce:q.nonce,expiresAt:q.exp},expectLegacy:q.legacy===true}:{paperSession:null});
 if(token!==undefined){
  const seconds=q?Math.max(0,Math.ceil((q.exp-paperTime())/1000)):0;
  r.headers.set("set-cookie",holderCookieName+"="+token+holderCookieAttrs+"; Max-Age="+seconds);
 }
 return r;
}
async function existingHolderSession(req,env,logout){
 if(req.method!=="POST"||req.headers.get("x-holder-client")!=="1"||!sameHolderOrigin(req))
  return paperReply({error:"請由交易所帳戶頁操作"},403);
 const token=holderCookieToken(req);
 let q=null;
 if(token){
  try{q=await paperClaims("Bearer "+token,env,paperTime(),true)}
  catch(e){if(e.paperStatus!==401)return paperReply({error:"暫時無法確認登入狀態"},503)}
 }
 if(!logout)return holderSessionReply(q);
 if(q&&req.headers.get("x-holder-session")!==q.nonce)
  return paperReply({error:"帳戶已切換，請重新整理"},409);
 return holderSessionReply(null,"");
}
async function holderRoutes(req,env,path){
 if(path==="/api/holder-session"||path==="/api/holder-logout")
  return existingHolderSession(req,env,path==="/api/holder-logout");
 if(req.method==="GET"&&path==="/holders")return new Response(HOLDERS_PAGE,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"}});
 if(req.method==="POST"&&path==="/api/publish-holders"){
  if(!await keyMatches(req,env))return json({error:"unauthorized"},401);
  try{const feed=cleanHolders(await readLimited(req,1500000));
   // An incomplete local restore must never erase an existing OAuth lookup.
   if(!feed.clientId)return json({error:'缺少觀眾 Client ID，已保留原有登入設定及名冊'},409);
   await env.DB.prepare("CREATE TABLE IF NOT EXISTS holder_feed (id INTEGER PRIMARY KEY CHECK(id = 1), synced_at INTEGER NOT NULL, payload TEXT NOT NULL)").run();await env.DB.prepare("INSERT INTO holder_feed(id,synced_at,payload) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET synced_at=excluded.synced_at,payload=excluded.payload").bind(Date.now(),JSON.stringify(feed)).run();return json({ok:true})}catch{return json({error:"holder feed unavailable"},400)}
 }
 if(req.method==="GET"&&path==="/api/holder-config"){try{const row=await holderRow(env);return json({clientId:row?.feed?.clientId??null,syncedAt:row?.syncedAt??null,redirectUri:HOLDER_REDIRECT})}catch{return json({clientId:null,syncedAt:null,redirectUri:HOLDER_REDIRECT})}}
 if(req.method==="POST"&&path==="/api/holder-code"){try{const x=await readLimited(req,300);if(!hashOk(x.hash))return json({error:"invalid lookup"},400);const row=await holderRow(env),r=row?.feed.records.find(z=>z.hash===x.hash);return r?json({syncedAt:row.syncedAt,iv:r.iv,data:r.data}):json({error:"查無持股或尚未同步"},404)}catch{return json({error:"查詢暫不可用"},503)}}
 if(req.method==="POST"&&path==="/api/holder-login"){
  const web=req.headers.get("x-holder-client")==="1";
  if(web&&!sameHolderOrigin(req))return paperReply({error:"請由交易所帳戶頁登入"},403);
  try{
   const x=await readLimited(req,1500);if(!b64(x.code,5,300)||typeof x.verifier!=="string"||!/^[A-Za-z0-9._~-]{43,128}$/.test(x.verifier))return json({error:"登入請求不完整"},400);
   const row=await holderRow(env),clientId=row?.feed?.clientId;if(!idOk(clientId)||!hashOk(env.PUBLISH_KEY_SHA256))return json({error:"主播尚未完成 Twitch 同步"},503);
   const resp=await fetch("https://id.twitch.tv/oauth2/token",{method:"POST",body:new URLSearchParams({client_id:clientId,grant_type:"authorization_code",code:x.code,code_verifier:x.verifier,redirect_uri:HOLDER_REDIRECT}),redirect:"manual",signal:AbortSignal.timeout(10000)});
   if(!resp.ok)return json({error:"Twitch 登入未完成，請重新登入；主播須註冊公開回呼網址"},401);
   const t=await resp.json();if(typeof t.access_token!=="string")return json({error:"Twitch 驗證失敗"},401);
   const vr=await fetch("https://id.twitch.tv/oauth2/validate",{headers:{Authorization:"OAuth "+t.access_token},redirect:"manual",signal:AbortSignal.timeout(10000)});
   if(!vr.ok)return json({error:"Twitch 驗證失敗"},401);const identity=await vr.json();
   if(identity.client_id!==clientId||typeof identity.user_id!=="string"||!/^\d{1,30}$/.test(identity.user_id)||!(identity.expires_in>0))return json({error:"Twitch 身分不符"},401);
   let decoded=null,legacyUnknown=false;try{decoded=await selfHolder(env,row,identity.user_id)}catch{legacyUnknown=true}const empty={fresh:false,observedAt:null,positions:[],transactions:[],transactionCount:0,noLegacy:true};const k=hex(await paperSign(env,"account",identity.user_id));if(typeof identity.login==="string"&&/^[A-Za-z0-9_]{1,30}$/.test(identity.login))await env.DB.prepare("INSERT INTO paper_identity(account_id,login,verified_at) VALUES(?,?,?) ON CONFLICT(account_id) DO UPDATE SET login=excluded.login,verified_at=excluded.verified_at").bind(k,identity.login,Date.now()).run();
   if(web){
    const session=await issuePaperSession(env,identity.user_id,paperTime(),{expectLegacy:!!decoded||legacyUnknown});
    return holderSessionReply(session.claims,session.token);
   }
   return json({syncedAt:row.syncedAt,holder:decoded??empty,legacyUnknown,paperSession:await issuePaperSession(env,identity.user_id),recognitionSession:await issueRecognitionSession(env,identity.user_id),legacyMigration:await lmReceipt(env,k)})
  }catch{return json({error:"Twitch 查詢暫不可用"},503)}
 }
 return null;
}

// Standalone practice account: no reward claims, Twitch points, real money or recognition positions.
const PAPER_OPEN=Date.parse('2027-01-01T00:00:00+08:00');
// A reserved institutional wallet is never a Twitch subject.
const BROKER_ACCOUNT_ID='0'.repeat(64);
const PAPER_INITIAL=10000000;
const PAPER_CREDIT_SYMBOLS=['NAGI','NAGIR','NAGI2'];
const PAPER_SYMBOLS=[...PAPER_CREDIT_SYMBOLS,'JS5','SHAXY','TW10'];
const PAPER_NEW_SYMBOLS=['JS5','SHAXY','TW10'];
const PAPER_LABELS={NAGI:'皓賢正股',NAGIR:'皓賢反1',NAGI2:'皓賢正2',JS5:'賊克股',SHAXY:'薛喜股',TW10:'台灣Top10 ETF'};
const paperTime=()=>Date.now();
const paperIssue=(message,status=400)=>Object.assign(Error(message),{paperStatus:status});
const paperReply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store, private','referrer-policy':'no-referrer','x-content-type-options':'nosniff'}});
const paperB64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const paperValidAccount=k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k);
const paperDay=t=>new Date(t+8*3600000).toISOString().slice(0,10);
const paperSafe=(n,max=100000000000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
async function paperSign(env,label,value){
 if(!hashOk(env.PUBLISH_KEY_SHA256))throw paperIssue('模擬服務尚未設定',503);
 return new Uint8Array(await hmacFor(env.PUBLISH_KEY_SHA256,'paper-v1:'+label+':',value));
}
// Browser logins have a fixed deadline. Keep V33.5 cookies valid only
// until their signed expiry and leave non-browser client lifetimes alone.
const holderWebTtlMs=24*60*60*1000;
const paperBearerTtlMs=15*60*1000;
const holderCookieName='__Host-hs-viewer';
const holderCookieAttrs='; Path=/; Secure; HttpOnly; SameSite=Strict';
const holderCookieToken=req=>(req.headers.get('cookie')||'').split(';').map(x=>x.trim())
 .find(x=>x.startsWith(holderCookieName+'='))?.slice(holderCookieName.length+1)||'';
function sameHolderOrigin(req){
 const origin=req.headers.get('origin'),site=req.headers.get('sec-fetch-site');
 return (!site||site==='same-origin')&&((req.method==='GET'&&!origin)||origin===new URL(req.url).origin);
}
async function issuePaperSession(env,uid,now=paperTime(),web=null){
 const account=hex(await paperSign(env,'account',uid));
 const claims={v:1,account,iat:now,exp:now+(web?holderWebTtlMs:paperBearerTtlMs),nonce:paperB64(crypto.getRandomValues(new Uint8Array(16)))};
 if(web)Object.assign(claims,{web:true,legacy:!!web.expectLegacy});
 const payload=paperB64(encoder.encode(JSON.stringify(claims)));
 const sig=paperB64(await paperSign(env,'session',payload));
 if(web)return {token:payload+'.'+sig,claims};
 return {token:payload+'.'+sig,expiresAt:claims.exp};
}
async function paperClaims(h,env,now,web){
 const m=/^Bearer ([A-Za-z0-9_-]{20,512})\.([A-Za-z0-9_-]{43})$/.exec(h);
 if(!m)throw paperIssue('請使用 Twitch 重新登入',401);
 const sig=await paperSign(env,'session',m[1]),received=unb64(m[2]);let different=sig.length^received.length;
 for(let i=0;i<sig.length;i++)different|=sig[i]^(received[i]??0);
 if(different)throw paperIssue('登入驗證失敗',401);
 let q;try{q=JSON.parse(decoder.decode(unb64(m[1])))}catch{throw paperIssue('登入驗證失敗',401)}
 const ttl=q?.exp-q?.iat;
 const allowedLifetime=ttl===paperBearerTtlMs||(web&&ttl===holderWebTtlMs);
 if(q?.account===BROKER_ACCOUNT_ID)throw paperIssue("券商帳戶僅供發行管理",403);
 if(q?.v!==1||!paperValidAccount(q.account)||!Number.isSafeInteger(q.iat)||!Number.isSafeInteger(q.exp)||!allowedLifetime||q.iat>now||q.exp<=now)throw paperIssue('登入已過期，請重新登入',401);
 if((q.web===true)!==web||(web&&!b64(q.nonce,22,22)))throw paperIssue('登入驗證失敗',401);
 return q;
}
async function paperAuth(req,env,now){
 const nonce=req.headers.get('x-holder-session');
 if(nonce===null)return (await paperClaims(req.headers.get('authorization')||'',env,now,false)).account;
 // A cookie alone never authorizes an account request. A tab left open
 // across an account change must not send orders as the new account.
 if(!sameHolderOrigin(req)||req.headers.has('authorization'))throw paperIssue('請求來源不符',403);
 const q=await paperClaims('Bearer '+holderCookieToken(req),env,now,true);
 if(q.nonce!==nonce)throw paperIssue('登入狀態已變更，請重新整理',401);
 return q.account;
}
const paperCents=p=>{
 const n=Number.isFinite(p)&&p>0?Math.round(p*100):null;
 return Number.isSafeInteger(n)&&n>0&&n<=100000000?n:null;
};
const paperValidTime=(t,now,age)=>Number.isSafeInteger(t)&&t>=PAPER_OPEN&&t<=now&&now-t<=age;
// Taipei determines the lower boundary for a current observation. Listing
// dates and the original IPO season are historical and must not roll over.
function paperSeasonFloor(t){
 const taipei=new Date(t+8*3600000);
 return 159+12*(taipei.getUTCFullYear()-2027)+taipei.getUTCMonth();
}
function paperCurrentMark(t,season,now){
 const minimum=paperSeasonFloor(now);
 return Number.isSafeInteger(t)&&t<=now&&paperSeasonFloor(t)===minimum&&
   Number.isSafeInteger(season)&&season>=minimum;
}
// Existing global deployments may expose the quote's individual observations
// before adding quoteSeason. Only infer from the same live, verifiable inputs.
// Never fall back from an explicit quoteSeason or infer from an IPO date.
function paperSourceSeason(s,p,symbol,now){
 if(Object.hasOwn(p,'quoteSeason'))return p.quoteSeason;
 if(symbol==='TW10')return p.selectionSeason;
 const leveraged=symbol==='NAGI2',season=paperSeasonFloor(now);
 let ranks;
 if(leveraged){
  if(s.storage!=='connected'||!Array.isArray(s.members))return null;
  const m=s.members.filter(v=>v?.id==='H037'&&v.lookup==='Nagitololz');
  if(m.length!==1||m[0].status!=='active')return null;
  ranks=m[0].ranks;
 }else{
  if(p.lookup!==({JS5:'js5',SHAXY:'Shaxy'})[symbol]||p.asOf!==s.asOf||p.at!==s.asOf)return null;
  ranks=p.regions;
 }
 if(!ranks||typeof ranks!=='object'||Array.isArray(ranks))return null;
 let observed=0;
 for(const [region,r] of Object.entries(ranks)){
  if(!['AP','NA','EU'].includes(region)||!r)return null;
  if(leveraged&&r.status==='unobserved'&&r.rank===null&&r.at===null&&r.season===null)continue;
  if(r.status!==(leveraged?'linked':'active')||r.season!==season||
     !Number.isSafeInteger(r.rank)||r.rank<1||!paperCurrentMark(r.at,r.season,now)||
     !paperValidTime(r.at,now,leveraged?480000:720000)||(leveraged?r.at!==p.at:r.at>p.at))return null;
  observed++;
 }
 return observed?season:null;
}
// Only one shared product snapshot per account/roster response. Never reuse it
// between separate requests, including the order submitted after a preview.
const NATIVE_QUOTE_TTL=720000;
const paperQuoteExpiry=(env,q)=>q.validUntil??(q.quoteAt+(q.symbol==='NAGI2'?480000:
 PAPER_NEW_SYMBOLS.includes(q.symbol)||paperNativeEnabled(env)?720000:120000));
const paperNativeEnabled=env=>env.NATIVE_MARKET===true||env.MARKET_FETCH!=null;
async function readGlobalQuoteData(env,endpoint){
 const url='https://hs-global-indices.chi860528.workers.dev/api/'+endpoint;
 const init={redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)};
 const r=env.MARKET_FETCH!=null?await env.MARKET_FETCH(url,init):await fetch(url,init);
 if(!r.ok)throw Error(endpoint+' unavailable');
 return r.json();
}
const readGlobalProducts=env=>readGlobalQuoteData(env,'products');
const readGlobalSummary=env=>readGlobalQuoteData(env,'summary');
// The ladder publishes a paired quote. Reject the pair together if a feed is
// stale or inconsistent. A desktop upload cannot substitute for a missed poll.
function paperNativeFeed(snapshot,now){
 const f=snapshot?.feed,season=paperSeasonFloor(now);
 const current=t=>paperValidTime(t,now,NATIVE_QUOTE_TTL)&&paperSeasonFloor(t)===season;
 if(snapshot?.source!=='official-ladder-v1'||f?.season!==season||f.fresh!==true||
    !current(snapshot.syncedAt)||!current(f.quoteAt)||!current(f.observedAt)||
    f.observedAt>f.quoteAt||f.quoteAt>snapshot.syncedAt||f.settlement?.openedAt===null||
    paperCents(f.long?.price)===null||paperCents(f.inverse?.price)===null)throw Error('invalid ladder quote');
 const series=typeof f.inverseSeriesId==='string'&&/^(\d{1,10}):([1-9]\d{0,15})$/.exec(f.inverseSeriesId);
 if(!series||series[1]!==String(season)||!Number.isSafeInteger(+series[2])||+series[2]>f.quoteAt)
  throw Error('invalid inverse series');
 if(!Array.isArray(f.regions)||!f.regions.length||f.regions.length>3)throw Error('missing regions');
 const seen=new Set();
 let latest=0,weighted=false;
 for(const r of f.regions){
  if(!['AP','US','EU'].includes(r?.region)||seen.has(r.region)||
     (r.season!==undefined&&r.season!==season))throw Error('invalid region');
  seen.add(r.region);
  if(r.status!=='found'){
   if(!['notFound','unavailable','waiting'].includes(r.status)||r.rank!=null||r.observedAt!=null)
    throw Error('invalid missing rank');
   continue;
  }
  if(!Number.isSafeInteger(r.rank)||r.rank<1||!current(r.observedAt)||r.observedAt>f.quoteAt||
     (r.weight!==undefined&&(!Number.isFinite(r.weight)||r.weight<0)))throw Error('invalid rank');
  latest=Math.max(latest,r.observedAt);
  if(r.weight===undefined||r.weight>0)weighted=true;
 }
 if(!weighted||latest!==f.observedAt)throw Error('unverified ladder observation');
 return f;
}
async function paperQuote(env,symbol,now,snapshot={}){
 if(!PAPER_SYMBOLS.includes(symbol))throw paperIssue('商品不在模擬清單');
 if(now<PAPER_OPEN)throw paperIssue('台北時間 1 月 1 日正式開市後才開放模擬交易',409);
 try{
  if(PAPER_NEW_SYMBOLS.includes(symbol)){
   snapshot.products??=readGlobalProducts(env);
   const s=await snapshot.products,p=s.products?.[symbol],l=p?.listing;
   if(p?.symbol!==symbol||!paperCurrentMark(p.at,paperSourceSeason(s,p,symbol,now),now)||p.phase!=='listed'||p.status!=='active'||typeof l?.seriesId!=='string'||!l.seriesId.startsWith(symbol+':')||l.initialPrice!==100||!Number.isSafeInteger(l.season)||l.season<159||!paperValidTime(l.at,now,Number.MAX_SAFE_INTEGER)||!paperValidTime(s.asOf,now,720000)||!paperValidTime(p.at,now,720000)||p.at>s.asOf||l.at>p.at)throw Error();
   const cents=paperCents(p.price);if(cents===null)throw Error();return {symbol,cents,quoteAt:p.at};
  }
  if(symbol==='NAGI2'){
   snapshot.summary??=readGlobalSummary(env);
   const s=await snapshot.summary,l=s?.linked;
   if(s?.collector!=='recent'||!l||!paperCurrentMark(l.at,paperSourceSeason(s,l,symbol,now),now)||!['NAGIL','NAGI2'].includes(l.symbol)||l.phase!=='listed'||l.status!=='active'||l.listing?.seriesId!=='NAGI2-IPO-2027'||l.listing.initialPrice!==54.08||l.listing.shareExposure!==2||l.listing.indexExposure!==0||!Number.isSafeInteger(l.listing.season)||l.listing.season<159||l.listing.at>s.asOf||l.stockExposure!==2||l.indexExposure!==0||!paperValidTime(l.listing.at,now,Number.MAX_SAFE_INTEGER)||!paperValidTime(s.asOf,now,8*60000)||!paperValidTime(l.at,now,8*60000)||l.at>s.asOf)throw Error();
   const cents=paperCents(l.price);if(cents===null)throw Error();
   return {symbol,cents,quoteAt:l.at};
  }
  if(paperNativeEnabled(env)){
   snapshot.nativeMarket??=readGlobalQuoteData(env,'market').then(x=>paperNativeFeed(x,now));
   const f=await snapshot.nativeMarket;
   const oldest=Math.min(...f.regions.filter(r=>r.status==='found').map(r=>r.observedAt));
   return {symbol,cents:paperCents(f[symbol==='NAGI'?'long':'inverse'].price),quoteAt:f.quoteAt,validUntil:oldest+NATIVE_QUOTE_TTL};
  }
  snapshot.market??=env.DB.prepare('SELECT synced_at,payload FROM market_feed WHERE id=1').first();
  const row=await snapshot.market,f=JSON.parse(row?.payload||'null'),v=f?.[symbol==='NAGI'?'long':'inverse'];
  if(!paperValidTime(row?.synced_at,now,90000)||f?.fresh!==true||!paperCurrentMark(f.observedAt,f.season,now)||!paperCurrentMark(f.quoteAt,f.season,now)||!paperValidTime(f.observedAt,now,120000)||!paperValidTime(f.quoteAt,now,120000)||f.observedAt>f.quoteAt||f.quoteAt>row.synced_at||f.settlement?.openedAt===null)throw Error();
  if(symbol==='NAGIR'&&typeof f.inverseSeriesId!=='string')throw Error();
  const cents=paperCents(v?.price);if(cents===null)throw Error();
  return {symbol,cents,quoteAt:f.quoteAt};
 }catch(e){if(e.paperStatus)throw e;throw paperIssue('目前無法核對最新天梯報價，暫停新增委託。原有委託可撤銷，請稍後重新報價',409)}
}
function paperPositionMap(json){
 const x=JSON.parse(json);if(!x||typeof x!=='object'||Array.isArray(x))throw Error('invalid position state');
 for(const [k,v] of Object.entries(x)){
  if(!PAPER_SYMBOLS.includes(k)||!paperSafe(v?.quantity)||!paperSafe(v?.costCents)||(!v.quantity&&v.costCents)||!Array.isArray(v.lots))throw Error('invalid position state');
  let count=0,cost=0;for(const p of v.lots){if(!/^\d{4}-\d{2}-\d{2}$/.test(p.day)||!paperSafe(p.quantity)||!p.quantity||!paperSafe(p.costCents))throw Error('invalid lot');count+=p.quantity;cost+=p.costCents;}
  if(count!==v.quantity||cost!==v.costCents)throw Error('invalid lot totals');
 }
 return x;
}
async function paperAccount(env,k){const row=await env.DB.prepare('SELECT * FROM paper_accounts WHERE account_id=?').bind(k).first();if(!row)return null;if(!paperSafe(row.balance_cents)||!paperSafe(row.revision)||!Number.isSafeInteger(row.realized_cents))throw Error('invalid account');const positions=paperPositionMap(row.positions_json);
 for(const p of Object.values(positions)){
  if(p.lots.some(l=>(l.source==='issuance')!==(k===BROKER_ACCOUNT_ID)))throw paperIssue('券商庫存分帳待核對，請稍後再試',503);
 }
 return {...row,positions}}
async function paperOrders(env,k){const r=await env.DB.prepare('SELECT order_id,symbol,side,quantity,price_cents,quote_at,executed_at,realized_cents,revision,intraday_qty,intraday_realized_cents,reverse_symbol,reverse_quantity,reverse_price_cents,reverse_quote_at FROM paper_orders WHERE account_id=? ORDER BY revision DESC LIMIT 50').bind(k).all();return r.results||[]}
async function paperAccountView(env,k,now){
 const a=await paperAccount(env,k),snapshot={};const quotes=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{try{return await paperQuote(env,symbol,now,snapshot)}catch{return {symbol,cents:null,quoteAt:null}}}));
 const products=quotes.map(q=>({...q,ticker:q.symbol==='NAGI2'?'NAGIL':q.symbol,label:PAPER_LABELS[q.symbol]}));
 if(!a)return {activated:false,initialCents:PAPER_INITIAL,open:now>=PAPER_OPEN,products};
 const day=paperDay(now),start=Date.parse(day+'T00:00:00+08:00');
 const legacyIntraday=await env.DB.prepare('SELECT COALESCE(SUM(intraday_qty),0) AS quantity,COALESCE(SUM(intraday_realized_cents),0) AS realized_cents FROM paper_orders WHERE account_id=? AND executed_at>=?').bind(k,start).first();
 const peerIntraday=await env.DB.prepare('SELECT COALESCE(SUM(intraday_qty),0) AS quantity,COALESCE(SUM(intraday_realized_cents),0) AS realized_cents FROM exchange_trades WHERE sell_account=? AND at>=?').bind(k,start).first();
 const intraday={quantity:legacyIntraday.quantity+peerIntraday.quantity,realized_cents:legacyIntraday.realized_cents+peerIntraday.realized_cents};
 const positions=products.map(q=>{const p=a.positions[q.symbol]||{quantity:0,costCents:0};return {...q,...p,marketCents:!p.quantity?0:q.cents===null||!paperSafe(q.cents*p.quantity)?null:q.cents*p.quantity,unrealizedCents:!p.quantity?0:q.cents===null||!paperSafe(q.cents*p.quantity)?null:q.cents*p.quantity-p.costCents}});
 const daytrade=typeof daytradeAccountSummary==="function"?await daytradeAccountSummary(env,k,products,now):null;
 const view={activated:true,orderbook:await orderbookAccountSummary(env,k,quotes,now),legacyMigration:await lmReceipt(env,k),...await paperMarginAssets(env,k,a.revision,quotes,now),open:now>=PAPER_OPEN,daytrade,balanceCents:a.balance_cents,realizedCents:a.realized_cents,revision:a.revision,intraday,positions,products,orders:await paperOrders(env,k)};
 if(view.orderbook.reservedShares.some(p=>p.issuanceQuantity))throw paperIssue('券商掛單分帳待核對，請稍後再試',503);
 if(k===env.BROKER_OWNER)view.brokerSeparated=true;
 if(typeof balanceSheetSnapshot==="function")view.balanceSheet=await balanceSheetSnapshot(env,k,a,quotes,now,snapshot);
 return view;
}
function paperOrderInput(x){
 if(x?.symbol==='NAGIL')x={...x,symbol:'NAGI2'};
 if(!PAPER_SYMBOLS.includes(x?.symbol)||!['buy','sell','close','reverse'].includes(x.side)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>100000000)throw paperIssue('請輸入有效商品、方向及整數股');
 if(x.side==='reverse'&&!['NAGI','NAGIR'].includes(x.symbol))throw paperIssue('此商品沒有反向轉倉對應商品，請使用一般賣出',409);return {symbol:x.symbol,side:x.side,quantity:x.quantity};
}
function paperEstimate(a,input,q,now){
 const p=a.positions[input.symbol]||{quantity:0,costCents:0,lots:[]},amount=input.quantity*q.cents,day=paperDay(now);
 if(!paperSafe(amount))throw paperIssue('數量超出範圍');
 if(input.side==='buy'){
  if(a.balance_cents<amount)throw paperIssue('可用模擬額度不足',409);
  if(!paperSafe(p.quantity+input.quantity,100000000)||!paperSafe(p.costCents+amount))throw paperIssue('持倉超出範圍');
  const lots=p.lots.map(v=>({...v})),last=lots.at(-1);
  if(last?.day===day&&last.source!=='issuance'){last.quantity+=input.quantity;last.costCents+=amount}else lots.push({day,quantity:input.quantity,costCents:amount});
  return {amountCents:amount,balanceCents:a.balance_cents-amount,position:{quantity:p.quantity+input.quantity,costCents:p.costCents+amount,lots},realizedCents:0,intradayQty:0,intradayRealizedCents:0};
 }
 if(p.quantity<input.quantity)throw paperIssue('持股不足，不能賣超或放空',409);
 if((input.side==='close'||input.side==='reverse')&&p.quantity!==input.quantity)throw paperIssue('全部持倉已更新，請重新報價',409);
 const lots=[];let remaining=input.quantity,cost=0,intradayQty=0,intradayRealizedCents=0;
 for(const lot of p.lots){
  const n=Math.min(remaining,lot.quantity),basis=n===lot.quantity?lot.costCents:Number(BigInt(lot.costCents)*BigInt(n)/BigInt(lot.quantity));
  cost+=basis;remaining-=n;if(lot.day===day&&lot.source!=='issuance'){intradayQty+=n;intradayRealizedCents+=n*q.cents-basis}
  if(n<lot.quantity)lots.push({...lot,quantity:lot.quantity-n,costCents:lot.costCents-basis});
 }
 if(remaining!==0)throw Error('invalid lot sale');
 const realized=amount-cost;
 return {amountCents:amount,balanceCents:a.balance_cents+amount,position:{quantity:p.quantity-input.quantity,costCents:p.costCents-cost,lots},realizedCents:realized,intradayQty,intradayRealizedCents};
}
const paperOpposite=s=>s==='NAGIR'?'NAGI':'NAGIR';
async function paperPlan(env,a,input,q,now,snapshot){
 if(input.side==='buy'||input.side==='reverse')await paperMarginGuard(env,a.account_id,now);
 if(['buy','reverse'].includes(input.side)&&typeof daytradeHasOverdue==='function'&&await daytradeHasOverdue(env,a.account_id,now))throw paperIssue('存在逾期當沖責任，請先回補',409);
 const result=paperEstimate(a,input,q,now),positions={...a.positions,[input.symbol]:result.position};
 let reverse=null;
 if(input.side==='reverse'){
  const rq=await paperQuote(env,paperOpposite(input.symbol),now,snapshot),n=Math.floor(result.amountCents/rq.cents);
  if(!n)throw paperIssue('平倉所得不足以買入一股相反商品，改用一般平倉',409);
  const purchase=paperEstimate({...a,balance_cents:result.balanceCents,positions},{symbol:rq.symbol,side:'buy',quantity:n},rq,now);
  positions[rq.symbol]=purchase.position;result.balanceCents=purchase.balanceCents;reverse={symbol:rq.symbol,quantity:n,priceCents:rq.cents,quoteAt:rq.quoteAt};
 }
 return {result,positions,reverse};
}
function paperMatchOrder(row,input,x){return row.symbol===input.symbol&&row.side===(input.side==='buy'?'buy':'sell')&&row.quantity===input.quantity&&row.price_cents===x.priceCents&&row.quote_at===x.quoteAt&&row.revision===x.revision+1&&((input.side==='reverse'&&row.reverse_symbol===x.reverse?.symbol&&row.reverse_quantity===x.reverse?.quantity&&row.reverse_price_cents===x.reverse?.priceCents&&row.reverse_quote_at===x.reverse?.quoteAt)||(input.side!=='reverse'&&row.reverse_symbol===null))}
const paperConfirmation=(k,x)=>JSON.stringify({k,symbol:x.symbol,side:x.side,quantity:x.quantity,priceCents:x.priceCents,quoteAt:x.quoteAt,revision:x.revision,reverse:x.reverse??null,expiresAt:x.expiresAt});
async function paperRoutes(req,env,path){
 if(!path.startsWith('/api/paper/'))return null;
 try{
  const now=paperTime(),origin=new URL(req.url).origin;
  if(req.method==='POST'&&req.headers.get('origin')!==origin)throw paperIssue('拒絕跨站操作',403);
  const k=await paperAuth(req,env,now);
  if(path==='/api/paper/account'&&req.method==='GET')return paperReply(await paperAccountView(env,k,now));
  if(path==='/api/paper/start'&&req.method==='POST'){
   await env.DB.prepare('INSERT INTO paper_accounts(account_id,revision,balance_cents,positions_json,realized_cents,created_at) VALUES(?,0,?,?,0,?) ON CONFLICT(account_id) DO NOTHING').bind(k,PAPER_INITIAL,'{}',now).run();
   return paperReply(await paperAccountView(env,k,now));
  }
  if(req.method!=='POST'||!['/api/paper/preview','/api/paper/order'].includes(path))throw paperIssue('無此操作',404);
  let x;try{x=await readLimited(req,1800)}catch{throw paperIssue('訂單格式有誤')}
  const input=paperOrderInput(x),a=await paperAccount(env,k);if(!a)throw paperIssue('請先開立免費模擬帳戶',409);
  if(path==='/api/paper/preview'){
   if(env.LEGACY_DIRECT_SPOT_TEST_ONLY!=='1')throw paperIssue('正式現股已改為股東限價撮合，請使用正式交易委託頁',409);
   const snapshot={},q=await paperQuote(env,input.symbol,now,snapshot),{result,reverse}=await paperPlan(env,a,input,q,now,snapshot);
   const preview={...input,priceCents:q.cents,quoteAt:q.quoteAt,revision:a.revision,...result,reverse,expiresAt:Math.min(now+30000,paperQuoteExpiry(env,q),reverse?paperQuoteExpiry(env,reverse):Infinity)};
   return paperReply({...preview,confirmToken:paperB64(await paperSign(env,'confirm',paperConfirmation(k,preview)))});
  }
  if(typeof x.orderId!=='string'||!/^[a-f0-9-]{36}$/.test(x.orderId)||!paperSafe(x.revision)||!paperSafe(x.priceCents)||x.priceCents===0||!Number.isSafeInteger(x.quoteAt))throw paperIssue('訂單確認格式有誤');
  let prior=await env.DB.prepare('SELECT * FROM paper_orders WHERE account_id=? AND order_id=?').bind(k,x.orderId).first();
  if(prior){if(!paperMatchOrder(prior,input,x))throw paperIssue('訂單識別碼已使用，請重新報價',409);return paperReply({ok:true,replayed:true,order:prior,account:await paperAccountView(env,k,now)})}
  if(env.LEGACY_DIRECT_SPOT_TEST_ONLY!=='1')throw paperIssue('正式現股已改為股東限價撮合，請使用正式交易委託頁',409);
  if(!Number.isSafeInteger(x.expiresAt)||x.expiresAt<=now||x.expiresAt>now+30000||typeof x.confirmToken!=='string'||x.confirmToken!==paperB64(await paperSign(env,'confirm',paperConfirmation(k,x))))throw paperIssue('確認已過期或不符，請重新報價',409);
  if(a.revision!==x.revision)throw paperIssue('持倉已更新，請重新報價確認',409);
  const snapshot={},q=await paperQuote(env,input.symbol,now,snapshot);if(q.cents!==x.priceCents||q.quoteAt!==x.quoteAt)throw paperIssue('行情已更新，請重新報價確認',409);
  const {result,positions,reverse}=await paperPlan(env,a,input,q,now,snapshot);
  if(JSON.stringify(reverse)!==JSON.stringify(x.reverse??null))throw paperIssue('反向行情已更新，請重新報價確認',409);
  const after=a.revision+1,realized=a.realized_cents+result.realizedCents;
  if(!paperSafe(result.balanceCents)||!paperSafe(after)||!Number.isSafeInteger(realized)||Math.abs(realized)>100000000000000)throw paperIssue('模擬額度超出範圍');
  // In the same atomic D1 batch, insert only if this exact CAS updated the account.
  const updated=await env.DB.batch([
   env.DB.prepare('UPDATE paper_accounts SET revision=?,balance_cents=?,positions_json=?,realized_cents=?,last_order_id=? WHERE account_id=? AND revision=? AND NOT EXISTS (SELECT 1 FROM paper_orders WHERE account_id=? AND order_id=?)').bind(after,result.balanceCents,JSON.stringify(positions),realized,x.orderId,k,a.revision,k,x.orderId),
   env.DB.prepare('INSERT INTO paper_orders(account_id,order_id,symbol,side,quantity,price_cents,quote_at,executed_at,realized_cents,revision,intraday_qty,intraday_realized_cents,reverse_symbol,reverse_quantity,reverse_price_cents,reverse_quote_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? ON CONFLICT(account_id,order_id) DO NOTHING').bind(k,x.orderId,input.symbol,input.side==='buy'?'buy':'sell',input.quantity,q.cents,q.quoteAt,now,result.realizedCents,after,result.intradayQty,result.intradayRealizedCents,reverse?.symbol??null,reverse?.quantity??null,reverse?.priceCents??null,reverse?.quoteAt??null,k,after,x.orderId)
  ]);
  prior=await env.DB.prepare('SELECT * FROM paper_orders WHERE account_id=? AND order_id=?').bind(k,x.orderId).first();
  if(!prior||!paperMatchOrder(prior,input,x))throw paperIssue('持倉已更新，請重新報價確認',409);
  return paperReply({ok:true,replayed:updated[0]?.meta?.changes!==1,order:prior,account:await paperAccountView(env,k,paperTime())});
 }catch(e){return paperReply({error:e.paperStatus?e.message:'模擬交易暫不可用，請稍後重新查詢',},e.paperStatus||503)}
}

// Broker-issued free practice credits. Never linked to Twitch rewards, deposits or payout.
const PAPER_CREDIT_LIMIT=100000;
const PAPER_CREDIT_BALANCE_CAP=100000000000000;
const creditUuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const creditReason=x=>typeof x==='string'&&x.trim()===x&&x.length>=1&&x.length<=160&&!/[\u0000-\u001f\u007f]/.test(x);
const creditAccountFields='a.account_id,a.revision,a.balance_cents,a.created_at';
const creditLogin='(SELECT i.login FROM paper_identity i WHERE i.account_id=a.account_id) AS login';
const creditGrantFields='grant_id,amount_cents,reason,prior_balance_cents,resulting_balance_cents,prior_revision,resulting_revision,granted_at';
const creditTarget=k=>paperValidAccount(k)&&k!==BROKER_ACCOUNT_ID;

async function creditAccount(env,k,identity=false){
 const read=withLogin=>env.DB.prepare('SELECT '+creditAccountFields+(withLogin?','+creditLogin:'')+' FROM paper_accounts a WHERE a.account_id=?').bind(k).first();
 if(!identity)return read(false);
 try{return await read(true)}
 catch{
  // Local code can still verify a login from an exact Twitch UID. An
  // unresolved account is displayed but has no grant action.
  const row=await read(false);
  return row?{...row,login:null,identityUnavailable:true}:null;
 }
}
async function creditPage(env,after){
 const read=async withLogin=>{
  const r=await env.DB.prepare('SELECT '+creditAccountFields+(withLogin?','+creditLogin:'')+' FROM paper_accounts a WHERE a.account_id>? AND a.account_id<>? ORDER BY a.account_id LIMIT 101').bind(after,BROKER_ACCOUNT_ID).all();
  if(r?.success===false||!Array.isArray(r?.results))throw Error('missing account list');
  return r.results;
 };
 try{return {rows:await read(true),identityUnavailable:false}}
 catch{return {rows:await read(false),identityUnavailable:true}}
}
async function creditReceipt(env,k,id){
 return env.DB.prepare('SELECT '+creditGrantFields+' FROM paper_credit_grants WHERE account_id=? AND grant_id=?').bind(k,id).first();
}
async function creditHistory(env,k){
 const r=await env.DB.prepare('SELECT '+creditGrantFields+' FROM paper_credit_grants WHERE account_id=? ORDER BY resulting_revision DESC LIMIT 100').bind(k).all();
 if(r?.success===false||!Array.isArray(r?.results))throw Error('missing credit history');
 return r.results;
}
// A single snapshot proves either an exact receipt or that its prior revision
// is obsolete and cannot be redeemed. Never infer absence from a recent list.
async function creditLookup(env,k,id){
 const fields=creditGrantFields.split(',').map(name=>'g.'+name).join(',');
 const row=await env.DB.prepare('SELECT '+creditAccountFields+','+fields+
  ' FROM paper_accounts a LEFT JOIN paper_credit_grants g ON g.account_id=a.account_id AND g.grant_id=? WHERE a.account_id=?').bind(id,k).first();
 if(!row)throw paperIssue('找不到股東帳戶',404);
 const {account_id,revision,balance_cents,created_at,...grant}=row;
 return {account:{account_id,revision,balance_cents,created_at},checkedGrantId:id,grant:grant.grant_id===null?null:grant};
}
const creditMatches=(g,x)=>g&&g.grant_id===x.grantId&&g.amount_cents===x.amountPoints*100&&g.reason===x.reason&&g.prior_revision===x.revision;
async function paperCreditRoutes(req,env,path){
 if(!path.startsWith('/api/paper/credits'))return null;
 let stage='CREDIT_AUTH';
 try{
  const now=Date.now();
  if(path==='/api/paper/credits/history'&&req.method==='GET'){
   const k=await paperAuth(req,env,now);
   stage='CREDIT_ACCOUNT';
   if(!creditTarget(k)||!await creditAccount(env,k))throw paperIssue('請先開立免費模擬帳戶',404);
   stage='CREDIT_HISTORY';
   return paperReply({grants:await creditHistory(env,k)});
  }
  if(!path.startsWith('/api/paper/credits/broker'))throw paperIssue('無此操作',404);
  if(!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
  if(path==='/api/paper/credits/broker'&&req.method==='GET'){
   const pay=new URL(req.url).searchParams,after=pay.get('after')||'',account=pay.get('account'),id=pay.get('grantId');
   if(id!==null){
    if(!creditTarget(account)||!creditUuid(id))throw paperIssue('帳戶或發放識別碼不符');
    stage='CREDIT_RECEIPT';
    return paperReply(await creditLookup(env,account,id));
   }
   if(account!==null){
    if(!creditTarget(account))throw paperIssue('帳戶無法接受發放');
    stage='CREDIT_ACCOUNT';
    const row=await creditAccount(env,account,true);
    if(!row)throw paperIssue('找不到股東帳戶',404);
    if(pay.get('current')==='1')return paperReply({account:row,limitPoints:PAPER_CREDIT_LIMIT});
    stage='CREDIT_HISTORY';
    return paperReply({account:row,grants:await creditHistory(env,account),limitPoints:PAPER_CREDIT_LIMIT});
   }
   if(after&&!paperValidAccount(after))throw paperIssue('分頁資料異常');
   stage='CREDIT_LIST';
   const {rows,identityUnavailable}=await creditPage(env,after);
   return paperReply({accounts:rows.slice(0,100),next:rows.length>100?rows[99].account_id:null,identityUnavailable,limitPoints:PAPER_CREDIT_LIMIT});
  }
  if(path!=='/api/paper/credits/broker/grant'||req.method!=='POST')throw paperIssue('無此操作',404);
  if(req.headers.get('origin')!==new URL(req.url).origin)throw paperIssue('拒絕跨站操作',403);
  let x;try{x=await readLimited(req,1500)}catch{throw paperIssue('發放內容異常')}
  if(!creditTarget(x?.account)||!creditUuid(x.grantId)||!Number.isSafeInteger(x.amountPoints)||x.amountPoints<=0||x.amountPoints>PAPER_CREDIT_LIMIT||!creditReason(x.reason)||!paperSafe(x.revision))throw paperIssue('請確認股東帳戶、正整數額度、理由、識別碼及帳戶版本');
  const k=x.account,amount=x.amountPoints*100;
  stage='CREDIT_RECEIPT';
  const {account:row,grant:old}=await creditLookup(env,k,x.grantId);
  if(old){
   if(!creditMatches(old,x))throw paperIssue('發放識別碼已使用',409);
   return paperReply({ok:true,replayed:true,grant:old,account:row});
  }
  if(row.revision!==x.revision)throw paperIssue('帳戶已更新，請先查核原發放識別碼',409);
  const balance=row.balance_cents+amount,revision=row.revision+1,marker='credit:'+x.grantId;
  if(!paperSafe(row.balance_cents)||!paperSafe(balance,PAPER_CREDIT_BALANCE_CAP)||!paperSafe(revision))throw paperIssue('發放後超過餘額上限',409);
  // The account revision and globally unique grant ID are checked again in
  // the atomic write. No identity join and no ignored constraint violations.
  stage='CREDIT_WRITE';
  const result=await env.DB.batch([
   env.DB.prepare('UPDATE paper_accounts SET balance_cents=?,revision=?,last_order_id=? WHERE account_id=? AND revision=? AND balance_cents=? AND NOT EXISTS (SELECT 1 FROM paper_credit_grants WHERE grant_id=?)')
    .bind(balance,revision,marker,k,row.revision,row.balance_cents,x.grantId),
   env.DB.prepare('INSERT INTO paper_credit_grants(account_id,grant_id,amount_cents,reason,prior_balance_cents,resulting_balance_cents,prior_revision,resulting_revision,granted_at) SELECT account_id,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? AND balance_cents=? AND NOT EXISTS (SELECT 1 FROM paper_credit_grants WHERE grant_id=?)')
    .bind(x.grantId,amount,x.reason,row.balance_cents,balance,row.revision,revision,now,k,revision,marker,balance,x.grantId)
  ]);
  if(result.length!==2||result.some(r=>r?.success===false||r?.error))throw Error('unconfirmed batch');
  stage='CREDIT_VERIFY';
  const receipt=await creditReceipt(env,k,x.grantId);
  if(!creditMatches(receipt,x)){
   if(result[0]?.meta?.changes===0)throw paperIssue('帳戶或識別碼已更新，請先核對原發放',409);
   throw Error('unconfirmed receipt');
  }
  return paperReply({ok:true,replayed:result[0]?.meta?.changes!==1,grant:receipt,account:await creditAccount(env,k)});
 }catch(e){
  if(e.paperStatus)return paperReply({error:e.message},e.paperStatus);
  // Never expose bindings, raw SQL or personal data in diagnostics.
  return paperReply({error:'符文石服務暫時無法確認，請保留原發放識別碼',code:stage},503);
 }
}

// One-time migration of frozen historic simulated observation ledger; not a Twitch redemption.
const LM_MAX=100000000000000;
const lmPrice=x=>Number.isSafeInteger(x)&&x>0&&x<=100000000;
const lmHex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const lmHash=async raw=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(raw))));
async function lmReceipt(env,k){const r=await env.DB.prepare('SELECT r.long_shares,r.inverse_shares,r.leveraged_shares,r.amount_cents,r.applied_at,r.resulting_balance_cents,r.resulting_revision,m.basis_version,m.long_price_cents,m.inverse_price_cents,m.leveraged_price_cents FROM paper_legacy_receipts r JOIN paper_legacy_migration m ON m.plan_hash=r.plan_hash WHERE r.account_id=?').bind(k).first();return r?.applied_at!=null?r:null}
async function lmPlan(x){
 if(x?.version!==2||!lmHex(x?.sourceHash)||!lmHex(x.planHash)||x.confirmed!==true||!Array.isArray(x.rows)||!x.rows.length||x.rows.length>1500)throw paperIssue('請使用新版IPO結轉工具；資料或確認不完整');
 const prices={long:x.prices?.long,inverse:x.prices?.inverse,leveraged:x.prices?.leveraged};if(!Object.values(prices).every(lmPrice))throw paperIssue('各商品上市價必須為有效正數');
 const rows=x.rows.map(r=>{if(!paperValidAccount(r.account)||r.account===BROKER_ACCOUNT_ID||!paperSafe(r.long)||!paperSafe(r.inverse)||!paperSafe(r.leveraged)||!paperSafe(r.long+r.inverse+r.leveraged)||r.long+r.inverse+r.leveraged===0)throw paperIssue('帳戶或剩餘股數不符');const cents=r.long*prices.long+r.inverse*prices.inverse+r.leveraged*prices.leveraged;if(!paperSafe(cents,LM_MAX)||cents===0)throw paperIssue('金額超過安全上限');return {account:r.account,long:r.long,inverse:r.inverse,leveraged:r.leveraged,cents}});
 const sorted=rows.slice().sort((a,b)=>a.account.localeCompare(b.account));if(new Set(rows.map(r=>r.account)).size!==rows.length||JSON.stringify(rows)!==JSON.stringify(sorted))throw paperIssue('帳戶重覆或順序不符');
 const total=rows.reduce((sum,r)=>sum+r.cents,0);if(!paperSafe(total,LM_MAX)||total<=0)throw paperIssue('結轉總額超過安全上限');
 const expected=await lmHash(JSON.stringify({version:2,prices,sourceHash:x.sourceHash,rows:rows.map(({account,long,inverse,leveraged})=>({account,long,inverse,leveraged}))}));if(expected!==x.planHash)throw paperIssue('預覽資料已變更，請重新確認',409);
 return {sourceHash:x.sourceHash,planHash:x.planHash,prices,rows,total};
}
async function lmStatus(env){const h=await env.DB.prepare('SELECT * FROM paper_legacy_migration WHERE id=1').first();if(!h)return null;const r=await env.DB.prepare('SELECT COUNT(*) n,COALESCE(SUM(amount_cents),0) total FROM paper_legacy_receipts WHERE plan_hash=? AND applied_at IS NOT NULL').bind(h.plan_hash).first();return {...h,applied:r.n,appliedCents:r.total}}
// Each private page takes a bounded account range. Recheck that range after
// reading escrow, so a fill or cancellation cannot duplicate or hide shares.
async function rosterRows(db,sql,...args){
 const page=await db.prepare(sql).bind(...args).all();
 if(page?.success===false||!Array.isArray(page?.results))throw Error('incomplete roster read');
 return page.results;
}
function rosterLocks(orders){
 const locks=new Map();
 for(const order of orders){
  if(!PAPER_SYMBOLS.includes(order.symbol)||!['sell','buy'].includes(order.side)||
    !paperSafe(order.reserved_cash)||!paperSafe(order.remaining)||!order.remaining)throw Error('invalid open order');
  const lots=obLotState(order);
  if(lots.some(l=>l.source==='issuance'))throw paperIssue('券商庫存分帳待核對',503);
  let record=locks.get(order.account_id);
  if(!record){record={cash:0,stock:new Map()};locks.set(order.account_id,record)}
  // The reserve of an unfilled short is cash. It is never held stock.
  record.cash+=order.reserved_cash;
  if(!paperSafe(record.cash,Number.MAX_SAFE_INTEGER))throw Error('invalid cash reserve');
  if(order.side!=='sell'||order.intent)continue;
  const held=record.stock.get(order.symbol)??{quantity:0,costCents:0};
  for(const lot of lots){held.quantity+=lot.quantity;held.costCents+=lot.costCents}
  record.stock.set(order.symbol,held);
 }
 return locks;
}
function rosterItem(row,escrow,login,receipt,quotes){
 if(!paperValidAccount(row.account_id)||row.account_id===BROKER_ACCOUNT_ID||!paperSafe(row.revision)||
  !paperSafe(row.balance_cents)||!Number.isSafeInteger(row.realized_cents)||
  receipt!==null&&!paperSafe(receipt))throw Error('invalid account row');
 const pos=paperPositionMap(row.positions_json),positions=[];
 if(Object.values(pos).some(p=>p.lots.some(l=>l.source==='issuance')))throw paperIssue('券商庫存分帳待核對',503);
 let shares=0,costCents=0,marketCents=0;
 for(const symbol of PAPER_SYMBOLS){
  const p=pos[symbol],held=escrow?.stock.get(symbol),reservedQuantity=held?.quantity??0,
   reservedCostCents=held?.costCents??0,availableQuantity=p?.quantity??0;
  const quantity=reservedQuantity+availableQuantity,cost=(p?.costCents??0)+reservedCostCents;
  if(!quantity)continue;
  const price=quotes[symbol]?.cents,mark=paperSafe(price)&&price>0&&paperSafe(price*quantity)?price*quantity:null;
  shares+=quantity;costCents+=cost;
  if(!Number.isSafeInteger(shares)||!Number.isSafeInteger(costCents))throw Error('invalid position sum');
  marketCents=mark===null||marketCents===null||!Number.isSafeInteger(marketCents+mark)?null:marketCents+mark;
  positions.push({symbol,quantity,reservedQuantity,availableQuantity,reservedCostCents,costCents:cost,marketCents:mark});
 }
 return {accountRef:row.account_id,login,balanceCents:row.balance_cents,reservedCashCents:escrow?.cash??0,
  realizedCents:row.realized_cents,migratedCents:receipt,costCents,marketCents,
  unrealizedCents:marketCents===null?null:marketCents-costCents,positions,shares};
}
async function paperRoster(req,env){
 let code='ROSTER_AUTH';
 try{
  if(req.method!=='GET'||!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
  const params=new URL(req.url).searchParams,after=params.get('after')||'';
  if(after&&!paperValidAccount(after))throw paperIssue('游標不符');
  const size=params.get('limit')==='12'?12:50,db=env.DB;
  const now=paperTime(),snapshot={};
  for(let attempt=0;attempt<2;attempt++){
   code='ROSTER_ACCOUNTS';
   const all=await rosterRows(db,'SELECT account_id,balance_cents,realized_cents,revision,positions_json FROM paper_accounts WHERE account_id>? AND account_id<>? ORDER BY account_id LIMIT ?',after,BROKER_ACCOUNT_ID,size+1);
   if(!all.length)return paperReply({items:[],nextAfter:null,asOf:now,warnings:[],version:'V33.7'});
   const page=all.slice(0,size),upper=page.at(-1).account_id,ids=page.map(r=>r.account_id);
   const paramsSQL='('+ids.map(()=>'?').join(',')+')';
   const warnings=new Set();
   // Names and old receipts are metadata only. If either read fails, keep
   // all current accounts, mark the missing data and never invent a balance.
   let names=new Map(),receipts=null;
   try{
    for(const {account_id,login} of await rosterRows(db,'SELECT account_id,login FROM paper_identity WHERE account_id IN '+paramsSQL,...ids)){
     if(typeof login==='string'&&/^[A-Za-z0-9_]{1,30}$/.test(login))names.set(account_id,login);
     else warnings.add('ROSTER_NAMES');
    }
   }catch{warnings.add('ROSTER_NAMES')}
   try{
    receipts=new Map((await rosterRows(db,'SELECT account_id,amount_cents FROM paper_legacy_receipts WHERE applied_at IS NOT NULL AND account_id IN '+paramsSQL,...ids)).map(r=>[r.account_id,r.amount_cents]));
   }catch{warnings.add('ROSTER_ARCHIVE')}
   code='ROSTER_ORDERS';
   // Read raw lots instead of expanding json_each and summing a joined
   // order multiple times. Use exactly the same escrow checks as the book.
   const orders=await rosterRows(db,obSelect+"WHERE o.status='open' AND o.account_id IN "+paramsSQL,...ids);
   code='ROSTER_SNAPSHOT';
   const latest=await rosterRows(db,'SELECT account_id,revision FROM paper_accounts WHERE account_id>? AND account_id<=? AND account_id<>? ORDER BY account_id LIMIT ?',after,upper,BROKER_ACCOUNT_ID,size+1);
   if(latest.length!==page.length||page.some((a,i)=>a.account_id!==latest[i].account_id||a.revision!==latest[i].revision))continue;
   code='ROSTER_ESCROW';
   const locks=rosterLocks(orders);
   code='ROSTER_POSITIONS';
   const quotes=Object.fromEntries(await Promise.all(PAPER_SYMBOLS.map(async k=>{try{return [k,await paperQuote(env,k,now,snapshot)]}catch{return [k,null]}})));
   const items=page.map(r=>rosterItem(r,locks.get(r.account_id),names.get(r.account_id)??null,receipts?(receipts.get(r.account_id)??0):null,quotes));
   return paperReply({items,nextAfter:all.length>size?upper:null,asOf:now,warnings:[...warnings],version:'V33.7'});
  }
  throw paperIssue('股東名冊正在更新，請稍後重新整理',409);
 }catch(e){
  if(e.paperStatus===503&&e.message==='券商庫存分帳待核對')code='ROSTER_SEPARATION';
  return paperReply({error:e.paperStatus?e.message:'股東名冊暫時無法核對',code},e.paperStatus||503);
 }
}
async function paperMigrationRoutes(req,env,path){
 if(path==='/api/paper/portfolio/broker')return paperRoster(req,env);
 if(path!=='/api/paper/migration/broker')return null;
 try{
 if(!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
 if(req.method==='GET')return paperReply({migration:await lmStatus(env),basisVersion:2});
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin)throw paperIssue('拒絕非授權同源操作',403);
 let x;try{x=await readLimited(req,240000)}catch{throw paperIssue('結轉格式異常')}
 const p=await lmPlan(x),old=await lmStatus(env);
 if(old){if(old.basis_version!==2)throw paperIssue("舊版固定100結轉已入帳，不能再次新增；請先核對已入帳明細",409);if(old.plan_hash!==p.planHash||old.source_hash!==p.sourceHash||old.accounts!==p.rows.length||old.total_cents!==p.total||old.applied!==old.accounts||old.appliedCents!==old.total_cents)throw paperIssue('已有不同或未完整確認的結轉，不得重複執行',409);return paperReply({ok:true,replayed:true,migration:old})}
 const now=Date.now(),data=JSON.stringify(p.rows),marker='legacy:'+p.planHash;
 // A single D1 transaction, all accounts checked and applied with a global immutable plan.
 // If old recognition is not paused, an open old request exists, or any balance
 // would exceed the cap, header creation and every conditional statement do nothing.
 const batch=await env.DB.batch([
  env.DB.prepare(`INSERT INTO paper_legacy_migration(id,plan_hash,source_hash,base_points,accounts,total_cents,confirmed_at,basis_version,long_price_cents,inverse_price_cents,leveraged_price_cents) SELECT 1,?,?,100,?,?,?,2,?,?,? WHERE COALESCE((SELECT paused FROM recognition_settings WHERE id=1),1)=1 AND NOT EXISTS (SELECT 1 FROM recognition_requests WHERE status='processing') AND NOT EXISTS (SELECT 1 FROM json_each(?) j LEFT JOIN paper_accounts a ON a.account_id=json_extract(j.value,'$.account') WHERE COALESCE(a.balance_cents,?) + json_extract(j.value,'$.cents') > ? OR COALESCE(a.revision,0)>=?) ON CONFLICT(id) DO NOTHING`).bind(p.planHash,p.sourceHash,p.rows.length,p.total,now,p.prices.long,p.prices.inverse,p.prices.leveraged,data,PAPER_INITIAL,LM_MAX,LM_MAX),
  env.DB.prepare(`UPDATE recognition_requests SET status='canceled',reason='舊認股已一次性結轉封存',updated_at=? WHERE status='pending' AND EXISTS(SELECT 1 FROM paper_legacy_migration WHERE id=1 AND plan_hash=?)`).bind(now,p.planHash),
  env.DB.prepare(`INSERT INTO paper_legacy_receipts(account_id,plan_hash,long_shares,inverse_shares,amount_cents,leveraged_shares) SELECT json_extract(value,'$.account'),?,json_extract(value,'$.long'),json_extract(value,'$.inverse'),json_extract(value,'$.cents'),json_extract(value,'$.leveraged') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM paper_legacy_migration WHERE id=1 AND plan_hash=?) ON CONFLICT(account_id) DO NOTHING`).bind(p.planHash,data,p.planHash),
  env.DB.prepare(`INSERT INTO paper_accounts(account_id,revision,balance_cents,positions_json,realized_cents,created_at) SELECT account_id,0,?,'{}',0,? FROM paper_legacy_receipts WHERE plan_hash=? AND applied_at IS NULL ON CONFLICT(account_id) DO NOTHING`).bind(PAPER_INITIAL,now,p.planHash),
  env.DB.prepare(`UPDATE paper_accounts SET balance_cents=balance_cents+(SELECT amount_cents FROM paper_legacy_receipts r WHERE r.account_id=paper_accounts.account_id AND r.plan_hash=? AND r.applied_at IS NULL),revision=revision+1,last_order_id=? WHERE account_id IN(SELECT account_id FROM paper_legacy_receipts WHERE plan_hash=? AND applied_at IS NULL) AND EXISTS(SELECT 1 FROM paper_legacy_migration WHERE id=1 AND plan_hash=?)`).bind(p.planHash,marker,p.planHash,p.planHash),
  env.DB.prepare(`UPDATE paper_legacy_receipts SET applied_at=?,resulting_balance_cents=(SELECT balance_cents FROM paper_accounts WHERE account_id=paper_legacy_receipts.account_id),resulting_revision=(SELECT revision FROM paper_accounts WHERE account_id=paper_legacy_receipts.account_id) WHERE plan_hash=? AND applied_at IS NULL AND EXISTS(SELECT 1 FROM paper_accounts WHERE account_id=paper_legacy_receipts.account_id AND last_order_id=?)`).bind(now,p.planHash,marker)
 ]);
 const h=await lmStatus(env);
 if(!h||h.plan_hash!==p.planHash||h.applied!==p.rows.length||h.appliedCents!==p.total)throw paperIssue('結轉未執行或未完整確認：檢查舊申請、舊認股暫停及餘額上限',409);
 return paperReply({ok:true,replayed:batch[0]?.meta?.changes!==1,migration:h});
 }catch(e){return paperReply({error:e.paperStatus?e.message:'結轉服務未確認；請保留原計畫後重新查詢'},e.paperStatus||503)}
}

// FREE PAPER SIMULATION ONLY. Neither Blizzard Runestones, Twitch rewards, cash, nor real securities.
// TWSE-inspired capital/maintenance thresholds; virtual rates, simulated lending pool and
// continuous Hearthstone schedule are fictional. No automatic liquidation or synthetic execution.
const PM_DAY=86400000,PM_LIMIT=100000000000000,PM_POOL=100000;
const PM_KINDS=['financed','marginShort','borrowed','borrowShort'];
const PM_ACTIONS=['finance_buy','finance_sell','margin_short','margin_cover','borrow','borrow_sell','borrow_return','borrow_cover','credit_topup','sbl_topup'];
const PM_NAMES={finance_buy:'融資買進',finance_sell:'融資賣出／還款',margin_short:'融券賣出',margin_cover:'融券回補',borrow:'借券',borrow_sell:'借券賣出',borrow_return:'未賣借券歸還',borrow_cover:'借券買回並歸還',credit_topup:'信用交易補繳',sbl_topup:'借券補繳'};
const PM_RULES={unit:'交易所符文石',freeOnly:true,financeLoanPct:60,shortDepositPct:90,creditMaintenancePct:130,sblInitialPct:140,sblMaintenancePct:120,financeAnnualPct:6,marginShortAnnualPct:3,sblAnnualPct:3,commissionPct:.1425,syntheticPoolPerAccountSymbol:PM_POOL,referenceMaturityMonths:6,referenceMaturity:'自借款／借券起按台北日曆 6 個月參考到期，不自動展延或強制平倉；逾期須人工檢視。融券／借券賣出不是現股賣先買後當沖，得留倉，不偽造日終回補。',maintenanceNotice:'借券追繳期限為首次有效觀測不足日起兩個模擬營業日（台北週一至週五；不套用實際證交所假日日曆）。無自動強制平倉；行情不足或資金不敷，保留部位，暫停開倉並人工風險檢視。'};
const pmSafe=n=>Number.isSafeInteger(n)&&n>=0&&n<=PM_LIMIT;
const pmTimestamp=n=>Number.isSafeInteger(n)&&n>=PAPER_OPEN;
const pmChecked=n=>{if(!pmSafe(n))throw paperIssue('模擬金額超過安全上限',409);return n};
const pmRate=(amount,n,d,up=true)=>{if(!pmSafe(amount))throw Error('bad amount');const a=BigInt(amount)*BigInt(n),b=BigInt(d);return pmChecked(Number(up?(a+b-1n)/b:a/b))};
const pmFee=amount=>pmRate(amount,1425,1000000);
const pmPart=(n,q,total)=>q===total?n:pmRate(n,q,total,false);
function pmMaturity(at){
 const t=new Date(at+8*3600000),y=t.getUTCFullYear(),m=t.getUTCMonth(),d=t.getUTCDate();
 const maxDay=new Date(Date.UTC(y,m+7,0)).getUTCDate();
 return Date.UTC(y,m+6,Math.min(d,maxDay),t.getUTCHours(),t.getUTCMinutes(),t.getUTCSeconds(),t.getUTCMilliseconds())-8*3600000;
}
const pmGroup=k=>['financed','marginShort'].includes(k)?'credit':'sbl';
const pmOpening=a=>['finance_buy','margin_short','borrow','borrow_sell'].includes(a);
const pmTopup=a=>a==='credit_topup'||a==='sbl_topup';
const pmNonMarket=a=>pmTopup(a)||a==='borrow_return';
const pmPolicyField=a=>a==='finance_buy'?'financing':a==='margin_short'?'margin_short':a==='borrow'||a==='borrow_sell'?'borrow':null;
const pmNew=()=>({v:1,lots:[],creditExtra:0,sblExtra:0,notice:{credit:null,sbl:null}});
function pmState(raw){
 if(raw==null)return pmNew();
 const s=typeof raw==='string'?JSON.parse(raw):raw;
 if(s?.v!==1||!Array.isArray(s.lots)||!pmSafe(s.creditExtra)||!pmSafe(s.sblExtra)||!s.notice||!['credit','sbl'].every(k=>s.notice[k]===null||pmTimestamp(s.notice[k])))throw Error('invalid margin state');
 if(s.lots.length>1500)throw Error('too many margin lots');
 for(const l of s.lots){
  if(!PM_KINDS.includes(l.kind)||!PAPER_CREDIT_SYMBOLS.includes(l.symbol)||!pmSafe(l.quantity)||l.quantity<1||l.quantity>PM_POOL||
    !pmSafe(l.basis)||!pmSafe(l.interestBasis)||!pmSafe(l.interest)||!pmSafe(l.collateral)||!pmSafe(l.loan)||
    !pmTimestamp(l.openedAt)||!pmTimestamp(l.accruedThrough)||l.accruedThrough<l.openedAt||
    (l.accruedThrough-l.openedAt)%PM_DAY!==0)throw Error('invalid margin lot');
  if(l.kind==='financed'&&(l.loan>l.basis||l.interestBasis!==l.loan||l.collateral!==0)||l.kind!=='financed'&&l.loan!==0||['marginShort','borrowed'].includes(l.kind)&&l.interestBasis!==l.basis)throw Error('invalid credit balance');
 }
 for(const symbol of PAPER_CREDIT_SYMBOLS)if(s.lots.filter(l=>l.symbol===symbol).reduce((n,l)=>n+l.quantity,0)>PM_POOL)throw Error('excess credit quantity');
 for(const g of ['credit','sbl'])if(s[g+'Extra']&&!s.lots.some(l=>pmGroup(l.kind)===g))throw Error('dangling extra collateral');
 return s;
}
const pmClone=s=>JSON.parse(JSON.stringify(s));
function pmAccrue(original,now){
 if(!pmTimestamp(now))throw paperIssue('無有效模擬時間，不能計息或成交',409);
 const s=pmClone(pmState(original));
 for(const l of s.lots){
  if(l.accruedThrough>now||l.openedAt>now)throw paperIssue('持倉計息時間不一致，請聯絡券商檢視',409);
  const days=Math.floor((now-l.accruedThrough)/PM_DAY);
  if(!days)continue;
  // Per-lot whole-cent daily simple interest, based on fixed outstanding principal
  // or borrow reference notional, never compounded. Only completed verified 24h
  // intervals from stored server timestamps. A missing timestamp is not inferred.
  const perDay=pmRate(l.interestBasis,l.kind==='financed'?6:3,36500);
  l.interest=pmChecked(l.interest+pmChecked(perDay*days));l.accruedThrough+=days*PM_DAY;
 }
 return s;
}
function pmNextBusinessDays(at,n){
 if(!pmTimestamp(at))return null;
 let t=at;while(n>0){t+=PM_DAY;const d=new Date(t+8*3600000).getUTCDay();if(d!==0&&d!==6)n--}return t;
}
function pmRisk(s,quotes,now){
 let cn=s.creditExtra,cd=0,sn=s.sblExtra,sd=0,interest=0,creditInterest=0,sblInterest=0,missingCredit=false,missingSbl=false;
 const marks=[];let expired=false;
 for(const l of s.lots){
  const q=quotes[l.symbol]?.cents,market=pmSafe(q*l.quantity)&&Number.isSafeInteger(q)&&q>0?q*l.quantity:null;
  interest=pmChecked(interest+l.interest);if(pmGroup(l.kind)==='credit')creditInterest=pmChecked(creditInterest+l.interest);else sblInterest=pmChecked(sblInterest+l.interest);
  if(l.kind==='financed'){cd=pmChecked(cd+l.loan);if(market===null)missingCredit=true;else cn=pmChecked(cn+market)}
  else if(l.kind==='marginShort'){cn=pmChecked(cn+l.collateral+l.basis);if(market===null)missingCredit=true;else cd=pmChecked(cd+market)}
  else{sn=pmChecked(sn+l.collateral);if(market===null)missingSbl=true;else sd=pmChecked(sd+market)}
  const maturityAt=pmMaturity(l.openedAt),matured=now>=maturityAt;if(matured)expired=true;
  marks.push({...l,maturityAt,matured,marketCents:market,pnlCents:market===null?null:l.kind==='financed'?market-l.basis-l.interest:l.kind==='borrowed'?-l.interest:l.basis-market-l.interest});
 }
 const hasCredit=s.lots.some(l=>pmGroup(l.kind)==='credit'),hasSbl=s.lots.some(l=>pmGroup(l.kind)==='sbl');
 const ratio=(numerator,denominator,missing,has,minimum)=>({numeratorCents:missing?null:numerator,denominatorCents:missing?null:denominator,ratioPct:missing||!has||denominator===0?null:numerator/denominator*100,minimum,has,unknown:missing,below:!missing&&has&&denominator>0&&BigInt(numerator)*100n<BigInt(minimum)*BigInt(denominator)});
 const credit=ratio(cn,cd,missingCredit,hasCredit,130),sbl=ratio(sn,sd,missingSbl,hasSbl,120);
 return {credit,sbl,interestCents:interest,creditInterestCents:creditInterest,sblInterestCents:sblInterest,expired,blocked:expired||credit.unknown||sbl.unknown||credit.below||sbl.below,marks};
}
function pmNotice(s,risk,now){
 for(const group of ['credit','sbl']) {
  const r=risk[group];if(!r.has||(!r.unknown&&!r.below))s.notice[group]=null;
  else if(!r.unknown&&r.below&&s.notice[group]===null)s.notice[group]=now;
 }
 return s;
}
function pmNoticeView(s,risk,now){
 return Object.fromEntries(['credit','sbl'].map(group=>{
  const start=s.notice[group]??(risk[group].below?now:null);
  // Margin credit also provides a virtual two-weekday handling window. No
  // claim this replaces real broker-specific TWSE notification procedure.
  return [group,{...risk[group],noticeAt:start,recorded:s.notice[group]!==null,dueAt:start===null?null:pmNextBusinessDays(start,2),overdue:start!==null&&now>=pmNextBusinessDays(start,2)}];
 }));
}
// Personal eligibility is separate from product-wide enable flags.
// All limits are notional/principal in fictional exchange runestone cents.
const pmApprovalZero=()=>({status:'none',financing_cents:0,short_cents:0,borrow_cents:0,revision:0,requested_at:null,updated_at:null,reason:''});
const pmApprovalLimit=100000000; // 1,000,000 virtual points per facility; never real credit.
const pmApprovalFields=['financing_cents','short_cents','borrow_cents'];
function pmApprovalValid(r){
 if(!r)return pmApprovalZero();
 if(!['pending','approved','denied','suspended'].includes(r.status)||!pmSafe(r.revision)||r.revision<1||!pmApprovalFields.every(f=>pmSafe(r[f])&&r[f]<=pmApprovalLimit)||!Number.isSafeInteger(r.requested_at)||!Number.isSafeInteger(r.updated_at)||typeof r.reason!=='string'||r.reason.length>160||r.status!=='approved'&&pmApprovalFields.some(f=>r[f]!==0))throw Error('invalid credit approval');
 return {status:r.status,financing_cents:r.financing_cents,short_cents:r.short_cents,borrow_cents:r.borrow_cents,revision:r.revision,requested_at:r.requested_at,updated_at:r.updated_at,reason:r.reason};
}
const pmApproval=async(env,k)=>pmApprovalValid(await env.DB.prepare('SELECT * FROM paper_credit_approval WHERE account_id=?').bind(k).first());
function pmCreditUsage(s){
 return {financing_cents:s.lots.filter(l=>l.kind==='financed').reduce((n,l)=>pmChecked(n+l.loan),0),short_cents:s.lots.filter(l=>l.kind==='marginShort').reduce((n,l)=>pmChecked(n+l.basis),0),borrow_cents:s.lots.filter(l=>l.kind==='borrowed'||l.kind==='borrowShort').reduce((n,l)=>pmChecked(n+l.interestBasis),0)};
}
const pmApprovalField=a=>a==='finance_buy'?'financing_cents':a==='margin_short'?'short_cents':'borrow_cents';
function pmRequireIndividual(c,input,state){
 if(!pmOpening(input.action))return;
 const p=c.approval??pmApprovalZero(),f=pmApprovalField(input.action);
 if(p.status!=='approved'||p[f]<=0)throw paperIssue('請先免費申請個人信用戶並由券商核准此類額度',409);
 if(pmCreditUsage(state)[f]>p[f])throw paperIssue('超過個人已核准信用額度，請降低數量',409);
}
async function pmApprovalRoutes(req,env,path,now){
 if(path==='/api/paper/margin/approval/broker'){
  if(!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
  const after=new URL(req.url).searchParams.get('after')||'';if(after&&!paperValidAccount(after))throw paperIssue('游標不符');
  if(req.method==='GET'){
   const found=(await env.DB.prepare('SELECT * FROM paper_credit_approval WHERE account_id>? ORDER BY account_id LIMIT 101').bind(after).all()).results||[];
   return paperReply({items:found.slice(0,100).map(r=>({accountRef:r.account_id,...pmApprovalValid(r)})),nextAfter:found.length>100?found[99].account_id:null,limitCents:pmApprovalLimit});
  }
  if(req.method!=='POST')throw paperIssue('無此操作',405);
  let x;try{x=await readLimited(req,1800)}catch{throw paperIssue('格式錯誤')}
  if(!paperValidAccount(x?.account)||!pmSafe(x.revision)||x.revision<1||!['approved','denied','suspended'].includes(x.status)||!pmApprovalFields.every(f=>pmSafe(x[f])&&x[f]<=pmApprovalLimit)||typeof x.reason!=='string'||!x.reason.trim()||x.reason.trim().length>160||x.status!=='approved'&&pmApprovalFields.some(f=>x[f]!==0)||x.status==='approved'&&!pmApprovalFields.some(f=>x[f]>0))throw paperIssue('授信資料不符；核准至少一項額度，拒絕或停用時額度為0');
  const prev=await pmApproval(env,x.account),next=x.revision+1,reason=x.reason.trim();
  if(prev.status==='none'||prev.revision!==x.revision)throw paperIssue('申請已更新，請重新整理',409);
  const result=await env.DB.batch([
   env.DB.prepare('UPDATE paper_credit_approval SET status=?,financing_cents=?,short_cents=?,borrow_cents=?,revision=?,updated_at=?,reason=? WHERE account_id=? AND revision=?').bind(x.status,x.financing_cents,x.short_cents,x.borrow_cents,next,now,reason,x.account,x.revision),
   env.DB.prepare('INSERT OR IGNORE INTO paper_credit_approval_audit(account_id,revision,at,payload) SELECT ?,?,?,? FROM paper_credit_approval WHERE account_id=? AND revision=? AND updated_at=?').bind(x.account,next,now,JSON.stringify({status:x.status,financing_cents:x.financing_cents,short_cents:x.short_cents,borrow_cents:x.borrow_cents,reason}),x.account,next,now)
  ]);
  if(result[0]?.meta?.changes!==1)throw paperIssue('授信已更新，請重新讀取',409);
  return paperReply({ok:true,approval:await pmApproval(env,x.account)});
 }
 if(path==='/api/paper/margin/approval'&&req.method==='POST'){
  const k=await paperAuth(req,env,now),c=await pmContext(env,k);if(!c)throw paperIssue('請先開立免費模擬帳戶',409);
  let x;try{x=await readLimited(req,300)}catch{throw paperIssue('格式錯誤')}
  if(!pmSafe(x.revision)||x.confirmed!==true)throw paperIssue('請確認免費申請');
  const p=c.approval;if(p.revision!==x.revision||['pending','approved'].includes(p.status))throw paperIssue('已有申請／授信紀錄，請先向券商查詢',409);
  const next=p.revision+1,changes=await env.DB.batch([
   env.DB.prepare("INSERT INTO paper_credit_approval(account_id,status,financing_cents,short_cents,borrow_cents,revision,requested_at,updated_at,reason) SELECT ?,'pending',0,0,0,?,?,?,'' WHERE ?=0 OR EXISTS(SELECT 1 FROM paper_credit_approval WHERE account_id=? AND revision=? AND status IN ('denied','suspended')) ON CONFLICT(account_id) DO UPDATE SET status='pending',financing_cents=0,short_cents=0,borrow_cents=0,revision=excluded.revision,requested_at=excluded.requested_at,updated_at=excluded.updated_at,reason='' WHERE paper_credit_approval.revision=? AND paper_credit_approval.status IN ('denied','suspended')").bind(k,next,now,now,p.revision,k,p.revision,p.revision),
   env.DB.prepare('INSERT OR IGNORE INTO paper_credit_approval_audit(account_id,revision,at,payload) SELECT ?,?,?,? FROM paper_credit_approval WHERE account_id=? AND revision=? AND updated_at=?').bind(k,next,now,JSON.stringify({status:'pending'}),k,next,now)
  ]);
  if(changes[0]?.meta?.changes!==1)throw paperIssue('已提出申請，請重新整理',409);
  return paperReply({ok:true,approval:await pmApproval(env,k)});
 }
 return null;
}

async function pmContext(env,k){
 const row=await env.DB.prepare('SELECT a.*,m.state_json AS margin_json FROM paper_accounts a LEFT JOIN paper_margin_state m ON m.account_id=a.account_id WHERE a.account_id=?').bind(k).first();
 if(!row)return null;
 if(!paperSafe(row.balance_cents)||!paperSafe(row.revision)||!Number.isSafeInteger(row.realized_cents))throw Error('invalid paper account');
 return {...row,positions:paperPositionMap(row.positions_json),margin:pmState(row.margin_json),approval:await pmApproval(env,k)};
}
async function pmPolicies(env){
 const r=await env.DB.prepare('SELECT symbol,financing,margin_short,borrow,revision,updated_at FROM paper_margin_policy ORDER BY symbol').all(),p={};
 for(const x of r.results||[]){
  if(!PAPER_CREDIT_SYMBOLS.includes(x.symbol)||!['financing','margin_short','borrow'].every(f=>x[f]===0||x[f]===1)||!paperSafe(x.revision))throw Error('invalid margin policy');p[x.symbol]=x;
 }
 for(const symbol of PAPER_CREDIT_SYMBOLS)if(!p[symbol])p[symbol]={symbol,financing:0,margin_short:0,borrow:0,revision:0,updated_at:0};
 return p;
}
async function pmQuotes(env,s,now,symbol){
 const snapshot={},symbols=new Set(s.lots.map(x=>x.symbol));
 if(symbol)symbols.add(symbol);
 return Object.fromEntries(await Promise.all([...symbols].map(async k=>{
  try{return [k,await paperQuote(env,k,now,snapshot)]}catch{return [k,null]}
 })));
}
function pmRequireOpening(s,risk){
 if(risk.blocked)throw paperIssue('信用維持率不足、參考到期未結清或行情無有效估值，暫停所有增加風險的委託；可補繳或以有效行情減倉',409);
}
// Hook for the existing simple paper buy/reverse path. No holdings means no quote
// dependency; a credit position under maintenance/stale valuation blocks new buys too.
async function paperMarginBlocksRisk(env,k,now){
 const c=await pmContext(env,k);if(!c||c.margin.lots.length===0)return false;
 const s=pmAccrue(c.margin,now),q=await pmQuotes(env,s,now,null);return pmRisk(s,q,now).blocked;
}
async function paperMarginGuard(env,k,now){
 if(await paperMarginBlocksRisk(env,k,now))throw paperIssue('信用維持率不足、參考到期未結清或行情無有效估值，暫停所有增加風險的委託',409);
}
async function pmDaytradeGuard(env,k,input,now){
 if(pmOpening(input.action)&&await orderbookHasOpen(env,k))throw paperIssue("請先撤銷現股掛單，再新增信用部位",409);
 if(pmOpening(input.action)&&typeof daytradeHasOverdue==='function'&&await daytradeHasOverdue(env,k,now))throw paperIssue('賣先買後當沖未於截止前沖銷，須先處理未了結義務，不能增加信用風險',409);
}
function pmInput(x){
 if(x?.symbol==='NAGIL')x={...x,symbol:'NAGI2'};
 if(!PM_ACTIONS.includes(x?.action)||!PAPER_CREDIT_SYMBOLS.includes(x.symbol)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>PM_POOL)throw paperIssue('請輸入正確信用交易類型、商品及整數數量（補繳為整數符文石）');
 return {action:x.action,symbol:x.symbol,quantity:x.quantity};
}
function pmTake(s,kind,symbol,quantity){
 const available=s.lots.filter(l=>l.kind===kind&&l.symbol===symbol).reduce((n,l)=>n+l.quantity,0);
 if(available<quantity)throw paperIssue('可用信用持倉或借券不足，不能超賣、超還或超額回補',409);
 let remaining=quantity;const selected=[],next=[];
 for(const l of s.lots){
  if(!remaining||l.kind!==kind||l.symbol!==symbol){next.push(l);continue}
  const qty=Math.min(remaining,l.quantity),chunk={...l,quantity:qty},rest={...l,quantity:l.quantity-qty};
  for(const f of ['basis','interestBasis','interest','collateral','loan']){
   chunk[f]=pmPart(l[f],qty,l.quantity);rest[f]=l[f]-chunk[f];
  }
  selected.push(chunk);remaining-=qty;if(rest.quantity)next.push(rest);
 }
 s.lots=next;return selected;
}
function pmPlan(c,input,quotes,policy,now){
 const s=pmAccrue(c.margin,now),before=pmRisk(s,quotes,now);pmNotice(s,before,now);
 const {action,symbol,quantity}=input,q=quotes[symbol],top=pmTopup(action),noTrade=pmNonMarket(action),isOpening=pmOpening(action);
 if(isOpening){const f=pmPolicyField(action);if(!policy?.[f])throw paperIssue('券商尚未核准此商品的信用交易類型',409);pmRequireOpening(s,before)}
 if(!noTrade&&!q)throw paperIssue('目前沒有可成交的有效行情',409);
 let balance=c.balance_cents,realized=0,fee=0,interest=0,principal=0,collateral=0,amount=top?pmChecked(quantity*100):noTrade?0:pmChecked(quantity*q.cents);
 const send=n=>{if(!pmSafe(n))throw Error('invalid debit');if(balance<n)throw paperIssue('可用交易所符文石不足，不能產生負餘額；請減少數量或聯絡券商檢視',409);balance-=n};
 // A closing debit may be offset by collateral released below. Only the final net
 // balance can be committed. Opening debits still go through send() immediately.
 const receive=n=>{
  if(!Number.isSafeInteger(n)||!Number.isSafeInteger(balance+n))throw Error('invalid credit');
  balance+=n;
 };
 const lot=(kind,basis,interestBasis,loan=0,margin=0,openedAt=now,accruedThrough=now,int=0,qty=quantity)=>({kind,symbol,quantity:qty,basis,interestBasis,loan,collateral:margin,openedAt,accruedThrough,interest:int});
 const sum=(a,k)=>a.reduce((n,l)=>pmChecked(n+l[k]),0);
 if(isOpening&&action!=='borrow_sell'){
  const total=s.lots.filter(l=>l.symbol===symbol).reduce((n,l)=>n+l.quantity,0);
  if(total+quantity>PM_POOL)throw paperIssue('單帳戶商品模擬信用數量超過上限',409);
 }
 if(action==='finance_buy'){
  // TWSE-inspired maximum loan 60%; customer pays at least 40%.
  principal=pmRate(amount,60,100,false);fee=pmFee(amount);send(pmChecked(amount-principal+fee));realized=-fee;
  s.lots.push(lot('financed',amount,principal,principal));
 }else if(action==='finance_sell'){
  const a=pmTake(s,'financed',symbol,quantity);principal=sum(a,'loan');interest=sum(a,'interest');fee=pmFee(amount);
  receive(amount-principal-interest-fee);realized=amount-sum(a,'basis')-interest-fee;
 }else if(action==='margin_short'){
  // Broker synthetic borrow and sale occur together. Sale proceeds are locked,
  // and customer posts >=90% of sales proceeds as margin; no spendable proceeds.
  collateral=pmRate(amount,90,100);fee=pmFee(amount);send(pmChecked(collateral+fee));realized=-fee;
  s.lots.push(lot('marginShort',amount,amount,0,collateral));
 }else if(action==='margin_cover'){
  const a=pmTake(s,'marginShort',symbol,quantity);collateral=sum(a,'collateral');interest=sum(a,'interest');fee=pmFee(amount);
  receive(collateral+sum(a,'basis')-amount-interest-fee);realized=sum(a,'basis')-amount-interest-fee;
 }else if(action==='borrow'){
  // Independent securities lending: reserve >=140% of borrowed mark as cash
  // collateral; borrowed shares are NOT owned or usable as a cash holding.
  collateral=pmRate(amount,140,100);send(collateral);
  s.lots.push(lot('borrowed',amount,amount,0,collateral));
 }else if(action==='borrow_sell'){
  const a=pmTake(s,'borrowed',symbol,quantity);let got=0;
  for(const l of a){
   const sale=pmChecked(l.quantity*q.cents),needed=pmRate(sale,140,100),extra=Math.max(0,needed-l.collateral);got=pmChecked(got+extra);
   s.lots.push(lot('borrowShort',sale,l.interestBasis,0,pmChecked(l.collateral+extra),l.openedAt,l.accruedThrough,l.interest,l.quantity));
  }
  fee=pmFee(amount);send(pmChecked(got+fee));collateral=got;realized=-fee;
 }else if(action==='borrow_return'){
  const a=pmTake(s,'borrowed',symbol,quantity);collateral=sum(a,'collateral');interest=sum(a,'interest');receive(collateral-interest);realized=-interest;
 }else if(action==='borrow_cover'){
  const a=pmTake(s,'borrowShort',symbol,quantity);collateral=sum(a,'collateral');interest=sum(a,'interest');fee=pmFee(amount);
  receive(collateral+sum(a,'basis')-amount-interest-fee);realized=sum(a,'basis')-amount-interest-fee;
 }else if(top){
  const group=action==='credit_topup'?'credit':'sbl';if(!s.lots.some(l=>pmGroup(l.kind)===group))throw paperIssue('此類信用交易尚無部位，不需補繳',409);
  send(amount);s[group+'Extra']=pmChecked(s[group+'Extra']+amount);collateral=amount;
 }
 // Extra collateral remains locked until the matching entire portfolio is flat.
 for(const g of ['credit','sbl'])if(!s.lots.some(l=>pmGroup(l.kind)===g)&&s[g+'Extra']){receive(s[g+'Extra']);s[g+'Extra']=0;s.notice[g]=null}
 if(balance<0)throw paperIssue('可用交易所符文石不足，不能產生負餘額；請減少數量或聯絡券商檢視',409);
 if(s.lots.length>1500)throw paperIssue('模擬信用批次過多，請先減倉',409);
 const after=pmRisk(s,quotes,now);pmNotice(s,after,now);
 // Fresh new financing, short or borrow sell/borrow may not itself lower the
 // whole-account or SBL ratio below maintenance.
 if(isOpening)pmRequireIndividual(c,input,s);
 if(isOpening&&after.blocked)throw paperIssue('委託後的維持率不合格，請調整數量或補繳',409);
 if(!pmSafe(balance)||!Number.isSafeInteger(realized)||Math.abs(realized)>PM_LIMIT)throw paperIssue('模擬金額超出範圍',409);
 const summary={amountCents:amount,balanceCents:balance,cashChangeCents:balance-c.balance_cents,realizedDeltaCents:realized,feeCents:fee,interestCents:interest,principalCents:principal,collateralCents:collateral};
 return {state:s,summary,risk:pmNoticeView(s,after,now)};
}
const pmHash=async x=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(x)))));
const pmConfirm=(k,x)=>JSON.stringify({k,action:x.action,symbol:x.symbol,quantity:x.quantity,priceCents:x.priceCents??null,quoteAt:x.quoteAt??null,revision:x.revision,policyRevision:x.policyRevision,approvalRevision:x.approvalRevision,planHash:x.planHash,expiresAt:x.expiresAt});
function pmAssets(s,risk){
 let equity=s.creditExtra+s.sblExtra,unrealized=0;
 for(const l of risk.marks){
  if(l.marketCents===null)return {marginEquityCents:null,marginUnrealizedCents:null};
  equity+=l.kind==='financed'?l.marketCents-l.loan-l.interest:l.kind==='borrowed'?l.collateral-l.interest:l.collateral+l.basis-l.marketCents-l.interest;
  unrealized+=l.pnlCents;
 }
 if(!Number.isSafeInteger(equity)||!Number.isSafeInteger(unrealized)||Math.abs(equity)>PM_LIMIT||Math.abs(unrealized)>PM_LIMIT)throw Error('invalid margin assets');
 return {marginEquityCents:equity,marginUnrealizedCents:unrealized};
}
async function paperMarginAssets(env,k,expectedRevision,quotes,now){
 const c=await pmContext(env,k);if(!c||c.revision!==expectedRevision)return {marginEquityCents:null,marginUnrealizedCents:null};
 if(!c.margin.lots.length)return {marginEquityCents:0,marginUnrealizedCents:0};
 const s=pmAccrue(c.margin,now),risk=pmRisk(s,Object.fromEntries(quotes.map(q=>[q.symbol,q])),now);return pmAssets(s,risk);
}
async function pmView(env,c,k,now){
 const policies=await pmPolicies(env);
 if(!c)return {activated:false,unit:PM_RULES.unit,rules:PM_RULES,policy:policies};
 const s=c.margin.lots.length?pmAccrue(c.margin,now):pmClone(c.margin),quotes=await pmQuotes(env,s,now,null),risk=pmRisk(s,quotes,now);
 const result=await env.DB.prepare('SELECT order_id,action,symbol,quantity,price_cents,quote_at,executed_at,revision,payload FROM paper_margin_orders WHERE account_id=? ORDER BY revision DESC LIMIT 50').bind(k).all();
 return {activated:true,...pmAssets(s,risk),unit:PM_RULES.unit,rules:PM_RULES,policy:policies,accountCode:k.slice(-12),approval:c.approval,approvalUsage:pmCreditUsage(s),revision:c.revision,balanceCents:c.balance_cents,realizedCents:c.realized_cents,creditExtraCents:s.creditExtra,sblExtraCents:s.sblExtra,risk:{...pmNoticeView(s,risk,now),blocked:risk.blocked,expired:risk.expired,interestCents:risk.interestCents},lots:risk.marks,orders:(result.results||[]).map(o=>({...o,detail:JSON.parse(o.payload),payload:undefined}))};
}
async function paperMarginRoutes(req,env,path){
 if(!path.startsWith('/api/paper/margin/'))return null;
 try{
  const now=paperTime(),origin=new URL(req.url).origin;
  if(req.method==='POST'&&req.headers.get('origin')!==origin)throw paperIssue('拒絕跨站操作',403);
  // Read-only, last-recorded simulated risk queue. No raw Twitch IDs, no
  // balance/position mutation, and no claim that this is a fresh market mark.
  const approvalRoute=await pmApprovalRoutes(req,env,path,now);if(approvalRoute)return approvalRoute;
  if(path==='/api/paper/margin/risk-queue'){
   if(!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
   if(req.method!=='GET')throw paperIssue('風險名單僅供查閱',405);
   const cursor=new URL(req.url).searchParams.get('after')||'';if(cursor&&!paperValidAccount(cursor))throw paperIssue('風險名單游標不符');
   const data=(await env.DB.prepare('SELECT account_id,state_json,last_revision,updated_at FROM paper_margin_state WHERE account_id>? ORDER BY account_id LIMIT 101').bind(cursor).all()).results||[];
   const page=data.slice(0,100),items=[];
   for(const row of page){
    try{
     const s=pmState(row.state_json),notices=['credit','sbl'].filter(g=>s.notice[g]!==null).map(g=>({group:g,noticeAt:s.notice[g],dueAt:pmNextBusinessDays(s.notice[g],2),overdue:now>=pmNextBusinessDays(s.notice[g],2)})),
       matured=s.lots.filter(l=>now>=pmMaturity(l.openedAt)).map(l=>({symbol:l.symbol,kind:l.kind,quantity:l.quantity,maturityAt:pmMaturity(l.openedAt)}));
     if(notices.length||matured.length)items.push({accountRef:row.account_id,revision:row.last_revision,updatedAt:row.updated_at,notices,matured,status:'review'});
    }catch{items.push({accountRef:row.account_id,revision:row.last_revision,updatedAt:row.updated_at,status:'state-review',notices:[],matured:[]})}
   }
   return paperReply({items,nextAfter:data.length>100?page.at(-1).account_id:null,asOf:now,note:'僅最近已記錄的模擬追繳／到期待檢視，不表示即時估值；未查閱的行情不得推定強制平倉。帳戶代碼為不含 Twitch 身分的虛擬帳戶雜湊。'});
  }
  // Owner/broker-only policy route; no viewer privilege elevation, no real key emitted.
  if(path==='/api/paper/margin/policy'){
   if(!await keyMatches(req,env))throw paperIssue('需要券商管理授權',401);
   if(req.method==='GET')return paperReply({policy:await pmPolicies(env)});
   if(req.method!=='POST')throw paperIssue('無此操作',405);
   let x;try{x=await readLimited(req,1800)}catch{throw paperIssue('格式錯誤')}
   if(!PAPER_CREDIT_SYMBOLS.includes(x?.symbol)||!paperSafe(x.revision)||!['financing','margin_short','borrow'].every(f=>typeof x[f]==='boolean'))throw paperIssue('資格設定格式有誤');
   const next=x.revision+1,at=now,detail=JSON.stringify({financing:x.financing,margin_short:x.margin_short,borrow:x.borrow});
   const r=await env.DB.batch([
    env.DB.prepare('INSERT INTO paper_margin_policy(symbol,financing,margin_short,borrow,revision,updated_at) SELECT ?,0,0,0,0,0 WHERE ?=0 ON CONFLICT(symbol) DO NOTHING').bind(x.symbol,x.revision),
    env.DB.prepare('UPDATE paper_margin_policy SET financing=?,margin_short=?,borrow=?,revision=?,updated_at=? WHERE symbol=? AND revision=?').bind(+x.financing,+x.margin_short,+x.borrow,next,at,x.symbol,x.revision),
    env.DB.prepare('INSERT OR IGNORE INTO paper_margin_policy_audit(symbol,revision,at,payload) SELECT ?,?,?,? FROM paper_margin_policy WHERE symbol=? AND revision=? AND updated_at=?').bind(x.symbol,next,at,detail,x.symbol,next,at)
   ]);
   if(r[1]?.meta?.changes!==1)throw paperIssue('資格設定已更新，請重新讀取',409);
   return paperReply({ok:true,policy:await pmPolicies(env)});
  }
  const k=await paperAuth(req,env,now),c=await pmContext(env,k);
  if(path==='/api/paper/margin/account'&&req.method==='GET')return paperReply(await pmView(env,c,k,now));
  if(path==='/api/paper/margin/risk-check'&&req.method==='POST'){
   if(!c||!c.margin.lots.length)return paperReply(await pmView(env,c,k,now));
   const s=pmAccrue(c.margin,now),q=await pmQuotes(env,s,now,null),risk=pmRisk(s,q,now),previous=JSON.stringify(s.notice);pmNotice(s,risk,now);
   if(previous===JSON.stringify(s.notice))return paperReply(await pmView(env,c,k,now));
   const revision=c.revision+1,marker='margin-risk:'+crypto.randomUUID(),detail=JSON.stringify({before:JSON.parse(previous),after:s.notice,risk:pmNoticeView(s,risk,now)});
   const updates=await env.DB.batch([
    env.DB.prepare('UPDATE paper_accounts SET revision=?,last_order_id=? WHERE account_id=? AND revision=? AND balance_cents=?').bind(revision,marker,k,c.revision,c.balance_cents),
    env.DB.prepare('INSERT INTO paper_margin_state(account_id,state_json,last_revision,updated_at) SELECT ?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? ON CONFLICT(account_id) DO UPDATE SET state_json=excluded.state_json,last_revision=excluded.last_revision,updated_at=excluded.updated_at').bind(k,JSON.stringify(s),revision,now,k,revision,marker),
    env.DB.prepare('INSERT INTO paper_margin_risk_audit(account_id,revision,at,marker,payload) SELECT ?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=?').bind(k,revision,now,marker,detail,k,revision,marker)
   ]);
   if(updates[0]?.meta?.changes!==1)throw paperIssue('帳戶已更新，請重新檢查維持率',409);
   return paperReply(await pmView(env,await pmContext(env,k),k,paperTime()));
  }
  if(req.method!=='POST'||!['/api/paper/margin/preview','/api/paper/margin/order'].includes(path))throw paperIssue('無此操作',404);
  if(!c)throw paperIssue('請先開立免費模擬帳戶',409);
  let x;try{x=await readLimited(req,2400)}catch{throw paperIssue('信用訂單格式有誤')}
  const input=pmInput(x),policy=(await pmPolicies(env))[input.symbol];
  if(path==='/api/paper/margin/preview'){
   await pmDaytradeGuard(env,k,input,now);const s=pmAccrue(c.margin,now),quotes=await pmQuotes(env,s,now,pmNonMarket(input.action)?null:input.symbol),q=quotes[input.symbol]||null;
   const plan=pmPlan(c,input,quotes,policy,now),preview={...input,priceCents:pmNonMarket(input.action)?null:q.cents,quoteAt:pmNonMarket(input.action)?null:q.quoteAt,revision:c.revision,policyRevision:policy.revision,approvalRevision:c.approval.revision,planHash:await pmHash(plan.summary),expiresAt:Math.min(now+30000,pmNonMarket(input.action)?Infinity:paperQuoteExpiry(env,q)),...plan.summary,risk:plan.risk};
   return paperReply({...preview,confirmToken:paperB64(await paperSign(env,'margin-confirm',pmConfirm(k,preview)))});
  }
  if(typeof x.orderId!=='string'||!(/^[a-f0-9-]{36}$/).test(x.orderId)||!paperSafe(x.revision)||!paperSafe(x.policyRevision)||!paperSafe(x.approvalRevision)||!(/^[a-f0-9]{64}$/).test(x.planHash||''))throw paperIssue('信用訂單確認格式有誤');
  const confirmationHash=await pmHash(pmConfirm(k,{...x,...input}));
  let prior=await env.DB.prepare('SELECT * FROM paper_margin_orders WHERE account_id=? AND order_id=?').bind(k,x.orderId).first();
  if(prior){if(prior.confirmation_hash!==confirmationHash)throw paperIssue('信用訂單識別碼已使用，請重新報價',409);return paperReply({ok:true,replayed:true,order:{...prior,detail:JSON.parse(prior.payload),payload:undefined},account:await pmView(env,c,k,now)})}
  if(!Number.isSafeInteger(x.expiresAt)||x.expiresAt<=now||x.expiresAt>now+30000||typeof x.confirmToken!=='string'||x.confirmToken!==paperB64(await paperSign(env,'margin-confirm',pmConfirm(k,{...x,...input}))))throw paperIssue('信用確認已過期或不符，請重新報價',409);
  if(c.revision!==x.revision||policy.revision!==x.policyRevision||c.approval.revision!==x.approvalRevision)throw paperIssue('帳戶或資格設定已更新，請重新報價',409);
  await pmDaytradeGuard(env,k,input,now);const s=pmAccrue(c.margin,now),quotes=await pmQuotes(env,s,now,pmNonMarket(input.action)?null:input.symbol),q=quotes[input.symbol]||null;
  if(pmNonMarket(input.action)?x.quoteAt!==null||x.priceCents!==null:(!q||q.cents!==x.priceCents||q.quoteAt!==x.quoteAt))throw paperIssue('行情已更新，請重新報價',409);
  const plan=pmPlan(c,input,quotes,policy,now);if(await pmHash(plan.summary)!==x.planHash)throw paperIssue('利息或試算已更新，請重新報價',409);
  const after=c.revision+1,realized=c.realized_cents+plan.summary.realizedDeltaCents,marker='margin:'+x.orderId,detail=JSON.stringify({...plan.summary,action:input.action,symbol:input.symbol,quantity:input.quantity,unit:PM_RULES.unit,risk:plan.risk});
  if(!paperSafe(after)||!Number.isSafeInteger(realized)||Math.abs(realized)>PM_LIMIT)throw paperIssue('信用帳戶超出安全範圍',409);
  // Same paper account cash/revision CAS as basic trade and broker grants.
  // Namespaced last_order_id prevents a different workflow with the same raw UUID
  // from satisfying our conditional side-effect statements.
  const result=await env.DB.batch([
   env.DB.prepare('UPDATE paper_accounts SET revision=?,balance_cents=?,realized_cents=?,last_order_id=? WHERE account_id=? AND revision=? AND balance_cents=? AND COALESCE((SELECT revision FROM paper_margin_policy WHERE symbol=?),0)=? AND COALESCE((SELECT revision FROM paper_credit_approval WHERE account_id=?),0)=? AND NOT EXISTS (SELECT 1 FROM paper_margin_orders WHERE account_id=? AND order_id=?)').bind(after,plan.summary.balanceCents,realized,marker,k,c.revision,c.balance_cents,input.symbol,policy.revision,k,c.approval.revision,k,x.orderId),
   env.DB.prepare('INSERT INTO paper_margin_state(account_id,state_json,last_revision,updated_at) SELECT ?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? AND NOT EXISTS (SELECT 1 FROM paper_margin_orders WHERE account_id=? AND order_id=?) ON CONFLICT(account_id) DO UPDATE SET state_json=excluded.state_json,last_revision=excluded.last_revision,updated_at=excluded.updated_at').bind(k,JSON.stringify(plan.state),after,now,k,after,marker,k,x.orderId),
   env.DB.prepare('INSERT INTO paper_margin_orders(account_id,order_id,action,symbol,quantity,price_cents,quote_at,executed_at,revision,confirmation_hash,payload) SELECT ?,?,?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? ON CONFLICT(account_id,order_id) DO NOTHING').bind(k,x.orderId,input.action,input.symbol,input.quantity,x.priceCents??null,x.quoteAt??null,now,after,confirmationHash,detail,k,after,marker)
  ]);
  prior=await env.DB.prepare('SELECT * FROM paper_margin_orders WHERE account_id=? AND order_id=?').bind(k,x.orderId).first();
  if(!prior||prior.confirmation_hash!==confirmationHash)throw paperIssue('帳戶、資格或行情已更新，請重新報價',409);
  return paperReply({ok:true,replayed:result[0]?.meta?.changes!==1,order:{...prior,detail:JSON.parse(prior.payload),payload:undefined},account:await pmView(env,await pmContext(env,k),k,paperTime())});
 }catch(e){return paperReply({error:e.paperStatus?e.message:'模擬信用服務暫不可用；未能確認委託結果時，請先重新查詢',},e.paperStatus||503)}
}

// Cash simulation sell-first, separate from margin and borrow. No actual money or reward credit.
const DAYTRADE_LIMIT=10000000; // per-symbol open notional max 100,000 simulation runestones
const DAYTRADE_QTY_LIMIT=100000;
const dtId=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
async function dtPolicy(env){const r=await env.DB.prepare('SELECT symbol,enabled,revision,updated_at FROM paper_daytrade_policy ORDER BY symbol').all();const found=new Map((r.results||[]).map(x=>[x.symbol,x]));return PAPER_CREDIT_SYMBOLS.map(symbol=>{const x=found.get(symbol);return x?{...x,enabled:!!x.enabled}:{symbol,enabled:false,revision:0,updated_at:0}})}
async function dtPositions(env,k){const r=await env.DB.prepare('SELECT symbol,day,quantity,collateral_cents,proceeds_cents FROM paper_daytrade_positions WHERE account_id=? AND quantity>0').bind(k).all();return r.results||[]}
async function daytradeHasOverdue(env,k,now){return !!await env.DB.prepare('SELECT 1 AS overdue FROM paper_daytrade_positions WHERE account_id=? AND quantity>0 AND day<? LIMIT 1').bind(k,paperDay(now)).first()}
async function daytradeAccountSummary(env,k,quotes,now){
 const positions=await dtPositions(env,k);
 const marks=positions.map(p=>{const q=quotes.find(x=>x.symbol===p.symbol)||{},liability=q.cents==null||!paperSafe(p.quantity*q.cents)?null:p.quantity*q.cents;return {...p,priceCents:q.cents??null,quoteAt:q.quoteAt??null,liabilityCents:liability,netCents:liability===null?null:p.collateral_cents+p.proceeds_cents-liability,unrealizedCents:liability===null?null:p.proceeds_cents-liability,overdue:p.day<paperDay(now)}});
 return {positions:marks,netCents:marks.every(x=>x.netCents!==null)?marks.reduce((sum,p)=>sum+p.netCents,0):null,unrealizedCents:marks.every(x=>x.unrealizedCents!==null)?marks.reduce((sum,p)=>sum+p.unrealizedCents,0):null,overdue:marks.some(x=>x.overdue)};
}
async function dtState(env,k,now){
 const account=await paperAccount(env,k);if(!account)throw paperIssue('請先開立免費模擬帳戶',404);
 const policies=await dtPolicy(env),snapshot={},quotes=await Promise.all(PAPER_CREDIT_SYMBOLS.map(async symbol=>{try{return await paperQuote(env,symbol,now,snapshot)}catch{return {symbol,cents:null,quoteAt:null}}}));
 const summary=await daytradeAccountSummary(env,k,quotes,now);
 const r=await env.DB.prepare('SELECT order_id,symbol,side,quantity,price_cents,quote_at,executed_at,opened_day,realized_cents,intraday_qty,revision FROM paper_daytrade_orders WHERE account_id=? ORDER BY revision DESC LIMIT 100').bind(k).all();
 const intraday=await env.DB.prepare('SELECT COALESCE(SUM(intraday_qty),0) AS quantity,COALESCE(SUM(CASE WHEN intraday_qty>0 THEN realized_cents ELSE 0 END),0) AS realized_cents FROM paper_daytrade_orders WHERE account_id=? AND opened_day=?').bind(k,paperDay(now)).first();
 return {policies,approved:(await pmApproval(env,k)).status==='approved',...summary,quotes,orders:r.results||[],balanceCents:account.balance_cents,revision:account.revision,intraday};
}
function dtInput(x){if(!PAPER_CREDIT_SYMBOLS.includes(x?.symbol)||!['sell_first','cover'].includes(x.side)||!Number.isSafeInteger(x.quantity)||x.quantity<=0||x.quantity>DAYTRADE_QTY_LIMIT)throw paperIssue('請輸入有效整數股數');return {symbol:x.symbol,side:x.side,quantity:x.quantity}}
const dtConfirm=(k,x)=>JSON.stringify({k,symbol:x.symbol,side:x.side,quantity:x.quantity,priceCents:x.priceCents,quoteAt:x.quoteAt,revision:x.revision,policyRevision:x.policyRevision,approvalRevision:x.side==='sell_first'?x.approvalRevision:null,openedDay:x.openedDay,expiresAt:x.expiresAt});
async function dtPlan(env,k,a,x,q,now){
 const day=paperDay(now),p=(await dtPositions(env,k)).find(v=>v.symbol===x.symbol)||{symbol:x.symbol,day,quantity:0,collateral_cents:0,proceeds_cents:0},pol=(await dtPolicy(env)).find(v=>v.symbol===x.symbol),amount=q.cents*x.quantity;
 if(!paperSafe(amount))throw paperIssue('數量超出範圍');
 if(x.side==='sell_first'){
  if(await orderbookHasOpen(env,k))throw paperIssue('請先撤銷現股掛單，再新增當沖部位',409);
  if(!pol?.enabled)throw paperIssue('券商尚未開放該商品先賣後買',409);
  const approval=await pmApproval(env,k);
  if(approval.status!=='approved')throw paperIssue('須先由券商核准個人信用戶，才能新增先賣後買部位',409);
  if(await daytradeHasOverdue(env,k,now))throw paperIssue('有逾期未沖銷部位，先處理原部位',409);
  if(typeof paperMarginBlocksRisk==='function'&&await paperMarginBlocksRisk(env,k,now))throw paperIssue('信用部位待處理，不能新增風險',409);
  if(p.quantity+x.quantity>DAYTRADE_QTY_LIMIT||p.proceeds_cents+amount>DAYTRADE_LIMIT||amount>a.balance_cents)throw paperIssue('超過當沖額度或 100% 自有擔保額不足',409);
  return {policyRevision:pol.revision,approvalRevision:approval.revision,openedDay:day,balanceCents:a.balance_cents-amount,position:{symbol:x.symbol,day,quantity:p.quantity+x.quantity,collateral_cents:p.collateral_cents+amount,proceeds_cents:p.proceeds_cents+amount},amountCents:amount,realizedCents:0,intradayQty:0};
 }
 if(p.quantity<x.quantity)throw paperIssue('先賣後買部位不足',409);
 const proportional=v=>x.quantity===p.quantity?v:Number(BigInt(v)*BigInt(x.quantity)/BigInt(p.quantity));
 const collateral=proportional(p.collateral_cents),proceeds=proportional(p.proceeds_cents),balance=a.balance_cents+collateral+proceeds-amount;
 if(!paperSafe(balance))throw paperIssue('回補所需額度不足：仍保留未沖銷責任，請聯絡券商',409);
 return {policyRevision:pol?.revision??0,openedDay:p.day,balanceCents:balance,position:{symbol:x.symbol,day:p.day,quantity:p.quantity-x.quantity,collateral_cents:p.collateral_cents-collateral,proceeds_cents:p.proceeds_cents-proceeds},amountCents:amount,realizedCents:proceeds-amount,intradayQty:p.day===day?x.quantity:0};
}
async function dtReceipt(env,k,id){return env.DB.prepare('SELECT * FROM paper_daytrade_orders WHERE account_id=? AND order_id=?').bind(k,id).first()}
const dtMatch=(r,x)=>r.symbol===x.symbol&&r.side===x.side&&r.quantity===x.quantity&&r.price_cents===x.priceCents&&r.quote_at===x.quoteAt&&r.revision===x.revision+1&&r.opened_day===x.openedDay;
async function daytradeRoutes(req,env,path){
 if(!path.startsWith('/api/paper/daytrade'))return null;
 try{
 const now=Date.now();
 if(path.startsWith('/api/paper/daytrade/broker')){
  if(!await keyMatches(req,env))throw paperIssue('unauthorized',401);
  if(path==='/api/paper/daytrade/broker'&&req.method==='GET'){
   const r=await env.DB.prepare('SELECT account_id,symbol,day,quantity,collateral_cents,proceeds_cents FROM paper_daytrade_positions WHERE quantity>0 ORDER BY day,account_id LIMIT 500').all();
   return paperReply({policies:await dtPolicy(env),positions:r.results||[],today:paperDay(now)});
  }
  if(path==='/api/paper/daytrade/broker/policy'&&req.method==='POST'){
   if(req.headers.get('origin')!==new URL(req.url).origin)throw paperIssue('拒絕跨站操作',403);
   let x;try{x=await readLimited(req,500)}catch{throw paperIssue('invalid payload')}
   if(!PAPER_CREDIT_SYMBOLS.includes(x?.symbol)||typeof x.enabled!=='boolean'||!paperSafe(x.revision))throw paperIssue('invalid policy');
   await env.DB.prepare('INSERT OR IGNORE INTO paper_daytrade_policy(symbol) VALUES(?)').bind(x.symbol).run();
   const r=await env.DB.prepare('UPDATE paper_daytrade_policy SET enabled=?,revision=revision+1,updated_at=? WHERE symbol=? AND revision=?').bind(x.enabled?1:0,now,x.symbol,x.revision).run();
   if(r.meta?.changes!==1)throw paperIssue('policy changed',409);
   return paperReply({policies:await dtPolicy(env)});
  }
  throw paperIssue('not found',404);
 }
 if(req.method==='POST'&&req.headers.get('origin')!==new URL(req.url).origin)throw paperIssue('拒絕跨站操作',403);
 const k=await paperAuth(req,env,now);
 if(path==='/api/paper/daytrade/account'&&req.method==='GET')return paperReply(await dtState(env,k,now));
 if(req.method!=='POST'||!['/api/paper/daytrade/preview','/api/paper/daytrade/order'].includes(path))throw paperIssue('無此操作',404);
 let x;try{x=await readLimited(req,1300)}catch{throw paperIssue('訂單格式有誤')}
 const input=dtInput(x),a=await paperAccount(env,k);if(!a)throw paperIssue('請先開立免費模擬帳戶',404);
 if(path.endsWith('/preview')){
  const q=await paperQuote(env,x.symbol,now),p=await dtPlan(env,k,a,input,q,now);
  const preview={...input,priceCents:q.cents,quoteAt:q.quoteAt,revision:a.revision,...p,expiresAt:Math.min(now+30000,paperQuoteExpiry(env,q),Date.parse(paperDay(now)+'T00:00:00+08:00')+86400000)};
  return paperReply({...preview,confirmToken:paperB64(await paperSign(env,'daytrade-confirm',dtConfirm(k,preview)))});
 }
 if(!dtId(x.orderId)||!paperSafe(x.revision)||!paperSafe(x.priceCents)||!paperSafe(x.policyRevision)||!Number.isSafeInteger(x.quoteAt))throw paperIssue('訂單確認格式有誤');
 let old=await dtReceipt(env,k,x.orderId);
 if(old){if(!dtMatch(old,x))throw paperIssue('訂單識別碼已使用',409);return paperReply({ok:true,replayed:true,order:old,account:await dtState(env,k,now)})}
 if(!Number.isSafeInteger(x.expiresAt)||x.expiresAt<=now||x.expiresAt>now+30000||x.confirmToken!==paperB64(await paperSign(env,'daytrade-confirm',dtConfirm(k,x))))throw paperIssue('確認已過期或不符',409);
 if(a.revision!==x.revision)throw paperIssue('帳戶變動，請重新報價',409);
 const q=await paperQuote(env,x.symbol,now);if(q.cents!==x.priceCents||q.quoteAt!==x.quoteAt)throw paperIssue('行情已更新，請重新報價',409);
 const plan=await dtPlan(env,k,a,input,q,now),p=plan.position,rev=a.revision+1,marker='daytrade:'+x.orderId,realized=a.realized_cents+plan.realizedCents;
 if(plan.openedDay!==x.openedDay||plan.policyRevision!==x.policyRevision||(input.side==='sell_first'&&plan.approvalRevision!==x.approvalRevision)||!paperSafe(rev)||!Number.isSafeInteger(realized)||Math.abs(realized)>100000000000000)throw paperIssue('交易條件改變，請重新報價',409);
 const update=await env.DB.batch([
  env.DB.prepare("UPDATE paper_accounts SET revision=?,balance_cents=?,realized_cents=?,last_order_id=? WHERE account_id=? AND revision=? AND balance_cents=? AND NOT EXISTS(SELECT 1 FROM paper_daytrade_orders WHERE order_id=?) AND (?='cover' OR (EXISTS(SELECT 1 FROM paper_daytrade_policy WHERE symbol=? AND enabled=1 AND revision=?) AND EXISTS(SELECT 1 FROM paper_credit_approval WHERE account_id=? AND status='approved' AND revision=?)))").bind(rev,plan.balanceCents,realized,marker,k,a.revision,a.balance_cents,x.orderId,x.side,x.symbol,x.policyRevision,k,plan.approvalRevision??0),
  env.DB.prepare('INSERT INTO paper_daytrade_positions(account_id,symbol,day,quantity,collateral_cents,proceeds_cents) SELECT ?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? ON CONFLICT(account_id,symbol) DO UPDATE SET day=excluded.day,quantity=excluded.quantity,collateral_cents=excluded.collateral_cents,proceeds_cents=excluded.proceeds_cents').bind(k,p.symbol,p.day,p.quantity,p.collateral_cents,p.proceeds_cents,k,rev,marker),
  env.DB.prepare('INSERT INTO paper_daytrade_orders(account_id,order_id,symbol,side,quantity,price_cents,quote_at,executed_at,opened_day,realized_cents,intraday_qty,revision) SELECT ?,?,?,?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=? ON CONFLICT DO NOTHING').bind(k,x.orderId,x.symbol,x.side,x.quantity,q.cents,q.quoteAt,now,plan.openedDay,plan.realizedCents,plan.intradayQty,rev,k,rev,marker)
 ]);
 old=await dtReceipt(env,k,x.orderId);
 if(!old||!dtMatch(old,x))throw paperIssue('交易條件改變，請重新報價',409);
 return paperReply({ok:true,replayed:update[0]?.meta?.changes!==1,order:old,account:await dtState(env,k,now)});
 }catch(e){return paperReply({error:e.paperStatus?e.message:'現股當沖暫不可用'},e.paperStatus||503)}
}

// Recognition instructions are an approval queue, not a trading engine or a points payout.
const recSymbols=['NAGI','NAGIR','NAGIL'],recStatuses=['pending','processing','executed','rejected','failed','canceled'];
const recReply=paperReply,recIssue=paperIssue;
const recId=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
async function recKey(env){return crypto.subtle.importKey('raw',await paperSign(env,'recognition-encryption','v1'),{name:'AES-GCM'},false,['encrypt','decrypt'])}
async function issueRecognitionSession(env,uid,now=Date.now()){
 const iv=crypto.getRandomValues(new Uint8Array(12)),key=await recKey(env),p=encoder.encode(JSON.stringify({uid,iat:now,exp:now+900000}));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode('recognition-v1')},key,p);
 return {token:paperB64(iv)+'.'+paperB64(encrypted),expiresAt:now+900000};
}
async function recAuth(req,env,now){
 const m=/^Bearer ([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{40,256})$/.exec(req.headers.get('authorization')||'');
 if(!m)throw recIssue('請重新使用 Twitch 登入',401);
 try{
 const p=JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(m[1]),additionalData:encoder.encode('recognition-v1')},await recKey(env),unb64(m[2]))));
 if(typeof p.uid!=='string'||!/^\d{1,30}$/.test(p.uid)||!Number.isSafeInteger(p.iat)||p.exp-p.iat!==900000||p.iat>now||p.exp<=now)throw Error();
 return {uid:p.uid,k:hex(await paperSign(env,'account',p.uid))};
 }catch{throw recIssue('登入無效或已逾時',401)}
}
const recReason=x=>typeof x==='string'&&x.length<=160&&!/[\u0000-\u001f\u007f]/.test(x);
async function recSettings(env){const x=await env.DB.prepare('SELECT paused,reason,revision,updated_at FROM recognition_settings WHERE id=1').first();if(!x)return {paused:true,reason:'券商尚未開放',revision:0,updated_at:0};return {...x,paused:!!x.paused}}
async function recRows(env,k){const r=await env.DB.prepare('SELECT id,symbol,action,quantity,status,created_at,updated_at,reason FROM recognition_requests WHERE account_id=? ORDER BY created_at DESC LIMIT 100').bind(k).all();return r.results||[]}
async function recHoldings(env,uid,now){
 const row=await holderRow(env);if(!row||now-row.syncedAt>120000||row.syncedAt>now)throw recIssue('持股同步尚未更新，請稍後重試',409);
 const h=await selfHolder(env,row,uid);if(!h)throw recIssue('未找到自己的股東持股',404);
 const holdings={NAGI:h.long?.units??0,NAGIR:h.inverse?.units??0,NAGIL:h.leveraged?.units??0};
 if(!Object.values(holdings).every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('invalid holdings');
 return holdings;
}
const recInput=x=>x&&recId(x.id)&&recSymbols.includes(x.symbol)&&['reduce','close','swap'].includes(x.action)&&Number.isSafeInteger(x.quantity)&&x.quantity>0&&x.quantity<=100000000&&!(x.symbol==='NAGIL'&&x.action==='swap');
const recOwn=(env,k,id)=>env.DB.prepare('SELECT * FROM recognition_requests WHERE account_id=? AND id=?').bind(k,id).first();
function recPublic(r){const {account_id,...safe}=r;return safe}
async function recognitionRoutes(req,env,path){
 if(!path.startsWith('/api/recognition/'))return null;
 try{
 const now=Date.now();
 if(path.startsWith('/api/recognition/broker')){
  if(!await keyMatches(req,env))throw recIssue('unauthorized',401);
  if(path==='/api/recognition/broker'&&req.method==='GET'){
   const q=await env.DB.prepare("SELECT * FROM recognition_requests ORDER BY CASE status WHEN 'processing' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,created_at DESC LIMIT 500").all();
   return recReply({settings:await recSettings(env),requests:q.results||[]});
  }
  if(req.method!=='POST')throw recIssue('not found',404);
  let x;try{x=await readLimited(req,1200)}catch{throw recIssue('invalid payload')}
  if(path==='/api/recognition/broker/settings'){
   if(x.paused===false&&await lmStatus(env))throw recIssue("舊認股已結轉封存，不能重新開啟",409);
   if(typeof x.paused!=='boolean'||!recReason(x.reason)||!Number.isSafeInteger(x.revision)||x.revision<0)throw recIssue('invalid settings');
   const s=await recSettings(env);if(s.revision===x.revision+1&&s.paused===x.paused&&s.reason===x.reason)return recReply({settings:s,replayed:true});
   await env.DB.prepare('INSERT OR IGNORE INTO recognition_settings(id) VALUES(1)').run();
   const result=await env.DB.prepare('UPDATE recognition_settings SET paused=?,reason=?,revision=revision+1,updated_at=? WHERE id=1 AND revision=? AND (?=1 OR NOT EXISTS(SELECT 1 FROM paper_legacy_migration WHERE id=1))').bind(x.paused?1:0,x.reason,now,x.revision,x.paused?1:0).run();
   if(result.meta?.changes!==1)throw recIssue('settings changed',409);
   return recReply({settings:await recSettings(env)});
  }
  if(path==='/api/recognition/broker/resolve'){
   if(!recId(x.id)||!paperValidAccount(x.account)||!recReason(x.reason)||!((x.expectedStatus==='pending'&&['processing','rejected'].includes(x.status))||(x.expectedStatus==='processing'&&['executed','failed'].includes(x.status))))throw recIssue('invalid transition');
   let r=await recOwn(env,x.account,x.id);if(!r)throw recIssue('not found',404);if(r.status===x.status&&r.reason===x.reason)return recReply({request:r,replayed:true});
   if(x.status==='processing'&&(await recSettings(env)).paused)throw recIssue('broker paused',409);
   const result=await env.DB.prepare("UPDATE recognition_requests SET status=?,reason=?,updated_at=? WHERE account_id=? AND id=? AND status=? AND (?!='processing' OR EXISTS (SELECT 1 FROM recognition_settings WHERE id=1 AND paused=0))").bind(x.status,x.reason,now,x.account,x.id,x.expectedStatus,x.status).run();
   if(result.meta?.changes!==1)throw recIssue('request changed or paused',409);
   return recReply({request:await recOwn(env,x.account,x.id)});
  }
  throw recIssue('not found',404);
 }
 if(req.method==='POST'&&req.headers.get('origin')!==new URL(req.url).origin)throw recIssue('拒絕跨站操作',403);
 const {uid,k}=await recAuth(req,env,now),settings=await recSettings(env);
 if(path==='/api/recognition/account'&&req.method==='GET'){
  let holdings=null;try{holdings=await recHoldings(env,uid,now)}catch{}
  return recReply({settings,holdings,requests:await recRows(env,k)});
 }
 if(req.method!=='POST')throw recIssue('無此操作',404);
 let x;try{x=await readLimited(req,1200)}catch{throw recIssue('格式錯誤')}
 if(path==='/api/recognition/request'){
  if(!recInput(x))throw recIssue('請確認商品、數量與申請種類');
  let old=await recOwn(env,k,x.id);if(old){if(old.symbol!==x.symbol||old.action!==x.action||old.quantity!==x.quantity)throw recIssue('申請編號已使用',409);return recReply({request:recPublic(old),replayed:true})}
  if(settings.paused||await lmStatus(env))throw recIssue('舊認股已暫停或封存；請在模擬工作台交易',409);
  const held=(await recHoldings(env,uid,now))[x.symbol];
  if(held<x.quantity||(x.action!=='reduce'&&x.quantity!==held)||(x.action==='reduce'&&x.quantity===held))throw recIssue('申請股數不符：減倉須小於持股；平倉及換向須全部持股',409);
  // Atomic one active request per account/product + broker pause check.
  const result=await env.DB.prepare("INSERT INTO recognition_requests(account_id,id,symbol,action,quantity,status,created_at,updated_at) SELECT ?,?,?,?,?,'pending',?,? WHERE EXISTS(SELECT 1 FROM recognition_settings WHERE id=1 AND paused=0) AND NOT EXISTS(SELECT 1 FROM paper_legacy_migration WHERE id=1) ON CONFLICT DO NOTHING").bind(k,x.id,x.symbol,x.action,x.quantity,now,now).run();
  old=await recOwn(env,k,x.id);
  if(!old||old.symbol!==x.symbol||old.action!==x.action||old.quantity!==x.quantity)throw recIssue('已有申請待處理或券商暫停',409);
  return recReply({request:recPublic(old),replayed:result.meta?.changes!==1});
 }
 if(path==='/api/recognition/cancel'){
  if(!recId(x.id))throw recIssue('申請編號無效');
  const old=await recOwn(env,k,x.id);if(!old)throw recIssue('查無申請',404);
  if(old.status==='canceled')return recReply({request:recPublic(old),replayed:true});
  const r=await env.DB.prepare("UPDATE recognition_requests SET status='canceled',reason='股東取消',updated_at=? WHERE account_id=? AND id=? AND status='pending'").bind(now,k,x.id).run();
  if(r.meta?.changes!==1)throw recIssue('已進入審核，無法自行取消',409);
  return recReply({request:recPublic(await recOwn(env,k,x.id))});
 }
 throw recIssue('無此操作',404);
 }catch(e){return recReply({error:e.paperStatus?e.message:'認購申請暫不可用'},e.paperStatus||503)}
}

// A strict, aggregate-only feed. It never contains viewer identifiers, names, credentials, or administration links.
const day=86400000, finite=n=>typeof n==="number"&&Number.isFinite(n), num=n=>finite(n)?n:null, pos=n=>finite(n)&&n>0?n:null, int=n=>Number.isSafeInteger(n)&&n>=0?n:null, ts=n=>finite(n)&&n>0?n:null;
const array=(a,max)=>Array.isArray(a)?a.slice(-max):[];
const seasonId=n=>Number.isSafeInteger(n)&&n>=1?n:null;
// IDs generated by inverse.mjs and market-tape.mjs are product-independent observations,
// never account/reward identifiers. Reject other strings at the public boundary.
const seriesId=(id,side,season,quoteAt)=>{
 if(side==="long")return id==="long"?"long":null;
 if(typeof id!=="string"||!/^\d{1,10}:\d{1,16}$/.test(id))return null;
 const [s,t]=id.split(":").map(Number);
 return seasonId(s)&&(!season||s===season)&&Number.isSafeInteger(t)&&t>0&&t<=quoteAt?s+":"+t:null;
};
function cleanDaily(daily,quoteAt){
 const valid=array(daily,1000).filter(b=>ts(b?.t)&&b.t<=quoteAt&&["long","inverse"].includes(b.side)&&[b.o,b.h,b.l,b.c].every(pos));
 // Do not merge same-date reset bars. Stable chronological ordering preserves the
 // archive's separate seasons/series on that date, and no missing days get filled.
 return valid.sort((a,b)=>a.t-b.t).slice(-360).map(b=>{
  const season=seasonId(b.season),n=int(b.n);
  const row={t:b.t,side:b.side,o:b.o,h:b.h,l:b.l,c:b.c,season,seriesId:seriesId(b.seriesId,b.side,season,quoteAt)};
  if(n!==null&&n>0)row.n=n;
  return row;
 });
}
const side=(x)=>({price:pos(x?.price),change:num(x?.change),rankContribution:num(x?.rankContribution),crowdContribution:num(x?.crowdContribution),volume:int(x?.volume),buy:int(x?.buy),sell:int(x?.sell)});
// Only aggregate nonfinancial Twitch cheering data; never accept IDs or rewards.
export function cleanSupport(x) {
 if(!x||typeof x.enabled!=="boolean"||typeof x.listening!=="boolean"||!Number.isSafeInteger(x.at)||x.at<=0||!Number.isSafeInteger(x.week)||x.week>x.at||!Number.isSafeInteger(x.nextReset)||x.nextReset-x.week!==7*day||x.at>=x.nextReset)return null;
 const symbols={};
 for(const k of ["NAGI","NAGIL","NAGIR"]){const y=x.symbols?.[k];
  if(!y||![y.up,y.down,y.accounts].every(v=>int(v)!==null)||y.accounts!==y.up+y.down||![y.weightedUp,y.weightedDown,y.pressure,y.adjustment].every(finite)||y.weightedUp<0||y.weightedDown<0||y.weightedUp>y.up+1e-9||y.weightedDown>y.down+1e-9||Math.abs(y.pressure)>1||Math.abs(y.adjustment)>.02000001||(k!=="NAGI"&&y.adjustment!==0))return null;
  symbols[k]={up:y.up,down:y.down,accounts:y.accounts,weightedUp:y.weightedUp,weightedDown:y.weightedDown,pressure:y.pressure,adjustment:y.adjustment};
 }
 return {enabled:x.enabled,listening:x.listening,at:x.at,week:x.week,nextReset:x.nextReset,symbols};
}
export function cleanPublicFeed(x){
 if(!x||!Number.isSafeInteger(x.season)||x.season<1||!ts(x.observedAt)||!ts(x.quoteAt)||!pos(x.long?.price))throw Error("invalid market feed");
 const allowed=["AP","US","EU"];
 const z=x.settlement,settlement=z&&Number.isSafeInteger(z.season)&&Number.isSafeInteger(z.nextSeason)&&z.nextSeason>z.season&&ts(z.closeAt)&&z.closeAt<=x.quoteAt&&((z.openedAt===null&&z.season===x.season)||(ts(z.openedAt)&&z.openedAt<=x.quoteAt&&z.nextSeason===x.season))?{season:z.season,nextSeason:z.nextSeason,closeAt:z.closeAt,openedAt:z.openedAt}:null;
 const n=x.nagi2,nagi2=n&&[n.holders,n.units,n.volume,n.events].every(v=>int(v)!==null)&&ts(n.at)?{holders:n.holders,units:n.units,volume:n.volume,events:n.events,at:n.at}:null;
 const support=cleanSupport(x.support);
 return {...(support?{support}:{}),...(nagi2?{nagi2}:{}),...(settlement?{settlement}:{}),season:x.season,inverseSeriesId:seriesId(x.inverseSeriesId,"inverse",x.season,x.quoteAt),observedAt:x.observedAt,quoteAt:x.quoteAt,fresh:x.fresh===true,long:side(x.long),inverse:side(x.inverse),
 regions:allowed.map(region=>{const r=array(x.regions,3).find(r=>r?.region===region);return {region,rank:pos(r?.rank),observedAt:ts(r?.observedAt),weight:num(r?.weight),price:pos(r?.price),change:num(r?.change),status:["found","notFound","unavailable","waiting"].includes(r?.status)?r.status:"waiting"}}),
 points:array(x.points,720).filter(p=>ts(p?.t)&&p.t<=x.quoteAt&&pos(p.long)).map(p=>({t:p.t,long:p.long,inverse:pos(p.inverse)})),
 intraday:array(x.intraday,1440).filter(p=>Array.isArray(p)&&ts(p[0])&&p[0]<=x.quoteAt).map(p=>[p[0],pos(p[1]),pos(p[2]),int(p[3]),int(p[4])]),
 daily:cleanDaily(x.daily,x.quoteAt),
 total:int(x.total)};
}
export function makePublicFeed(q,state,regions,activity,attr,fresh,intraday=[]){
 if(!q)return null;
 const P=r=>100*Math.pow(100/r,.25),sides={};
 for(const id of ["long","inverse"]){const a=activity?.sides?.[id],v=attr?.[id];sides[id]={price:id==="long"?q.market?.price:q.inverse?.price,change:id==="long"?q.inverse?.longDayChange:q.inverse?.dayChange,rankContribution:v?.rank,crowdContribution:v?.crowd,volume:a?.volume,buy:a?.buy,sell:a?.sell}}
 const points=state.points.filter(p=>p.season===q.season).slice(-1000).map(p=>({t:p.t,long:p.long,inverse:p.seriesId===q.inverse?.seriesId?p.inverse:null}));
 // The daily archive survives season and inverse-basis resets. Keep it separate from current-session points.
 const daily=state.dailyBars||[];
 return cleanPublicFeed({season:q.season,inverseSeriesId:q.inverse?.seriesId,observedAt:q.observedAt,quoteAt:q.quoteAt,fresh,settlement:q.continuity?.closes?.findLast(c=>c.openedAt===null?c.season===q.season:c.nextSeason===q.season),...sides,points,daily,intraday,total:activity?.total,regions:regions.map(r=>({region:r.region,status:r.status,rank:r.last?.rank,observedAt:r.last?.observedAt,weight:r.weight,price:r.last?.rank?P(r.last.rank):null,change:r.last?.rank&&r.baseRank?(P(r.last.rank)/P(r.baseRank)-1)*100:null}))})
}

// Spot order book. Every fill has two funded accounts, including the dedicated broker wallet.
const OB_MAX_QTY=100000,OB_MAX_NOTIONAL=1000000000,OB_MAX_MATCH=20,OB_MAX_OPEN=20;
const obId=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const obEmpty=()=>({quantity:0,costCents:0,lots:[]});
const obLotsPosition=lots=>({quantity:lots.reduce((s,l)=>s+l.quantity,0),costCents:lots.reduce((s,l)=>s+l.costCents,0),lots});
function obTake(lots,quantity){
 const taken=[],remaining=[];let n=quantity;
 for(const p of lots){const q=Math.min(n,p.quantity),cost=q===p.quantity?p.costCents:Number(BigInt(p.costCents)*BigInt(q)/BigInt(p.quantity));if(q>0)taken.push({...p,quantity:q,costCents:cost});if(q<p.quantity)remaining.push({...p,quantity:p.quantity-q,costCents:p.costCents-cost});n-=q}
 if(n!==0)throw paperIssue('可用持股不足',409);return {taken,remaining};
}
function obMerge(lots,other){
 const map=new Map();
 for(const l of [...lots,...other]){
  // Old untagged lots retain their original accounting. Issued shares must
  // stay distinct from real purchases even after a sale is canceled.
  const issued=l.source==='issuance',key=l.day+(issued?':issuance':'');
  const p=map.get(key)||{day:l.day,quantity:0,costCents:0,...(issued?{source:'issuance'}:{})};
  p.quantity+=l.quantity;p.costCents+=l.costCents;
  if(!paperSafe(p.quantity,100000000)||!paperSafe(p.costCents))throw paperIssue('持倉超出範圍',409);
  map.set(key,p);
 }
 return [...map.values()].sort((a,b)=>a.day.localeCompare(b.day));
}
// The public book has just two price queues. Private intent is stored
// separately so legacy orders, long lots and old receipts stay unchanged.
const obSelect="SELECT o.*,h.intent,h.held_cents FROM exchange_orders o LEFT JOIN exchange_short_orders h ON h.order_id=o.order_id ";
const obIntent=o=>o.intent??o.side;
const obQueue=side=>side==='short'?'sell':side==='cover'?'buy':side;
const obFraction=(total,n,qty)=>Number(BigInt(total)*BigInt(n)/BigInt(qty));
// A filled short locks two independent amounts of identical size: the
// seller's own cash and the sale proceeds. On the active D1 the collateral
// is also journaled per fill. Offline accounts start empty under this rule.
const obMarginReady=env=>env.BOOK_MARGIN!=='pending';
const obMarginLow=()=>Object.assign(paperIssue('開空須按實際成交金額繳足 100% 保證金，可用符文石不足，整筆委託未送出',409),{bookCode:'SHORT_MARGIN_LOW'});
const obMarginPaused=()=>Object.assign(paperIssue('開空保證金核對中，請稍後再試',409),{bookCode:'SHORT_MARGIN_PENDING'});
const obCoverCash=(amount,basis)=>Math.max(0,amount-2*basis);
const obShortBlank=symbol=>({symbol,collateralCents:0,pendingCollateralCents:0,quantity:0,proceedsCents:0,availableQuantity:0,availableProceedsCents:0,reservedQuantity:0,pendingShortQuantity:0});
async function obShorts(env,k,rows,quotes){
 const p=new Map(PAPER_SYMBOLS.map(s=>[s,obShortBlank(s)]));
 const saved=(await env.DB.prepare("SELECT symbol,quantity,proceeds_cents FROM exchange_short_positions WHERE account_id=? AND quantity>0").bind(k).all()).results||[];
 for(const r of saved){
  const v=p.get(r.symbol);
  v.quantity=v.availableQuantity=r.quantity;
  v.proceedsCents=v.availableProceedsCents=r.proceeds_cents;
 }
 for(const o of rows){
  if(!o.intent)continue;
  obLotState(o);
  const v=p.get(o.symbol);
  if(o.intent==='short'){v.pendingShortQuantity+=o.remaining;v.pendingCollateralCents+=o.reserved_cash;}
  else {v.reservedQuantity+=o.remaining;v.quantity+=o.remaining;v.proceedsCents+=o.held_cents}
 }
 if(env.BOOK_MARGIN==='active'){
  const journal=(await env.DB.prepare('SELECT symbol,SUM(delta_cents) AS locked FROM exchange_short_margin_events WHERE account_id=? GROUP BY symbol').bind(k).all()).results||[];
  for(const r of journal)p.get(r.symbol).collateralCents=r.locked;
  for(const v of p.values())if(v.collateralCents!==v.proceedsCents)throw paperIssue('保證金與部位核對中，請重新整理帳務',409);
 }else if(obMarginReady(env))for(const v of p.values())v.collateralCents=v.proceedsCents;
 return [...p.values()].filter(v=>v.quantity||v.pendingShortQuantity).map(v=>{
  const q=quotes.find(q=>q.symbol===v.symbol);
  const liabilityCents=!v.quantity?0:q?.cents==null?null:v.quantity*q.cents;
  return {...v,liabilityCents,unrealizedCents:liabilityCents===null?null:v.proceedsCents-liabilityCents};
 });
}
function obLotState(o){
 const lots=JSON.parse(o.reserved_lots);
 if(!Array.isArray(lots)||lots.some(l=>!/^\d{4}-\d{2}-\d{2}$/.test(l.day)||!paperSafe(l.quantity)||l.quantity<=0||!paperSafe(l.costCents)))throw Error('bad escrow');
 if(o.intent){
  const cover=o.intent==='cover';
  if(!['short','cover'].includes(o.intent)||o.side!==obQueue(o.intent)||lots.length||!paperSafe(o.held_cents)||
    (!cover&&o.held_cents!==0)||(o.status==='open'&&cover&&o.held_cents<o.remaining)||
    o.reserved_cash!==(o.status!=='open'?0:cover?obCoverCash(o.remaining*o.price_cents,o.held_cents):o.remaining*o.price_cents))throw Error('bad short escrow');
 }else if(o.side==='buy'?(lots.length!==0||o.reserved_cash!==o.remaining*o.price_cents&&o.status==='open'):(o.reserved_cash!==0||o.status==='open'&&obLotsPosition(lots).quantity!==o.remaining))throw Error('bad escrow totals');
 return lots;
}
async function obOrder(env,id){return env.DB.prepare(obSelect+'WHERE o.order_id=?').bind(id).first()}
async function obOpenOrders(env,k){
 return (await env.DB.prepare(obSelect+"WHERE o.account_id=? AND o.status='open' ORDER BY o.created_seq").bind(k).all()).results||[];
}
// All position, intent and realized-result writes are fenced by the same
// book and account compare-and-swap as the original order and cash ledger.
function obAdjustShort(env,k,symbol,quantity,proceeds,revision,marker){
 if(quantity<0)return env.DB.prepare("UPDATE exchange_short_positions SET quantity=quantity-?, proceeds_cents=proceeds_cents-? WHERE account_id=? AND symbol=? AND EXISTS(SELECT 1 FROM exchange_state WHERE id=1 AND revision=? AND marker=?)").bind(-quantity,-proceeds,k,symbol,revision,marker);
 return env.DB.prepare("INSERT INTO exchange_short_positions(account_id,symbol,quantity,proceeds_cents) SELECT ?,?,?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=? ON CONFLICT(account_id,symbol) DO UPDATE SET quantity=quantity+excluded.quantity,proceeds_cents=proceeds_cents+excluded.proceeds_cents").bind(k,symbol,quantity,proceeds,revision,marker);
}
function obIntentWrite(env,o,rev,marker){
 return env.DB.prepare("INSERT INTO exchange_short_orders(order_id,intent,held_cents) SELECT ?,?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=? ON CONFLICT(order_id) DO UPDATE SET held_cents=excluded.held_cents").bind(o.order_id,o.intent,o.held_cents,rev,marker);
}
async function obState(env){const s=await env.DB.prepare('SELECT revision,marker FROM exchange_state WHERE id=1').first();if(!s||!paperSafe(s.revision))throw Error('bad book');return s}
async function orderbookHasOpen(env,k){return !!await env.DB.prepare("SELECT 1 AS has_open FROM exchange_orders WHERE account_id=? AND status='open' LIMIT 1").bind(k).first()}
async function orderbookAccountSummary(env,k,quotes,now){
 const rows=await obOpenOrders(env,k),shorts=await obShorts(env,k,rows,quotes);
 const shortNet=shorts.some(p=>p.unrealizedCents===null)?null:shorts.reduce((v,p)=>v+p.unrealizedCents,0);
 let reservedCashCents=0,marketCents=0,costCents=0;const shares={};
 for(const o of rows){if(o.intent==='short')continue;if(o.side==='buy'){reservedCashCents+=o.reserved_cash;continue}const p=obLotsPosition(obLotState(o)),q=quotes.find(x=>x.symbol===o.symbol);const s=shares[o.symbol]||{symbol:o.symbol,quantity:0,costCents:0,marketCents:0};const issued=p.lots.reduce((n,l)=>l.source==='issuance'?n+l.quantity:n,0);if(issued)s.issuanceQuantity=(s.issuanceQuantity||0)+issued;s.quantity+=p.quantity;s.costCents+=p.costCents;s.marketCents=q?.cents==null||s.marketCents===null?null:s.marketCents+p.quantity*q.cents;shares[o.symbol]=s;costCents+=p.costCents;marketCents=marketCents===null||q?.cents==null?null:marketCents+p.quantity*q.cents;}
 const shortCollateralCents=shorts.reduce((v,p)=>v+p.collateralCents,0);
 const pendingShortCollateralCents=shorts.reduce((v,p)=>v+p.pendingCollateralCents,0);
 return {openCount:rows.length,shortMarginPct:obMarginReady(env)?100:null,shortCollateralCents,pendingShortCollateralCents,reservedCashCents,reservedShares:Object.values(shares),reservedShareMarketCents:marketCents,reservedShareCostCents:costCents,shorts,netCents:marketCents===null||shortNet===null?null:reservedCashCents+shortCollateralCents+pendingShortCollateralCents+marketCents+shortNet,unrealizedCents:marketCents===null||shortNet===null?null:marketCents-costCents+shortNet}
}
const obPublicOrder=o=>({orderId:o.order_id,symbol:o.symbol,side:obIntent(o),quantity:o.quantity,remaining:o.remaining,filled:o.quantity-o.remaining,priceCents:o.price_cents,status:o.status,reservedCashCents:o.reserved_cash,reservedShares:obIntent(o)==='sell'&&o.status==='open'?o.remaining:0,createdAt:o.created_at,updatedAt:o.updated_at});
async function obOwnView(env,k,now){
 const a=await paperAccount(env,k);if(!a)throw paperIssue('請先開立免費模擬帳戶',404);
 const rows=(await env.DB.prepare(obSelect+"WHERE o.account_id=? ORDER BY CASE o.status WHEN 'open' THEN 0 ELSE 1 END, created_seq DESC LIMIT 100").bind(k).all()).results||[];
 const snapshot={};const q=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{try{return await paperQuote(env,symbol,now,snapshot)}catch{return {symbol,cents:null,quoteAt:null}}}));
 const fills=(await env.DB.prepare(
  "SELECT t.*,b.intent AS buy_intent,s.intent AS sell_intent,c.realized_cents AS cover_pnl FROM exchange_trades t "+
  "LEFT JOIN exchange_short_orders b ON b.order_id=t.buy_order LEFT JOIN exchange_short_orders s ON s.order_id=t.sell_order "+
  "LEFT JOIN exchange_cover_results c ON c.trade_id=t.id WHERE t.buy_account=? OR t.sell_account=? ORDER BY t.seq DESC,t.match_no DESC LIMIT 100"
 ).bind(k,k).all()).results||[];
 const result={orders:rows.map(obPublicOrder),fills:fills.map(t=>{
  const buy=t.buy_account===k,side=buy?t.buy_intent??'buy':t.sell_intent??'sell';
  return {symbol:t.symbol,priceCents:t.price_cents,quantity:t.quantity,at:t.at,side,orderId:buy?t.buy_order:t.sell_order,
    realizedCents:side==='cover'?t.cover_pnl:side==='sell'?t.seller_realized_cents:null};
 }),...await orderbookAccountSummary(env,k,q,now),balanceCents:a.balance_cents,revision:a.revision,asOf:now};
 const latest=await env.DB.prepare('SELECT revision FROM paper_accounts WHERE account_id=?').bind(k).first();if(!latest||latest.revision!==a.revision)throw paperIssue('帳戶正在變動，請重新更新委託',409);return result;
}
// Only spot limit orders and explicit, one-time issuer allocations may use
// this window. Never manufacture a price tick, collateral mark or cash fill.
async function obPendingTrial(env,symbol,now,snapshot){
 if(now<PAPER_OPEN||!PAPER_SYMBOLS.includes(symbol))return null;
 // Missing native quotes pause these two books, including issuer allocations.
 if(paperNativeEnabled(env)&&(symbol==='NAGI'||symbol==='NAGIR'))return null;
 const season=paperSeasonFloor(now);
 const fresh=t=>paperValidTime(t,now,720000)&&paperSeasonFloor(t)===season;
 let observedAt;
 if(PAPER_NEW_SYMBOLS.includes(symbol)){
  const s=await snapshot.products,p=s?.products?.[symbol];
  if(!fresh(s?.asOf)||p?.symbol!==symbol||p.asOf!==s.asOf||p.phase!=='pre-ipo'||
     p.status!=='pending'||p.listing!==null||p.price!==null||p.at!==null||p.quoteSeason!=null)return null;
  if(symbol==='TW10'){
   if(p.size!==10||p.candidateSeason!==season||p.selectionWaiting!==true||p.coverage!==0||
      !Number.isSafeInteger(p.candidateCount)||p.candidateCount<0||p.candidateCount>=10)return null;
  }else if(p.lookup!==(symbol==='JS5'?'js5':'Shaxy')||!p.regions||Array.isArray(p.regions)||
           typeof p.regions!=='object'||Object.keys(p.regions).length)return null;
  observedAt=s.asOf;
 }else{
  // A fresh, stale or malformed observation from *this* season must never
  // be repaired with the IPO price. Last season's close is not a live price.
  if(symbol!=='NAGI2'){
   if(!snapshot.market)return null;
   const row=await snapshot.market;
   if(row){
    const f=JSON.parse(row.payload);
    if(!Number.isSafeInteger(f?.season)||f.season<1||f.season>=season)return null;
   }
  }
  snapshot.summary??=readGlobalSummary(env);
  const s=await snapshot.summary,l=s?.linked;
  if(!fresh(s?.asOf)||s.storage!=='connected'||s.collector!=='recent'||!Array.isArray(s.members)||
     !['AP','EU','NA'].some(region=>{
      const obs=s.regionObservations?.[region];
      return obs?.season===season&&obs.status==='observed'&&fresh(obs.at)&&obs.at<=s.asOf&&
        Number.isSafeInteger(obs.rows)&&obs.rows>=0;
     }))return null;
  const members=s.members.filter(m=>m?.id==='H037'&&m.lookup==='Nagitololz');
  if(members.length!==1||members[0].status!=='pending-season'||
     Object.values(members[0].ranks||{}).some(r=>r?.season>=season&&r.rank!=null))return null;
  if(symbol==='NAGI2'&&(!['NAGIL','NAGI2'].includes(l?.symbol)||l.phase!=='pre-ipo'||l.listing!==null||
     l.ipoPrice!==54.08||l.quoteSeason!=null||!['stale','pending','pending-season'].includes(l.status)))return null;
  observedAt=s.asOf;
 }
 const priceCents=ISSUER_IPO_CENTS[symbol];
 return {observedAt,trial:{source:'ipo',season,priceCents,
  minPriceCents:Math.ceil(priceCents*95/100),maxPriceCents:Math.floor(priceCents*105/100)}};
}
// Request-scoped snapshot only. Submitting a preview always rechecks the phase.
async function obMarket(env,symbol,now,snapshot={}){
 try{return {quote:await paperQuote(env,symbol,now,snapshot)}}catch(e){
  if(e.paperStatus!==409||now<PAPER_OPEN)throw e;
  let pending=null;
  try{pending=await obPendingTrial(env,symbol,now,snapshot)}catch{}
  if(!pending)throw e;
  return pending;
 }
}
// The peer book has no deliverable stock-loan pool before listing. Only
// permit synthetic short exposure after a verified ladder quotation AND a
// recorded IPO. Pre-issue orders stay in their owners' history for cancellation,
// never masquerade as executable stock, even after the issue is completed.
async function obShortStart(env,symbol,now,listed){
 if(!listed||!obMarginReady(env))return null;
 const row=await env.DB.prepare('SELECT issued_at FROM exchange_issuance WHERE symbol=? AND quantity>0').bind(symbol).first();
 return paperSafe(row?.issued_at)&&row.issued_at>0&&row.issued_at<=now?row.issued_at:null;
}
function obGuardShort(order,start){
 if(order.intent==='short'&&(start==null||!paperSafe(order.created_at)||order.created_at<start))
  throw Object.assign(paperIssue('尚未發行或未正式上市，無可用券源。試撮僅能現股買賣、回補或撤單',409),{bookCode:'SHORT_UNAVAILABLE'});
}
async function obBook(env,symbol,now){
 const trades=(await env.DB.prepare('SELECT price_cents AS priceCents,quantity,at FROM exchange_trades WHERE symbol=? ORDER BY seq DESC,match_no DESC LIMIT 30').bind(symbol).all()).results||[];
 const day=paperDay(now),start=Date.parse(day+'T00:00:00+08:00');
 const totals=await env.DB.prepare('SELECT COALESCE(SUM(quantity),0) AS volume,COUNT(*) AS count FROM exchange_trades WHERE symbol=? AND at>=? AND at<=?').bind(symbol,start,now).first();
 const daily=totals&&Number.isSafeInteger(totals.volume)&&totals.volume>=0&&Number.isSafeInteger(totals.count)&&totals.count>=0?{day,volume:totals.volume,count:totals.count}:null;
 let reference=null,trial=null;
 try{
  const snapshot={},session=await obMarket(env,symbol,now,snapshot);
  if(session.trial)trial=session.trial;
  else{
   const q=session.quote;
   reference={priceCents:q.cents,at:q.quoteAt};
   if(symbol==='NAGI'||symbol==='NAGIR'){
    const f=paperNativeEnabled(env)?await snapshot.nativeMarket:JSON.parse((await snapshot.market).payload);
    const v=f[symbol==='NAGI'?'long':'inverse'];
    if(Number.isFinite(v?.rankContribution))reference.rankContribution=v.rankContribution;
    if(Number.isFinite(v?.crowdContribution))reference.crowdContribution=v.crowdContribution;
   }
  }
 }catch{}
 const shortStart=await obShortStart(env,symbol,now,!!reference);
 // Apply the same band and short-sale eligibility before aggregating levels.
 const bounds=trial?' AND price_cents BETWEEN ? AND ?':'';
 const args=trial?[trial.minPriceCents,trial.maxPriceCents]:[];
 const live=makerEligibility(env,reference?.priceCents,now,trial);
 const sides=await Promise.all(['buy','sell'].map(async side=>(await env.DB.prepare(
  "SELECT price_cents AS priceCents,SUM(remaining) AS quantity,COUNT(*) AS orders FROM exchange_orders o WHERE symbol=? AND side=? AND status='open'"+bounds+live.sql+
  " AND (o.created_at>=? OR NOT EXISTS (SELECT 1 FROM exchange_short_orders h WHERE h.order_id=o.order_id AND h.intent='short'))"+
  " GROUP BY price_cents ORDER BY price_cents "+(side==='buy'?'DESC':'ASC')+" LIMIT 5"
 ).bind(symbol,side,...args,...live.bind,shortStart).all()).results||[]));
 return {symbol,shortAllowed:shortStart!==null,bids:sides[0],asks:sides[1],trades,daily,reference,...(trial?{trial}:{}),lastTrade:trades[0]||null,asOf:now};
}
async function obEligible(env,k,intent){const a=await paperAccount(env,k);if(!a)throw paperIssue('請先開立免費模擬帳戶',404);
 if(intent==='short'||intent==='cover')return a;
 const m=await env.DB.prepare('SELECT state_json FROM paper_margin_state WHERE account_id=?').bind(k).first();
 if(m&&pmState(m.state_json).lots.length||await env.DB.prepare('SELECT 1 AS active FROM paper_daytrade_positions WHERE account_id=? AND quantity>0 LIMIT 1').bind(k).first())throw paperIssue('信用或當沖未結清，請先處理既有部位',409);
 return a;
}
const obApplyAccount=(a)=>({...a,positions:structuredClone(a.positions),originalRevision:a.revision});
function obChecks(accounts){for(const a of accounts.values()){
 if(!paperSafe(a.balance_cents)||!paperSafe(a.originalRevision+1)||!Number.isSafeInteger(a.realized_cents)||Math.abs(a.realized_cents)>100000000000000)throw paperIssue('帳戶超出安全範圍',409);
 for(const p of Object.values(a.positions))if(!paperSafe(p.quantity,100000000)||!paperSafe(p.costCents))throw paperIssue('持倉超出安全範圍',409);
}}
function obAccountStatements(env,accounts,revision,marker){return [...accounts.values()].map(a=>env.DB.prepare('UPDATE paper_accounts SET balance_cents=?,positions_json=?,realized_cents=?,revision=revision+1,last_order_id=? WHERE account_id=? AND revision=? AND EXISTS(SELECT 1 FROM exchange_state WHERE id=1 AND revision=? AND marker=?)').bind(a.balance_cents,JSON.stringify(a.positions),a.realized_cents,marker,a.account_id,a.originalRevision,revision,marker))}
function obCas(env,s,accounts,marker,orderId,existing=false){
 const tests=[...accounts.values()].map(()=> 'EXISTS(SELECT 1 FROM paper_accounts WHERE account_id=? AND revision=?)').join(' AND '),args=[s.revision+1,marker,s.revision,orderId,...(existing?[]:[orderId,orderId]),...[...accounts.values()].flatMap(a=>[a.account_id,a.originalRevision])];
 return env.DB.prepare("UPDATE exchange_state SET revision=?,marker=? WHERE id=1 AND revision=? AND "+(existing?"EXISTS(SELECT 1 FROM exchange_orders WHERE order_id=? AND status='open')":"NOT EXISTS(SELECT 1 FROM exchange_orders WHERE order_id=? UNION ALL SELECT 1 FROM exchange_capital_events WHERE event_id=? UNION ALL SELECT 1 FROM exchange_issuance WHERE issue_id=?)")+" AND "+tests).bind(...args)
}
function obUpdateOrder(env,o,rev,marker){return env.DB.prepare('UPDATE exchange_orders SET remaining=?,status=?,reserved_cash=?,reserved_lots=?,updated_at=? WHERE order_id=? AND EXISTS(SELECT 1 FROM exchange_state WHERE id=1 AND revision=? AND marker=?)').bind(o.remaining,o.status,o.reserved_cash,o.reserved_lots,o.updated_at,o.order_id,rev,marker)}
function obNewOrder(env,o,rev,marker){return env.DB.prepare('INSERT INTO exchange_orders(order_id,account_id,symbol,side,quantity,remaining,price_cents,status,reserved_cash,reserved_lots,created_at,created_seq,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=?').bind(o.order_id,o.account_id,o.symbol,o.side,o.quantity,o.remaining,o.price_cents,o.status,o.reserved_cash,o.reserved_lots,o.created_at,o.created_seq,o.updated_at,rev,marker)}
function obApplyFill(buy,sell,buyer,seller,n,price,now,shortStart){
 obGuardShort(sell,shortStart);
 const amount=n*price,day=paperDay(now);
 let coverPnl=null,realized=0,intradayQty=0,intradayRealized=0;
 if(buy.intent==='cover'){
  // If the cover limit is near twice the original average, flooring both
  // locks may underfund a partial fill by one cent. Allocate the smallest
  // whole-cent basis that also funds this slice. The last fill takes all dust.
  const basis=Math.max(obFraction(buy.held_cents,n,buy.remaining),
   Math.ceil((n*buy.price_cents-buy.reserved_cash)/2));
  buy.held_cents-=basis;
  const left=obCoverCash((buy.remaining-n)*buy.price_cents,buy.held_cents);
  coverPnl=basis-amount;
  const release=buy.reserved_cash-left+basis+coverPnl;
  if(!paperSafe(release))throw Error('cover reserve mismatch');
  buyer.balance_cents+=release;buyer.realized_cents+=coverPnl;buy.reserved_cash=left;
 }else{
  const old=buyer.positions[buy.symbol]||obEmpty();
  buyer.balance_cents+=n*(buy.price_cents-price);
  if(!buy.toTreasury)buyer.positions[buy.symbol]=obLotsPosition(obMerge(old.lots,[{day,quantity:n,costCents:amount,...(buyer.account_id===BROKER_ACCOUNT_ID?{source:'issuance'}:{})}]));
  buy.reserved_cash-=n*buy.price_cents;
 }
 if(sell.intent==='short'){
  // Sell limits are minima. A better opposing bid requires more collateral.
  // Resolve the entire sweep in memory, then commit all participants or none.
  const held=n*sell.price_cents,extra=amount-held;
  if(!paperSafe(extra)||sell.reserved_cash<held)throw Error('short reserve mismatch');
  if(seller.balance_cents<extra)throw obMarginLow();
  seller.balance_cents-=extra;sell.reserved_cash-=held;
 }else{
  const saleLots=obLotState(sell);
  if(saleLots.some(l=>(l.source==='issuance')!==(seller.account_id===BROKER_ACCOUNT_ID)))throw paperIssue('券商分帳待核對',503);
  const escrow=obTake(saleLots,n),cost=obLotsPosition(escrow.taken).costCents;
  realized=amount-cost;
  seller.balance_cents+=amount;seller.realized_cents+=realized;
  sell.reserved_lots=JSON.stringify(escrow.remaining);
  const today=obLotsPosition(escrow.taken.filter(l=>l.day===day&&l.source!=='issuance'));
  intradayQty=today.quantity;intradayRealized=today.quantity*price-today.costCents;
 }
 buy.remaining-=n;sell.remaining-=n;
 for(const o of [buy,sell]){o.status=o.remaining?'open':'filled';o.updated_at=now}
 return {realized,coverPnl,intradayQty,intradayRealized};
}
async function obReserve(env,me,x,o,rev,marker,extra,shortStart){
 if(x.side==='short'||x.side==='cover'){
  o.intent=x.side;o.held_cents=0;obGuardShort(o,shortStart);
  const rows=await obOpenOrders(env,me.account_id);
  const s=(await obShorts(env,me.account_id,rows,[])).find(v=>v.symbol===x.symbol)??obShortBlank(x.symbol);
  if(x.side==='short'){
   if(x.quantity+s.quantity+s.pendingShortQuantity>OB_MAX_QTY)throw paperIssue('每檔空單與未成交開空單合計最多 100,000 股',409);
   const required=x.quantity*x.priceCents;
   if(me.balance_cents<required)throw obMarginLow();
   me.balance_cents-=required;o.reserved_cash=required;
   return;
  }
  if(x.quantity>s.availableQuantity)throw paperIssue('可回補空單不足，請確認部位及待成交回補單',409);
  o.held_cents=obFraction(s.availableProceedsCents,x.quantity,s.availableQuantity);
  extra.push(obAdjustShort(env,me.account_id,x.symbol,-x.quantity,-o.held_cents,rev,marker));
 }else if(x.side==='sell'){
  const p=me.positions[x.symbol]||obEmpty(),r=obTake(p.lots,x.quantity);
  me.positions[x.symbol]=obLotsPosition(r.remaining);o.reserved_lots=JSON.stringify(r.taken);
  return;
 }
 const cash=x.side==='cover'?obCoverCash(x.quantity*x.priceCents,o.held_cents):x.quantity*x.priceCents;
 if(me.balance_cents<cash)throw paperIssue(x.side==='cover'?'可用符文石不足以支付回補差額':'可用符文石不足',409);
 me.balance_cents-=cash;o.reserved_cash=cash;
}
// Both order entry and automatic repricing settle through this journal.
function obFillStatements(env,orders,trades,rev,marker,now){
 const extra=[];
 for(const o of orders)if(o.intent){
  obLotState(o);extra.push(obIntentWrite(env,o,rev,marker));
 }
 for(const t of trades){
  // Journal only against the winning revision/marker. The ledger guard
  // verifies escrow after any combination of openings and covers.
  if(env.BOOK_MARGIN==='active'){
   const log=(o,delta)=>env.DB.prepare('INSERT INTO exchange_short_margin_events(trade_id,intent,account_id,symbol,delta_cents,created_at) SELECT ?,?,?,?,?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=?')
    .bind(t.id,o.intent,o.account_id,t.sym,delta,now,rev,marker);
   if(t.sell.intent==='short')extra.push(log(t.sell,t.n*t.p));
   if(t.coverPnl!==null)extra.push(log(t.buy,-(t.n*t.p+t.coverPnl)));
  }
  if(t.sell.intent==='short')extra.push(obAdjustShort(env,t.sell.account_id,t.sym,t.n,t.n*t.p,rev,marker));
  if(t.coverPnl!==null)extra.push(env.DB.prepare('INSERT INTO exchange_cover_results(trade_id,realized_cents) SELECT ?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=?').bind(t.id,t.coverPnl,rev,marker));
 }
 if(env.BOOK_MARGIN==='active')for(const symbol of new Set(trades.filter(t=>t.sell.intent==='short'||t.coverPnl!==null).map(t=>t.sym))){
  extra.push(env.DB.prepare(`SELECT CASE WHEN NOT EXISTS(
    SELECT account_id FROM (
     SELECT account_id,delta_cents AS n FROM exchange_short_margin_events WHERE symbol=?
     UNION ALL SELECT account_id,-proceeds_cents FROM exchange_short_positions WHERE symbol=?
     UNION ALL SELECT o.account_id,-h.held_cents FROM exchange_orders o JOIN exchange_short_orders h USING(order_id)
      WHERE o.symbol=? AND o.status='open' AND h.intent='cover'
    ) GROUP BY account_id HAVING SUM(n)<>0
   ) THEN 1 ELSE abs(-9223372036854775808) END AS collateral_ok`).bind(symbol,symbol,symbol));
 }
 return [...trades.map((t,i)=>env.DB.prepare('INSERT INTO exchange_trades(id,symbol,price_cents,quantity,at,seq,match_no,buy_order,sell_order,buy_account,sell_account,seller_realized_cents,intraday_qty,intraday_realized_cents) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,? FROM exchange_state WHERE id=1 AND revision=? AND marker=?').bind(t.id,t.sym,t.p,t.n,t.at,rev,i,t.buy.order_id,t.sell.order_id,t.buy.account_id,t.sell.account_id,t.realized,t.intradayQty,t.intradayRealized,rev,marker)),...extra];
}
async function obSubmit(env,k,x,now,capital=null){
 if((k===BROKER_ACCOUNT_ID)!==!!capital||capital&&(!['sell','buyback'].includes(capital.x.action)||capital.a.account_id!==k))throw paperIssue('券商與個人交易不可混用',403);
 if(!obId(x?.orderId)||!PAPER_SYMBOLS.includes(x.symbol)||!['buy','sell','short','cover'].includes(x.side)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>OB_MAX_QTY||!Number.isSafeInteger(x.priceCents)||x.priceCents<1||x.priceCents>100000000||!paperSafe(x.quantity*x.priceCents,OB_MAX_NOTIONAL))throw paperIssue('委託資料有誤');
 let old=await obOrder(env,x.orderId);if(old){if(old.account_id!==k||old.symbol!==x.symbol||obIntent(old)!==x.side||old.quantity!==x.quantity||old.price_cents!==x.priceCents)throw paperIssue('委託編號已使用',409);return {ok:true,replayed:true,order:obPublicOrder(old)}}
 if(x.side==='short'||x.side==='cover'){
  if(!obMarginReady(env))throw obMarginPaused();
  if(x.shortMarginPct!==100)throw Object.assign(paperIssue('開空保證金已改為 100%，請重新整理頁面後再次預覽',409),{bookCode:'SHORT_MARGIN_REFRESH'});
 }
 const {trial,quote}=await obMarket(env,x.symbol,now);
 if(capital&&capital.q.priceCents!==(trial?.priceCents??quote?.cents))throw paperIssue('行情變動，請重新預覽',409);
 if(trial?x.trialSeason!==trial.season:Object.hasOwn(x,'trialSeason'))
  throw paperIssue('試撮或天梯行情狀態已改變，請重新整理並預覽',409);
 if(trial&&(x.priceCents<trial.minPriceCents||x.priceCents>trial.maxPriceCents))
  throw paperIssue('試撮限價須在發行價上下 5% 以內',409);
 const state=await obState(env),a=await obEligible(env,k,x.side),accounts=new Map([[k,obApplyAccount(a)]]),me=accounts.get(k),rev=state.revision+1,marker='book:'+crypto.randomUUID(),day=paperDay(now);
 const buyback=capital?.x.action==='buyback';
 if(capital&&a.revision!==capital.x.revision)throw paperIssue('帳戶已更新，請重新預覽',409);
 const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM exchange_orders WHERE account_id=? AND status='open' AND order_id NOT GLOB 'mm:*'").bind(k).first();if(count.n>=OB_MAX_OPEN)throw paperIssue('未成交委託過多，請先取消',409);
 const side=obQueue(x.side),extra=[];
 const incoming={order_id:x.orderId,account_id:k,symbol:x.symbol,side,quantity:x.quantity,remaining:x.quantity,price_cents:x.priceCents,status:'open',reserved_cash:0,reserved_lots:'[]',created_at:now,created_seq:rev,updated_at:now};
 // Only the authenticated broker endpoint sets this private instruction.
 if(buyback)incoming.toTreasury=true;
 const shortStart=await obShortStart(env,x.symbol,now,!!quote);
 await obReserve(env,me,x,incoming,rev,marker,extra,shortStart);
 const opposing=side==='buy'?'sell':'buy',cmp=side==='buy'?'<=':'>=',sort=side==='buy'?'ASC':'DESC';
 const bounds=trial?' AND price_cents BETWEEN ? AND ?':'';
 const args=trial?[trial.minPriceCents,trial.maxPriceCents]:[];
 const live=makerEligibility(env,quote?.cents,now,trial);
 const candidates=(await env.DB.prepare(obSelect+"WHERE o.symbol=? AND o.side=? AND o.status='open' AND price_cents "+cmp+" ?"+bounds+live.sql+" AND (h.intent IS NOT 'short' OR o.created_at>=?) ORDER BY price_cents "+sort+",created_seq ASC LIMIT "+(OB_MAX_MATCH+1)).bind(x.symbol,opposing,x.priceCents,...args,...live.bind,shortStart).all()).results||[];
 // Both wallets belong to one operator. Neither may cross an order of the other, including a cover.
 const operator=capital?.identity.account_id??env.BROKER_OWNER??(candidates.some(o=>o.account_id===BROKER_ACCOUNT_ID)?
  (await env.DB.prepare('SELECT account_id FROM exchange_issuance WHERE symbol=?').bind(x.symbol).first())?.account_id:null);
 const touched=[],trades=[];
 for(const o of candidates){if(!incoming.remaining)break;
  if(o.intent&&!obMarginReady(env))throw obMarginPaused();
  if((o.account_id===BROKER_ACCOUNT_ID&&(!operator||operator===k))||(k===BROKER_ACCOUNT_ID&&o.account_id===operator))
   throw Object.assign(paperIssue('不可與本人管理的券商或個人掛單成交',409),{bookCode:'SELF_TRADE'});
  if(buyback){
   // Do not jump the price/time queue or consume offered short sales.
   if(o.intent||o.account_id===k){if(trades.length)break;throw paperIssue('回購不能與自己的賣單或開空委託成交，請先核對五檔',409)}
   if(o.price_cents*100<capital.q.priceCents*95||trades.length>=OB_MAX_MATCH)break;
  }
  if(touched.length>=OB_MAX_MATCH)throw paperIssue('單筆委託跨越過多價位，請縮小數量',409);if(o.account_id===k)throw Object.assign(paperIssue('委託會與自己的掛單成交，請先取消原掛單',409),{bookCode:'SELF_TRADE'});obLotState(o);
  if(!accounts.has(o.account_id)){const other=await obEligible(env,o.account_id,obIntent(o));accounts.set(o.account_id,obApplyAccount(other))}
  const buyer=side==='buy'?me:accounts.get(o.account_id),seller=side==='sell'?me:accounts.get(o.account_id),buy=side==='buy'?incoming:o,sell=side==='sell'?incoming:o,n=Math.min(incoming.remaining,o.remaining),p=o.price_cents;
  const r=obApplyFill(buy,sell,buyer,seller,n,p,now,shortStart);
  touched.push(o);trades.push({id:crypto.randomUUID(),sym:x.symbol,p,n,at:now,buy,sell,...r});
 }
 if(buyback){
  if(!trades.length)throw paperIssue('目前沒有可成交的現股賣單，未扣款或掛單',409);
  const filled=incoming.quantity-incoming.remaining;
  const cost=trades.reduce((sum,t)=>sum+t.p*t.n,0);
  if(incoming.remaining){me.balance_cents+=incoming.reserved_cash;incoming.reserved_cash=0;incoming.status='canceled'}
  extra.push(capEventStatement(env,capital,filled,cost,now,marker));
 }
 obChecks(accounts);
 const statements=[obCas(env,state,accounts,marker,x.orderId),...obAccountStatements(env,accounts,rev,marker),obNewOrder(env,incoming,rev,marker),...touched.map(o=>obUpdateOrder(env,o,rev,marker)),...extra,...obFillStatements(env,[incoming,...touched],trades,rev,marker,now)];
 if(capital)statements.unshift(capGuard(env,capital));
 if(touched.some(isMakerOrder)){
  const latest=await obMarket(env,x.symbol,Math.max(now,Date.now()));
  const prefix=makerPrefix(latest.quote?.cents??latest.trial?.priceCents,Math.max(now,Date.now()),latest.trial);
  if(touched.some(o=>isMakerOrder(o)&&!o.order_id.startsWith(prefix)))throw paperIssue('造市報價已變動，請更新五檔後再確認',409);
 }
 const done=await env.DB.batch(statements);old=await obOrder(env,x.orderId);
 if(!old||old.account_id!==k||old.symbol!==x.symbol||obIntent(old)!==x.side||old.quantity!==x.quantity||old.price_cents!==x.priceCents)throw paperIssue('委託簿或帳戶已更新，請重試相同委託編號',409);
 return {ok:true,replayed:done[capital?1:0]?.meta?.changes!==1,order:obPublicOrder(old)};
}
async function obCancel(env,k,id,now,capital=null){
 if(!obId(id))throw paperIssue('委託編號有誤');let o=await obOrder(env,id);if(!o||o.account_id!==k)throw paperIssue('查無委託',404);
 if(o.status==='canceled')return {ok:true,replayed:true,order:obPublicOrder(o)};
 if(o.status==='filled')throw paperIssue('已全部成交',409);
 const state=await obState(env);o=await obOrder(env,id);if(!o||o.account_id!==k||o.status!=='open')throw paperIssue('委託已變更，請重新查詢',409);const a=obApplyAccount(await paperAccount(env,k)),accounts=new Map([[k,a]]),rev=state.revision+1,marker='cancel:'+crypto.randomUUID();
 if(capital&&(a.revision!==capital.x.revision||obIntent(o)!=='sell'||o.symbol!==capital.x.symbol||o.remaining!==capital.x.quantity))throw paperIssue('賣單已變更，請重新預覽',409);
 const lots=obLotState(o),extra=[];
 if(o.intent&&!obMarginReady(env))throw obMarginPaused();
 if(o.side==='buy'||o.intent==='short')a.balance_cents+=o.reserved_cash;
 if(o.intent==='cover'){
  extra.push(obAdjustShort(env,k,o.symbol,o.remaining,o.held_cents,rev,marker));
  o.held_cents=0;extra.push(obIntentWrite(env,o,rev,marker));
 }else if(obIntent(o)==='sell')a.positions[o.symbol]=obLotsPosition(obMerge(a.positions[o.symbol]?.lots||[],lots));
 o.status='canceled';o.reserved_cash=0;o.reserved_lots='[]';o.updated_at=now;obChecks(accounts);
 const done=await env.DB.batch([...(capital?[capGuard(env,capital)]:[]),obCas(env,state,accounts,marker,id,true),...obAccountStatements(env,accounts,rev,marker),obUpdateOrder(env,o,rev,marker),...extra]);
 const newOrder=await obOrder(env,id);if(newOrder?.status!=='canceled')throw paperIssue('委託已變更，請重新查詢',409);
 return {ok:true,replayed:done[capital?1:0]?.meta?.changes!==1,order:obPublicOrder(newOrder)};
}
async function orderbookRoutes(req,env,path){
 if(!path.startsWith('/api/exchange/'))return null;
 try{const now=Date.now();if(path==='/api/exchange/book'&&req.method==='GET'){const requested=new URL(req.url).searchParams.get('symbol'),symbol=requested==='NAGIL'?'NAGI2':requested;if(!PAPER_SYMBOLS.includes(symbol))throw paperIssue('商品不在模擬清單');const response=paperReply(await obBook(env,symbol,now));
  // Only the anonymous GET response is readable from the public market site.
  response.headers.set('Access-Control-Allow-Origin','https://hs-global-indices.chi860528.workers.dev');
  return response;
 }
 if(req.method==='POST'&&req.headers.get('origin')!==new URL(req.url).origin)throw paperIssue('拒絕跨站操作',403);
 const k=await paperAuth(req,env,now);
 if(path==='/api/exchange/orders'&&req.method==='GET')return paperReply(await obOwnView(env,k,now));
 if(req.method!=='POST'||!['/api/exchange/order','/api/exchange/cancel'].includes(path))throw paperIssue('無此操作',404);
 let x;try{x=await readLimited(req,1000)}catch{throw paperIssue('委託資料有誤')}
 if(path.endsWith('/cancel'))return paperReply(await obCancel(env,k,x?.orderId,now));
 const ack=await obSubmit(env,k,x,now);
 // Do not report an initial partial as the final result of a synchronous
 // refill. Once a receipt exists, a refill failure cannot reject the order.
 if(env.AUTO_MAKER&&env.REFILL_AFTER_ORDER&&!ack.replayed){
  const refill=runMarketMaker(env).catch(()=>console.error('market maker refill deferred'));
  if(ack.order.remaining===0&&env.DEFER_MAKER)env.DEFER_MAKER(refill);
  else{
   await refill;
   try{
    const latest=await obOrder(env,ack.order.orderId);
    if(latest?.account_id===k)ack.order=obPublicOrder(latest);
   }catch{ack.refreshRequired=true}
  }
 }
 return paperReply(ack);
 }catch(e){return paperReply({error:e.paperStatus?e.message:'委託簿暫不可用',code:e.bookCode},e.paperStatus||503)}
}

// Funded, inventory-only market making. A maker ID is never a valid client
// UUID. Its namespace binds a quote to its season, phase and integer price,
// so even a delayed cron cannot make an obsolete automatic order executable.
const MAKER_POLICY=Object.freeze({levels:5,tick:1,sharesPerLevel:5000,cashPercent:80,maxFills:12});
const isMakerOrder=o=>o.account_id===BROKER_ACCOUNT_ID&&o.order_id.startsWith('mm:');
const makerPrefix=(price,now,trial)=>'mm:'+paperSeasonFloor(now)+':'+(trial?'trial':'live')+':'+price+':';
function makerEligibility(env,cents,now,trial){
 const price=trial?.priceCents??cents;
 if(!env.AUTO_MAKER||!price)return {sql:" AND o.order_id NOT GLOB 'mm:*'",bind:[]};
 return {sql:" AND (o.order_id NOT GLOB 'mm:*' OR (o.account_id=? AND o.order_id GLOB ?))",
  bind:[BROKER_ACCOUNT_ID,makerPrefix(price,now,trial)+'*']};
}
// The private issuer view uses the same snapshot as the custody totals. Keep
// stale reservations visible to the operator until the cancellation commits.
function makerView(env,orders,products,now){
 return {enabled:env.AUTO_MAKER===true,products:products.map(({symbol,reference})=>{
  const rows=orders.filter(o=>o.symbol===symbol);
  const list=side=>rows.filter(o=>o.side===side).map(o=>({priceCents:o.price_cents,quantity:o.remaining}))
   .sort((a,b)=>side==='sell'?a.priceCents-b.priceCents:b.priceCents-a.priceCents);
  const price=reference?.priceCents??null;
  const current=price&&rows.every(o=>o.order_id.startsWith(makerPrefix(price,now,reference?.trialSeason)));
  return {symbol,referenceCents:current?price:null,at:current?reference.at:null,bids:list('buy'),asks:list('sell')};
 })};
}
async function makerMarkets(env,now){
 const snapshot={},records=await issueRows(env);
 if(records.some(r=>r.account_id!==env.BROKER_OWNER))throw Error('broker owner conflict');
 const markets=new Map();
 if(env.AUTO_MAKER!==true)return markets;
 const data=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{
  const r=records.find(row=>row.symbol===symbol);
  if(!r||r.quantity<1||!(r.issued_at>0&&r.issued_at<=now))return null;
  let session;
  try{session=await obMarket(env,symbol,now,snapshot)}catch(e){
   if(e.paperStatus===409||e.paperStatus===503)return null;
   throw e;
  }
  const {quote,trial}=session,price=quote?.cents??trial?.priceCents;
  if(!price||!paperSafe(price,100000000))return null;
  // Only explicit, fresh pre-listing evidence may select the IPO basis.
  if(trial&&price!==r.ipo_price_cents)return null;
  return {symbol,price,prefix:makerPrefix(price,now,trial),shortStart:quote?r.issued_at:null,
   min:Math.ceil(price*95/100),max:Math.min(100000000,Math.floor(price*105/100))};
 }));
 for(const m of data)if(m)markets.set(m.symbol,m);
 return markets;
}
// Only inspect orders crossing the new inside quote. Keep the first blocker
// (including an operator's personal order) and never trade around it.
async function makerCrossing(env,markets){
 if(!markets.size)return [];
 const targets=[...markets.values()].map(({symbol,price,min,max,shortStart})=>[symbol,price,shortStart,min,max]);
 return capRows(env,`WITH targets AS (
   SELECT value->>0 AS ticker,value->>1 AS ask,value->>2 AS since,value->>3 AS lo,value->>4 AS hi FROM json_each(?)
  ), ranked AS (
   SELECT o.*,h.intent,h.held_cents,ROW_NUMBER() OVER(PARTITION BY o.symbol,o.side ORDER BY
    CASE o.side WHEN 'buy' THEN -o.price_cents ELSE o.price_cents END,o.created_seq,o.order_id) AS priority
   FROM targets t JOIN exchange_orders o ON o.symbol=t.ticker LEFT JOIN exchange_short_orders h USING(order_id)
   WHERE o.status='open' AND o.order_id NOT GLOB 'mm:*'
    AND (o.side='buy' AND o.price_cents>=t.ask OR o.side='sell' AND o.price_cents<t.ask)
    AND (t.since IS NOT NULL OR o.price_cents BETWEEN t.lo AND t.hi)
    AND (h.intent IS NOT 'short' OR o.created_at>=t.since)
  ) SELECT * FROM ranked WHERE priority<=? ORDER BY priority`,JSON.stringify(targets),MAKER_POLICY.maxFills+1);
}
function makerPrices(m,side,block){
 const prices=[];
 for(let i=0;i<MAKER_POLICY.levels;i++){
  const p=m.price+MAKER_POLICY.tick*(side==='sell'?i:-1-i);
  if(p<m.min||p>m.max||block&&(side==='sell'?p<=block:p>=block))continue;
  prices.push(p);
 }
 return prices;
}
function makerLadder(prices,units){
 const out=[];
 for(const [i,price] of prices.entries()){
  const n=Math.min(Math.ceil(units/(prices.length-i)),MAKER_POLICY.sharesPerLevel,Math.floor(OB_MAX_NOTIONAL/price));
  if(n>0)out.push({n,price});
  units-=n;
 }
 return out;
}
// Insert a group of orders using one statement; all rows have the same
// compare-and-swap fence. The table's original constraints still apply.
function makerInsert(env,rows,rev,marker){
 const data=rows.map(o=>[o.order_id,o.symbol,o.side,o.quantity,o.remaining,o.price_cents,o.status,o.reserved_cash,o.reserved_lots,o.created_at]);
 return env.DB.prepare(`INSERT INTO exchange_orders(order_id,account_id,symbol,side,quantity,remaining,price_cents,status,reserved_cash,reserved_lots,created_at,created_seq,updated_at)
  SELECT j.value->>0,?,j.value->>1,j.value->>2,j.value->>3,j.value->>4,j.value->>5,j.value->>6,
   j.value->>7,j.value->>8,j.value->>9,s.revision,j.value->>9 FROM exchange_state s,json_each(?) j
   WHERE s.id=1 AND s.revision=? AND s.marker=?`).bind(BROKER_ACCOUNT_ID,JSON.stringify(data),rev,marker);
}
async function makerPass(env,now){
 const key=BROKER_ACCOUNT_ID;
 const state=await obState(env),rev=state.revision+1,marker='maker:'+crypto.randomUUID();
 const [wallet,open,markets]=await Promise.all([paperAccount(env,key),obOpenOrders(env,key),makerMarkets(env,now)]);
 if(!wallet)return {changed:false};
 const broker=obApplyAccount(wallet),accounts=new Map([[key,broker]]);
 const previous=open.filter(isMakerOrder),cancel=[],added=[],touched=[],trades=[];
 const crossing=await makerCrossing(env,markets);
 const active=previous.filter(o=>markets.has(o.symbol));
 for(const o of previous){
  if(o.intent||o.remaining<=0||obLotState(o).some(l=>l.source!=='issuance'))throw Error('maker escrow mismatch');
 }
 function release(o){
  if(o.side==='buy')broker.balance_cents+=o.reserved_cash;
  else broker.positions[o.symbol]=obLotsPosition(obMerge(broker.positions[o.symbol]?.lots||[],obLotState(o)));
  cancel.push(o.order_id);
 }
 for(const o of previous)if(!markets.has(o.symbol))release(o);
 async function reserve(m,side,n,price){
  if(!paperSafe(n,OB_MAX_QTY)||!n||!paperSafe(n*price,OB_MAX_NOTIONAL)||price<m.min||price>m.max)throw Error('maker order bounds');
  const o={order_id:m.prefix+crypto.randomUUID(),account_id:key,symbol:m.symbol,side,quantity:n,remaining:n,
   price_cents:price,status:'open',reserved_cash:0,reserved_lots:'[]',created_at:now,created_seq:rev,updated_at:now};
  await obReserve(env,broker,{side,symbol:m.symbol,quantity:n,priceCents:price},o,rev,marker,[],m.shortStart);
  added.push(o);
  return o;
 }
 // Handle resting buyers first so the proceeds from inception can fund bids.
 // No treasury buyback, grant, credit, or implicit capital increase is used.
 async function quoteSide(m,side,budget){
  const sell=side==='sell',symbol=m.symbol,limit=sell?m.price:m.price-1;
  const existing=active.filter(o=>o.symbol===symbol&&o.side===side);
  const pending=crossing.filter(o=>o.symbol===symbol&&o.side!==side);
  const shares=()=>broker.positions[symbol]?.quantity??0;
  let remaining=budget,block=null,released=false;
  function clear(){
   if(!released)existing.forEach(release);
   released=true;
  }
  for(const peer of pending){
   block=peer.price_cents;
   if(limit<m.min||limit>m.max||peer.account_id===env.BROKER_OWNER||peer.account_id===key||
      trades.length>=MAKER_POLICY.maxFills)break;
   const units=sell?shares()+(released?0:existing.reduce((s,o)=>s+o.remaining,0)):Math.floor(remaining/limit);
   const n=Math.min(peer.remaining,units,OB_MAX_QTY,Math.floor(OB_MAX_NOTIONAL/limit));
   if(!n)break;
   obLotState(peer);
   if(!accounts.has(peer.account_id)){
    let account;
    try{account=await obEligible(env,peer.account_id,obIntent(peer))}
    catch(e){if(e.paperStatus===409)break;throw e}
    accounts.set(peer.account_id,obApplyAccount(account));
   }
   clear();
   const other=accounts.get(peer.account_id),order=await reserve(m,side,n,limit);
   const buy=sell?peer:order,sale=sell?order:peer,p=peer.price_cents;
   const settlement=obApplyFill(buy,sale,sell?other:broker,sell?broker:other,n,p,now,m.shortStart);
   touched.push(peer);
   trades.push({id:crypto.randomUUID(),sym:symbol,p,n,at:now,buy,sell:sale,...settlement});
   if(!sell)remaining-=p*n;
   if(peer.remaining)break;
   block=null;
  }
  const prices=makerPrices(m,side,block);
  const units=sell?shares()+(released?0:existing.reduce((s,o)=>s+o.remaining,0)):Math.floor(remaining/Math.max(1,limit));
  const targets=makerLadder(prices,units);
  // Leave unchanged orders in place, including their original time priority.
  if(!released)for(const o of existing){
   const i=targets.findIndex(({price,n})=>o.order_id.startsWith(m.prefix)&&o.price_cents===price&&o.remaining===n);
   if(i<0)release(o);
   else targets.splice(i,1);
  }
  for(const {n,price} of targets)await reserve(m,side,n,price);
 }
 for(const m of markets.values())await quoteSide(m,'sell',0);
 const buyingPower=broker.balance_cents+active.filter(o=>o.side==='buy').reduce((sum,o)=>sum+o.reserved_cash,0);
 const perBook=markets.size?obFraction(buyingPower,MAKER_POLICY.cashPercent,100*markets.size):0;
 // Release bids before reallocating across products if old allocations are
 // larger than the new per-book cap. Otherwise untouched levels retain time.
 for(const m of markets.values()){
  const orders=active.filter(o=>o.side==='buy'&&o.symbol===m.symbol);
  if(orders.reduce((s,o)=>s+o.reserved_cash,0)>perBook){
   for(const o of orders){release(o);active.splice(active.indexOf(o),1)}
  }
 }
 for(const m of markets.values())await quoteSide(m,'buy',perBook);
 if(!cancel.length&&!added.length)return {changed:false};
 obChecks(accounts);
 const batch=[obCas(env,state,accounts,marker,crypto.randomUUID()),...obAccountStatements(env,accounts,rev,marker)];
 if(cancel.length)batch.push(env.DB.prepare(`UPDATE exchange_orders SET status='canceled',reserved_cash=0,reserved_lots='[]',updated_at=?
  WHERE account_id=? AND status='open' AND order_id IN(SELECT value FROM json_each(?))
  AND EXISTS(SELECT 1 FROM exchange_state WHERE id=1 AND revision=? AND marker=?)`).bind(now,key,JSON.stringify(cancel),rev,marker));
 if(added.length)batch.push(makerInsert(env,added,rev,marker));
 for(const o of touched)batch.push(obUpdateOrder(env,o,rev,marker));
 batch.push(...obFillStatements(env,touched,trades,rev,marker,now));
 // The ledger and the reference feed are independent databases. Re-read
 // traded markets before settlement, including a possible season boundary.
 if(trades.length){
  const current=await makerMarkets(env,Math.max(now,Date.now()));
  if(trades.some(t=>current.get(t.sym)?.prefix!==markets.get(t.sym).prefix))return {conflict:true};
 }
 const result=await env.DB.batch(batch);
 if(!result[0]?.meta?.changes)return {conflict:true};
 return {changed:true,filled:trades.length};
}
// Called only by the trusted scheduler and after an accepted order. A public
// book read never writes. Rebuild on conflict; do not replay committed fills.
export async function runMarketMaker(env,now=Date.now()){
 if(!paperValidAccount(env.BROKER_OWNER)||env.BROKER_OWNER===BROKER_ACCOUNT_ID||
    env.BOOK_MARGIN!=='active'||!env.DB||typeof env.AUTO_MAKER!=='boolean')return {changed:false};
 let result=await makerPass(env,now);
 if(result.conflict)result=await makerPass(env,Math.max(now,Date.now()));
 return result;
}

// Primary allocations and treasury operations use the one active trading ledger.
const ISSUER_LOGIN='linheng0310';
const ISSUER_IPO_CENTS=Object.freeze({NAGI:10000,NAGIR:10000,NAGI2:5408,JS5:10000,SHAXY:10000,TW10:10000});
const ISSUE_MAX_SHARES=100000;
const ISSUE_VERIFY_MAX_AGE=24*3600000;
const issueUuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const issueRows=async env=>(await env.DB.prepare('SELECT * FROM exchange_issuance ORDER BY issued_at,symbol').all()).results||[];
async function issueIdentity(env,now){
 const rows=(await env.DB.prepare('SELECT account_id,login,verified_at FROM paper_identity WHERE lower(login)=? LIMIT 2').bind(ISSUER_LOGIN).all()).results||[];
 if(rows.length!==1||rows[0].login.toLowerCase()!==ISSUER_LOGIN||!paperValidAccount(rows[0].account_id)||!Number.isSafeInteger(rows[0].verified_at)||rows[0].verified_at>now||now-rows[0].verified_at>ISSUE_VERIFY_MAX_AGE)return null;
 const identity=rows[0];
 if(identity.account_id===BROKER_ACCOUNT_ID||(env.BROKER_OWNER&&env.BROKER_OWNER!==identity.account_id))return null;
 const personal=await paperAccount(env,identity.account_id);
 if(!personal)return null;
 // The real Twitch subject signs for the institution but never owns its funds.
 const wallet=await paperAccount(env,BROKER_ACCOUNT_ID);
 const a=wallet??{account_id:BROKER_ACCOUNT_ID,revision:0,balance_cents:0,positions:{},realized_cents:0,unopened:true};
 return {a:{...a,operator:identity.account_id},identity};
}
const issueRecord=r=>({symbol:r.symbol,issueId:r.issue_id,accountId:r.account_id,quantity:r.quantity,ipoPriceCents:r.ipo_price_cents,costCents:r.cost_cents,referencePriceCents:r.reference_price_cents,referenceAt:r.reference_at,issuedAt:r.issued_at,resultingRevision:r.resulting_revision,issuerLogin:r.issuer_login});
// Keep the issuer tool's private reference contract. A trial basis is
// timestamped by the confirmed pending snapshot, not by an invented tick.
async function issuerReference(env,symbol,now,snapshot={}){
 const {quote,trial,observedAt}=await obMarket(env,symbol,now,snapshot);
 return trial?{priceCents:trial.priceCents,at:observedAt,source:'ipo',trialSeason:trial.season}
             :{priceCents:quote.cents,at:quote.quoteAt};
}
// Counters use the sum of immutable receipts. A broker's own resting spot
// asks are inventory until a trade executes. Short-sale orders are excluded.
const capMax=100000000;
const capFail=(msg='帳務剛有變動，請更新後再預覽',status=409)=>{throw paperIssue(msg,status)};
const capRows=async (env,sql,...args)=>{
 const s=env.DB.prepare(sql);return (await (args.length?s.bind(...args):s).all()).results||[];
};
const capReceipt=r=>({action:r.action,issueId:r.event_id,symbol:r.symbol,requested:r.requested,quantity:r.quantity,priceCents:r.price_cents,costCents:r.cost_cents,at:r.created_at});
const capIpo=r=>({action:'ipo',issueId:r.issue_id,symbol:r.symbol,requested:r.quantity,quantity:r.quantity,priceCents:r.ipo_price_cents,costCents:r.cost_cents,at:r.issued_at});
const capSell=r=>({orderId:r.order_id,symbol:r.symbol,quantity:r.quantity,remaining:r.remaining,priceCents:r.price_cents,at:r.created_at});
// Each aggregate is taken in ONE SQLite statement. A fill can never be read
// before the matching position or vice versa. Only the aggregated projection
// leaves D1. A cover order removes the position from the available short row
// until canceled or filled. Include the open remainder and its proceeds once.
// Margin and sell-first transactions settle independently in cash. Neither
// these synthetic lots nor the unused loan pool deliver peer-to-peer shares.
const capitalAuditSQL=`WITH
 symbols(symbol) AS (VALUES ('NAGI'),('NAGIR'),('NAGI2'),('JS5'),('SHAXY'),('TW10')),
 owned AS (
  SELECT p.key symbol,SUM(json_extract(p.value,'$.quantity')) longHoldings,
   SUM(json_extract(p.value,'$.quantity') IS NOT
    (SELECT COALESCE(SUM(json_extract(l.value,'$.quantity')),0) FROM json_each(p.value,'$.lots') l)) invalid
  FROM paper_accounts a JOIN json_each(a.positions_json) p GROUP BY p.key
 ),
 resting AS (
  SELECT o.account_id,o.symbol,o.remaining,h.intent,h.held_cents,o.side,o.reserved_cash,o.price_cents,
   (SELECT COALESCE(SUM(json_extract(l.value,'$.quantity')),0) FROM json_each(o.reserved_lots) l) escrow
  FROM exchange_orders o LEFT JOIN exchange_short_orders h USING(order_id) WHERE o.status='open'
 ),
 book AS (
  SELECT symbol,SUM(escrow) sellReserved,
   SUM(CASE WHEN intent='cover' THEN remaining ELSE 0 END) coverReserved,
   SUM(CASE WHEN intent='short' THEN remaining ELSE 0 END) pendingShort,
   SUM(CASE WHEN intent='short' THEN reserved_cash ELSE 0 END) pendingShortCollateralCents,
   SUM(CASE WHEN intent='short' AND reserved_cash<>remaining*price_cents THEN 1
    WHEN intent='cover' AND reserved_cash<>MAX(0,remaining*price_cents-2*held_cents) THEN 1 ELSE 0 END)+
   SUM(escrow<>(CASE WHEN side='sell' AND intent IS NULL THEN remaining ELSE 0 END)) invalid
  FROM resting GROUP BY symbol
 ),
 tape AS (
  SELECT t.symbol,t.buy_account,t.sell_account,t.quantity,t.quantity*t.price_cents amount,
   s.intent sellIntent,b.intent buyIntent,c.realized_cents pnl,
   (i.issued_at IS NULL OR t.at<i.issued_at) early
  FROM exchange_trades t
  LEFT JOIN exchange_issuance i ON i.symbol=t.symbol
  LEFT JOIN exchange_short_orders s ON s.order_id=t.sell_order
  LEFT JOIN exchange_short_orders b ON b.order_id=t.buy_order
  LEFT JOIN exchange_cover_results c ON c.trade_id=t.id
 ),
 turnover AS (
  SELECT symbol,COUNT(*) tradeCount,SUM(quantity) tradeVolume,
   SUM(CASE WHEN sellIntent='short' THEN quantity ELSE 0 END) shortSold,
   SUM(CASE WHEN buyIntent='cover' THEN quantity ELSE 0 END) covered,
   SUM(CASE WHEN early THEN quantity ELSE 0 END) preIssueVolume,
   SUM(CASE WHEN early AND sellIntent='short' THEN quantity ELSE 0 END) preIssueShortSold,
   SUM((buyIntent IS 'cover')<>(pnl IS NOT NULL)) invalid
  FROM tape GROUP BY symbol
 ),
 -- Cover basis = cash paid plus realized P&L. Compare both units and
 -- locked proceeds per account so opposite mistakes cannot net to zero.
 obligations(symbol,account_id,qty,cents,unitsDue,centsDue) AS (
  SELECT symbol,account_id,quantity,proceeds_cents,0,0 FROM exchange_short_positions
  UNION ALL SELECT symbol,account_id,remaining,held_cents,0,0 FROM resting WHERE intent='cover'
  UNION ALL SELECT symbol,sell_account,0,0,quantity,amount FROM tape WHERE sellIntent='short'
  UNION ALL SELECT symbol,buy_account,0,0,-quantity,-amount-pnl FROM tape WHERE buyIntent='cover'
 ),
 debt AS (
  SELECT symbol,SUM(qty) shortDebt,SUM(cents) shortProceedsCents,SUM(qty<>unitsDue OR cents<>centsDue) invalid
  FROM (SELECT symbol,account_id,SUM(qty) qty,SUM(cents) cents,SUM(unitsDue) unitsDue,SUM(centsDue) centsDue
   FROM obligations GROUP BY symbol,account_id) GROUP BY symbol
 ),
 -- borrow_sell moves the same loan from borrowed to borrowShort.
 synthetic(symbol,account_id,kind,qty,unitsDue) AS (
  SELECT json_extract(l.value,'$.symbol'),m.account_id,json_extract(l.value,'$.kind'),json_extract(l.value,'$.quantity'),0
  FROM paper_margin_state m JOIN json_each(m.state_json,'$.lots') l
  UNION ALL SELECT symbol,account_id,'daytradeShort',quantity,0 FROM paper_daytrade_positions
  UNION ALL SELECT symbol,account_id,'daytradeShort',0,CASE side WHEN 'sell_first' THEN quantity ELSE -quantity END FROM paper_daytrade_orders
  UNION ALL SELECT symbol,account_id,CASE
    WHEN action IN ('finance_buy','finance_sell') THEN 'financed'
    WHEN action IN ('margin_short','margin_cover') THEN 'marginShort'
    WHEN action IN ('borrow','borrow_return') THEN 'borrowed'
    ELSE 'borrowShort' END,0,CASE WHEN action IN ('finance_buy','margin_short','borrow','borrow_sell') THEN quantity ELSE -quantity END
   FROM paper_margin_orders WHERE action NOT IN ('credit_topup','sbl_topup')
  UNION ALL SELECT symbol,account_id,'borrowed',0,-quantity FROM paper_margin_orders WHERE action='borrow_sell'
 ),
 credit AS (
  SELECT symbol,
   SUM(CASE WHEN kind='financed' THEN qty ELSE 0 END) financed,
   SUM(CASE WHEN kind='marginShort' THEN qty ELSE 0 END) marginShort,
   SUM(CASE WHEN kind='borrowed' THEN qty ELSE 0 END) borrowed,
   SUM(CASE WHEN kind='borrowShort' THEN qty ELSE 0 END) borrowShort,
   SUM(CASE WHEN kind='daytradeShort' THEN qty ELSE 0 END) daytradeShort,
   SUM(qty<>unitsDue) invalid
  FROM (SELECT symbol,account_id,kind,SUM(qty) qty,SUM(unitsDue) unitsDue
   FROM synthetic GROUP BY symbol,account_id,kind) GROUP BY symbol
 )
 SELECT symbols.symbol,i.issue_id,
  COALESCE(longHoldings,0) longHoldings,COALESCE(sellReserved,0) sellReserved,
  COALESCE(shortDebt,0) shortDebt,COALESCE(coverReserved,0) coverReserved,COALESCE(pendingShort,0) pendingShort,
  COALESCE(pendingShortCollateralCents,0) pendingShortCollateralCents,
  COALESCE(shortProceedsCents,0) shortProceedsCents,COALESCE(tradeVolume,0) tradeVolume,COALESCE(tradeCount,0) tradeCount,
  COALESCE(shortSold,0) shortSold,COALESCE(covered,0) covered,
  COALESCE(preIssueVolume,0) preIssueVolume,COALESCE(preIssueShortSold,0) preIssueShortSold,
  COALESCE(financed,0) financed,COALESCE(marginShort,0) marginShort,
  COALESCE(borrowed,0) borrowed,COALESCE(borrowShort,0) borrowShort,COALESCE(daytradeShort,0) daytradeShort,
  COALESCE(owned.invalid,0)+COALESCE(book.invalid,0)+COALESCE(turnover.invalid,0)+COALESCE(debt.invalid,0)+COALESCE(credit.invalid,0) invalid
 FROM symbols LEFT JOIN exchange_issuance i USING(symbol) LEFT JOIN owned USING(symbol)
 LEFT JOIN book USING(symbol) LEFT JOIN turnover USING(symbol) LEFT JOIN debt USING(symbol) LEFT JOIN credit USING(symbol)`;
async function capitalReconcile(env,records,bySymbol){
 const sql=env.BOOK_MARGIN==='active'?capitalAuditSQL.replace('SELECT symbols.symbol,i.issue_id,',
  'SELECT symbols.symbol,i.issue_id,COALESCE((SELECT SUM(delta_cents) FROM exchange_short_margin_events j WHERE j.symbol=symbols.symbol),0) shortCollateralCents,'):capitalAuditSQL;
 const rows=await capRows(env,sql);
 if(rows.length!==PAPER_SYMBOLS.length)capFail();
 for(const {symbol,issue_id,invalid,...r} of rows){
  // An IPO may have arrived between loading the receipt list and the first
  // issuer revision read, including when there was no former issuer.
  if(issue_id!==(records.find(v=>v.symbol===symbol)?.issue_id??null))capFail();
  const c=bySymbol[symbol];
  if(!c||!paperSafe(invalid)||!Object.values(r).every(n=>Number.isSafeInteger(n)&&n>=0))capFail('股本對帳資料異常');
  const netShares=r.longHoldings+r.sellReserved+c.treasury-r.shortDebt;
  const difference=netShares-c.issued,shortDifference=r.shortSold-r.covered-r.shortDebt;
  if(![netShares,difference,shortDifference].every(Number.isSafeInteger))capFail('股本對帳超出範圍');
  const shortCollateralCents=r.shortCollateralCents??(obMarginReady(env)?r.shortProceedsCents:0);
  Object.assign(c,r,{netShares,difference,shortDifference,shortCollateralCents,reconciled:!invalid&&!difference&&!shortDifference&&shortCollateralCents===r.shortProceedsCents});
 }
}
const publicCapitalFields=['issued','treasury','outstanding','circulating'];
async function capitalMark(env,symbol,c,now,snapshot){
 let reference=null;
 try{reference=await issuerReference(env,symbol,now,snapshot)}catch{}
 c.asOf=now;
 c.listingStatus=!reference?'unavailable':reference.trialSeason?'trial':'listed';
 return reference;
}
async function publicCapital(env,now){
 const {bySymbol}=await capitalSnapshot(env,null,false,false),snapshot={};
 const products=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{
  const c=bySymbol[symbol];
  await capitalMark(env,symbol,c,now,snapshot);
  return {symbol,...Object.fromEntries(publicCapitalFields.map(k=>[k,c[k]])),listingStatus:c.listingStatus,asOf:now};
 }));
 return {version:'V33.8',asOf:now,products};
}
async function capitalSnapshot(env,found,detail=false,audit=detail){
 const records=await issueRows(env);
 const owner=found?.identity.account_id??env.BROKER_OWNER??records[0]?.account_id;
 if(records.some(r=>r.account_id!==owner))capFail('發行人與原始發行收據不符，請核對帳戶');
 const a=found?.a??(owner?await paperAccount(env,BROKER_ACCOUNT_ID):null);
 if(records.length&&(!a||a.unopened))capFail('券商分帳尚未完成，請稍後再試',503);
 if(owner&&!a)capFail('找不到原始發行人帳戶');
 const totals=await capRows(env,`SELECT symbol,account_id,
 SUM(CASE WHEN action='increase' THEN quantity ELSE 0 END) AS increased,
 SUM(CASE action WHEN 'buyback' THEN quantity WHEN 'release' THEN -quantity ELSE 0 END) AS treasury,
 SUM(CASE action WHEN 'buyback' THEN cost_cents WHEN 'release' THEN -cost_cents ELSE 0 END) AS treasuryCostCents
 FROM exchange_capital_events GROUP BY symbol,account_id`);
 if(totals.some(t=>t.account_id!==BROKER_ACCOUNT_ID||!records.some(r=>r.symbol===t.symbol)))capFail('股本收據與發行人不符');
 const open=a?await obOpenOrders(env,BROKER_ACCOUNT_ID):[];
 const sellOrders=open.filter(r=>obIntent(r)==='sell'&&!isMakerOrder(r)).map(capSell);
 const automatic=open.filter(isMakerOrder);
 const bySymbol={};
 for(const symbol of PAPER_SYMBOLS){
  const row=records.find(v=>v.symbol===symbol);
  const {increased=0,treasury=0,treasuryCostCents=0}=totals.find(v=>v.symbol===symbol)||{};
  const issued=(row?.quantity??0)+increased;
  const outstanding=issued-treasury;
  const reserved=open.reduce((n,o)=>n+(o.symbol===symbol&&obIntent(o)==='sell'?o.remaining:0),0);
  const available=a?.positions[symbol]?.quantity||0,inventory=available+reserved;
  if(!paperSafe(issued,capMax)||!paperSafe(increased)||!paperSafe(treasury,issued)||!paperSafe(treasuryCostCents)||(!treasury&&treasuryCostCents)||!paperSafe(inventory))capFail('股本數量或庫藏成本異常');
  bySymbol[symbol]={issued,increased,treasury,treasuryCostCents,outstanding,circulating:Math.max(0,outstanding-inventory),inventory,available,reserved,untracked:Math.max(0,inventory-outstanding)};
 }
 if(audit)await capitalReconcile(env,records,bySymbol);
 const events=detail?[...records.map(capIpo),...(await capRows(env,'SELECT * FROM exchange_capital_events ORDER BY resulting_revision DESC LIMIT 60')).map(capReceipt)].sort((a,b)=>b.at-a.at).slice(0,60):[];
 // If any trade or capital operation crossed the above reads, discard the mixed view.
 if(a&&((await env.DB.prepare('SELECT revision FROM paper_accounts WHERE account_id=?').bind(BROKER_ACCOUNT_ID).first())?.revision??-1)!==(a.unopened?-1:a.revision))capFail();
 return {records,bySymbol,sellOrders,events,automatic};
}
async function capitalView(env,found,now){
 const {records,bySymbol,sellOrders,events,automatic}=await capitalSnapshot(env,found,true);
 const initial=records.map(issueRecord),snapshot={},a=found?.a;
 const products=await Promise.all(PAPER_SYMBOLS.map(async symbol=>{
  const reference=await capitalMark(env,symbol,bySymbol[symbol],now,snapshot);
  return {symbol,ipoPriceCents:ISSUER_IPO_CENTS[symbol],reference,issued:initial.find(r=>r.symbol===symbol)||null,capital:bySymbol[symbol]};
 }));
 const issuer=a?{login:ISSUER_LOGIN,accountId:a.account_id,revision:a.revision,balanceCents:a.balance_cents,verifiedAt:found.identity.verified_at,
  holdings:PAPER_SYMBOLS.map(symbol=>({symbol,quantity:a.positions[symbol]?.quantity||0,costCents:a.positions[symbol]?.costCents||0}))}:null;
 return {brokerSeparated:true,issuer,products,records:initial,maxQuantity:ISSUE_MAX_SHARES,capitalVersion:2,events,sellOrders,maker:makerView(env,automatic,products,now)};
}
// An identity/revision failure aborts D1's entire write batch, including
// every counterparty, using the same atomic guard as the transfer service.
function capGuard(env,c){
 const {a,identity,x}=c;
 return env.DB.prepare(`SELECT CASE WHEN
  (SELECT COUNT(*) FROM paper_identity WHERE lower(login)=?)=1 AND
  EXISTS(SELECT 1 FROM paper_identity i JOIN paper_accounts p ON p.account_id=i.account_id
  WHERE i.account_id=? AND lower(i.login)=? AND i.verified_at=?) AND
  COALESCE((SELECT revision FROM paper_accounts WHERE account_id=?),-1)=? AND
  NOT EXISTS(SELECT 1 FROM exchange_issuance WHERE account_id<>?)
  THEN 1 ELSE abs(-9223372036854775808) END AS issuer_current`).bind(ISSUER_LOGIN,identity.account_id,ISSUER_LOGIN,identity.verified_at,BROKER_ACCOUNT_ID,a.unopened?-1:x.revision,identity.account_id);
}
function capEventStatement(env,c,filled,cost,now,marker){
 const {a,x,q}=c;
 return env.DB.prepare(`INSERT INTO exchange_capital_events(event_id,symbol,account_id,action,requested,quantity,price_cents,cost_cents,reference_price_cents,reference_at,created_at,prior_revision,resulting_revision)
 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=?`)
 .bind(x.issueId,x.symbol,a.account_id,x.action,x.quantity,filled,x.priceCents,cost,q?.priceCents??0,q?.at??0,now,a.revision,a.revision+1,a.account_id,a.revision+1,marker);
}
function capitalValidate(x){
 if(!x||!PAPER_SYMBOLS.includes(x.symbol)||!issueUuid(x.issueId)||x.confirmed!==true||
  !['ipo','increase','release','sell','buyback','cancel'].includes(x.action)||!paperSafe(x.revision)||
  !paperSafe(x.quantity,ISSUE_MAX_SHARES)||x.quantity<1||!paperSafe(x.priceCents,100000000)||
  (['release','cancel'].includes(x.action)?x.priceCents!==0:x.priceCents===0)||
  (['ipo','increase'].includes(x.action)&&x.priceCents!==ISSUER_IPO_CENTS[x.symbol]))capFail('請確認商品、操作、股數、價格及交易版本',400);
}
function capOrderReceipt(o,action){
 const cancel=action==='cancel',quantity=cancel?o.remaining:o.quantity;
 return {symbol:o.symbol,action,issueId:o.order_id,quantity,requested:quantity,remaining:o.remaining,priceCents:cancel?0:o.price_cents,costCents:cancel?0:o.quantity*o.price_cents,at:cancel?o.updated_at:o.created_at};
}
async function capPrior(env,a,x){
 const id=x.issueId,k=a.account_id;
 const event=await env.DB.prepare('SELECT * FROM exchange_capital_events WHERE event_id=?').bind(id).first();
 const issue=await env.DB.prepare('SELECT * FROM exchange_issuance WHERE issue_id=?').bind(id).first();
 const order=await obOrder(env,id);
 let record;
 if(event&&event.account_id===k)record=capReceipt(event);
 else if(issue&&issue.account_id===a.operator)record=capIpo(issue);
 else if(order&&order.account_id===k&&order.symbol===x.symbol&&obIntent(order)==='sell'){
  if(x.action==='cancel'&&order.status==='open'&&order.remaining===x.quantity)return null;
  if(x.action==='sell'||(x.action==='cancel'&&order.status==='canceled'))record=capOrderReceipt(order,x.action);
 }
 if(!issue&&!event&&!order)return null;
 if(!record||record.symbol!==x.symbol||record.action!==x.action||record.priceCents!==x.priceCents||record.requested!==x.quantity)capFail('收據編號已使用，或委託內容已變動');
 return {ok:true,replayed:true,record,...(issue?{legacy:issueRecord(issue)}:{})};
}
async function capMove(env,c,now,capital){
 const {x,a,q}=c,k=a.account_id,rev=a.revision+1,marker='issuer:'+crypto.randomUUID();
 const cost=x.action==='release'?obFraction(capital.treasuryCostCents,x.quantity,capital.treasury):x.quantity*x.priceCents;
 const old=a.positions[x.symbol]||obEmpty();
 const next=obLotsPosition(obMerge(old.lots,[{day:paperDay(now),source:'issuance',quantity:x.quantity,costCents:cost}]));
 if(!paperSafe(rev)||!paperSafe(cost)||!paperSafe(next.quantity,capMax)||!paperSafe(next.costCents))capFail('發行超出可用範圍');
 const positions={...a.positions,[x.symbol]:next};
 const write=env.DB.prepare(`UPDATE paper_accounts SET positions_json=?,revision=revision+1,last_order_id=?
 WHERE account_id=? AND revision=? AND NOT EXISTS(SELECT 1 FROM exchange_orders WHERE order_id=?)
 AND NOT EXISTS(SELECT 1 FROM exchange_issuance WHERE issue_id=?)
 AND NOT EXISTS(SELECT 1 FROM exchange_capital_events WHERE event_id=?)`)
 .bind(JSON.stringify(positions),marker,k,a.revision,x.issueId,x.issueId,x.issueId);
 const receipt=x.action==='ipo'?env.DB.prepare(`INSERT INTO exchange_issuance(symbol,issue_id,account_id,quantity,ipo_price_cents,cost_cents,reference_price_cents,reference_at,issued_at,resulting_revision,issuer_login)
 SELECT ?,?,?,?,?,?,?,?,?,?,? FROM paper_accounts WHERE account_id=? AND revision=? AND last_order_id=?`)
 .bind(x.symbol,x.issueId,a.operator,x.quantity,x.priceCents,cost,q.priceCents,q.at,now,rev,ISSUER_LOGIN,k,rev,marker):capEventStatement(env,c,x.quantity,cost,now,marker);
 const init=a.unopened?[env.DB.prepare("INSERT INTO paper_accounts(account_id,revision,balance_cents,positions_json,realized_cents,created_at) VALUES(?,0,0,'{}',0,?)").bind(k,now)]:[];
 const batch=await env.DB.batch([capGuard(env,c),...init,write,receipt]);
 if(batch.at(-2)?.meta?.changes!==1||batch.at(-1)?.meta?.changes!==1)capFail();
 const saved=await capPrior(env,a,x);
 if(!saved)capFail('收據待核對，請先重新整理');
 return {...saved,replayed:false};
}
async function capitalExecute(env,found,x,now){
 capitalValidate(x);
 if(!found)capFail('請先以西陵珩帳戶登入正式交易站並開戶，授權有效期為 24 小時');
 const {a}=found,k=a.account_id;
 if(k!==BROKER_ACCOUNT_ID||!a.operator||a.operator===k)capFail('無法核實券商帳戶',403);
 const prior=await capPrior(env,a,x);
 if(prior)return prior;
 if(a.revision!==x.revision)capFail();
 const {bySymbol}=await capitalSnapshot(env,found);
 const capital=bySymbol[x.symbol],n=x.quantity;
 if(x.action==='ipo'&&capital.issued)capFail('已經完成首次發行，請改用增資發行');
 if(!capital.issued&&['increase','release','buyback'].includes(x.action))capFail('請先完成首次發行');
 if(['ipo','increase'].includes(x.action)&&n+capital.issued>capMax)capFail('累計發行不得超過一億股');
 if(x.action==='release'&&n>capital.treasury)capFail('可釋出庫藏股不足');
 if(x.action==='buyback'&&n>capital.circulating)capFail('回購數量超過流通股數');
 if(x.action==='sell'&&n>capital.available)capFail('券商可售庫存不足');
 const q=['release','cancel'].includes(x.action)?null:await issuerReference(env,x.symbol,now);
 if(q&&(!paperSafe(q.priceCents)||!q.priceCents||!paperSafe(q.at)||!q.at||q.at>now))capFail('報價時間或價格無效，請更新');
 const c={...found,x,q};
 if(['ipo','increase','release'].includes(x.action))return capMove(env,c,now,capital);
 let ack;
 if(x.action==='cancel'){
  const o=await obOrder(env,x.issueId);
  if(!o||o.account_id!==k||o.symbol!==x.symbol||obIntent(o)!=='sell'||o.status!=='open'||o.remaining!==n)capFail('賣單已變動，請重新整理');
  ack=await obCancel(env,k,x.issueId,now,c);
 }else{
  if(x.priceCents*100<q.priceCents*95||x.priceCents*100>q.priceCents*105)capFail('委託限價須在參考價上下 5% 內');
  ack=await obSubmit(env,k,{symbol:x.symbol,quantity:n,priceCents:x.priceCents,side:x.action==='sell'?'sell':'buy',orderId:x.issueId,...(q.trialSeason?{trialSeason:q.trialSeason}:{})},now,c);
 }
 const saved=await capPrior(env,a,x);
 if(!saved)capFail('委託簿已更新，請重新核對成交紀錄');
 return {...saved,replayed:ack.replayed,order:ack.order};
}
async function issuerRoutes(req,env,path){
 const legacy=path==='/api/exchange/issuer';
 if(!legacy&&path!=='/api/exchange/capital')return null;
 try{
  if(!legacy&&req.method==='GET'){
   const response=paperReply(await publicCapital(env,Date.now()));
   response.headers.set('access-control-allow-origin','https://hs-global-indices.chi860528.workers.dev');
   return response;
  }
  if(!await keyMatches(req,env))capFail('需要券商管理授權',401);
  const now=Date.now(),found=await issueIdentity(env,now);
  if(req.method==='GET')return paperReply(await capitalView(env,found,now));
  if(req.method!=='POST')capFail('無此操作',405);
  if(req.headers.get('origin')!==new URL(req.url).origin)capFail('拒絕跨站操作',403);
  let x;try{x=await readLimited(req,1200)}catch{capFail('發行資料有誤',400)}
  if(legacy&&x?.action!==undefined)capFail('請使用新版庫存管理',400);
  if(legacy)x={...x,action:'ipo',revision:found?.a.revision??0};
  const result=await capitalExecute(env,found,x,now);
  if(legacy)return paperReply({ok:true,replayed:result.replayed,record:result.legacy});
  const {legacy:ignore,...out}=result;
  return paperReply(out);
 }catch(e){return paperReply({error:e.paperStatus?e.message:'帳務資料已變更或服務忙碌，請更新庫存後核對收據'},e.paperStatus||409)}
}

// Authoritative runestone accounting snapshot. All monetary values are integer cents.
// Borrowed-unsold securities are custodial assets and an equal return obligation,
// not tradeable owned shares. No additional cash is created on this read path.
const bsAssetNames=['availableCashCents','orderBuyEscrowCents','orderShortEscrowCents','bookShortCollateralCents','spotMarketCents','orderSellMarketCents','financedMarketCents','marginShortCollateralCents','marginShortProceedsCents','sblBorrowedMarketCents','sblCollateralCents','sblShortProceedsCents','creditExtraCents','sblExtraCents','daytradeCollateralCents','daytradeProceedsCents','bookShortProceedsCents'];
const bsLiabilityNames=['financePrincipalCents','marginShortCoverCents','sblBorrowedReturnCents','sblShortCoverCents','accruedInterestCents','daytradeCoverCents','bookShortCoverCents'];
const bsNum=n=>{if(!Number.isSafeInteger(n)||n<0)throw Error('invalid balance sheet amount');return n};
const bsSigned=n=>{if(!Number.isSafeInteger(n))throw Error('invalid balance sheet total');return n};
function bsAccumulator(names){const amounts=Object.fromEntries(names.map(v=>[v,0])),missing=new Set();return {amounts,missing,add(name,value){if(!Object.hasOwn(amounts,name))throw Error('unknown balance sheet field');if(value===null){missing.add(name);return}amounts[name]=bsNum(amounts[name]+bsNum(value))},fields(){return Object.fromEntries(names.map(n=>[n,missing.has(n)?null:amounts[n]]))},known(){return names.reduce((total,n)=>bsNum(total+amounts[n]),0)}}}
function bsMarket(quotes,symbol,qty){bsNum(qty);if(!qty)return 0;const q=quotes.find(x=>x.symbol===symbol);return Number.isSafeInteger(q?.cents)&&q.cents>0&&Number.isSafeInteger(q.cents*qty)?q.cents*qty:null;}
// Keep executable quotes and indicative account values separate. A trial price
// requires BOTH this request's current-season pending snapshot and an actual
// issue receipt. Never substitute a stale price or an unverified last trade.
async function bsTrialPrices(env,symbols,now,snapshot){
 const pending=[];
 for(const symbol of symbols){
  let state;
  try{state=await obPendingTrial(env,symbol,now,snapshot)}catch{continue}
  if(state?.trial?.source==='ipo')pending.push({symbol,priceCents:state.trial.priceCents,at:state.observedAt});
 }
 if(!pending.length)return [];
 const receipts=(await env.DB.prepare('SELECT symbol,ipo_price_cents,issued_at,quantity FROM exchange_issuance').all()).results||[];
 return pending.filter(x=>receipts.some(r=>r.symbol===x.symbol&&r.ipo_price_cents===x.priceCents&&r.quantity>0&&
    Number.isSafeInteger(r.issued_at)&&r.issued_at>=PAPER_OPEN&&r.issued_at<=now));
}
function bsValue(a,quotes,now,escrow,shorts,margin,daytrades){
 const assets=bsAccumulator(bsAssetNames),liabilities=bsAccumulator(bsLiabilityNames),missingSymbols=new Set();let unrealized=0,unknownPnl=false,hasPnl=false;
 const market=(sym,qty)=>{const value=bsMarket(quotes,sym,qty);if(value===null)missingSymbols.add(sym);return value};
 const pnl=(v)=>{if(v===null)unknownPnl=true;else {hasPnl=true;unrealized=bsSigned(unrealized+bsSigned(v))}};
 assets.add('availableCashCents',a.balance_cents);
 for(const [symbol,p] of Object.entries(a.positions)){
  if(!p.quantity)continue;
  const mark=market(symbol,p.quantity);assets.add('spotMarketCents',mark);pnl(mark===null?null:mark-p.costCents);
 }
 if(shorts.some(v=>v.quantity)){
  // Do not include the free and committed portion of a short twice.
  for(const v of shorts){
   if(!v.quantity)continue;
   const mark=market(v.symbol,v.quantity);
   assets.add('bookShortProceedsCents',v.proceedsCents);
   assets.add('bookShortCollateralCents',v.collateralCents);
   liabilities.add('bookShortCoverCents',mark);
   pnl(mark===null?null:v.proceedsCents-mark);
  }
 }
 for(const o of escrow){
  if(o.intent==='short'){assets.add('orderShortEscrowCents',o.reserved_cash);continue;}
  const lots=obLotState(o);
  if(o.side==='buy'){assets.add('orderBuyEscrowCents',o.reserved_cash);continue}
  const p=obLotsPosition(lots),mark=market(o.symbol,p.quantity);assets.add('orderSellMarketCents',mark);pnl(mark===null?null:mark-p.costCents);
 }
 assets.add('creditExtraCents',margin.creditExtra);assets.add('sblExtraCents',margin.sblExtra);
 for(const l of margin.lots){
  const mark=market(l.symbol,l.quantity);liabilities.add('accruedInterestCents',l.interest);
  switch(l.kind){
   case 'financed':assets.add('financedMarketCents',mark);liabilities.add('financePrincipalCents',l.loan);pnl(mark===null?null:mark-l.basis-l.interest);break;
   case 'marginShort':assets.add('marginShortCollateralCents',l.collateral);assets.add('marginShortProceedsCents',l.basis);liabilities.add('marginShortCoverCents',mark);pnl(mark===null?null:l.basis-mark-l.interest);break;
   case 'borrowed':assets.add('sblBorrowedMarketCents',mark);assets.add('sblCollateralCents',l.collateral);liabilities.add('sblBorrowedReturnCents',mark);pnl(mark===null?null:-l.interest);break;
   case 'borrowShort':assets.add('sblCollateralCents',l.collateral);assets.add('sblShortProceedsCents',l.basis);liabilities.add('sblShortCoverCents',mark);pnl(mark===null?null:l.basis-mark-l.interest);break;
   default:throw Error('unknown credit lot');
  }
 }
 for(const p of daytrades){
  const mark=market(p.symbol,p.quantity);assets.add('daytradeCollateralCents',p.collateral_cents);assets.add('daytradeProceedsCents',p.proceeds_cents);liabilities.add('daytradeCoverCents',mark);pnl(mark===null?null:p.proceeds_cents-mark);
 }
 const knownAssetsCents=assets.known(),knownLiabilitiesCents=liabilities.known(),totalAssetsCents=assets.missing.size?null:knownAssetsCents,totalLiabilitiesCents=liabilities.missing.size?null:knownLiabilitiesCents,complete=totalAssetsCents!==null&&totalLiabilitiesCents!==null;
 return {version:1,revision:a.revision,asOf:now,complete,assets:assets.fields(),liabilities:liabilities.fields(),totalAssetsCents,totalLiabilitiesCents,netEquityCents:complete?bsSigned(totalAssetsCents-totalLiabilitiesCents):null,knownAssetsCents,knownLiabilitiesCents,knownNetEquityCents:bsSigned(knownAssetsCents-knownLiabilitiesCents),knownUnrealizedCents:hasPnl||!unknownPnl?unrealized:null,missing:[...assets.missing,...liabilities.missing],missingSymbols:[...missingSymbols],unrealizedCents:unknownPnl?null:unrealized};
}
async function balanceSheetSnapshot(env,k,a,quotes,now,snapshot){
 const escrow=await obOpenOrders(env,k);
 const shorts=await obShorts(env,k,escrow,quotes);
 const mr=await env.DB.prepare('SELECT state_json FROM paper_margin_state WHERE account_id=?').bind(k).first(),stored=pmState(mr?.state_json),margin=stored.lots.length?pmAccrue(stored,now):stored;
 const daytrades=await dtPositions(env,k);
 const evaluate=marks=>bsValue(a,marks,now,escrow,shorts,margin,daytrades);
 const sheet=evaluate(quotes);
 if(!sheet.complete){
  const trialMarks=await bsTrialPrices(env,sheet.missingSymbols,now,snapshot);
  if(trialMarks.length){
   const marks=quotes.map(q=>{
    const trial=trialMarks.find(v=>v.symbol===q.symbol);
    return q.cents==null&&trial?{symbol:q.symbol,cents:trial.priceCents}:q;
   });
   sheet.estimate={...evaluate(marks),trialMarks};
  }
 }
 // All mutation paths affecting the balance sheet increment the same account revision.
 // Reject a mixed-time snapshot instead of pretending stale assets match new cash.
 const latest=await env.DB.prepare('SELECT revision FROM paper_accounts WHERE account_id=?').bind(k).first();
 if(!latest||latest.revision!==a.revision)throw paperIssue('帳戶正在變動，請重新更新資產',409);
 return sheet;
}

const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers});
async function keyMatches(req,env){
 const raw=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9_-]{43}$/.test(raw)||!(/^[a-f0-9]{64}$/.test(env.PUBLISH_KEY_SHA256||"")))return false;
 const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw.slice(7))));const expected=env.PUBLISH_KEY_SHA256;let diff=0;for(let i=0;i<32;i++)diff|=digest[i]^parseInt(expected.slice(i*2,i*2+2),16);return diff===0;
}
export default {async fetch(req,env,ctx){
 const {origin,pathname:path}=new URL(req.url);
 // The original production deployment consumes the same reference as the
 // combined Worker. Do not mutate bindings shared across requests.
 env={...env,NATIVE_MARKET:true};
 if(req.method==="GET"&&path==="/book")return new Response(PUBLIC_BOOK_PAGE,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});

 if(req.method==="GET"&&path==="/practice")return new Response(PRACTICE_PAGE,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
 const issuer=await issuerRoutes(req,env,path);if(issuer)return issuer;
 const book=await orderbookRoutes(req,env,path);if(book)return book;
 const migration=await paperMigrationRoutes(req,env,path);if(migration)return migration;
 const credits=await paperCreditRoutes(req,env,path);if(credits)return credits;
 const margin=await paperMarginRoutes(req,env,path);if(margin)return margin;
 const dt=await daytradeRoutes(req,env,path);if(dt)return dt;
 const paper=await paperRoutes(req,env,path);if(paper)return paper;
 const recognition=await recognitionRoutes(req,env,path);if(recognition)return recognition;
 const holder=await holderRoutes(req,env,path);if(holder)return holder;
 if(req.method==="GET"&&(path==="/"||path==="/stock/NAGI"||path==="/stock/NAGIR"))return new Response(PAGE,{headers:{"content-type":"text/html; charset=utf-8","x-content-type-options":"nosniff","cache-control":"no-store","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"}});
 if(req.method==="GET"&&path==="/api/market"){try{if(paperNativeEnabled(env))return json(await readGlobalQuoteData(env,"market"));const row=await env.DB.prepare("SELECT synced_at,payload FROM market_feed WHERE id=1").first();return json(row?{syncedAt:row.synced_at,feed:JSON.parse(row.payload)}:{syncedAt:null,feed:null})}catch{return json({error:"資料暫不可用"},503)}}
 if(req.method==="POST"&&path==="/api/publish"){
  if(!await keyMatches(req,env))return json({error:"unauthorized"},401);
  try{let bytes=0;const reader=req.body?.getReader();if(!reader)return json({error:"invalid body"},400);const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>260000){await reader.cancel();return json({error:"body too large"},413)}chunks.push(value)}const b=new Uint8Array(bytes);let off=0;for(const c of chunks){b.set(c,off);off+=c.length}const feed=cleanPublicFeed(JSON.parse(new TextDecoder().decode(b))),now=Date.now();if(feed.quoteAt>now+120000||feed.observedAt>now+120000)return json({error:"future data"},400);
  await env.DB.prepare("INSERT INTO market_feed (id, quote_at, synced_at, payload) VALUES (1,?,?,?) ON CONFLICT(id) DO UPDATE SET quote_at=excluded.quote_at,synced_at=excluded.synced_at,payload=excluded.payload WHERE excluded.quote_at>=market_feed.quote_at").bind(feed.quoteAt,now,JSON.stringify(feed)).run();return json({ok:true});
  }catch{return json({error:"invalid feed or unavailable storage"},400)}
 }
 return json({error:"not found"},404);
}};

// Scheduled read-only post-migration verification. No client-facing route,
// credential, user data, or grant request. The public health flag is boolean.
export async function verifyInstitutionReads(db,owner){
 const env={DB:db,BOOK_MARGIN:'active',BROKER_OWNER:owner};
 const {bySymbol}=await capitalSnapshot(env,null,false,true);
 if(!PAPER_SYMBOLS.every(s=>bySymbol[s].reconciled))return false;
 const page=await creditPage(env,'');if(!page.rows.length||page.identityUnavailable)return false;
 const rows=await rosterRows(db,'SELECT account_id,balance_cents,realized_cents,revision,positions_json FROM paper_accounts WHERE account_id>? AND account_id<>? ORDER BY account_id LIMIT ?', '',BROKER_ACCOUNT_ID,1000);
 const orders=await rosterRows(db,obSelect+"WHERE o.status='open' AND o.account_id<>?",BROKER_ACCOUNT_ID);
 const locks=rosterLocks(orders);
 for(const row of rows)rosterItem(row,locks.get(row.account_id),null,null,{});
 const who=await creditAccount(env,owner,true);
 const lookup=await creditLookup(env,owner,crypto.randomUUID());
 return !!who&&!!lookup.account&&Array.isArray(await creditHistory(env,owner));
}

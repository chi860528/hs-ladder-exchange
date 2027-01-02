## V33.4 撮合與信用規則

- 六檔按台北時間逐月更新。已報價的商品要有當月有效天梯觀測才能按行情委託。尚未取得首筆價格且確認當季資料有效時，撮合簿另開試撮。皓賢正2 以 54.08 為基準，其他五檔為 100，限價上下 5% 並向內取整至分。試撮不是天梯行情，不提供信用估值。失聯或報價過期不會重新開放試撮。首筆有效行情抵達後停止接受舊試撮確認，原有未成交單可撤銷。
- 六檔撮合簿的開空免持股與逐戶授信。每檔未回補和待成交空單合計上限 10 萬股，另有單筆金額限制。開空掛單時預留限價 × 股數的 100% 自有保證金。若成交價較高，成交前必須能夠補足差額。成交後另鎖定賣款。買進回補只預留超過對應賣款及保證金的差額，回補成交時按成交股數結算。執行 `node worker/test-trial-round.mjs` 與 `node worker/test-short-round.mjs` 可驗證試撮及開空回補。
- 離線環境採用 15 份基礎移轉檔。正式站在原有業務表之外，另保存開空保證金異動及首次補提收據。離線環境由空白 SQLite 自動依序建表。此套件不含正式資料庫綁定。

- 舊式現股當沖專區須同時核准個人信用戶及開放該商品，才能新增先賣後買。先賣後買保留獨立的全額擔保與商品上限，不扣減融資、融券、借券額度。預覽與確認間若核准版本改變，須重新試算。信用戶或商品停用後，有效報價及可用金額足夠即可重新試算回補。
- 還清同一類別最後一筆部位時，可以用本次解鎖的追加擔保清償。仍有同類部位時不能提前解鎖。最終可用餘額不足則保留原部位及擔保。
- 新發行的股票在原持倉批次上記錄來源，賣出不計入當日先買後賣。既有未標記批次維持原紀錄，不推測來源。券商名冊會核對持倉及掛單版本，若持續變動則提示重新整理。
- 股東登入設定缺少 Client ID 時，雲端拒收不完整的名冊並保留前次版本。授權設定仍由原管道提供。只有公開撮合簿的匿名 GET 成功回應允許全球行情站跨站讀取。
- 在本目錄執行 `python3 build.py` 建置，使用 Node.js 24 執行 `worker` 下所有 `test-*.mjs`。可用 `node worker/test-daytrade.mjs`、`node worker/test-margin.mjs` 分別驗證授信變動與補繳後全額清償。建置只在暫存副本進行，正式部署另行處理。

以下為早期版本設計紀錄。舊介面已整合，無須重複注入。

# V31 交易所符文石：免費模擬信用交易
**非實際融資融券、非 Blizzard 符文石、非 Twitch 忠誠點數、非現金、不可兌換獎品或借用任何觀眾資產。** 所有報價係官方天梯衍生的虛擬商品參考價，並非證交所成交。

## TWSE 參考與虛擬規則
- 信用交易參考 [臺灣證券交易所投資人知識網](https://academy.twse.com.tw/page/library/trade/9.html)：融資本金最高相當於參考成交金額 60%，自備至少 40%（另扣虛擬費用）；融券鎖定全部虛擬賣款、另繳至少賣款 90% 保證金。整戶信用比率＝（融資股市值＋融券賣款及融券保證金＋信用額外擔保）÷（融資本金＋融券當前市值）×100%，維持 130%。
- 借券參考 [證交所借券交易說明](https://academy.twse.com.tw/page/trading/10.html)：另立虛擬借券池，初始現金擔保 140%、維持 120%。借券未賣份額與賣出後欠付份額分開；先借後才能用借券賣出；先買回並歸還曾賣批次或直接歸還未賣批次。虛擬借券賣款鎖定至回補，不算可再使用資金，僅借券擔保金計入 SBL 維持率（不含鎖定賣款）。單帳戶每商品信用部位上限 100,000 股，無真實觀眾資產或證券來源。
- 維持率新鮮有效行情不足會列為未知，不取零、不偽造市價；低於門檻或參考到期仍欠付，禁止增加風險（包含一般現股新增買進、借券、融資及信用賣出；同帳戶當沖模組另有逾期防呆）。仍可補繳或在有效行情下減倉。已在手且未賣之借券歸還、補繳不是價格交易，不需有效價也不產生虛擬成交價。無資金支付回補差額或行情無效時，不自動平倉，保留未清部位、待人工風險檢視。
- 模擬追繳：首次風險檢查取得有效不足行情才記錄通知；兩個台北模擬營業日（週一到週五，**不套用真實交易所假日**）為參考補繳期，額外擔保自可用餘額鎖入至該類部位全部解除。每日風險隊列僅最近已記錄不足／參考到期，非所有帳戶即時行情掃描。市場停滯、已過期不自動推定結清。
- 參考期限採自原始借款／借券時間起六個月台北日曆（月底按當月末日夾限）；未實作展延、自動強制平倉、融資現金償還後轉現股或擔保品提領等完整實務。相反方向實現透過獨立還款、回補、歸還動作。融券及借券賣出**不是現股賣先買後當沖**，不依台北同日下單逕自強制回補；現股當沖由獨立模組／日終未沖銷負債處理。
- **虛擬費用**：參考成交金額 × 0.1425%，每委託進位至一分虛擬點；不另套真實稅額。融資年單利 6%、融券與借券年單利 3%；利息按持續本金或原借入參考金額 × 年率 ÷365，每批每個完整24小時進位一分、未完成區間不扣；從存留且可驗證伺服器時間計時，不憑缺漏行情或推估時間計息，遺失/未來時間戳拒絕交易。還款/歸還分批採 FIFO，成本、本金、擔保、未繳利息按股數比例整分取整，最後一批吸收餘數，所有現金及負債均整數分。利息不複利；每批整分進位可能造成虛擬尾差。
- 所有新商品與信用類別預設停用，連正股也需券商明確核准才開放。

## 檔案與合併方式（勿覆蓋其他代理的更新）
- 新增 `drizzle/0005_paper_margin.sql`（純 schema，無初始資料 INSERT）、`worker/paper-margin.mjs`、`worker/test-margin.mjs`、`worker/margin-panel.{css,html,js}`、`inject-margin-ui.py`。
- 將 `build.py` 的 Worker 串接增加 `(p/'worker/paper-margin.mjs').read_text()+'\n'+`，可放在 paper.mjs 後、handler.mjs 前。
- 在 `worker/handler.mjs` 的泛用 `paperRoutes` 前插：
  `const margin=await paperMarginRoutes(req,env,path);if(margin)return margin;`
- `worker/paper.mjs` 的 `paperPlan(env,a,input,q,now)` 起始加入：
  `if(input.side==='buy'||input.side==='reverse')await paperMarginGuard(env,a.account_id,now);`
  或對應其他分支的現股增加風險條件；保留 daytrade 模組的未回補防呆。
- `paperAccountView` 已取得 `a` 和產品 `quotes` 後，於 activated 回應加入：
  `...await paperMarginAssets(env,k,a.revision,quotes,now),`
  回傳 `marginEquityCents`（持股市值及鎖定擔保／賣款扣負債、利息的淨值）、`marginUnrealizedCents`（未實現及待付利息）。無部位零，未知估值 null。因其他操作使 revision 不符時亦回 null，不錯把缺值當零。
- 在持股頁 `paperRender(s)` 的總資產與未實現損益計算加入 margin 欄位及另一模組 daytrade 欄位；任一必需欄位 null 顯示「待估」，不可把未知信用淨值算成 0。
- 執行 `python inject-margin-ui.py`，在原持股頁插入獨立信用票券 UI，要求目前頁面保留 `<h3>模擬持倉</h3>` 位置、paperRender/paperFetch/clearPaperSession/paperState 等接口。若主代理已調整標題，更新 injector anchor，非覆蓋 holders.html。UI 具 130%/120% 維持率、利息淨資產、追繳/到期提示、每筆預覽確認、模擬信用部位及交易紀錄。使用同一有效 viewer token，登出清除記憶體。
- 同帳戶現股、券商授予、信用、當沖通用 `paper_accounts.revision` 和餘額 CAS。信用用 `last_order_id='margin:'+UUID`，風險記錄用 `margin-risk:`，不混同基本訂單。信用部位表及逾期/委託紀錄另立 append-only。跨模組防呆共享 `paperMarginBlocksRisk(env,k,now)` 和選擇性 `daytradeHasOverdue(env,k,now)`。

## 私人券商控制
全部路由需既有 publisher 管理碼，不能給觀眾：
- `GET /api/paper/margin/policy`: `{policy:{NAGI,NAGIR,NAGI2}}`，內含 `symbol,financing,margin_short,borrow,revision,updated_at`。缺資料為全關閉 revision=0。
- `POST /api/paper/margin/policy`: JSON `{symbol,revision,financing:boolean,margin_short:boolean,borrow:boolean}`。請求 Origin 必須始於正式 public site origin 完整相同值，及 `Authorization: Bearer …`。授權後 lazy 建立預設全關閉的 row，再 CAS 更新，舊 revision 409。不可略過明確核准。
- `GET /api/paper/margin/risk-queue?after=<nextAfter>`: 分頁掃最多100帳戶，回傳 `{items,nextAfter,asOf,note}`，items 中包含 pseudonymous 64-hex `accountRef,revision,updatedAt,status,notices,matured`；不公開真實 ID，不含自主撤單／強制處分路由。隊列僅已記錄追繳及參考到期，未確認即時估值。

## 測試及部署
本副本只用本機 SQLite D1 介面與 synthetic 令牌，不連真實 Twitch 或實際帳戶。先建 schema 才整合新版 Worker。不要直接提交/覆蓋正式站，不先啟用任何資格。
```
python build.py
node --test worker/test-margin.mjs
node worker/test-paper.mjs
```
舊 test-paper.mjs 的模擬 DB migration 列表需加入 0005_paper_margin.sql（其他實際合併的 0004/0006 同理）。完成驗證後可依主人核准進行正式分支發佈。

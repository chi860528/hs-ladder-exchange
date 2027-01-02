# V34.0.0 整合審查

本文保留移植階段的測試結果。現行版本、OBS 及部署請見[發布指南](https://github.com/chi860528/hs-ladder-exchange/blob/103977a3c84d88306bd41b1dd76016ba6df649e7/docs/release.md)。

2027-01-02 · 測試分支 `v34-integration` · [完整程式差異](https://github.com/chi860528/hs-ladder-exchange/compare/dc8e64f359eb2f7b478b8441ecf4e32f10a05154...626838f2f07cfab37aa9e3f90b31b626d6ec5c34) · [逐檔清單](v34-files.md) · [原始 PR #1](https://github.com/chi860528/hs-ladder-exchange/pull/1)

基準為 [V33.14.0 的 world-market-v1](https://github.com/chi860528/hs-ladder-exchange/tree/dc8e64f359eb2f7b478b8441ecf4e32f10a05154)。核心採用 [lamb-liver 的重構](https://github.com/lamb-liver/hs-ladder-exchange/tree/64d8ccf639cedd6903dade02b8f9c83896c6fb8c)，在此架構上補入 V29 計價、平倉、正 2 與六檔應援。PR 的原基準是 V26。此分支依功能移植，保留來源對照，不會把 PR 標成已合併。上面「完整程式差異」止於程式提交，最後一個提交只增加本頁及逐檔清單。

## 建議審查順序

| 提交 | 建議先讀 | 應驗證的行為 |
|---|---|---|
| [404946b](https://github.com/chi860528/hs-ladder-exchange/commit/404946bfe9eb8ac9a82ecb4ff43786e56b25c5b7) | [交易日誌](../stream/transaction-journal.mjs)、[儲存](../stream/store.mjs)、[公開同步](../stream/public-sync.mjs) | 多檔更新先記錄完整意圖，成功後才能發布。重啟遇到衝突要停止，不能覆寫其他版本。 |
| [26ddd16](https://github.com/chi860528/hs-ladder-exchange/commit/26ddd16e0d34da0e6213a7e06ec933a0fcdc43a4) | [應援規格](../world-market-v1/worker/support-contract.mjs)、[送出及回讀](../world-market-v1/worker/support-client.mjs)、[快照驗證](../world-market-v1/worker/support-snapshot.mjs) | 六檔各自計票。檢查過期、重送、錯檔、重新配對及停用後的舊回應。 |
| [626838f](https://github.com/chi860528/hs-ladder-exchange/commit/626838f2f07cfab37aa9e3f90b31b626d6ec5c34) | [共用引擎](../stream/market-core.mjs)、[模型註冊](../stream/model-registry.mjs)、[季別與查榜](../stream/rank-search.mjs)、[交易執行](../stream/order-execution.mjs) | 這是最後運行的版本。採集中收到票，採集完成後要沿用最新票數。上一季的報價不能用來認列新季兌換。 |

## 現在由哪裡執行

- **共用引擎**　Windows 的 Twitch 入口直接呼叫 `stream/market-core.mjs`。GitHub 根目錄的 [開發預覽](../stream/market-engine.mjs) 只處理表單、讀寫與連線狀態，也呼叫同一份引擎。舊模型仍用於歷史回放。現行流程透過 [market-projector](../stream/market-projector.mjs) 和 [flow-v29](../stream/flow-v29.mjs) 計價，讀取同一時點的持股與應援。
- **帳本與損益**　[原始事件](../stream/ledger-core.mjs)、[FIFO](../stream/lots.mjs)、[平倉](../stream/close-planner.mjs)、[轉倉](../stream/switch-planner.mjs)、[帳戶估值](../stream/account-performance/) 分工。保留原始事件順序、已平倉股數、認股收據和認列後成本。正 2 持股與應援分開存放。
- **換季與資料品質**　先查各服第一頁，後續查詢鎖定季別、限制頁數，拒絕重名和跨季誤配。AP 仍在成分內時，斷線不能觸發換季。已驗證 AP 新季但選手未上榜時，可用同季其他有效成分報價。新季有效空榜與連線失敗分開處理。
- **六檔與 OBS**　NAGI、NAGIL、NAGIR、JS5、SHAXY、TW10 共用規格。Windows 收到正式有效票後等待約 350 毫秒合併送出，另保留 20 秒週期補送。這兩個時間不保證外部延遲。全球站維持 5 分鐘採集天梯、1 分鐘行情及造市檢查，介面票數可以先於報價更新。正 2 的票不計入正股。六檔 OBS、券商操作、Twitch 配對與啟動備份由另附的 Windows 套件接入。
- **頁面**　[Worker](../worker/worker.mjs) 依路由呼叫服務。[五支共用圖表](../public/scripts/) 由 [本機頁面組裝器](../stream/views/local-pages.mjs) 載入。全球站沿用 V33.14.0 的縮圖、分時預設與當沖資格說明。根層同名市場模組轉接至 [全球站](../world-market-v1/worker/)，避免維護兩套商品邏輯。
- **資料邊界**　根目錄預覽預設使用 `.nagi-local-v34-preview`，只接精簡帳本。勿將 `NAGI_DATA_DIR` 指向主播的實際資料。Windows 程式仍會使用原配對及原資料位置，請先用「一鍵回歸檢查.cmd」。有未完成日誌要先用同版復原，保留原件、停止其他寫入程序，勿直接降版或匯入。
- **素材及基準**　PR 的個人頭像與歷史名次樣本未帶入。預覽以 HS 字樣呈現，沒有可靠資料或快取時回應 503。全球站原有的 `worker/generated.mjs` 資料快照保留在原版本。可重建介面檔以暫存建置逐位元組核對。[原交接紀錄](refactor-handoff.md) 的 PNG、樣本與目錄說明屬當時版本。

## 重現驗證

以 Node.js 24 在分支根目錄執行。第一行可獨立完成，不需 Twitch 憑證。後三行需要已備妥的可信來源副本，路徑均指向程式原始碼。

```sh
npm run verify:integration
node scripts/compare-baseline.mjs ../V33.14.0-repository
node scripts/compare-current.mjs ../V33.14.0/正式串接
node scripts/check-shared-core.mjs ../V34.0.0/正式串接
```

| 驗證範圍 | 結果 |
|---|---|
| [並行兌換](../stream/six-product-engine-test.mjs) 與 [換季](../stream/season-confirmation-test.mjs) | 同一輪查榜中六檔各送兩次相同事件，各記一票。寫入失敗不發送。跨月待報價事件只在新季認列一次。 |
| [復原](../stream/market-transaction-test.mjs) 與 [預覽隔離](../stream/desktop-boundary-test.mjs) | 根目錄 15 個程序中斷點、重啟、寫入失敗與重送通過。Windows 套件另測 21 個中斷點及 8 種異常日誌。 |
| [模組](../scripts/dependency-audit.mjs) 與全球站 | 270 份 JS 模組，未見缺檔或循環依賴。全球行情 216 項與額外 10 項測試通過。已標記的歷史審查節錄不屬啟動程式。 |
| [歷史模型](../scripts/compare-baseline.mjs) 與 [現行模型](../scripts/compare-current.mjs) | 分別 2,280 與 12,600 項模擬比較一致。覆蓋遷移、認股、價格、應援、FIFO、跨日、跨週及跨季。 |
| [跨版本共用清單](../scripts/shared-core.json) | 81 份相同內容，另 2 份由全球站來源加上產生註解。檢查器比對 83 份程式與靜態檔，沒有讀取操作人帳本。 |

Windows 套件的完整驗證由根目錄執行 `node 開發備份/verify-release.mjs`，另需 Python 3。測試環境為 Linux、Node.js 24、Chromium，使用合成事件和暫存帳本。Windows 實機斷電、真實 Twitch 兌換、OBS 實機及正式交易未驗證。正式站未部署，未改動名冊、持股、委託或資料庫。

## PR #1 來源對照

下列為原作者的 17 筆提交，對照本分支請參閱[逐檔清單](v34-files.md)。

- [c72173b](https://github.com/lamb-liver/hs-ladder-exchange/commit/c72173b7914478f3054d2231b18e8166d115f95f)　Refactor account performance into scoped valuation modules
- [4554072](https://github.com/lamb-liver/hs-ladder-exchange/commit/4554072d47d86389c34e28d13d36cf4a0d8619bf)　Separate season bridge transactions and quote fallback
- [93116f8](https://github.com/lamb-liver/hs-ladder-exchange/commit/93116f853d6680b58fc9b975770dacb275eaa158)　Share flow pricing math and isolate V22 migration calibration
- [6f49896](https://github.com/lamb-liver/hs-ladder-exchange/commit/6f49896f930c82985c847a72c45f17fd9f426747)　Extract market projection, version strategies, and event settlement
- [7b65852](https://github.com/lamb-liver/hs-ladder-exchange/commit/7b65852f0f3273541dd3de5c5fcf84af37ed858f)　Extract Worker static assets and direct leaderboard services
- [b1d0f5e](https://github.com/lamb-liver/hs-ladder-exchange/commit/b1d0f5e011fe54ca20d3ef02797ce2a66055453c)　Separate ledger write model, quote rules, and lot planning
- [60494eb](https://github.com/lamb-liver/hs-ladder-exchange/commit/60494eb9223e7915e73313bed862090dbba77d28)　Separate administrator projection, rendering, and holder encryption
- [67d3888](https://github.com/lamb-liver/hs-ladder-exchange/commit/67d3888c393396dd0aed36a125a95b9778cf38a0)　Isolate Twitch host storage, authorization, market engine and sync
- [ad76602](https://github.com/lamb-liver/hs-ladder-exchange/commit/ad76602a6966d644f4ba0dd84f267f47071313d5)　Wire consumers to shared quote, ledger and Taipei time primitives
- [96e2cf7](https://github.com/lamb-liver/hs-ladder-exchange/commit/96e2cf754525ac86f1b38e458a1ce8a52f175031)　Separate sentiment ledger and model; reuse breadth projection inputs
- [27eb493](https://github.com/lamb-liver/hs-ladder-exchange/commit/27eb4931e8913027c423b1ee4ba79c85e9741c43)　Inject operation clocks and isolate market engine form inputs
- [0cac9ee](https://github.com/lamb-liver/hs-ladder-exchange/commit/0cac9ee6239ebc006a8915a49af0b98ca722fd1e)　Reuse strict lot replay across query-scoped projections
- [32a5bab](https://github.com/lamb-liver/hs-ladder-exchange/commit/32a5bab5960385b115005cb10705bf8b96b8f1f1)　Unify market statistics and synchronize coherent read snapshots
- [01ce724](https://github.com/lamb-liver/hs-ladder-exchange/commit/01ce724010921d908825610735f6794c1d97e883)　Share leaderboard provider and reject ambiguous rank observations
- [715040a](https://github.com/lamb-liver/hs-ladder-exchange/commit/715040ad4c3a38ba13594b1099cd8ea1d8fd03af)　Share canonical chart scripts and local page rendering
- [593b29e](https://github.com/lamb-liver/hs-ladder-exchange/commit/593b29e04435773babc91e6c984fddbf39aa2570)　Recover multi-file market commits through a durable intent journal
- [64d8ccf](https://github.com/lamb-liver/hs-ladder-exchange/commit/64d8ccf639cedd6903dade02b8f9c83896c6fb8c)　Document refactor contracts and reproducible upstream handoff

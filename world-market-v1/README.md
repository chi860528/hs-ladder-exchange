# 爐石全球交易所全球行情服務

正式 Worker 為 hs-global-indices，入口在 [worker/handler.mjs](worker/handler.mjs)。版本由 [release.json](../release.json) 管理。詳見[發布流程與六檔 OBS 來源](../docs/release.md)。

在儲存庫根目錄使用 Node.js 24 執行 `npm run verify:integration`。隔離建置會檢查公開頁、券商頁與 OBS 的產物。只變更 OBS 時可單獨執行 `node world-market-v1/worker/build-ticker.mjs` 再跑測試。

- `data/` 存放既有名冊及初始快照。當季名次必須由官方回應確認。
- `worker/season.mjs` 管理台北月界線與應援效期。`worker/collector.mjs` 採集天梯，報價每分鐘更新，天梯每五分鐘採集。
- `worker/support-view.js` 和 `worker/public-book-panel.js` 分別讀取人氣與撮合簿。缺資料時保留狀態提示，避免冒充零票或零成交。
- 正式環境沿用 DB、TRADE_DB 與既有授權。一般畫面更新不執行資料庫初始化或帳本重置。

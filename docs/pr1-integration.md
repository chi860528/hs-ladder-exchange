# V34.1.1 · PR #1 的設計如何延續

本次合併以 [V34.1.0](https://github.com/chi860528/hs-ladder-exchange/commit/103977a3c84d88306bd41b1dd76016ba6df649e7) 和 [lamb-liver 的原始分支](https://github.com/lamb-liver/hs-ladder-exchange/commit/64d8ccf639cedd6903dade02b8f9c83896c6fb8c) 為兩個父提交。共同基底是 V26 的 `f1a4c41`。[PR #1](https://github.com/chi860528/hs-ladder-exchange/pull/1) 的 17 個提交保留原作者和原始 SHA。先讀[原設計與行為契約](refactor-handoff.md)，再查看[第一次移植的變更](v34-integration.md)。

## 寫程式時從哪裡開始

| 修改需求 | 應從哪個模組開始 | 必須維持的行為 |
| --- | --- | --- |
| 報價和應援 | [model-registry](../stream/model-registry.mjs)、[market-projector](../stream/market-projector.mjs) | 同一次計算用同一時間點的帳本、行情和票數。衍生商品各自套用應援。舊模型可重播。 |
| 平倉、換倉、績效 | [lots](../stream/lots.mjs)、[switch-planner](../stream/switch-planner.mjs)、[account-performance](../stream/account-performance/) | 先按持股批次與時間處理數量，再由唯讀報表估值。單人和全體查詢對同一帳戶的數字一致。 |
| 換季與查榜 | [season-bridge](../stream/season-bridge.mjs)、[leaderboard-query](../worker/leaderboard-query.mjs) | 先核對賽季和資料完整性。過期頁不提供新報價，待認列事件等有效行情。 |
| 兌換與重啟 | [market-core](../stream/market-core.mjs)、[transaction-journal](../stream/transaction-journal.mjs) | 跨檔寫入完成後才發布結果。復原重放已記錄的檔案內容，避免二次成交。 |
| 畫面與外部服務 | [本機頁面](../stream/views/local-pages.mjs)、[公開查榜](../worker/player-locator.mjs)、[全球站入口](../world-market-v1/worker/handler.mjs) | 入口處理請求、格式與服務綁定，計算交給既有模組。開發預覽、主播端與正式全球站的資料來源要分清楚。 |

## 這次如何處理分歧

以 PR #1 對 V26 的 134 個變更項目為準，按新路徑核對。94 個檔案保留相同內容，38 個採整合版，另外 2 個為未放入現行版本的頭像和歷史名次樣本。原本搬移的 5 個圖表檔沿用共用來源，舊位置已移除。想查個別差異可直接比對兩個版本的指定路徑。

- **帳務與行情**沿用分層計價、估值和交易規劃，保留 V29、平倉、獨立應援、主播與開發資料隔離。寫入日誌抽成共用模組，檔案白名單及格式驗證留在各入口。
- **查榜**修正未指定賽季時可能採用舊季提示頁的問題。開發預覽和主播端共用一次查詢內的季別、頁次驗證與重複請求合併。公開查詢維持一般最多五頁、掃描最多三頁的上限。當季查詢把首頁算入上限，指定歷史賽季可直接從提示頁開始。新季前三頁完整核對後下一輪從第四頁繼續。輪掃缺頁時保留進度。正式全球站的三服採集排程另由全球站管理。
- **資產與頁面**使用合成 PNG 驗證快取與 MIME，不依賴個人頭像。保留現行即時圖表、空榜與斷線提示。無法取得可靠資料時不以歷史名次填值。

## 如何重現

在儲存庫根目錄使用 Node.js 24。測試使用合成帳本及模擬的上游回應。

```sh
node --test stream/season-lookup.test.mjs stream/fifo-reporting.test.mjs
node stream/rank-provider-refactor-test.mjs
node stream/market-transaction-test.mjs
npm run verify:integration
```

[查榜測試](../stream/season-lookup.test.mjs) 涵蓋跨季、首頁異常、部分缺頁及搜尋預算。[帳務測試](../stream/fifo-reporting.test.mjs) 核對兩個觀眾的部位、FIFO、先後平倉及報表唯讀性。原始 55 項檢查指令全部保留，頭像、主播同步欄位與查榜順序按現行契約驗證。

跨版本抽驗另外以 PR #1 的儲存程式建立三檔異動，在第一檔已寫入時中斷，改用本版連續啟動兩次。三檔內容均符合原日誌，第二次沒有重複寫入帳務。此測試只模擬程式中斷。

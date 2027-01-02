# V34.4.0 發布與驗收

[三服成分共同計價](v34.3.0.md) · [Windows 全入口修正](v34.2.1.md)

[當季即時等權與中性入榜](v34.2.0.md)

[本版修正與乾淨 clone 重建](v34.1.2.md)

[PR #1 整合與跨版本測試](pr1-integration.md) · [自 V34.1.0 起的檔案差異](https://github.com/chi860528/hs-ladder-exchange/compare/103977a3c84d88306bd41b1dd76016ba6df649e7...main)

[正式站](https://hs-global-indices.chi860528.workers.dev/) · [版本](https://hs-global-indices.chi860528.workers.dev/api/release) · [服務健康狀態](https://hs-global-indices.chi860528.workers.dev/health) · [V33.14.0 起的差異](https://github.com/chi860528/hs-ladder-exchange/compare/dc8e64f359eb2f7b478b8441ecf4e32f10a05154...main)

## 審查索引

| 範圍 | 原始碼與檢查 |
| --- | --- |
| 交易與行情重構 | [lamb-liver 的 PR #1](https://github.com/chi860528/hs-ladder-exchange/pull/1) 以 V26 為基準。V34 在 V33.14.0 上移植並延伸。[移植紀錄](v34-integration.md)與[逐檔對照](v34-files.md)涵蓋計價、帳本、重啟復原、持股、換季及應援。 |
| 六檔 OBS | [共用網頁](../world-market-v1/worker/ticker.html)、[產生器](../world-market-v1/worker/build-ticker.mjs)、[行情快照](../world-market-v1/worker/overlay.mjs)、[回歸測試](../world-market-v1/worker/overlay-six.test.mjs)。雲端與 Windows 主播版共用同一份網頁。 |
| 統一版本 | [release.json](../release.json)、[版本檢查](../scripts/verify-release.mjs)、[隔離重建](../scripts/check-market-build.mjs)、[主播版共用檔案](../scripts/shared-core.json)。版本端點的 baseCommit 表示整合基準。實際部署提交請查 Workers Builds。 |
| 部署影響 | 沿用既有 Worker、D1 綁定、排程、名冊與初始快照。這次不執行資料庫遷移。個人登入及交易寫入另外以隔離帳本測試。 |

## OBS 瀏覽器來源

| 畫面 | 來源 | 寬 × 高 |
| --- | --- | --- |
| 六檔雙欄 | [grid](https://hs-global-indices.chi860528.workers.dev/overlay?layout=grid) | 490 × 183 |
| 六檔直排 | [overlay](https://hs-global-indices.chi860528.workers.dev/overlay) | 245 × 366 |
| 皓賢三檔 | [classic](https://hs-global-indices.chi860528.workers.dev/overlay?view=classic) | 245 × 183 |
| 賊克、薛喜、台灣 Top10 | [extra](https://hs-global-indices.chi860528.workers.dev/overlay?view=extra) | 245 × 183 |
| 正 2 單檔 | [NAGIL](https://hs-global-indices.chi860528.workers.dev/overlay?instrument=NAGIL) | 245 × 61 |

原先使用 245 × 183 的來源請調整尺寸或指定三檔模式。正 2 與正股時間不符時，只短暫保留同日同季的已確認末筆，最久 100 秒，並標示待同步。試撮的 100.00 是參考值。應援監聽、已驗證的兌換及重新計價要分開核對。

## 發布順序

1. 從 main 開分支。更新 release.json 及對應的套件、畫面與主播版本。改 OBS 時編輯共用網頁並執行 `node world-market-v1/worker/build-ticker.mjs`。勿手動改產物。
2. 在乾淨的 Node.js 24 環境執行 `npm run verify:integration`。若同時發行 Windows 套件，另執行 `npm run verify:desktop -- "/path/to/正式串接"` 和套件內的 `node 開發備份/verify-release.mjs`。測試僅使用隔離資料。
3. 開 PR 到 main。確認測試涵蓋最新提交、比較正式版本並檢查部署設定與資料異動。合併後再次比對 main 的檔案樹與測試版本。若有差異需重新驗證。
4. Cloudflare Workers Builds 監聽 **world-market-v1** 分支的 **world-market-v1/**。只將部署分支快轉到通過驗證的 main 提交。分支分歧時先查差異。保留上次成功的提交與部署紀錄。
5. 查該 SHA 的 **Workers Builds: hs-global-indices** 結果。從正式網址比對版本、健康狀態、行情時間、六檔報價與五檔、應援監聽、手機走勢及 OBS 兩種尺寸。等跨過更新週期再核對報價和天梯時間。報告列出 PR、部署提交、實測項目和無法驗證的情境。
6. 發現回歸時暫停後續發布。確認資料相容後可在 Workers 回復上一筆成功部署，並經 PR 還原問題程式與重跑驗收。切勿用舊帳本或名冊覆蓋線上資料。

# 爐石全球交易所｜PR #1 程式審查

2027-01-01 · 審查版 1.0 · 針對 [PR #1](https://github.com/chi860528/hs-ladder-exchange/pull/1) 的 [64d8ccf](https://github.com/lamb-liver/hs-ladder-exchange/tree/64d8ccf639cedd6903dade02b8f9c83896c6fb8c) · 目標分支 `main`

**建議先補跨季與故障測試，再合併這份 PR。** 它確實減少重複計算，也補了本機多檔寫入的中斷復原。它以 V26 為基線，17 次提交、134 個檔案，沒有改動 V33.8 的雲端撮合簿。正式站在另一分支 `world-market-v1`。本次沒有合併、留言或改動 fork。

## 四個可以重現的邊界情境

| 影響 | 觸發條件與觀察 | 建議修法 |
|---|---|---|
| 高，可能提前月結 | [market-engine.mjs](https://github.com/lamb-liver/hs-ladder-exchange/blob/64d8ccf639cedd6903dade02b8f9c83896c6fb8c/stream/market-engine.mjs#L59-L75) 決定換季訊號後，[regions.mjs](https://github.com/lamb-liver/hs-ladder-exchange/blob/64d8ccf639cedd6903dade02b8f9c83896c6fb8c/stream/regions.mjs#L26-L33) 還能自行選季。AP 與 US 同在 159 季，下一輪 AP 回 503、US 到 160 季，程式提早結掉 159 季，把 100 股測試兌換認列到 160 季。AP 恢復 159 季後仍留在 160 季。這是舊版沿用的風險。 | 原組合含 AP 且沒有已確認的新季時，AP 失聯就保留舊季並暫停認列。區分連線失敗與具有有效季號的查無名次。保留已確認新季後用 US 續開的情境。 |
| 高，故障未被標示 | [market-transaction.mjs](https://github.com/lamb-liver/hs-ladder-exchange/blob/64d8ccf639cedd6903dade02b8f9c83896c6fb8c/stream/market-transaction.mjs#L78-L96) 在寫日誌前讀取舊檔摘要，該讀取位於故障處理區外。注入一次讀檔錯誤後第一筆失敗，狀態仍健康，下一筆繼續寫入，兩個模擬發布也照常送出。 | 把磁碟讀取與目標核對納入儲存故障處理。停寫後明示需要核對未收錄事件，勿自動重送所有事件。 |
| 中，停寫後仍重連 | [twitch-socket.mjs](https://github.com/lamb-liver/hs-ladder-exchange/blob/64d8ccf639cedd6903dade02b8f9c83896c6fb8c/stream/twitch-socket.mjs#L8-L13) 在排程時檢查重試權限。已排入的 7 秒重連遇到儲存故障，觸發時仍建立第二個模擬連線。測試沒有發現繞過帳本停寫。 | 定時器觸發和交接前重新檢查健康狀態，停寫時取消待執行的重試。 |
| 已知限制，同一資料夾只能有一個寫入者 | [store.mjs](https://github.com/lamb-liver/hs-ladder-exchange/blob/64d8ccf639cedd6903dade02b8f9c83896c6fb8c/stream/store.mjs#L18-L36) 以兩個使用同一舊快照的寫入者測試。第二份覆寫第一筆，雙方都回報健康。交接文件已註明只支援單一寫入者。 | 首次讀取與復原前取得資料目錄獨占鎖，提交時比對載入快照的版本。可另外測試重複啟動和程序異常終止。 |

## 值得保留的設計

- `position-read-model.mjs` 讓一次同步查詢內的多個畫面共用相同持倉回放結果，跨請求重新計算。嚴格持倉重播與可容忍舊資料的績效回放分開，避免把不同規則混為一談。
- `market-read-model.mjs` 統一行情統計與圖表的取樣時間。直播報價與公開頁共用五個圖表腳本。
- `market-transaction.mjs` 先記錄要寫入的完整檔案狀態，重啟時核對並完成寫入，避免再次執行同一筆認列。此設計適用本機檔案，不應直接套到雲端交易資料庫。

## 如何驗證

使用 Node.js 24.24.0，在隔離目錄執行 PR 的 55 個檢查指令，全部通過。歷史模型另有 120 組序列、2,280 次與基線的結果比對通過。這說明測試覆蓋的舊行為獲得保留，既有錯誤也可能一併保留。以上四例使用合成資料、模擬連線和臨時檔案，沒有使用直播帳本。

V33.8.1 套件內的 `開發備份/review` 附有重現腳本。下列命令的最後一個參數應指向已檢出上述提交的 fork 根目錄。

```sh
node pr338-season.mjs /path/to/fork
node pr338-repro.mjs /path/to/fork
```

跨季腳本在該提交回傳 1，代表提前月結。另三例的腳本回傳 0，代表三個現象均已重現。兩者用途不同，不納入 V33.8.1 通過數。

## 另案追蹤

V33.7 架構審查包與 PR #1 來自不同版本。前者的天梯補頁輪替已經移植，另加測試避免已查頁占用搜尋額度。全市場可借券量、帳務備份缺少三張分帳與保證金相關表、登出憑證撤銷及商品外鍵遷移均未在本次套用。舊移轉工具不宜當作正式站的完整備份。

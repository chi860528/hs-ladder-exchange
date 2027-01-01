# 爐石全球交易所 V33.7 程式審查

正式站程式在本分支的 `world-market-v1/worker`。此資料夾的 `desktop` 收錄本次 Windows 券商端異動相關的原始碼與測試，`trade` 收錄帳務來源檔與測試節錄。兩者均需搭配完整 Windows 發行套件使用。下方的全球站測試可直接在 GitHub 分支的副本執行。

## 審查重點

| 功能 | 入口 | 預期結果 |
| --- | --- | --- |
| 原始庫存分帳 | broker-split.mjs、account-router.mjs | 核對六張原始收據和已標記發行批次，單一交易保留分帳前資料並另建券商專戶。版本衝突或有不明庫存即停止 |
| 個人交易 | account-runtime.mjs 的 paperClaims、paperAccount、obSubmit | 個人不取得券商庫存或賣款，兩個帳戶不能互相成交 |
| 券商交易 | account-runtime.mjs 的 issueIdentity、capGuard、capitalExecute | 以原 Twitch 身分驗證操作員，庫存、資金和掛單歸券商專戶，個人帳戶不能用券商代號登入 |
| 觀眾資料 | publicCapital、public-book-panel.js、account-router.mjs | 只提供四個公開股本數字、商品及時間狀態，保留一般五檔成交量。舊鏡像資料同樣過濾 |
| 符文石發放 | paper-credit.mjs、credit-broker-ui.mjs | 逐筆處理，失去回覆時按原識別碼查收據，禁止自動再寫一筆。未解決前阻擋同戶新發放 |
| 股東總名冊 | paper-migration.mjs、paper-roster-ui.mjs | 略過券商專戶，分頁查詢並核對資料版本，失敗時顯示查詢階段 |

## 重跑全球站測試

使用 Node.js 24，在本分支的副本中執行。

```sh
cd world-market-v1
node build.mjs
node --test 'worker/*test*.mjs'
```

重點案例在 `book-margin.test.mjs` 和 `account-router.test.mjs`，涵蓋重跑、交易中斷、跨帳戶隔離與公開欄位。測試使用記憶體資料庫。請勿用真實帳號、配對碼、私人股東資料或實際委託做測試。

## 已知驗證邊界

故障注入涵蓋 503 在入帳前與入帳後發生的情形。沒有先前報錯當下的雲端執行紀錄，無法據此歸因或判定某筆發放是否成功。分帳前後均保留原始歷史成交及空單責任。若尚有無法核實的庫存，不會自動重發股票或補帳。

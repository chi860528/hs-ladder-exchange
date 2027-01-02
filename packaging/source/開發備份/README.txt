V34.1.2 維護與驗證

V34 正式發布版。review/ 下的 V33.8.1 審查是歷史紀錄，請以本版回歸及 GitHub 的 docs/release.md 為準。

在完整解壓的開發副本中，使用 Node.js 24 與 Python 3。以下指令由套件根目錄執行。

    node 開發備份/verify-release.mjs

檢查會另外建立暫存目錄，清除可重建產物並比對兩份輸出。若要修改來源，改完後先執行
    python 開發備份/rebuild-runtime.py
    node 開發備份/verify-release.mjs
驗證成功後再執行
    python 開發備份/package.py

輸出位於原目錄旁的 output。啟動檔依 ZIP 的精確內容校驗，避免混用不同版本。
本機串接測試會使用 127.0.0.1 的 8789 埠，測試前請先關閉舊測試程序。

維護位置（相對於開發備份資料夾）

全球行情/worker/ticker.html            六檔 OBS 共用模板，由 render.mjs 產生主播端與全球行情頁面
release.json                            唯一程式版本來源，股本相容格式獨立
render.mjs                              產生共用頁面、版本資訊及 0015 的 SQL 模組
全球行情/worker/studio.html             券商工作室與登入後分頁
全球行情/worker/discovery.mjs          略過明細、辨識與核定資格，公開統計採限定欄位
全球行情/worker/studio-admin.mjs        登入驗證、逐筆核定預覽與寫入
全球行情/worker/studio-review/          略過審核分頁、篩選、預覽及樣式
全球行情/worker/studio-health/          健康資料讀取、狀態判定、畫面與樣式
全球行情/build-studio.mjs              將工作室編入獨立的 studio-view.mjs，請勿手改產生檔
全球行情/worker/market-rules.mjs          代碼、名稱、參考價時效、發行價及季別
正式雲端/worker/quote-plan.mjs            五檔價量分配，無帳務寫入
正式雲端/worker/market-maker.mjs          造市單、庫存及補單
正式雲端/worker/orderbook.mjs             實際撮合與圈存
正式雲端/worker/handler.mjs               交易路由，由 native-adapter 與 legacy-adapter 分開接入
正式雲端/worker/session-revocation.mjs    瀏覽器會話撤銷與逾期清理
正式雲端/drizzle/0015_session_revocation.sql  新增撤銷表與索引的原始 SQL
全球行情/test-support/native-backup.mjs   離線 SQLite 備份與還原演練
mirror/receiver.mjs                       相容入口，共用全球行情的接收器
templates/                                共用標題與股本畫面，請編輯模板
dependency-audit.mjs                      靜態依賴、循環、匯出與資源引用檢查

核對與限制

1. 只從來源重建。請勿手改 account-runtime.mjs、generated.mjs、public-views.mjs、embedded-rules.js、session-schema.mjs、version.mjs 或離線驗收內的編譯產物。
2. 全球行情部署目錄可獨立執行 npm test。world-market-v1 是原有正式站分支。資料庫綁定和排程由原專案管理。本機 ZIP 不含正式部署設定。不要把整包或帳務資料提交到公開儲存庫。
3. 正式帳本使用 TRADE_DB，行情資料庫使用 DB。新版登入功能啟用前，必須在帳務狀態看見 sessionSchemaReady 為 true。這項檢查僅讀取欄位與索引定義。既有 0000 到 0014 不需重跑。回退須保留登入撤銷檢查，避免已登出的 Cookie 復效。
4. 原 29 表工具限歷史切換。現行離線演練須從空白 SQLite 還原，0014 為 34 表，0015 為 35 表，兩者遇既有 transfer_probe 均再加一表。未知結構會中止。此工具無法證明正式 D1 已建立備份。
5. 本次沿用單帳戶的放空限制。全市場可借券量仍須有獨立券源紀錄。新增商品前仍須核對歷史 SQL 限制與行情來源。

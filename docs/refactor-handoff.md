# 架構重構交接 / Refactor handoff

**讀者：維護者、接續修改的 coding agent。** 先讀本頁，再閱讀下方對應的測試與入口。這是架構改善 PR，不是新一代定價模型、公開部署或真實交易產品。原專案的資料、風險與授權說明仍以 [README](../README.md) 為準。

- Upstream base: `f1a4c41313aac36d937c9900fe64227450e56883`
- PR: [chi860528/hs-ladder-exchange#1](https://github.com/chi860528/hs-ladder-exchange/pull/1)
- Fork: [lamb-liver/hs-ladder-exchange](https://github.com/lamb-liver/hs-ladder-exchange/tree/refactor/account-performance-continuity-execution)
- 執行環境：Node.js 22+；本機測試不需 Twitch 帳密、Cloudflare 部署或外部依賴。保留 `npm run check`、`npm run dev`、`npm run stream:demo`、`npm run stream:live`、`npm run stream:twitch` 入口。
- 安全界線：不公開私人資料、不中止已運行的直播服務、不更改代幣/帳號/獎勵設定、不將本機資料目錄、秘密檔、備份或日誌納入 Git。不要直接對正式資料跑故障注入。

## 1. 如何閱讀新架構

閱讀依賴方向，不要沿著相容轉接檔再建立第二套實作：

1. **底層共用原語**：[`quote.mjs`](../stream/quote.mjs)、[`time.mjs`](../stream/time.mjs)、[`continuity-schema.mjs`](../stream/continuity-schema.mjs)、[`flow-pricing.mjs`](../stream/flow-pricing.mjs)、[`ledger-core.mjs`](../stream/ledger-core.mjs)。
2. **執行/估值核心**：[`lots.mjs`](../stream/lots.mjs)、[`switch-planner.mjs`](../stream/switch-planner.mjs)、[`season-bridge.mjs`](../stream/season-bridge.mjs)、[`model-registry.mjs`](../stream/model-registry.mjs)、[`market-projector.mjs`](../stream/market-projector.mjs)、[`order-execution.mjs`](../stream/order-execution.mjs)、[`account-performance/`](../stream/account-performance/)。
3. **唯讀投影**：[`position-read-model.mjs`](../stream/position-read-model.mjs)、[`ledger-snapshot.mjs`](../stream/ledger-snapshot.mjs)、[`account-projection.mjs`](../stream/account-projection.mjs)、[`admin-viewmodel.mjs`](../stream/admin-viewmodel.mjs)、[`market-read-model.mjs`](../stream/market-read-model.mjs)。
4. **外部服務與組裝**：[`store.mjs`](../stream/store.mjs)、[`market-engine.mjs`](../stream/market-engine.mjs)、[`twitch-auth.mjs`](../stream/twitch-auth.mjs)、[`public-sync.mjs`](../stream/public-sync.mjs)、[`http-middleware.mjs`](../stream/http-middleware.mjs)、[`twitch-server.mjs`](../stream/twitch-server.mjs)。公開 Worker 有自己的入口和上游服務，見下節。

既有的 `ledger.mjs`、`positions.mjs`、`sentiment.mjs`、`continuity.mjs`、`execution.mjs`、`account-performance.mjs`、`twitch-admin.mjs`、`holder-access.mjs` 仍是相容入口；在新底層程式直接 import 負責該功能的模組，避免高層相容入口帶回循環依賴。不要只為檔案短而繼續拆分。

## 2. 已完成的變更與行為契約

| Commit | 變更 | 接續維護要點 |
| --- | --- | --- |
| `c72173b` | Account performance：估值累加、lot 回放、週期策略、資料適配、頂層 API 分離；單使用者查詢只計算目標使用者 | `account-performance/valuation.mjs` 是收益累加器，與既有 `stream/valuation.mjs` 職責不同；不要混為一體。保留 version:1、缺估值與歷史段落策略。 |
| `4554072` | 賽季橋接、schema、重啟報價 fallback 分離 | `continuity-schema` 的持久化嚴格驗證及歷史快照容錯歸一化用途不同；不強行統一。橋接草稿先驗證後提交。 |
| `93116f8` | v11/v12/v22 共享數學核心，v22 校準與報價重用流量 | 各版本時間優先級、非法 units、switch 去重規則不同；只共享相同公式。 |
| `6f49896` | 模型註冊、報價差異、投影、交易事件結算 | `modelSpec` 保留未知模型 fallback；事件在 after-impact 價格入帳，原始紀錄不可變。 |
| `7b65852` | Worker 頁面/CSS/JS/頭像靜態化，排行服務直接調用 | `worker/index.js` → `worker/worker.mjs` → `leaderboard-service`、`player-locator`、`index-service`、`live-market-proxy`。保留原路由、安全頭、SEED/freshness 規則；`ASSETS` 綁定需與 `wrangler.jsonc` 一起部署。沒有呼叫自己的 HTTP API。 |
| `b1d0f5e` | Ledger write model、quote、snapshot、FIFO、switch planner | 嚴格 lot 校驗與容錯績效回放分開。不同舊版 reference 契約不可任意收緊；FIFO、冷卻/每日限次不變。 |
| `60494eb` | Admin view model、格式、Twitch 名稱查詢、HTML，holder DTO/crypto 分離 | `holder-feed` 不依賴 admin HTML；欄位白名單與 AES-GCM/派生協定不變。測試使用假資料。 |
| `67d3888` | Twitch host 分離 store、認證、market engine、public sync、HTTP 守衛 | 主程式組裝各 service；磁碟 I/O、session、公開同步、行情編排各自持有狀態。 |
| `ad76602` | 使用共用 quote、ledger、Taipei time | `entryUnits` 的舊版兜底不能套到 v22 的嚴格 units 過濾。 |
| `96e2cf7` | Sentiment 讀寫分離、v10 參數、breadth 共用快照與 EPS | 日週界線為台北時間，不能用主機本地日期。每個投影只算一次一致的 sentiment snapshot。 |
| `27eb493` | Clock 注入、HTTP 表單適配移至路由、store 備份整理 | engine 使用明確的 operation clock；不在純領域運算搶讀真實時鐘。無 config 的事件不入帳。 |
| `0cac9ee` | P1-1：同一查詢內重用 strict lot replay | 不要跨事件長期 cache；paired snapshots 事件遍歷 4→3、admin 5→4、五個查詢 12→8。 |
| `32a5bab` | P1-2：市場統計單次掃描、同步採一致唯讀快照 | 50k rows 排序後遍歷 250,001→50,000；數據結果與排序保持一致。公開同步和 holder feed 共用 now/ledger/quote，配對變更後不接受舊結果。 |
| `01ce724` | P1-3：共用排行榜 provider | 直接調用與測試 HTTP adapter 的 page trace 相同；本機與公開服務各自保留搜尋上限。**有意變更：**單頁同名重複直接拒絕為歧義，避免選到錯誤對象。 |
| `715040a` | P1-4：共用五個圖表 JS、local overlay renderer | `public/scripts/` 是正本，local `quotes.html` 經 `views/local-pages.mjs` 組裝。保留 CSP、route、holder 視圖，不硬併公開 Demo。移除 224 行重複，渲染 HTML 雜湊完全一致。 |

## 3. 測試與回歸方式

```sh
npm run check
# 有 UI 修改才啟動隔離的 demo，不要直接啟動正式 Twitch。
npm run stream:demo
```

P1 head 已完整通過 54 項 check 命令，P0 完成後 55 項命令全部通過，包含既有 v7～v26、分離模組的單元測試、假上游與本機 loopback HTTP 路由。新增測試依照下面的邏輯閱讀：

- `account-performance-test.mjs`：週期、單用戶查詢、缺估值、歷史上限。
- `season-bridge-test.mjs`：嚴格/容錯 schema、橋接草稿、跳季、fallback。
- `flow-pricing-test.mjs`、`execution-refactor-test.mjs`：五模型、epoch、migration 與 after-impact。
- `ledger-positions-refactor-test.mjs`：相容匯出、FIFO、系列、stale/awaiting quote。
- `admin-holder-refactor-test.mjs`：確定性 template、名稱分批、巢狀 DTO 白名單及加密相容。
- `twitch-host-test.mjs`：假時鐘、檔案權限/重啟、HTTP 守衛、認證刷新和同步暫停。
- `sentiment-breadth-refactor-test.mjs`、`position-read-model-test.mjs`：時間邊界、快照次數、strict/tolerant 保留。
- `market-read-model-test.mjs`、`rank-provider-refactor-test.mjs`、`local-pages-test.mjs`：共用統計與搜尋回放、實際 HTTP 回應、CSP 等價。
- `scripts/test-worker-assets.mjs`：Asset Binding/Node adapter、PNG、靜態 cache 與來源 fallback。

另外，此次開發曾用隔離 old/new checkout 執行 120 條策略/重置/遷移/跨季序列、2,280 次精確比較（P1 完成後再跑，全部一致）；此額外回放已留在 `scripts/compare-baseline.mjs`，不依賴私人的暫存檔；不是既有 npm script，也不是 GitHub CI 的結果。以下用固定上游提交另建 worktree 重現：

```sh
git worktree add --detach ../hs-baseline f1a4c41313aac36d937c9900fe64227450e56883
node scripts/compare-baseline.mjs ../hs-baseline
```

不能把一次本機測試當作正式 Twitch/Cloudflare 已部署或壓力驗收。圖表 HTML 完整 SHA-256：`2b1ec318abaf5c4fd8dde76fc060074bb2eba68c707add85503d4f901aec10bd`；前後一致是渲染等價證據，不代表真實瀏覽器視覺與直播長時間測試已完成。

## 4. 維護時避免回歸

- 不更改現存 ledger/region/inverse JSON 格式、歷史成交、role/instrument ID、quote model/epoch/series 語意，除非另有具體遷移方案。
- 新的幣值觀賞模型：先加模型差異測試，歷史 v9-v12 與 v22 用原版回放比對。有意行為修正須另列，不混成單純重構。
- 任何買入、換邊、補填：保留事件 ID 冪等、原始時間、after-impact 基準、FIFO 單位守恆；不能把待報價事件變成已成交。
- 公開 API 最小欄位；不要把 UID/alias/token/raw ledger 暴露給公開 feed。holder 派生前綴和加密封包格式屬於跨站協定。
- Worker 路由、安全標頭、localhost Host/Origin/CSRF/session/主播身分驗證要以測試鎖定，不因拆檔降低。
- 效能先量既有行為；上述遍歷次數有測試，不宣稱含 I/O 的固定倍數效能提升。

## 5. P0：跨檔案交易持久化與復原（重要）

**原缺陷：** 各檔案獨立使用 tmp → rename，只能保證單檔原子替換。成交或換邊可能先寫完 ledger，以後才寫 inverse 報價；程序此時崩潰，重啟後會看到已入帳但未持久化的價格衝擊。地區基期/跨季封存也可能與行情不同步。只提供單檔備份無法保證這些狀態一起復原。

**新邊界：** [`market-transaction.mjs`](../stream/market-transaction.mjs) 專管本機交易日誌，[`store.mjs`](../stream/store.mjs) 負責已知檔名與序列化，[`market-engine.mjs`](../stream/market-engine.mjs) 負責產生完整候選資料。所有寫入經 `store.commitMarket({ledger, inverseState, regions})`（只傳本次有關的欄位）。不新增資料庫，不變更原有三種 JSON 格式或既有檔名。

- Ledger：`twitch-<broadcasterId>-multi.json`
- Inverse/quote history：`nagi-inverse-quotes-v1.json`
- Regions/basket：`nagi-regional-quotes-v1.json`
- 新增僅本機：`nagi-market-transaction-v1.json`（包含私有資料原文，禁止傳送或提交）

交易步驟：

1. Engine clone 候選資料、計算交易影響及行情、做 archive，未成功前不替換已接受的記憶體快照。
2. Store 序列化並記錄每個目標舊內容 SHA-256（不存在為 null）、完整新內容與新 SHA-256；驗證固定檔名、JSON 結構、channel ID、全份意圖 checksum。完全相同的 afterimages 跳過寫入。
3. 把日誌以 `.tmp` 寫出（mode 0600）、fsync 檔案、rename 成正式交易日誌，POSIX 同步資料夾。這是 roll-forward commit point。
4. 在寫第一個目標之前檢查全部現存目標皆為舊或新 digest；逐個寫入完整 afterimage 並同步，已是新 digest 的檔案略過。全部完成後才刪除日誌並同步資料夾。
5. Engine 才發佈新的記憶體狀態。任何曖昧 I/O 失敗停止交易、把 quote 標為 fallback、阻擋新的同步與事件重連；不得以舊快照繼續覆寫。已在途的網路請求可能完成，但不應接續發送 holder 資料。
6. 下一次正常啟動 `readInitialState()` **先**復原日誌，再讀取任何市場檔。重新套用 exact afterimages，不執行第二次成交/換邊計算，也不重新生成事件 ID。中途再崩潰仍可再次復原。損毀、檔名不符、目標 digest 既非 before 也非 after、不同頻道的名冊等都拒絕自動覆寫，保留日誌與原檔。

覆蓋的操作：認領/完成、換邊、人氣重置、立場確認、重載頻道、排行 hint、跨季關帳與區域基期/行情投影、待報價逐筆補結算。每一筆待結算有獨立交易邊界，已持久化的 awaiting event 可等有效報價後接續，不需要把整批交易綁成一次。

### 故障與遷移驗收

```sh
node stream/market-transaction-test.mjs
```

測試在臨時目錄使用實際子程序在 15 個寫入邊界退出（意圖前後、暫存、rename、各個目標、日誌清除），另測復原中再次退出、損毀/衝突/路徑拒絕，及 claim、switch、reset、stance、rollover、pending、load 7 種 engine 操作的 I/O 故障。核對重啟後逐檔完整內容、ID 冪等、庫存單位守恆、停止公開同步，以及之前已在途行情回應不得再啟動 holder 同步。

**上線/回退操作（由維護者執行，這次沒有部署）：**

- 停止舊的 Twitch 服務；完整備份其實際資料目錄（包含 ledger、inverse、regions、secret、原有 backups）到安全位置。Mac/Linux 預設 `.nagi-local`，Windows 預設 `%LOCALAPPDATA%/NAGI-Ladder-Exchange/data`，也可由 `NAGI_DATA_DIR` 指定。
- 在另建資料目錄用脫敏副本驗證啟動、查詢、測試成交及跨季後再更新正式版本；不要同時啟動兩個寫同一目錄的服務。資料格式沒有強制遷移。
- 若啟動提示無法安全復原：停止所有寫入、保留整個資料目錄和交易日誌。**不要刪 journal 或手動單獨還原 ledger**；依日誌 before/after digest 確認哪幾個目標已套用，再由維護者決定是否修復。不要將內容發到 PR。
- 回退舊版前確認新版已完整復原、沒有尚待套用的 journal，再停止新版；若有衝突，保留所有原件先處理，舊版不認得 journal。
- 保證範圍：單一 writer、本機檔案系統；不是多程序資料庫、不是惡意本機檔案防護。Windows Node 無可攜的 directory fsync；只測程序中斷及 I/O 例外，沒有實體斷電測試。未持久化的事件（崩潰在意圖寫入之前、網路未送達）無法保證自動補回，仍需核對 Twitch 兌換隊列。全量 afterimage 和同步磁碟 I/O 有成本，不能宣稱長時間高流量效能已驗證。舊的 `stream/server.mjs` demo/live 只寫其分離的單檔 ledger，沒有這種三檔交易，不強行套入此協定。

## 6. 後續工作（不應阻擋本 PR 的非必要整理）

- 真實 Twitch EventSub 資訊與 OBS 長時間測試、Windows 檔案系統/實體斷電情境。
- 若部署需要多 writer 或跨程序同時讀寫同一份狀態，另立 storage 需求及交易協定，不要以 journal 擴展掩蓋單 writer 前提。
- 保留短小模組與真正不同的 UI/業務口徑；只有找到具體重複且可回歸才抽出共用函數。P2 非必要清理不夾帶進本 PR。

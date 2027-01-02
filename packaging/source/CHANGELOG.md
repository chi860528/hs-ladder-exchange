# V34.4.1 (2027-01-02)

- Display confirmed order receipt immediately and refresh holdings, order history and market depth concurrently. Preserve the confirmed receipt on read failure; bounded read timeout, same-ID retry for unknown outcome unchanged. No ledger or price change.

# V34.4.0 (2027-01-02)

- Constituent observation table: numerical rank and baseline-return sorting, filters by rank server/count and status, high/low and visible totals, accessible column buttons and mobile controls. Current ranks first, retained ranks next, missing last in either direction; no price or accounting changes.

# V34.3.0 (2027-01-02)

- Players belong to a nationality-based market, not a rank server. Remove realm-only roster authorization. Exact IDs can join AP, NA, EU with immediate equal weights and neutral admission. Existing stable IDs, monthly ETF membership, old prices and historical audit remain unchanged.
- Deduplicate exact cross-realm discoveries; reject same-realm duplicate IDs and conflicting normalized spellings. Keep individual protected identity rules.
- Keep all V34.2.1 Windows launcher checks.

# V34.2.1 (2027-01-02)

- Remove Windows device redirection from every CMD entry point; validate every shipped CMD in Windows CI and refuse regressions at packaging time.
- No pricing, account, or schema change.

# V34.2.0 (2027-01-02)

- Approved immediate equal-weight admission of verified current-season regions without price jumps. Existing earned returns, daily cap, monthly settlement and historical records remain intact. Regional pricing and user-facing descriptions share the same logic across products.

# V34.1.2 (2027-01-02)

- FIX: atomic replay-safe day-trade receipt and position writes; competing requests must not mutate a denied order.
- FIX: candidate-only Twitch EventSub failures retain original listening socket and bounded retry; six-product replay tests.
- FIX: historical broker custody migration is pinned to the six original issuance receipts, separate from future product catalog.
- BUILD: native account runtime source, offline desktop release reconstruction, and exact generated-file checks from a clean clone. The original PR-refactored preview remains separately tested; broadcaster-specific variants are explicit in the package source map.

# 爐石全球交易所版本紀錄

| 版號 | 2027-01-02 狀態 | 主要變更 |
|---|---|---|
| V34.1.1 | 重構整合 | 首頁鎖季、查榜缺頁重試、減少重複掃描，加入跨模組損益驗證 |
| V34.1.0 | 主線發布 | 雲端和 Windows 使用同一個六檔 OBS 模板，同步驗證版本及輸出 |
| V34.0.0 | 整合測試 | PR #1 模組化、跨檔復原、應援回讀、斷線換季與雙啟動保護 |
| V33.14.0 | 全球行情 | 六檔行情縮圖、分時圖優先與當沖資格說明 |
| V33.13.0 | 本機 OBS 六檔版 | 新增賊克、薛喜與台灣 Top10，正2短暫不同步時標示末筆，雲端維持原版 |
| V33.12.1 | 歷史報價 | 保留當日分鐘走勢與五日資料，清楚區分天梯及報價時間 |
| V33.12.0 | 分鐘報價 | 三服天梯每 5 分鐘採集，六檔參考價、OBS 與造市每分鐘同步 |
| V33.11.1 | Windows 主播端 | 修正反1應援導致三服天梯與 OBS 報價整批失效，補上跨日及跨月驗證 |
| V33.11.0 | 人氣應援 | 正2與反1個別加成，分開顯示應援估計及已計入的比率 |
| V33.10.0 | 略過審核 | 登入後可查 ID 與原因，逐筆核定國旗及所屬指數 |
| V33.9.0 | 系統健康 | 登入後查看三服天梯、匡列進度、商品報價、帳務與造市 |
| V33.8.2 | 整合版，正式站實際版本見下方連結 | 整合 V33.8.1 共用商品規則、登出撤銷、造市委託還原及依賴驗證 |
| V33.8.1 | 本機發行包與雲端原始碼，未部署雲端 | 共用商品與價格規則、五檔計算、共用股本元件、統一版號、PR #1 審查及重現案例 |
| [V33.8](https://github.com/chi860528/hs-ladder-exchange/commit/8c84d55bedaf344bd1b2757f6eae269784cd9769) | 正式站原基準 | 券商按參考價或有效的試撮基準掛買賣五檔，支援排隊單與成交後補單。移植天梯補頁輪替並修正游標重複 |
| [V33.7](https://github.com/chi860528/hs-ladder-exchange/commit/64cfda1a9e8bfbf1c1a77ab89360e54a79017103) | 前版 | 券商與管理者個人帳戶分離，核對庫存與公開股本資訊 |

## V33.13.0 ｜ 2027-01-02

- OBS 新增賊克、薛喜和台灣 Top10。支援單欄、雙欄、三檔分組與單檔。公開商品資料與主行情分開讀取，試撮顯示與正式價格分開。
- 正2短暫缺報時顯示原時間與待同步提示，超過有效期限不沿用。保留正式上市、同時點與資料來源檢查。
- 六檔模板共用，新增組建一致性檢查。此更新僅附本機程式與開發副本，未部署至正式站。

## V33.12.1 歷史報價與排程備援

- 非天梯採集的分鐘若尚未報價，12 秒後收到已驗證的新人氣同步可以補算當分鐘。已完成報價時略過，沒有有效天梯時不補價。

- 賊克、薛喜及台灣 Top10 的當日分鐘報價保留完整。較早的紀錄保留每 5 分鐘最後一筆有效價格，避免分鐘資料擠掉五日走勢。沒有實際觀測的區間維持空白。
- 賊克與薛喜的行情頁分別顯示天梯和報價時間。

## V33.12.0 分鐘報價

- 每分鐘使用當輪有效天梯與最新已核票的應援重算參考價，完成後檢查撮合簿。天梯、成分匡列與帳務維護每 5 分鐘執行。掛單、撤單及撮合仍可即時處理。
- 行情顯示來源時間和報價時間。主播端及 OBS 使用同一筆正股、正2與反1報價。過期排名不會因分鐘計價延長有效期限，試撮不會產生正式報價。
- 當日走勢保留分鐘資料。五日走勢保留每五分鐘的資料並顯示最新價。資料庫結構、使用者庫存與委託格式沿用前版。

## V33.11.1 主播端報價修正

- 全球站加入反1獨立應援後，正股和反1的單日漲跌幅可以同時上升或下降。主播端會驗證兩檔的名次貢獻、人氣貢獻與應援率，換日後也會考慮昨日收盤時的反1應援。舊格式沿用原本的反向檢查。
- 本機會區分未連線、無報價、報價檢查失敗及過期。重試時若首次讀取尚未成功，頁面不會宣稱已有末筆名次。
- 新增以全球站計價模組產生行情並由主播端讀取的測試，涵蓋重啟、換日、應援到期與換季。雲端定價、撮合、資料表和 Twitch 應援統計均沿用前版。

## V33.11.0 正2與反1人氣應援

- 每檔自身有效應援加成上限為 ±2%。先算每日追蹤價，再加入自身應援，跨日保留獨立基準。每筆行情、K 線、看板及交易參考價採同一報價。
- 從原有匿名權重重算，接受 V33.10.0 主播端送出的零值。舊版直播可以繼續。待審不計票，兌換與週期規則不變，未新增帳本欄位或補登事件。

## V33.10.0 略過審核

- [略過審核](https://hs-global-indices.chi860528.workers.dev/studio#review) 只列最近一輪有效觀測，依 ID、原因和伺服器篩選。舊版未保留的名字不會補猜。公開健康頁仍只提供統計。
- 核定前重新比對官方 ID、伺服器、賽季、名次及時間。既有同名身分、歧義帳號、封存規則和 600 組上限仍受保護。確認核定後只採計該服名次。
- 沿用名冊預覽、指數除數調整與異動紀錄。名冊或行情更新後需重新預覽。本版沿用已有資料表、股東持股、撮合及交易設定。

## V33.9.0 系統健康

- [系統健康](https://hs-global-indices.chi860528.workers.dev/studio#health) 使用既有管理員驗證，保留原本的名冊入口。本機券商大廳及各管理頁提供捷徑。
- 分開辨識官方空榜、舊賽季、擷取失敗與資料過期。行情、帳務及台灣 Top10 候選進度分開讀取，單一來源失敗仍可檢視其他狀態。
- 健康模組只使用同站公開查詢，不附帶管理碼與 Cookie，離開頁籤和登出時取消請求。交易、應援和資料庫結構維持原樣。

## V33.8.2 整合版

- 在 [帳務狀態](https://hs-global-indices.chi860528.workers.dev/api/account-status) 核對版號與登入、造市狀態。新程式的 [版本資訊](https://hs-global-indices.chi860528.workers.dev/api/release) 分開呈現程式版本、來源基準、資料表遷移和股本相容版本。
- 商品清單統一供公開行情、幣值計算、券商初始分帳與股本核對使用。NAGIL 和 NAGI2 分別代表公開與帳本代碼。舊持股、委託及帳本索引均沿用。
- 獨立交易站和全球行情站使用不同的入口，共用交易邏輯。原本需要搜尋及剪貼程式字串的建置方式已移除。簽章驗證和五檔鏡像接收器也共用一份來源。
- 瀏覽器登出會撤銷該次登入，其他裝置繼續使用。新增 0015 資料表及到期索引，不調整既有持股、掛單或成交資料。撤銷服務失效時，登入或登出會明確回報失敗。
- 已驗證同一批 60 筆造市委託共用序號、撤單、部分成交、重啟同價順序。舊 29 表移轉與現行備份各有不同用途，詳見開發說明。
- 本機套件另附一鍵離線驗證。重建後會檢查依賴、產出差異、鏡像、券商與回歸測試。正式站不會讀取 Windows 主播端存檔。

## V33.8.1 改動位置

- 六檔商品和價格規則由 `開發備份/全球行情/worker/market-rules.mjs` 維護。皓賢正2 的公開代碼為 NAGIL，帳本代碼沿用 NAGI2，保留既有持股與委託的索引。
- `開發備份/正式雲端/worker/quote-plan.mjs` 專責價格與數量試算，不讀寫帳戶。`market-maker.mjs` 根據券商可用資產執行委託。`orderbook.mjs` 負責撮合、成交和帳務。
- 公開行情頁、撮合簿及個人交易頁共用 `開發備份/templates/capital-strip.js.txt`。打包後仍可看到嵌入的副本，維護時只改原始元件。
- `開發備份/release.json` 記錄本版、正式站基線及審查的 fork 提交。股本資料格式仍為 V33.8，舊版讀取端可繼續使用。
- `開發備份/review/README.md` 記錄 PR #1 的適用範圍、四項觀察和重現方式。未合併 V26 舊站的帳本或部署設定。

## 適用範圍與限制

沒有改變手動限價單、價格與時間優先順序或資料表。排隊中的對手單依原限價撮合，成交價可能與現在的最佳報價不同。有效行情、可用庫存與券商符文石不足時，五檔可能減量或暫停。試撮商品只做現股造市。

本版先整理六檔商品和造市流程。舊版歷史模型、資料庫舊遷移、部分表單及其他顯示文字仍有各自的固定設定。新增第七檔仍需檢查資料表、行情來源、介面及權限。

# 私人券商後台工作室
- 入口：既有正式 Worker 網域的 `/studio`（公開行情首頁不需要登入）。
- 工作室只有靜態登入頁可匿名看到；所有 `/api/studio/*` 讀寫皆要同一次 Bearer 管理存取碼，無認證或未設定密鑰即拒絕。存取碼不放 URL、Cookie、瀏覽器儲存、GitHub 或 D1；沒有 CORS、同源 POST、禁快取及禁 iframe。
- 管理員可查詢既有 302 個核定成分、搜尋／篩選、調整顯示名稱與國旗市場、新增、移除及恢復封存成分。官方 API lookup 一旦核定不能直接改，以避免繼承錯誤選手價值；新增需手動確認身分、國旗與市場，同名碰撞拒絕。皓賢連動正股及各指數最後一組受保護。
- 每次先看同一快照的六市場成分數、市值、指數點數及除數；確定儲存時同時比對 roster revision 與市場 state_at。若中途行情或另一筆異動更新，重新讀取預覽。新成分以 100 基準待核定的第一筆實際觀測，調整除數保持當時指數點數連續；退場不刪歷史行情。
- 每次成功寫入 append-only D1 異動紀錄，工作室顯示最近 50 筆；不修改、讀取 Twitch 股東或持倉資料。儲存後下一輪採集即用新名冊，現有公開行情 60 秒快取可能短暫顯示舊名冊。

## 略過審核

- 在 `/studio#review` 以原管理碼登入。每次成功採集只留每服前 200 名的最新快照。僅 `/api/studio/roster` 和核定後的管理回應會傳回 `discovery.skippedRows`。舊版只留筆數的部分標為 `unavailableSkipped`，等下輪採集取代。
- `approve` 使用現有預覽與確認端點。確認時再次核對行情與名冊版本、精確名稱、服別、賽季、名次、時間、國旗與指數。只核定該服，名冊和稽核一併寫入。公開 `/health` 只回傳白名單內的計數與狀態欄位。
- 在既有 V33.9.0 站台更新無須改動資料庫、重設管理碼或重發商品。

## 部署順序（由專案管理員執行）
1. 先套用 `schema.sql` 的 **兩個新增表**，不影響舊表：`gx_roster` 與 `gx_roster_audit`。可在既有 Cloudflare D1 SQL Console 執行，或授權的 wrangler 執行 `npx wrangler d1 execute hs-global-indices --remote --file=schema.sql`。必須在新版 Worker 發佈以前完成；SQL 為 IF NOT EXISTS，不刪/改先前資料。
2. **產生全新高熵管理碼**（32 bytes 隨機值再轉 base64url），以私密方式交予主人。用 SHA-256 對管理碼的精確 UTF-8 字串求雜湊（64 個 HEX 字元）；只將雜湊存入目標 Worker 的 **Secret 變數** `STUDIO_ADMIN_HASH`。不要把明文或雜湊存於 repo、Wrangler config、一般資料庫、聊天公開頻道；不要使用測試 fixture 管理碼。若未設定，工作室拒絕全部存取。
3. 發佈此分支的完整 build（新增 `STUDIO_PAGE` export）。確認 `/health` memberCount=302（若尚未異動、仍有現有名冊），`/api/summary` 與 `/stock/NAGI2` 正常；無 token 的 `/api/studio/roster` 應為 401、正確 owner 管理碼 200。用 preview 做唯讀測試，未經同意 **不要** 用實際名冊做 add/remove smoke test。
4. 若換管理碼，只換 secret hash；舊碼立刻無效，名冊和行情完全保留。管理碼需足夠長、固定私密保存；登入後不要分享頁面控制權。

## 本機驗證（不連外、不改正式資料）
```
node build.mjs
node --test worker/test.mjs worker/fairness-state.test.mjs worker/fairness-proposal.test.mjs worker/studio.test.mjs
```
Studio 測試以 Node 24 的 `node:sqlite` 模擬 D1 API、實際執行相容 SQLite SQL/交易；無部署或真實管理碼。 

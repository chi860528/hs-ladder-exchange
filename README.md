# 皓賢 NAGI｜爐石天梯交易所

原始碼移植版（保留 A 深色終端、B 白底研究、C 排名追蹤）。非官方、無金錢交易。

**隱私：** 內含使用者提供的 Discord 頭像及第三方排行的歷史快照，請先放入私人 GitHub 儲存庫。未經許可勿公開儲存庫或網站。來源為 Blizzard 官方排行榜與 hearthgg（亞服標準賽季 158，12/8–12/30 11:05，1,045 筆觀測）。實際場次未由排行 API 提供。

## 本機
Node.js 22+，不需要相依套件即可執行或測試：
```sh
npm run check
npm run dev
```
預設在本機 http://127.0.0.1:4173。單股路徑 /stock/Nagitololz，三個版面以 ?view=terminal、?view=research、?view=rank 切換。

## GitHub + Cloudflare Worker（保留每分鐘即時更新）
1. 在自己的 GitHub 帳戶建立私人 repository，上傳本目錄內容。
2. 在自己的 Cloudflare 帳戶中安裝並登入 Wrangler，或於 Workers & Pages 連接上述私有 GitHub repo。
3. 例如執行 `npm install --save-dev wrangler` 並提交 lockfile。部署前確認存取控制。如需對外開放，先取得頭像及資料使用的許可；否則使用受 Cloudflare Access 保護的自訂網域，勿啟用公共 workers.dev。
4. `wrangler.jsonc` 已預設 workers_dev=false，以免意外變成公開站點。設定保護的路由及自訂網域後再部署。
5. 使用 Cloudflare Workers Builds 連接 GitHub 可於推送後自動部署。參考 https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/

GitHub Pages 只能執行靜態前端，不會執行 Worker 的 /api 路由，而且 Pages 多數方案的網站是公開的。不要直接將本目錄交給 GitHub Pages 當成可用的即時版；需要另行架設後端及調整跨來源存取。

## 資料限制
- 官方 Standard API 只有 rank 和 accountid，沒有每位選手的逐場對戰記錄。
- 排名換算模擬股價 100*(100/rank)^0.25；非實際證券。
- 圖表是排行觀測快照 OHLC，名次變動次數不是對戰場次。
- 即時快照與手動場次儲存在瀏覽器；頁面關閉不持續收集。
- GitHub 移植版本與現有私人站點獨立，不修改原站；尚未部署至使用者帳戶。

# 爐石全球交易所 V32.8 全球行情

全球服務以 Cloudflare Worker 與 D1 提供六個區域指數、六檔商品、匿名人氣與公開撮合簿。正式帳戶、Twitch 授權及個人帳務由其他服務處理。此資料夾供本機重建與驗收，未連結正式部署。

## 建置與測試

使用 Node.js 24 在本資料夾依序執行下列命令。

```sh
node build.mjs
npm test
```

- `data` 是已核定的公開名冊及起始快照，禁止當作新季即時名次。更新頁面或支援模組後須重建 `worker/generated.mjs`。
- `worker/season.mjs` 設定台北月界線與應援到期。有效名次仍須由官方回應確認，API 使用 US，美服在全球內部沿用 NA。
- `worker/collector.mjs` 管理首頁、已知頁及輪掃。`engine.mjs` 與 `products.mjs` 各自處理指數、正2與其他商品。正式正2的每日目標是正股報酬的兩倍。原始觀察期資料只供歷史用途。
- `worker/support-view.js` 和 `public-book-panel.js` 各自讀取人氣與撮合簿。兩者中斷不應冒充有效的零票或零成交。
- 可回到套件根目錄執行 `node 離線行情預覽/server.mjs`，以合成資料檢查兩種模式。上線順序見上一層的 README.txt。

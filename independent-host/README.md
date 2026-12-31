# 皓賢交易所：獨立主機遷移（V27 測試版）
本包尚未對外部署，現行 V26、OBS、原站、股東名冊及月結均沒有變更。新站測試成功後才更新 Nightbot。請先完成今晚跨月 V26，**不要現在停用舊網站**。

## 架構
- `host`：獨立 Cloudflare Workers + D1 的公開行情、三服價格、正反1、加密個人持股、月結及歷史圖。新站的公開網址由自有帳號指定；防護控制能力視 Cloudflare 資源/域名及方案而定。
- `windows`：V26 相同的權威本機帳本，新增第二站獨立配對與同步，原站保持同步。兩站都從同一個 Node 後端推送，不另開第二套收集器。以新站獨立密鑰加密 Twitch 查詢資料，舊查詢碼仍從原始本機密鑰產生。
- 原站仍是回復機制；新站未完成驗收，不改 Nightbot；資料庫空白不代表股東消失，待第一次加密同步。

## 部署（需 Patrick 自己持有的 Cloudflare 帳號）
1. 登入 https://dash.cloudflare.com/ ，在 Workers & Pages 開啟 Workers 免費方案，設定自己的 workers.dev 子網域。不要購買升級或域名直到有必要。免費額度依官方頁面為準：https://developers.cloudflare.com/workers/platform/limits/ ；https://developers.cloudflare.com/d1/platform/limits/ 。
2. 於 Windows 開啟 CMD，切換到解壓縮後的 host 資料夾。透過 Node 的 npx 安裝/使用官方 Wrangler（版本 4.177.0），使用自己帳號授權。不要貼出 API token、登入密碼、配對碼。
   ```cmd
   npx wrangler@4.177.0 login
   npx wrangler@4.177.0 whoami
   npx wrangler@4.177.0 d1 create hs-ladder-exchange
   ```
   記下 D1 回傳的 database_id 和自己的 workers.dev 子網域。用實際值替代下方的 YOUR-SUBDOMAIN 與 DATABASE-ID，勿部署測試值。
   ```cmd
   node configure.mjs https://hs-ladder-exchange.YOUR-SUBDOMAIN.workers.dev DATABASE-ID
   npm run build
   npx wrangler@4.177.0 d1 migrations apply hs-ladder-exchange --remote
   npx wrangler@4.177.0 deploy
   ```
   確認 Wrangler 回傳的網址和設定一致。未配置 secret 之前，仍不能寫入行情或股東資料。
3. 本機生成全新的配對碼及雜湊（不是舊配對碼）：
   ```cmd
   node -e "const c=require('crypto'),k=c.randomBytes(32).toString('base64url'); console.log('PAIR:',k);console.log('HASH:',c.createHash('sha256').update(k).digest('hex'))"
   npx wrangler@4.177.0 secret put PUBLISH_KEY_SHA256
   ```
   在提示貼上 HASH，而不是 PAIR；PAIR 保留在自己本機，勿貼上聊天、GitHub、Nightbot。此處使用新的獨立密鑰，舊站不需重新配對。
4. Twitch developer console https://dev.twitch.tv/console/apps ：原本 App 保留既有 callback；**新增**新網址的 `/holders` 完整 HTTPS callback，沒有尾斜線；不得刪除現行 callback 或 localhost。若要改用自有域名，需另做精確 origin 及回呼配對設定。
5. 推薦跨月後、離線時升級：暫停六個 Twitch 獎勵、關閉舊 CMD、開啟 windows 資料夾內原有啟動 cmd；共用原本 %LOCALAPPDATA%\NAGI-Ladder-Exchange\data 目錄，不匯入或建立新名冊。仍只開一個 CMD；原 Twitch Client ID、授權、選取六個獎勵。localhost:8789 首頁「獨立主機」輸入新 workers.dev origin 和 PAIR；確認舊站及獨立站都顯示同步，再解除獎勵暫停。
6. 驗收：新舊 /api/market 的 season、observedAt、正反價格及成交量一致；兩站 /holders 手機開啟，觀眾用同一 Twitch 帳號登入並核對股數、平均成本、市值、本期與累計損益。至少用原先被攔截的手機/網路測試新站。實際登入、原問題是否改善與部署尚未驗證；不要假定新網域必然解除任何 Cloudflare 判定。
7. 驗收完成後才把 Nightbot 指令換至新公開網址，保留原站作備援。若有問題，localhost 點「停止獨立站同步」即可；不刪除原站或本機股東資料。此方案不會將真實點數變成現金或可兌換收益。

技術測試：V26 全套回歸、雙站送出（獨立授權、拒絕不合規網址、錯誤隔離）、D1 SQL 遷移與讀寫（SQLite 相容測試）、兩個股東的獨立 Twitch 查詢、行動版導覽與績效顯示。待自有 Cloudflare 帳號才可完成真實部署與實際手機驗收。

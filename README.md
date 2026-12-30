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

## Twitch 直播觀察股（測試）

這是一個固定的直播觀賞體驗，而非證券、虛擬貨幣、下注或可轉換的積分。觀眾每次完成指定的自訂獎勵兌換，保證取得一份不可轉讓的觀察紀錄；模擬價值僅作排行榜觀賞。沒有賣出兌回、現金、獎品、收益分配、玩家互轉。排行價格與兌換完全獨立。

**測試（不連 Twitch，不會扣點）：**

```powershell
npm run check
npm run stream:demo
```

主持台：http://127.0.0.1:8789/ ；OBS Browser Source：http://127.0.0.1:8789/overlay。選擇 Demo A/B/C/D，點「模擬收到 1 次兌換」，再修改測試名次，可觀察人數與認領股數分開統計及模擬變化。Demo 和正式資料檔永遠分開。

**正式版設定（尚未接實際頻道、需先在測試環境驗證）：**
1. 在 Windows 下載 [Streamer.bot](https://streamer.bot/)，認證自己的 Twitch Broadcaster 帳號，確認具有頻道點數與自訂獎勵設定資格。這份範例不直接要求 Twitch token。
2. 建立指定自訂獎勵「皓賢觀察股東席」，固定成本（例如 500 點，由你決定）。開啟完成確認隊列，先不要選自動完成。獎勵說明：「一份不可轉讓的直播觀察紀錄，依排行顯示參考變化，無任何現金、獎品或點數回兌。你的匿名股東代號會顯示於直播。」不要設定依結果發放任何價值。請在正式啟用前確認符合 [Twitch 忠誠點數政策](https://legal.twitch.com/en/legal/channel-points-acceptable-use-policy/)。
3. 於 Streamer.bot > Platforms > Twitch > Channel Point Rewards，找到西陵珩（https://www.twitch.tv/linheng0310）的這個獎勵，複製 Reward ID。連線時先驗證登入名稱與頻道資格並自動讀取數字 ID；其後只接受指定 broadcaster ID 與 Reward ID 的事件。
4. 在 Streamer.bot > Servers/Clients > WebSocket Server 啟動 127.0.0.1:8080 的本機 WebSocket。建議開啟 Authentication，設定本機密碼，勿使用 0.0.0.0 或把 WebSocket 暴露到互聯網。若已有不同 port，設定 SB_WS_URL。
5. 在 PowerShell 設定（以下示例值需替換，本機密碼不要貼到聊天或 GitHub）：
```powershell
$env:NAGI_REWARD_ID = "你的獎勵ID"
# 頻道 ID 會由 Streamer.bot 已登入的 @linheng0310 帳號驗證後讀取。
# SB_PASSWORD 只在你自己的本機設定
npm run stream:live
```
6. 將 OBS Browser Source 指向上方本機 overlay。先確認已訂閱事件、正式榜單新鮮且獎勵規範清楚，再在 Twitch 內完成一個測試兌換。只有 FULFILLED 事件會建立觀察紀錄；UNFULFILLED 只列等待確認，CANCELED 不新增，重送相同 redemption ID 不重複計數。若沒有新鮮報價，完成後暫時等待下一筆有效觀測，記錄其時間而不倒填。主播沒有直接由此程式取消、完成兌換或調整點數。
7. 預設直播僅顯示匿名股東代號；只有獎勵預先明確告知觀眾且允許顯示暱稱時，才在本機設 NAGI_SHOW_NAMES=1。使用者 ID 存在本機 JSON（.nagi-local/live.json），不進 GitHub、不在 overlay API 公開。獎勵 ID、登入資訊、資料檔不可提交。直播前應備份該資料目錄。若 Streamer.bot 或橋接器斷線，沒有收到的事件不會自動回填；回到 Twitch 兌換隊列核對，正式直播前先做端對端測試。

[Streamer.bot WebSocket 事件](https://docs.streamer.bot/api/websocket/events/twitch/reward-redemption) · [完成或取消事件](https://docs.streamer.bot/api/websocket/events/twitch/reward-redemption-updated) · [Twitch EventSub](https://dev.twitch.tv/docs/eventsub/reference/channel-points)。

現有正式股票頁的即時 API 不受影響。店內 Demo 使用與股價相同的排名公式，但是測試名次與持有數是模擬，不扣實際點數。實際兌換連線須由使用者授權後做端對端驗證；本次測試僅使用 synthetic events。

### 使用現成 StreamElements（備選方案，優先驗證）

Nightbot 可維持原樣。StreamElements 官方 Astro WebSocket 有 `channel.activities` 中的原生 Twitch `channelPointsRedemption` 活動，但公開文件未列出該活動的完整獎勵 ID、兌換 ID 及完成狀態。不能只憑收到 Activity Feed 事件就把觀眾算成股東。

本機工具：下載並在自己的電腦以 Chrome 開啟 `stream/streamelements-probe.html`；網站上託管的版本不能啟用正式連線（僅接受 file:）。預設 Overlay Token，若活動讀取權限不足，可用透過 OAuth2 應用授權的 `activities:read` 或其他具有相同權限、只在本機使用的 token。請勿把任何 token 或完整個資上傳到 GitHub、ChatGPT 或其他聊天工具。切換至西陵珩的 Twitch 頻道並開始只讀監聽，在測試獎勵有一筆真實活動時下載去識別化 JSON 報告。只有取得可驗證的指定 reward 和穩定 redemption ID、完成狀態，才設計自動認列；缺少時保留人工確認或直接 Twitch EventSub。真實資料尚未接入現行股東計數。

官方文件：[Activity Topic](https://docs.streamelements.com/websockets/topics/channel-activities) · [Astro WebSocket](https://docs.streamelements.com/websockets)。

### Twitch 官方自動認列（推薦，替代 Streamer.bot）
StreamElements 真實讀取已確認有原生兌換事件與 provider 使用者 ID，但該次資料缺少可認證的 reward ID、redemption ID 與完成狀態，因此正式股東計數採 Twitch 官方 EventSub WebSocket。新橋接器不需要 StreamElements 或 Streamer.bot，不會修改 Twitch 點數或兌換。使用一次性 PKCE OAuth 授權，只要求 `channel:read:redemptions`，不使用 Client Secret。

1. 安裝 Node.js 22+：[官方網站](https://nodejs.org/en/download)。解壓完整專案；雙擊「啟動皓賢Twitch.cmd」，或在 PowerShell 執行 `npm run stream:twitch`。
2. 前往 [Twitch Developer Console](https://dev.twitch.tv/console/apps)，以 @linheng0310 登入，註冊 Public 類型應用程式，OAuth Redirect URL 設為 `http://localhost:8789/oauth/callback`，按 Add，類別 Application Integration。在 Manage 複製公開 Client ID。不要建立 Client Secret。
3. 瀏覽器開啟 http://localhost:8789/，在本機設定頁輸入 Client ID，按登入 Twitch 授權，確認帳號及僅讀點數兌換權限。應用程式驗證 Twitch 登入名稱、Client ID、使用者 ID、scope，之後列出西陵珩的自訂獎勵。
4. 選擇專用皓賢獎勵。每完成一筆兌換 = 一單位、以去重後 Twitch ID 統計不同股東，顯示匿名代號；不能回售或轉讓換取任何價值。自動認列只在 Twitch 回報 FULFILLED 時發生。若想不用人工審核，請自行在該專用獎勵設定「跳過申請佇列」，確保固定保證取得觀察紀錄、無現金或獎品；若保留佇列，由你在 Twitch 完成才認列。
5. OBS Browser Source: http://localhost:8789/overlay；主持監看 http://localhost:8789/dashboard。保持本機程式開啟，先確認顯示「Twitch 官方監聽中」及新鮮榜單才做一次實際兌換測試。
6. 授權憑證只留程式記憶體；關閉重開需重新授權。觀察紀錄以頻道及 reward ID 隔離保存在 .nagi-local/ 下，不會交付給觀眾或同步 GitHub。不要刪除資料檔；定期備份。斷線期間不保證補回事件，曾斷線會標示需核對。正式記錄不混入 demo 或原 Streamer.bot 資料。

官方文件：[PKCE](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/#pkce-enhanced-authorization-code-grant-flow)、[WebSocket 事件](https://dev.twitch.tv/docs/eventsub/handling-websocket-events/)、[自訂獎勵事件](https://dev.twitch.tv/docs/eventsub/reference/channel-points/)。目前程式在本機與合成事件測試；實際 Twitch 授權及正式兌換需在西陵珩帳號完成才能確認。

### v4 三級認購
選擇三種獎勵：認購皓賢股(10股)、(100股)、(1張＝1,000股)。可同時接收，依完成事件精確股數累計，觀眾 ID 去重。不計未完成及取消。若 v3 已經有任何實際認購，關閉 v3 後將舊資料夾的 .nagi-local 完整複製至 v4 專案資料夾；首次選取獎勵時會保留舊紀錄並按各級實際股數移入，新資料庫和舊檔分開；不重複認列。不必重新註冊 Twitch 應用。

### v5 主播私人股東名冊
在同一個已授權 Twitch 的本機瀏覽器開啟 http://localhost:8789/admin。顯示 Twitch 公開帳號名稱、匿名代號、每個賽季的持股、平均參考值，及逐筆已認列/待確認/取消紀錄。過去的帳號 ID 可透過 Twitch API 取得目前帳號名稱；不存放 email 或 token。此頁僅限主播使用，不得分享或放進 OBS；/overlay 和 /api/state 仍匿名。升級時關閉舊版 CMD，先將 v4 的 .nagi-local 完整備份並複製至新版資料夾，不要刪除或覆寫原有資料。

### v6 皓賢反1（NAGI-R）
開啟本機 http://localhost:8789/quotes 可切換皓賢與皓賢反1；原個股網站提供入口。本機 OBS、名冊及兩檔股東共用同一份實際官方快照，避免不同瀏覽器的反1日基準不一致。反1以 2026/12/29 23:50:17 歷史末筆第21名、100點開始（若在12/30首度啟用），每天以本機前一個觀測日最後一筆價格為基準，日反向漲跌與多方相反；跨整天缺資料或新賽季另建100點基期，舊基期持股不計跨基期報酬。不是正式ETF、沒有真實成交及回兌。

若要啟用反1的固定觀察股獎勵，在 Twitch 內新增「認購皓賢反1(10股)」100點、「認購皓賢反1(100股)」1,000點、「認購皓賢反1(1張)」10,000點。描述清楚是不可退回、無任何現金或點數回兌或獎品的直播觀察記錄；可設定直接完成。保持獎勵啟用但暫停，重新授權後可勾選六種獎勵，確認監聽與既有紀錄才解除暫停。OBS反1網址 http://localhost:8789/overlay?instrument=inverse；多方網址維持不變。升級先停止舊版並完整複製 .nagi-local；不刪原檔。

### v7：合併舊股東、雙向精簡 OBS、認股人氣

**升級前**暫停（勿停用）六個專用獎勵，關閉所有版本 CMD。解壓 v7，雙擊「匯入舊股東.cmd」。分次貼上原先運作的 v5、v6 版本完整資料夾路徑（也可選 v4），每輸入一個按 Enter；全部選完再空白 Enter。工具只讀舊檔、依 Twitch redemption ID 去重，以已完成狀態優先，遇不可安全辨別的衝突停止。會先顯示新舊股數，輸入 YES 後才寫入固定 Windows 位置 `%LOCALAPPDATA%\NAGI-Ladder-Exchange\data`；不修改原始資料夾，已有新版檔案先備份。往後 v7 或相容新版都使用這個固定位置。請勿把股東資料上傳到 GitHub 或聊天。若沒有任何舊版檔案，無法憑空補回觀眾與兌換 ID；勿重複兌換。匯入後啟動 v7，核對股數，再授權/監聽，最後解除暫停。若同時選取的舊檔有多個頻道或相互衝突的兌換，工具停止，原始檔不受影響。

OBS 瀏覽器來源（推薦尺寸 330×125，可依直播縮放）：http://localhost:8789/overlay 同時顯示兩檔股價、日漲幅；單獨多方 /overlay?instrument=long；單獨反1 /overlay?instrument=inverse；原股東 OBS 可使用 /overlay?view=holders（加 &instrument=inverse 切反1）。股東面板與私人名冊仍保留。紅漲綠跌；未更新時標示暫停；新基期 100 非日漲跌。

本機 /quotes 為唯一含觀眾人氣的即時模擬行情，原私人網頁仍是純天梯基本面。多方市場價 = 純排行價 × (1 + 0.05 × 淨人氣 / (5000 + |淨人氣|))。淨人氣 = 本賽季新版有效多方認股減反1認股（每觀眾每方向最多 1000 股列入人氣，不限制實際觀察股數）。因此多空皆影響同一模擬走勢，人氣上限接近 ±5%；反1依含人氣多方價格做日反向計價。舊股東完整保留，歷史兌換不回推新人氣。僅已完成、去重、取得有效觀測的認股才參與人氣；取消及待確認不影響行情。若排行資料不新鮮，等下一次有效快照再更新人氣。人氣與基本面分開呈現；認股只提供固定不可轉讓的觀察體驗，沒有點數回兌、獎品、任何金錢或依漲跌發放的利益。新股價僅娛樂展示。

### v8：主播本人確認的即時換邊、逐筆買點與加權均價

v8 與 v7 使用同一個固定資料位置（Windows `%LOCALAPPDATA%\NAGI-Ladder-Exchange\data`）。先暫停獎勵，關閉 v7 CMD，另外備份該資料夾，解壓 v8 後只打開「啟動皓賢Twitch.cmd」、確認原股數、重新授權並監聽，完成後解除暫停。若 v7 已匯入成功，不需再次執行匯入工具。勿同時開啟舊版；若發生已換邊，舊版畫面不認識換邊紀錄，不可當作現況。

在同一授權瀏覽器開啟 http://localhost:8789/admin 私人名冊，輸入 Twitch 帳號，展開股東 → 選擇方向和欲換邊股數（可部分或全部）→ 確認本人提出要求 →「確認換邊」。同一觀眾等股數換邊，不退點、不扣點、不重做 Twitch 兌換、不產生收益或可兌回價值。可用股只包含已認列的持股，待確認／取消不能換。伺服器再次驗證主播、來源、股數及新方向的有效行情，重送同一操作不重複執行。首筆操作自動留下換邊前的資料備份；原始 Twitch 兌換欄位不修改。每筆獨立換邊紀錄保存移出的原始批次與數量（FIFO）、原方向同基期均價及當時觀測變動、新方向當刻參考買點。換邊後原始股數總量不變，但各方向持股與模擬人氣即時重算。換邊後的股數開始參與目前賽季人氣，反覆換邊不會增發股數。不允許轉讓給其他帳號、動用未確認股、價格乘數換股或退還點數。v7 的人氣公式及每人每方向 1,000 股限額暫不變。

名冊顯示每位觀眾現有多方／反1股數、同一賽季（反1同一基期）的加權平均買點、同基期最新價、觀測點數變動及百分比；跨缺日基期或賽季不合併報酬。換邊前方向的觀測值永久留在操作歷史，新方向的買點取自換邊當下、人氣變動前的有效行情，未承諾報酬。OBS 仍保持精簡兩檔價格與漲幅。換邊功能僅主播本機私有，不開放 OBS 或觀眾直接操作。

### v9：避免自我人氣造成即時報酬、限制巨量換邊

新認股（已完成且取得有效行情）與換邊先投影更新後的同一份雙向價格，再以該價格建立新增部位的參考買點。單筆新增部位當下觀測率為 0%，原持股加權均價及原方向歷史不變，之後才隨行情變動；不是實際收益。待確認或缺有效報價仍不計股／人氣，等有效報價按序認列。舊版參考價原樣保留並標註舊基準，不以現在行情回填舊買點。

**新版人氣**：新版有效原始認股 100% 權重，經換邊的現有股數 50% 權重。每帳號將加權多方扣除加權空方，限制在 −300 至 +300 有效人氣股；再加總各帳號。整體價格因子仍是 5%×有效淨人氣／(5,000＋|有效淨人氣|)，接近但不超過 ±5%。單一帳號有效淨人氣滿額時對純天梯基準的調整約 0.283%，持有 300 或更多並不代表可無限制影響行情。/quotes 分開呈現原始認股與換邊淨人氣（未限幅）及實際有效多空人氣。原始持股和換邊股數不受人氣上限影響。既有新版人氣加入新規則；模型首次轉換當天註明日漲跌含模型調整，不回填歷史。

**防反覆換邊**：同批已換邊持股自換邊時起 10 分鐘內不能再次換邊，其他未鎖的持股仍可立即換。只移轉有可用股數、不扣退點、不轉給其他人。每筆新買點採更新後行情，不可透過反覆切換取得立即的自我價格上升。私人名冊列出可用股數、逐筆買點、個別觀測率及加權均價。暫不啟用時間半衰期（另行評估）。

升級只需暫停認股、備份共用資料位置、關閉 V8 CMD、解壓啟動 V9、確認持股與換邊紀錄、重新授權監聽。不必重新匯入。仍使用 `%LOCALAPPDATA%\NAGI-Ladder-Exchange\data`。舊版切換紀錄不刪除；不能用舊版畫面判斷現況。

### v10：每帳號方向比例人氣、每週重置、主播手動重置

從 V10 開始，不再以 300 股有效人氣作為單帳號上限，而是每個已確認本期立場的帳號最多一票。以其目前全部觀察持股的多空比例計算有效多空票：同一期換邊持股權重 50%，其他持股權重 100%，分母均為原始實際總股數。例如 10 股全看多與 5,000 股全看多各是一票；若有 80% 多方、20% 本期直接認股反1，淨票為 +0.6；若其中反1來自本期換邊，淨票為 +0.7（本期換邊折權重）。跨到下一人氣週期後，不保留上一期換邊的折扣。10 分鐘同批換邊冷卻與 V9 人氣反映後新買點仍保留。

價差因子 = 5% × 所有本期確認帳號的有效淨票數 ÷ (本期確認帳號數 + 4)。加入四票中性緩衝防止少數人獨占行情：1 個帳號全看多約 +1%，10 個帳號全看多約 +3.57%，更多一致立場接近 +5%。可用本機 /quotes 查看有效多空占比及本期已確認人數；剩餘比例為中性（含本期換邊折權重）。

每週一 00:00（台北）自動建立新人氣週期；若程式當時沒有開啟，下一次啟動／有效觀測會按新週期歸零，不補造歷史。升級 V10 嘗試啟用時也建立新週期，不延續 V9 人氣。紀錄仍原樣保留，包含股數、各筆買點、換邊冷卻及原始 Twitch 兌換。

重置後，新完成認股、成功換邊或在私人名冊由主播依本人請求點「確認本期立場」，才讓該帳號按現有持股比例重新參與（重置前已完成、但延後才補行情的認股保留股數，不自動重新投票）；不要求觀眾再消耗忠誠點數。主播可於 /admin 上方「全市場人氣週期」輸入原因、確認、點「重置全市場人氣」立即進入新週期；唯一改變是人氣投票狀態。原始資料不刪除，不會退款、扣點、改帳號持股或向別人發放獎勵。每次手動重置只保存一次，有私人日期／原因紀錄及備份。若官方行情暫未取得，價格等下一筆有效快照才更新，當日漲跌標示含重置／改版。此功能不開放觀眾端。沒有真實收益或回兌。

V10 與 V7 至 V9 使用相同的 Windows 固定資料位置。暫停認股，備份共用資料，關閉 V9 CMD，解壓啟動 V10，核對持股、重新授權與監聽，再解除暫停。不需再次匯入。請勿再用 V9 當作現況面板。

### 直播趨勢雷達：/trend
http://localhost:8789/trend 及 OBS Browser Source http://localhost:8789/trend?obs=1 （推薦先設定 800×520，再依畫面縮放）。原本 /overlay 的兩檔價格小卡維持不變。/quotes 及設定頁均有入口。

- 人氣多空排列比以本期已確認股東的原始多空持股比例分類：多股數大於空股數＝偏多，空大於多＝偏空，相等＝中性。每帳號一次，不以持股多寡當作家數；含尚未確認的總人數另標示。
- 人氣騰落線是本期累計「立場轉強帳號數－轉弱帳號數」（按每次有效觀測與上次同週期立場相比，包括新增確認的多空方向）。不重複累加未變動快照；新週期首筆設0，資料不跨週期。個別方向比較與帳號 ID 只在本機存放，公開行情 API 只有匿名彙總。
- 兩檔價格騰落線按同基期連續有效市場價格觀測，上漲檔數減下跌檔數；由於多／反1通常鏡射，一漲一跌時線不變，不假裝它能單獨代表市場廣度。反1基期／計價模型變更或無效行情時重新建立比較。
- 技術排列以連續已完成的5分K、5／10／20均線計算；價格>MA5>MA10>MA20為多方排列，反序為空方排列，其餘整理；未滿20根連續5分K或價格未更新不硬判。清楚顯示多空比例、整理及待資料。歷史舊點未含人氣資料時留空而非編造。

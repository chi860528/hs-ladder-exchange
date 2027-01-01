# 爐石全球交易所維護

- 主線是 main。正式版在 world-market-v1/，由同名分支觸發 hs-global-indices 的 Workers Builds。根目錄的 Worker 和直播預覽是開發工具。
- 版本與發布流程見 [docs/release.md](docs/release.md)。先跑 npm run verify:integration，再核對 PR 的實測提交。涉及主播版時再比對共用原始碼。只在使用者授權的範圍內合併、部署。
- 分開記錄移植、PR 合併、部署與正式站驗收結果。交付時提供已部署的 SHA、可開啟的正式網址及尚未驗證的功能。
- 使用隔離帳本測試交易與兌換。公開驗收用唯讀請求。保留既有名冊、帳務和配對資料，勿把本機憑證、帳本或主播放送資料加入 Git。

# V34 逐檔清單

[回到審查指南](v34-integration.md) · [從 V33.14.0 比對 V34.0.0](https://github.com/chi860528/hs-ladder-exchange/compare/dc8e64f359eb2f7b478b8441ecf4e32f10a05154...c746f0aac5f33c85bb51df86d538711bbba7d186)

共 183 個 GitHub 變更項目，包含新增 107、修改 71、搬移 5。最後兩份交接文件也計入清單。路徑以儲存庫根目錄為準。個人頭像與歷史榜單樣本未納入。

「沿用 PR」表示內容與原始 PR 最後一筆提交的同路徑檔案逐位元組相同。「延伸 PR」表示原 PR 已修改該路徑，整合時在此基礎上另有調整。「V34 整合」涵蓋其他變更，包括從 PR 程式抽出的新模組。分類依路徑及 Git blob 計算，實作來源仍須參照提交歷史。

## 專案設定與交接（8）

| 變動 | 路徑 | 來源 |
|---|---|---|
| 修改 | [.gitignore](../.gitignore) | 延伸 PR |
| 修改 | [README.md](../README.md) | 延伸 PR |
| 修改 | [build.mjs](../build.mjs) | V34 整合 |
| 新增 | [docs/refactor-handoff.md](../docs/refactor-handoff.md) | 沿用 PR |
| 修改 | [package.json](../package.json) | 延伸 PR |
| 修改 | [wrangler.jsonc](../wrangler.jsonc) | 沿用 PR |
| 新增 | [docs/v34-files.md](../docs/v34-files.md) | V34 整合 |
| 新增 | [docs/v34-integration.md](../docs/v34-integration.md) | V34 整合 |

## 前端頁面與圖表（18）

| 變動 | 路徑 | 來源 |
|---|---|---|
| 新增 | [public/archive.html](../public/archive.html) | 延伸 PR |
| 新增 | [public/index.html](../public/index.html) | 延伸 PR |
| 新增 | [public/scripts/archive.js](../public/scripts/archive.js) | 沿用 PR |
| 搬移 | [public/scripts/calendar-chart.js](../public/scripts/calendar-chart.js) ← `stream/calendar-chart.js` | 沿用 PR |
| 搬移 | [public/scripts/history-chart.js](../public/scripts/history-chart.js) ← `stream/history-chart.js` | 沿用 PR |
| 搬移 | [public/scripts/inverse-reference.js](../public/scripts/inverse-reference.js) ← `stream/inverse-reference.js` | 沿用 PR |
| 搬移 | [public/scripts/market-view.js](../public/scripts/market-view.js) ← `stream/market-view.js` | 沿用 PR |
| 搬移 | [public/scripts/session-chart.js](../public/scripts/session-chart.js) ← `stream/session-chart.js` | 延伸 PR |
| 新增 | [public/scripts/stream-demo.js](../public/scripts/stream-demo.js) | 沿用 PR |
| 新增 | [public/scripts/terminal-archive.js](../public/scripts/terminal-archive.js) | 沿用 PR |
| 新增 | [public/scripts/terminal-bootstrap.js](../public/scripts/terminal-bootstrap.js) | 沿用 PR |
| 新增 | [public/scripts/terminal-controls.js](../public/scripts/terminal-controls.js) | 沿用 PR |
| 新增 | [public/scripts/terminal-render.js](../public/scripts/terminal-render.js) | 沿用 PR |
| 新增 | [public/scripts/terminal-state.js](../public/scripts/terminal-state.js) | 沿用 PR |
| 新增 | [public/stream-demo.html](../public/stream-demo.html) | 延伸 PR |
| 新增 | [public/styles/archive.css](../public/styles/archive.css) | 延伸 PR |
| 新增 | [public/styles/stream-demo.css](../public/styles/stream-demo.css) | 沿用 PR |
| 新增 | [public/styles/terminal.css](../public/styles/terminal.css) | 延伸 PR |

## 測試、建置及比對（53）

| 變動 | 路徑 | 來源 |
|---|---|---|
| 新增 | [scripts/check-market-build.mjs](../scripts/check-market-build.mjs) | V34 整合 |
| 新增 | [scripts/check-shared-core.mjs](../scripts/check-shared-core.mjs) | V34 整合 |
| 新增 | [scripts/compare-baseline.mjs](../scripts/compare-baseline.mjs) | 沿用 PR |
| 新增 | [scripts/compare-current.mjs](../scripts/compare-current.mjs) | V34 整合 |
| 新增 | [scripts/dependency-audit.mjs](../scripts/dependency-audit.mjs) | V34 整合 |
| 新增 | [scripts/dependency-audit.test.mjs](../scripts/dependency-audit.test.mjs) | V34 整合 |
| 新增 | [scripts/shared-core.json](../scripts/shared-core.json) | V34 整合 |
| 修改 | [scripts/test-index.mjs](../scripts/test-index.mjs) | 沿用 PR |
| 修改 | [scripts/test-quote-labels.mjs](../scripts/test-quote-labels.mjs) | 沿用 PR |
| 修改 | [scripts/test-terminal.mjs](../scripts/test-terminal.mjs) | 延伸 PR |
| 新增 | [scripts/test-worker-assets.mjs](../scripts/test-worker-assets.mjs) | 延伸 PR |
| 新增 | [scripts/test-worker.mjs](../scripts/test-worker.mjs) | 沿用 PR |
| 修改 | [scripts/test.mjs](../scripts/test.mjs) | 延伸 PR |
| 新增 | [stream/account-performance-test.mjs](../stream/account-performance-test.mjs) | 沿用 PR |
| 新增 | [stream/admin-holder-refactor-test.mjs](../stream/admin-holder-refactor-test.mjs) | 沿用 PR |
| 新增 | [stream/desktop-boundary-test.mjs](../stream/desktop-boundary-test.mjs) | V34 整合 |
| 新增 | [stream/execution-refactor-test.mjs](../stream/execution-refactor-test.mjs) | 沿用 PR |
| 新增 | [stream/flow-pricing-test.mjs](../stream/flow-pricing-test.mjs) | 沿用 PR |
| 新增 | [stream/import-holders-test.mjs](../stream/import-holders-test.mjs) | V34 整合 |
| 修改 | [stream/inverse-test.mjs](../stream/inverse-test.mjs) | 沿用 PR |
| 新增 | [stream/ledger-positions-refactor-test.mjs](../stream/ledger-positions-refactor-test.mjs) | 沿用 PR |
| 新增 | [stream/local-pages-test.mjs](../stream/local-pages-test.mjs) | 沿用 PR |
| 新增 | [stream/market-read-model-test.mjs](../stream/market-read-model-test.mjs) | 沿用 PR |
| 新增 | [stream/market-transaction-test.mjs](../stream/market-transaction-test.mjs) | 延伸 PR |
| 新增 | [stream/parallel-sync-test.mjs](../stream/parallel-sync-test.mjs) | V34 整合 |
| 新增 | [stream/position-read-model-test.mjs](../stream/position-read-model-test.mjs) | 沿用 PR |
| 新增 | [stream/rank-provider-refactor-test.mjs](../stream/rank-provider-refactor-test.mjs) | 延伸 PR |
| 修改 | [stream/regions-test.mjs](../stream/regions-test.mjs) | 沿用 PR |
| 新增 | [stream/season-bridge-test.mjs](../stream/season-bridge-test.mjs) | 沿用 PR |
| 新增 | [stream/season-confirmation-test.mjs](../stream/season-confirmation-test.mjs) | V34 整合 |
| 新增 | [stream/sentiment-breadth-refactor-test.mjs](../stream/sentiment-breadth-refactor-test.mjs) | 沿用 PR |
| 新增 | [stream/six-product-engine-test.mjs](../stream/six-product-engine-test.mjs) | V34 整合 |
| 新增 | [stream/twitch-host-test.mjs](../stream/twitch-host-test.mjs) | 延伸 PR |
| 修改 | [stream/twitch-socket-test.mjs](../stream/twitch-socket-test.mjs) | V34 整合 |
| 修改 | [stream/v11-test.mjs](../stream/v11-test.mjs) | 沿用 PR |
| 修改 | [stream/v13-test.mjs](../stream/v13-test.mjs) | 沿用 PR |
| 修改 | [stream/v14-test.mjs](../stream/v14-test.mjs) | 沿用 PR |
| 修改 | [stream/v15-test.mjs](../stream/v15-test.mjs) | 沿用 PR |
| 修改 | [stream/v16-session-test.mjs](../stream/v16-session-test.mjs) | 沿用 PR |
| 修改 | [stream/v17-main-test.mjs](../stream/v17-main-test.mjs) | 沿用 PR |
| 修改 | [stream/v17-session-test.mjs](../stream/v17-session-test.mjs) | 沿用 PR |
| 修改 | [stream/v18-calendar-test.mjs](../stream/v18-calendar-test.mjs) | 沿用 PR |
| 修改 | [stream/v19-page-test.mjs](../stream/v19-page-test.mjs) | 沿用 PR |
| 修改 | [stream/v19-session-test.mjs](../stream/v19-session-test.mjs) | 沿用 PR |
| 修改 | [stream/v22-ui-test.mjs](../stream/v22-ui-test.mjs) | 沿用 PR |
| 修改 | [stream/v23-test.mjs](../stream/v23-test.mjs) | 沿用 PR |
| 修改 | [stream/v24-gap-test.mjs](../stream/v24-gap-test.mjs) | 沿用 PR |
| 修改 | [stream/v25-rank-test.mjs](../stream/v25-rank-test.mjs) | V34 整合 |
| 修改 | [stream/v25-search-test.mjs](../stream/v25-search-test.mjs) | 沿用 PR |
| 修改 | [stream/v26-rollover-test.mjs](../stream/v26-rollover-test.mjs) | V34 整合 |
| 新增 | [stream/v31-popularity-limit-test.mjs](../stream/v31-popularity-limit-test.mjs) | V34 整合 |
| 修改 | [stream/v7-test.mjs](../stream/v7-test.mjs) | 沿用 PR |
| 修改 | [worker/test-products.mjs](../worker/test-products.mjs) | V34 整合 |

## 行情、模型與天梯（33）

| 變動 | 路徑 | 來源 |
|---|---|---|
| 修改 | [scripts/dev.mjs](../scripts/dev.mjs) | 沿用 PR |
| 修改 | [stream/breadth.mjs](../stream/breadth.mjs) | 沿用 PR |
| 新增 | [stream/continuity-schema.mjs](../stream/continuity-schema.mjs) | 沿用 PR |
| 修改 | [stream/continuity.mjs](../stream/continuity.mjs) | 沿用 PR |
| 新增 | [stream/fairness-proposal.mjs](../stream/fairness-proposal.mjs) | V34 整合 |
| 新增 | [stream/fairness-state.mjs](../stream/fairness-state.mjs) | V34 整合 |
| 新增 | [stream/flow-pricing.mjs](../stream/flow-pricing.mjs) | 延伸 PR |
| 修改 | [stream/flow-v22.mjs](../stream/flow-v22.mjs) | 延伸 PR |
| 新增 | [stream/flow-v29.mjs](../stream/flow-v29.mjs) | V34 整合 |
| 修改 | [stream/flow.mjs](../stream/flow.mjs) | 沿用 PR |
| 修改 | [stream/independent-market.mjs](../stream/independent-market.mjs) | V34 整合 |
| 修改 | [stream/intraday.mjs](../stream/intraday.mjs) | 沿用 PR |
| 修改 | [stream/inverse.mjs](../stream/inverse.mjs) | 沿用 PR |
| 新增 | [stream/ladder-health.mjs](../stream/ladder-health.mjs) | V34 整合 |
| 新增 | [stream/market-core.mjs](../stream/market-core.mjs) | V34 整合 |
| 新增 | [stream/market-engine.mjs](../stream/market-engine.mjs) | 延伸 PR |
| 新增 | [stream/market-projector.mjs](../stream/market-projector.mjs) | 延伸 PR |
| 新增 | [stream/market-read-model.mjs](../stream/market-read-model.mjs) | 沿用 PR |
| 修改 | [stream/market-tape.mjs](../stream/market-tape.mjs) | 延伸 PR |
| 修改 | [stream/market.mjs](../stream/market.mjs) | 沿用 PR |
| 新增 | [stream/model-registry.mjs](../stream/model-registry.mjs) | 延伸 PR |
| 新增 | [stream/quote-diff.mjs](../stream/quote-diff.mjs) | 沿用 PR |
| 新增 | [stream/quote-fallback.mjs](../stream/quote-fallback.mjs) | 沿用 PR |
| 新增 | [stream/quote.mjs](../stream/quote.mjs) | 沿用 PR |
| 修改 | [stream/quotes.html](../stream/quotes.html) | 沿用 PR |
| 修改 | [stream/rank-search.mjs](../stream/rank-search.mjs) | 延伸 PR |
| 修改 | [stream/regions.mjs](../stream/regions.mjs) | 延伸 PR |
| 新增 | [stream/season-bridge.mjs](../stream/season-bridge.mjs) | 沿用 PR |
| 新增 | [stream/sentiment-model.mjs](../stream/sentiment-model.mjs) | 沿用 PR |
| 修改 | [stream/sentiment.mjs](../stream/sentiment.mjs) | 沿用 PR |
| 修改 | [stream/server.mjs](../stream/server.mjs) | 沿用 PR |
| 新增 | [stream/support-contract.mjs](../stream/support-contract.mjs) | V34 整合 |
| 新增 | [stream/time.mjs](../stream/time.mjs) | 沿用 PR |

## 持倉、交易、帳戶及損益（25）

| 變動 | 路徑 | 來源 |
|---|---|---|
| 修改 | [stream/account-performance.mjs](../stream/account-performance.mjs) | 沿用 PR |
| 新增 | [stream/account-performance/continuity.mjs](../stream/account-performance/continuity.mjs) | 沿用 PR |
| 新增 | [stream/account-performance/evaluator.mjs](../stream/account-performance/evaluator.mjs) | 延伸 PR |
| 新增 | [stream/account-performance/ledger-adapter.mjs](../stream/account-performance/ledger-adapter.mjs) | 延伸 PR |
| 新增 | [stream/account-performance/performance.mjs](../stream/account-performance/performance.mjs) | 沿用 PR |
| 新增 | [stream/account-performance/valuation.mjs](../stream/account-performance/valuation.mjs) | 沿用 PR |
| 新增 | [stream/account-projection.mjs](../stream/account-projection.mjs) | 沿用 PR |
| 新增 | [stream/close-planner.mjs](../stream/close-planner.mjs) | V34 整合 |
| 修改 | [stream/execution.mjs](../stream/execution.mjs) | 沿用 PR |
| 修改 | [stream/holder-access.mjs](../stream/holder-access.mjs) | 沿用 PR |
| 新增 | [stream/holder-crypto.mjs](../stream/holder-crypto.mjs) | 沿用 PR |
| 新增 | [stream/holder-feed.mjs](../stream/holder-feed.mjs) | 沿用 PR |
| 修改 | [stream/import-holders.mjs](../stream/import-holders.mjs) | V34 整合 |
| 新增 | [stream/ledger-core.mjs](../stream/ledger-core.mjs) | 延伸 PR |
| 新增 | [stream/ledger-snapshot.mjs](../stream/ledger-snapshot.mjs) | 沿用 PR |
| 修改 | [stream/ledger.mjs](../stream/ledger.mjs) | 沿用 PR |
| 新增 | [stream/lots.mjs](../stream/lots.mjs) | 延伸 PR |
| 新增 | [stream/nagi2-ledger.mjs](../stream/nagi2-ledger.mjs) | V34 整合 |
| 新增 | [stream/order-execution.mjs](../stream/order-execution.mjs) | 延伸 PR |
| 新增 | [stream/position-read-model.mjs](../stream/position-read-model.mjs) | 沿用 PR |
| 修改 | [stream/positions.mjs](../stream/positions.mjs) | 延伸 PR |
| 新增 | [stream/recognition-receipts.mjs](../stream/recognition-receipts.mjs) | V34 整合 |
| 新增 | [stream/sentiment-ledger.mjs](../stream/sentiment-ledger.mjs) | 沿用 PR |
| 新增 | [stream/support-ledger.mjs](../stream/support-ledger.mjs) | V34 整合 |
| 新增 | [stream/switch-planner.mjs](../stream/switch-planner.mjs) | 沿用 PR |

## 串接、儲存及管理介面（21）

| 變動 | 路徑 | 來源 |
|---|---|---|
| 新增 | [stream/admin-viewmodel.mjs](../stream/admin-viewmodel.mjs) | 沿用 PR |
| 修改 | [stream/data-dir.mjs](../stream/data-dir.mjs) | V34 整合 |
| 新增 | [stream/feed-transport.mjs](../stream/feed-transport.mjs) | V34 整合 |
| 新增 | [stream/formatters.mjs](../stream/formatters.mjs) | 沿用 PR |
| 新增 | [stream/http-middleware.mjs](../stream/http-middleware.mjs) | 沿用 PR |
| 新增 | [stream/market-transaction.mjs](../stream/market-transaction.mjs) | 延伸 PR |
| 修改 | [stream/migration.mjs](../stream/migration.mjs) | 延伸 PR |
| 修改 | [stream/public-feed.mjs](../stream/public-feed.mjs) | 沿用 PR |
| 新增 | [stream/public-sync.mjs](../stream/public-sync.mjs) | 延伸 PR |
| 新增 | [stream/store.mjs](../stream/store.mjs) | 延伸 PR |
| 新增 | [stream/transaction-journal.mjs](../stream/transaction-journal.mjs) | V34 整合 |
| 修改 | [stream/twitch-admin.mjs](../stream/twitch-admin.mjs) | 沿用 PR |
| 新增 | [stream/twitch-auth.mjs](../stream/twitch-auth.mjs) | 沿用 PR |
| 修改 | [stream/twitch-events.mjs](../stream/twitch-events.mjs) | 沿用 PR |
| 修改 | [stream/twitch-server.mjs](../stream/twitch-server.mjs) | 延伸 PR |
| 修改 | [stream/twitch-socket.mjs](../stream/twitch-socket.mjs) | V34 整合 |
| 新增 | [stream/twitch-users.mjs](../stream/twitch-users.mjs) | 沿用 PR |
| 新增 | [stream/views/admin-page-assets.mjs](../stream/views/admin-page-assets.mjs) | 沿用 PR |
| 新增 | [stream/views/admin-page.mjs](../stream/views/admin-page.mjs) | 沿用 PR |
| 新增 | [stream/views/local-pages.mjs](../stream/views/local-pages.mjs) | 沿用 PR |
| 新增 | [stream/views/status-page.mjs](../stream/views/status-page.mjs) | 延伸 PR |

## 排行榜、HTTP 與市場轉接（13）

| 變動 | 路徑 | 來源 |
|---|---|---|
| 修改 | [worker/collector.mjs](../worker/collector.mjs) | V34 整合 |
| 修改 | [worker/generated.mjs](../worker/generated.mjs) | V34 整合 |
| 修改 | [worker/handler.mjs](../worker/handler.mjs) | V34 整合 |
| 新增 | [worker/http.mjs](../worker/http.mjs) | 沿用 PR |
| 新增 | [worker/index-service.mjs](../worker/index-service.mjs) | 沿用 PR |
| 修改 | [worker/index.js](../worker/index.js) | 沿用 PR |
| 新增 | [worker/leaderboard-page.mjs](../worker/leaderboard-page.mjs) | 沿用 PR |
| 新增 | [worker/leaderboard-service.mjs](../worker/leaderboard-service.mjs) | 延伸 PR |
| 新增 | [worker/live-market-proxy.mjs](../worker/live-market-proxy.mjs) | 延伸 PR |
| 新增 | [worker/node-worker.mjs](../worker/node-worker.mjs) | 沿用 PR |
| 新增 | [worker/player-locator.mjs](../worker/player-locator.mjs) | 延伸 PR |
| 修改 | [worker/products.mjs](../worker/products.mjs) | V34 整合 |
| 新增 | [worker/worker.mjs](../worker/worker.mjs) | 沿用 PR |

## 全球站與應援同步（12）

| 變動 | 路徑 | 來源 |
|---|---|---|
| 修改 | [world-market-v1/package.json](../world-market-v1/package.json) | V34 整合 |
| 修改 | [world-market-v1/worker/account-runtime.mjs](../world-market-v1/worker/account-runtime.mjs) | V34 整合 |
| 修改 | [world-market-v1/worker/native-quote.mjs](../world-market-v1/worker/native-quote.mjs) | V34 整合 |
| 修改 | [world-market-v1/worker/products.mjs](../world-market-v1/worker/products.mjs) | V34 整合 |
| 修改 | [world-market-v1/worker/public-book-panel.html](../world-market-v1/worker/public-book-panel.html) | V34 整合 |
| 修改 | [world-market-v1/worker/public-views.mjs](../world-market-v1/worker/public-views.mjs) | V34 整合 |
| 新增 | [world-market-v1/worker/support-client.mjs](../world-market-v1/worker/support-client.mjs) | V34 整合 |
| 新增 | [world-market-v1/worker/support-client.test.mjs](../world-market-v1/worker/support-client.test.mjs) | V34 整合 |
| 新增 | [world-market-v1/worker/support-contract.mjs](../world-market-v1/worker/support-contract.mjs) | V34 整合 |
| 修改 | [world-market-v1/worker/support-publish.mjs](../world-market-v1/worker/support-publish.mjs) | V34 整合 |
| 新增 | [world-market-v1/worker/support-snapshot.mjs](../world-market-v1/worker/support-snapshot.mjs) | V34 整合 |
| 修改 | [world-market-v1/worker/version.mjs](../world-market-v1/worker/version.mjs) | V34 整合 |

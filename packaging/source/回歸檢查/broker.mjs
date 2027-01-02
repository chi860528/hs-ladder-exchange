// 使用 Node.js 24 執行。唯一參數為完整解壓目錄的絕對路徑。
// 只載入受信任版本的雲端程式碼。所有請求都由記憶體中的 Worker 直接處理。
// 不使用正式帳號、配對檔或磁碟資料庫，不開啟網路服務。金額欄位均以分為單位。
// 結束碼 0 全部通過，1 規則落差，2 環境或測試前提不符。
import { readFileSync, readdirSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { createHash, randomBytes, randomUUID, webcrypto } from 'node:crypto';
import * as vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const now = Date.parse('2027-01-02T12:00:00+08:00');
const origin = 'https://broker-test.invalid';
const symbol = 'NAGI';
const money = cents => (cents / 100).toFixed(2);
function ensure(condition, reason) {
  if (!condition) throw new Error(reason);
}
function shortError(e) {
  return String(e.message ?? e).replace(/[\r\n]+/g, ' ').slice(0, 220);
}

// 直接在隔離環境中載入完整的離線 Worker。新增的兩個匯出只存在於測試記憶體，
// 以便建立合成帳戶，不修改原始檔、發行人設定或 SQL 約束。
async function loadWorker(root) {
  const source = readFileSync(join(root, 'worker', 'index.mjs'), 'utf8');
  const context = vm.createContext({
    URL, URLSearchParams, TextEncoder, TextDecoder, Request, Response, Headers,
    AbortSignal, atob, btoa, structuredClone, crypto: webcrypto,
    Date: class extends Date { static now() { return now; } },
    fetch: async () => Response.json({ offline: true }, { status: 503 }),
  });
  const module = new vm.SourceTextModule(source + '\nexport {issuePaperSession, ISSUER_LOGIN};\n', {
    context, identifier: 'broker-under-test.mjs',
  });
  await module.link(() => { throw Error('離線 Worker 不可載入外部模組。'); });
  await module.evaluate({ timeout: 3000 });
  const { default: worker, issuePaperSession, ISSUER_LOGIN: issuerLogin } = module.namespace;
  ensure(worker?.fetch && issuePaperSession && issuerLogin, '找不到雲端入口或測試登入函式，請檢查版本。');
  return { worker, issuePaperSession, issuerLogin };
}

// 用 SQLite 模擬 Worker 的 D1 查詢與交易。讀取後的回呼只用於模擬名冊查詢途中掛單。
function emulateDB(db) {
  const hooks = { afterAccounts: null };
  function prepare(sql, args = []) {
    return {
      bind: (...values) => prepare(sql, values),
      async first() { return db.prepare(sql).get(...args) ?? null; },
      async all() {
        const results = db.prepare(sql).all(...args);
        if (hooks.afterAccounts && /\bFROM\s+paper_accounts\b/i.test(sql)) {
          const callback = hooks.afterAccounts;
          hooks.afterAccounts = null;
          await callback();
        }
        return { results };
      },
      async run() { return { meta: { changes: Number(db.prepare(sql).run(...args).changes) } }; },
    };
  }
  async function batch(queries) {
    db.exec('BEGIN');
    try {
      const results = [];
      for (const q of queries) results.push(await q.run());
      db.exec('COMMIT');
      return results;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  return { DB: { prepare, batch }, hooks };
}

async function fixture(app, db) {
  const { DB, hooks } = emulateDB(db);
  const broker = randomBytes(32).toString('base64url');
  const env = { DB, PUBLISH_KEY_SHA256: createHash('sha256').update(broker).digest('hex') };
  const viewer = await app.issuePaperSession(env, 'synthetic-viewer', now);
  const account = JSON.parse(Buffer.from(viewer.token.split('.')[0], 'base64url')).account;
  async function request(path, payload, auth = viewer.token) {
    const init = { headers: { origin, 'content-type': 'application/json', authorization: 'Bearer ' + auth } };
    if (payload !== undefined) Object.assign(init, { method: 'POST', body: JSON.stringify(payload) });
    const res = await app.worker.fetch(new Request(origin + path, init), env);
    ensure(res.status < 500 && res.status !== 404, path + ' 回傳 HTTP ' + res.status + '，請確認測試介面。');
    return { status: res.status, body: await res.json() };
  }
  async function ok(...args) {
    const result = await request(...args);
    ensure(result.status === 200, args[0] + ' 前置操作失敗，HTTP ' + result.status);
    return result.body;
  }
  function mark(price, fresh = true) {
    const t = now - 1000;
    const payload = { season: 159, fresh, observedAt: t, quoteAt: t, long: { price },
      inverse: { price: 100 }, inverseSeriesId: '159:' + t,
      settlement: { season: 158, nextSeason: 159, closeAt: t - 2000, openedAt: t - 1000 } };
    db.prepare('INSERT OR REPLACE INTO market_feed (id,quote_at,synced_at,payload) VALUES(1,?,?,?)')
      .run(t, now, JSON.stringify(payload));
  }
  const order = (side, quantity, priceCents, auth) => ok('/api/exchange/order',
    { symbol, side, quantity, priceCents, orderId: randomUUID(),
      ...(['short', 'cover'].includes(side) ? { shortMarginPct: 100 } : {}) }, auth);
  mark(100);
  const initial = await ok('/api/paper/start', {});
  ensure(initial.balanceCents === 10000000 && initial.products.find(p => p.symbol === symbol)?.cents === 10000,
    '預設額度或測試參考價已更動，請先更新測試前提。');
  return { db, hooks, broker, account, request, ok, mark, order, env, app };
}

const tests = [];
const check = (name, test) => tests.push({ name, test });

check('有行情後斷線拒絕新委託，舊單可撤回', async ({ order, mark, request, ok }) => {
  const placed = await order('buy', 4, 10000);
  ensure(placed.order?.status === 'open', '測試掛單未成立。');
  mark(100, false);
  const next = await request('/api/exchange/order', {
    symbol, side: 'buy', quantity: 1, priceCents: 10000, orderId: randomUUID(),
  });
  const cancel = await request('/api/exchange/cancel', { orderId: placed.order.orderId });
  const a = await ok('/api/paper/account');
  return [next.status === 409 && cancel.status === 200 && a.balanceCents === 10000000,
    '新增 ' + next.status + '，撤單 ' + cancel.status + '，可用 ' + money(a.balanceCents),
    '新增 409，撤單 200，可用 100000.00'];
});

check('舊式當沖專區需核准信用戶，與撮合簿開空分開', async ({ db, broker, ok, request }) => {
  await ok('/api/paper/daytrade/broker/policy', { symbol, enabled: true, revision: 0 }, broker);
  ensure(db.prepare('SELECT count(*) AS n FROM paper_credit_approval').get().n === 0, '測試戶已有授信。');
  const dt = '/api/paper/daytrade/';
  const input = { symbol, side: 'sell_first', quantity: 10 };
  let result = await request(dt + 'preview', input);
  if (result.status === 200) {
    const { priceCents, quoteAt, revision, policyRevision, openedDay, expiresAt, confirmToken } = result.body;
    result = await request(dt + 'order', { ...input, priceCents, quoteAt, revision, policyRevision,
      openedDay, expiresAt, confirmToken, orderId: randomUUID() });
  }
  const positions = (await ok(dt + 'account')).positions;
  const n = positions.reduce((sum, p) => sum + p.quantity, 0);
  const rejected = [403, 409].includes(result.status) &&
    /核准|核定|審核|授信|個人|申請|資格|權限|當沖戶|額度/.test(result.body.error || '');
  return [rejected && n === 0, 'HTTP ' + result.status + '，未平倉 ' + n + ' 股',
    '因未核定拒絕，未平倉 0 股'];
});

check('最後一筆融資全數清償時納入可釋放擔保', async ({ broker, account, ok, request, mark }) => {
  const m = '/api/paper/margin/';
  await ok(m + 'approval', { revision: 0, confirmed: true });
  await ok(m + 'approval/broker', { account, revision: 1, status: 'approved', financing_cents: 100000000,
    short_cents: 0, borrow_cents: 0, reason: '合成測試' }, broker);
  await ok(m + 'policy', { symbol, revision: 0, financing: true, margin_short: false, borrow: false }, broker);
  async function transact(action, quantity) {
    const preview = await request(m + 'preview', { action, quantity, symbol });
    if (preview.status !== 200) return preview;
    const { priceCents, quoteAt, revision, policyRevision, approvalRevision,
      planHash, expiresAt, confirmToken } = preview.body;
    return request(m + 'order', { action, quantity, symbol, priceCents, quoteAt, revision, policyRevision,
      approvalRevision, planHash, expiresAt, confirmToken, orderId: randomUUID() });
  }
  ensure((await transact('finance_buy', 2000)).status === 200, '融資部位建立失敗。');
  mark(55);
  ensure((await transact('credit_topup', 19715)).status === 200, '信用補繳未完成。');
  const before = await ok('/api/paper/account');
  ensure(before.balanceCents === 0 && before.balanceSheet?.netEquityCents === 971500,
    '費率或擔保規則已變，請更新預期值。');
  const out = await transact('finance_sell', 2000);
  const after = await ok('/api/paper/account');
  // 110,000 賣款 + 19,715 解鎖 − 120,000 貸款 − 156.75 費用。
  const passed = out.status === 200 && after.balanceCents === 955825 &&
    after.balanceSheet.assets.creditExtraCents === 0 && after.balanceSheet.liabilities.financePrincipalCents === 0;
  return [passed, 'HTTP ' + out.status + '，可用 ' + money(after.balanceCents) +
    '，剩餘本金 ' + money(after.balanceSheet.liabilities.financePrincipalCents), '可用 9558.25，本金及追加擔保均為 0'];
});

check('名冊讀取途中掛賣 4 股，總持股始終為 10 股', async ({ db, hooks, account, broker, order, ok, request }) => {
  const lot = { day: '2027-01-01', quantity: 10, costCents: 80000 };
  db.prepare('UPDATE paper_accounts SET positions_json=? WHERE account_id=?')
    .run(JSON.stringify({ [symbol]: { quantity: 10, costCents: 80000, lots: [lot] } }), account);
  const path = '/api/paper/portfolio/broker';
  const read = async () => (await ok(path, undefined, broker)).items[0];
  const before = await read();
  hooks.afterAccounts = () => order('sell', 4, 10000);
  const mixed = await request(path, undefined, broker);
  ensure(!hooks.afterAccounts, '名冊讀取方式已變，需調整並行測試的插入時機。');
  const after = await read();
  ensure(before.shares === 10 && after.positions[0]?.reservedQuantity === 4,
    '測試前後的持股或預留股數不符。');
  const during = mixed.body.items?.[0];
  const consistent = x => x?.shares === 10 && x.costCents === 80000 && x.marketCents === 100000;
  const retry = mixed.status === 409;
  return [(retry || consistent(during)) && consistent(after),
    '前 ' + before.shares + '，途中 ' + (retry ? '拒絕混合快照' : during?.shares ?? '無資料') + '，後 ' + after.shares,
    '10、10、10，或偵測版本衝突後重試'];
});

check('券商發行與賣款分帳，個人不能賣庫存或與券商互相成交',
  async ({ app, db, env, account, broker, ok, request, order }) => {
  db.prepare('INSERT INTO paper_identity(account_id,login,verified_at) VALUES(?,?,?)')
    .run(account, app.issuerLogin, now - 1000);
  const capital = '/api/exchange/capital', manager = () => ok('/api/exchange/issuer', undefined, broker);
  const personal = () => db.prepare('SELECT * FROM paper_accounts WHERE account_id=?').get(account);
  const before = JSON.stringify(personal());
  await ok('/api/exchange/issuer', { symbol, quantity: 10, priceCents: 10000,
    confirmed: true, issueId: randomUUID() }, broker);
  const privateView = await manager();
  const inventory = view => view.products.find(p => p.symbol === symbol).capital;
  ensure(privateView.brokerSeparated && privateView.issuer.accountId !== account &&
    privateView.issuer.balanceCents === 0 && inventory(privateView).available === 10,
    '券商庫存未獨立入帳。');
  const personalOrder = side => request('/api/exchange/order', {
    symbol, side, quantity: 1, priceCents: 10500, orderId: randomUUID(),
  });
  ensure((await personalOrder('sell')).status === 409, '個人可賣出券商庫存。');
  const sale = { action: 'sell', symbol, revision: privateView.issuer.revision,
    quantity: 10, priceCents: 10500, confirmed: true, issueId: randomUUID() };
  ensure((await request(capital, sale)).status === 401, '個人可使用券商掛賣介面。');
  await ok(capital, sale, broker);
  const crossed = await personalOrder('buy');
  ensure(crossed.status === 409 && crossed.body.code === 'SELF_TRADE', '允許本人與券商成交。');
  const buyer = await app.issuePaperSession(env, 'synthetic-buyer', now);
  await ok('/api/paper/start', {}, buyer.token);
  await order('buy', 10, 10500, buyer.token);
  const updated = await manager();
  const roster = (await ok('/api/paper/portfolio/broker', undefined, broker)).items;
  ensure(roster.length === 2 && !roster.some(v => v.accountRef === updated.issuer.accountId) &&
    roster.find(v => v.accountRef === account)?.shares === 0 &&
    roster.reduce((n, v) => n + v.shares, 0) === 10,
    '名冊包含券商、重複計股或遺漏買方。');
  const publicView = (await ok(capital)).products.find(p => p.symbol === symbol);
  ensure(publicView.issued === 10 && publicView.circulating === 10 &&
    !('inventory' in publicView) && !('accountId' in publicView), '公開股本資訊不符。');
  const a = await ok('/api/paper/account');
  const tape = db.prepare('SELECT * FROM exchange_trades').get();
  ensure(tape.sell_account === updated.issuer.accountId && tape.seller_realized_cents === 5000 &&
    tape.intraday_qty === 0 && tape.intraday_realized_cents === 0, '券商賣款或當沖分類不符。');
  return [JSON.stringify(personal()) === before && a.intraday.quantity === 0 &&
    a.realizedCents === 0 && updated.issuer.balanceCents === 105000 &&
    inventory(updated).inventory === 0 && inventory(updated).reconciled,
    '券商賣款 ' + money(updated.issuer.balanceCents) + '，個人已實現 ' + money(a.realizedCents),
    '券商賣款 1050.00，個人餘額、持股及損益均未改變'];
});

check('撮合簿 100% 保證金、成交價補繳、部分成交撤單與回補守恆',
  async ({ app, db, env, account, broker, ok, request, mark, order }) => {
  // Exercise the journal-backed branch too. This table lives only in this
  // isolated in-memory fixture, never in any user data or production DB.
  db.exec(`CREATE TABLE IF NOT EXISTS exchange_short_margin_events (
    trade_id TEXT NOT NULL, intent TEXT NOT NULL, account_id TEXT NOT NULL,
    symbol TEXT NOT NULL, delta_cents INTEGER NOT NULL, created_at INTEGER NOT NULL,
    PRIMARY KEY(trade_id, intent))`);
  env.BOOK_MARGIN = 'active';
  // Two independent synthetic users. Give the short seller exactly 200 runestones.
  db.prepare('INSERT INTO paper_identity(account_id,login,verified_at) VALUES(?,?,?)')
    .run(account, app.issuerLogin, now - 1000);
  await ok('/api/exchange/issuer', { symbol, quantity: 10, priceCents: 10000,
    confirmed: true, issueId: randomUUID() }, broker);
  const { token } = await app.issuePaperSession(env, 'synthetic-short', now);
  const id = JSON.parse(Buffer.from(token.split('.')[0], 'base64url')).account;
  await ok('/api/paper/start', {}, token);
  db.prepare('UPDATE paper_accounts SET balance_cents = 20000 WHERE account_id = ?').run(id);
  const path = '/api/exchange/order';
  const cancel = (orderId, auth) => ok('/api/exchange/cancel', { orderId }, auth);
  let markCents = 10000;
  async function checkFunds(cash, filled, pending, extra, debt) {
    const owner = await ok('/api/paper/account');
    const trader = await ok('/api/paper/account', undefined, token);
    const book = trader.orderbook;
    const { assets, liabilities } = trader.balanceSheet;
    ensure(trader.balanceCents === cash && assets.availableCashCents === cash, '可用餘額不符');
    ensure(book.shortCollateralCents === filled && assets.bookShortCollateralCents === filled &&
      assets.bookShortProceedsCents === filled && liabilities.bookShortCoverCents === debt * markCents,
      '已成交保證金、賣款或負債不符');
    ensure(book.pendingShortCollateralCents === pending && assets.orderShortEscrowCents === pending &&
      assets.orderBuyEscrowCents === extra, '未成交預扣不符');
    const report = await ok('/api/exchange/issuer', undefined, broker);
    const capital = report.products.find(p => p.symbol === symbol).capital;
    ensure(book.shortMarginPct === 100 && capital.reconciled && capital.netShares === 10 &&
      capital.shortDebt === debt && capital.shortProceedsCents === filled &&
      capital.shortCollateralCents === filled && capital.pendingShortCollateralCents === pending,
      '券商股本與個人空單不符');
    const total = [owner, trader].reduce((sum, x) => {
      const a = x.balanceSheet.assets;
      return sum + a.availableCashCents + a.orderBuyEscrowCents + a.orderShortEscrowCents +
        a.bookShortProceedsCents + a.bookShortCollateralCents;
    }, 0);
    ensure(total + report.issuer.balanceCents === 10020000, '個人與券商現金、圈存及鎖定賣款加總不符');
    const institution = report.issuer.balanceCents + capital.inventory * markCents;
    ensure(owner.balanceSheet.netEquityCents + trader.balanceSheet.netEquityCents + institution ===
      total + report.issuer.balanceCents + 10 * markCents, '券商與交易雙方權益合計與已發行股數不符');
    return trader;
  }

  // The limit can be funded, but the full fill at the standing bid cannot.
  const high = await order('buy', 2, 10001);
  const before = await checkFunds(20000, 0, 0, 0, 0);
  const ask = { symbol, side: 'short', quantity: 2, priceCents: 10000, orderId: randomUUID() };
  const missing = await request(path, ask, token);
  ensure([400, 409].includes(missing.status), '開空缺少 100% 確認仍被受理');
  const rejected = await request(path, { ...ask, shortMarginPct: 100 }, token);
  const after = await checkFunds(20000, 0, 0, 0, 0);
  ensure(rejected.status === 409 && after.revision === before.revision &&
    db.prepare('SELECT count(*) n FROM exchange_trades').get().n === 0 &&
    db.prepare('SELECT count(*) n FROM exchange_orders').get().n === 1, '補繳不足未整單拒絕');
  await cancel(high.order.orderId);

  // One share fills at 100.01, one stays open at 99.00. Cancellation returns only 99.00.
  await order('buy', 1, 10001);
  const sold = await order('short', 2, 9900, token);
  ensure(sold.order.filled === 1 && sold.order.remaining === 1, '缺少部分成交');
  await checkFunds(99, 10001, 9900, 0, 1);
  const replay = await ok(path, { ...ask, orderId: sold.order.orderId, priceCents: 9900 }, token);
  ensure(replay.replayed === true, '同編號重送未回傳原收據');
  await cancel(sold.order.orderId, token);
  await checkFunds(9999, 10001, 0, 0, 1);

  // A 210.02 cover needs only 10.00 extra. Canceling it must not release the pledge.
  mark(210);markCents = 21000;
  const held = await order('cover', 1, 21002, token);
  await checkFunds(8999, 10001, 0, 1000, 1);
  await cancel(held.order.orderId, token);
  await checkFunds(9999, 10001, 0, 0, 1);
  await order('sell', 1, 21000);
  await order('cover', 1, 21002, token);
  const flat = await checkFunds(9001, 0, 0, 0, 0);
  const journal = db.prepare('SELECT intent,delta_cents FROM exchange_short_margin_events WHERE account_id=? ORDER BY intent').all(id);
  ensure(journal.length === 2 && journal[0].intent === 'cover' && journal[0].delta_cents === -10001 &&
    journal[1].intent === 'short' && journal[1].delta_cents === 10001, '保證金日誌重複或金額不符');
  return [flat.realizedCents === -10999 && !flat.orderbook.shorts.length,
    '可用 ' + money(flat.balanceCents) + '，已實現 ' + money(flat.realizedCents),
    '可用 90.01，已實現 -109.99，未回補 0 股'];
});

check('名冊缺少觀眾 Client ID 時保留雲端原登入設定', async ({ ok, request, broker }) => {
  const clientId = randomBytes(15).toString('hex');
  const payload = { version: 1, clientId, records: [] };
  const config = () => ok('/api/holder-config');
  await ok('/api/publish-holders', payload, broker);
  ensure((await config()).clientId === clientId, '無法建立合成登入設定。');
  const next = await request('/api/publish-holders', { ...payload, clientId: null }, broker);
  const current = await config();
  return [current.clientId === clientId, 'HTTP ' + next.status + '，原設定' +
    (current.clientId === clientId ? '保留' : '未保留'), '拒收缺值或保留原 Client ID'];
});

async function main() {
  const source = process.argv[2];
  ensure(source && isAbsolute(source), '請提供解壓根目錄的絕對路徑。');
  ensure(Number(process.versions.node.split('.')[0]) >= 24, '請以 Node.js 24 或以上執行。');
  if (typeof vm.SourceTextModule !== 'function') {
    // Node 24 requires this flag for isolated ES modules, including on Windows.
    ensure(!process.execArgv.includes('--experimental-vm-modules'), '執行環境缺少 VM 模組支援。');
    const child = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings=ExperimentalWarning',
      fileURLToPath(import.meta.url), source], { stdio: 'inherit' });
    if (child.error) throw child.error;
    process.exitCode = child.status ?? 2;
    return;
  }
  const { DatabaseSync } = await import('node:sqlite');
  const root = join(source, '離線驗收');
  const app = await loadWorker(root);
  const migrations = join(root, 'drizzle');
  const sql = readdirSync(migrations).filter(x => x.endsWith('.sql')).sort()
    .map(n => readFileSync(join(migrations, n), 'utf8'));
  ensure(sql.length > 0, '缺少資料表結構。');
  let passed = 0, failed = 0, errors = 0;
  for (const { name, test } of tests) {
    const db = new DatabaseSync(':memory:');
    try {
      for (const script of sql) db.exec(script);
      const [success, actual, expected] = await test(await fixture(app, db));
      if (success) passed++;
      else failed++;
      console.log((success ? 'PASS' : 'FAIL') + '  ' + name);
      console.log('      實際 ' + actual + ' ｜ 預期 ' + expected);
    } catch (e) {
      errors++;
      console.log('ERROR ' + name + ' ｜ ' + shortError(e));
    } finally {
      db.close();
    }
  }
  console.log('券商回歸檢查  通過 ' + passed + '，落差 ' + failed + '，工具錯誤 ' + errors);
  process.exitCode = errors ? 2 : failed ? 1 : 0;
}
main().catch(e => {
  console.error('ERROR 券商檢查無法啟動 ｜ ' + shortError(e));
  process.exitCode = 2;
});

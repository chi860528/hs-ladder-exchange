// Node 24。參數為解壓後的套件根目錄。請只對可信任的專案副本執行。
// 載入本機純邏輯，所有事件、計時器、訂閱及名冊都在記憶體。
// 不載入整支 twitch-server，不讀取帳戶資料，不啟動伺服器。
import { readFileSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { registerHooks } from 'node:module';

const root = process.argv[2];
if (!root || !isAbsolute(root) || Number(process.versions.node.split('.')[0]) < 24) {
  console.error('ERROR 請用 Node 24 執行，並提供解壓後套件的絕對路徑。');
  process.exit(2);
}
const local = join(root, '正式串接', 'stream');
const globalDir = join(root, '開發備份', '全球行情', 'worker');
const read = name => readFileSync(join(local, name + '.mjs'), 'utf8').replaceAll('\r\n', '\n');
const moduleURL = (dir, name) => pathToFileURL(join(dir, name + '.mjs')).href;

// 只允許這組已核對的業務邏輯相依項。版本若改為匯入其他模組，先檢查測試接點。
const allowed = new Set([
  ...['time', 'support-contract', 'support-ledger', 'support-admin', 'gap-log', 'twitch-events', 'twitch-socket',
      'admin-ui', 'site-links', 'ledger-core', 'quote'].map(n => moduleURL(local, n)),
  ...['market-rules','support-contract','products', 'fairness-state', 'fairness-proposal', 'season'].map(n => moduleURL(globalDir, n)),
  'node:crypto',
]);
registerHooks({
  resolve(specifier, context, next) {
    const result = next(specifier, context);
    if (!allowed.has(result.url)) throw Error('相依模組超出唯讀測試清單 '+specifier);
    return result;
  }
});
const offline = () => { throw Error('本檢查不允許對外連線'); };
globalThis.fetch = offline;
globalThis.WebSocket = class { constructor() { offline(); } };

const tally = { PASS: 0, FAIL: 0, OBS: 0, ERROR: 0 };
function report(state, label, actual, expected) {
  tally[state]++;
  console.log(`${state}  ${label}｜實際 ${actual}｜${state === 'OBS' ? '待確認' : '預期'} ${expected}`);
}
async function test(label, run) {
  try {
    const [ok, actual, expected] = await run();
    report(ok == null ? 'OBS' : ok ? 'PASS' : 'FAIL', label, actual, expected);
  } catch (e) {
    report('ERROR', label, e.message, '檢查套件版本、檔案與測試接點');
  }
}

const sec = 1000, base = Date.parse('2027-01-03T23:59:00+08:00');
const broadcaster = '101';
const symbols = ['NAGI', 'NAGIL', 'NAGIR', 'JS5', 'SHAXY', 'TW10'];
const getLocal = name => import(moduleURL(local, name));
async function fixture() {
  const api = await getLocal('support-ledger');
  const rewards = symbols.map((k, i) => ({
    title: api.PRODUCT_SUPPORT_TITLES[k], id: 'abcdef'[i].repeat(36),
    cost: 1500, is_enabled: true, is_user_input_required: false
  }));
  const map = api.productSupportRewards(rewards);
  const ledger = api.newProductSupportLedger(broadcaster, map, base - sec);
  const vote = (symbol, id = symbol) => ({
    redemptionId: id, user: {id:'202'}, broadcaster: {id:broadcaster},
    reward: {id:map[symbol]}, redeemedEventAt: base, fulfilledEventAt: base, status:'FULFILLED'
  });
  return {api, rewards, ledger, map, vote};
}

// 只取用現行伺服器中的設定與回呼。檔案結構異動時回報 ERROR，避免將工具失效誤判成通過。
function sourceBlock(text, pattern, name) {
  const found = text.match(pattern);
  if (!found) throw Error('無法定位 ' + name);
  return found[0];
}
function evaluate(code, context) {
  return runInNewContext(code, context, {timeout:1000, codeGeneration:{strings:false, wasm:false}});
}

await test('六檔首票、重播、冷卻與衍生商品', async () => {
  const {api, ledger, vote} = await fixture();
  let current = ledger, dedup = 0, cooldown = 0;
  for (const s of symbols) {
    current = api.recordSupport(current, vote(s), base).ledger;
    const replay = api.recordSupport(current, vote(s), base);
    const second = api.recordSupport(replay.ledger, vote(s, s + '2'), base);
    dedup += Number(replay.result === 'duplicate');
    cooldown += Number(second.result === 'repeat');
    current = second.ledger;
  }
  const rows = api.supportSummary(current, base).symbols;
  const counts = symbols.map(k => rows[k].up);
  const priced = symbols.every(k => Math.abs(rows[k].adjustment - .02 / 3) < 1e-9);
  const ok = counts.every(x => x === 1) && dedup === 6 && cooldown === 6 && priced;
  return [ok, `票數 ${counts.join('/')}，去重 ${dedup}，冷卻 ${cooldown}，首票加成 ${priced ? '約 0.67%' : '異常'}`,
    '各 1 票，去重及冷卻各 6 次，各檔首票加成約 0.67%'];
});

await test('暫停前待審、恢復後才完成', async () => {
  const {api, ledger, vote} = await fixture();
  const event = vote('JS5');
  const pending = api.recordSupport(ledger, {...event, status:'UNFULFILLED'}, base).ledger;
  const paused = api.setSupportListening(pending, false, base + sec);
  const live = api.setSupportListening(paused, true, base + 2*sec);
  const now = base + 3*sec;
  const item = api.pendingSupportPreviews(live, now).find(x => x.id === 'r:JS5');
  const final = api.recordSupport(live, {...event, fulfilledEventAt:now}, now);
  const total = api.supportSummary(final.ledger, now).symbols.JS5.up;
  const warned = !item || /不計|無效|啟用前|暫停|恢復前|過期|已失效/.test(item.status);
  return [warned && total === 0, `預覽「${item?.status ?? '已移出待審'}」，完成後 ${total} 票（${final.result}）`,
    '預覽先標示不計票或移出可處理清單，完成後維持 0 票'];
});

await test('同名獎勵僅有一個 ID 異動', async () => {
  const {api, ledger, rewards} = await fixture();
  const {renderSupportAdmin} = await getLocal('support-admin');
  const {newGapLog} = await getLocal('gap-log');
  const changed = rewards.map((r,i) => i === 0 ? {...r,id:'0'.repeat(36)} : r);
  const source = sourceBlock(read('twitch-server'), /^function configuredSupport\b[^]*?^\}/m, 'configuredSupport');
  const context = {...api, supportLedger:ledger, supportUnsafe:false, gapUnsafe:false, rewards:changed,
    saveSupport(next) { context.supportLedger = next; }};
  const selected = evaluate(source + '\nconfiguredSupport(supportLedger.broadcasterId)', context);
  const html = renderSupportAdmin({key:'', rewards:changed, ledger:context.supportLedger, gapLog:newGapLog(),
    connection:'', monitoring: selected.length > 0});
  const visible = html.replace(/<details\b[^]*?<\/details>/gi, '').replace(/<style[^]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ');
  const enabled = /已啟用/.test(visible);
  const warns = /ID.{0,12}(變更|異動|不符|不一致|核對)|監聽.{0,6}[05]\s*\/\s*6|未監聽|未連線|尚未配置|停止監聽|未啟用|待核對/.test(visible);
  const bound = selected.includes(changed[0].id) || context.supportLedger.rewardMap.NAGI === changed[0].id;
  return [!bound && warns, `選用 ${selected.length}/6，顯示已啟用 ${enabled?'是':'否'}，主畫面警示 ${warns?'有':'無'}，誤綁新 ID ${bound?'是':'否'}`,
    '不自動綁定新 ID，主畫面明示監聽缺口或 ID 異動'];
});

// 以程式自己的 WebSocket 管理器處理合成通知。第一個訂閱已成功，最後一個仍在等待。
async function socketCase(failLast) {
  const {api, map, ledger} = await fixture();
  const {createSocketManager} = await getLocal('twitch-socket');
  const gaps = await getLocal('gap-log');
  const server = read('twitch-server');
  const setup = [
    sourceBlock(server, /^function logGap\b[^\n]*/m, 'logGap'),
    sourceBlock(server, /^function markGapCheckpoint\b[^\n]*/m, 'markGapCheckpoint'),
    sourceBlock(server, /^const sockets\s*=\s*createSocketManager\(\{[^]*?^\}\);/m, '訂閱回呼'),
    'sockets'
  ].join('\n');
  // 依專案驗證條件建立合成事件，測試檔不保存頻道名稱。
  const login = read('twitch-events').match(/broadcaster_user_login\s*!==\s*["']([^"']+)["']/)?.[1];
  if (!login) throw Error('無法定位頻道驗證條件');
  let current = ledger, now = base, unblock, retry;
  const barrier = new Promise(resolve => {unblock = resolve;});
  const sockets = [], subscriptions = [];
  const context = {
    ...gaps, marketStore:{isHealthy:()=>true}, token:true, connection:'', gapUnsafe:false, gapLog:gaps.newGapLog(),
    config:{broadcasterId:broadcaster, rewardUnits:{}, supportRewardIds:Object.values(map)},
    saveGap(next) { context.gapLog = next; },
    recordEvent(data) { current = api.recordSupport(current, data, now).ledger; },
    async helix(path, opts) {
      if (path !== '/eventsub/subscriptions') throw Error('非預期的訂閱路徑');
      const sub = {...JSON.parse(opts.body), id:'sub'+subscriptions.length, status:'enabled'};
      subscriptions.push(sub);
      if (subscriptions.length === 12) {
        await barrier;
        if (failLast) throw Error('合成的第 12 項訂閱失敗');
      }
      return {data:[sub]};
    },
    createSocketManager(options) {
      return createSocketManager({...options,
        open() {
          const socket = {close(){}, async emit(msg) {await this.onmessage({data:JSON.stringify(msg)});}};
          sockets.push(socket);
          return socket;
        },
        setTimer(fn,ms) { const id = {fn,ms}; if (ms === 7000) retry = id; return id; },
        clearTimer(id) { if (retry && retry === id) retry = null; }
      });
    }
  };
  const manager = evaluate(setup, context);
  const welcome = id => ({metadata:{message_type:'session_welcome'}, payload:{session:{id, keepalive_timeout_seconds:30}}});
  const previousClock = Date.now;
  Date.now = () => now;
  try {
    manager.start();
    const ready = sockets[0].emit(welcome('A'));
    await new Promise(resolve => setImmediate(resolve));
    if (subscriptions.length !== 12 || !subscriptions[0].type.endsWith('.add')) throw Error('訂閱數或順序已變更');
    now += sec;
    const first = subscriptions[0], at = new Date(now).toISOString();
    await sockets[0].emit({
      metadata:{message_type:'notification', subscription_type:first.type, message_timestamp:at},
      payload:{subscription:first, event:{id:'test-redemption', broadcaster_user_id:broadcaster,
        broadcaster_user_login:login, user_id:'202', reward:{id:first.condition.reward_id},
        status:'fulfilled', redeemed_at:at}}
    });
    now += sec;
    unblock();
    await ready;
    if (!failLast) {
      if (api.supportSummary(current, now).symbols.NAGI.up !== 1) throw Error('正常訂閱對照組未接到合成票');
      now = base + 10*sec;
      sockets[0].onclose();
    }
    if (retry) {
      now += retry.ms;
      retry.fn();
      now += 3*sec;
      await sockets[1].emit(welcome('B'));
    } else if (!failLast) throw Error('重試排程已變更');
    if (context.gapUnsafe) throw Error('稽核測試資料無法寫入記憶體');
    return {votes:api.supportSummary(current,now).symbols.NAGI.up, gaps:context.gapLog.gaps,
      resumed:now, status:context.connection};
  } finally {
    Date.now = previousClock;
    unblock();
    manager.stop();
  }
}

await test('第 12 項訂閱失敗，第一項已收到完成事件', async () => {
  const {votes} = await socketCase(true);
  return [votes === 1, `沒有補送時保留 ${votes} 票`, '已確認的訂閱事件保留 1 票'];
});

await test('斷線稽核涵蓋重新監聽前的缺口', async () => {
  const {gaps, resumed, status} = await socketCase(false);
  if (!/官方監聽中/.test(status)) throw Error('未能確認重新訂閱完成');
  const ranges = gaps.map(g => [g.since, g.resumedAt ?? g.recoveredAt ?? g.until ?? g.at])
    .filter(pair => pair.every(Number.isFinite)).sort((a,b) => a[0]-b[0]);
  const covered = ranges.reduce((end,[from,to]) => from <= end ? Math.max(end,to) : end, base + 10*sec);
  const show = t => (t-base)/sec;
  return [covered >= resumed, ranges.map(([from,to]) => `第 ${show(from)} 至 ${show(to)} 秒`).join('、') || '沒有區間',
    `至少涵蓋第 10 至 ${show(resumed)} 秒`];
});

// 同一個月內，人氣失效後的下一次有效觀測不再使用舊加成。
await test('人氣停傳 25 小時，天梯持續提供相同名次', async () => {
  const {api, ledger, vote} = await fixture();
  const {PRODUCTS, initializeProducts, advanceProducts} = await import(moduleURL(globalDir,'products'));
  const names = ['JS5','SHAXY','TW10'];
  const seed = {members:Array.from({length:10},(_,i) => ({
    id:'F'+i, name:'sample'+i, lookup:'sample'+i, type:'rank', country:'TW'
  }))};
  const rows = [PRODUCTS.JS5.lookup, PRODUCTS.SHAXY.lookup, ...seed.members.map(m => m.lookup)]
    .map((name,i) => ({name,rank:i+1}));
  let current = ledger, state = initializeProducts(seed, {});
  for (const k of names) current = api.recordSupport(current, vote(k), base).ledger;
  const fresh = {...api.supportSummary(current,base),fresh:true};
  function step(at, support) {
    state = advanceProducts(seed,state,{AP:{at,season:159,rows}},at,{},null,support);
  }
  step(base-sec,null);
  step(base,fresh);
  if (!names.every(k => state.products[k].price > 100)) throw Error('首次有效人氣未反映，請核對測試基準');
  step(base+121*sec,{...fresh,fresh:false});
  const next = base + 25*3600*sec;
  step(next,null);
  const localRows = api.supportSummary(current,next).symbols;
  const text = names.map(k => `${k} ${state.products[k].price.toFixed(4)}（本機加成 ${localRows[k].adjustment}）`).join('、');
  return [names.every(k=>Math.abs(state.products[k].price-100)<1e-8&&localRows[k].adjustment===0), text, '三檔均回到基本面 100，舊加成歸零'];
});

console.log(`應援檢查合計 PASS ${tally.PASS}　FAIL ${tally.FAIL}　OBS ${tally.OBS}　ERROR ${tally.ERROR}`);
process.exitCode = tally.ERROR ? 2 : tally.FAIL ? 1 : 0;

// Node.js 24。只讀取解壓後的開發備份，無網路、無服務程序、無磁碟資料庫。
// node global.mjs <解壓根目錄的絕對路徑>
import { readFileSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { registerHooks } from 'node:module';

const counts = { PASS: 0, FAIL: 0, OBS: 0, ERROR: 0 };
function result(id, label, ok, actual, expected) {
  const kind = ok === null ? 'OBS' : ok ? 'PASS' : 'FAIL';
  counts[kind]++;
  console.log(`[${kind}] ${id} ${label}｜實際 ${actual}｜${ok === null ? '觀察' : '預期'} ${expected}`);
}
function error(id, e) {
  counts.ERROR++;
  console.error(`[ERROR] ${id} 檢查未完成｜${String(e?.message ?? e).replace(/\s+/g, ' ').slice(0, 200)}`);
}
const originalFetch = globalThis.fetch, originalClock = Date.now;
const deny = async () => { throw Error('離線測試禁止對外請求'); };
globalThis.fetch = deny;
const step = 300000;
const jan = Date.parse('2027-01-15T09:00:00+08:00');
const feb = Date.parse('2027-02-02T09:00:00+08:00');
let now = jan;
Date.now = () => now;

async function run() {
  const root = process.argv[2];
  if (!root || !isAbsolute(root)) throw Error('請指定解壓根目錄的絕對路徑');
  const dir = join(root, '開發備份', '全球行情');
  const load = name => import(pathToFileURL(join(dir, 'worker', name)).href);
  const { DatabaseSync } = await import('node:sqlite');
  // Only reviewed pure worker dependencies, never the Twitch service.
  const allowed = new Set(['market-rules','version','session-schema','session-readiness','handler','generated','public-views','overlay','ticker-view','engine','collector','fairness-state','fairness-proposal',
    'roster-storage','studio-admin','studio-view','products','support-contract','support-snapshot','support-publish','stock-publish','linked-public',
    'native-quote','native-public','account-router','broker-split','book-margin','account-runtime','channel','destination','d1','ddl','validation','probe','receiver','book-verification','public-book','public-feed','season','classification','discovery','flag-evidence'].map(k=>pathToFileURL(join(dir,'worker',k+'.mjs')).href));
  registerHooks({resolve(specifier, context, next){
    const mod=next(specifier,context);
    if(!allowed.has(mod.url))throw Error('測試清單缺少相依項 '+specifier);
    return mod;
  }});
  const { default: worker } = await load('handler.mjs');
  const { SEED, INITIAL } = await load('generated.mjs');
  const { advance, historyPoint } = await load('engine.mjs');
  const schema = readFileSync(join(dir, 'schema.sql'), 'utf8');
  const source = ['embedded-rules.js','paper.mjs'].map(n=>readFileSync(join(root,'開發備份','正式雲端','worker',n),'utf8')).join('\n');
  const cohort = [...new Set(SEED.members.filter(m => m.country === 'TW' &&
    m.type === 'rank' && !m.identityPolicy && m.lookup !== 'js5').map(m => m.lookup))].slice(0, 10);
  if (cohort.length !== 10) throw Error('核定名冊不足十人，需調整測試樣本');
  const ten = Object.fromEntries(cohort.map((name, i) => [i + 2, name]));

  // 模擬 D1。所有 SQL 和交易只在此程序的記憶體執行。
  function memory(db) {
    db.exec(schema);
    return {
      prepare(sql) {
        let args = [];
        return {
          bind(...a) { args = a; return this; },
          async first() { return db.prepare(sql).get(...args) ?? null; },
          async all() { return {results: db.prepare(sql).all(...args)}; },
          async run() { return {meta: {changes: Number(db.prepare(sql).run(...args).changes)}}; }
        };
      },
      async batch(statements) {
        db.exec('BEGIN');
        try {
          const rows = [];
          for (const stmt of statements) rows.push(await stmt.run());
          db.exec('COMMIT');
          return rows;
        } catch (e) { db.exec('ROLLBACK'); throw e; }
      }
    };
  }

  // 合成官方格式單頁。未指定的伺服器回同季有效空榜。
  function board(season, names = {}, pages = 10) { return {season, names, pages}; }
  function mockFetch(snapshots) {
    return async input => {
      const u = new URL(input?.url ?? input);
      if (!u.pathname.endsWith('/leaderboardsData') || !snapshots) return Response.json({}, {status: 503});
      const s = u.searchParams.get('region'), p = Number(u.searchParams.get('page'));
      const requested = Number(u.searchParams.get('seasonId'));
      const snap = snapshots[s] ?? board(snapshots.AP.season, {}, 0);
      const row = !requested || requested === snap.season ? snap : snap.explicit;
      if (!row || (requested && row.season !== requested) || p < 1 || p > Math.max(1, row.pages)) {
        return Response.json({}, {status: 404});
      }
      const rows = Array.from({length: row.pages ? 25 : 0}, (_, i) => {
        const rank = 25 * (p - 1) + i + 1;
        return {rank, accountid: row.names[rank] ?? 'Sample' + rank};
      });
      return Response.json({region: s, seasonId: row.season, leaderboardId: 'standard',
        leaderboard: {rows, pagination: {totalPages: row.pages, totalSize: row.pages * 25, currentPage: p}}});
    };
  }

  // 直接呼叫 Worker，無 HTTP 伺服器。每項各用一個全新資料庫。
  async function check(id, scenario) {
    const db = new DatabaseSync(':memory:');
    try {
      const env = {DB: memory(db)};
      const read = async path => {
        const resp = await worker.fetch(new Request('https://offline.invalid' + path), env, null);
        if (!resp?.ok && path !== '/health') throw Error(path + ' 回傳 ' + resp?.status);
        return resp.json();
      };
      const poll = async (at, snapshots) => {
        now = at;
        globalThis.fetch = mockFetch(snapshots);
        const tasks = [];
        await worker.scheduled({scheduledTime: at}, env, {waitUntil: task => tasks.push(task)});
        await Promise.all(tasks);
        globalThis.fetch = deny;
        const data = await read('/api/products');
        if (!data.products?.SHAXY || !data.products?.JS5 || !data.products?.TW10) throw Error('商品欄位缺漏');
        if (data.asOf !== at && snapshots) throw Error('採集結果未寫入合成資料庫，請檢查 Worker 介面與時間戳記');
        return data;
      };
      await scenario(poll, read);
    } catch (e) { error(id, e); }
    finally { db.close(); globalThis.fetch = deny; }
  }

  // 使用正式雲端報價函式。僅注入這次測試產出的公開商品資料，無交易、帳戶或配對。
  async function quote(data, symbol) {
    const ask = runInNewContext(source + '\npaperQuote', {
      AbortSignal, TextEncoder, TextDecoder, URL,
      fetch: async () => Response.json(data)
    }, {timeout: 2000});
    try {
      const q = await ask({}, symbol, now);
      if (!Number.isSafeInteger(q.cents)) throw Error('雲端報價結構已變更');
      return {ok: true, text: (q.cents / 100).toFixed(2) + ' 點'};
    } catch (e) {
      if (e.paperStatus === 409) return {ok: false, text: '拒絕報價 409'};
      throw e;
    }
  }

  await check('G01', async poll => {
    const d = await poll(jan, {AP: {...board(158, {1:'js5'}), explicit: board(159, {100:'js5'})}});
    const p = d.products.JS5, q = await quote(d, 'JS5');
    result('G01', '一月指定新季建立初價', p.regions.AP?.season === 159 && p.regions.AP.rank === 100 &&
      p.price === 100 && q.ok, `S${p.regions.AP?.season} #${p.regions.AP?.rank}，${q.text}`, 'S159 #100，100.00 點');
  });

  await check('G02', async poll => {
    const misses = [], declines = [];
    for (let i = 0; i < 12; i++) {
      const d = await poll(jan + i * step, {AP: board(159, {436:'Shaxy'}, 300)});
      const p = d.products.SHAXY;
      if (p.status !== 'active' || p.regions.AP?.rank !== 436 || p.at !== now) misses.push(i * 5);
      if (!(await quote(d, 'SHAXY')).ok) declines.push(i * 5);
    }
    result('G02', '薛喜固定第 436 名，連續採集 12 輪', !misses.length && !declines.length,
      `有效 ${12 - misses.length}/12，拒報 ${declines.length} 輪` +
      (declines.length ? `（第 ${declines.join('、')} 分鐘）` : ''), '12 輪均取得第 18 頁，拒報 0 輪');
  });

  await check('G03', async poll => {
    const old = await poll(jan, {AP: board(159, {100:'js5'})});
    // 預設仍在上一季，指定 S160 可驗證為空榜。
    const missing = await poll(feb, {AP: {...board(159, {1:'js5'}), explicit: board(160, {}, 0)},
      US: board(160, {}, 0), EU: board(160, {}, 0)});
    const q = await quote(missing, 'JS5');
    const open = await poll(feb + step, {AP: board(160, {35:'js5'})});
    const a = old.products.JS5, b = missing.products.JS5, c = open.products.JS5;
    result('G03', '二月新季空榜與首筆定錨', a.price === 100 && b.at === a.at && b.price === a.price &&
      !q.ok && c.price === a.price && c.regions.AP?.season === 160 && c.regions.AP.rank === 35,
      `${a.price} → ${b.price}（${q.text}）→ ${c.price}`, '100 → 100（不新增舊季報價）→ 100');
  });

  await check('G04', async poll => {
    const first = await poll(feb, {AP: board(160, {35:'js5'})});
    const next = await poll(feb + step, {AP: board(159, {1:'js5'}), US: board(160, {}, 0), EU: board(160, {}, 0)});
    const a = first.products.JS5, b = next.products.JS5, r = b.regions.AP;
    const delta = b.history.length - a.history.length, q = await quote(next, 'JS5');
    result('G04', '新季有效後來源倒退', a.regions.AP?.season === 160 && r?.season === 160 && r.rank === 35 &&
      b.at === a.at && delta === 0 && !q.ok,
      `S${r?.season} #${r?.rank}，新增 ${delta} 筆，${q.text}`, '留存 S160 #35，新增 0 筆，暫停新報價');
  });

  await check('G05', async poll => {
    const old = await poll(feb, {AP: {...board(159, ten), explicit: board(160, {}, 0)}});
    const current = await poll(feb + step, {AP: board(160, ten)});
    const a = old.products.TW10, b = current.products.TW10;
    result('G05', '台灣 Top10 首次湊齊十人恰逢換季', !a.listing &&
      b.selectionSeason === 160 && b.coverage === 10 && b.status === 'active',
      `初選 ${a.selectionSeason ?? '待定'}，新榜到達後 S${b.selectionSeason}，有效 ${b.coverage}/10`,
      '舊季不建立二月成分，新榜到齊後 S160 有效 10/10');
  });

  await check('G06', async poll => {
    await poll(jan, {AP: board(159, {100:'js5'})});
    await poll(jan + step, {AP: board(159, {100:'js5'}), US: board(159, {73:'js5'})});
    const d = await poll(jan + step * 2, {AP: board(159, {90:'js5'})});
    const p = d.products.JS5, q = await quote(d, 'JS5');
    result('G06', '美服即時等權，日後暫時缺榜仍保留亞服有效計價', p.regions.AP?.rank === 90 && p.price > 100 && p.status==='partial' && p.pricingServers?.join(',')==='AP,NA' && q.ok,
      `亞服 #${p.regions.AP?.rank}，${p.status}，${q.text}`, '美服已等權，暫缺美服時亞服仍有效且可報價');
  });

  await check('G07', async () => {
    const linked = {at: jan, price: 100, season: 159, fresh: true, ranks: {AP:80}};
    let state = structuredClone(INITIAL), entries = 0;
    for (let i = 0; i < 3; i++) {
      now = jan + i * step;
      state = advance(SEED, state, {}, linked, now, {fairness: true, formalOpen: true});
      if (historyPoint(SEED, state).leveraged) entries++;
    }
    result('G07', '正 2 同一來源時間，分三次輪詢', entries === 1 && state.leveraged.price === 54.08, `產生 ${entries} 筆歷史點`,
      '只留一筆來源觀測，末價仍為 54.08 點');
  });

  await check('G08', async (poll, read) => {
    await poll(jan, {AP: board(159, {}, 0)});
    const warm = await read('/health');
    await poll(jan+step, null);
    const health = await read('/health'), summary = await read('/api/summary');
    now += 3600000;
    const late = await read('/health');
    result('G08', '三服中斷與停止採集', warm.ok===true && health.ok===false &&
      summary.collector==='stale' && late.ok===false && late.lastSuccessAt===jan,
      `三服中斷時 ok=${health.ok}，collector=${summary.collector}，一小時後 ok=${late.ok}`,
      '有效空榜可用，三服斷線後停止報新價並保留末次成功時間');
  });

  await check('G09', async poll => {
    const d = await poll(jan, {AP: board(159, {...ten, 11:'Sample11', 251:'js5'}, 300)});
    const j = d.products.JS5, tw = d.products.TW10;
    result('G09', '九位核定台灣成分與一位深頁候選人',
      j.regions.AP?.rank===251 && tw.candidateCount===10 && tw.coverage===10,
      `賊克補查名次 ${j.regions.AP?.rank ?? '無'}，台灣 Top10 候選 ${tw.candidateCount}/10`,
      '補查第 251 名亦納入同季核定候選，有效 10/10');
  });
}

try { await run(); } catch (e) { error('全球行情', e); }
finally { globalThis.fetch = originalFetch; Date.now = originalClock; }
console.log(`全球行情合計｜PASS ${counts.PASS}・FAIL ${counts.FAIL}・OBS ${counts.OBS}・ERROR ${counts.ERROR}`);
process.exitCode = counts.ERROR ? 2 : counts.FAIL ? 1 : 0;

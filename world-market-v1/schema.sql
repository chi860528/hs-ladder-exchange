CREATE TABLE IF NOT EXISTS gx_state (
 id INTEGER PRIMARY KEY CHECK(id=1), at INTEGER NOT NULL, payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gx_history (
 at INTEGER PRIMARY KEY, day TEXT NOT NULL, payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS gx_history_day ON gx_history(day,at);
CREATE TABLE IF NOT EXISTS gx_daily (
 day TEXT PRIMARY KEY, last_at INTEGER NOT NULL, payload TEXT NOT NULL
);

-- Private owner-approved constituent roster; default is bundled approved seed.
-- Always apply this migration before deploying the Studio-enabled Worker.
CREATE TABLE IF NOT EXISTS gx_roster (
 id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL CHECK(revision>0),
 at INTEGER NOT NULL, payload TEXT NOT NULL, commit_id TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS gx_roster_audit (
 revision INTEGER PRIMARY KEY, at INTEGER NOT NULL, commit_id TEXT NOT NULL UNIQUE,
 payload TEXT NOT NULL
);

-- Direct authenticated, aggregate-only owner public stock observations.
CREATE TABLE IF NOT EXISTS gx_public_stock_feed (
 id INTEGER PRIMARY KEY CHECK(id=1), synced_at INTEGER NOT NULL,
 quote_at INTEGER NOT NULL, observed_at INTEGER NOT NULL, payload TEXT NOT NULL
);

-- Independent new products; does not alter existing index or shareholder state.
CREATE TABLE IF NOT EXISTS gx_products (
 id INTEGER PRIMARY KEY CHECK(id=1),at INTEGER NOT NULL,payload TEXT NOT NULL
);

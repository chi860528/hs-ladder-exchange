-- Virtual credit only. Shared paper_accounts cash and revision remain authoritative.
CREATE TABLE IF NOT EXISTS paper_margin_state (
 account_id TEXT PRIMARY KEY, state_json TEXT NOT NULL, last_revision INTEGER NOT NULL, updated_at INTEGER NOT NULL,
 FOREIGN KEY(account_id) REFERENCES paper_accounts(account_id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_margin_orders (
 account_id TEXT NOT NULL, order_id TEXT NOT NULL, action TEXT NOT NULL, symbol TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity>0), price_cents INTEGER, quote_at INTEGER,
 executed_at INTEGER NOT NULL, revision INTEGER NOT NULL, confirmation_hash TEXT NOT NULL,
 payload TEXT NOT NULL, PRIMARY KEY(account_id,order_id), UNIQUE(account_id,revision)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS paper_margin_recent ON paper_margin_orders(account_id,revision DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_margin_policy (
 symbol TEXT PRIMARY KEY CHECK(symbol IN ('NAGI','NAGIR','NAGI2')),
 financing INTEGER NOT NULL CHECK(financing IN (0,1)), margin_short INTEGER NOT NULL CHECK(margin_short IN (0,1)),
 borrow INTEGER NOT NULL CHECK(borrow IN (0,1)), revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_margin_policy_audit (
 symbol TEXT NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(symbol,revision)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_margin_risk_audit (
 account_id TEXT NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL, marker TEXT NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(account_id,revision)
);

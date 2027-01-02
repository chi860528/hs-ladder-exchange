CREATE TABLE IF NOT EXISTS paper_accounts (
 account_id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 0, balance_cents INTEGER NOT NULL CHECK(balance_cents>=0),
 positions_json TEXT NOT NULL, realized_cents INTEGER NOT NULL DEFAULT 0, last_order_id TEXT, created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_orders (
 account_id TEXT NOT NULL, order_id TEXT NOT NULL, symbol TEXT NOT NULL, side TEXT NOT NULL CHECK(side IN ('buy','sell')),
 quantity INTEGER NOT NULL CHECK(quantity>0), price_cents INTEGER NOT NULL CHECK(price_cents>0),
 quote_at INTEGER NOT NULL, executed_at INTEGER NOT NULL, realized_cents INTEGER NOT NULL,
 revision INTEGER NOT NULL, intraday_qty INTEGER NOT NULL DEFAULT 0, intraday_realized_cents INTEGER NOT NULL DEFAULT 0, reverse_symbol TEXT, reverse_quantity INTEGER, reverse_price_cents INTEGER, reverse_quote_at INTEGER, PRIMARY KEY (account_id,order_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS paper_orders_recent ON paper_orders(account_id,revision DESC);

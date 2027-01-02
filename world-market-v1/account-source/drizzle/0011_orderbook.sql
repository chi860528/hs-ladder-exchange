CREATE TABLE IF NOT EXISTS exchange_state (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL DEFAULT 0, marker TEXT);
--> statement-breakpoint
INSERT OR IGNORE INTO exchange_state(id) VALUES(1);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS exchange_orders (
 order_id TEXT PRIMARY KEY,account_id TEXT NOT NULL,symbol TEXT NOT NULL CHECK(symbol IN('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 side TEXT NOT NULL CHECK(side IN('buy','sell')),quantity INTEGER NOT NULL CHECK(quantity>0),remaining INTEGER NOT NULL CHECK(remaining>=0 AND remaining<=quantity),
 price_cents INTEGER NOT NULL CHECK(price_cents>0),status TEXT NOT NULL CHECK(status IN('open','filled','canceled')),
 reserved_cash INTEGER NOT NULL DEFAULT 0 CHECK(reserved_cash>=0),reserved_lots TEXT NOT NULL DEFAULT '[]',created_at INTEGER NOT NULL,created_seq INTEGER NOT NULL,updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS exchange_book_index ON exchange_orders(symbol,status,side,price_cents,created_seq);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS exchange_owner_index ON exchange_orders(account_id,status,created_seq DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS exchange_trades (
 id TEXT PRIMARY KEY,symbol TEXT NOT NULL,price_cents INTEGER NOT NULL CHECK(price_cents>0),quantity INTEGER NOT NULL CHECK(quantity>0),
 at INTEGER NOT NULL,seq INTEGER NOT NULL,match_no INTEGER NOT NULL,buy_order TEXT NOT NULL,sell_order TEXT NOT NULL,
 buy_account TEXT NOT NULL,sell_account TEXT NOT NULL,seller_realized_cents INTEGER NOT NULL,intraday_qty INTEGER NOT NULL,intraday_realized_cents INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS exchange_trade_recent ON exchange_trades(symbol,seq DESC,at DESC);

CREATE TABLE IF NOT EXISTS paper_daytrade_policy (
 symbol TEXT PRIMARY KEY CHECK(symbol IN('NAGI','NAGIR','NAGI2')), enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)), revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_daytrade_positions (
 account_id TEXT NOT NULL,symbol TEXT NOT NULL,day TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>=0),
 collateral_cents INTEGER NOT NULL CHECK(collateral_cents>=0),proceeds_cents INTEGER NOT NULL CHECK(proceeds_cents>=0),
 PRIMARY KEY(account_id,symbol),CHECK(quantity>0 OR (collateral_cents=0 AND proceeds_cents=0))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_daytrade_orders (
 account_id TEXT NOT NULL,order_id TEXT NOT NULL UNIQUE,symbol TEXT NOT NULL,side TEXT NOT NULL CHECK(side IN('sell_first','cover')),
 quantity INTEGER NOT NULL CHECK(quantity>0),price_cents INTEGER NOT NULL CHECK(price_cents>0),quote_at INTEGER NOT NULL,executed_at INTEGER NOT NULL,
 opened_day TEXT NOT NULL,realized_cents INTEGER NOT NULL,intraday_qty INTEGER NOT NULL CHECK(intraday_qty>=0),revision INTEGER NOT NULL,
 PRIMARY KEY(account_id,order_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS paper_daytrade_recent ON paper_daytrade_orders(account_id,revision DESC);

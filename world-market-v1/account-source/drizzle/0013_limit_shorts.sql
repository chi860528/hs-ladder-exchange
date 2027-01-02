CREATE TABLE IF NOT EXISTS exchange_short_positions (
 account_id TEXT NOT NULL,
 symbol TEXT NOT NULL CHECK(symbol IN ('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 0 AND 100000),
 proceeds_cents INTEGER NOT NULL CHECK(proceeds_cents BETWEEN 0 AND 10000000000000),
 CHECK((quantity=0 AND proceeds_cents=0) OR (quantity>0 AND proceeds_cents>=quantity)),
 PRIMARY KEY(account_id,symbol)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS exchange_short_orders (
 order_id TEXT PRIMARY KEY,
 intent TEXT NOT NULL CHECK(intent IN ('short','cover')),
 held_cents INTEGER NOT NULL CHECK(held_cents>=0 AND (intent='cover' OR held_cents=0))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS exchange_cover_results (
 trade_id TEXT PRIMARY KEY,
 realized_cents INTEGER NOT NULL
);

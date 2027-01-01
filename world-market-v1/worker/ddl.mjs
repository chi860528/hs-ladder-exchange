// Generated from the pinned 15 trade/drizzle migrations. See the DDL parity test.
// The source ledger contains the exchange_state singleton. Restore triggers last.
export const DDL=Object.freeze([
`CREATE TABLE market_feed (id INTEGER PRIMARY KEY CHECK(id = 1), quote_at INTEGER NOT NULL, synced_at INTEGER NOT NULL, payload TEXT NOT NULL);`,
`CREATE TABLE holder_feed (id INTEGER PRIMARY KEY CHECK(id = 1), synced_at INTEGER NOT NULL, payload TEXT NOT NULL);`,
`CREATE TABLE paper_accounts (
 account_id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 0, balance_cents INTEGER NOT NULL CHECK(balance_cents>=0),
 positions_json TEXT NOT NULL, realized_cents INTEGER NOT NULL DEFAULT 0, last_order_id TEXT, created_at INTEGER NOT NULL
);`,
`CREATE TABLE paper_orders (
 account_id TEXT NOT NULL, order_id TEXT NOT NULL, symbol TEXT NOT NULL, side TEXT NOT NULL CHECK(side IN ('buy','sell')),
 quantity INTEGER NOT NULL CHECK(quantity>0), price_cents INTEGER NOT NULL CHECK(price_cents>0),
 quote_at INTEGER NOT NULL, executed_at INTEGER NOT NULL, realized_cents INTEGER NOT NULL,
 revision INTEGER NOT NULL, intraday_qty INTEGER NOT NULL DEFAULT 0, intraday_realized_cents INTEGER NOT NULL DEFAULT 0, reverse_symbol TEXT, reverse_quantity INTEGER, reverse_price_cents INTEGER, reverse_quote_at INTEGER, PRIMARY KEY (account_id,order_id)
);`,
`CREATE INDEX paper_orders_recent ON paper_orders(account_id,revision DESC);`,
`CREATE TABLE recognition_settings (
 id INTEGER PRIMARY KEY CHECK(id=1), paused INTEGER NOT NULL DEFAULT 1 CHECK(paused IN(0,1)), reason TEXT NOT NULL DEFAULT '券商尚未開放', revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0
);`,
`CREATE TABLE recognition_requests (
 account_id TEXT NOT NULL, id TEXT NOT NULL, symbol TEXT NOT NULL CHECK(symbol IN('NAGI','NAGIR','NAGIL')), action TEXT NOT NULL CHECK(action IN('reduce','close','swap')), quantity INTEGER NOT NULL CHECK(quantity>0),
 status TEXT NOT NULL CHECK(status IN('pending','processing','executed','rejected','failed','canceled')), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(account_id,id)
);`,
`CREATE INDEX recognition_queue ON recognition_requests(status,created_at);`,
`CREATE UNIQUE INDEX recognition_active ON recognition_requests(account_id,symbol) WHERE status IN('pending','processing');`,
`CREATE TABLE recognition_audit (
 account_id TEXT NOT NULL, request_id TEXT NOT NULL, status TEXT NOT NULL, changed_at INTEGER NOT NULL, reason TEXT NOT NULL, PRIMARY KEY(account_id,request_id,status)
);`,
`CREATE TABLE paper_credit_grants (
 account_id TEXT NOT NULL, grant_id TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK(amount_cents>0 AND amount_cents<=10000000 AND amount_cents%100=0),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 160), prior_balance_cents INTEGER NOT NULL CHECK(prior_balance_cents>=0), resulting_balance_cents INTEGER NOT NULL CHECK(resulting_balance_cents>=0),
 prior_revision INTEGER NOT NULL CHECK(prior_revision>=0), resulting_revision INTEGER NOT NULL CHECK(resulting_revision=prior_revision+1),
 granted_at INTEGER NOT NULL, PRIMARY KEY(account_id,grant_id), UNIQUE(grant_id), CHECK(resulting_balance_cents=prior_balance_cents+amount_cents)
);`,
`CREATE INDEX paper_credit_recent ON paper_credit_grants(account_id,granted_at DESC,grant_id);`,
`CREATE TABLE paper_margin_state (
 account_id TEXT PRIMARY KEY, state_json TEXT NOT NULL, last_revision INTEGER NOT NULL, updated_at INTEGER NOT NULL,
 FOREIGN KEY(account_id) REFERENCES paper_accounts(account_id)
);`,
`CREATE TABLE paper_margin_orders (
 account_id TEXT NOT NULL, order_id TEXT NOT NULL, action TEXT NOT NULL, symbol TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity>0), price_cents INTEGER, quote_at INTEGER,
 executed_at INTEGER NOT NULL, revision INTEGER NOT NULL, confirmation_hash TEXT NOT NULL,
 payload TEXT NOT NULL, PRIMARY KEY(account_id,order_id), UNIQUE(account_id,revision)
);`,
`CREATE INDEX paper_margin_recent ON paper_margin_orders(account_id,revision DESC);`,
`CREATE TABLE paper_margin_policy (
 symbol TEXT PRIMARY KEY CHECK(symbol IN ('NAGI','NAGIR','NAGI2')),
 financing INTEGER NOT NULL CHECK(financing IN (0,1)), margin_short INTEGER NOT NULL CHECK(margin_short IN (0,1)),
 borrow INTEGER NOT NULL CHECK(borrow IN (0,1)), revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0
);`,
`CREATE TABLE paper_margin_policy_audit (
 symbol TEXT NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(symbol,revision)
);`,
`CREATE TABLE paper_margin_risk_audit (
 account_id TEXT NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL, marker TEXT NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(account_id,revision)
);`,
`CREATE TABLE paper_daytrade_policy (
 symbol TEXT PRIMARY KEY CHECK(symbol IN('NAGI','NAGIR','NAGI2')), enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)), revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0
);`,
`CREATE TABLE paper_daytrade_positions (
 account_id TEXT NOT NULL,symbol TEXT NOT NULL,day TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>=0),
 collateral_cents INTEGER NOT NULL CHECK(collateral_cents>=0),proceeds_cents INTEGER NOT NULL CHECK(proceeds_cents>=0),
 PRIMARY KEY(account_id,symbol),CHECK(quantity>0 OR (collateral_cents=0 AND proceeds_cents=0))
);`,
`CREATE TABLE paper_daytrade_orders (
 account_id TEXT NOT NULL,order_id TEXT NOT NULL UNIQUE,symbol TEXT NOT NULL,side TEXT NOT NULL CHECK(side IN('sell_first','cover')),
 quantity INTEGER NOT NULL CHECK(quantity>0),price_cents INTEGER NOT NULL CHECK(price_cents>0),quote_at INTEGER NOT NULL,executed_at INTEGER NOT NULL,
 opened_day TEXT NOT NULL,realized_cents INTEGER NOT NULL,intraday_qty INTEGER NOT NULL CHECK(intraday_qty>=0),revision INTEGER NOT NULL,
 PRIMARY KEY(account_id,order_id)
);`,
`CREATE INDEX paper_daytrade_recent ON paper_daytrade_orders(account_id,revision DESC);`,
`CREATE TABLE paper_credit_approval (
 account_id TEXT PRIMARY KEY,
 status TEXT NOT NULL CHECK(status IN ('pending','approved','denied','suspended')),
 financing_cents INTEGER NOT NULL DEFAULT 0 CHECK(financing_cents>=0),
 short_cents INTEGER NOT NULL DEFAULT 0 CHECK(short_cents>=0),
 borrow_cents INTEGER NOT NULL DEFAULT 0 CHECK(borrow_cents>=0),
 revision INTEGER NOT NULL DEFAULT 0,
 requested_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 reason TEXT NOT NULL DEFAULT '',
 FOREIGN KEY(account_id) REFERENCES paper_accounts(account_id)
);`,
`CREATE TABLE paper_credit_approval_audit (
 account_id TEXT NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(account_id,revision)
);`,
`CREATE TABLE paper_legacy_migration (
 id INTEGER PRIMARY KEY CHECK(id=1), plan_hash TEXT NOT NULL UNIQUE, source_hash TEXT NOT NULL,
 base_points INTEGER NOT NULL CHECK(base_points=100), accounts INTEGER NOT NULL CHECK(accounts>0),
 total_cents INTEGER NOT NULL CHECK(total_cents>0), confirmed_at INTEGER NOT NULL
);`,
`CREATE TABLE paper_legacy_receipts (
 account_id TEXT PRIMARY KEY, plan_hash TEXT NOT NULL, long_shares INTEGER NOT NULL CHECK(long_shares>=0),
 inverse_shares INTEGER NOT NULL CHECK(inverse_shares>=0), amount_cents INTEGER NOT NULL CHECK(amount_cents>0),
 applied_at INTEGER, resulting_balance_cents INTEGER, resulting_revision INTEGER
);`,
`CREATE TABLE paper_identity (
 account_id TEXT PRIMARY KEY, login TEXT NOT NULL, verified_at INTEGER NOT NULL
);`,
`ALTER TABLE paper_legacy_migration ADD COLUMN basis_version INTEGER NOT NULL DEFAULT 1 CHECK(basis_version IN(1,2));`,
`ALTER TABLE paper_legacy_migration ADD COLUMN long_price_cents INTEGER;`,
`ALTER TABLE paper_legacy_migration ADD COLUMN inverse_price_cents INTEGER;`,
`ALTER TABLE paper_legacy_migration ADD COLUMN leveraged_price_cents INTEGER;`,
`ALTER TABLE paper_legacy_receipts ADD COLUMN leveraged_shares INTEGER NOT NULL DEFAULT 0 CHECK(leveraged_shares>=0);`,
`CREATE TABLE exchange_state (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL DEFAULT 0, marker TEXT);`,
`CREATE TABLE exchange_orders (
 order_id TEXT PRIMARY KEY,account_id TEXT NOT NULL,symbol TEXT NOT NULL CHECK(symbol IN('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 side TEXT NOT NULL CHECK(side IN('buy','sell')),quantity INTEGER NOT NULL CHECK(quantity>0),remaining INTEGER NOT NULL CHECK(remaining>=0 AND remaining<=quantity),
 price_cents INTEGER NOT NULL CHECK(price_cents>0),status TEXT NOT NULL CHECK(status IN('open','filled','canceled')),
 reserved_cash INTEGER NOT NULL DEFAULT 0 CHECK(reserved_cash>=0),reserved_lots TEXT NOT NULL DEFAULT '[]',created_at INTEGER NOT NULL,created_seq INTEGER NOT NULL,updated_at INTEGER NOT NULL
);`,
`CREATE INDEX exchange_book_index ON exchange_orders(symbol,status,side,price_cents,created_seq);`,
`CREATE INDEX exchange_owner_index ON exchange_orders(account_id,status,created_seq DESC);`,
`CREATE TABLE exchange_trades (
 id TEXT PRIMARY KEY,symbol TEXT NOT NULL,price_cents INTEGER NOT NULL CHECK(price_cents>0),quantity INTEGER NOT NULL CHECK(quantity>0),
 at INTEGER NOT NULL,seq INTEGER NOT NULL,match_no INTEGER NOT NULL,buy_order TEXT NOT NULL,sell_order TEXT NOT NULL,
 buy_account TEXT NOT NULL,sell_account TEXT NOT NULL,seller_realized_cents INTEGER NOT NULL,intraday_qty INTEGER NOT NULL,intraday_realized_cents INTEGER NOT NULL
);`,
`CREATE INDEX exchange_trade_recent ON exchange_trades(symbol,seq DESC,at DESC);`,
`CREATE TABLE exchange_issuance (
 symbol TEXT PRIMARY KEY CHECK(symbol IN('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 issue_id TEXT NOT NULL UNIQUE,account_id TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>0 AND quantity<=100000),
 ipo_price_cents INTEGER NOT NULL CHECK(ipo_price_cents>0),cost_cents INTEGER NOT NULL CHECK(cost_cents=quantity*ipo_price_cents),
 reference_price_cents INTEGER NOT NULL CHECK(reference_price_cents>0),reference_at INTEGER NOT NULL,
 issued_at INTEGER NOT NULL,resulting_revision INTEGER NOT NULL,issuer_login TEXT NOT NULL CHECK(issuer_login='linheng0310')
);`,
`CREATE TABLE exchange_short_positions (
 account_id TEXT NOT NULL,
 symbol TEXT NOT NULL CHECK(symbol IN ('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 0 AND 100000),
 proceeds_cents INTEGER NOT NULL CHECK(proceeds_cents BETWEEN 0 AND 10000000000000),
 CHECK((quantity=0 AND proceeds_cents=0) OR (quantity>0 AND proceeds_cents>=quantity)),
 PRIMARY KEY(account_id,symbol)
);`,
`CREATE TABLE exchange_short_orders (
 order_id TEXT PRIMARY KEY,
 intent TEXT NOT NULL CHECK(intent IN ('short','cover')),
 held_cents INTEGER NOT NULL CHECK(held_cents>=0 AND (intent='cover' OR held_cents=0))
);`,
`CREATE TABLE exchange_cover_results (
 trade_id TEXT PRIMARY KEY,
 realized_cents INTEGER NOT NULL
);`,
`CREATE TABLE exchange_capital_events (
 event_id TEXT PRIMARY KEY NOT NULL,
 symbol TEXT NOT NULL CHECK(symbol IN('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 account_id TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN('increase','buyback','release')),
 requested INTEGER NOT NULL CHECK(requested BETWEEN 1 AND 100000),
 quantity INTEGER NOT NULL CHECK(quantity>0 AND quantity<=requested),
 price_cents INTEGER NOT NULL CHECK(price_cents>=0),
 cost_cents INTEGER NOT NULL CHECK(cost_cents>=0),
 reference_price_cents INTEGER NOT NULL CHECK(reference_price_cents>=0),
 reference_at INTEGER NOT NULL CHECK(reference_at>=0),
 created_at INTEGER NOT NULL CHECK(created_at>0),
 prior_revision INTEGER NOT NULL CHECK(prior_revision>=0),
 resulting_revision INTEGER NOT NULL CHECK(resulting_revision=prior_revision+1),
 UNIQUE(account_id,resulting_revision),
 CHECK((action='buyback' AND price_cents>0 AND cost_cents>0 AND cost_cents<=quantity*price_cents)
    OR (action='increase' AND quantity=requested AND price_cents>0 AND cost_cents=quantity*price_cents)
    OR (action='release' AND quantity=requested AND price_cents=0))
);`
]);
export const TRIGGERS=Object.freeze([
`CREATE TRIGGER recognition_audit_new AFTER INSERT ON recognition_requests BEGIN
 INSERT INTO recognition_audit(account_id,request_id,status,changed_at,reason) VALUES(NEW.account_id,NEW.id,NEW.status,NEW.updated_at,NEW.reason);
END;`,
`CREATE TRIGGER recognition_audit_change AFTER UPDATE OF status ON recognition_requests WHEN NEW.status<>OLD.status BEGIN
 INSERT INTO recognition_audit(account_id,request_id,status,changed_at,reason) VALUES(NEW.account_id,NEW.id,NEW.status,NEW.updated_at,NEW.reason);
END;`
]);

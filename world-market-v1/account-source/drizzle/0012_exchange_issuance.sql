CREATE TABLE IF NOT EXISTS exchange_issuance (
 symbol TEXT PRIMARY KEY CHECK(symbol IN('NAGI','NAGIR','NAGI2','JS5','SHAXY','TW10')),
 issue_id TEXT NOT NULL UNIQUE,account_id TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>0 AND quantity<=100000),
 ipo_price_cents INTEGER NOT NULL CHECK(ipo_price_cents>0),cost_cents INTEGER NOT NULL CHECK(cost_cents=quantity*ipo_price_cents),
 reference_price_cents INTEGER NOT NULL CHECK(reference_price_cents>0),reference_at INTEGER NOT NULL,
 issued_at INTEGER NOT NULL,resulting_revision INTEGER NOT NULL,issuer_login TEXT NOT NULL CHECK(issuer_login='linheng0310')
);

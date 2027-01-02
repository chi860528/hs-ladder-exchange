CREATE TABLE IF NOT EXISTS exchange_capital_events (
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
);

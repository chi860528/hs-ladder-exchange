-- One immutable, owner-confirmed historical simulation ledger migration.
CREATE TABLE IF NOT EXISTS paper_legacy_migration (
 id INTEGER PRIMARY KEY CHECK(id=1), plan_hash TEXT NOT NULL UNIQUE, source_hash TEXT NOT NULL,
 base_points INTEGER NOT NULL CHECK(base_points=100), accounts INTEGER NOT NULL CHECK(accounts>0),
 total_cents INTEGER NOT NULL CHECK(total_cents>0), confirmed_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_legacy_receipts (
 account_id TEXT PRIMARY KEY, plan_hash TEXT NOT NULL, long_shares INTEGER NOT NULL CHECK(long_shares>=0),
 inverse_shares INTEGER NOT NULL CHECK(inverse_shares>=0), amount_cents INTEGER NOT NULL CHECK(amount_cents>0),
 applied_at INTEGER, resulting_balance_cents INTEGER, resulting_revision INTEGER
);

-- Additive only. A missing row has no new credit entitlement.
CREATE TABLE IF NOT EXISTS paper_credit_approval (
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
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_credit_approval_audit (
 account_id TEXT NOT NULL, revision INTEGER NOT NULL, at INTEGER NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(account_id,revision)
);

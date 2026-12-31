CREATE TABLE IF NOT EXISTS paper_credit_grants (
 account_id TEXT NOT NULL, grant_id TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK(amount_cents>0 AND amount_cents<=10000000 AND amount_cents%100=0),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 160), prior_balance_cents INTEGER NOT NULL CHECK(prior_balance_cents>=0), resulting_balance_cents INTEGER NOT NULL CHECK(resulting_balance_cents>=0),
 prior_revision INTEGER NOT NULL CHECK(prior_revision>=0), resulting_revision INTEGER NOT NULL CHECK(resulting_revision=prior_revision+1),
 granted_at INTEGER NOT NULL, PRIMARY KEY(account_id,grant_id), UNIQUE(grant_id), CHECK(resulting_balance_cents=prior_balance_cents+amount_cents)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS paper_credit_recent ON paper_credit_grants(account_id,granted_at DESC,grant_id);

-- Extend immutable history to specify the actual per-product IPO basis, preserving any prior V1 receipts.
ALTER TABLE paper_legacy_migration ADD COLUMN basis_version INTEGER NOT NULL DEFAULT 1 CHECK(basis_version IN(1,2));
--> statement-breakpoint
ALTER TABLE paper_legacy_migration ADD COLUMN long_price_cents INTEGER;
--> statement-breakpoint
ALTER TABLE paper_legacy_migration ADD COLUMN inverse_price_cents INTEGER;
--> statement-breakpoint
ALTER TABLE paper_legacy_migration ADD COLUMN leveraged_price_cents INTEGER;
--> statement-breakpoint
ALTER TABLE paper_legacy_receipts ADD COLUMN leveraged_shares INTEGER NOT NULL DEFAULT 0 CHECK(leveraged_shares>=0);

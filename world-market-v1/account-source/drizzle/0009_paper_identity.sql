-- Broker-only display of the public Twitch account handle after verified OAuth.
CREATE TABLE IF NOT EXISTS paper_identity (
 account_id TEXT PRIMARY KEY, login TEXT NOT NULL, verified_at INTEGER NOT NULL
);

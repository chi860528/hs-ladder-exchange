CREATE TABLE IF NOT EXISTS holder_session_revocations (
 session_hash TEXT PRIMARY KEY NOT NULL CHECK(length(session_hash)=64),
 expires_at INTEGER NOT NULL CHECK(expires_at>0)
);
CREATE INDEX IF NOT EXISTS holder_session_revocations_expiry ON holder_session_revocations(expires_at);

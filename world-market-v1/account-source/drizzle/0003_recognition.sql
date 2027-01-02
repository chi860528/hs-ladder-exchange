CREATE TABLE IF NOT EXISTS recognition_settings (
 id INTEGER PRIMARY KEY CHECK(id=1), paused INTEGER NOT NULL DEFAULT 1 CHECK(paused IN(0,1)), reason TEXT NOT NULL DEFAULT '券商尚未開放', revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS recognition_requests (
 account_id TEXT NOT NULL, id TEXT NOT NULL, symbol TEXT NOT NULL CHECK(symbol IN('NAGI','NAGIR','NAGIL')), action TEXT NOT NULL CHECK(action IN('reduce','close','swap')), quantity INTEGER NOT NULL CHECK(quantity>0),
 status TEXT NOT NULL CHECK(status IN('pending','processing','executed','rejected','failed','canceled')), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(account_id,id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS recognition_queue ON recognition_requests(status,created_at);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS recognition_active ON recognition_requests(account_id,symbol) WHERE status IN('pending','processing');
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS recognition_audit (
 account_id TEXT NOT NULL, request_id TEXT NOT NULL, status TEXT NOT NULL, changed_at INTEGER NOT NULL, reason TEXT NOT NULL, PRIMARY KEY(account_id,request_id,status)
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS recognition_audit_new AFTER INSERT ON recognition_requests BEGIN
 INSERT INTO recognition_audit(account_id,request_id,status,changed_at,reason) VALUES(NEW.account_id,NEW.id,NEW.status,NEW.updated_at,NEW.reason);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS recognition_audit_change AFTER UPDATE OF status ON recognition_requests WHEN NEW.status<>OLD.status BEGIN
 INSERT INTO recognition_audit(account_id,request_id,status,changed_at,reason) VALUES(NEW.account_id,NEW.id,NEW.status,NEW.updated_at,NEW.reason);
END;

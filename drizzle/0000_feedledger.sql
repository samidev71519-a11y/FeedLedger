CREATE TABLE feed_revision (
  owner TEXT PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 0,
  writer TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE feed_record (
  owner TEXT NOT NULL REFERENCES feed_revision(owner),
  kind TEXT NOT NULL CHECK (kind IN ('products', 'parties', 'entries', 'closures')),
  record_key TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  body TEXT NOT NULL CHECK (json_valid(body)),
  PRIMARY KEY (owner, kind, record_key)
) WITHOUT ROWID;

CREATE TABLE gallery_applications (
  id TEXT PRIMARY KEY NOT NULL,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  work_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  title TEXT NOT NULL,
  display_name TEXT NOT NULL,
  rgba_base64 TEXT NOT NULL,
  terms_version TEXT NOT NULL,
  submitted_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'published', 'withdrawn')),
  UNIQUE (player_id, work_id, fingerprint)
);

CREATE INDEX gallery_review_queue ON gallery_applications(status, submitted_at);

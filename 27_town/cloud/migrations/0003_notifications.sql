CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  session_digest TEXT NOT NULL REFERENCES sessions(digest) ON DELETE CASCADE,
  keys_json TEXT NOT NULL,
  card INTEGER NOT NULL CHECK(card IN (0, 1)),
  ranking INTEGER NOT NULL CHECK(ranking IN (0, 1)),
  card_notified_at INTEGER,
  bonus_notified_day TEXT
);
CREATE INDEX push_subscriptions_by_session ON push_subscriptions(session_digest);

CREATE TABLE push_outbox (
  endpoint TEXT NOT NULL REFERENCES push_subscriptions(endpoint) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('card', 'bonus', 'ranking')),
  board_id TEXT,
  card_at INTEGER,
  created INTEGER NOT NULL,
  due_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(endpoint, event_id)
);
CREATE INDEX push_outbox_due ON push_outbox(due_at);

CREATE TABLE players (
  id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 0,
  card TEXT NOT NULL,
  wallet TEXT NOT NULL,
  migrated INTEGER NOT NULL DEFAULT 0,
  nickname TEXT,
  listed INTEGER NOT NULL DEFAULT 0,
  merged_into TEXT
);

CREATE TABLE identities (
  subject TEXT PRIMARY KEY,
  player_id TEXT NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE
);

CREATE TABLE sessions (
  digest TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_by_player ON sessions(player_id);

CREATE TABLE auth_attempts (
  state TEXT PRIMARY KEY,
  nonce TEXT NOT NULL,
  challenge TEXT NOT NULL,
  player_id TEXT,
  session_digest TEXT,
  purpose TEXT NOT NULL,
  expires INTEGER NOT NULL,
  code_digest TEXT UNIQUE,
  subject TEXT
);

CREATE TABLE receipts (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  fingerprint TEXT NOT NULL,
  result TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(player_id, id)
);

CREATE TRIGGER receipt_revision BEFORE INSERT ON receipts
WHEN NOT EXISTS (
  SELECT 1 FROM players
  WHERE id = NEW.player_id AND revision = NEW.revision AND merged_into IS NULL
)
BEGIN
  SELECT RAISE(ABORT, 'stale_revision');
END;

CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  board_id TEXT NOT NULL,
  started INTEGER NOT NULL,
  result TEXT,
  received INTEGER
);
CREATE INDEX runs_by_player ON runs(player_id);

CREATE TABLE bests (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  board_id TEXT NOT NULL,
  record_class TEXT NOT NULL CHECK(record_class IN ('personal', 'online')),
  value INTEGER NOT NULL,
  sort_value INTEGER NOT NULL,
  secondary INTEGER NOT NULL,
  received INTEGER NOT NULL,
  PRIMARY KEY(player_id, board_id, record_class)
);
CREATE INDEX bests_ranking ON bests(board_id, record_class, sort_value DESC, secondary DESC, received, player_id);

CREATE TABLE wallet_events (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  operation_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  delta INTEGER NOT NULL,
  balance INTEGER NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(player_id, operation_id)
);

CREATE TABLE request_limits (
  bucket TEXT NOT NULL,
  window INTEGER NOT NULL,
  hits INTEGER NOT NULL,
  PRIMARY KEY(bucket, window)
);

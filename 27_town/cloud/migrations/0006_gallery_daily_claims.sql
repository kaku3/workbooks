CREATE TABLE gallery_daily_claims (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  jst_day INTEGER NOT NULL,
  application_id TEXT NOT NULL UNIQUE REFERENCES gallery_applications(id) ON DELETE CASCADE,
  PRIMARY KEY (player_id, jst_day)
);

-- Backfill the latest existing application for each player and Japan Standard Time day.
INSERT OR IGNORE INTO gallery_daily_claims (player_id, jst_day, application_id)
SELECT player_id, CAST((submitted_at + 32400000) / 86400000 AS INTEGER), id
FROM gallery_applications
ORDER BY submitted_at DESC, id;

-- Creating the application and recording the daily claim succeeds or fails together.
CREATE TRIGGER gallery_application_claim_after_insert
AFTER INSERT ON gallery_applications
BEGIN
  INSERT INTO gallery_daily_claims (player_id, jst_day, application_id)
  VALUES (NEW.player_id, CAST((NEW.submitted_at + 32400000) / 86400000 AS INTEGER), NEW.id);
END;

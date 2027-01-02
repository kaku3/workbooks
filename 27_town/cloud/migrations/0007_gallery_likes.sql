CREATE TABLE gallery_likes (
  work_id TEXT NOT NULL,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  PRIMARY KEY(work_id, player_id)
);
CREATE INDEX gallery_likes_by_player ON gallery_likes(player_id);

CREATE INDEX gallery_applications_by_player_day ON gallery_applications(player_id, submitted_at);
CREATE INDEX players_by_merged_account ON players(merged_into) WHERE merged_into IS NOT NULL;

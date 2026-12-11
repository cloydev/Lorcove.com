-- Fun pages (kind 'play'): what the person who opened one chose. Took the flowers or tried to run, the date they
-- planned, who won the fight. Only its creator sees these (My studio, the editor, one email for each new answer).
-- Nothing identifies the guest beyond what the game itself records.
CREATE TABLE IF NOT EXISTS play_answers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_id VARCHAR(24) NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  game VARCHAR(32) NOT NULL,
  summary VARCHAR(300) NOT NULL,
  answers TEXT NOT NULL,
  submit_key VARCHAR(64) NOT NULL,
  ip_hash CHAR(32) NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_play_public (public_id),
  UNIQUE KEY uq_play_submit (project_id, submit_key),
  KEY ix_play_project (project_id, id),
  CONSTRAINT fk_play_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

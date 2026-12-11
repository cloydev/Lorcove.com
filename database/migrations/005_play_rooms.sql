-- Live rooms (Fun pages): the creator plays the page together with the one they invite, each on their own phone, at
-- the same time. A room belongs to a published link; its code is in the invite (?live=code). "me" is the creator,
-- "you" the first one who opened the invite. Each seat holds a secret only its own browser knows (stored hashed).
-- Events are the game's own moves and reactions from a fixed list, never free text. Rooms end two hours after they
-- were opened and are deleted with their events (Live::sweep).
CREATE TABLE IF NOT EXISTS play_rooms (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(12) NOT NULL,
  link_id BIGINT UNSIGNED NOT NULL,
  host_key CHAR(64) NOT NULL,
  guest_key CHAR(64) NULL,
  host_seen DATETIME NULL,
  guest_seen DATETIME NULL,
  events INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  expires_at DATETIME NOT NULL,
  UNIQUE KEY uq_room_code (code),
  KEY ix_room_link (link_id),
  KEY ix_room_expires (expires_at),
  CONSTRAINT fk_room_link FOREIGN KEY (link_id) REFERENCES links(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS play_room_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  room_id BIGINT UNSIGNED NOT NULL,
  who VARCHAR(3) NOT NULL,
  type VARCHAR(12) NOT NULL,
  data VARCHAR(600) NOT NULL,
  created_at DATETIME NOT NULL,
  KEY ix_event_room (room_id, id),
  CONSTRAINT fk_event_room FOREIGN KEY (room_id) REFERENCES play_rooms(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

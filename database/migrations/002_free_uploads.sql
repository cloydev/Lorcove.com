-- Free plan: a creator without Premium adds up to three photos to each greeting, even without an account,
-- and one video per free account. Photos added without an account belong to the greeting itself.
ALTER TABLE media MODIFY owner_user_id BIGINT UNSIGNED NULL;
ALTER TABLE media ADD COLUMN owner_project_id BIGINT UNSIGNED NULL AFTER owner_user_id;
ALTER TABLE media ADD KEY ix_media_project (owner_project_id, status);
ALTER TABLE media ADD CONSTRAINT fk_media_project FOREIGN KEY (owner_project_id) REFERENCES projects(id) ON DELETE SET NULL;

-- Counted when the upload succeeds and never given back: deleting the video does not earn another one.
ALTER TABLE users ADD COLUMN free_videos_used TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER last_login_at;

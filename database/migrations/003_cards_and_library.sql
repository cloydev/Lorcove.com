-- Staff can change the picture and the moving preview of a gallery card, and add their own library items
-- (photos, clips and music) from the dashboard. Files live in /media/library and are never part of a release.
ALTER TABLE templates ADD COLUMN card_image VARCHAR(190) NULL AFTER featured;
ALTER TABLE templates ADD COLUMN card_video VARCHAR(190) NULL AFTER card_image;
ALTER TABLE templates ADD COLUMN default_music VARCHAR(60) NULL AFTER card_video;
ALTER TABLE stock_media ADD COLUMN uploaded_by VARCHAR(190) NULL AFTER credit;

-- Lorcove core schema. MariaDB 10.4+ / MySQL 8. All instants are UTC DATETIME.
-- JSON payloads are LONGTEXT (portable across MariaDB/MySQL versions on shared hosting).

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NULL,
  email_verified_at DATETIME NULL,
  password_hash VARCHAR(255) NULL,
  display_name VARCHAR(120) NOT NULL DEFAULT '',
  google_sub VARCHAR(64) NULL,
  avatar_url VARCHAR(500) NULL,
  status ENUM('active','suspended','deleted') NOT NULL DEFAULT 'active',
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Manila',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  last_login_at DATETIME NULL,
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_google (google_sub)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  purpose ENUM('verify_email','reset_password','claim_project') NOT NULL,
  token_hash CHAR(64) NOT NULL,
  payload LONGTEXT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_token_hash (token_hash),
  KEY ix_tokens_user (user_id, purpose),
  CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Template catalogue and immutable versions (a published page pins one version).
CREATE TABLE IF NOT EXISTS templates (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  occasion VARCHAR(32) NOT NULL,
  access ENUM('free','premium','studio') NOT NULL DEFAULT 'free',
  status ENUM('published','hidden','archived') NOT NULL DEFAULT 'published',
  current_version INT UNSIGNED NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  featured TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  KEY ix_templates_occasion (occasion, status, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS template_versions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  template_id VARCHAR(64) NOT NULL,
  version INT UNSIGNED NOT NULL,
  definition LONGTEXT NOT NULL,
  checksum CHAR(64) NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_template_version (template_id, version),
  CONSTRAINT fk_tv_template FOREIGN KEY (template_id) REFERENCES templates(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Curated stock media (free tray / premium library) with rights metadata.
CREATE TABLE IF NOT EXISTS stock_media (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  kind ENUM('image','video','audio') NOT NULL,
  title VARCHAR(160) NOT NULL,
  tier ENUM('free','premium','studio') NOT NULL DEFAULT 'free',
  occasions VARCHAR(255) NOT NULL DEFAULT '',
  url VARCHAR(500) NOT NULL,
  poster_url VARCHAR(500) NULL,
  thumb_url VARCHAR(500) NULL,
  srcset LONGTEXT NULL,
  width INT UNSIGNED NULL,
  height INT UNSIGNED NULL,
  duration_ms INT UNSIGNED NULL,
  bytes INT UNSIGNED NULL,
  author VARCHAR(160) NULL,
  license VARCHAR(160) NULL,
  credit VARCHAR(255) NULL,
  approval ENUM('pending','approved','withdrawn') NOT NULL DEFAULT 'pending',
  status ENUM('active','hidden') NOT NULL DEFAULT 'active',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Creator projects. Account-less owners hold a private key; only its hash is stored.
CREATE TABLE IF NOT EXISTS projects (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_id VARCHAR(24) NOT NULL,
  owner_user_id BIGINT UNSIGNED NULL,
  owner_key_hash CHAR(64) NULL,
  template_id VARCHAR(64) NOT NULL,
  template_version INT UNSIGNED NOT NULL,
  occasion VARCHAR(32) NOT NULL,
  title VARCHAR(160) NOT NULL DEFAULT '',
  draft LONGTEXT NOT NULL,
  draft_revision INT UNSIGNED NOT NULL DEFAULT 1,
  draft_saved_at DATETIME NULL,
  status ENUM('draft','published','unpublished') NOT NULL DEFAULT 'draft',
  has_unpublished_changes TINYINT(1) NOT NULL DEFAULT 0,
  created_ip_hash CHAR(32) NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  deleted_at DATETIME NULL,
  UNIQUE KEY uq_projects_public (public_id),
  KEY ix_projects_owner (owner_user_id, deleted_at, updated_at),
  CONSTRAINT fk_projects_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_projects_template FOREIGN KEY (template_id) REFERENCES templates(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_revisions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  revision INT UNSIGNED NOT NULL,
  data LONGTEXT NOT NULL,
  author VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_rev (project_id, revision),
  CONSTRAINT fk_rev_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Immutable published snapshots. operation_id makes publish retries idempotent.
CREATE TABLE IF NOT EXISTS publications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  template_id VARCHAR(64) NOT NULL,
  template_version INT UNSIGNED NOT NULL,
  revision INT UNSIGNED NOT NULL,
  snapshot LONGTEXT NOT NULL,
  operation_id VARCHAR(64) NOT NULL,
  published_by VARCHAR(64) NOT NULL,
  published_at DATETIME NOT NULL,
  UNIQUE KEY uq_pub_operation (project_id, operation_id),
  KEY ix_pub_project (project_id, id),
  CONSTRAINT fk_pub_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The stable public address of a project. One row per project; live_publication_id switches atomically.
CREATE TABLE IF NOT EXISTS links (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  occasion VARCHAR(32) NOT NULL,
  slug VARCHAR(80) NOT NULL,
  slug_key VARCHAR(80) NOT NULL,
  suffix VARCHAR(20) NOT NULL,
  opaque_id VARCHAR(24) NOT NULL,
  live_publication_id BIGINT UNSIGNED NULL,
  status ENUM('live','unpublished','revoked','expired') NOT NULL DEFAULT 'live',
  status_reason VARCHAR(255) NULL,
  first_published_at DATETIME NULL,
  hosting_ends_at DATETIME NULL,
  personalized_preview TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_links_project (project_id),
  UNIQUE KEY uq_links_slug (occasion, slug_key),
  UNIQUE KEY uq_links_opaque (opaque_id),
  CONSTRAINT fk_links_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Earlier or retired addresses. Old addresses redirect to the project; retired ones are reserved so
-- a shared link never starts showing someone else's page.
CREATE TABLE IF NOT EXISTS slug_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  occasion VARCHAR(32) NOT NULL,
  slug_key VARCHAR(80) NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  retired_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_slug_history (occasion, slug_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Creator uploads. Originals and derivatives live under storage/ (outside the web root).
CREATE TABLE IF NOT EXISTS media (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_id VARCHAR(24) NOT NULL,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  kind ENUM('image','video','audio') NOT NULL,
  mime VARCHAR(64) NOT NULL,
  original_name VARCHAR(160) NULL,
  original_path VARCHAR(255) NULL,
  variants LONGTEXT NULL,
  bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  width INT UNSIGNED NULL,
  height INT UNSIGNED NULL,
  duration_ms INT UNSIGNED NULL,
  sha256 CHAR(64) NULL,
  status ENUM('ready','failed','deleted') NOT NULL DEFAULT 'ready',
  failure VARCHAR(255) NULL,
  created_at DATETIME NOT NULL,
  deleted_at DATETIME NULL,
  UNIQUE KEY uq_media_public (public_id),
  KEY ix_media_owner (owner_user_id, status),
  CONSTRAINT fk_media_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS publication_media (
  publication_id BIGINT UNSIGNED NOT NULL,
  media_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (publication_id, media_id),
  KEY ix_pm_media (media_id),
  CONSTRAINT fk_pm_pub FOREIGN KEY (publication_id) REFERENCES publications(id) ON DELETE CASCADE,
  CONSTRAINT fk_pm_media FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Guest RSVPs. Only creator-enabled fields are stored. Never shown to other guests.
CREATE TABLE IF NOT EXISTS rsvp_responses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  public_id VARCHAR(24) NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  guest_name VARCHAR(120) NOT NULL,
  name_key VARCHAR(120) NOT NULL,
  contact VARCHAR(190) NULL,
  attending ENUM('yes','no','maybe') NOT NULL,
  party_size TINYINT UNSIGNED NOT NULL DEFAULT 1,
  message VARCHAR(600) NULL,
  edit_token_hash CHAR(64) NOT NULL,
  submit_key VARCHAR(64) NOT NULL,
  ip_hash CHAR(32) NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_rsvp_public (public_id),
  UNIQUE KEY uq_rsvp_submit (project_id, submit_key),
  KEY ix_rsvp_project (project_id, name_key),
  CONSTRAINT fk_rsvp_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Plans and entitlements (payment-free beta). No prices are charged anywhere in this build.
CREATE TABLE IF NOT EXISTS plans (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  tier ENUM('free','premium','studio') NOT NULL,
  billing_interval ENUM('none','week','month') NOT NULL DEFAULT 'none',
  price_cents INT UNSIGNED NULL,
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  intro_price_cents INT UNSIGNED NULL,
  status ENUM('available','planned','hidden') NOT NULL DEFAULT 'planned',
  sort_order INT NOT NULL DEFAULT 0,
  highlights LONGTEXT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tier_capabilities (
  tier ENUM('free','premium','studio') NOT NULL,
  capability VARCHAR(48) NOT NULL,
  PRIMARY KEY (tier, capability)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS entitlement_grants (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  op_ref VARCHAR(64) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  tier ENUM('premium','studio') NOT NULL,
  source ENUM('trial','staff','billing') NOT NULL,
  issuer VARCHAR(120) NOT NULL,
  reason VARCHAR(255) NOT NULL DEFAULT '',
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  revoked_by VARCHAR(120) NULL,
  revoke_reason VARCHAR(255) NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_grant_op (op_ref),
  KEY ix_grants_user (user_id, ends_at),
  CONSTRAINT fk_grants_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS trial_claims (
  user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  grant_id BIGINT UNSIGNED NOT NULL,
  started_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  offer_deadline DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_trial_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_trial_grant FOREIGN KEY (grant_id) REFERENCES entitlement_grants(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS access_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  plan_id VARCHAR(40) NOT NULL,
  message VARCHAR(600) NOT NULL DEFAULT '',
  status ENUM('open','granted','declined','closed') NOT NULL DEFAULT 'open',
  open_key VARCHAR(80) NULL,
  handled_by VARCHAR(120) NULL,
  handled_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_access_open (open_key),
  KEY ix_access_status (status, created_at),
  CONSTRAINT fk_access_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Custom commissions.
CREATE TABLE IF NOT EXISTS inquiries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(20) NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(40) NULL,
  occasion VARCHAR(60) NOT NULL,
  event_date DATE NULL,
  direction TEXT NOT NULL,
  budget VARCHAR(60) NULL,
  status ENUM('new','reviewing','quoted','accepted','designing','proof','published','renewal','closed') NOT NULL DEFAULT 'new',
  assigned_to VARCHAR(120) NULL,
  user_id BIGINT UNSIGNED NULL,
  consent_at DATETIME NOT NULL,
  submit_key VARCHAR(64) NOT NULL,
  ip_hash CHAR(32) NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_inquiry_ref (reference),
  UNIQUE KEY uq_inquiry_submit (submit_key),
  KEY ix_inquiry_status (status, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inquiry_files (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  inquiry_id BIGINT UNSIGNED NOT NULL,
  path VARCHAR(255) NOT NULL,
  original_name VARCHAR(160) NOT NULL,
  mime VARCHAR(64) NOT NULL,
  bytes INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_if_inquiry FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inquiry_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  inquiry_id BIGINT UNSIGNED NOT NULL,
  actor VARCHAR(120) NOT NULL,
  action VARCHAR(40) NOT NULL,
  from_status VARCHAR(20) NULL,
  to_status VARCHAR(20) NULL,
  note TEXT NULL,
  created_at DATETIME NOT NULL,
  KEY ix_ie_inquiry (inquiry_id, id),
  CONSTRAINT fk_ie_inquiry FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inquiry_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  inquiry_id BIGINT UNSIGNED NOT NULL,
  direction ENUM('in','out') NOT NULL,
  message_id VARCHAR(255) NULL,
  in_reply_to VARCHAR(255) NULL,
  from_addr VARCHAR(190) NOT NULL,
  to_addr VARCHAR(190) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body_text MEDIUMTEXT NOT NULL,
  outbox_id BIGINT UNSIGNED NULL,
  author VARCHAR(120) NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_im_message (message_id),
  KEY ix_im_inquiry (inquiry_id, id),
  CONSTRAINT fk_im_inquiry FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quotes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  inquiry_id BIGINT UNSIGNED NOT NULL,
  version INT UNSIGNED NOT NULL,
  amount_cents INT UNSIGNED NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  deliverables TEXT NOT NULL,
  revisions_included TINYINT UNSIGNED NOT NULL DEFAULT 2,
  hosting_months TINYINT UNSIGNED NOT NULL DEFAULT 12,
  renewal_terms VARCHAR(255) NOT NULL DEFAULT '',
  valid_until DATE NULL,
  status ENUM('draft','sent','accepted','declined','superseded') NOT NULL DEFAULT 'draft',
  created_by VARCHAR(120) NOT NULL,
  decided_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_quote_version (inquiry_id, version),
  CONSTRAINT fk_quote_inquiry FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Private, revocable, expiring review proofs tied to one project revision.
CREATE TABLE IF NOT EXISTS proofs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  inquiry_id BIGINT UNSIGNED NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  revision INT UNSIGNED NOT NULL,
  snapshot LONGTEXT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  decision ENUM('accepted','changes') NULL,
  decision_note TEXT NULL,
  decided_at DATETIME NULL,
  created_by VARCHAR(120) NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_proof_token (token_hash),
  CONSTRAINT fk_proof_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mail outbox: one row per intended message; idempotency key per message.
CREATE TABLE IF NOT EXISTS mail_outbox (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  idempotency_key VARCHAR(120) NOT NULL,
  to_addr VARCHAR(190) NOT NULL,
  reply_to VARCHAR(190) NULL,
  subject VARCHAR(255) NOT NULL,
  body_text MEDIUMTEXT NOT NULL,
  body_html MEDIUMTEXT NULL,
  message_id VARCHAR(255) NOT NULL,
  in_reply_to VARCHAR(255) NULL,
  related_type VARCHAR(32) NULL,
  related_id BIGINT UNSIGNED NULL,
  status ENUM('queued','sending','sent','failed','ambiguous','captured') NOT NULL DEFAULT 'queued',
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  next_attempt_at DATETIME NOT NULL,
  last_error VARCHAR(500) NULL,
  transport VARCHAR(20) NULL,
  transport_response VARCHAR(255) NULL,
  created_at DATETIME NOT NULL,
  sent_at DATETIME NULL,
  UNIQUE KEY uq_outbox_key (idempotency_key),
  KEY ix_outbox_due (status, next_attempt_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mail_inbound (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  message_id VARCHAR(255) NOT NULL,
  in_reply_to VARCHAR(255) NULL,
  from_addr VARCHAR(190) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  received_at DATETIME NOT NULL,
  inquiry_id BIGINT UNSIGNED NULL,
  kind ENUM('message','bounce') NOT NULL DEFAULT 'message',
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_inbound_message (message_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Staff (mapped from the WaizEarn dashboard identity) and audit trail.
CREATE TABLE IF NOT EXISTS staff_members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  external_ref VARCHAR(120) NOT NULL,
  display_name VARCHAR(120) NOT NULL DEFAULT '',
  role ENUM('owner','designer','support') NOT NULL,
  status ENUM('active','disabled') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_staff_ref (external_ref)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS staff_nonces (
  jti VARCHAR(64) NOT NULL PRIMARY KEY,
  expires_at DATETIME NOT NULL,
  KEY ix_nonce_exp (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor VARCHAR(120) NOT NULL,
  actor_role VARCHAR(20) NULL,
  action VARCHAR(64) NOT NULL,
  subject_type VARCHAR(32) NULL,
  subject_id VARCHAR(64) NULL,
  reason VARCHAR(500) NULL,
  details LONGTEXT NULL,
  created_at DATETIME NOT NULL,
  KEY ix_audit_subject (subject_type, subject_id),
  KEY ix_audit_time (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Moderation reports from guests.
CREATE TABLE IF NOT EXISTS reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  link_id BIGINT UNSIGNED NOT NULL,
  reason ENUM('rights','privacy','abuse','other') NOT NULL,
  details VARCHAR(1000) NOT NULL DEFAULT '',
  contact VARCHAR(190) NULL,
  status ENUM('open','actioned','dismissed') NOT NULL DEFAULT 'open',
  handled_by VARCHAR(120) NULL,
  handled_at DATETIME NULL,
  ip_hash CHAR(32) NULL,
  created_at DATETIME NOT NULL,
  KEY ix_reports_status (status, created_at),
  CONSTRAINT fk_reports_link FOREIGN KEY (link_id) REFERENCES links(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Direct sponsorship: validated creative only, never third-party ad scripts.
CREATE TABLE IF NOT EXISTS sponsor_campaigns (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sponsor VARCHAR(80) NOT NULL,
  name VARCHAR(120) NOT NULL,
  destination_url VARCHAR(500) NOT NULL,
  destination_verified_at DATETIME NULL,
  logo_url VARCHAR(500) NOT NULL,
  app_marks LONGTEXT NULL,
  headline VARCHAR(120) NOT NULL,
  body VARCHAR(300) NOT NULL DEFAULT '',
  cta VARCHAR(40) NOT NULL DEFAULT 'Visit',
  placements VARCHAR(255) NOT NULL,
  frequency_cap TINYINT UNSIGNED NOT NULL DEFAULT 1,
  show_metric TINYINT(1) NOT NULL DEFAULT 1,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NULL,
  status ENUM('active','paused','ended') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sponsor_metrics (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sponsor VARCHAR(80) NOT NULL,
  metric VARCHAR(60) NOT NULL,
  meaning VARCHAR(255) NOT NULL,
  value_cents BIGINT NOT NULL,
  currency CHAR(3) NOT NULL,
  as_of DATETIME NOT NULL,
  fetched_at DATETIME NOT NULL,
  source VARCHAR(255) NOT NULL,
  KEY ix_sm_latest (sponsor, metric, fetched_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sponsor_stats (
  campaign_id BIGINT UNSIGNED NOT NULL,
  placement VARCHAR(40) NOT NULL,
  day DATE NOT NULL,
  impressions INT UNSIGNED NOT NULL DEFAULT 0,
  clicks INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (campaign_id, placement, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Aggregate product analytics. No guest text, names or raw identifiers.
CREATE TABLE IF NOT EXISTS analytics_daily (
  day DATE NOT NULL,
  event VARCHAR(40) NOT NULL,
  dimension VARCHAR(64) NOT NULL DEFAULT '',
  count INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, dimension)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket VARCHAR(40) NOT NULL PRIMARY KEY,
  window_start INT UNSIGNED NOT NULL,
  hits INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  name VARCHAR(80) NOT NULL PRIMARY KEY,
  value LONGTEXT NOT NULL,
  is_secret TINYINT(1) NOT NULL DEFAULT 0,
  updated_by VARCHAR(120) NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

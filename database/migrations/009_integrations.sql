-- SPACE - Migration 009: External service integration records

CREATE TABLE IF NOT EXISTS calendar_events (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    source_type   ENUM('RESERVATION','PETITION_SLOT') NOT NULL,
    source_id     INT UNSIGNED NOT NULL,
    event_id      VARCHAR(100) NOT NULL,
    payload_hash  CHAR(32) NULL COMMENT 'md5 of what was sent; NULL = not sent yet',
    synced_at     DATETIME NULL,
    last_error    VARCHAR(255) NULL,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_calendar_source (source_type, source_id),
    UNIQUE KEY uq_calendar_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO settings (setting_key, setting_value, description) VALUES
 ('email_notifications', '1', 'Also send notifications by email (Brevo)? 1 = yes, 0 = in-app only');
